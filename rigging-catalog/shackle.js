import { shackle } from "./draw.js";
const $ = (id) => document.getElementById(id), rows = JSON.parse($("rows").textContent);
const now = () => rows[+document.querySelector("[name=size]:checked").value];
let view = null, on = false;
document.querySelectorAll("[name=size]").forEach((r) => r.addEventListener("change", () => { $("drawing").innerHTML = shackle(now()); view?.show(now()); }));

// three.js is only fetched when someone asks for the 3D view.
async function start() {
  const T = await import("./three.module.min.js"), { shackleModel } = await import("./model.js");
  const el = $("stage"), r = new T.WebGLRenderer({ antialias: true, alpha: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 520 / 470, 1, 5000), hold = new T.Group();
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); el.append(r.domElement); el.tabIndex = 0; el.setAttribute("role", "img"); el.setAttribute("aria-label", "3D shackle. Drag it or use the arrow keys to turn it.");
  scene.add(hold, new T.HemisphereLight(0xffffff, 0x7d9096, 2.4)); const sun = new T.DirectionalLight(0xffffff, 3); sun.position.set(3, 5, 6); scene.add(sun);
  hold.rotation.set(.25, -.6, 0);
  const paint = () => { r.setSize(el.clientWidth, el.clientHeight, false); r.render(scene, cam); };
  const show = (d) => {
    hold.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); hold.clear();
    const m = shackleModel(d), h = d.L + d.D * 2 + d.P; m.position.y = -(d.L + d.D) / 2 + d.P * .3; hold.add(m); cam.position.z = h * 2.35; cam.updateProjectionMatrix(); paint();
  };
  const turn = (x, y) => { hold.rotation.y += x; hold.rotation.x = Math.max(-1.2, Math.min(1.2, hold.rotation.x + y)); paint(); };
  let last = null;
  el.addEventListener("pointerdown", (e) => { last = e; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => { if (last) { turn((e.clientX - last.clientX) * .01, (e.clientY - last.clientY) * .01); last = e; } });
  for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => { last = null; });
  el.addEventListener("keydown", (e) => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] }[e.key]; if (k) { e.preventDefault(); turn(...k); } });
  addEventListener("resize", () => { if (on) paint(); });
  return { show };
}
$("turn").addEventListener("click", async () => {
  $("turn").disabled = true;
  try {
    on = !on; $("stage").hidden = !on; $("drawing").hidden = on;
    view ??= await start(); if (on) view.show(now());
    $("turn").textContent = on ? "Back to the drawing" : "See it in 3D"; $("hint").textContent = on ? "Drag it to turn it." : "Pick a size in the table and the drawing changes.";
  } catch { on = false; $("stage").hidden = true; $("drawing").hidden = false; $("hint").textContent = "This browser can't show the 3D view."; }
  $("turn").disabled = false;
});
