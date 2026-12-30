(() => {
 const fmt = new Intl.DateTimeFormat("ar-IQ",{dateStyle:"medium",timeStyle:"short"});
 window.escapeHtml = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 window.fmtDate = d => { try{return fmt.format(new Date(d))}catch{return "—"} };
 window.newsImage = (n, eager=false) => {
   const fallback = new URL(location.pathname.includes("/pages/") ? "../images/icon-512.png" : "images/icon-512.png", location.href).href;
   let source=fallback;
   if(n.image_url){
     try { const url=new URL(n.image_url,location.href); if(["https:","http:"].includes(url.protocol)) source=url.href; } catch {}
   }
   return `<img loading="${eager?"eager":"lazy"}" decoding="async" ${eager?'fetchpriority="high"':''} src="${escapeHtml(source)}" alt="${escapeHtml(n.title||"")}" data-fallback="${escapeHtml(fallback)}" onerror="this.onerror=null;this.src=this.dataset.fallback">`;
 };
 window.newsUrl = (id,fromPages=false) => `${fromPages?"":"pages/"}article.html?id=${encodeURIComponent(id)}`;
 window.emptyState = (title="لا توجد أخبار",text="لا يوجد محتوى متاح حالياً.") => `<div class="empty"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div>`;
 const y=document.getElementById("year"); if(y)y.textContent=String(new Date().getFullYear());
 const today=document.getElementById("todayLabel"); if(today)today.textContent=new Intl.DateTimeFormat("ar-IQ",{dateStyle:"full"}).format(new Date());
 const b=document.getElementById("menuBtn"),n=document.getElementById("mainNav"); if(b&&n)b.onclick=()=>n.classList.toggle("open");

 async function loadDynamicNavCategories(){
   const holder=document.getElementById("dynamicNavCategories");
   if(!holder || !window.NabdAPI) return;
   try{
     const cats=await NabdAPI.categories();
     console.log("DYNAMIC_CATEGORIES_LOADED", cats.map(c=>({id:c.id,name:c.name,slug:c.slug,site_id:c.site_id})));
     const isPages=location.pathname.includes("/pages/");
     holder.innerHTML=(cats||[]).map(c=>
       `<a href="${isPages?"":"pages/"}category.html?slug=${encodeURIComponent(c.slug)}">${escapeHtml(c.name)}</a>`
     ).join("");
   }catch(e){
     console.warn("DYNAMIC_NAV_CATEGORIES_FAILED",e);
     holder.innerHTML="";
   }
 }
 if(document.readyState==="loading"){
   document.addEventListener("DOMContentLoaded",loadDynamicNavCategories);
 }else{
   loadDynamicNavCategories();
 }

})();