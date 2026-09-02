(() => {
  const C = window.NABD_CONFIG || {};
  let client = null;
  let cachedSiteId = C.siteId || "";

  function db(){
    if(client) return client;
    if(!window.supabase || !C.supabaseUrl || !C.supabaseAnonKey || C.supabaseAnonKey.includes("YOUR_")){
      throw new Error("SUPABASE_NOT_CONFIGURED");
    }
    client = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {
      auth:{persistSession:false, autoRefreshToken:false, detectSessionInUrl:false}
    });
    return client;
  }

  async function siteId(){
    if(cachedSiteId) return cachedSiteId;

    const client = db();

    // 1) الأفضل: هوية الموقع بالـ slug
    if(C.siteSlug){
      const {data,error}=await client
        .from("sites")
        .select("id,name,slug")
        .eq("slug",C.siteSlug)
        .eq("enabled",true)
        .maybeSingle();

      if(error) console.warn("SITE_BY_SLUG_FAILED",error);

      if(data?.id){
        cachedSiteId=data.id;
        return cachedSiteId;
      }
    }

    // 2) احتياط: اسم الموقع نفسه كما هو محفوظ في لوحة التحكم
    if(C.siteName){
      const {data,error}=await client
        .from("sites")
        .select("id,name,slug")
        .eq("name",C.siteName)
        .eq("enabled",true)
        .maybeSingle();

      if(error) console.warn("SITE_BY_NAME_FAILED",error);

      if(data?.id){
        cachedSiteId=data.id;
        return cachedSiteId;
      }
    }

    // 3) UUID يدوي اختياري فقط كحل أخير
    if(C.siteId){
      const {data,error}=await client
        .from("sites")
        .select("id")
        .eq("id",C.siteId)
        .eq("enabled",true)
        .maybeSingle();

      if(error) console.warn("SITE_BY_ID_FAILED",error);

      if(data?.id){
        cachedSiteId=data.id;
        return cachedSiteId;
      }
    }

    throw new Error("SITE_NOT_FOUND");
  }

  const NEWS_FIELDS = "id,site_id,category_id,title,summary,content,image_url,source_name,source_url,status,published_at,created_at,views";

  async function latest(limit=12, offset=0){
    const sid=await siteId();
    const {data,error}=await db().from("news").select(NEWS_FIELDS).eq("site_id",sid).eq("status","published")
      .order("published_at",{ascending:false}).range(offset,offset+limit-1);
    if(error) throw error; return data||[];
  }

  async function byId(id){
    const sid=await siteId();
    const {data,error}=await db().from("news").select(NEWS_FIELDS).eq("site_id",sid).eq("id",id).eq("status","published").maybeSingle();
    if(error) throw error; return data;
  }

  async function categories(){
    const sid=await siteId();

    // نجلب فقط التصنيفات المضافة لهذا الموقع من قاعدة البيانات.
    let result=await db()
      .from("categories")
      .select("id,name,slug,site_id")
      .eq("site_id",sid)
      .eq("enabled",true)
      .order("sort_order",{ascending:true});

    // بعض الـschemas القديمة قد لا تحتوي sort_order
    if(result.error && String(result.error.message||"").toLowerCase().includes("sort_order")){
      result=await db()
        .from("categories")
        .select("id,name,slug,site_id")
        .eq("site_id",sid)
        .eq("enabled",true)
        .order("name",{ascending:true});
    }

    if(result.error) throw result.error;
    return result.data||[];
  }

  async function byCategory(slug,limit=18,offset=0){
    const sid=await siteId();
    const {data:cat,error:ce}=await db().from("categories").select("id,name,slug").eq("site_id",sid).eq("slug",slug).maybeSingle();
    if(ce) throw ce; if(!cat) return {category:null,items:[]};
    const {data,error}=await db().from("news").select(NEWS_FIELDS).eq("site_id",sid).eq("category_id",cat.id).eq("status","published")
      .order("published_at",{ascending:false}).range(offset,offset+limit-1);
    if(error) throw error; return {category:cat,items:data||[]};
  }

  async function byCategoryId(categoryId,limit=4){
    const sid=await siteId();
    const {data,error}=await db().from("news").select(NEWS_FIELDS)
      .eq("site_id",sid).eq("category_id",categoryId).eq("status","published")
      .order("published_at",{ascending:false}).limit(limit);
    if(error) throw error;
    return data||[];
  }

  async function related(categoryId,currentId,limit=6){
    if(!categoryId) return latest(limit,0);
    const sid=await siteId();
    let q=db().from("news").select(NEWS_FIELDS)
      .eq("site_id",sid).eq("category_id",categoryId).eq("status","published")
      .order("published_at",{ascending:false}).limit(limit+1);
    const {data,error}=await q;
    if(error) throw error;
    return (data||[]).filter(x=>x.id!==currentId).slice(0,limit);
  }

  async function incrementView(newsId){
    try{
      const {error}=await db().rpc("increment_news_view",{p_news_id:newsId});
      if(error) console.warn("VIEW_INCREMENT_FAILED",error);
    }catch(e){
      console.warn("VIEW_INCREMENT_FAILED",e);
    }
  }

  async function search(q,limit=30){
    const sid=await siteId(); q=String(q||"").trim();
    if(!q) return [];
    const safe=q.replace(/[%_,()]/g," ");
    const {data,error}=await db().from("news").select(NEWS_FIELDS).eq("site_id",sid).eq("status","published")
      .or(`title.ilike.%${safe}%,summary.ilike.%${safe}%,content.ilike.%${safe}%`)
      .order("published_at",{ascending:false}).limit(limit);
    if(error) throw error; return data||[];
  }

  async function popular(limit=6){
    try{
      const sid=await siteId();
      const {data,error}=await db().from("news").select(NEWS_FIELDS).eq("site_id",sid).eq("status","published")
        .order("views",{ascending:false}).order("published_at",{ascending:false}).limit(limit);
      if(error) throw error;
      return data||[];
    }catch(e){
      console.warn("POPULAR_FALLBACK",e);
      return latest(limit,0);
    }
  }

  async function health(){
    const sid=await siteId();
    const {count,error}=await db().from("news").select("id",{count:"exact",head:true}).eq("site_id",sid).eq("status","published");
    if(error) throw error;
    return {ok:true,site_id:sid,published_count:count||0};
  }

  window.NabdAPI={latest,byId,categories,byCategory,byCategoryId,related,incrementView,search,popular,siteId,health};
})();