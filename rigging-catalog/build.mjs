// node build.mjs: reads products.json and writes every page, the sitemap and the locked files.
// The password comes from SHEETS_PASSWORD. This sample falls back to the one printed on the page.
import fs from "node:fs";
import { webcrypto as wc } from "node:crypto";
import { shackle, drawings } from "./draw.js";
import { shackleModel } from "./model.js";

const { groups, industries, products } = JSON.parse(fs.readFileSync("products.json", "utf8"));
const SITE = "https://jvictormaynard.github.io/demos/rigging-catalog/";
const MAKER = "https://example.com/"; // each product would carry its own link
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const dims = (r) => ({ D: r[2], P: r[3], W: r[4], B: r[5], L: r[6] });
const draw = (p) => p.drawing === "shackle" ? shackle(dims(p.rows[1])) : drawings[p.drawing]();
const urls = [];

function page(path, title, description, body, { up = "../", script = "", at = "" } = {}) {
  const nav = [["#products", "Products"], ["#shop", "Made in our shop"], ["#industries", "Industries"], ["spec-sheets/", "Spec sheets"]]
    .map(([h, t]) => `<a href="${up}${h}"${at === t ? ' aria-current="page"' : ""}>${t}</a>`).join("");
  fs.mkdirSync(path || ".", { recursive: true });
  fs.writeFileSync(`${path}index.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Semi+Condensed:wght@500;600&display=swap">
<link rel="stylesheet" href="${up}site.css">
</head>
<body>
<div class="sample"><p class="w">Sample site. The company is invented and the numbers are examples, so don't lift anything with them.</p></div>
<header class="w"><a class="brand" href="${up}">Tern Point Rigging</a><nav aria-label="Main">${nav}</nav></header>
<main>
${body}
</main>
<footer class="w"><p>Every page here is written from one product file. The shackle's drawing and 3D model use the same numbers as its table.</p><p>Built by João Victor Maynard with AI tools. <a href="https://github.com/jvictormaynard/demos/tree/main/rigging-catalog">Code</a>, <a href="${up}../">more demos</a></p></footer>
${script}
</body>
</html>
`);
  urls.push(SITE + path);
}
const card = (p, up) => `<li><a href="${up}${p.group}/${p.slug}/">${draw(p)}<h3>${esc(p.name)}</h3><span>${p.source === "shop" ? "Made in our shop" : `${p.rows[0][0]} to ${p.rows.at(-1)[0]} ${/mm/.test(p.columns[0]) ? "mm" : "in"}`}</span></a></li>`;
const list = (ps, up) => `<ul class="items">${ps.map((p) => card(p, up)).join("")}</ul>`;
const of = (g) => products.filter((p) => p.group === g);
const steps = [["Cut", "Rope and chain are cut to the length on your order."], ["Splice", "Eyes, sleeves and sockets go on by hand or in the press."], ["Pull", "We pull the piece on the test bed and write down the load."], ["Tag", "It leaves with its load limit, date and a certificate."]];

page("", "Tern Point Rigging: mooring, towing and lifting gear", "Mooring, towing and lifting gear, and rope slings made in our own shop.", `
<div class="w top"><h1>Mooring, towing and lifting gear</h1><p class="lead">We stock the hardware, and we make the slings, bridles and hawsers ourselves. Pick a product to see its drawing and sizes.</p></div>
<div class="w" id="products">${Object.entries(groups).map(([k, g]) => `<section class="group"><div><h2><a href="${k}/">${g.name}</a></h2><p>${g.line}</p></div>${list(of(k), "")}</section>`).join("")}</div>
<section class="shop" id="shop"><div class="w"><h2>Made in our shop</h2><ol>${steps.map(([a, b]) => `<li><h3>${a}</h3><p>${b}</p></li>`).join("")}</ol><p class="made">Made here: ${products.filter((p) => p.source === "shop").map((p) => `<a href="${p.group}/${p.slug}/">${p.name.toLowerCase()}</a>`).join(", ")}.</p></div></section>
<section class="w fields" id="industries">${Object.entries(industries).map(([k, i]) => `<div><h2><a href="for-${k}/">${i.name}</a></h2><p>${i.line}</p></div>`).join("")}</section>`, { up: "" });

for (const [k, g] of Object.entries(groups)) page(`${k}/`, `${g.name} | Tern Point Rigging`, g.line, `
<div class="w top"><h1>${g.name}</h1><p class="lead">${g.line}</p></div><div class="w" style="padding-bottom:56px">${list(of(k), "../")}</div>`, { at: "Products" });
for (const [k, i] of Object.entries(industries)) page(`for-${k}/`, `${i.name} | Tern Point Rigging`, i.line, `
<div class="w top"><h1>${i.name}</h1><p class="lead">${i.line}</p></div><div class="w" style="padding-bottom:56px">${list(products.filter((p) => p.industries.includes(k)), "../")}</div>`, { at: "Industries" });

for (const p of products) {
  const turn = p.drawing === "shackle", up = "../../";
  const cell = (r, c, i) => c ? `<td>${esc(r[c])}</td>` : `<th scope="row">${turn ? `<label><input type="radio" name="size" value="${i}"${i === 1 ? " checked" : ""}>${esc(r[0])}</label>` : esc(r[0])}</th>`;
  const get = {
    maker: `<a class="btn" href="${MAKER}" rel="nofollow">Full specs at the manufacturer</a><p>One maker supplies this, so the page sends you to their data.</p>`,
    vendors: `<a class="btn" href="${up}spec-sheets/">Our spec sheet</a><p>We buy this from more than one maker, so we keep our own sheet.</p>`,
    shop: `<a class="btn" href="${up}spec-sheets/">Our spec sheet</a><p>We make this ourselves, to your sizes.</p>` }[p.source];
  page(`${p.group}/${p.slug}/`, `${p.name} | Tern Point Rigging`, p.text, `
<div class="w"><p class="crumb"><a href="${up}">Products</a> / <a href="../">${groups[p.group].name}</a></p>
<div class="product"><div class="sheet"><div id="drawing">${draw(p)}</div>${turn ? `<div id="stage" hidden></div><div class="tools"><button class="btn" id="turn" type="button">See it in 3D</button><span id="hint">Pick a size in the table and the drawing changes.</span></div>` : ""}</div>
<div><h1>${esc(p.name)}</h1><p class="lead">${esc(p.text)}</p>
<div class="scroll"><table${turn ? ' class="pick"' : ""}><caption>Sizes</caption><thead><tr>${p.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${p.rows.map((r, i) => `<tr>${r.map((_, c) => cell(r, c, i)).join("")}</tr>`).join("")}</tbody></table></div>
<dl>${p.facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>
<p class="check"><strong>Check the red part.</strong> ${esc(p.check)}</p>
<div class="get">${get}</div></div></div></div>`, { up, at: "Products", script: turn ? `<script type="application/json" id="rows">${JSON.stringify(p.rows.map(dims))}</script><script type="module" src="${up}shackle.js"></script>` : "" });
}

// Locked files: AES-256-GCM, key from the password. The page can only open them with the right one.
function stl(model) {
  const tris = [];
  model.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.toNonIndexed().attributes.position, v = m.position.clone();
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); tris.push(v.x, v.y, v.z); } });
  const n = tris.length / 9, b = Buffer.alloc(84 + n * 50); b.write("Bow shackle 1 in, sample, millimeters"); b.writeUInt32LE(n, 80);
  for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) b.writeFloatLE(tris[t * 9 + k], 84 + t * 50 + 12 + k * 4);
  return b;
}
const files = [];
async function lock(name, label, data) {
  const salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12));
  const base = await wc.subtle.importKey("raw", new TextEncoder().encode(process.env.SHEETS_PASSWORD || "slack tide"), "PBKDF2", false, ["deriveKey"]);
  const key = await wc.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  fs.writeFileSync(`files/${name}.locked`, Buffer.concat([salt, iv, Buffer.from(await wc.subtle.encrypt({ name: "AES-GCM", iv }, key, data))]));
  files.push([name, label, Math.max(1, Math.round(data.length / 1024))]);
}
for (const p of products.filter((p) => p.sheet)) { const pdf = `${process.env.PDFS || "/tmp/rigging-pdfs"}/${p.slug}.pdf`; if (fs.existsSync(pdf)) await lock(`${p.slug}.pdf`, `${p.name}, spec sheet`, fs.readFileSync(pdf)); }
await lock("bow-shackle-1in.stl", "Bow shackle 1 in, 3D model", stl(shackleModel(dims(products[0].rows[1]))));
page("spec-sheets/", "Spec sheets | Tern Point Rigging", "Spec sheets and 3D files for customers.", `
<div class="w top"><h1>Spec sheets</h1><p class="lead">These files are for customers with a password. In this sample the password is <strong>slack tide</strong>.</p>
<form class="unlock" id="unlock"><label>Password<input id="pass" autocomplete="off" required></label><button class="btn">Open the files</button><p id="msg" role="status"></p></form>
<ul class="files">${files.map(([n, l, k]) => `<li><span>${l}<small>${n.split(".").pop().toUpperCase()}, ${k} KB</small></span><button class="btn" type="button" data-file="${n}" disabled>Download</button></li>`).join("")}</ul></div>`, { at: "Spec sheets", script: '<script src="../sheets.js"></script>' });
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log(urls.length, "pages,", files.length, "locked files");
