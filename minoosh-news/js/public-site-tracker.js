// أضف هذا الملف إلى مواقع الأخبار بعد config.js و api.js.
// يسجل Page View بكل تحميل، وVisit واحدة لكل جلسة متصفح لكل موقع.
(async()=>{
  try{
    if(!window.supabase)return;
    const C=window.NABD_CONFIG||window.SITE_CONFIG||{};
    if(!C.supabaseUrl||!C.supabaseAnonKey)return;

    const db=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
    });

    let siteId=C.siteId||"";
    if(!siteId && C.siteSlug){
      const {data}=await db.from("sites").select("id").eq("slug",C.siteSlug).eq("enabled",true).maybeSingle();
      siteId=data?.id||"";
    }
    if(!siteId)return;

    const sessionKey=`site_visit_started_${siteId}`;
    const isNew=!sessionStorage.getItem(sessionKey);
    if(isNew)sessionStorage.setItem(sessionKey,"1");

    const {error}=await db.rpc("record_site_visit",{
      p_site_id:siteId,
      p_new_visit:isNew
    });
    if(error)console.warn("SITE_VISIT_TRACK_FAILED",error);
  }catch(e){
    console.warn("SITE_VISIT_TRACK_FAILED",e);
  }
})();