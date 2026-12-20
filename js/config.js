/* Cat Connoisseur site switches.
   catXperience: set to false to hide every Cat Xperience section, button and fact on the site.
   supabaseUrl / supabaseAnonKey: the website editor's connection (see supabase/README.md). Both are public values, safe
   in the page. Leave them empty and the editor at /admin/ runs in draft mode, and the kitten cards come from js/kittens.js. */
window.CC_CONFIG = {
  catXperience: true,
  supabaseUrl: "",       // e.g. "https://abcdefghijklmnop.supabase.co"  (Supabase > Project Settings > API > Project URL)
  supabaseAnonKey: "",   // the "anon public" key from the same page
};
if (!window.CC_CONFIG.catXperience) document.documentElement.classList.add("no-xp");
