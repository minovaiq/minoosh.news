(() => {
  const C = window.NABD_CONFIG || {};
  let client = null;
  let cachedSiteId = C.siteId || "";
  let siteRequest;
  const TTL=45000, MAX_CACHE=48;
  const cacheKey="nabd:public:v2:"+String(C.siteSlug||C.siteId||C.siteName||"");
  const pending=new Map();
  let cache={};
  try { cache=JSON.parse(sessionStorage.getItem(cacheKey)||"{}")||{}; } catch {}
  function request(name,args,fetcher,ttl=TTL){
    const key=JSON.stringify([name,...args]), now=Date.now();
    const saved=cache[key];
    if(ttl && saved && saved.expires>now) return Promise.resolve(saved.value);
    if(pending.has(key)) return pending.get(key);
    const promise=Promise.resolve().then(fetcher).then(value=>{
      if(ttl){
        cache[key]={value,expires:Date.now()+ttl};
        for(const k of Object.keys(cache)) if(cache[k].expires<=Date.now()) delete cache[k];
        const keys=Object.keys(cache);
        while(keys.length>MAX_CACHE) delete cache[keys.shift()];
        try { sessionStorage.setItem(cacheKey,JSON.stringify(cache)); } catch {}
      }
      return value;
    }).finally(()=>pending.delete(key));
    pending.set(key,promise);
    return promise;
  }
  function pageLimit(n,fallback=12){return Math.max(1,Math.min(50,Math.floor(Number(n)||fallback)));}
  function pageOffset(n){return Math.max(0,Math.floor(Number(n)||0));}
  function siteId(){
    if(cachedSiteId) return Promise.resolve(cachedSiteId);
    if(!siteRequest) siteRequest=resolveSiteId().finally(()=>siteRequest=null);
    return siteRequest;
  }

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

  async function resolveSiteId(){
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

  const LIST_FIELDS = "id,site_id,category_id,title,summary,image_url,source_name,source_url,status,published_at,created_at,views";
  const NEWS_FIELDS = LIST_FIELDS+",content";

  async function latest(limit=12, offset=0){
    limit=pageLimit(limit); offset=pageOffset(offset);
    const sid=await siteId();
    const {data,error}=await db().from("news").select(LIST_FIELDS).eq("site_id",sid).eq("status","published")
      .order("published_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+limit-1);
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
    limit=pageLimit(limit,18); offset=pageOffset(offset);
    const sid=await siteId();
    const {data:cat,error:ce}=await db().from("categories").select("id,name,slug").eq("site_id",sid).eq("slug",slug).maybeSingle();
    if(ce) throw ce; if(!cat) return {category:null,items:[]};
    const {data,error}=await db().from("news").select(LIST_FIELDS).eq("site_id",sid).eq("category_id",cat.id).eq("status","published")
      .order("published_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+limit-1);
    if(error) throw error; return {category:cat,items:data||[]};
  }

  async function byCategoryId(categoryId,limit=4){
    limit=pageLimit(limit,4);
    const sid=await siteId();
    const {data,error}=await db().from("news").select(LIST_FIELDS)
      .eq("site_id",sid).eq("category_id",categoryId).eq("status","published")
      .order("published_at",{ascending:false}).order("id",{ascending:false}).limit(limit);
    if(error) throw error;
    return data||[];
  }

  async function related(categoryId,currentId,limit=6){
    limit=pageLimit(limit,6);
    if(!categoryId) return (await latest(limit+1,0)).filter(x=>x.id!==currentId).slice(0,limit);
    const sid=await siteId();
    let q=db().from("news").select(LIST_FIELDS)
      .eq("site_id",sid).eq("category_id",categoryId).eq("status","published").neq("id",currentId)
      .order("published_at",{ascending:false}).order("id",{ascending:false}).limit(limit);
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
    limit=pageLimit(limit,30);
    const sid=await siteId(); q=String(q||"").trim().slice(0,150);
    if(!q) return [];
    const safe=q.replace(/[%_,()]/g," ");
    const {data,error}=await db().from("news").select(LIST_FIELDS).eq("site_id",sid).eq("status","published")
      .or(`title.ilike.%${safe}%,summary.ilike.%${safe}%,content.ilike.%${safe}%`)
      .order("published_at",{ascending:false}).order("id",{ascending:false}).limit(limit);
    if(error) throw error; return data||[];
  }

  async function popular(limit=6){
    limit=pageLimit(limit,6);
    try{
      const sid=await siteId();
      const {data,error}=await db().from("news").select(LIST_FIELDS).eq("site_id",sid).eq("status","published")
        .order("views",{ascending:false}).order("published_at",{ascending:false}).order("id",{ascending:false}).limit(limit);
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

  // Cache public list metadata briefly, never persist individual articles or searches.
  // Publication-driven shared invalidation must be integrated in the publishing service.
  window.NabdAPI={
    latest:(limit=12,offset=0)=>request("latest",[pageLimit(limit),pageOffset(offset)],()=>latest(limit,offset),pageOffset(offset)?0:TTL),
    byId:id=>request("article",[id],()=>byId(id),0),
    categories:()=>request("categories",[],categories),
    byCategory:(slug,limit=18,offset=0)=>request("category",[slug,pageLimit(limit,18),pageOffset(offset)],()=>byCategory(slug,limit,offset),pageOffset(offset)?0:TTL),
    byCategoryId:(id,limit=4)=>request("category-id",[id,pageLimit(limit,4)],()=>byCategoryId(id,limit)),
    related:(id,current,limit=6)=>request("related",[id,current,pageLimit(limit,6)],()=>related(id,current,limit),0),
    incrementView:id=>request("view",[id],()=>incrementView(id),0),
    search:(q,limit=30)=>request("search",[String(q||"").trim().slice(0,150),pageLimit(limit,30)],()=>search(q,limit),0),
    popular:(limit=6)=>request("popular",[pageLimit(limit,6)],()=>popular(limit)),
    siteId,health,
    clearPublicCache:()=>{cache={};try{sessionStorage.removeItem(cacheKey)}catch{}}
  };
})();