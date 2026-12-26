const $ = (s) => document.querySelector(s), f = $("#f"); let data = load(), cur = data.entries[0]?.id;
const blank = () => ({ id: "c" + Date.now().toString(36), creative: "nordlys", title: "", text: "", tags: { industry: [], format: [], channel: [], goal: [] }, featured: false, published: false, rate: 0, bench: 0 });
const chk = (k, t, on) => `<label class="chk"><input type="checkbox" name="t-${k}" value="${esc(t)}" ${on ? "checked" : ""}><span>${esc(t)}</span></label>`;
function list() { $("#list").innerHTML = data.entries.map((e) => `<li><button type="button" data-id="${esc(e.id)}" aria-current="${e.id === cur}"><span>${esc(e.title || "Untitled")}</span><small>${e.published ? (e.featured ? "Featured" : "On the site") : "Draft"}</small></button></li>`).join(""); }
function form(said = "") {
  const e = data.entries.find((x) => x.id === cur); if (!e) { f.innerHTML = "<p>There are no campaigns yet. Start with New campaign.</p>"; return; }
  f.innerHTML = `<div><label for="title">Title</label><input id="title" maxlength="80" value="${esc(e.title)}"></div>
  <div><label for="text">Description</label><textarea id="text" rows="3" maxlength="240">${esc(e.text)}</textarea></div>
  <div><p class="lab" id="lad">Ad to show</p><div class="pickad" role="radiogroup" aria-labelledby="lad">${Object.entries(CREATIVES).map(([k, c]) => `<label><input type="radio" name="ad" value="${k}" ${k === e.creative ? "checked" : ""}><span class="adbox" style="display:block" data-ad="${k}" aria-hidden="true"></span>${esc(c.logo)}, ${c.template}</label>`).join("")}</div></div>
  <div class="tagset">${Object.entries(data.tags).map(([k, v]) => `<fieldset><legend>${TAG_NAMES[k]}</legend><div data-set="${k}">${v.map((t) => chk(k, t, e.tags[k].includes(t))).join("")}</div><div class="add"><input id="n-${k}" maxlength="30" aria-label="New tag for ${TAG_NAMES[k]}" placeholder="New tag"><button type="button" class="btn quiet" data-add="${k}">Add</button></div></fieldset>`).join("")}</div>
  <div class="two"><div><label class="lab" for="rate">People who touched it, %</label><input id="rate" type="number" min="0" max="100" step="0.1" value="${e.rate}"></div><div><label class="lab" for="bench">Template average, %</label><input id="bench" type="number" min="0" max="100" step="0.1" value="${e.bench}"></div></div>
  <div><label class="chk"><input type="checkbox" id="published" ${e.published ? "checked" : ""}><span>Show it on the site</span></label><label class="chk"><input type="checkbox" id="featured" ${e.featured ? "checked" : ""}><span>Feature it at the top</span></label></div>
  <div class="acts"><button class="btn">Save</button><button type="button" class="btn quiet" id="del">Delete campaign</button></div><p class="ok" role="status">${said}</p>`;
  f.querySelectorAll("[data-ad]").forEach((x) => mountAd(x, x.dataset.ad, false));
}
const say = (t) => { const p = f.querySelector(".ok"); if (p) p.textContent = t; };
f.addEventListener("submit", (ev) => {
  ev.preventDefault(); const e = data.entries.find((x) => x.id === cur), title = $("#title").value.trim(), r = $("#rate"), b = $("#bench");
  if (!title) { say("Give the campaign a title first."); return $("#title").focus(); }
  for (const i of [r, b]) if (i.value === "" || !i.checkValidity()) { say("Percentages go from 0 to 100."); return i.focus(); }
  Object.assign(e, { title, text: $("#text").value.trim(), creative: f.querySelector("[name=ad]:checked").value, rate: +r.value, bench: +b.value, published: $("#published").checked, featured: $("#featured").checked });
  for (const k in e.tags) e.tags[k] = [...f.querySelectorAll(`[name="t-${k}"]:checked`)].map((x) => x.value);
  const kept = store(data); list(); f.querySelector(".ok").innerHTML = !kept ? "This browser doesn't let the page save, so nothing changed." : e.published ? `Saved. <a href="index.html#${esc(e.id)}">See it on the site</a>` : "Saved as a draft. It isn't on the site.";
});
f.addEventListener("click", (ev) => {
  const k = ev.target.dataset.add;
  if (k) { const i = $("#n-" + k), t = i.value.trim(); if (!t) return i.focus(); if (data.tags[k].some((x) => x.toLowerCase() === t.toLowerCase())) return say(`${t} is already there.`); data.tags[k].push(t); f.querySelector(`[data-set="${k}"]`).insertAdjacentHTML("beforeend", chk(k, t, true)); i.value = ""; say(`${t} added. Save to keep it.`); }
  if (ev.target.id === "del") { if (ev.target.dataset.sure) { data.entries = data.entries.filter((x) => x.id !== cur); cur = data.entries[0]?.id; store(data); list(); form("Deleted."); } else { ev.target.dataset.sure = 1; ev.target.textContent = "Press again to delete"; } }
});
f.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.id?.startsWith("n-")) { ev.preventDefault(); f.querySelector(`[data-add="${ev.target.id.slice(2)}"]`).click(); } });
$("#list").addEventListener("click", (ev) => { const b = ev.target.closest("[data-id]"); if (!b) return; data = load(); cur = b.dataset.id; if (!data.entries.some((x) => x.id === cur)) cur = data.entries[0]?.id; list(); form(); if (innerWidth < 900) f.scrollIntoView(); });
$("#new").addEventListener("click", () => { data = load(); const e = blank(); data.entries.unshift(e); cur = e.id; list(); form(); $("#title").focus(); });
$("#reset").addEventListener("click", () => { store(null); data = load(); cur = data.entries[0].id; list(); form("Back to how it was."); });
list(); form();
