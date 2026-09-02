const root=document.getElementById("articleRoot");

function nl2p(t){
  return escapeHtml(t||"").split(/\n{2,}/).filter(Boolean)
    .map(p=>`<p>${p.replace(/\n/g,"<br>")}</p>`).join("");
}

function upsertMeta(selector,attr,value){
  if(!value)return;
  let el=document.head.querySelector(selector);
  if(!el){
    el=document.createElement("meta");
    const m=selector.match(/meta\[(name|property)="([^"]+)"\]/);
    if(m)el.setAttribute(m[1],m[2]);
    document.head.appendChild(el);
  }
  el.setAttribute(attr,value);
}

function setCanonical(url){
  let el=document.head.querySelector('link[rel="canonical"]');
  if(!el){el=document.createElement("link");el.rel="canonical";document.head.appendChild(el)}
  el.href=url;
}

function shareButtons(n,url){
  const title=encodeURIComponent(n.title);
  const u=encodeURIComponent(url);
  return `<div class="share-bar">
    <strong>مشاركة الخبر</strong>
    <div class="share-actions">
      <a target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${title}%20${u}">واتساب</a>
      <a target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url=${u}&text=${title}">تلغرام</a>
      <a target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/sharer/sharer.php?u=${u}">فيسبوك</a>
      <button id="copyLinkBtn" type="button">نسخ الرابط</button>
    </div>
  </div>`;
}

(async()=>{
 const id=new URLSearchParams(location.search).get("id");
 if(!id){root.innerHTML=emptyState("الخبر غير موجود","الرابط لا يحتوي على معرف خبر.");return}
 try{
  const n=await NabdAPI.byId(id);
  if(!n){root.innerHTML=emptyState("الخبر غير موجود","قد يكون الخبر محذوفًا أو غير منشور.");return}

  NabdAPI.incrementView(id);

  let related=[];
  try{ related=await NabdAPI.related(n.category_id,n.id,6); }catch(e){console.warn("RELATED_FAILED",e)}

  document.title=`${n.title} | مينوش نيوز`;
  const desc=n.summary||n.title;
  const canonical=new URL(location.href);
  canonical.search="";
  canonical.searchParams.set("id",n.id);
  setCanonical(canonical.toString());

  upsertMeta('meta[name="description"]',"content",desc);
  upsertMeta('meta[property="og:type"]',"content","article");
  upsertMeta('meta[property="og:title"]',"content",n.title);
  upsertMeta('meta[property="og:description"]',"content",desc);
  upsertMeta('meta[property="og:url"]',"content",canonical.toString());
  if(n.image_url)upsertMeta('meta[property="og:image"]',"content",n.image_url);
  upsertMeta('meta[name="twitter:card"]',"content",n.image_url?"summary_large_image":"summary");
  upsertMeta('meta[name="twitter:title"]',"content",n.title);
  upsertMeta('meta[name="twitter:description"]',"content",desc);

  const ld=document.createElement("script");
  ld.type="application/ld+json";
  ld.textContent=JSON.stringify({
    "@context":"https://schema.org",
    "@type":"NewsArticle",
    headline:n.title,
    description:desc,
    datePublished:n.published_at||n.created_at,
    dateModified:n.published_at||n.created_at,
    image:n.image_url?[n.image_url]:undefined,
    mainEntityOfPage:canonical.toString(),
    inLanguage:"ar-IQ",
    author:{"@type":"Organization",name:n.source_name||"مينوش نيوز"},
    publisher:{"@type":"Organization",name:"مينوش نيوز"}
  });
  document.head.appendChild(ld);

  root.innerHTML=`<div class="article-breadcrumb"><a href="../index.html">الرئيسية</a> / خبر</div>
   <h1 class="article-title">${escapeHtml(n.title)}</h1>
   <div class="article-meta">
     <span>${fmtDate(n.published_at||n.created_at)}</span>
     ${n.source_name?`<span>المصدر: ${escapeHtml(n.source_name)}</span>`:""}
     ${Number.isFinite(+n.views)?`<span>${(+n.views)+1} مشاهدة</span>`:""}
   </div>
   ${n.image_url?`<div class="article-image"><img src="${escapeHtml(n.image_url)}" alt="${escapeHtml(n.title)}" fetchpriority="high"></div>`:""}
   ${n.summary?`<div class="article-summary">${escapeHtml(n.summary)}</div>`:""}
   <div class="article-content">${nl2p(n.content)}</div>
   ${shareButtons(n,canonical.toString())}
   ${n.source_url?`<div class="source-box">المصدر الأصلي: <a href="${escapeHtml(n.source_url)}" target="_blank" rel="noopener noreferrer nofollow">فتح المصدر ↗</a></div>`:""}`;

  const copy=document.getElementById("copyLinkBtn");
  if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(canonical.toString());copy.textContent="تم النسخ"}catch{copy.textContent="تعذر النسخ"}};

  document.getElementById("latestSide").innerHTML=related.length
    ? related.map(x=>`<div class="rank-item"><a href="article.html?id=${encodeURIComponent(x.id)}">${escapeHtml(x.title)}</a><small>${fmtDate(x.published_at||x.created_at)}</small></div>`).join("")
    : `<div class="empty">لا توجد أخبار ذات صلة حالياً.</div>`;
 }catch(e){
  console.error(e);
  root.innerHTML=emptyState("تعذر تحميل الخبر","تحقق من الاتصال بقاعدة البيانات.");
 }
})();