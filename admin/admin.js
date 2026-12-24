/* Cat Connoisseur website editor (built on the HexaHessman editor).
   The list of every word and photo on the site comes from seed.json (written by tools/cms/cms.py on every build).
   Changes are kept in Supabase (or, before it is connected, in this browser) as {kind, o: original, t: new, scope}.
   Publish starts the GitHub workflow that writes them into the pages (see supabase/README.md). */
(() => {
"use strict";
const CFG = Object.assign({}, window.CC_CONFIG || {}, window.CC_CMS_CONFIG || {});   // js/config.js holds the two Supabase values
const FN = n => CFG.supabaseUrl.replace(/\/$/, "") + "/functions/v1/" + n;   // the two server functions live in Supabase (supabase/functions)
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s ?? "").replace(/\s+/g, " ").trim();
const ago = iso => {
  if (!iso) return "never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + " min ago";
  if (s < 86400) return Math.floor(s / 3600) + " h ago";
  if (s < 86400 * 7) return Math.floor(s / 86400) + " d ago";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const initials = s => (String(s || "?").replace(/@.*/, "").split(/[.\s_-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase();
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------- icons (thin line, Apple-like) ---------- */
const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  file: '<path d="M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v4h4M8.5 12h7M8.5 16h7"/>',
  type: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  layout: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 8.5h17M3.5 16h17"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-9 8.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.9c1.6.6 2.7 2.2 3 4.6"/>',
  send: '<path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4z"/>',
  more: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  arrow: '<path d="M7 17 17 7M9 7h8v8"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  desktop: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16.5V20"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 18h2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.5 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.5-3.6-8.5S9.5 6.1 12 3.5z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ic = n => `<i data-i="${n}"><svg viewBox="0 0 24 24">${ICONS[n] || ""}</svg></i>`;
const paintIcons = (root = document) => $$("i[data-i]:empty", root).forEach(el => { el.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[el.dataset.i] || ""}</svg>`; });

/* ---------- toast, modal, menu ---------- */
let toastT;
const toast = (msg, kind = "") => { const t = $("#toast"); t.textContent = msg; t.className = "toast" + (kind ? " toast--" + kind : ""); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3800); };
const modal = (html, onMount) => {
  const m = $("#modal"), box = $("#modalBox");
  box.innerHTML = `<button class="iconbtn modal__close" type="button" aria-label="Close">&times;</button>${html}`;
  m.hidden = false; paintIcons(box);
  const close = () => { m.hidden = true; box.innerHTML = ""; document.removeEventListener("keydown", key); };
  const key = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  $(".modal__close", box).onclick = close;
  m.onclick = e => { if (e.target === m) close(); };
  if (onMount) onMount(box, close);
  return close;
};
const confirmBox = (title, text, label = "OK", danger = false) => new Promise(res => modal(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="modal__foot"><button class="btn" data-no>Cancel</button><button class="btn ${danger ? "btn--danger" : "btn--dark"}" data-yes>${esc(label)}</button></div>`, (box, close) => {
  $("[data-no]", box).onclick = () => { close(); res(false); };
  $("[data-yes]", box).onclick = () => { close(); res(true); };
}));
const popMenu = (anchor, items) => {
  $$(".menu").forEach(m => m.remove());
  const m = document.createElement("div"); m.className = "menu";
  m.innerHTML = items.map((it, i) => `<button data-i="${i}">${esc(it[0])}</button>`).join("");
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.min(r.left, innerWidth - 200) + "px"; m.style.top = (r.top - m.offsetHeight - 8 > 0 ? r.top - m.offsetHeight - 8 : r.bottom + 8) + "px";
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; m.remove(); items[+b.dataset.i][1](); };
  setTimeout(() => document.addEventListener("click", function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("click", off); } }), 0);
};

/* ---------- the site's words and photos ---------- */
let SEED = { pages: [], shared: [], fields: {} };
let ALL = [], BYURL = {}, IMGUSE = {};
const F = k => SEED.fields[k];
const loadSeed = async () => {
  SEED = await (await fetch("seed.json?t=" + Date.now(), { cache: "no-store" })).json();
  ALL = SEED.pages.concat(SEED.shared);
  BYURL = Object.fromEntries(ALL.map(p => [p.url, p]));
  IMGUSE = {};
  for (const p of SEED.pages) for (const im of p.images) (IMGUSE[im.o] = IMGUSE[im.o] || { o: im.o, t: im.t, kind: im.kind, pages: [] }).pages.push(p.url);
};
const pageName = url => url === "@cats" ? "Cats" : url === "@fonts" ? "Fonts" : url === "@team" ? "Management team" : url === "@partners" ? "Partner logos" : url === "@insights" ? "Insights posts" : (BYURL[url] && BYURL[url].title) || url;
const whereText = (k, url) => {
  const w = (F(k).where || []).filter(u => u !== url);
  if (!w.length) return "";
  const pages = w.filter(u => !u.startsWith("@")).length, shared = w.filter(u => u.startsWith("@")).map(u => pageName(u));
  const bits = [];
  if (pages) bits.push(`${pages} other page${pages > 1 ? "s" : ""}`);
  if (shared.length) bits.push("the " + shared.join(" and ").toLowerCase());
  return "also on " + bits.join(" and ");
};

/* ---------- storage: this browser (draft mode) ---------- */
const LKEY = "cc-cms-v1";
const CATKEY = "cc-cats-draft";   // draft mode: the cats, where the website in this same browser can read them
const LocalStore = {
  _d: null,
  load() {
    if (this._d) return this._d;
    try { this._d = JSON.parse(localStorage.getItem(LKEY) || "null"); } catch (e) { this._d = null; }
    this._d = Object.assign({ edits: [], history: [], publishes: [] }, this._d || {});
    return this._d;
  },
  save() { try { localStorage.setItem(LKEY, JSON.stringify(this._d)); } catch (e) { toast("This browser's storage is full. Download the changes file.", "err"); } },
  async user() { return { email: "draft@this-browser", name: "You", role: "owner" }; },
  async edits() { return this.load().edits; },
  async upsert(row) { const d = this.load(); const i = d.edits.findIndex(e => e.kind === row.kind && e.o === row.o && e.scope === row.scope); row.updated_at = new Date().toISOString(); row.updated_by = "You"; if (i >= 0) d.edits[i] = row; else d.edits.push(row); this.save(); },
  async remove(kind, o, scope) { const d = this.load(); d.edits = d.edits.filter(e => !(e.kind === kind && e.o === o && e.scope === scope)); this.save(); },
  async history(limit = 200) { return this.load().history.slice(0, limit); },
  async addHistory(h) { const d = this.load(); d.history.unshift(Object.assign({ at: new Date().toISOString(), by: "You" }, h)); d.history = d.history.slice(0, 500); this.save(); },
  async publishes() { return this.load().publishes; },
  async upload(file) {
    if (file.size > 1.6e6) throw new Error("In draft mode files must be under 1.6 MB. Once the editor is connected, bigger photos and videos work.");
    return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  },
  async publish() { download(); const d = this.load(); d.publishes.unshift({ status: "done", created_at: new Date().toISOString(), requested_by: "You" }); this.save(); return { message: "Draft mode: the changes file was downloaded. Send it to your web developer to publish." }; },
  async cats() { try { const l = JSON.parse(localStorage.getItem(CATKEY) || "null"); if (Array.isArray(l)) return l; } catch (e) {} return seedCats(); },
  async saveCats(list) { try { localStorage.setItem(CATKEY, JSON.stringify(list)); } catch (e) { throw new Error("This browser's storage is full. Use smaller photos, or connect the editor."); } },
  async saveCat(row) { const l = await this.cats(), i = l.findIndex(c => c.id === row.id); if (i >= 0) l[i] = row; else l.push(row); await this.saveCats(l); },
  async removeCat(id) { await this.saveCats((await this.cats()).filter(c => c.id !== id)); },
  async signOut() {},
};

/* ---------- storage: Supabase (live) ---------- */
let sb = null;
const SupaStore = {
  _me: null,
  async user() {
    const { data } = await sb.auth.getUser();
    if (!data || !data.user) return null;
    const email = data.user.email.toLowerCase();
    const r = await sb.from("cms_users").select("email,name,role").ilike("email", email).maybeSingle();
    if (!r.data) return { email, name: email, role: null };
    return this._me = { email, name: r.data.name || email, role: r.data.role };
  },
  async edits() {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("cms_edits").select("kind,o,t,scope,page,updated_at,updated_by").order("id").range(from, from + 999);
      if (error) throw error;
      out.push(...data); if (data.length < 1000) break;
    }
    return out;
  },
  async upsert(row) {
    const r = Object.assign({}, row, { updated_at: new Date().toISOString(), updated_by: this._me && this._me.email });
    const { error } = await sb.from("cms_edits").upsert(r, { onConflict: "kind,o,scope" });
    if (error) throw error;
  },
  async remove(kind, o, scope) { const { error } = await sb.from("cms_edits").delete().match({ kind, o, scope }); if (error) throw error; },
  // every saved change at once (Clear all changes, 2026-12-10); each is logged as set back, so the activity shows it
  async clearAll(rows, mark) {
    const by = this._me && this._me.email;
    const { error } = await sb.from("cms_edits").delete().gte("id", 0);
    if (error) throw error;
    const log = rows.map(e => ({ kind: e.kind, o: e.o, scope: e.scope, page: e.page || null, before: e.t, after: null, by }));
    for (let i = 0; i < log.length; i += 500) await sb.from("cms_history").insert(log.slice(i, i + 500));
    if (mark) await sb.from("cms_publishes").insert({ requested_by: by, status: "cleared", edits: 0 });
  },
  async history(limit = 200) { const { data, error } = await sb.from("cms_history").select("*").order("at", { ascending: false }).limit(limit); if (error) throw error; return data; },
  async addHistory(h) { await sb.from("cms_history").insert(Object.assign({ by: this._me && this._me.email }, h)); },
  async publishes() { const { data } = await sb.from("cms_publishes").select("*").order("created_at", { ascending: false }).limit(30); return data || []; },
  async upload(file) {
    const name = `${Date.now()}-${file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-")}`;
    const { error } = await sb.storage.from("media").upload(name, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
    if (error) throw error;
    const url = sb.storage.from("media").getPublicUrl(name).data.publicUrl;
    await sb.from("cms_media").insert({ path: name, url, name: file.name, created_by: this._me && this._me.email });
    return url;
  },
  async token() { const { data } = await sb.auth.getSession(); return data.session && data.session.access_token; },
  async publish() {
    const r = await fetch(FN("publish"), { method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.supabaseAnonKey, Authorization: "Bearer " + await this.token() }, body: "{}" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Publishing failed.");
    return j;
  },
  async team(body) {
    const r = await fetch(FN("users"), { method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.supabaseAnonKey, Authorization: "Bearer " + await this.token() }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "That did not work.");
    return j;
  },
  async cats() { const { data, error } = await sb.from("cats").select("*").order("sort").order("created_at"); if (error) throw error; return data || []; },
  async saveCat(row) { const { error } = await sb.from("cats").upsert(Object.assign({}, row, { updated_at: new Date().toISOString(), updated_by: this._me && this._me.email }), { onConflict: "id" }); if (error) throw error; },
  async saveCats(list) { for (const c of list) await this.saveCat(c); },
  async removeCat(id) { const { error } = await sb.from("cats").delete().eq("id", id); if (error) throw error; },
  async signOut() { await sb.auth.signOut(); },
};
const Store = LIVE ? SupaStore : LocalStore;

/* ---------- state ---------- */
let ME = null, EDITS = new Map(), HIST = [], PUBS = [];
const ek = (kind, o, scope) => kind + "\u0001" + o + "\u0001" + scope;
const loadEdits = async () => { EDITS = new Map((await Store.edits()).map(e => [ek(e.kind, e.o, e.scope), e])); };
const editFor = (kind, o, url) => EDITS.get(ek(kind, o, url)) || EDITS.get(ek(kind, o, "*")) || null;
const textNow = (k, url) => { const e = editFor("text", F(k).o, url); return e ? e.t : F(k).o; };
const imgNow = (o, url) => { const e = editFor("image", o, url); return e ? e.t : o; };
const lastPublish = () => PUBS.find(p => p.status === "done") || null;
/* "Clear all changes" when nothing had ever been published leaves a "cleared" mark: the activity before it is hidden,
   so the editor starts fresh with nothing waiting */
const afterClear = h => { const c = PUBS.find(p => p.status === "cleared"); return c ? h.filter(x => new Date(x.at) > new Date(c.created_at)) : h; };
const pending = () => {
  const since = lastPublish() ? new Date(lastPublish().created_at).getTime() : 0;
  const seen = new Set();
  for (const h of HIST) if (h.scope !== "@cats" && new Date(h.at).getTime() > since) seen.add(ek(h.kind, h.o, h.scope));
  return seen.size;
};
/* the changes waiting to be published, newest first, one line each (user, 2026-11-17: say what they are) */
const pendingList = () => {
  const since = lastPublish() ? new Date(lastPublish().created_at).getTime() : 0;
  const seen = new Set(), out = [];
  for (const h of HIST) { if (h.scope === "@cats" || new Date(h.at).getTime() <= since) continue; const k = ek(h.kind, h.o, h.scope); if (seen.has(k)) continue; seen.add(k); out.push(h); }
  return out;
};
function changeLine(h) {
  const cut = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  const where = h.page && h.scope !== "@fonts" ? " · " + pageName(h.page) : "";
  try {
    if (h.scope === "@cats") return h.after == null ? `Cat removed: ${cut(h.before, 30)}` : cut(h.after, 44);
    if (h.scope === "@fonts") return fontLine(h);
    if (isList(h.scope)) return listLine(h);
    if (h.kind === "image") return (h.after ? (isVid(h.after) ? "Video put in" : "Photo replaced") : "Photo set back to the original") + where;
  } catch (e) {}
  return (h.after == null ? `Set back: “${cut(h.o, 34)}”` : `“${cut(h.after, 40)}”`) + where;
}
const refreshPub = () => {
  const list = pendingList(), n = list.length, lp = lastPublish();
  $("#pubTitle").textContent = n ? `${n} change${n > 1 ? "s" : ""} waiting` : "Everything is published";
  $("#pubText").textContent = n ? "Publish to put them on the website." : lp ? `Last published ${ago(lp.created_at)}.` : "Your changes go live when you publish.";
  const ul = $("#pubList");
  if (ul) ul.innerHTML = list.slice(0, 3).map(h => `<li>${esc(changeLine(h))}</li>`).join("") + (n > 3 ? `<li class="more"><a href="#/activity">and ${n - 3} more</a></li>` : "");
  $("#publishBtn").disabled = !n && LIVE;
};
let saving = 0;
const saveState = (txt, on) => { const s = $("#saveState"); s.textContent = txt; s.classList.toggle("on", !!on); };

/* save one change. scope '*' = everywhere these words appear, or a page address = that page only */
async function setText(k, url, value, onlyHere) {
  const o = F(k).o, v = value.replace(/\s+$/g, "").replace(/^\s+/g, "");
  const scope = onlyHere ? url : "*";
  const other = onlyHere ? "*" : url;
  const before = (EDITS.get(ek("text", o, scope)) || {}).t ?? o;
  saving++; saveState("Saving…");
  try {
    if (EDITS.has(ek("text", o, other)) && url && !url.startsWith("@")) {   // moved between "this page" and "everywhere"
      if (onlyHere === false) { await Store.remove("text", o, other); EDITS.delete(ek("text", o, other)); }
    }
    if (!v || v === o) { if (EDITS.has(ek("text", o, scope))) { await Store.remove("text", o, scope); EDITS.delete(ek("text", o, scope)); } }
    else { const row = { kind: "text", o, t: v, scope, page: url }; await Store.upsert(row); EDITS.set(ek("text", o, scope), Object.assign({ updated_at: new Date().toISOString(), updated_by: ME.email }, row)); }
    if (before !== (v || o)) { const h = { kind: "text", o, scope, page: url, before, after: v && v !== o ? v : null, at: new Date().toISOString(), by: ME.email }; HIST.unshift(h); await Store.addHistory(h); }
    saveState("All changes saved", true);
  } catch (e) { console.error(e); saveState(""); toast("Could not save: " + (e.message || e), "err"); }
  finally { saving--; refreshPub(); }
}
async function setImage(o, url, value, onlyHere) {
  const scope = onlyHere ? url : "*";
  const before = (EDITS.get(ek("image", o, scope)) || {}).t ?? o;
  try {
    if (!value || value === o) { await Store.remove("image", o, scope); EDITS.delete(ek("image", o, scope)); }
    else { const row = { kind: "image", o, t: value, scope, page: url }; await Store.upsert(row); EDITS.set(ek("image", o, scope), Object.assign({ updated_at: new Date().toISOString() }, row)); }
    const h = { kind: "image", o, scope, page: url, before, after: value && value !== o ? value : null, at: new Date().toISOString(), by: ME.email };
    HIST.unshift(h); await Store.addHistory(h);
    saveState("All changes saved", true);
  } catch (e) { console.error(e); toast("Could not save: " + (e.message || e), "err"); }
  refreshPub();
}

/* the changes file (draft mode) */
function download() {
  const edits = [...EDITS.values()];
  const out = { edits: edits.filter(e => e.kind === "text").map(e => ({ o: e.o, t: e.t, scope: e.scope })), images: edits.filter(e => e.kind === "image").map(e => ({ o: e.o, t: e.t, scope: e.scope })) };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
  a.download = "catconnoisseur-changes.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- router ---------- */
const view = () => $("#view");
const route = () => {
  const h = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = h.split("?");
  const q = new URLSearchParams(qs || "");
  $$("#nav a").forEach(a => a.classList.toggle("on", ("/" + a.dataset.r) === path || (a.dataset.r === "insights" && path === "/post") || (a.dataset.r === "dashboard" && path === "/") || (a.dataset.r === "pages" && path === "/page") || (a.dataset.r === "shared" && path === "/page" && (q.get("u") || "").startsWith("@"))));
  if (path === "/page" && (q.get("u") || "").startsWith("@")) $('#nav a[data-r="pages"]').classList.remove("on");
  $("#app").classList.remove("sideopen");
  window.scrollTo(0, 0);
  view().onclick = null; view().onchange = null;   // the team and logo screens set their own
  if (path === "/pages") return viewPages(q);
  if (path === "/page") return viewEditor(q.get("u"), q.get("k"));
  if (path === "/shared") return viewShared();
  if (path === "/photos") return viewPhotos(q);
  if (path === "/cats") return viewCats();
  if (path === "/fonts") return viewFonts();
  if (path === "/activity") return viewActivity();
  if (path === "/team") return viewTeam();
  if (path === "/people") return viewPeople();
  if (path === "/logos") return viewLogos();
  if (path === "/insights") return viewInsights();
  if (path === "/post") return viewPost(q.get("id"));
  if (path === "/search") return viewSearch(q.get("q") || "");
  return viewDashboard();
};
const go = h => { if (location.hash === h) route(); else location.hash = h; };

/* ---------- page status ---------- */
const pageChanged = p => {
  // a page counts as changed when any of its words or photos differ from the original
  for (const f of p.fields) { const o = F(f.k).o; if (EDITS.has(ek("text", o, p.url)) || EDITS.has(ek("text", o, "*"))) return true; }
  for (const im of p.images) if (EDITS.has(ek("image", im.o, p.url)) || EDITS.has(ek("image", im.o, "*"))) return true;
  return false;
};
const pageWaiting = p => {
  for (const f of p.fields) if (textNow(f.k, p.url) !== F(f.k).t) return true;
  for (const im of p.images) if (imgNow(im.o, p.url) !== im.t) return true;
  return false;
};
const statusDot = p => pageWaiting(p) ? '<span class="dot dot--wait">Waiting to publish</span>' : pageChanged(p) ? '<span class="dot dot--live">Edited, live</span>' : '<span class="dot">Original</span>';

/* ---------- dashboard ---------- */
async function viewDashboard() {
  const hr = new Date().getHours(), hello = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const first = (ME.name || "").split(/[\s@.]/)[0];
  const words = Object.keys(SEED.fields).length, photos = Object.keys(IMGUSE).length;
  const edited = [...EDITS.values()].length;
  // changes per day, last 14 days: dark = still live now, grey = since undone
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
  const counts = days.map(d => { const a = d.getTime(), b = a + 86400000; const hs = HIST.filter(h => { const t = new Date(h.at).getTime(); return t >= a && t < b; }); return [hs.filter(h => h.after != null).length, hs.filter(h => h.after == null).length]; });
  const max = Math.max(4, ...counts.map(c => Math.max(c[0], c[1])));
  // pages by area, and how many of each have been edited
  const areas = ["Home", "Kittens", "Cat Hotel", "Company", "Blog", "Legal"];
  const byArea = areas.map(a => { const ps = SEED.pages.filter(p => p.area === a); return { a, n: ps.length, e: ps.filter(pageChanged).length }; });
  const editedPages = SEED.pages.filter(pageChanged).length;
  const C = 2 * Math.PI * 52, frac = SEED.pages.length ? editedPages / SEED.pages.length : 0, wait = SEED.pages.filter(pageWaiting).length / Math.max(1, SEED.pages.length);
  view().innerHTML = `
    <div class="pagehead"><div class="grow"><h1>${hello}${first ? ", " + esc(first[0].toUpperCase() + first.slice(1)) : ""}</h1><p class="muted">Add your cats, or change any words or photo on the website.</p></div>
      <a class="btn" href="#/pages">${ic("edit")}<span>Edit a page</span></a><a class="btn btn--dark" href="#/cats">${ic("plus")}<span>Add a cat</span></a></div>
    <div class="stats">
      <div class="stat"><span>Pages</span><b>${SEED.pages.length}</b><span class="chip-ic">${ic("file")}</span></div>
      <div class="stat"><span>Texts you can edit</span><b>${words.toLocaleString()}</b><span class="chip-ic">${ic("sparkle")}</span></div>
      <div class="stat"><span>Waiting to publish</span><b>${pending()}</b><span class="chip-ic">${ic("send")}</span></div>
      <div class="stat"><span>Last published</span><b style="font-size:18px;padding-top:5px">${esc(ago(lastPublish() && lastPublish().created_at))}</b><span class="chip-ic">${ic("clock")}</span></div>
    </div>
    ${lostBox()}
    <div class="grid3">
      <div class="card"><div class="card__head"><h2>Pages edited</h2><a class="iconbtn" href="#/pages" aria-label="All pages">${ic("arrow")}</a></div>
        <div class="card__body">
          <div class="donut"><svg width="150" height="150" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" stroke="#eeeef1" stroke-width="13"/>
            <circle cx="60" cy="60" r="52" fill="none" stroke="#a1a1a6" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(C * Math.max(frac, 0.0001)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>
            <circle cx="60" cy="60" r="52" fill="none" stroke="#1d1d1f" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(C * Math.max(wait, 0.0001)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>
            <text x="60" y="58" text-anchor="middle" font-size="22" font-weight="600" fill="#1d1d1f">${editedPages}</text>
            <text x="60" y="75" text-anchor="middle" font-size="9" fill="#86868b">of ${SEED.pages.length} pages</text></svg></div>
          <div class="legend"><span><i style="background:#1d1d1f"></i>Waiting</span><span><i style="background:#a1a1a6"></i>Edited</span><span><i style="background:#eeeef1"></i>Original</span></div>
        </div></div>
      <div class="card"><div class="card__head"><h2>Changes, last 14 days</h2><a class="iconbtn" href="#/activity" aria-label="Activity">${ic("arrow")}</a></div>
        <div class="card__body">
          <div class="legend" style="margin-bottom:6px"><span><i style="background:#1d1d1f"></i>Changed</span><span><i style="background:#a1a1a6"></i>Undone</span></div>
          <div class="bars">${counts.map(c => `<div><span style="height:${(c[0] / max * 100).toFixed(1)}%"></span><span class="g" style="height:${(c[1] / max * 100).toFixed(1)}%"></span></div>`).join("")}</div>
          <div class="bars-x">${days.map((d, i) => `<span>${i % 2 ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>`).join("")}</div>
        </div></div>
      <div class="card"><div class="card__head"><h2>Recent activity</h2><a class="iconbtn" href="#/activity" aria-label="Activity">${ic("arrow")}</a></div>
        <div class="res">${HIST.slice(0, 5).map(h => `<a href="${h.scope === "@cats" ? "#/cats" : h.scope === "@fonts" ? "#/fonts" : h.scope === "@team" ? "#/people" : h.scope === "@partners" ? "#/logos" : h.scope === "@insights" ? "#/insights" : h.page ? "#/page?u=" + encodeURIComponent(h.page) : "#/activity"}"><span class="txt">${h.scope === "@fonts" ? esc(fontLine(h)) : isList(h.scope) ? esc(listLine(h)) : h.kind === "image" ? "Photo replaced" : esc((h.after ?? h.o).slice(0, 70))}</span><span class="meta">${esc(h.page ? pageName(h.page) : "")} · ${esc(ago(h.at))}${h.after == null ? " · undone" : ""}</span></a>`).join("") || '<div class="empty">No changes yet. Pick a page and click any words to change them.</div>'}</div></div>
    </div>
    <div class="card"><div class="card__head"><h2>${ic("file")} All pages</h2></div>
      <div class="card__body">${pagesTable(SEED.pages)}</div></div>`;
  paintIcons(view()); bindRows(); bindLost();
}
/* saved changes whose original words or photo are no longer on the website (the developer rewrote them since):
   publishing them does nothing, so say so and let the editor make them again or clear them (2026-12-03) */
const lostEdits = () => {
  const words = new Set(Object.values(SEED.fields).map(f => f.o));
  const pics = new Set(Object.keys(IMGUSE).map(o => o.split("?")[0]));
  return [...EDITS.values()].filter(e => !String(e.scope).startsWith("@") && (e.kind === "image" ? !pics.has(String(e.o).split("?")[0]) : !words.has(e.o)));
};
function lostBox() {
  const L = lostEdits();
  if (!L.length) return "";
  const cut = (t, n) => { t = norm(t); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  return `<div class="card lost"><div class="card__head"><h2>${L.length > 1 ? L.length + " saved changes no longer match" : "1 saved change no longer matches"} the website</h2></div>
    <div class="card__body"><p class="muted small">The words or photo ${L.length > 1 ? "these were" : "this was"} made to have since been rewritten on the website, so publishing ${L.length > 1 ? "them" : "it"} changes nothing. If ${L.length > 1 ? "they are" : "it is"} still wanted, open the page and make ${L.length > 1 ? "them" : "it"} again on the new words, then clear the old one here.</p></div>
    <div class="res">${L.map((e, i) => `<div class="act"><span class="what">${e.kind === "image" ? "Photo change for " + esc(String(e.o).split("/").pop()) : `<s>${esc(cut(e.o, 90))}</s> → ${esc(cut(e.t, 120))}`}</span>
      <button class="btn btn--sm" data-lost="${i}">Clear</button>
      <span class="meta">${esc(e.page ? pageName(e.page) : "")}${e.scope !== "*" ? " only" : ""}${e.updated_at ? " · " + esc(ago(e.updated_at)) : ""}</span></div>`).join("")}</div></div>`;
}
function bindLost() {
  const L = lostEdits();
  $$("[data-lost]", view()).forEach(b => b.onclick = async () => {
    const e = L[+b.dataset.lost];
    if (!await confirmBox("Clear this saved change?", "It no longer matches anything on the website, so clearing it changes nothing you can see.", "Clear")) return;
    try { await Store.remove(e.kind, e.o, e.scope); EDITS.delete(ek(e.kind, e.o, e.scope)); toast("Cleared."); viewDashboard(); }
    catch (er) { toast("Could not clear: " + (er.message || er), "err"); }
  });
}
const pagesTable = ps => `<div class="tablewrap"><table class="table"><thead><tr><th>${ic("file")}Page</th><th class="hide-s">${ic("layout")}Section</th><th class="hide-s">${ic("edit")}Texts</th><th class="hide-s">${ic("image")}Photos</th><th>${ic("globe")}Status</th></tr></thead><tbody>
  ${ps.map(p => `<tr data-go="#/page?u=${encodeURIComponent(p.url)}"><td class="t">${esc(p.title)}<span class="url">${esc(p.url.startsWith("@") ? "On every page" : p.url)}</span></td><td class="hide-s">${esc(p.area)}</td><td class="hide-s">${p.fields.length}</td><td class="hide-s">${p.images.length}</td><td>${statusDot(p)}</td></tr>`).join("")}
  </tbody></table></div>`;
const bindRows = () => $$("tr[data-go]", view()).forEach(tr => tr.onclick = () => go(tr.dataset.go));

/* ---------- pages ---------- */
let pagesFilter = "All";
function viewPages() {
  const areas = ["All", "Home", "Kittens", "Cat Hotel", "Company", "Blog", "Legal"];
  const draw = () => {
    const ps = SEED.pages.filter(p => pagesFilter === "All" || p.area === pagesFilter);
    $("#pagesBody").innerHTML = pagesTable(ps); paintIcons($("#pagesBody")); bindRows();
    $$(".chip", view()).forEach(c => c.classList.toggle("on", c.dataset.a === pagesFilter));
  };
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Pages</h1><p class="muted">Open a page to change its words and photos. You can also click straight on the words in the preview.</p></div></div>
    <div class="chips">${areas.map(a => `<button class="chip" data-a="${esc(a)}">${esc(a)}</button>`).join("")}</div>
    <div class="card"><div class="card__body" id="pagesBody"></div></div>`;
  $$(".chip", view()).forEach(c => c.onclick = () => { pagesFilter = c.dataset.a; draw(); });
  draw();
}
function viewShared() {
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Menu, footer and shared parts</h1><p class="muted">The menu and footer appear on every page. The other parts here are drawn by the site itself: the offices on the Contact page, the reference prices on the Commodities page, and a few buttons.</p></div></div>
    <div class="card"><div class="card__body">${pagesTable(SEED.shared)}</div></div>`;
  paintIcons(view()); bindRows();
}

/* ---------- the page editor ---------- */
let PV = null;   // the live preview: { url, frame, index: Map(text -> [nodes]), imgs }
function viewEditor(url, focusKey) {
  const p = BYURL[url];
  if (!p) { view().innerHTML = '<div class="empty">That page was not found.</div>'; return; }
  const shared = url.startsWith("@");
  const pvUrl = "../" + (shared ? "index.html" : p.file);   // the pages sit one folder up from /admin/
  // group the boxes by section
  const groups = [];
  const meta = p.fields.filter(f => f.tag === "title" || f.tag === "meta");
  if (meta.length) groups.push({ name: "Google and browser tab", fields: meta, shut: true });
  for (const f of p.fields) {
    if (f.tag === "title" || f.tag === "meta") continue;
    const name = f.sec || (shared ? p.title : "Top of the page");
    let g = groups[groups.length - 1];
    if (!g || g.name !== name || g.meta) { g = { name, fields: [] }; groups.push(g); }
    g.fields.push(f);
  }
  const box = f => {
    const k = f.k, v = textNow(k, url), o = F(k).o, live = F(k).t;
    const onlyHere = EDITS.has(ek("text", o, url)) && !shared;
    const w = whereText(k, url);
    const changed = v !== o, waiting = v !== live;
    const big = /^h[12]$/.test(f.tag);
    return `<div class="fld${changed ? " changed" : ""}" data-k="${k}" id="f-${k}">
      <div class="fld__top"><span class="lbl">${esc(f.label)}</span>${w ? `<span class="where">· ${esc(w)}</span>` : ""}<span class="state">${waiting ? '<span class="badge">Not published</span>' : changed ? '<span class="badge badge--live">Edited</span>' : ""}</span></div>
      <textarea rows="1" class="${big ? "big" : ""}" spellcheck="true">${esc(v)}</textarea>
      <div class="fld__foot">${w && !shared ? `<label><input type="checkbox" data-only ${onlyHere ? "checked" : ""}> Only on this page</label>` : ""}${changed ? `<button class="linkbtn" data-reset type="button">Back to the original</button>` : ""}</div>
    </div>`;
  };
  view().innerHTML = `
    <div class="pagehead"><div class="grow">
      <a class="muted small" href="${shared ? "#/shared" : "#/pages"}" style="display:inline-flex;align-items:center;gap:4px">${ic("back")}${shared ? "Menu, footer and shared parts" : "Pages"}</a>
      <h1 style="margin-top:6px">${esc(p.title)}</h1><p class="muted">${shared ? "Shown on every page" : esc(url)} · ${p.fields.length} texts${p.images.length ? " · " + p.images.length + " photos" : ""}</p></div>
      ${shared ? "" : `<a class="btn" href="${esc(pvUrl)}" target="_blank" rel="noopener">${ic("external")}<span>Open page</span></a>`}</div>
    <div class="ed">
      <div class="ed__list">
        <div class="ed__tools"><input type="search" id="fq" placeholder="Find on this page…"></div>
        ${groups.map((g, gi) => `<section class="grp${g.shut ? " shut" : ""}" data-g="${gi}"><div class="grp__head"><b>${esc(g.name)}</b><span>${g.fields.length}</span>${ic("chevron")}</div><div class="grp__body">${g.fields.map(box).join("")}</div></section>`).join("")}
        ${p.images.length ? `<section class="grp" data-g="photos"><div class="grp__head"><b>Photos</b><span>${p.images.length}</span>${ic("chevron")}</div><div class="grp__body"><div class="edphotos">${p.images.map(im => photoCard(im.o, url)).join("")}</div></div></section>` : ""}
      </div>
      <div class="pv"><div class="pv__bar"><span class="url">${esc(new URL(pvUrl, location.href).href)}</span>
        <div class="seg"><button class="on" data-dev="desktop">${ic("desktop")}Desktop</button><button data-dev="phone">${ic("phone")}Phone</button></div></div>
        <div class="pv__stage" id="stage"><iframe id="pvf" title="Preview" src="${esc(pvUrl)}${pvUrl.includes("?") ? "&" : "?"}cms-preview=1"></iframe><div class="pv__hint" id="pvHint">Click any words in the preview to change them</div></div></div>
    </div>`;
  paintIcons(view());
  const list = $(".ed__list", view());
  // boxes grow with their words
  const fit = ta => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px"; };
  $$("textarea", list).forEach(fit);
  $$(".grp__head", list).forEach(h => h.onclick = () => { h.parentNode.classList.toggle("shut"); $$("textarea", h.parentNode).forEach(fit); });
  // typing: show it in the preview at once, save a moment later
  const savers = {};
  list.addEventListener("input", e => {
    const ta = e.target.closest("textarea"); if (!ta) return;
    fit(ta);
    const fl = ta.closest(".fld"), k = fl.dataset.k;
    pvSetText(k, url, ta.value);
    fl.classList.toggle("changed", norm(ta.value) !== F(k).o);
    saveState("Editing…");
    (savers[k] = savers[k] || debounce(async () => { const only = $("[data-only]", fl); await setText(k, url, norm(ta.value), !!(only && only.checked)); paintState(fl); }, 650))();
  });
  list.addEventListener("change", async e => {
    const cb = e.target.closest("[data-only]"); if (!cb) return;
    const fl = cb.closest(".fld"), k = fl.dataset.k, o = F(k).o, ta = $("textarea", fl);
    if (cb.checked) { await setText(k, url, norm(ta.value), true); if (EDITS.has(ek("text", o, "*"))) { /* keep the everywhere change for the other pages */ } }
    else { if (EDITS.has(ek("text", o, url))) { await Store.remove("text", o, url); EDITS.delete(ek("text", o, url)); } await setText(k, url, norm(ta.value), false); }
    paintState(fl);
  });
  list.addEventListener("click", async e => {
    const r = e.target.closest("[data-reset]");
    if (r) {
      const fl = r.closest(".fld"), k = fl.dataset.k, ta = $("textarea", fl), only = $("[data-only]", fl);
      ta.value = F(k).o; fit(ta); pvSetText(k, url, ta.value);
      await setText(k, url, F(k).o, !!(only && only.checked));
      if (only && only.checked) { only.checked = false; }
      paintState(fl); return;
    }
    const ph = e.target.closest("[data-photo]");
    if (ph) photoModal(ph.dataset.photo, url, () => { const c = ph; c.outerHTML = photoCard(ph.dataset.photo, url); paintIcons(list); pvSetImg(ph.dataset.photo, url); });
  });
  const paintState = fl => {
    const k = fl.dataset.k, v = textNow(k, url), o = F(k).o, live = F(k).t;
    fl.classList.toggle("changed", v !== o);
    $(".state", fl).innerHTML = v !== live ? '<span class="badge">Not published</span>' : v !== o ? '<span class="badge badge--live">Edited</span>' : "";
    const foot = $(".fld__foot", fl);
    const has = $("[data-reset]", foot);
    if (v !== o && !has) foot.insertAdjacentHTML("beforeend", '<button class="linkbtn" data-reset type="button">Back to the original</button>');
    if (v === o && has) has.remove();
  };
  // find on this page
  $("#fq").addEventListener("input", e => {
    const q = norm(e.target.value).toLowerCase();
    $$(".fld", list).forEach(fl => { fl.hidden = !!q && !$("textarea", fl).value.toLowerCase().includes(q); });
    $$(".grp", list).forEach(g => { if (g.dataset.g === "photos") return; const any = $$(".fld", g).some(fl => !fl.hidden); g.hidden = !!q && !any; if (q && any) g.classList.remove("shut"); });
  });
  // preview: desktop / phone
  const stage = $("#stage"), frame = $("#pvf");
  let dev = "desktop";
  const size = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (dev === "phone") { const w = 390, h = 844, s = Math.min(1, (H - 40) / h, (W - 40) / w); Object.assign(frame.style, { width: w + "px", height: h + "px", transform: `scale(${s})`, left: ((W - w * s) / 2) + "px", top: "20px" }); }
    else { const w = Math.max(1280, W), s = W / w; Object.assign(frame.style, { width: w + "px", height: (H / s) + "px", transform: `scale(${s})`, left: "0", top: "0" }); }
    stage.classList.toggle("phone", dev === "phone");
  };
  $$("[data-dev]", view()).forEach(b => b.onclick = () => { dev = b.dataset.dev; $$("[data-dev]", view()).forEach(x => x.classList.toggle("on", x === b)); size(); });
  size(); addEventListener("resize", size);
  frame.addEventListener("load", () => pvMount(frame, p, url));
  setTimeout(() => { const h = $("#pvHint"); if (h) h.hidden = true; }, 6000);
  if (focusKey) setTimeout(() => focusField(focusKey), 60);
}
function focusField(k) {
  const fl = $("#f-" + k); if (!fl) return;
  const g = fl.closest(".grp"); if (g) g.classList.remove("shut");
  fl.hidden = false;
  fl.scrollIntoView({ behavior: "smooth", block: "center" });
  const ta = $("textarea", fl); ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px";
  setTimeout(() => ta.focus({ preventScroll: true }), 250);
  fl.classList.add("flash"); setTimeout(() => fl.classList.remove("flash"), 1400);
}

/* the preview knows which words on the page belong to which box */
function pvMount(frame, p, url) {
  let doc; try { doc = frame.contentDocument; } catch (e) { return; }
  if (!doc) return;
  const st = doc.createElement("style");
  st.textContent = `[data-cms-hit]{outline:2px solid rgba(0,113,227,.55)!important;outline-offset:3px;border-radius:3px;cursor:text!important}`;
  doc.head.appendChild(st);
  // the boxes on this page, and the menu, footer and other shared parts that show on it
  const keys = new Map();
  for (const f of p.fields) keys.set(f.k, url);
  for (const s of SEED.shared) for (const f of s.fields) if (!keys.has(f.k)) keys.set(f.k, s.url);
  const index = () => {   // live text -> [text nodes]
    const map = new Map(), w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentNode && /^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    for (let n; (n = w.nextNode());) { const t = norm(n.nodeValue); if (t) (map.get(t) || map.set(t, []).get(t)).push(n); }
    return map;
  };
  PV = { frame, doc, url, keys, shown: new Map() };
  // show the saved (not yet published) changes in the preview, once the page has drawn its menu and footer
  const paintDrafts = () => {
    const idx = index();
    for (const [k, u] of keys) {
      const live = F(k).t, now = textNow(k, u === url ? url : u);
      if (now !== live) { if (idx.has(live)) { for (const n of idx.get(live)) n.nodeValue = n.nodeValue.replace(n.nodeValue.trim(), now); } else pvReplace(doc, live, now); }
      PV.shown.set(k, now);
    }
    for (const im of p.images) { const now = imgNow(im.o, url); if (now !== im.t) pvMedia(doc, im.o, im.t, now); }
  };
  pvFonts(doc);
  setTimeout(paintDrafts, 700); setTimeout(paintDrafts, 1800);
  // click any words: open their box
  const findKey = el => {
    for (let e = el, i = 0; e && i < 5 && e !== doc.body; e = e.parentElement, i++) {
      const t = norm(e.innerText || e.textContent);
      if (!t) continue;
      for (const [k] of keys) if (PV.shown.get(k) === t || (!PV.shown.has(k) && F(k).t === t)) return k;
    }
    return null;
  };
  let hit = null;
  doc.addEventListener("mouseover", e => { const k = findKey(e.target); if (hit) hit.removeAttribute("data-cms-hit"); hit = k ? e.target : null; if (hit) hit.setAttribute("data-cms-hit", ""); }, true);
  doc.addEventListener("click", e => {
    const a = e.target.closest("a, button");
    const k = findKey(e.target);
    if (a || k) { e.preventDefault(); e.stopPropagation(); }
    if (!k) { if (a) toast("Links are switched off in the preview so you can click words. Use Open page to browse."); return; }
    if (keys.get(k) !== url) {   // a menu or footer text: edit it in its own place
      const s = BYURL[keys.get(k)];
      confirmBox("This is part of the " + s.title.toLowerCase(), "It shows on every page. Open the " + s.title.toLowerCase() + " to change it?", "Open").then(y => y && go(`#/page?u=${encodeURIComponent(s.url)}&k=${k}`));
      return;
    }
    focusField(k);
  }, true);
}
/* swap words in the preview. Most headings and paragraphs fade in word by word (assets/words.js wraps each word in its
   own tag), so when no single run of text matches, the smallest tags whose whole text matches get the new words. */
function pvReplace(doc, before, now) {
  let hit = 0;
  const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) if (norm(n.nodeValue) === before) { n.nodeValue = n.nodeValue.replace(n.nodeValue.trim(), now); hit++; }
  if (hit) return hit;
  for (const el of doc.body.querySelectorAll("*")) {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|svg)$/i.test(el.tagName) || norm(el.textContent) !== before) continue;
    if ([...el.children].some(c => norm(c.textContent) === before)) continue;   // a tag inside holds all of it: change that one
    el.textContent = now; hit++;
  }
  return hit;
}
function pvSetText(k, url, value) {
  if (!PV || !PV.doc) return;
  const before = PV.shown.has(k) ? PV.shown.get(k) : F(k).t, now = norm(value) || F(k).o;
  if (before === now) return;
  pvReplace(PV.doc, before, now);
  // a Google map whose place is this box: show the new place (after a short pause, so it doesn't reload on every key)
  $$("iframe[src*='google.']", PV.doc).forEach(f => {
    try { const u = new URL(f.src); if (!/\/maps/.test(u.pathname) || norm(u.searchParams.get("q") || "") !== before) return;
      u.searchParams.set("q", now); clearTimeout(f._t); f._t = setTimeout(() => { f.src = u.toString(); }, 700); } catch (e) {}
  });
  PV.shown.set(k, now);
}
function pvSetImg(o, url) {
  if (!PV || !PV.doc) return;
  const now = imgNow(o, url);
  pvMedia(PV.doc, o, (IMGUSE[o] || {}).t, now);
}
/* in the preview, put the new photo or video in the spot that showed o (or its published version t) */
function pvMedia(doc, o, t, now) {
  $$("img, video, video source", doc).forEach(el => {
    const s = el.getAttribute("data-cms-o") || el.getAttribute("src");
    if (!s || (s !== o && s !== t)) return;
    if (el.tagName === "SOURCE") { if (isVid(now)) { el.src = now; el.parentNode.load(); } return; }
    const wantVid = isVid(now);
    if ((el.tagName === "VIDEO") === wantVid) { el.setAttribute("srcset", ""); el.setAttribute("sizes", ""); el.src = now; el.setAttribute("data-cms-o", o); return; }
    const n = doc.createElement(wantVid ? "video" : "img");
    for (const a of ["class", "id", "style", "width", "height"]) if (el.hasAttribute(a)) n.setAttribute(a, el.getAttribute(a));
    if (wantVid) { n.classList.add("cms-vid"); n.muted = true; n.loop = true; n.autoplay = true; n.playsInline = true; n.setAttribute("muted", ""); }
    else { n.classList.toggle("cms-vid", false); n.alt = el.getAttribute("aria-label") || ""; }
    n.setAttribute("data-cms-o", o); n.src = now; el.replaceWith(n); if (wantVid) n.play().catch(() => {});
  });
}

/* ---------- photos ---------- */
const imgSrc = s => /^(https?:|data:|blob:|\/)/.test(s || "") ? s : "../" + s;   // site paths, Supabase links and (draft mode) data links all work as they are
const isVid = u => /^data:video\/|\.(mp4|webm|mov|m4v)(\?|$)/i.test(u || "");
const thumb = (u, cls) => isVid(u) ? `<video class="${cls}" src="${esc(imgSrc(u))}#t=0.5" muted playsinline preload="metadata"></video>` : "";
function photoCard(o, url) {
  const now = url ? imgNow(o, url) : imgNow(o, "*"), live = (IMGUSE[o] || {}).t || o;
  const name = o.split("?")[0].split("/").pop();
  const badge = now !== live ? '<span class="badge">Not published</span>' : now !== o ? '<span class="badge badge--live">Replaced</span>' : "";
  return `<div class="ph" data-photo="${esc(o)}"><div class="ph__img" style="${isVid(now) ? "" : `background-image:url('${esc(imgSrc(now)).replace(/'/g, "%27")}')`}">${thumb(now, "ph__vid")}${badge}${isVid(now) ? '<span class="ph__play" aria-hidden="true"></span>' : ""}</div><div class="ph__meta"><b>${esc(name)}</b><span>${(IMGUSE[o] || { pages: [] }).pages.length} page${(IMGUSE[o] || { pages: [] }).pages.length === 1 ? "" : "s"}</span></div></div>`;
}
function photoModal(o, url, done) {
  const use = IMGUSE[o] || { pages: [url] };
  const now = imgNow(o, url || "*");
  const onlyHere = url && EDITS.has(ek("image", o, url));
  const vidOnly = (IMGUSE[o] || {}).kind === "video", picOnly = (IMGUSE[o] || {}).kind === "share";
  const what = vidOnly ? "video" : picOnly ? "photo" : "photo or video";
  modal(`<h2>Replace ${vidOnly ? "video" : "photo"}</h2>
    ${isVid(now) ? `<video class="modal__img" src="${esc(imgSrc(now))}" muted loop autoplay playsinline controls></video>` : `<img class="modal__img" src="${esc(imgSrc(now))}" alt="">`}
    <p class="muted small">${esc(o.split("?")[0])}<br>Used on: ${use.pages.map(u => esc(pageName(u))).join(", ")}</p>
    ${url && use.pages.length > 1 ? `<label class="small"><input type="checkbox" id="phOnly" ${onlyHere ? "checked" : ""}> Only on ${esc(pageName(url))}</label>` : ""}
    <p class="muted small">Use the same shape (wide, tall or square) as the one it replaces, so it fits the layout.${vidOnly ? "" : " Photos: JPG or WebP, ideally under 600 KB."}${picOnly ? "" : " Videos: MP4, a few seconds long, under 20 MB. They play silently on a loop."}</p>
    <div class="modal__foot">${now !== o ? '<button class="btn" data-orig>Back to the original</button>' : ""}<button class="btn btn--dark" data-up>${ic("upload")}<span>Choose a new ${what}</span></button></div>`,
  (box, close) => {
    const scopeUrl = url || "*";
    const only = () => !!($("#phOnly", box) && $("#phOnly", box).checked);
    const orig = $("[data-orig]", box);
    if (orig) orig.onclick = async () => { await setImage(o, scopeUrl, o, only()); close(); done && done(); toast("Photo set back to the original."); };
    $("[data-up]", box).onclick = () => {
      const pick = $("#filePick"); pick.value = "";
      pick.accept = vidOnly ? "video/mp4,video/webm,video/quicktime" : picOnly ? "image/*" : "image/*,video/mp4,video/webm,video/quicktime";
      pick.onchange = async () => {
        const f = pick.files[0]; if (!f) return;
        const vid = /^video\//.test(f.type) || isVid(f.name);
        if (vidOnly && !vid) return toast("This spot holds a video: choose an MP4 video.", "err");
        if (picOnly && vid) return toast("This spot only takes a photo.", "err");
        if (vid && f.size > 50e6) return toast("That video is over 50 MB. Please use a shorter or smaller MP4 (under 20 MB is best).", "err");
        $("[data-up] span", box).textContent = "Uploading…";
        try { const u = await Store.upload(f); await setImage(o, scopeUrl, u, only()); close(); done && done(); toast((vid ? "Video" : "Photo") + " in place. Publish to put it on the website."); }
        catch (e) { toast(e.message || "Upload failed.", "err"); $("[data-up] span", box).textContent = "Choose a new " + what; }
      };
      pick.click();
    };
  });
}
function viewPhotos(q) {
  const filter = q.get("p") || "";
  const list = Object.values(IMGUSE).filter(x => !filter || x.pages.includes(filter));
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Photos and videos</h1><p class="muted">${list.length} photos and videos on the website. Click one to replace it with a new photo or a video.</p></div>
    <select id="phFilter" style="width:auto;min-width:220px"><option value="">All pages</option>${SEED.pages.filter(p => p.images.length).map(p => `<option value="${esc(p.url)}" ${p.url === filter ? "selected" : ""}>${esc(p.title)}</option>`).join("")}</select></div>
    <div class="photos">${list.map(x => photoCard(x.o, filter || null)).join("") || '<div class="empty">No photos.</div>'}</div>`;
  paintIcons(view());
  $("#phFilter").onchange = e => go("#/photos" + (e.target.value ? "?p=" + encodeURIComponent(e.target.value) : ""));
  $(".photos", view()).addEventListener("click", e => { const c = e.target.closest("[data-photo]"); if (c) photoModal(c.dataset.photo, filter || null, () => viewPhotos(q)); });
}

/* ---------- fonts ----------
   Four groups (tools/cms/fonts.json). A choice is saved like a word change: kind "text", o "font:<group>", t the font,
   scope "@fonts". On publish tools/cms/cms.py writes assets/cms-fonts.css, which every page loads last. */
const FONTCFG = () => SEED.fonts || { groups: [], fonts: [], live: {} };
const fontGroup = id => FONTCFG().groups.find(g => g.id === id) || { id, name: id, default: "", vars: [] };
const fontInfo = name => FONTCFG().fonts.find(f => f.name === name) || { name, kind: "sans", spec: "" };
const fontNow = id => (EDITS.get(ek("text", "font:" + id, "@fonts")) || {}).t || fontGroup(id).default;
const fontLive = id => FONTCFG().live["font:" + id] || fontGroup(id).default;
const fontStack = name => { const k = fontInfo(name).kind; return `"${name}", ` + (k === "serif" ? "Georgia, serif" : k === "mono" ? '"Courier New", monospace' : '"Helvetica Neue", Arial, sans-serif'); };
const fontLine = h => `Font for ${fontGroup(h.o.slice(5)).name}: ${h.after || fontGroup(h.o.slice(5)).default + " (the original)"}`;
const fontUrl = names => "https://fonts.googleapis.com/css2?" + [...new Set(names)].map(n => { const f = fontInfo(n); return "family=" + n.replace(/ /g, "+") + (f.spec ? ":" + f.spec : ""); }).join("&") + "&display=swap";
const fontsLoaded = new Set();
function loadFonts(doc, names) {   // add the Google Fonts for these families to a document (this page, or the preview)
  const want = names.filter(n => n && !(doc === document && fontsLoaded.has(n)));
  if (!want.length) return;
  for (let i = 0; i < want.length; i += 12) {
    const l = doc.createElement("link"); l.rel = "stylesheet"; l.href = fontUrl(want.slice(i, i + 12)); doc.head.appendChild(l);
  }
  if (doc === document) want.forEach(n => fontsLoaded.add(n));
}
function pvFonts(doc) {   // the preview shows the saved (not yet published) font choices
  if (!doc) return;
  const groups = FONTCFG().groups, rules = [], names = [];
  for (const g of groups) { const n = fontNow(g.id); if (n !== fontLive(g.id) || n !== g.default) { names.push(n); for (const v of g.vars) rules.push(`${v}: ${fontStack(n)} !important;`); } }
  let st = doc.getElementById("cms-pv-fonts");
  if (!st) { st = doc.createElement("style"); st.id = "cms-pv-fonts"; doc.head.appendChild(st); }
  st.textContent = rules.length ? `:root, .cscroll { ${rules.join(" ")} }` : "";
  loadFonts(doc, names);
}
async function setFont(id, name) {
  const o = "font:" + id, g = fontGroup(id), key = ek("text", o, "@fonts");
  const before = fontNow(id);
  if (before === name) return;
  saving++; saveState("Saving…");
  try {
    if (name === g.default) { if (EDITS.has(key)) { await Store.remove("text", o, "@fonts"); EDITS.delete(key); } }
    else { const row = { kind: "text", o, t: name, scope: "@fonts", page: "@fonts" }; await Store.upsert(row); EDITS.set(key, Object.assign({ updated_at: new Date().toISOString(), updated_by: ME.email }, row)); }
    const h = { kind: "text", o, scope: "@fonts", page: "@fonts", before, after: name === g.default ? null : name, at: new Date().toISOString(), by: ME.email };
    HIST.unshift(h); await Store.addHistory(h);
    saveState("All changes saved", true);
  } catch (e) { console.error(e); saveState(""); toast("Could not save: " + (e.message || e), "err"); }
  finally { saving--; refreshPub(); }
}
function viewFonts() {
  const { groups, fonts } = FONTCFG();
  loadFonts(document, fonts.map(f => f.name));
  const kinds = [["sans", "Clean (sans serif)"], ["serif", "Classic (serif)"], ["mono", "Typewriter (monospace)"]];
  const options = (g, cur) => (g.mono ? [kinds[2], kinds[0], kinds[1]] : kinds).map(([k, label]) =>
    `<optgroup label="${label}">${fonts.filter(f => f.kind === k).map(f => `<option value="${esc(f.name)}" ${f.name === cur ? "selected" : ""}>${esc(f.name)}${f.name === g.default ? " (original)" : ""}</option>`).join("")}</optgroup>`).join("");
  const card = g => {
    const cur = fontNow(g.id), live = fontLive(g.id);
    const badge = cur !== live ? '<span class="badge">Not published</span>' : cur !== g.default ? '<span class="badge badge--live">Changed</span>' : "";
    return `<div class="card fontcard" data-g="${esc(g.id)}">
      <div class="fontcard__top"><div class="grow"><h2>${esc(g.name)} ${badge}</h2><p class="muted small">${esc(g.hint)}</p></div>
        <select data-font aria-label="Font for ${esc(g.name)}">${options(g, cur)}</select></div>
      <div class="fontcard__sample${g.upper ? " up" : ""}" style='font-family:${esc(fontStack(cur))}'>${esc(g.sample)}</div>
      <div class="fontcard__foot"><span class="muted small">Now: <b>${esc(cur)}</b>${cur !== g.default ? ` · original: ${esc(g.default)}` : ""}</span>${cur !== g.default ? '<button class="linkbtn" data-orig type="button">Back to the original</button>' : ""}</div>
    </div>`;
  };
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Fonts</h1><p class="muted">The website uses four groups of fonts. Pick a font for a group and every page changes together. Open any page to see it in the preview, then publish.</p></div>
    <a class="btn" href="#/page?u=%2F">${ic("desktop")}<span>See it on the home page</span></a></div>
    <div class="fontgrid">${groups.map(card).join("")}</div>`;
  paintIcons(view());
  $$(".fontcard", view()).forEach(c => {
    const id = c.dataset.g;
    $("[data-font]", c).onchange = async e => { await setFont(id, e.target.value); viewFonts(); toast("Font saved. Publish to put it on the website."); };
    const o = $("[data-orig]", c); if (o) o.onclick = async () => { await setFont(id, fontGroup(id).default); viewFonts(); toast("Back to the original font."); };
  });
}

/* ---------- people and partner logos: lists the editors can add to and take from (client, 2026-12-03) ----------
   Saved like a word change with scope "@team" or "@partners": o "add:<id>" with the details as JSON in t, or
   o "remove:<id>" with t "1". tools/sitegen/build.py (apply_cms_lists) puts them into the pages on publish. */
const isList = sc => sc === "@team" || sc === "@partners" || sc === "@insights";
const listBase = sc => sc === "@team" ? LISTS().team : sc === "@insights" ? (LISTS().posts || []) : LISTS().partners;
const LISTS = () => SEED.lists || { team: [], offices: [], entities: [], partners: [], live: [] };
const parseJ = t => { try { return JSON.parse(t); } catch (e) { return null; } };
function listWith(sc, edits) {
  const base = listBase(sc);
  const gone = new Set(edits.filter(e => e.o.startsWith("remove:")).map(e => e.o.slice(7)));
  const out = base.filter(x => !gone.has(x.id)).map(x => Object.assign({ base: true }, x));
  for (const e of edits) if (e.o.startsWith("add:") && !gone.has(e.o.slice(4))) { const v = parseJ(e.t); if (v) out.push(Object.assign({ id: e.o.slice(4), added: true }, v)); }
  return out;
}
const listNow = sc => listWith(sc, [...EDITS.values()].filter(e => e.scope === sc));
const listLive = sc => listWith(sc, (LISTS().live || []).filter(e => e.scope === sc));
function listLine(h) {
  if (h.o === TEAM_O) return "Management team: " + teamLine(h.before, h.after);
  const what = h.scope === "@team" ? "person" : h.scope === "@insights" ? "post" : "logo";
  if (h.o.startsWith("add:")) { const v = parseJ(h.after ?? h.before) || {}, n = v.name || v.title || "";
    return h.after == null ? `${what === "post" ? "Deleted" : "Cancelled adding"} ${n || "a " + what}` : h.before != null ? `Edited ${what}: ${n}` : `Add ${what}: ${n}`; }
  const id = h.o.slice(7), x = listBase(h.scope).find(y => y.id === id) || {};
  return h.after != null ? `Take off ${what}: ${x.name || x.title || id}` : `Kept ${what}: ${x.name || x.title || id}`;
}
async function setList(sc, o, t) {
  const key = ek("text", o, sc), before = EDITS.has(key) ? EDITS.get(key).t : null;
  if (before === t) return;
  saving++; saveState("Saving…");
  try {
    if (t == null) { await Store.remove("text", o, sc); EDITS.delete(key); }
    else { const row = { kind: "text", o, t, scope: sc, page: sc }; await Store.upsert(row); EDITS.set(key, Object.assign({ updated_at: new Date().toISOString(), updated_by: ME.email }, row)); }
    const h = { kind: "text", o, scope: sc, page: sc, before, after: t, at: new Date().toISOString(), by: ME.email };
    HIST.unshift(h); await Store.addHistory(h);
    saveState("All changes saved", true);
  } catch (e) { console.error(e); saveState(""); toast("Could not save: " + (e.message || e), "err"); }
  finally { saving--; refreshPub(); }
}
/* take an item off (or back): an added one loses its "add" row, one of the site's own gets a "remove" row */
async function listToggle(sc, id, keep) {
  if (EDITS.has(ek("text", "add:" + id, sc)) && !keep) return setList(sc, "add:" + id, null);
  return setList(sc, "remove:" + id, keep ? null : "1");
}
const listId = name => (String(name).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item") + "-" + Date.now().toString(36).slice(-4);
function listCards(sc, cols, card) {
  const now = listNow(sc), live = listLive(sc), liveIds = new Set(live.map(x => x.id)), nowIds = new Set(now.map(x => x.id));
  const going = live.filter(x => !nowIds.has(x.id));
  const badge = x => !liveIds.has(x.id) ? '<span class="badge">Not published</span>' : "";
  const empty = (cols - now.length % cols) % cols;
  return `<div class="plist plist--${cols}">${now.map(x => card(x, badge(x), false)).join("")}${'<div class="pcard pcard--empty" aria-hidden="true"><span>Empty place in the row</span></div>'.repeat(sc === "@team" ? empty : 0)}</div>
    ${going.length ? `<h2 class="plist__h">Taken off, not published yet</h2><div class="plist plist--${cols}">${going.map(x => card(x, '<span class="badge">Taken off: not published</span>', true)).join("")}</div>` : ""}`;
}
/* a cut-out: a PNG or WebP whose background is see-through (the top corners, and a good part of the picture) */
async function isCutout(file) {
  if (!/^image\/(png|webp)$/.test(file.type)) return false;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const s = Math.min(1, 300 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data, a = (x, y) => d[(y * c.width + x) * 4 + 3];
    let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 16) clear++;
    return clear / (d.length / 4) > 0.12 && a(0, 0) < 16 && a(c.width - 1, 0) < 16;
  } catch (e) { return false; } finally { URL.revokeObjectURL(url); }
}
const pickFile = accept => new Promise(res => { const p = $("#filePick"); p.value = ""; p.accept = accept; p.onchange = () => res(p.files[0] || null); p.click(); });
const bgUrl = u => `background-image:url('${esc(u).replace(/'/g, "%27")}')`;

/* ---------- Management team (client, 2026-12-03): the whole team saved as one change, o "team" in scope "@team":
   { people: [{ id, name, role, entity, office, blurb, hidden, photo? }] in order, contact: { office: { order, photo, front } } }.
   photo is set only for a new picture. tools/sitegen/build.py (apply_cms_lists) builds the About page and the Contact globe
   from it. Office addresses are ordinary word changes on the globe's words, so they change everywhere at once. */
const TEAM_O = "team";
const clone = x => JSON.parse(JSON.stringify(x));
const cutOf = p => p.photo || `/assets/team/cut/${p.id}.webp?v=3`;
function teamFill(st) {   // every person the site knows stays in the list, whatever was saved before
  const base = LISTS().team, ids = new Set(st.people.map(p => p.id));
  for (const b of base) if (!ids.has(b.id)) st.people.push(Object.assign(clone(b), { photo: null }));
  st.contact = st.contact || {};
  return st;
}
const teamBase = () => ({ people: LISTS().team.map(p => Object.assign(clone(p), { photo: null })), contact: clone(LISTS().contact || {}) });
const teamFrom = t => { const v = parseJ(t); return v && Array.isArray(v.people) ? teamFill(v) : null; };
const teamNow = () => (EDITS.has(ek("text", TEAM_O, "@team")) && teamFrom(EDITS.get(ek("text", TEAM_O, "@team")).t)) || teamBase();
const teamLive = () => { const e = (LISTS().live || []).find(x => x.scope === "@team" && x.o === TEAM_O); return (e && teamFrom(e.t)) || teamBase(); };
const saveTeam = st => setList("@team", TEAM_O, JSON.stringify(st));
function teamLine(before, after) {
  const a = teamFrom(before) || teamBase(), b = teamFrom(after) || teamBase();
  const A = new Map(a.people.map(p => [p.id, p])), B = new Map(b.people.map(p => [p.id, p]));
  for (const p of b.people) { const q = A.get(p.id); if (!q) return "Added " + p.name; if (!!q.hidden !== !!p.hidden) return (p.hidden ? "Hid " : "Showed ") + p.name; }
  for (const p of b.people) { const q = A.get(p.id); if (["name", "role", "entity", "office", "blurb", "photo"].some(k => (q[k] || "") !== (p[k] || ""))) return "Edited " + p.name; }
  if (a.people.map(p => p.id).join() !== b.people.map(p => p.id).join()) return "Changed the order of the team";
  if (JSON.stringify(a.contact) !== JSON.stringify(b.contact)) return "Changed who stands where on the Contact globe";
  for (const p of a.people) if (!B.has(p.id)) return "Removed " + p.name;
  return "Management team";
}

function personModal(p, onSave) {
  const isNew = !p;
  p = p || { name: "", role: "", entity: "HexaHessman Singapore", office: "sg", blurb: "" };
  modal(`<h2>${isNew ? "Add a person" : "Edit " + esc(p.name)}</h2>
    <label class="field"><span>Name</span><input type="text" id="pName" value="${esc(p.name)}" autocomplete="off"></label>
    <label class="field"><span>Job title</span><input type="text" id="pRole" value="${esc(p.role)}" autocomplete="off"></label>
    <label class="field"><span>Company</span><input type="text" id="pEnt" list="pEnts" value="${esc(p.entity)}"><datalist id="pEnts">${LISTS().entities.map(n => `<option value="${esc(n)}">`).join("")}</datalist></label>
    <label class="field"><span>Office (where they show on the Contact globe and the About globe)</span><select id="pOff">${LISTS().offices.filter(o => !o.nopin).map(o => `<option value="${esc(o.id)}" ${o.id === p.office ? "selected" : ""}>${esc(o.city + ", " + o.country)}</option>`).join("")}</select></label>
    <label class="field"><span>About them (shown on the About page when they are at the front of the line; one paragraph per line)</span><textarea id="pBlurb" rows="4">${esc(p.blurb || "")}</textarea></label>
    <div class="field"><span>Photo</span><p class="muted small">A cut-out photo with a transparent background (PNG), head and shoulders, like the others. Photos with a background are not accepted. It is sized to match the others by itself.</p>
      <div class="pnew"><div class="pcard__img pcard__img--person" id="pPrev" style="${isNew ? "" : bgUrl(cutOf(p))}"></div><button class="btn" type="button" id="pPick">${ic("upload")}<span>${isNew ? "Choose a photo" : "Choose a new photo"}</span></button></div></div>
    <div class="modal__foot"><button class="btn" data-no type="button">Cancel</button><button class="btn btn--dark" data-yes type="button">${isNew ? "Add" : "Save"}</button></div>`, (box, close) => {
    let file = null;
    $("[data-no]", box).onclick = close;
    $("#pPick", box).onclick = async () => {
      const f = await pickFile("image/png,image/webp"); if (!f) return;
      if (!await isCutout(f)) return toast("This photo still has a background. Use a cut-out photo with a transparent background (a PNG), like the others on the site.", "err");
      file = f; $("#pPrev", box).style.backgroundImage = `url('${URL.createObjectURL(f)}')`;
    };
    $("[data-yes]", box).onclick = async () => {
      const v = { name: norm($("#pName", box).value), role: norm($("#pRole", box).value), entity: norm($("#pEnt", box).value), office: $("#pOff", box).value, blurb: $("#pBlurb", box).value.trim() };
      if (!v.name || !v.role) return toast("Please fill in the name and job title.", "err");
      if (isNew && !file) return toast("Please choose a cut-out photo.", "err");
      const b = $("[data-yes]", box); b.disabled = true; b.textContent = file ? "Uploading…" : "Saving…";
      try { if (file) v.photo = await Store.upload(file); close(); await onSave(v); }
      catch (e) { toast(e.message || "Upload failed.", "err"); b.disabled = false; b.textContent = isNew ? "Add" : "Save"; }
    };
  });
}

function viewPeople() {
  const st = teamNow(), live = teamLive();
  const waiting = JSON.stringify(st) !== JSON.stringify(live);
  const liveP = new Map(live.people.map(p => [p.id, p]));
  const office = id => LISTS().offices.find(o => o.id === id) || { city: id, country: "" };
  const shown = st.people.filter(p => !p.hidden), hidden = st.people.filter(p => p.hidden);
  const changed = p => { const q = liveP.get(p.id); return !q || JSON.stringify(q) !== JSON.stringify(p); };
  const card = (p, i) => `<div class="pcard" draggable="${p.hidden ? "false" : "true"}" data-id="${esc(p.id)}">
    <div class="pcard__img pcard__img--person" style="${bgUrl(cutOf(p))}">${changed(p) ? '<span class="badge">Not published</span>' : ""}${p.hidden ? "" : `<span class="pcard__n">${i + 1}</span>`}</div>
    <b>${esc(p.name)}</b><span>${esc(p.role || "")}</span><span class="muted small">${esc([p.entity, office(p.office).city].filter(Boolean).join(" · "))}</span>
    <div class="pcard__btns">${p.hidden ? `<button class="btn btn--sm" type="button" data-show="${esc(p.id)}">Show on the website</button>` :
      `<button class="iconbtn" type="button" data-mv="-1" data-p="${esc(p.id)}" aria-label="Move earlier">${ic("back")}</button><button class="iconbtn flip" type="button" data-mv="1" data-p="${esc(p.id)}" aria-label="Move later">${ic("back")}</button><button class="btn btn--sm" type="button" data-hide="${esc(p.id)}">Hide</button>`}
      <button class="btn btn--sm" type="button" data-edit="${esc(p.id)}">Edit</button></div></div>`;
  const empty = (3 - shown.length % 3) % 3;
  // the Contact globe, office by office
  const contactOf = oid => {
    const a = st.contact[oid] || {}, ppl = shown.filter(p => p.office === oid);
    const ord = a.order || [], pos = p => { const i = ord.indexOf(p.id); return i < 0 ? 999 + ppl.indexOf(p) : i; };
    const list = ppl.slice().sort((x, y) => pos(x) - pos(y));
    const inPhoto = p => !a.photo || a.photo.includes(p.id);
    return { a, list, inPhoto };
  };
  const offices = LISTS().offices.filter(o => !o.nopin && shown.some(p => p.office === o.id));
  const fieldKey = text => text ? Object.keys(SEED.fields).find(k => SEED.fields[k].o === text) : null;
  const addrRow = (label, text, hint) => { const k = fieldKey(text); if (!k) return ""; const v = textNow(k, "*");
    return `<label class="field"><span>${esc(label)}${hint ? ` <em class="muted small">${esc(hint)}</em>` : ""}</span><input type="text" data-addr="${k}" value="${esc(v)}"></label>`; };
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Management team</h1><p class="muted">Everyone here shows on the About page (the line of people and the Management Team grid) and on the Contact page globe, in this order. Drag a person to a new place, or use the arrows. The grid is always three to a row. Photos are sized to match by themselves.</p></div>
    <button class="btn btn--dark" id="addOne" type="button">${ic("plus")}<span>Add a person</span></button></div>
    ${waiting ? '<div class="banner banner--in">Changes to the team are saved and waiting. Publish to put them on the website.</div>' : ""}
    <div class="plist plist--3" id="tgrid">${shown.map(card).join("")}${'<div class="pcard pcard--empty" aria-hidden="true"><span>Empty place in the row</span></div>'.repeat(empty)}</div>
    <h2 class="plist__h">Hidden (not on the website)</h2>
    ${hidden.length ? `<div class="plist plist--3">${hidden.map(card).join("")}</div>` : '<p class="muted small" style="margin:-4px 0 22px">Nobody is hidden. Hide someone to take them off the website and keep them here for later.</p>'}
    <div class="card" style="margin-bottom:18px"><div class="card__head"><h2>Contact page globe</h2></div><div class="card__body">
      <p class="muted small">Pick an office on the Contact page and its people step out in front of the globe. Here you choose, for each office, the order of its list, who stands in the photo, and who stands in front (with three or more, the one in front stands in the middle).</p>
      ${offices.map(o => { const { a, list, inPhoto } = contactOf(o.id); return `<div class="cgrp" data-office="${esc(o.id)}"><b>${esc(o.label || o.country)}</b>
        ${list.map((p, i) => `<div class="crow" data-p="${esc(p.id)}"><span class="crow__n">${i + 1}</span><span class="crow__who">${esc(p.name)}<span class="muted small"> · ${esc(p.role)}</span></span>
          <label class="small"><input type="checkbox" data-photo ${inPhoto(p) ? "checked" : ""}> In the photo</label>
          <label class="small"><input type="radio" name="front-${esc(o.id)}" data-front ${a.front === p.id ? "checked" : ""}> In front</label>
          <button class="iconbtn up" type="button" data-cmv="-1" aria-label="Move up">${ic("back")}</button><button class="iconbtn down" type="button" data-cmv="1" aria-label="Move down">${ic("back")}</button></div>`).join("")}</div>`; }).join("")}
    </div></div>
    <div class="card"><div class="card__head"><h2>Offices and addresses</h2></div><div class="card__body">
      <p class="muted small">Change an address once here and it changes everywhere it is written: the Contact page globe, and for Singapore also the footer on every page and the Google map on the Contact page. Saved when you leave the box.</p>
      <div class="offgrid">${LISTS().offices.map(o => `<div class="offbox"><b>${esc(o.label || o.country)}</b>
        ${addrRow("Company line", o.entity_text)}${addrRow("Address", o.address_text, o.id === "sg" ? "(also the footer and the map)" : "")}${addrRow("Second line", o.extra_text)}</div>`).join("")}</div>
    </div></div>`;
  paintIcons(view());
  const save = async s => { await saveTeam(s); viewPeople(); };
  const move = (s, id, to) => { const ps = s.people, from = ps.findIndex(p => p.id === id); const [p] = ps.splice(from, 1); ps.splice(Math.max(0, Math.min(ps.length, to)), 0, p); };
  view().onclick = async e => {
    const t = e.target.closest("button"); if (!t) return;
    const s = teamNow();
    if (t.dataset.mv) {   // one place earlier or later among the people shown
      const vis = s.people.filter(p => !p.hidden), i = vis.findIndex(p => p.id === t.dataset.p), j = i + +t.dataset.mv;
      if (j < 0 || j >= vis.length) return;
      move(s, t.dataset.p, s.people.indexOf(vis[j])); return save(s);
    }
    if (t.dataset.hide) { const p = s.people.find(x => x.id === t.dataset.hide); if (!await confirmBox(`Hide ${p.name}?`, "They leave the About page and the Contact globe when you publish. They stay here, under Hidden, so you can show them again.", "Hide")) return; p.hidden = true; return save(s); }
    if (t.dataset.show) { s.people.find(x => x.id === t.dataset.show).hidden = false; return save(s); }
    if (t.dataset.edit) { const p = s.people.find(x => x.id === t.dataset.edit); return personModal(p, async v => { const s2 = teamNow(), q = s2.people.find(x => x.id === p.id); Object.assign(q, v); if (!v.photo) q.photo = p.photo || null; await save(s2); toast("Saved. Publish to put it on the website."); }); }
    if (t.dataset.cmv) {
      const row = t.closest(".crow"), g = row.closest(".cgrp"), oid = g.dataset.office, { a, list } = contactOf(oid);
      const ids = list.map(p => p.id), i = ids.indexOf(row.dataset.p), j = i + +t.dataset.cmv; if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]]; s.contact[oid] = Object.assign({}, a, { order: ids }); return save(s);
    }
  };
  view().onchange = async e => {
    const inp = e.target;
    if (inp.dataset.addr !== undefined) {
      const k = inp.dataset.addr, v = norm(inp.value); if (!v) { inp.value = textNow(k, "*"); return toast("An address cannot be empty.", "err"); }
      const before = textNow(k, "*");
      await setText(k, "@assets/globe.js", v, false);
      const sg = LISTS().offices.find(o => o.id === "sg");
      if (sg && SEED.fields[k].o === sg.address_text) {   // the Contact page's Google map of the headquarters follows the Singapore address
        const mk = fieldKey(LISTS().hq_map + sg.address_text); if (mk) await setText(mk, "/contact/", LISTS().hq_map + v, false);
      }
      if (before !== v) toast("Address saved. Publish to put it on the website.");
      return;
    }
    const row = inp.closest(".crow"); if (!row) return;
    const s = teamNow(), oid = row.closest(".cgrp").dataset.office, { a, list, inPhoto } = contactOf(oid);
    const c = Object.assign({}, a, { order: list.map(p => p.id) });
    if (inp.dataset.photo !== undefined) c.photo = list.filter(p => p.id === row.dataset.p ? inp.checked : inPhoto(p)).map(p => p.id);
    if (inp.dataset.front !== undefined) c.front = row.dataset.p;
    s.contact[oid] = c; save(s);
  };
  // drag a card to its new place
  let drag = null;
  $$("#tgrid .pcard[draggable=true]").forEach(c => {
    c.addEventListener("dragstart", e => { drag = c.dataset.id; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", drag); });
    c.addEventListener("dragend", () => { c.classList.remove("dragging"); $$("#tgrid .pcard").forEach(x => x.classList.remove("drop-l", "drop-r")); });
    c.addEventListener("dragover", e => { if (!drag || drag === c.dataset.id) return; e.preventDefault(); const r = c.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2; c.classList.toggle("drop-r", after); c.classList.toggle("drop-l", !after); });
    c.addEventListener("dragleave", () => c.classList.remove("drop-l", "drop-r"));
    c.addEventListener("drop", e => { e.preventDefault(); if (!drag || drag === c.dataset.id) return;
      const s = teamNow(), after = c.classList.contains("drop-r"), from = s.people.findIndex(p => p.id === drag);
      const [p] = s.people.splice(from, 1); let to = s.people.findIndex(x => x.id === c.dataset.id) + (after ? 1 : 0);
      s.people.splice(to, 0, p); drag = null; save(s); });
  });
  $("#addOne").onclick = () => personModal(null, async v => { const s = teamNow(); s.people.push(Object.assign({ id: listId(v.name), hidden: false }, v)); await save(s); toast(v.name + " added. Publish to put them on the website."); });
}

function viewLogos() {
  const pic = x => x.base ? imgNow(x.logo, "/commodities/") : x.logo;
  const card = (x, badge, gone) => `<div class="pcard${gone ? " gone" : ""}"><div class="pcard__img pcard__img--logo" style="${bgUrl(pic(x))}">${badge}</div>
    <b>${esc(x.name)}</b>
    <div class="pcard__btns">${x.base && !gone ? `<button class="btn btn--sm" type="button" data-rep="${esc(x.logo)}">Replace</button>` : ""}<button class="btn btn--sm" type="button" data-${gone ? "keep" : "rm"}="${esc(x.id)}">${gone ? "Keep" : "Take off"}</button></div></div>`;
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Partner logos</h1><p class="muted">The logo wall on the Commodities page. Ten logos show at a time, five to a row; any more take turns in the wall. Use each company's own logo on a transparent or white background (PNG, SVG or WebP).</p></div>
    <button class="btn btn--dark" id="addOne" type="button">${ic("plus")}<span>Add a logo</span></button></div>
    ${listCards("@partners", 5, card)}`;
  paintIcons(view());
  view().onclick = async e => {
    const rm = e.target.closest("[data-rm]"), keep = e.target.closest("[data-keep]"), rep = e.target.closest("[data-rep]");
    if (rep) return photoModal(rep.dataset.rep, "/commodities/", () => viewLogos());
    if (rm) { const x = listNow("@partners").find(y => y.id === rm.dataset.rm); if (!await confirmBox(`Take the ${x ? x.name : ""} logo off the website?`, "It leaves the logo wall when you publish.", "Take off", true)) return; await listToggle("@partners", rm.dataset.rm, false); viewLogos(); }
    if (keep) { await listToggle("@partners", keep.dataset.keep, true); viewLogos(); }
  };
  $("#addOne").onclick = () => modal(`<h2>Add a logo</h2>
    <label class="field"><span>Company name</span><input type="text" id="lName" autocomplete="off"></label>
    <div class="field"><span>Logo</span><p class="muted small">The company's own logo in its colours, on a transparent or white background (PNG, SVG or WebP).</p>
      <div class="pnew"><div class="pcard__img pcard__img--logo" id="lPrev"></div><button class="btn" type="button" id="lPick">${ic("upload")}<span>Choose a logo</span></button></div></div>
    <div class="modal__foot"><button class="btn" data-no type="button">Cancel</button><button class="btn btn--dark" data-yes type="button">Add</button></div>`, (box, close) => {
    let file = null;
    $("[data-no]", box).onclick = close;
    $("#lPick", box).onclick = async () => { const f = await pickFile("image/png,image/svg+xml,image/webp,image/jpeg"); if (!f) return; file = f; $("#lPrev", box).style.backgroundImage = `url('${URL.createObjectURL(f)}')`; };
    $("[data-yes]", box).onclick = async () => {
      const name = norm($("#lName", box).value);
      if (!name) return toast("Please fill in the company name.", "err");
      if (!file) return toast("Please choose the logo.", "err");
      const b = $("[data-yes]", box); b.disabled = true; b.textContent = "Uploading…";
      try { const logo = await Store.upload(file); await setList("@partners", "add:" + listId(name), JSON.stringify({ name, logo })); close(); toast(name + " added. Publish to put it on the website."); viewLogos(); }
      catch (e) { toast(e.message || "Upload failed.", "err"); b.disabled = false; b.textContent = "Add"; }
    };
  });
}

/* ---------- Insights posts (client, 2026-12-14): the editors write the blog themselves ----------
   Saved in scope "@insights" like the people and logos: o "add:<web address>" with the post as JSON in t
   ({ title, dek, date, photo, alt, cap, draft, body: [{ k: "h2" | "p" | "ul" | "ol" | "img", t, photo, cap }] }), or
   o "remove:<web address>" for one of the site's own posts. tools/sitegen/build.py (ins_posts) builds the pages on publish. */
const POSTS = "@insights";
const postDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ""); return m ? `${+m[3]} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][+m[2] - 1]} ${m[1]}` : ""; };
const postLiveT = id => { const e = (LISTS().live || []).find(x => x.scope === POSTS && x.o === "add:" + id); return e ? e.t : null; };
const postSlug = title => String(title).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70).replace(/-$/, "") || "post";
function postFreeSlug(title) {
  const used = new Set([...(LISTS().posts || []).map(x => x.id), ...listNow(POSTS).map(x => x.id), ...listLive(POSTS).map(x => x.id)]);
  const base = postSlug(title); let s = base, n = 2;
  while (used.has(s)) s = base + "-" + n++;
  return s;
}
/* the words of a post as the website shows them: **bold** and [linked words](address) */
const postInline = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, w, u) => /^(https?:\/\/|\/|#|mailto:|tel:)/.test(u) ? `<a href="${u}" target="_blank" rel="noopener">${w}</a>` : w);
const postLines = t => String(t || "").split("\n").map(x => norm(x.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, ""))).filter(Boolean);
/* a phone photo is far bigger than a web page needs: 2400px on its long side is plenty, and it uploads in a moment */
async function postShrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
    const s = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    if (s === 1 && file.size < 1.4e6) return file;
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.86));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch (e) { return file; } finally { URL.revokeObjectURL(url); }
}

function viewInsights() {
  const mine = id => EDITS.get(ek("text", "add:" + id, POSTS));
  const card = (x, badge, gone) => {
    const waiting = x.added && !gone && postLiveT(x.id) != null && mine(x.id) && mine(x.id).t !== postLiveT(x.id);
    const b = x.draft && !gone ? '<span class="badge badge--draft">Draft</span>' : waiting ? '<span class="badge">Changes not published</span>' : badge;
    const pic = x.base ? imgNow(x.photo, "/insights/") : x.photo;
    return `<div class="pcard pcard--post${gone ? " gone" : ""}"><div class="pcard__img pcard__img--post" style="${pic ? bgUrl(pic) : ""}">${b}</div>
    <b>${esc(x.title || "Untitled post")}</b><span class="muted small">${esc(postDate(x.date))}${x.base ? "" : " · written here"}</span>
    ${x.dek ? `<p class="pcard__dek">${esc(x.dek)}</p>` : ""}
    <div class="pcard__btns">${gone ? `<button class="btn btn--sm" type="button" data-keep="${esc(x.id)}">Put back</button>`
      : (x.base ? `<a class="btn btn--sm" href="#/page?u=${encodeURIComponent("/insights/" + x.id + "/")}">Edit words</a><button class="btn btn--sm" type="button" data-rm="${esc(x.id)}">Take off</button>`
        : `<a class="btn btn--sm btn--dark" href="#/post?id=${encodeURIComponent(x.id)}">Edit</a><button class="btn btn--sm" type="button" data-del="${esc(x.id)}">Delete</button>`)
      + (!x.draft && (x.base || postLiveT(x.id) != null) ? `<a class="btn btn--sm btn--ghost" href="/insights/${esc(x.id)}/" target="_blank" rel="noopener" title="Open on the website">${ic("external")}</a>` : "")}</div></div>`;
  };
  const byDate = (a, b) => String(b.date || "").localeCompare(String(a.date || ""));
  const now = listNow(POSTS).sort(byDate), live = listLive(POSTS), liveIds = new Set(live.map(x => x.id)), nowIds = new Set(now.map(x => x.id));
  const going = live.filter(x => !nowIds.has(x.id)).sort(byDate);
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Insights posts</h1><p class="muted">The articles on the Insights page, newest first. Write a new one here, then press Publish to put it on the website.</p></div>
    <a class="btn btn--dark" href="#/post">${ic("plus")}<span>Write a post</span></a></div>
    ${now.length ? `<div class="plist plist--posts">${now.map(x => card(x, liveIds.has(x.id) ? "" : '<span class="badge">Not published</span>', false)).join("")}</div>` : '<div class="card"><div class="empty">No posts yet. Press “Write a post” to start the first one.</div></div>'}
    ${going.length ? `<h2 class="plist__h">Taken off, not published yet</h2><div class="plist plist--posts">${going.map(x => card(x, '<span class="badge">Taken off: not published</span>', true)).join("")}</div>` : ""}`;
  paintIcons(view());
  view().onclick = async e => {
    const rm = e.target.closest("[data-rm]"), keep = e.target.closest("[data-keep]"), del = e.target.closest("[data-del]");
    if (rm) { const x = now.find(y => y.id === rm.dataset.rm); if (!await confirmBox("Take this post off the website?", `“${x ? x.title : ""}” leaves the Insights page when you publish. You can put it back later.`, "Take off", true)) return; await listToggle(POSTS, rm.dataset.rm, false); viewInsights(); }
    if (del) { const x = now.find(y => y.id === del.dataset.del); if (!await confirmBox("Delete this post?", `“${x ? x.title : ""}” is removed${postLiveT(del.dataset.del) != null ? " from the website when you publish" : ""}.`, "Delete", true)) return; await setList(POSTS, "add:" + del.dataset.del, null); viewInsights(); }
    if (keep) { const id = keep.dataset.keep, t = postLiveT(id); if (t != null) await setList(POSTS, "add:" + id, t); else await listToggle(POSTS, id, true); viewInsights(); }
  };
}

function viewPost(id) {
  const row = id ? EDITS.get(ek("text", "add:" + id, POSTS)) : null, saved = row && parseJ(row.t);
  if (id && !saved) return go("#/insights");
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const st = Object.assign({ title: "", dek: "", date: today, photo: "", alt: "", cap: "", draft: false, body: [{ k: "p", t: "" }] }, saved || {});
  st.body = (st.body || []).map(b => Object.assign({}, b));
  let dirty = false;
  const KIND = { h2: "Heading", p: "Paragraph", ul: "Bullet list", ol: "Numbered list", img: "Photo" };
  const HOLD = { h2: "A heading for the next part of the article", p: "Write the paragraph here. Leave an empty line to start a new paragraph.", ul: "One point on each line", ol: "One step on each line" };
  view().innerHTML = `<div class="pagehead"><div class="grow"><a class="backlink" href="#/insights">${ic("back")}<span>Insights posts</span></a><h1>${id ? "Edit post" : "Write a post"}</h1></div>
      <button class="btn" type="button" id="pCancel">Cancel</button><button class="btn btn--dark" type="button" id="pSave">Save post</button></div>
    <div class="postedit">
      <div class="postedit__form">
        <div class="card postcard">
          <label class="field"><span>Title</span><input type="text" id="pTitle" maxlength="140" autocomplete="off" placeholder="The heading of the article"></label>
          <p class="muted small" id="pAddr"></p>
          <label class="field"><span>Summary</span><textarea id="pDek" rows="2" maxlength="300" placeholder="One or two sentences on what the article is about"></textarea></label>
          <p class="muted small">Shown under the title, on the Insights page and in Google.</p>
          <label class="field field--date"><span>Date</span><input type="date" id="pDate"></label>
        </div>
        <div class="card postcard">
          <h2>Cover photo</h2>
          <div class="pnew pnew--post"><div class="pcard__img pcard__img--post" id="pCover"></div><div><button class="btn" type="button" id="pPick">${ic("upload")}<span>Choose a photo</span></button><p class="muted small">A wide photo works best (JPG, PNG or WebP).</p></div></div>
          <label class="field"><span>What the photo shows (for Google and screen readers)</span><input type="text" id="pAlt" maxlength="200" autocomplete="off"></label>
          <label class="field"><span>Caption under the photo (optional)</span><input type="text" id="pCap" maxlength="240" autocomplete="off"></label>
        </div>
        <div class="card postcard">
          <h2>The article</h2>
          <p class="muted small">Build the article from parts: headings, paragraphs, lists and photos. For bold words put two stars on each side, **like this**. For a link write [the words](https://address).</p>
          <div id="pBlocks"></div>
          <div class="postadd"><span class="muted small">Add a part:</span>${Object.keys(KIND).map(k => `<button class="btn btn--sm" type="button" data-add="${k}">${ic("plus")}<span>${KIND[k]}</span></button>`).join("")}</div>
        </div>
        <div class="card postcard">
          <label class="check"><input type="checkbox" id="pDraft"><span><b>Keep as a draft</b><br><span class="muted small">A draft is saved here but stays off the website, even when you publish other changes.</span></span></label>
        </div>
        <div class="postfoot"><button class="btn" type="button" id="pCancel2">Cancel</button><button class="btn btn--dark" type="button" id="pSave2">Save post</button></div>
      </div>
      <div class="postedit__prev"><p class="muted small">Preview</p><div class="postprev" id="pPrev"></div></div>
    </div>`;
  paintIcons(view());
  const picOf = b => b._url || b.photo || "";
  const preview = () => {
    const parts = st.body.map(b => b.k === "h2" ? (norm(b.t) ? `<h3>${esc(norm(b.t))}</h3>` : "")
      : b.k === "p" ? String(b.t || "").split(/\n\s*\n/).map(norm).filter(Boolean).map(x => `<p>${postInline(x)}</p>`).join("")
      : b.k === "img" ? (picOf(b) ? `<figure><img src="${esc(picOf(b))}" alt="">${norm(b.cap) ? `<figcaption>${esc(norm(b.cap))}</figcaption>` : ""}</figure>` : "")
      : (postLines(b.t).length ? `<${b.k}>${postLines(b.t).map(x => `<li>${postInline(x)}</li>`).join("")}</${b.k}>` : "")).join("");
    $("#pPrev").innerHTML = `<p class="postprev__eye">Insights</p><h2>${esc(norm(st.title) || "Your title")}</h2>${norm(st.dek) ? `<p class="postprev__dek">${esc(norm(st.dek))}</p>` : ""}<p class="postprev__date">${esc(postDate(st.date))}</p>
      ${picOf(st) ? `<figure><img src="${esc(picOf(st))}" alt="">${norm(st.cap) ? `<figcaption>${esc(norm(st.cap))}</figcaption>` : ""}</figure>` : '<div class="postprev__nopic">Cover photo</div>'}${parts || '<p class="muted">The article shows here as you write it.</p>'}`;
    $("#pAddr").textContent = "Web address: hexahessman.com/insights/" + (id || (norm(st.title) ? postFreeSlug(st.title) : "…")) + "/";
  };
  const grow = t => { t.style.height = "auto"; t.style.height = Math.max(t.scrollHeight + 2, 44) + "px"; };
  const blocks = () => {
    $("#pBlocks").innerHTML = st.body.map((b, i) => `<div class="pblock" data-i="${i}"><div class="pblock__head"><b>${KIND[b.k] || ""}</b><span class="grow"></span>
        <button class="iconbtn" type="button" data-up title="Move up"${i ? "" : " disabled"}>↑</button><button class="iconbtn" type="button" data-down title="Move down"${i < st.body.length - 1 ? "" : " disabled"}>↓</button><button class="btn btn--sm btn--ghost btn--danger" type="button" data-x>Remove</button></div>
      ${b.k === "img" ? `<div class="pnew pnew--post"><div class="pcard__img pcard__img--post" style="${picOf(b) ? bgUrl(picOf(b)) : ""}"></div><button class="btn" type="button" data-pick>${ic("upload")}<span>${picOf(b) ? "Change the photo" : "Choose a photo"}</span></button></div><input type="text" data-cap maxlength="240" placeholder="Caption under the photo (optional)" value="${esc(b.cap || "")}">`
        : b.k === "h2" ? `<input type="text" data-t maxlength="160" placeholder="${HOLD.h2}" value="${esc(b.t || "")}">`
        : `<textarea data-t rows="${b.k === "p" ? 4 : 3}" placeholder="${HOLD[b.k]}">${esc(b.t || "")}</textarea>`}</div>`).join("");
    paintIcons($("#pBlocks")); $$("#pBlocks textarea").forEach(grow);
  };
  $("#pTitle").value = st.title; $("#pDek").value = st.dek; $("#pDate").value = st.date; $("#pAlt").value = st.alt || ""; $("#pCap").value = st.cap || ""; $("#pDraft").checked = !!st.draft;
  if (st.photo) $("#pCover").style.backgroundImage = `url('${st.photo.replace(/'/g, "%27")}')`;
  blocks(); preview();
  const bind = (sel, key, check) => $(sel).addEventListener(check ? "change" : "input", e => { st[key] = check ? e.target.checked : e.target.value; dirty = true; preview(); });
  bind("#pTitle", "title"); bind("#pDek", "dek"); bind("#pDate", "date"); bind("#pAlt", "alt"); bind("#pCap", "cap"); bind("#pDraft", "draft", true);
  const choose = async target => {
    const f = await pickFile("image/jpeg,image/png,image/webp"); if (!f) return false;
    if (target._url) URL.revokeObjectURL(target._url);
    target._file = await postShrink(f); target._url = URL.createObjectURL(target._file); dirty = true; return true;
  };
  $("#pPick").onclick = async () => { if (await choose(st)) { $("#pCover").style.backgroundImage = `url('${st._url}')`; preview(); } };
  $("#pBlocks").addEventListener("input", e => {
    const el = e.target.closest(".pblock"); if (!el) return; const b = st.body[+el.dataset.i];
    if (e.target.matches("[data-t]")) { b.t = e.target.value; if (e.target.tagName === "TEXTAREA") grow(e.target); }
    if (e.target.matches("[data-cap]")) b.cap = e.target.value;
    dirty = true; preview();
  });
  $("#pBlocks").addEventListener("click", async e => {
    const el = e.target.closest(".pblock"); if (!el) return; const i = +el.dataset.i;
    if (e.target.closest("[data-pick]")) { if (await choose(st.body[i])) { blocks(); preview(); } return; }
    const move = e.target.closest("[data-up]") ? -1 : e.target.closest("[data-down]") ? 1 : 0;
    if (move) { const j = i + move; if (j < 0 || j >= st.body.length) return; [st.body[i], st.body[j]] = [st.body[j], st.body[i]]; }
    else if (e.target.closest("[data-x]")) { const b = st.body[i]; if ((norm(b.t) || picOf(b)) && !await confirmBox("Remove this part?", "Its words or photo are taken out of the article.", "Remove", true)) return; st.body.splice(i, 1); }
    else return;
    dirty = true; blocks(); preview();
  });
  $$("[data-add]", view()).forEach(b => b.onclick = () => { st.body.push({ k: b.dataset.add, t: "" }); dirty = true; blocks(); preview(); const last = $("#pBlocks .pblock:last-child [data-t], #pBlocks .pblock:last-child [data-pick]"); if (last) last.focus(); });
  const cancel = async () => { if (dirty && !await confirmBox("Leave without saving?", "The changes you made to this post are lost.", "Leave", true)) return; go("#/insights"); };
  const save = async () => {
    const title = norm(st.title), dek = norm(st.dek), draft = !!st.draft;
    const body = st.body.filter(b => b.k === "img" ? picOf(b) : norm(b.t));
    if (!title) return toast("Please give the post a title.", "err");
    if (!draft) {
      if (!dek) return toast("Please write the summary.", "err");
      if (!picOf(st)) return toast("Please choose a cover photo.", "err");
      if (!body.some(b => b.k !== "img")) return toast("Please write the article: add at least one paragraph.", "err");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(st.date || "")) return toast("Please choose the date.", "err");
    }
    const btns = [$("#pSave"), $("#pSave2")]; btns.forEach(b => { b.disabled = true; b.textContent = "Saving…"; });
    try {
      if (st._file) { st.photo = await Store.upload(st._file); delete st._file; }
      for (const b of body) if (b._file) { b.photo = await Store.upload(b._file); delete b._file; }
      const out = { title, dek, date: st.date || today, photo: st.photo || "", alt: norm(st.alt), cap: norm(st.cap), draft,
        body: body.map(b => b.k === "img" ? { k: "img", photo: b.photo, cap: norm(b.cap) } : { k: b.k, t: String(b.t).replace(/[ \t]+\n/g, "\n").trim() }) };
      const slug = id || postFreeSlug(title);
      await setList(POSTS, "add:" + slug, JSON.stringify(out));
      dirty = false; toast(draft ? "Draft saved." : "Post saved. Publish to put it on the website."); go("#/insights");
    } catch (e) { console.error(e); toast(e.message || "Could not save the post.", "err"); btns.forEach(b => { b.disabled = false; b.textContent = "Save post"; }); }
  };
  $("#pCancel").onclick = $("#pCancel2").onclick = cancel; $("#pSave").onclick = $("#pSave2").onclick = save;
}

/* ---------- search everywhere ---------- */
function viewSearch(q) {
  const s = norm(q).toLowerCase();
  const hits = [];
  if (s.length >= 2) for (const [k, f] of Object.entries(SEED.fields)) {
    const where = (f.where || []);
    const cur = textNow(k, where[0] || "*");
    if (cur.toLowerCase().includes(s) || f.o.toLowerCase().includes(s)) hits.push({ k, cur, where });
    if (hits.length > 300) break;
  }
  const mark = t => { const i = t.toLowerCase().indexOf(s); return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + s.length)) + "</mark>" + esc(t.slice(i + s.length)); };
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Search</h1><p class="muted">${s.length < 2 ? "Type at least two letters." : `${hits.length}${hits.length > 300 ? "+" : ""} result${hits.length === 1 ? "" : "s"} for “${esc(q)}”`}</p></div></div>
    ${hits.length ? `<div class="card"><div class="res">${hits.map(h => { const u = h.where[0]; const names = h.where.slice(0, 3).map(pageName).join(", ") + (h.where.length > 3 ? ` and ${h.where.length - 3} more` : ""); return `<a href="#/page?u=${encodeURIComponent(u)}&k=${h.k}"><span class="txt">${mark(h.cur.length > 220 ? h.cur.slice(0, 220) + "…" : h.cur)}</span><span class="meta">${esc(names)}</span></a>`; }).join("")}</div></div>` : ""}`;
}

/* ---------- activity ---------- */
function viewActivity() {
  const rows = HIST.slice(0, 200);
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Activity</h1><p class="muted">Every change, newest first. Undo puts the words back as they were before that change.</p></div>${LIVE && ME && ME.role === "owner" && EDITS.size ? `<button class="btn btn--sm" id="clearAllBtn">Clear all changes</button>` : ""}</div>
    <div class="card">${rows.length ? rows.map((h, i) => `<div class="act"><span class="avatar">${esc(initials(h.by))}</span>
      <span class="what">${h.scope === "@fonts" ? esc(fontLine(h)) : isList(h.scope) ? esc(listLine(h)) : h.kind === "image" ? `Photo ${h.after ? "replaced" : "set back to the original"}` : h.after == null ? `Set back to the original: “${esc(h.o.slice(0, 120))}”` : `<s>${esc((h.before || "").slice(0, 120))}</s> → ${esc(h.after.slice(0, 160))}`}</span>
      <button class="btn btn--sm" data-undo="${i}">${ic("undo")}Undo</button>
      <span class="meta">${esc(h.page ? pageName(h.page) : "")}${h.scope !== "*" && h.scope !== "@fonts" ? " only" : ""} · ${esc(h.by || "")} · ${esc(ago(h.at))}</span></div>`).join("") : '<div class="empty">No changes yet.</div>'}</div>`;
  paintIcons(view());
  const ca = $("#clearAllBtn"); if (ca) ca.onclick = clearAll;
  $$("[data-undo]", view()).forEach(b => b.onclick = async () => {
    const h = rows[+b.dataset.undo];
    if (!await confirmBox("Undo this change?", "The words go back to how they were before it. You can publish afterwards.", "Undo")) return;
    if (h.scope === "@fonts") await setFont(h.o.slice(5), h.before || fontGroup(h.o.slice(5)).default);
    else if (isList(h.scope)) await setList(h.scope, h.o, h.before ?? null);
    else if (h.kind === "image") await setImage(h.o, h.scope === "*" ? (h.page || "*") : h.scope, h.before, h.scope !== "*");
    else {
      const k = Object.keys(SEED.fields).find(x => SEED.fields[x].o === h.o);
      if (!k) { toast("Those words are no longer on the website.", "err"); return; }
      await setText(k, h.scope === "*" ? (h.page || "*") : h.scope, h.before ?? h.o, h.scope !== "*");
    }
    toast("Undone."); viewActivity();
  });
}

/* ---------- team ---------- */
async function viewTeam() {
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Editors</h1><p class="muted">The people who can sign in and change the website.</p></div>${LIVE && ME.role === "owner" ? `<button class="btn btn--dark" id="addPerson">${ic("users")}<span>Add a person</span></button>` : ""}</div>
    <div class="card"><div class="card__body" id="teamBody"><div class="empty">Loading…</div></div></div>`;
  paintIcons(view());
  const body = $("#teamBody");
  if (!LIVE) { body.innerHTML = '<div class="empty">Team accounts work once the editor is connected (see the setup guide). In draft mode only this browser can edit.</div>'; return; }
  if (ME.role !== "owner") { body.innerHTML = '<div class="empty">Only the owner account can add or remove people.</div>'; return; }
  const draw = async () => {
    try {
      const { users } = await Store.team({ action: "list" });
      body.innerHTML = `<div class="tablewrap"><table class="table"><thead><tr><th>Name</th><th class="hide-s">Email</th><th>Role</th><th class="hide-s">Last signed in</th><th></th></tr></thead><tbody>${users.map(u => `<tr data-e="${esc(u.email)}"><td class="t">${esc(u.name || "")}</td><td class="hide-s">${esc(u.email)}</td><td>${u.role === "owner" ? "Owner" : "Editor"}</td><td class="hide-s">${esc(u.lastSignIn ? ago(u.lastSignIn) : "never")}</td><td style="text-align:right"><button class="iconbtn" data-more="${esc(u.email)}" aria-label="More">${ic("more")}</button></td></tr>`).join("")}</tbody></table></div>`;
      paintIcons(body);
      $$("[data-more]", body).forEach(b => b.onclick = e => { e.stopPropagation(); const email = b.dataset.more; popMenu(b, [
        ["Set a new password", () => passwordModal(email)],
        ["Make owner", async () => { try { await Store.team({ action: "update", email, role: "owner" }); draw(); } catch (er) { toast(er.message, "err"); } }],
        ["Make editor", async () => { try { await Store.team({ action: "update", email, role: "editor" }); draw(); } catch (er) { toast(er.message, "err"); } }],
        ["Remove from the team", async () => { if (await confirmBox("Remove " + email + "?", "They will no longer be able to sign in.", "Remove", true)) { try { await Store.team({ action: "remove", email }); draw(); } catch (er) { toast(er.message, "err"); } } }],
      ]); });
    } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  };
  draw();
  const add = $("#addPerson");
  if (add) add.onclick = () => modal(`<h2>Add a person</h2>
    <label class="field"><span>Name</span><input type="text" id="tName"></label>
    <label class="field"><span>Email</span><input type="email" id="tEmail"></label>
    <label class="field"><span>Password (at least 10 characters; share it with them yourself)</span><input type="text" id="tPass" autocomplete="new-password"></label>
    <label class="field"><span>Role</span><select id="tRole"><option value="editor">Editor: words, photos and publishing</option><option value="owner">Owner: also adds and removes people</option></select></label>
    <div class="modal__foot"><button class="btn" data-no>Cancel</button><button class="btn btn--dark" data-yes>Add</button></div>`, (box, close) => {
      $("[data-no]", box).onclick = close;
      $("[data-yes]", box).onclick = async () => {
        try { const r = await Store.team({ action: "create", name: $("#tName").value.trim(), email: $("#tEmail").value.trim(), password: $("#tPass").value, role: $("#tRole").value }); close(); toast(r.message || "Added."); draw(); }
        catch (e) { toast(e.message, "err"); }
      };
    });
  const passwordModal = email => modal(`<h2>New password</h2><p class="muted">For ${esc(email)}. At least 10 characters.</p><label class="field"><span>Password</span><input type="text" id="np" autocomplete="new-password"></label><div class="modal__foot"><button class="btn" data-no>Cancel</button><button class="btn btn--dark" data-yes>Save</button></div>`, (box, close) => {
    $("[data-no]", box).onclick = close;
    $("[data-yes]", box).onclick = async () => { try { await Store.team({ action: "password", email, password: $("#np").value }); close(); toast("Password changed."); } catch (e) { toast(e.message, "err"); } };
  });
}


/* ---------- cats (Cat Connoisseur) ----------
   One row per cat. The website draws its kitten cards from this list, so a cat added here shows on the Home page and the
   Kittens page straight away: no Publish needed. Connected: the "cats" table in Supabase. Draft mode: this browser. */
const BREEDS = [["British Shorthair", "bsh"], ["British Longhair", "blh"], ["Ragdoll", "rag"]];
const CAT_STATUS = [["available", "Available"], ["reserved", "Reserved"], ["homed", "Found a loving home"]];
const seedCats = () => (window.CC_KITTENS || []).map((k, i) => ({ id: k.id, name: k.name, breed: k.breed, colour: k.colour || "", sex: k.sex || "", born: k.born || "", status: k.status || "available", quote: k.quote || "", img: k.img || "", photos: (k.photos || []).slice(), about: k.about || "", loves: k.loves || "", traits: k.traits || {}, sort: (i + 1) * 10 }));
const catSlug = (name, taken) => { const base = norm(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cat"; let id = base, n = 2; while (taken.has(id)) id = base + "-" + n++; return id; };
async function catShrink(file) {   // phone photos are huge: 1400 px is plenty for a card
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
    const s = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.84));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch (e) { return file; } finally { URL.revokeObjectURL(url); }
}
function catModal(cat, all, done) {
  const isNew = !cat;
  const c = Object.assign({ id: "", name: "", breed: BREEDS[0][0], colour: "", sex: "", born: "", status: "available", quote: "", img: "", about: "", photos: [], traits: {} }, cat || {});
  const TRAITS = [["energy", "Energy", "Chill and cuddle", "Play and run"], ["curiosity", "Curiosity", "Gentle observer", "Tiny investigator"], ["social", "Social confidence", "Introvert", "Social butterfly"], ["affection", "Affection", "Don’t-touch-me gremlin", "Bestie in training"]], tr = Object.assign({}, c.traits || {});
  let photo = c.img, busy = false, extra = (Array.isArray(c.photos) ? c.photos : []).slice();
  modal(`<h2>${isNew ? "Add a cat" : "Edit " + esc(c.name)}</h2>
    <div class="catform">
      <div class="catform__photo"><div class="catform__img" id="cImg" style="${photo ? bgUrl(imgSrc(photo)) : ""}">${photo ? "" : "<span>No photo yet</span>"}</div>
        <button class="btn" type="button" id="cPick">${ic("upload")}<span>${photo ? "Change photo" : "Choose a photo"}</span></button><p class="muted small">A clear photo, wider than tall or square, works best.</p></div>
      <div class="catform__fields">
        <label class="field"><span>Name</span><input id="cName" value="${esc(c.name)}" maxlength="40" placeholder="KoKo"></label>
        <div class="two"><label class="field"><span>Breed</span><select id="cBreed">${BREEDS.map(b => `<option${b[0] === c.breed ? " selected" : ""}>${b[0]}</option>`).join("")}</select></label>
          <label class="field"><span>Colour</span><input id="cColour" value="${esc(c.colour)}" maxlength="40" placeholder="Blue Golden"></label></div>
        <div class="two"><label class="field"><span>Sex</span><select id="cSex">${["", "Male", "Female"].map(v => `<option value="${v}"${v === c.sex ? " selected" : ""}>${v || "Not shown"}</option>`).join("")}</select></label>
          <label class="field"><span>Born</span><input id="cBorn" value="${esc(c.born)}" maxlength="30" placeholder="1 Nov 2026"></label></div>
        <label class="field"><span>Status</span><select id="cStatus">${CAT_STATUS.map(v => `<option value="${v[0]}"${v[0] === c.status ? " selected" : ""}>${v[1]}</option>`).join("")}</select></label>
        <label class="field"><span>Personality, in one or two lines (optional)</span><textarea id="cQuote" rows="3" maxlength="220" placeholder="Curious and playful. Loves a feather toy and a warm lap.">${esc(c.quote)}</textarea></label>
        <label class="field"><span>About this cat, for its own page (optional)</span><textarea id="cAbout" rows="4" maxlength="900" placeholder="A few sentences about its character, parents or habits.">${esc(c.about)}</textarea></label>
        <div class="field"><span>Personality, for its own page (optional). These are the same four scales as the Purrfect Match quiz. Slide fully left to leave one out.</span><div class="cattraits" id="cTraits">${TRAITS.map(t => `<label><span>${t[1]}<small>${t[2]} → ${t[3]}</small></span><input type="range" min="0" max="5" step="1" value="${+tr[t[0]] || 0}" data-trait="${t[0]}"><b>${+tr[t[0]] ? tr[t[0]] + "/5" : "Not shown"}</b></label>`).join("")}</div></div>
        <label class="field"><span>Favourite things, separated by commas (optional)</span><input id="cLoves" value="${esc(c.loves || "")}" maxlength="200" placeholder="Feather toys, window seats, chin rubs"></label>
        <div class="field"><span>More photos for its own page (optional, up to 6)</span><div class="catform__more" id="cMore"></div></div>
      </div>
    </div>
    <p class="login__err" id="cErr" hidden></p>
    <div class="modal__foot">${isNew ? "" : '<button class="btn btn--danger" data-del style="margin-right:auto">Remove this cat</button>'}<button class="btn" data-no>Cancel</button><button class="btn btn--dark" data-yes>${isNew ? "Add cat" : "Save"}</button></div>`, (box, close) => {
    const err = m => { const e = $("#cErr", box); e.hidden = !m; e.textContent = m || ""; };
    $("#cPick", box).onclick = () => {
      const pick = $("#filePick"); pick.value = ""; const was = pick.accept; pick.accept = "image/*";
      pick.onchange = async () => {
        const f = pick.files[0]; pick.accept = was; if (!f) return;
        busy = true; $("#cPick span", box).textContent = "Uploading…";
        try { photo = await Store.upload(await catShrink(f)); const im = $("#cImg", box); im.style.cssText = bgUrl(imgSrc(photo)); im.innerHTML = ""; err(""); }
        catch (e) { err(e.message || String(e)); }
        busy = false; $("#cPick span", box).textContent = "Change photo";
      };
      pick.click();
    };
    const drawMore = () => {
      $("#cMore", box).innerHTML = extra.map((u, i) => `<span class="catform__thumb" style="${bgUrl(imgSrc(u))}"><button type="button" data-rm="${i}" aria-label="Remove this photo">×</button></span>`).join("") +
        (extra.length < 6 ? '<button class="btn" type="button" id="cAdd">Add a photo</button>' : "");
      box.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { extra.splice(+b.dataset.rm, 1); drawMore(); });
      const add = $("#cAdd", box);
      if (add) add.onclick = () => {
        const pick = $("#filePick"); pick.value = ""; const was = pick.accept; pick.accept = "image/*";
        pick.onchange = async () => {
          const f = pick.files[0]; pick.accept = was; if (!f) return;
          busy = true; add.textContent = "Uploading…";
          try { extra.push(await Store.upload(await catShrink(f))); err(""); } catch (e) { err(e.message || String(e)); }
          busy = false; drawMore();
        };
        pick.click();
      };
    };
    drawMore();
    box.querySelectorAll("[data-trait]").forEach(r => r.oninput = () => { tr[r.dataset.trait] = +r.value; r.nextElementSibling.textContent = +r.value ? r.value + "/5" : "Not shown"; });
    $("[data-no]", box).onclick = close;
    const del = $("[data-del]", box);
    if (del) del.onclick = async () => {
      close();
      if (!await confirmBox("Remove " + c.name + "?", "The cat comes off the website. If it has found a home, you can set its status to “Found a loving home” instead, and it stays on the Kittens page.", "Remove", true)) return;
      try { await Store.removeCat(c.id); await Store.addHistory({ kind: "text", o: "cat:" + c.id, scope: "@cats", page: "@cats", before: c.name, after: null }); toast(c.name + " removed."); } catch (e) { toast(e.message || String(e), "err"); }
      done();
    };
    $("[data-yes]", box).onclick = async () => {
      if (busy) return err("The photo is still uploading.");
      const name = norm($("#cName", box).value);
      if (!name) return err("Please give the cat a name.");
      if (!photo) return err("Please choose a photo.");
      const breed = $("#cBreed", box).value;
      const row = { id: c.id || catSlug(name, new Set(all.map(x => x.id))), name, breed, colour: norm($("#cColour", box).value), sex: $("#cSex", box).value, born: norm($("#cBorn", box).value),
        status: $("#cStatus", box).value, quote: norm($("#cQuote", box).value), about: $("#cAbout", box).value.trim(), photos: extra.slice(), loves: norm($("#cLoves", box).value), traits: Object.fromEntries(TRAITS.map(t => [t[0], +tr[t[0]] || 0]).filter(t => t[1] > 0)), img: photo, sort: c.sort || (Math.max(0, ...all.map(x => x.sort || 0)) + 10) };
      const b = $("[data-yes]", box); b.disabled = true; b.textContent = "Saving…";
      try {
        await Store.saveCat(row);
        await Store.addHistory({ kind: "text", o: "cat:" + row.id, scope: "@cats", page: "@cats", before: isNew ? null : c.name, after: (isNew ? "Added " : "Updated ") + row.name });
        close(); toast(isNew ? row.name + " is on the website." : row.name + " saved."); done();
      } catch (e) { b.disabled = false; b.textContent = isNew ? "Add cat" : "Save"; err(e.message || String(e)); }
    };
  });
}
async function viewCats() {
  view().innerHTML = `<div class="pagehead"><div class="grow"><h1>Cats</h1><p class="muted">Each cat gets a card on the Home and Kittens pages, and its own page. A change here shows on the website straight away.</p></div>
    <a class="btn" href="../cats.html#kittens" target="_blank" rel="noopener">${ic("external")}<span>See the Kittens page</span></a><button class="btn btn--dark" id="addCat">${ic("plus")}<span>Add a cat</span></button></div>
    <div id="catList"><div class="empty">Loading…</div></div>`;
  paintIcons(view());
  let cats = [];
  const label = Object.fromEntries(CAT_STATUS);
  const draw = async () => {
    try { cats = (await Store.cats()).slice().sort((a, b) => (a.sort || 0) - (b.sort || 0)); } catch (e) { $("#catList").innerHTML = `<div class="empty">Could not load the cats: ${esc(e.message || e)}</div>`; return; }
    $("#catList").innerHTML = cats.length ? `<div class="catgrid">${cats.map((c, i) => `<div class="catcard" data-id="${esc(c.id)}">
        <div class="catcard__img" style="${c.img ? bgUrl(imgSrc(c.img)) : ""}"><span class="catcard__st catcard__st--${esc(c.status)}">${esc(label[c.status] || c.status)}</span></div>
        <div class="catcard__body"><b>${esc(c.name)}</b><span class="muted small">${esc([c.breed, c.colour].filter(Boolean).join(" · "))}</span><span class="muted small">${esc([c.sex, c.born ? "Born " + c.born : ""].filter(Boolean).join(" · ") || "Sex and birth date not set")}</span>
          <div class="catcard__row"><select data-st aria-label="Status of ${esc(c.name)}">${CAT_STATUS.map(v => `<option value="${v[0]}"${v[0] === c.status ? " selected" : ""}>${v[1]}</option>`).join("")}</select>
            <button class="iconbtn" data-up title="Move earlier" aria-label="Move ${esc(c.name)} earlier"${i ? "" : " disabled"}>&larr;</button><button class="iconbtn" data-down title="Move later" aria-label="Move ${esc(c.name)} later"${i < cats.length - 1 ? "" : " disabled"}>&rarr;</button>
            <button class="btn" data-edit>${ic("edit")}<span>Edit</span></button></div></div></div>`).join("")}</div>`
      : '<div class="card"><div class="card__body"><div class="empty">No cats yet. Press “Add a cat” to put the first one on the website.</div></div></div>';
    paintIcons($("#catList"));
  };
  $("#addCat").onclick = () => catModal(null, cats, draw);
  view().onclick = async e => {
    const card = e.target.closest(".catcard"); if (!card) return;
    const i = cats.findIndex(c => c.id === card.dataset.id), c = cats[i]; if (!c) return;
    if (e.target.closest("[data-edit]")) return catModal(c, cats, draw);
    const up = e.target.closest("[data-up]"), down = e.target.closest("[data-down]");
    if (up || down) {
      const j = up ? i - 1 : i + 1; if (j < 0 || j >= cats.length) return;
      [cats[i], cats[j]] = [cats[j], cats[i]]; cats.forEach((x, n) => x.sort = (n + 1) * 10);
      try { await Store.saveCats(cats); } catch (er) { toast(er.message || String(er), "err"); }
      draw();
    }
  };
  view().onchange = async e => {
    const sel = e.target.closest("[data-st]"); if (!sel) return;
    const c = cats.find(x => x.id === sel.closest(".catcard").dataset.id); if (!c) return;
    const before = c.status; c.status = sel.value;
    try { await Store.saveCat(c); await Store.addHistory({ kind: "text", o: "cat:" + c.id, scope: "@cats", page: "@cats", before: label[before], after: c.name + ": " + label[c.status] }); toast(c.name + " is now “" + label[c.status] + "”."); }
    catch (er) { c.status = before; toast(er.message || String(er), "err"); }
    draw();
  };
  draw();
}

/* ---------- publish ---------- */
async function publish() {
  const n = pending();
  if (!LIVE) { await Store.publish(); toast("Draft mode: the changes file was downloaded."); return; }
  if (!await confirmBox("Publish to the website?", `${n} change${n === 1 ? "" : "s"} will go live on the website in about three minutes.`, "Publish")) return;
  const b = $("#publishBtn"); b.disabled = true; $("span", b).textContent = "Publishing…";
  try { const r = await Store.publish(); toast(r.message || "Publishing."); PUBS = await Store.publishes(); }
  catch (e) { toast(e.message, "err"); }
  finally { $("span", b).textContent = "Publish to website"; refreshPub(); }
}

/* ---------- clear all changes (owner, 2026-12-10) ----------
   Removes every saved change so the editor matches the website as it is built. If some changes were published before,
   it publishes straight away so they come off the website too; if none ever were, the website is already as it was. */
async function clearAll() {
  const rows = [...EDITS.values()], n = rows.length;
  if (!n) { toast("There are no saved changes to clear."); return; }
  const wasLive = !!lastPublish();
  if (!await confirmBox("Clear all changes?", `All ${n} saved change${n === 1 ? "" : "s"} (words and photos) are removed, and the editor starts again from the website as it is now. ` +
      (wasLive ? "The website is then published, so any of them that were live come off it in about three minutes." : "None of them was ever published, so the website itself does not change.") + " This cannot be undone.", "Clear all", true)) return;
  try {
    await Store.clearAll(rows, !wasLive);
    EDITS = new Map(); PUBS = await Store.publishes(); HIST = afterClear(await Store.history(500));
    if (wasLive) { const r = await Store.publish(); PUBS = await Store.publishes(); toast("All changes cleared. " + (r.message || "Publishing.")); }
    else toast("All changes cleared. The editor now starts fresh.");
  } catch (e) { toast("Could not clear: " + (e.message || e), "err"); }
  refreshPub(); route();
}

/* ---------- start ---------- */
async function enter() {
  $("#login").hidden = true; $("#app").hidden = false;
  $("#localBanner").hidden = LIVE;
  $("#meName").textContent = ME.name || ME.email;
  $("#meAvatar").textContent = initials(ME.name || ME.email);
  $$('#nav a[data-r="team"]').forEach(a => a.hidden = LIVE && ME.role !== "owner");
  paintIcons();
  try { await Promise.all([loadSeed(), loadEdits(), Store.history(500).then(h => HIST = h), Store.publishes().then(p => PUBS = p)]); HIST = afterClear(HIST); }
  catch (e) { console.error(e); toast("Could not load: " + (e.message || e), "err"); }
  refreshPub();
  addEventListener("hashchange", route);
  route();
}
function bindChrome() {
  $("#publishBtn").onclick = publish;
  $("#downloadBtn").onclick = download;
  $("#sideToggle").onclick = () => $("#app").classList.toggle("sideopen");
  $("#meMenu").onclick = e => { e.stopPropagation(); popMenu($("#meMenu"), [
    ["Open the website", () => open("../", "_blank")],
    ...(LIVE ? [...(ME && ME.role === "owner" ? [["Clear all changes", clearAll]] : []), ["Sign out", async () => { await Store.signOut(); location.reload(); }]] : [["Download the changes file", download], ["Clear all draft changes", async () => { if (await confirmBox("Clear all draft changes?", "Every change kept in this browser is removed. This cannot be undone.", "Clear", true)) { localStorage.removeItem(LKEY); location.reload(); } }]]),
  ]); };
  const q = $("#q");
  const run = debounce(() => { const v = q.value.trim(); if (v.length >= 2) go("#/search?q=" + encodeURIComponent(v)); }, 250);
  q.addEventListener("input", run);
  q.addEventListener("keydown", e => { if (e.key === "Enter") { const v = q.value.trim(); if (v) go("#/search?q=" + encodeURIComponent(v)); } });
  addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); q.focus(); q.select(); } });
  addEventListener("beforeunload", e => { if (saving) { e.preventDefault(); e.returnValue = ""; } });
}
async function start() {
  bindChrome(); paintIcons();
  if (!LIVE) { ME = await Store.user(); return enter(); }
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  const show = msg => { $("#app").hidden = true; $("#login").hidden = false; const er = $("#loginErr"); er.hidden = !msg; er.textContent = msg || ""; };
  const tryEnter = async () => {
    const u = await Store.user();
    if (!u) return show();
    if (!u.role) { await Store.signOut(); return show(u.email + " is not on the team. Ask the owner to add you."); }
    ME = u; enter();
  };
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target), b = $("button[type=submit]", e.target);
    b.disabled = true; b.textContent = "Signing in…";
    const { error } = await sb.auth.signInWithPassword({ email: String(fd.get("email")).trim(), password: String(fd.get("password")) });
    b.disabled = false; b.textContent = "Sign in";
    if (error) return show(error.message === "Invalid login credentials" ? "That email and password do not match." : error.message);
    tryEnter();
  };
  $("#forgot").onclick = async () => {
    const email = $("#loginForm").email.value.trim();
    if (!email) return show("Type your email first, then press Forgot your password.");
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL(".", location.href).href });
    show(error ? error.message : "If that email is on the team, a link to set a new password is on its way.");
  };
  sb.auth.onAuthStateChange(async (ev) => {
    if (ev === "PASSWORD_RECOVERY") {
      const p = prompt("Choose a new password (at least 10 characters):");
      if (p && p.length >= 10) { const { error } = await sb.auth.updateUser({ password: p }); toast(error ? error.message : "Password changed."); }
    }
  });
  tryEnter();
}
start();
})();
