const main = document.getElementById("main"), $ = (s, r = document) => r.querySelector(s);
const state = { q: "", on: { industry: new Set(), format: new Set(), channel: new Set(), goal: new Set() } };
const live = () => load().entries.filter((e) => e.published && Object.hasOwn(CREATIVES, e.creative)).sort((a, b) => b.featured - a.featured);
const hit = (e, skip) => Object.entries(state.on).every(([k, s]) => k === skip || !s.size || e.tags[k].some((t) => s.has(t))) && state.q.toLowerCase().split(/\s+/).every((w) => `${e.title} ${e.text} ${Object.values(e.tags).flat().join(" ")} ${CREATIVES[e.creative].template}`.toLowerCase().includes(w));
const card = (e, cls = "") => `<li class="${cls}"><div class="adbox" data-ad="${esc(e.creative)}" inert aria-hidden="true"></div><h2><a href="#${esc(e.id)}">${esc(e.title)}</a></h2><p class="tags">${esc([...e.tags.industry.slice(0, 1), CREATIVES[e.creative].template].join(", "))}</p></li>`;
const fillAds = (root) => root.querySelectorAll("[data-ad]").forEach((x) => mountAd(x, x.dataset.ad, false));
const SHAPE = ["wide", "tall", "", "", "tall", "wide", "", ""];

function gallery() {
  document.title = "Ad showcase"; const { tags } = load();
  main.innerHTML = `<div class="in"><div class="top"><h1>See an ad fit the space it gets</h1><div class="search"><label for="q">Search campaigns</label><input id="q" type="search" value="${esc(state.q)}"></div></div>
  <div class="cols"><details class="filters" ${innerWidth > 900 ? "open" : ""}><summary>Filter</summary><div class="sets">${Object.entries(tags).map(([k, v]) => `<fieldset><legend>${TAG_NAMES[k]}</legend>${v.map((t) => `<label class="chk"><input type="checkbox" data-k="${k}" value="${esc(t)}" ${state.on[k].has(t) ? "checked" : ""}><span>${esc(t)}</span><small></small></label>`).join("")}</fieldset>`).join("")}</div></details>
  <section aria-label="Campaigns"><div class="found"><p role="status"></p><button class="link" id="clear" hidden>Clear filters</button></div><div id="out"></div></section></div></div>`;
  const draw = () => {
    const all = live(), got = all.filter((e) => hit(e)), active = state.q.trim() || Object.values(state.on).some((s) => s.size);
    $('[role=status]').textContent = active ? `${got.length} of ${all.length} campaigns` : `${all.length} campaigns`; $("#clear").hidden = !active;
    document.querySelectorAll("[data-k]").forEach((i) => { const n = all.filter((e) => hit(e, i.dataset.k) && e.tags[i.dataset.k].includes(i.value)).length; const l = i.parentElement; $("small", l).textContent = n; l.classList.toggle("none", !n && !i.checked); });
    $("#out").innerHTML = got.length ? `<ul class="grid">${got.map((e, i) => card(e, got.length > 3 ? SHAPE[i % 8] : "")).join("")}</ul>` : `<div class="empty"><h2>Nothing matches all of that</h2><p>Take off a filter, or try a shorter search.</p></div>`; fillAds($("#out"));
  };
  $("#q").addEventListener("input", (e) => { state.q = e.target.value; draw(); });
  $(".sets").addEventListener("change", (e) => { const s = state.on[e.target.dataset.k]; e.target.checked ? s.add(e.target.value) : s.delete(e.target.value); draw(); });
  $("#clear").addEventListener("click", () => { state.q = ""; Object.values(state.on).forEach((s) => s.clear()); gallery(); $("#q").focus(); });
  draw();
}

const DEVICES = { desktop: ["Desktop", 1280, 760], tablet: ["Tablet", 820, 1000], phone: ["Phone", 390, 760], tv: ["TV", 1920, 1080] }, PLACES = { top: "Page top", mid: "In article", side: "Side rail" };
function campaign(e) {
  document.title = `${e.title} | Ad showcase`; const c = CREATIVES[e.creative];
  let dev = innerWidth < 600 ? "phone" : "desktop", at = e.tags.format.includes("Page top") ? "top" : e.tags.format.includes("In article") ? "mid" : "side";
  const rel = live().filter((x) => x.id !== e.id).map((x) => [x, Object.keys(e.tags).reduce((n, k) => n + x.tags[k].filter((t) => e.tags[k].includes(t)).length, 0) + 3 * (CREATIVES[x.creative].template === c.template)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
  const top = Math.max(e.rate, e.bench) * 1.1 || 1;
  main.innerHTML = `<div class="in one"><a href="#">All campaigns</a><div class="intro"><h1 tabindex="-1">${esc(e.title)}</h1><p>${esc(e.text)}</p></div>
  <div class="stagebar"><div class="seg"><b id="ld">Screen</b><div role="group" aria-labelledby="ld">${Object.entries(DEVICES).map(([k, d]) => `<button data-d="${k}">${d[0]}</button>`).join("")}</div></div><div class="seg"><b id="lp">Place</b><div role="group" aria-labelledby="lp">${Object.entries(PLACES).map(([k, n]) => `<button data-p="${k}">${n}</button>`).join("")}</div></div></div>
  <div class="stage"><div class="frame"><iframe title="${esc(e.title)} on a page"></iframe></div><p class="size" role="status"></p></div>
  <div class="facts"><section><h2>About this campaign</h2><dl><dt>Template</dt><dd>${c.template}</dd>${Object.entries(e.tags).filter(([, v]) => v.length).map(([k, v]) => `<dt>${TAG_NAMES[k]}</dt><dd>${esc(v.join(", "))}</dd>`).join("")}</dl></section>
  <section><h2>People who touched the ad</h2><div class="bar"><span>This campaign</span><b>${e.rate}%</b><i style="--w:${(e.rate / top) * 100}%;--c:#2347e6"></i></div><div class="bar"><span>Average for the ${c.template} template</span><b>${e.bench}%</b><i style="--w:${(e.bench / top) * 100}%;--c:#7b868f"></i></div><p style="color:var(--soft)">Invented numbers, typed in by the marketing team in the editor.</p></section></div>
  ${rel.length ? `<section class="rel"><h2>Related campaigns</h2><ul class="grid">${rel.map((x) => card(x)).join("")}</ul></section>` : ""}</div>`;
  const frame = $(".frame"), io = $("iframe"); let src = "";
  const fit = () => {
    const [, w, h] = DEVICES[dev], room = $(".stage").clientWidth - 2 * parseFloat(getComputedStyle($(".stage")).paddingLeft) - (dev === "tv" ? 16 : 0), s = Math.min(1, room / w, Math.max(420, innerHeight * 0.78) / h);
    io.width = w; io.height = h; io.style.transform = `scale(${s})`; frame.style.width = w * s + "px"; frame.style.height = h * s + "px"; frame.classList.toggle("tv", dev === "tv");
    const u = `page.html?ad=${encodeURIComponent(e.creative)}&at=${dev === "tv" ? "tv" : at}`; if (u !== src) { src = u; io.contentWindow.location.replace(new URL(u, location.href)); }
    document.querySelectorAll("[data-d]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.d === dev)); document.querySelectorAll("[data-p]").forEach((b) => { b.setAttribute("aria-pressed", dev !== "tv" && b.dataset.p === at); b.disabled = dev === "tv"; });
    tell();
  };
  const tell = () => { const b = io.contentDocument?.querySelector(".adbox"); if (b?.offsetWidth) $(".size").textContent = `The ad is ${b.offsetWidth} by ${b.offsetHeight} here. It's the same file in every size.`; };
  io.addEventListener("load", tell); $(".stagebar").addEventListener("click", (v) => { const b = v.target.closest("button"); if (!b) return; if (b.dataset.d) dev = b.dataset.d; if (b.dataset.p) at = b.dataset.p; fit(); setTimeout(tell, 80); });
  onresize = fit; fit(); fillAds(main); scrollTo(0, 0); $("h1").focus({ preventScroll: true });
}
let back = 0;
function route() { const id = decodeURIComponent(location.hash.slice(1)), e = id && live().find((x) => x.id === id); onresize = null; if (e) { if (!$(".one")) back = scrollY; campaign(e); } else { gallery(); scrollTo(0, back); } }
addEventListener("hashchange", route); addEventListener("storage", (e) => { if (e.key === KEY) route(); }); route();
