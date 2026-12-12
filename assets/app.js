// Blocktave pages: the apex list with search and locks, song pages, unlocking with a donor key.
// A donor link is /<year>-<random>/#<year>-<key>. The key never leaves the browser: the fragment
// isn't sent to the server. Needs i18n.js and song.js.
"use strict";
const ROOT_URL = document.querySelector("meta[name=root]")?.content || "/";

function b64u(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function aesKey(raw) { return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]); }
async function fetchDecrypt(url, key) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12)));
}
const dec = new TextDecoder();

// Reads #<year>-<key> and returns {year, hash, keys: {year: CryptoKey}}, or null without a key.
async function unlock() {
  const m = location.hash.match(/^#([a-z0-9]{1,8})-([A-Za-z0-9_-]{43})$/);
  if (!m) return null;
  const ringKey = await aesKey(b64u(m[2]));
  const ring = JSON.parse(dec.decode(await fetchDecrypt(`${ROOT_URL}k/${m[1]}.bin`, ringKey)));
  const keys = {};
  for (const [y, k] of Object.entries(ring.keys)) keys[y] = await aesKey(b64u(k));
  return { year: m[1], hash: location.hash, keys };
}

function notice(root, text, cls = "") { root.append(el("p", { class: "notice " + cls, text })); }

async function bootApex(root) {
  const cat = await (await fetch(`${ROOT_URL}catalog.json`, { cache: "no-cache" })).json();
  let u = null, bad = false;
  if (location.hash.length > 1) { try { u = await unlock(); } catch (e) { bad = true; } }
  const head = document.getElementById("lead");
  if (u) head.after(el("p", { class: "notice ok" }, lockIcon(false), " ", t.donor(u.year)));
  else if (bad) head.after(el("p", { class: "notice bad", text: t.bad_link }));
  const open = s => s.tag !== "members" || (u && String(s.year) in u.keys);
  const href = s => `${ROOT_URL}s/${s.slug}/` + (s.tag === "members" && open(s) ? u.hash : "");
  const search = el("input", { type: "search", placeholder: t.search, "aria-label": t.search, class: "search" });
  root.append(search);
  const ul = renderList(root, cat.songs, href, open);
  const none = el("p", { class: "note", text: t.none, hidden: "" });
  root.append(none);
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    for (const li of ul.children) { const hit = !q || li.dataset.q.includes(q); li.hidden = !hit; shown += hit; }
    none.hidden = shown > 0;
  });
  if (!u && cat.songs.some(s => s.tag === "members")) root.append(el("p", { class: "coffee" }, lockIcon(true), " ", t.coffee + " ",
    el("a", { href: "https://ko-fi.com/blocktave", text: "ko-fi.com/blocktave" })));
}

async function bootSong() {
  const root = document.getElementById("app");
  const d = JSON.parse(document.getElementById("song").textContent);
  const back = ROOT_URL + (location.hash.length > 1 ? location.hash : "");
  if (d.tag !== "members") {
    return renderSong(root, d, { back, downloads: (d.pdf || []).map(([k, url]) => ({ label: t[k], go: () => { location.href = url.replace("{lang}", LANG); } })) });
  }
  let u = null;
  if (location.hash.length > 1) {
    renderSong(root, d, { back, locked: true });
    root.querySelector(".lockcard h2").textContent = t.loading;
    try { u = await unlock(); } catch (e) { u = null; }
  }
  const key = u && u.keys[String(d.year)];
  if (!key) {
    renderSong(root, d, { back, locked: true });
    if (location.hash.length > 1) root.querySelector(".lockcard").append(el("p", { class: "notice bad", text: t.bad_link }));
    return;
  }
  const base = `${ROOT_URL}c/${d.year}/${d.slug}/`;
  const full = JSON.parse(dec.decode(await fetchDecrypt(base + "song.json.bin", key)));
  const sheet = [];
  for (const f of full.sheet || []) sheet.push(URL.createObjectURL(new Blob([await fetchDecrypt(base + f + ".bin", key)], { type: "image/svg+xml" })));
  const downloads = (full.pdf || []).map(([k, f0]) => ({
    label: t[k], go: async () => {
      const f = f0.replace("{lang}", LANG);
      const blob = new Blob([await fetchDecrypt(base + f + ".bin", key)], { type: "application/pdf" });
      const a = el("a", { href: URL.createObjectURL(blob), download: `blocktave-${d.slug}-${f}` });
      document.body.append(a); a.click(); a.remove();
    },
  }));
  renderSong(root, full, { back, sheet, downloads });
}
