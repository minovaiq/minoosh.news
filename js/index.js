let offset=0;
const PAGE=window.NABD_CONFIG?.pageSize||12;
let firstBatch=[];

function gridCard(n){
 return `<article class="news-card"><a href="pages/article.html?id=${encodeURIComponent(n.id)}">
   <div class="news-card__image">${img(n)}</div>
   <div class="news-card__body">
    <div class="news-card__meta"><span>${fmtDate(n.published_at||n.created_at)}</span>${Number.isFinite(+n.views)?`<span>•</span><span>${+n.views} مشاهدة</span>`:""}</div>
    <h3>${escapeHtml(n.title)}</h3>
   </div></a></article>`;
}
async function renderCategorySections(cats){
 const host=document.getElementById("categoryNewsSections");
 if(!host||!cats?.length){if(host)host.innerHTML="";return}
 const blocks=await Promise.all(cats.map(async c=>{
   try{
    const items=await NabdAPI.byCategoryId(c.id,4);
    if(!items.length)return "";
    return `<section class="category-block">
      <div class="section-head"><div><span class="eyebrow">آخر التحديثات</span><h2>${escapeHtml(c.name)}</h2></div>
      <a href="pages/category.html?slug=${encodeURIComponent(c.slug)}">عرض القسم</a></div>
      <div class="category-news-grid">${items.map(gridCard).join("")}</div>
    </section>`;
   }catch(e){console.warn("CATEGORY_BLOCK_FAILED",c.slug,e);return ""}
 }));
 host.innerHTML=blocks.join("");
}


function img(n){return n.image_url?`<img loading="lazy" src="${escapeHtml(n.image_url)}" alt="${escapeHtml(n.title)}" onerror="this.remove()">`:""}
function heroCard(n,big=false){
 return `<a class="${big?"hero-main":"hero-small"}" href="pages/article.html?id=${encodeURIComponent(n.id)}">
   ${img(n)}
   <div class="${big?"hero-main__content":"hero-small__content"}">
    <span class="badge">${escapeHtml(n.source_name||"مينوش نيوز")}</span>
    <${big?"h2":"h3"}>${escapeHtml(n.title)}</${big?"h2":"h3"}>
    ${big?`<p>${escapeHtml(n.summary||"")}</p>`:""}
   </div></a>`;
}
function listCard(n){
 return `<article class="list-card">
  <a class="list-card__image" href="pages/article.html?id=${encodeURIComponent(n.id)}">${img(n)}</a>
  <div><div class="news-card__meta"><span>${fmtDate(n.published_at||n.created_at)}</span>${n.source_name?`<span>•</span><span>${escapeHtml(n.source_name)}</span>`:""}</div>
  <h3><a href="pages/article.html?id=${encodeURIComponent(n.id)}">${escapeHtml(n.title)}</a></h3>
  ${n.summary?`<p>${escapeHtml(n.summary)}</p>`:""}</div>
 </article>`;
}
async function loadInitial(){
 const hero=document.getElementById("heroGrid"), list=document.getElementById("latestList");
 try{
  const news = await NabdAPI.latest(PAGE+3,0);
  const [catsResult, popResult] = await Promise.allSettled([
    NabdAPI.categories(),
    NabdAPI.popular(6)
  ]);
  const cats = catsResult.status === "fulfilled" ? catsResult.value : [];
  const pop = popResult.status === "fulfilled" ? popResult.value : news.slice(0,6);
  if (catsResult.status === "rejected") console.warn("CATEGORIES_LOAD_FAILED", catsResult.reason);
  if (popResult.status === "rejected") console.warn("POPULAR_LOAD_FAILED", popResult.reason);
  firstBatch=news; offset=news.length;
  if(!news.length){hero.innerHTML=emptyState("لا توجد أخبار منشورة","ستظهر الأخبار هنا فور نشر المحتوى الجديد.");list.innerHTML="";return}
  hero.innerHTML=heroCard(news[0],true)+`<div class="hero-side">${news.slice(1,3).map(n=>heroCard(n)).join("")}</div>`;
  list.innerHTML=news.slice(3).map(listCard).join("") || emptyState();
  const ticker=document.getElementById("breakingTicker"),wrap=document.getElementById("breakingWrap");
  if(news.length){ticker.innerHTML=news.slice(0,5).map(n=>`<a href="pages/article.html?id=${encodeURIComponent(n.id)}">${escapeHtml(n.title)}</a>`).join(" &nbsp; • &nbsp; ");wrap.hidden=false}
  document.getElementById("categoryChips").innerHTML=cats.map(c=>`<a href="pages/category.html?slug=${encodeURIComponent(c.slug)}">${escapeHtml(c.name)}</a>`).join("") || `<span class="empty">لا توجد أقسام بعد.</span>`;
  const footerCats=document.getElementById("footerCategories");
  if(footerCats){
    footerCats.innerHTML=cats.slice(0,6).map(c=>`<a href="pages/category.html?slug=${encodeURIComponent(c.slug)}">${escapeHtml(c.name)}</a>`).join("");
  }
  renderCategorySections(cats);
  document.getElementById("popularList").innerHTML=pop.map((n,i)=>`<div class="rank-item"><b>${i+1}</b><div><a href="pages/article.html?id=${encodeURIComponent(n.id)}">${escapeHtml(n.title)}</a><small>${fmtDate(n.published_at||n.created_at)}</small></div></div>`).join("");
  if(news.length>=PAGE+3) document.getElementById("loadMoreBtn").hidden=false;
 }catch(e){
  console.error(e); hero.innerHTML=emptyState("تعذر تحميل الأخبار",e.message==="SUPABASE_NOT_CONFIGURED"?"أضف Supabase Anon Key داخل js/config.js.":"تحقق من إعدادات الاتصال أو صلاحيات القراءة."); list.innerHTML="";
 }
}
document.getElementById("loadMoreBtn").onclick=async function(){
 this.disabled=true; const items=await NabdAPI.latest(PAGE,offset); offset+=items.length;
 document.getElementById("latestList").insertAdjacentHTML("beforeend",items.map(listCard).join(""));
 this.disabled=false; if(items.length<PAGE)this.hidden=true;
};
loadInitial();