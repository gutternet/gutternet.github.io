// The files of this page are stored encrypted (b/). Once the password has been given (index.html), this script decrypts each one as
// the page asks for it. Without the password it does nothing.
const scope = new URL(self.registration.scope).pathname;
let state = null;                                     // { key, map: { path: [file, type] }, v }

const store = (mode, fn) => new Promise((ok, no) => {
  const r = indexedDB.open("gutternet", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("s");
  r.onerror = () => no(r.error);
  r.onsuccess = () => { const d = r.result, t = d.transaction("s", mode), q = fn(t.objectStore("s")); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; };
});
const load = async () => { try { state = (await store("readonly", (s) => s.get("state"))) || null; } catch (_) { state = null; } };
const forget = async () => { state = null; try { await store("readwrite", (s) => s.delete("state")); } catch (_) {} };
const aes = (key, buf) => crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));

// before each page load: is the page still locked, with the same key, and is our list of files current?
async function refresh() {
  let m, buf;
  try {
    const r = await fetch(scope + "m.json", { cache: "no-store" });
    if (r.status === 404) { await forget(); await self.registration.unregister(); return; }     // the page is public now
    if (!r.ok) return;
    m = await r.json();
    if (m.map === state.v) return;
    const b = await fetch(scope + "b/" + m.map);
    if (!b.ok) return;
    buf = await b.arrayBuffer();
  } catch (_) { return; }                                                                        // offline: keep what we have
  let map;
  try { map = JSON.parse(new TextDecoder().decode(await aes(state.key, buf))); } catch (_) { await forget(); return; }   // a new password
  state = { key: state.key, map, v: m.map };
  try { await store("readwrite", (s) => s.put(state, "state")); } catch (_) {}
}

async function file(p) {
  const f = state && Object.prototype.hasOwnProperty.call(state.map, p) && state.map[p];
  if (!f) return null;
  const r = await fetch(scope + "b/" + f[0]);
  if (!r.ok) return null;
  return new Response(await aes(state.key, await r.arrayBuffer()), { headers: { "Content-Type": f[1], "Cache-Control": "no-cache" } });
}

async function serve(req, p) {
  if (req.mode === "navigate") { await load(); if (state) await refresh(); }
  else if (!state) await load();
  let r = null;
  try { r = await file(p); if (!r && state && req.mode !== "navigate") { await refresh(); r = await file(p); } } catch (e) { console.error(e); }
  // what is not ours comes from the network; a page never from a copy the browser kept (GitHub allows it ten minutes)
  return r || (req.mode === "navigate" ? fetch(req.url, { cache: "no-cache" }) : fetch(req));
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(scope)) return;
  const p = decodeURIComponent(u.pathname.slice(scope.length)) || "index.html";
  if (p === "sw.js" || p === "m.json" || p.startsWith("b/")) return;
  e.respondWith(serve(e.request, p));
});
