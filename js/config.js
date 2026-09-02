// إعدادات الموقع
// ضع anon key فقط هنا. لا تضع Service Role Key أبداً في الموقع العام.
window.NABD_CONFIG = {
  supabaseUrl: "https://glxglzzfwhirkacerezy.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdseGdsenpmd2hpcmthY2VyZXp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgwMzIxNjEsImV4cCI6MjEwMzYwODE2MX0.kxnTARLhTTH3yaoo8olBVBfhghrUrH7egQ0ccQJnMNI",

  // الأفضل استخدام siteId إذا تعرف UUID الخاص بموقع مينوش نيوز.
  // إذا تركته فارغاً سيحاول الموقع إيجاد الموقع بواسطة slug.
  siteId: "",
  siteSlug: "minoosh-news",

  siteName: "مينوش نيوز",
  siteUrl: "", // اختياري: ضع الدومين النهائي مثل https://example.com
  pageSize: 12
};