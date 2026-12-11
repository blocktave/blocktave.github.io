// Blocktave song page: video, blocks needed, the bars, the blueprint. Needs i18n.js.
"use strict";
const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const INST_BASE = { harp: 54, bass: 30, guitar: 42, flute: 66, bell: 78, chime: 78, xylophone: 78, iron_xylophone: 54, banjo: 54, bit: 54, didgeridoo: 30 };
const INST_COLOR = { harp: "#2f6fdb", bass: "#9a5b22", guitar: "#e8e8e8", flute: "#14a3a3", bell: "#f2c12e", chime: "#8fd3ff", xylophone: "#f4efe0", iron_xylophone: "#b9c0c8", banjo: "#d8b13c", bit: "#36c26b", didgeridoo: "#e07b1f" };
const SVGNS = "http://www.w3.org/2000/svg";
const ASSETS = document.querySelector("meta[name=assets]")?.content || "/assets";

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "text") e.textContent = v; else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined) e.append(c);
  return e;
}
function sv(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const c of kids.flat()) if (c) e.append(c);
  return e;
}
function mmss(s) { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function num(n) { return n.toLocaleString(LANG === "en" ? "en-GB" : LANG); }
function pitch(inst, note) { const m = INST_BASE[inst] + note; return `${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}`; }

function songFacts(d) {
  const len = d.zmax - d.zmin + 1;
  return el("div", { class: "facts" },
    el("div", {}, el("b", { text: mmss(d.seconds) }), el("span", { text: t.long })),
    el("div", {}, el("b", { text: num(d.notes) }), el("span", { text: t.notes })),
    el("div", {}, el("b", { text: num(len) }), el("span", { text: t.blocks_long })));
}

// The logo and name, linking to the song list. The logo's redstone glows when you point at it.
function brand(href) {
  return el("a", { class: "brand", href }, el("img", { src: `${ASSETS}/logo-32.png`, srcset: `${ASSETS}/logo-64.png 2x, ${ASSETS}/logo-96.png 3x`, alt: "", width: 32, height: 32 }), "BLOCKTAVE");
}

function renderSong(root, d, opts = {}) {
  const name = b => tr(d.names[b]) || b;
  document.title = `${tr(d.title)} · Blocktave`;
  root.replaceChildren();
  root.append(el("header", { class: "band top" },
    el("div", {},
      brand(opts.back || ROOT),
      opts.back ? el("a", { class: "back", href: opts.back, text: "← " + t.back }) : null,
      el("p", { class: "badge " + (d.tag === "members" ? "m" : "f"), text: d.tag === "members" ? t.members : t.free }),
      el("h1", { text: tr(d.title) }),
      el("p", { class: "by", text: tr(d.by) })),
    songFacts(d)));
  const main = el("main", { class: "band stack" });
  root.append(main);

  // 1. video
  main.append(el("section", { class: "video", "aria-label": t.watch },
    d.youtube ? el("iframe", { src: `https://www.youtube-nocookie.com/embed/${d.youtube}`, title: tr(d.title), allow: "encrypted-media; picture-in-picture; fullscreen", allowfullscreen: "", loading: "lazy" })
      : el("div", { class: "soon" }, el("p", { text: t.video_soon }))));

  if (opts.locked) {
    main.append(el("section", { class: "card lockcard" }, lockIcon(true),
      el("div", {}, el("h2", { text: t.locked }),
        el("p", {}, t.coffee + " ", el("a", { href: "https://buymeacoffee.com/blocktave", text: "buymeacoffee.com/blocktave" })),
        el("p", { class: "note", text: t.have_link }))));
    return;
  }

  // 2. blocks needed
  const list = el("ul", { class: "mats" });
  for (const [b, n] of d.counts) {
    list.append(el("li", {}, el("img", { src: `${ASSETS}/blocks/${b}.png`, alt: "", width: 40, height: 40 }),
      el("span", { class: "nm", text: name(b) }), el("span", { class: "n", text: num(n) })));
  }
  const mats = el("section", { class: "card" }, el("h2", { text: t.blocks }), el("p", { class: "note", text: t.blocks_note }), list);
  main.append(mats);

  // 3. the bars
  const bars = el("section", { class: "card" }, el("h2", { text: t.bars }), el("p", { class: "note", text: t.bars_note }));
  if (opts.sheet && opts.sheet.length) {
    const box = el("div", { class: "sheet" });
    const [narrow, wide] = opts.sheet;   // two bars a line on phones, five on wider screens
    box.append(el("picture", {}, wide ? el("source", { media: "(min-width: 700px)", srcset: wide }) : null,
      el("img", { src: narrow, alt: `${t.bars}: ${tr(d.title)}`, loading: "lazy" })));
    bars.append(box);
  } else bars.append(el("p", { class: "soon small", text: t.sheet_soon }));
  if (opts.downloads && opts.downloads.length) {
    bars.append(el("div", { class: "dl" }, el("b", { text: t.downloads }),
      opts.downloads.map(x => el("button", { class: "alt", text: x.label, onclick: x.go }))));
  }
  main.append(bars);

  // 4. the blueprint
  main.append(blueprint(d, name));
}

// The strip as bars: cells by position, bar ranges, and an SVG drawing of one bar.
function mapOf(d) {
  const spb = d.spb, nbars = Math.ceil(d.rows / spb);
  const cells = new Map();
  for (let i = 0; i < d.cells.length; i += 5) {
    const [x, z, k, a, b] = d.cells.slice(i, i + 5);
    cells.set(`${x},${z}`, { x, z, k, a, b });
  }
  const zRange = i => [i === 0 ? d.z0 - 1 : d.z0 + 1 + 2 * spb * i, Math.min(d.zmax, d.z0 + 2 * spb * (i + 1))];
  const partOf = i => { let p = null; for (const [lab, st] of d.parts) if (st <= i * spb) p = lab; return p; };
  const partName = p => (t.parts[String(p).toLowerCase()] || p);
  const S = 32, G = 40, cols = d.xmax - d.xmin + 3;
  const colOf = x => d.xmax + 1 - x;  // east on the left: you face south, up the map
  const floorTex = d.floor ? d.floor[0] : "grass_block";

  function tile(c, X, Y, onPick) {
    const g = sv("g", { class: "tile", transform: `translate(${X},${Y})` });
    const img = b => sv("image", { href: `${ASSETS}/tex/${b}.png`, width: S, height: S, preserveAspectRatio: "none" });
    if (c.k === 0) g.append(img(d.blocks[c.a]));
    else if (c.k === 1) {
      const inst = d.inst_of[d.blocks[c.a]];
      g.append(img("note_block"),
        sv("rect", { x: 2, y: S - 7, width: S - 4, height: 5, fill: INST_COLOR[inst] || "#888", stroke: "#000", "stroke-width": 1 }),
        sv("rect", { x: 4, y: 4, width: S - 8, height: S - 13, fill: "rgba(0,0,0,.62)", rx: 2 }),
        Object.assign(sv("text", { x: S / 2, y: 20, "text-anchor": "middle", class: "num" }), { textContent: String(c.b) }));
    } else if (c.k === 2) {
      g.append(img("smooth_stone"), sv("path", { d: `M${S / 2} 5 L${S - 8} 17 L${S / 2 + 4} 17 L${S / 2 + 4} 25 L${S / 2 - 4} 25 L${S / 2 - 4} 17 L8 17 Z`, fill: "#c0392b", stroke: "#5a0f0a", "stroke-width": 1 }));
      for (let i = 0; i < c.a; i++) g.append(sv("circle", { cx: 7 + i * 6, cy: S - 4, r: 2, fill: "#fff", stroke: "#000", "stroke-width": .8 }));
    } else if (c.k === 3) {
      const m = c.a, h = S / 2, w = 5, col = "#d42a1e";
      const seg = (x2, y2) => sv("line", { x1: h, y1: h, x2, y2, stroke: col, "stroke-width": w, "stroke-linecap": "round" });
      if (m & 1) g.append(seg(h, S)); if (m & 4) g.append(seg(h, 0));       // north is down the map, south up
      if (m & 2) g.append(seg(0, h)); if (m & 8) g.append(seg(S, h));       // east is left, west right
      g.append(sv("circle", { cx: h, cy: h, r: 4, fill: col }));
    } else if (c.k === 4) {
      g.append(sv("rect", { x: 10, y: 10, width: S - 20, height: S - 20, fill: "#8a8a8a", stroke: "#333", "stroke-width": 1.5 }));
    }
    if (onPick) {
      g.setAttribute("tabindex", "0");
      g.addEventListener("click", () => onPick(c));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(c); } });
    }
    return g;
  }

  // rows zlo..zhi (south up). opts: onPick (tap a square), uid (floor pattern id), print (plain floor),
  // labels (z numbers in a gutter on the right; default on)
  function drawRange(svg, zlo, zhi, opts = {}) {
    const { onPick = null, uid = "f", print = false, labels = true } = opts;
    const H = zhi - zlo + 1, W = cols * S + (labels ? G : 0);
    svg.setAttribute("viewBox", `0 0 ${W} ${H * S}`);
    svg.replaceChildren();
    if (print) svg.append(sv("rect", { x: 0, y: 0, width: cols * S, height: H * S, fill: "#f3efe6", stroke: "#bbb" }));
    else svg.append(sv("defs", {}, sv("pattern", { id: uid, width: S, height: S, patternUnits: "userSpaceOnUse" },
        sv("image", { href: `${ASSETS}/tex/${floorTex}.png`, width: S, height: S, preserveAspectRatio: "none" }))),
      sv("rect", { x: 0, y: 0, width: cols * S, height: H * S, fill: `url(#${uid})` }));
    for (let z = zlo; z <= zhi; z++) {
      const Y = (zhi - z) * S;
      if (labels && (z - d.z0) % 2 === 0) {
        const lab = sv("text", { x: cols * S + 6, y: Y + S / 2 + 5, class: "zl" }); lab.textContent = `z ${z}`; svg.append(lab);
      }
      for (let x = d.xmin - 1; x <= d.xmax + 1; x++) {
        const c = cells.get(`${x},${z}`);
        if (c) svg.append(tile(c, colOf(x) * S, Y, onPick));
      }
    }
  }

  function draw(svg, i, onPick, uid = "f", print = false) {
    const [zlo, zhi] = zRange(i);
    drawRange(svg, zlo, zhi, { onPick, uid, print });
    svg.setAttribute("aria-label", `${t.blueprint}, ${t.bar} ${d.first_bar + i}`);
    return [zlo, zhi];
  }
  return { nbars, zRange, partOf, partName, draw, drawRange, S, cols, colOf };
}

function blueprint(d, name) {
  const M = mapOf(d), nbars = M.nbars;
  let cur = 0;
  const sec = el("section", { class: "card bp" }, el("h2", { text: t.blueprint }), el("p", { class: "note", text: t.bp_help + " " + t.bp_tap }));
  const barsNav = el("div", { class: "bars", role: "group", "aria-label": t.bar });
  let lastPart = null;
  const btns = [];
  for (let i = 0; i < nbars; i++) {
    const p = M.partOf(i);
    if (p !== lastPart && p !== null) { barsNav.append(el("span", { class: "part", text: M.partName(p) })); lastPart = p; }
    const b = el("button", { class: "alt", text: String(d.first_bar + i), onclick: () => show(i) });
    btns.push(b); barsNav.append(b);
  }
  const title = el("b"), sub = el("span"), zlab = el("span");
  const next = el("button", { class: "alt", text: t.next, onclick: () => show(cur + 1) });
  const prev = el("button", { class: "alt", text: t.prev, onclick: () => show(cur - 1) });
  const svg = sv("svg", { role: "img" });
  const info = el("div", { class: "info", "aria-live": "polite" }, el("p", { class: "note", text: t.tap }));
  sec.append(barsNav,
    el("div", { class: "bpgrid" },
      el("div", { class: "mapbox" },
        el("div", { class: "nav" }, el("div", {}, title, " ", sub), next),
        el("div", { class: "map" }, svg),
        el("div", { class: "nav" }, prev, zlab)),
      el("div", { class: "side" }, info, legend(d, name),
        el("p", { class: "note", text: t.how_play + " " + t.speed(Math.round(20 / d.rt)) }))));

  function describe(c) {
    const y = d.y;
    const rows = [];
    if (c.k === 1) {
      const base = d.blocks[c.a], inst = d.inst_of[base];
      rows.push(el("h3", { text: t.note_on(t.inst[inst] || inst, name(base)) }),
        el("p", { class: "big", text: `${t.clicks(c.b)} · ${pitch(inst, c.b)}` }),
        el("p", { class: "where", text: `${name("note_block")}: ${c.x} ${y + 1} ${c.z} · ${name(base)}: ${c.x} ${y} ${c.z}` }));
    } else {
      const nm = c.k === 0 ? d.blocks[c.a] : c.k === 2 ? "repeater" : c.k === 3 ? "redstone_wire" : "stone_button";
      rows.push(el("h3", { text: name(nm) }));
      if (c.k === 2) rows.push(el("p", { class: "big", text: t.delay(c.a) }));
      rows.push(el("p", { class: "where", text: `${c.x} ${y} ${c.z}` }));
    }
    info.replaceChildren(...rows);
  }

  function show(i) {
    cur = Math.max(0, Math.min(nbars - 1, i));
    const [zlo, zhi] = M.draw(svg, cur, describe);
    const p = M.partOf(cur);
    title.textContent = `${t.bar} ${d.first_bar + cur}`;
    sub.textContent = p !== null ? M.partName(p) : "";
    zlab.textContent = `z ${zlo}–${zhi}`;
    prev.disabled = cur === 0; next.disabled = cur === nbars - 1;
    btns.forEach((b, j) => b.setAttribute("aria-current", j === cur ? "true" : "false"));
  }
  show(0);
  return sec;
}

// Printable blueprint: a cover with the blocks and the key, then every bar, bottom-up as built.
function renderPrint(root, d) {
  const name = b => tr(d.names[b]) || b;
  const M = mapOf(d);
  root.replaceChildren(el("section", { class: "pcover" },
    el("p", { class: "brand" }, el("img", { src: `${ASSETS}/logo-256.png`, alt: "", width: 32, height: 32 }), "BLOCKTAVE"),
    el("h1", { text: tr(d.title) }), el("p", { class: "by", text: tr(d.by) }),
    songFacts(d),
    el("h2", { text: t.blocks }),
    el("ul", { class: "mats" }, d.counts.map(([b, n]) => el("li", {}, el("img", { src: `${ASSETS}/blocks/${b}.png`, alt: "", width: 32, height: 32 }),
      el("span", { class: "nm", text: name(b) }), el("span", { class: "n", text: num(n) })))),
    legend(d, name),
    el("p", { class: "note", text: t.bp_help + " " + t.how_play + " " + t.speed(Math.round(20 / d.rt)) }),
    el("p", { class: "note", text: d.credit })));
  const bars = el("section", { class: "pbars" });
  for (let i = 0; i < M.nbars; i++) {
    const svg = sv("svg", { role: "img" });
    const [zlo, zhi] = M.draw(svg, i, null, `f${i}`, true);
    const p = M.partOf(i);
    bars.append(el("figure", { class: "pbar" }, el("figcaption", {},
      el("b", { text: `${t.bar} ${d.first_bar + i}` }), " ", p !== null ? M.partName(p) : "", el("span", { text: ` z ${zlo}–${zhi}` })),
      el("div", { class: "map" }, svg)));
  }
  root.append(bars);
}

function legend(d, name) {
  const ul = el("ul", { class: "legend" });
  const seen = new Set();
  for (const [base, inst] of Object.entries(d.inst_of)) {
    if (seen.has(inst)) continue; seen.add(inst);
    ul.append(el("li", {}, el("span", { class: "sw", style: `background:${INST_COLOR[inst] || "#888"}` }),
      el("img", { src: `${ASSETS}/blocks/${base}.png`, alt: "", width: 24, height: 24 }),
      el("span", { text: t.inst_on(t.inst[inst] || inst, name(base)) })));
  }
  return el("div", { class: "card inner" }, el("h3", { text: t.legend }), ul,
    el("p", { class: "note", text: t.clicks_note }), el("p", { class: "note", text: t.rep_note + " " + t.dust_note }));
}

function lockIcon(locked) {
  // a small pixel padlock; open shackle when unlocked
  const s = sv("svg", { viewBox: "0 0 16 16", class: "lock", "aria-hidden": "true" });
  s.append(sv("path", { d: locked ? "M4 7V5a4 4 0 0 1 8 0v2h-2V5a2 2 0 0 0-4 0v2z" : "M4 7V5a4 4 0 0 1 8 0h-2a2 2 0 0 0-4 0v2z", fill: "currentColor" }),
    sv("rect", { x: 2, y: 7, width: 12, height: 8, fill: "currentColor" }), sv("rect", { x: 7, y: 9, width: 2, height: 3, fill: "var(--bg)" }));
  return s;
}

function renderList(root, songs, hrefOf, open) {
  // open(song) -> true when the song can be opened (free, or unlocked by a donor key)
  const ul = el("ul", { class: "songs" });
  for (const s of songs) {
    const members = s.tag === "members", isOpen = open(s);
    const badge = members
      ? el("span", { class: "badge m", title: isOpen ? t.unlocked : t.lock }, lockIcon(!isOpen), " ", isOpen ? t.unlocked : t.members)
      : el("span", { class: "badge f", text: t.free });
    const li = el("li", { "data-q": [s.slug, ...Object.values(s.title || {}), ...Object.values(s.by || {})].join(" ").toLowerCase() },
      el("a", { href: hrefOf(s) }, badge, el("b", { text: tr(s.title) }), el("span", { class: "by", text: tr(s.by) }),
        el("span", { class: "meta", text: `${mmss(s.seconds)} · ${num(s.notes)} ${t.notes}` })));
    ul.append(li);
  }
  root.append(ul);
  return ul;
}
