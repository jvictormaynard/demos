import * as T from './three.module.min.js';

const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TOUCH = matchMedia('(pointer:coarse)').matches;

// ---------- renderer ----------
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('play').hidden = true; $('how').textContent = 'This browser has 3D graphics turned off. Try it on your phone.'; throw e; }
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const scene = new T.Scene();
scene.background = new T.Color(0xd9c6ad);
scene.fog = new T.Fog(0xd9c6ad, 16, 46);
const camera = new T.PerspectiveCamera(70, 1, 0.05, 80);
camera.rotation.order = 'YXZ';
scene.add(camera);
scene.add(new T.HemisphereLight(0xfff3e0, 0x8a6f5a, 2.1));
const sun = new T.DirectionalLight(0xfff0d8, 1.5);
sun.position.set(4, 9, 6);
scene.add(sun);
let quality = Math.min(devicePixelRatio || 1, 2);
function resize() {
  renderer.setPixelRatio(quality);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < innerHeight ? 74 : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- one mesh out of many shapes ----------
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, m) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    if (m) g.applyMatrix4(m);
    const c = new T.Color(color), a = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      this.p.push(a.getX(i), a.getY(i), a.getZ(i));
      this.n.push(n.getX(i), n.getY(i), n.getZ(i));
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const at = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const BOX = new T.BoxGeometry(1, 1, 1), CYL = new T.CylinderGeometry(1, 1, 1, 18), BALL = new T.SphereGeometry(1, 18, 14);

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  return t;
}

// ---------- the building ----------
const solids = [];   // boxes to bump into: x0 x1 z0 z1 h
const shade = [];    // soft shadows on the floor
const level = new Batch(), glow = new Batch();
const H = 3.3;
function solid(x, z, w, d, h) { solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h }); }
function box(x, y, z, w, h, d, color, hit) { level.add(BOX, color, at(x, y, z, w, h, d)); if (hit) solid(x, z, w, d, y + h / 2); }
function shadow(x, z, w, d) { shade.push([x, z, w * 1.35 + .25, d * 1.35 + .25]); }
function wall(x, z, w, d, color = 0xd8c3a5) {
  box(x, H / 2, z, w, H, d, color, true);
  box(x, .08, z, w + .04, .16, d + .04, 0x5a4334);
}
function plant(x, z, s = 1) {
  level.add(CYL, 0xf1ece4, at(x, .3 * s, z, .26 * s, .6 * s, .26 * s));
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, t = .35 + (i % 4) * .17;
    level.add(BALL, i % 2 ? 0x3f7d43 : 0x2f6438, at(x + Math.sin(a) * .26 * s, (.85 + t * .7) * s, z + Math.cos(a) * .26 * s, .07 * s, .38 * s, .17 * s, Math.cos(a) * .6, a, -Math.sin(a) * .6));
  }
  solid(x, z, .5 * s, .5 * s, .9); shadow(x, z, .7, .7);
}
function sofa(x, z, w, d, back) {
  const c = 0x6e7a82, c2 = 0x84919a;
  box(x, .27, z, w, .34, d, c, true);
  box(x, .5, z, w * .94, .16, d * .86, c2);
  if (back[0]) box(x + back[0] * (w / 2 - .1), .62, z, .22, .7, d, c); else box(x, .62, z + back[1] * (d / 2 - .1), w, .7, .22, c);
  solids[solids.length - 1].h = .95; shadow(x, z, w, d);
}
function table(x, z, w, d, h = .42) {
  box(x, h, z, w, .07, d, 0x7b4f30); solid(x, z, w, d, h);
  for (const i of [-1, 1]) for (const j of [-1, 1]) box(x + i * (w / 2 - .06), h / 2, z + j * (d / 2 - .06), .06, h, .06, 0x4c3222);
  shadow(x, z, w, d);
}
function lamp(x, y, z) {
  level.add(CYL, 0x8d6a45, at(x, y + .14, z, .05, .28, .05));
  glow.add(new T.CylinderGeometry(.11, .19, .24, 18), 0xffdf9e, at(x, y + .38, z));
}
function desk(x, z, face) {
  box(x, .74, z, 1.7, .06, .8, 0x9a6a42); solid(x, z, 1.7, .8, .78);
  box(x - .78, .37, z, .08, .74, .74, 0x4a3a30); box(x + .62, .37, z, .4, .74, .7, 0x4a3a30);
  box(x, 1.13, z - face * .12, .8, .46, .04, 0x20242a); box(x, .85, z - face * .12, .07, .2, .07, 0x20242a);
  glow.add(BOX, 0x9fd4ff, at(x, 1.13, z - face * .12 + face * .025, .74, .4, .01));
  box(x, .79, z + face * .16, .5, .03, .16, 0xe8e4dc);
  shadow(x, z, 1.7, .8);
  const cz = z + face * .95;
  box(x, .47, cz, .52, .1, .5, 0x2b2e34); box(x, .85, cz + face * .24, .5, .62, .08, 0x2b2e34);
  level.add(CYL, 0x777777, at(x, .25, cz, .04, .4, .04)); level.add(CYL, 0x2b2e34, at(x, .06, cz, .28, .05, .28));
  solid(x, cz, .5, .5, .9); shadow(x, cz, .5, .5);
}
function partition(x, z, w, d) { box(x, .65, z, w, 1.3, d, 0xb9a88f, true); box(x, 1.32, z, w + .03, .05, d + .03, 0x6b5140); }
function picture(x, y, z, side, c) { box(x, y, z, .05, .9, .66, 0x3b2a20); box(x + side * .02, y, z, .05, .76, .52, c); }

// lobby: z 0 to -14, hallway: -14 to -22, office: -22 to -40
wall(-7.1, -7, .2, 14.4); wall(7.1, -7, .2, 14.4);
wall(0, .1, 14.4, .2, 0xc9b190);
wall(-4.6, -14, 5.2, .25); wall(4.6, -14, 5.2, .25);
wall(-2.1, -18, .2, 8); wall(2.1, -18, .2, 8);
wall(-5.6, -22, 7, .25); wall(5.6, -22, 7, .25);
wall(-9.1, -31, .2, 18.4); wall(9.1, -31, .2, 18.4);
wall(0, -40.1, 18.4, .2);
box(0, 2.95, -14, 4, .7, .25, 0xd8c3a5); box(0, 2.95, -22, 4.2, .7, .25, 0xd8c3a5);
for (const z of [-4.2, -9.8]) for (const x of [-4.1, 4.1]) { box(x, H / 2, z, .7, H, .7, 0xcdb596, true); box(x, .1, z, .78, .2, .78, 0x5a4334); shadow(x, z, .8, .8); }
sofa(-6.2, -7, .95, 2.5, [-1, 0]); sofa(6.2, -7, .95, 2.5, [1, 0]);
table(-4.9, -7, .7, 1.3); table(4.9, -7, .7, 1.3); lamp(-4.9, .45, -7.3); lamp(4.9, .45, -6.7);
box(0, .55, -2.1, 0.01, .01, .01, 0x000000);
box(-4.6, .55, -1.6, 2.6, 1.1, .7, 0x7b4f30, true); box(-4.6, 1.13, -1.6, 2.8, .07, .9, 0xefe6d8); shadow(-4.6, -1.6, 2.8, .9);
plant(-6.4, -3.4, 1.15); plant(6.4, -3.4, 1.15); plant(-6.4, -12.8, 1.2); plant(6.4, -12.8, 1.2); plant(2.9, -13.2); plant(-2.9, -13.2);
picture(-6.98, 1.7, -10.6, 1, 0xc56b3e); picture(6.98, 1.7, -10.6, -1, 0x3e7c8c); picture(-1.98, 1.7, -17, 1, 0xd2a03a); picture(1.98, 1.7, -19, -1, 0x7d5a8c);
box(1.65, .5, -16, .5, 1, 1.1, 0x6b4a34, true); lamp(1.65, 1.02, -16); shadow(1.65, -16, .6, 1.1);
for (const s of [-1, 1]) for (const z of [-26, -30.5, -35]) { desk(s * 5.9, z, 1); partition(s * 5.9, z - 1.15, 3.6, .1); partition(s * 4.1, z, .1, 2.2); }
table(0, -36.6, 2.6, 1.2, .74); plant(-8.4, -39.2, 1.2); plant(8.4, -39.2, 1.2); plant(-3.2, -23, 1); plant(3.2, -23, 1);
for (const s of [-1, 1]) { box(s * 1, .47, -35.6, .5, .1, .5, 0x2b2e34); box(s * 1, .8, -35.36, .5, .6, .08, 0x2b2e34); solid(s * 1, -35.5, .5, .5, .9); }
// shelves with binders
for (const s of [-1, 1]) { box(s * 8.75, 1, -28.2, .4, 2, 1.8, 0x6b4a34, true); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) box(s * 8.53, .32 + r * .48, -28.95 + i * .19, .1, .34, .14, [0xb3322e, 0x2f5d7c, 0xe2d8c6, 0x3e6b4a][(i * 3 + r) % 4]); }
// ceiling lights
for (let z = -2.5; z > -40; z -= 3.4) for (const x of (z > -14 ? [-3.4, 0, 3.4] : z > -22 ? [0] : [-5.9, 0, 5.9])) glow.add(BOX, 0xfffaf0, at(x, H - .01, z, z > -14 ? .28 : 1.1, .04, z > -14 ? 2.1 : .6));

const paint = new T.MeshLambertMaterial({ vertexColors: true });
scene.add(new T.Mesh(level.geo(), paint));
scene.add(new T.Mesh(glow.geo(), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));

function floor(x, z, w, d, tex) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: tex })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); scene.add(m); }
floor(0, -7, 14.2, 14, canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#dccdb8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${i % 2 ? '255,250,240' : '150,125,100'},.13)`; g.lineWidth = rnd(1, 5); g.beginPath(); let x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rnd(-70, 70), y += rnd(-70, 70)); g.stroke(); }
  const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(.35, 'rgba(255,255,255,0)'); s.addColorStop(.5, 'rgba(255,255,255,.34)'); s.addColorStop(.65, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#a8957c'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
}, 6, 6));
const carpet = (a, b, rx, ry) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? b : 'rgba(255,240,220,.09)'; g.fillRect(rnd(0, w), rnd(0, h), 1.4, rnd(3, 9)); } }, rx, ry);
floor(0, -18, 4.2, 8.2, carpet('#8a7566', 'rgba(50,34,26,.2)', 2, 4));
floor(0, -31, 18.2, 18, carpet('#75706c', 'rgba(35,28,26,.22)', 8, 8));
const ceil = new T.Mesh(new T.PlaneGeometry(18.4, 40.2), new T.MeshBasicMaterial({ color: 0xd9c8b0, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8d0c4'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, 15, 33) }));
ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -20); scene.add(ceil);
// windows with a city outside
const city = canvasTex(1024, 256, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#8cc8f2'); s.addColorStop(1, '#fbe6c6'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 2; r++) for (let x = 0; x < w;) { const bw = rnd(36, 86), bh = rnd(50, 170 - r * 40); g.fillStyle = r ? '#8f8a94' : '#b9bcc9'; g.fillRect(x, h - bh, bw, bh); g.fillStyle = 'rgba(255,240,200,.5)'; for (let i = 6; i < bw - 8; i += 12) for (let j = 10; j < bh - 8; j += 15) if (Math.random() > .4) g.fillRect(x + i, h - bh + j, 6, 8); x += bw + rnd(-6, 14); }
  g.fillStyle = '#3b2f29'; for (let x = 0; x <= w; x += w / 6) g.fillRect(x - 6, 0, 12, h); g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
});
function windows(x, z, w, ry) { const m = new T.Mesh(new T.PlaneGeometry(w, 2), new T.MeshBasicMaterial({ map: city, toneMapped: false })); m.position.set(x, 1.75, z); m.rotation.y = ry; scene.add(m); }
windows(0, -39.98, 13, 0); windows(-8.98, -34.5, 8, Math.PI / 2); windows(8.98, -34.5, 8, -Math.PI / 2); windows(6.98, -7, 5.5, -Math.PI / 2); windows(-6.98, -7, 5.5, Math.PI / 2);

const blobTex = canvasTex(64, 64, (g, w) => { const s = g.createRadialGradient(32, 32, 4, 32, 32, 32); s.addColorStop(0, 'rgba(25,14,8,.62)'); s.addColorStop(.6, 'rgba(25,14,8,.28)'); s.addColorStop(1, 'rgba(25,14,8,0)'); g.fillStyle = s; g.fillRect(0, 0, w, w); });
const blobMat = new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false });
const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const N = 24;
const blobs = new T.InstancedMesh(flat, blobMat, shade.length + N);
blobs.frustumCulled = false; scene.add(blobs);
shade.forEach((s, i) => blobs.setMatrixAt(i, at(s[0], .012, s[1], s[2], 1, s[3])));

// ---------- dust bunnies, drawn in code ----------
function bunnyGeo(fur, tip, hair) {
  const b = new Batch(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), q = new T.Quaternion();
  b.add(BALL, fur, at(0, .25, 0, .2, .19, .19));
  // soft fur: thin strands, lighter at the tip, shaded as if they were part of a round body
  const strand = new T.ConeGeometry(1, 1, 3, 1, true).toNonIndexed(), sp = strand.attributes.position, root = new T.Color(), end = new T.Color(), n = 520;
  const grow = (dir, from, len, wide, c0, c1) => {
    q.setFromUnitVectors(up, dir); root.set(c0); end.set(c1); const mid = from.clone().sub(new T.Vector3(0, .25, 0)).normalize();
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i) + .5; v.set(sp.getX(i) * wide, y * len, sp.getZ(i) * wide).applyQuaternion(q).add(from); v.y -= y * y * len * .12;
      b.p.push(v.x, v.y, v.z); b.n.push(mid.x, mid.y, mid.z); b.c.push(root.r + (end.r - root.r) * y, root.g + (end.g - root.g) * y, root.b + (end.b - root.b) * y);
    }
  };
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, o = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (o.z > .6 && Math.abs(o.x) < .6 && y > -.3 && y < .55) continue;                 // leave the face clear
    const d = o.clone().add(new T.Vector3(rnd(-.45, .45), rnd(-.5, .15), rnd(-.45, .45))).normalize();
    grow(d, new T.Vector3(o.x * .185, .25 + o.y * .175, o.z * .175), rnd(.06, .1), .03, fur, tip);
  }
  for (let i = 0; i < 64; i++) {                                                        // the hair on top
    const a = i * 2.4, k = Math.sqrt(i / 64) * .13, o = new T.Vector3(Math.cos(a) * k, .4, Math.sin(a) * k - .02), d = new T.Vector3(Math.cos(a) * k * 6 + rnd(-.2, .2), 1, Math.sin(a) * k * 6 + rnd(-.1, .5)).normalize();
    grow(d, o, rnd(.11, .19), .026, hair, new T.Color(hair).lerp(new T.Color(0xffffff), .28));
  }
  for (const s of [-1, 1]) {
    b.add(BALL, 0xfffdf2, at(s * .078, .3, .165, .068, .078, .05));
    b.add(BALL, 0x15100e, at(s * .07, .295, .208, .03, .038, .02));
    b.add(BALL, 0xffffff, at(s * .07 + .012, .312, .226, .01, .012, .006));
    b.add(BOX, hair, at(s * .08, .395, .185, .085, .02, .03, 0, 0, s * -.38));
    b.add(BALL, tip, at(s * .09, .045, .06, .062, .042, .088));
  }
  b.add(BALL, 0x5b1a17, at(0, .19, .185, .045, .022, .02)); b.add(BOX, 0xffffff, at(0, .2, .2, .03, .012, .012));
  return b.geo();
}
const kinds = [
  { geo: bunnyGeo(0x4a413f, 0x8a7d78, 0xe8661f), pts: 100, speed: 1 },
  { geo: bunnyGeo(0xd9cfc2, 0xfffcf5, 0xf3e9da), pts: 150, speed: 1.15 },
  { geo: bunnyGeo(0x927a64, 0xd6bfa4, 0x6e4c33), pts: 100, speed: .95 },
  { geo: bunnyGeo(0xe09a12, 0xffe08a, 0xffd34d), pts: 500, speed: 1.5 },
];
const bunnies = [];
for (let i = 0; i < N; i++) {
  const m = new T.Mesh(kinds[0].geo, paint); scene.add(m);
  bunnies.push({ m, x: 0, z: 0, dir: 0, t: 0, st: 'wander', tx: 0, tz: 0, pull: 0, hop: rnd(0, 6), k: kinds[0], gone: 0 });
}
const freeAt = (x, z, r) => !solids.some(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r);
function spot(z0, z1) {
  for (let i = 0; i < 60; i++) { const z = rnd(z0, z1), w = z > -14 ? 6.4 : z > -22 ? 1.5 : 8.4, x = rnd(-w, w); if (freeAt(x, z, .3)) return [x, z]; }
  return [0, -18];
}
function place(b, first) {
  let p;
  for (let i = 0; i < 20; i++) { p = first ? spot(-39, -3.6) : spot(-39, -1); if (Math.hypot(p[0] - me.x, p[1] - me.z) > (first ? 2.5 : 8)) break; }
  const r = Math.random();
  b.k = r < .05 ? kinds[3] : r < .3 ? kinds[1] : r < .6 ? kinds[2] : kinds[0];
  b.m.geometry = b.k.geo; [b.x, b.z] = p; b.st = 'wander'; b.t = 0; b.pull = 0; b.gone = 0; b.s = rnd(.92, 1.25);
}
function bump(o, r) {
  for (const s of solids) {
    const cx = clamp(o.x, s.x0, s.x1), cz = clamp(o.z, s.z0, s.z1), dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); o.x = cx + dx / d * r; o.z = cz + dz / d * r; }
    else { const e = [o.x - s.x0, s.x1 - o.x, o.z - s.z0, s.z1 - o.z], i = e.indexOf(Math.min(...e)); if (i === 0) o.x = s.x0 - r; else if (i === 1) o.x = s.x1 + r; else if (i === 2) o.z = s.z0 - r; else o.z = s.z1 + r; }
    o.hit = true;
  }
}
function blocked(x0, z0, x1, z1) {          // is there something tall between two points?
  const dx = x1 - x0, dz = z1 - z0;
  for (const s of solids) {
    if (s.h < 1.2) continue;
    let a = 0, b = 1;
    for (const [o, d, lo, hi] of [[x0, dx, s.x0, s.x1], [z0, dz, s.z0, s.z1]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { a = 2; break; } continue; }
      let t0 = (lo - o) / d, t1 = (hi - o) / d; if (t0 > t1) [t0, t1] = [t1, t0];
      a = Math.max(a, t0); b = Math.min(b, t1);
    }
    if (a <= b) return true;
  }
  return false;
}
function hidingPlace(b) {
  let best = null, bd = 7;
  for (const s of solids) {
    if (s.h < .4 || s.x1 - s.x0 > 5 || s.z1 - s.z0 > 5) continue;
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, dx = cx - me.x, dz = cz - me.z, l = Math.hypot(dx, dz) || 1;
    const r = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / 2 + .32, x = cx + dx / l * r, z = cz + dz / l * r, d = Math.hypot(x - b.x, z - b.z);
    if (d < bd && freeAt(x, z, .2) && Math.hypot(x - me.x, z - me.z) > 2.2) { bd = d; best = [x, z]; }
  }
  return best;
}

// ---------- vacuum ----------
const RED = 0xd8232a, BLK = 0x1d1c1f;
const vac = new T.Group(); camera.add(vac);
const shiny = new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .1 });
function handVac() {
  const b = new Batch(), z = Math.PI / 2;
  b.add(CYL, BLK, at(0, 0, .13, .06, .1, .06, z)); b.add(CYL, RED, at(0, 0, .05, .066, .1, .066, z)); b.add(BALL, BLK, at(0, 0, .18, .058, .058, .04));
  b.add(CYL, RED, at(0, 0, -.18, .067, .035, .067, z)); b.add(CYL, 0x55525a, at(0, 0, -.08, .022, .17, .022, z));
  b.add(new T.CylinderGeometry(.03, .062, .11, 20), BLK, at(0, -.004, -.25, 1, 1, 1, -z)); b.add(BOX, BLK, at(0, -.012, -.33, .115, .036, .09)); b.add(BOX, RED, at(0, .008, -.325, .085, .012, .06));
  b.add(BOX, BLK, at(0, .098, .06, .03, .026, .17)); b.add(BOX, BLK, at(0, .08, -.02, .028, .05, .03)); b.add(BOX, BLK, at(0, .08, .15, .028, .05, .03)); b.add(BOX, 0xff6a5e, at(0, .116, .01, .02, .01, .035));
  hand(b, 0, .1, .075);
  return b.geo();
}
function bigVac() {
  const b = new Batch(), z = Math.PI / 2;
  b.add(CYL, BLK, at(0, .01, .06, .07, .26, .07, z)); b.add(CYL, RED, at(0, .02, .08, .08, .15, .08, z)); b.add(BOX, RED, at(0, .105, .04, .06, .04, .2));
  b.add(CYL, 0xb8bcc4, at(0, -.02, -.4, .026, .62, .026, z)); b.add(CYL, BLK, at(0, 0, -.1, .045, .12, .045, z));
  b.add(BOX, BLK, at(0, -.04, -.76, .4, .075, .15)); b.add(BOX, RED, at(0, .003, -.755, .34, .025, .1)); b.add(BOX, 0x7fd0ff, at(0, -.04, -.838, .34, .02, .008));
  b.add(BOX, BLK, at(0, -.1, .15, .045, .19, .06, -.32)); hand(b, 0, -.115, .155);
  return b.geo();
}
function hand(b, x, y, z) {
  b.add(BALL, 0xc98f6b, at(x + .008, y, z + .012, .052, .05, .058));
  for (let i = 0; i < 4; i++) b.add(BALL, 0xd59b77, at(x - .03, y + .04 - i * .026, z - .035, .03, .015, .026));
  b.add(BALL, 0xd59b77, at(x + .02, y + .058, z - .012, .018, .018, .042, .3));
  b.add(CYL, 0xc98f6b, at(x + .03, y - .13, z + .16, .042, .3, .042, -.85, 0, .12)); b.add(CYL, 0x2f3f58, at(x + .05, y - .25, z + .29, .062, .22, .062, -.85, 0, .12));
}
const G1 = handVac(), G2 = bigVac(), vacMesh = new T.Mesh(G1, shiny); vac.add(vacMesh);
const tank = new T.Mesh(new T.CylinderGeometry(.075, .075, .2, 20), new T.MeshStandardMaterial({ color: 0xcfe9ff, transparent: true, opacity: .32, roughness: .08 }));
tank.rotation.x = Math.PI / 2; tank.position.set(0, -.07, -.03); vac.add(tank);
const beamGeo = new T.CylinderGeometry(1, .06, 1, 24, 1, true).translate(0, .5, 0).rotateX(-Math.PI / 2);
const beam = new T.Mesh(beamGeo, new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, p: { value: 0 } },
  vertexShader: 'varying float d;varying float a;void main(){d=-position.z;a=atan(position.y,position.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform float t,p;varying float d,a;void main(){float s=.55+.45*sin(a*5.+d*13.+t*17.);gl_FragColor=vec4(vec3(.45,.78,1.)*s,(1.-d)*(1.-d)*.42*p);}',
}));
camera.add(beam);

// ---------- particles ----------
const PN = 170, pGeo = new T.BufferGeometry(), pp = new Float32Array(PN * 3).fill(-99), pc = new Float32Array(PN * 3), parts = [];
for (let i = 0; i < PN; i++) parts.push({ l: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, g: 0 });
pGeo.setAttribute('position', new T.BufferAttribute(pp, 3)); pGeo.setAttribute('color', new T.BufferAttribute(pc, 3));
const points = new T.Points(pGeo, new T.PointsMaterial({ size: .045, vertexColors: true, transparent: true, map: canvasTex(32, 32, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); }), alphaTest: .4, toneMapped: false }));
points.frustumCulled = false; scene.add(points);
let pi = 0; const col = new T.Color();
function spark(x, y, z, vx, vy, vz, l, g, c) { const p = parts[pi], i = pi * 3; Object.assign(p, { x, y, z, vx, vy, vz, l, g }); col.set(c); pc[i] = col.r; pc[i + 1] = col.g; pc[i + 2] = col.b; pi = (pi + 1) % PN; pGeo.attributes.color.needsUpdate = true; }

// ---------- the badge that upgrades the vacuum ----------
const badge = new T.Group(); scene.add(badge);
badge.add(new T.Mesh(new T.TorusGeometry(.4, .045, 12, 40), new T.MeshBasicMaterial({ color: 0xffcf4a, toneMapped: false })));
const face = new T.MeshBasicMaterial({ transparent: true, toneMapped: false, side: T.DoubleSide, map: canvasTex(256, 256, g => { g.fillStyle = '#1d1c1f'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 52px Nunito,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('YOUR', 128, 118); g.fillStyle = '#ff5a52'; g.fillText('LOGO', 128, 174); }) });
badge.add(new T.Mesh(new T.CircleGeometry(.38, 40), face));
const halo = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, map: canvasTex(128, 128, g => { const s = g.createRadialGradient(64, 64, 18, 64, 64, 64); s.addColorStop(0, 'rgba(255,200,80,.75)'); s.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }) }));
scene.add(halo);

// ---------- sound, made in the browser ----------
let ac, hum, humF, sound = true;
function audioOn() {
  if (ac) { ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A();
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
  humF = ac.createBiquadFilter(); humF.type = 'bandpass'; humF.frequency.value = 500; humF.Q.value = .8;
  hum = ac.createGain(); hum.gain.value = 0; s.connect(humF).connect(hum).connect(ac.destination); s.start();
  const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 112; og.gain.value = .16; o.connect(og).connect(hum); o.start();
}
function tone(f0, f1, dur, vol = .16, type = 'sine', wait = 0) {
  if (!ac || !sound) return; const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}

// ---------- state and input ----------
const me = { x: 0, z: -1.6, yaw: 0, pitch: -.12, vx: 0, vz: 0, bob: 0 };
let run = false, time = 90, score = 0, caught = 0, chain = 0, chainT = 0, big = false, power = 0, kick = 0, clock = 0;
const key = {}, stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, look = { id: null, x: 0, y: 0 };
addEventListener('keydown', e => { key[e.code] = 1; if (run && /Arrow|Space/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { key[e.code] = 0; });
addEventListener('blur', () => { for (const k in key) key[k] = 0; stick.id = look.id = null; stick.x = stick.y = 0; $('stick').style.display = 'none'; });
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  if (!run) return; cv.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && stick.id === null) { stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; const s = $('stick').style; s.display = 'block'; s.left = e.clientX + 'px'; s.top = e.clientY + 'px'; }
  else if (look.id === null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; }
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    let x = (e.clientX - stick.x0) / 50, y = (e.clientY - stick.y0) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y; $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`;
  } else if (e.pointerId === look.id) {
    const k = 3.6 / Math.min(innerWidth, 900) * (e.pointerType === 'mouse' ? .9 : 1);
    me.yaw -= (e.clientX - look.x) * k; me.pitch = clamp(me.pitch - (e.clientY - look.y) * k * .7, -.75, .4); look.x = e.clientX; look.y = e.clientY;
  }
});
function up(e) { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').style.display = 'none'; $('stick').firstElementChild.style.transform = ''; } if (e.pointerId === look.id) look.id = null; }
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
$('mute').onclick = () => { sound = !sound; $('mute').textContent = sound ? 'Sound on' : 'Sound off'; };
$('how').textContent = TOUCH ? 'Left thumb walks. Hold the right thumb to vacuum, and drag it to aim.' : 'WASD to walk. Hold the mouse to vacuum, and drag to aim.';

function reset() {
  Object.assign(me, { x: 0, z: -1.6, yaw: 0, pitch: -.12, vx: 0, vz: 0 });
  time = 90; score = caught = chain = chainT = 0; big = false; vacMesh.geometry = G1; badge.visible = halo.visible = true;
  bunnies.forEach((b, i) => { place(b, true); if (i < 9) { [b.x, b.z] = spot(-12.5, -5); } });
  $('vac').textContent = 'Hand vacuum'; hudNow();
}
function begin() { audioOn(); reset(); run = true; $('start').hidden = $('end').hidden = true; $('hud').hidden = false; }
$('play').onclick = begin; $('again').onclick = begin;
function finish() {
  run = false; stick.id = look.id = null; stick.x = stick.y = 0; $('stick').style.display = 'none';
  const g = score >= 9000 ? 'A+' : score >= 6000 ? 'A' : score >= 3500 ? 'B' : score >= 1500 ? 'C' : 'D';
  let best = score; try { best = Math.max(score, +localStorage.getItem('dust-best') || 0); localStorage.setItem('dust-best', best); } catch { }
  $('grade').textContent = g; $('sum').textContent = `${score.toLocaleString('en')} points, ${caught} dust bunnies caught. Best: ${best.toLocaleString('en')}.`;
  $('hud').hidden = true; $('end').hidden = false; $('again').focus({ preventScroll: true });
  [523, 659, 784].forEach((f, i) => tone(f, f, .3, .13, 'triangle', i * .13));
}
function hudNow() {
  $('score').textContent = score.toLocaleString('en'); $('count').textContent = caught;
  const s = Math.max(0, Math.ceil(time)); $('time').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; $('time').classList.toggle('low', s <= 10);
}
function shout(t) { const c = $('combo'); c.textContent = t; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }

const nozzle = new T.Vector3(), v3 = new T.Vector3();
function tick(dt) {
  clock += dt;
  // walking
  let mx = stick.x + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), mz = stick.y + (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0);
  if (!run) mx = mz = 0;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const cy = Math.cos(me.yaw), sy = Math.sin(me.yaw), sp = 3.7, ease = 1 - Math.exp(-dt * 11);
  me.vx += ((mx * cy + mz * sy) * sp - me.vx) * ease; me.vz += ((-mx * sy + mz * cy) * sp - me.vz) * ease;
  me.x += me.vx * dt; me.z += me.vz * dt; bump(me, .36);
  const v = Math.hypot(me.vx, me.vz); me.bob += dt * v * 2.5;
  // suction
  const on = run && (look.id !== null || key.Space); power += ((on ? 1 : 0) - power) * (1 - Math.exp(-dt * 12));
  const range = big ? 5.6 : 3.9, cone = big ? .86 : .925, force = big ? 3.3 : 1.9, fx = -sy, fz = -cy;
  if (on) {                                             // a little help with aiming
    let best = null, bd = .965;
    for (const b of bunnies) { if (b.gone) continue; const dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz); if (d > range || d < .3) continue; const k = (dx * fx + dz * fz) / d; if (k > bd) { bd = k; best = [dx, dz]; } }
    if (best) { let a = Math.atan2(-best[0], -best[1]) - me.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); me.yaw += a * dt * 2.2; }
  }
  const shake = on ? Math.sin(clock * 71) * .0016 : 0; kick *= Math.exp(-dt * 9);
  camera.position.set(me.x, 1.42 + Math.sin(me.bob * 2) * .018 * Math.min(1, v), me.z);
  camera.rotation.set(me.pitch + shake, me.yaw, 0);
  const narrow = innerWidth < innerHeight;
  vac.position.set((narrow ? .15 : .3) + Math.sin(me.bob) * .008, -.31 + Math.cos(me.bob * 2) * .006 + shake * 2, (big ? -.6 : -.66) + kick * .06);
  vac.rotation.set(big ? -.1 : .1, narrow ? .2 : .26, 0); vac.scale.setScalar(1 + kick * .06); tank.position.set(0, big ? -.07 : 0, big ? -.03 : -.08); tank.scale.set(big ? 1 : .84, big ? 1 : .85, big ? 1 : .84); tank.rotation.y += dt * power * 20;
  camera.updateMatrixWorld(); nozzle.set(0, big ? -.04 : 0, big ? -.84 : -.38); vac.localToWorld(nozzle);
  beam.visible = power > .03; beam.material.uniforms.t.value = clock; beam.material.uniforms.p.value = power;
  camera.worldToLocal(v3.copy(nozzle)); beam.position.copy(v3); beam.scale.set(range * (big ? .42 : .27), range * (big ? .3 : .27), range * .8);
  if (hum) { const g = sound ? power * (big ? .085 : .06) : 0; hum.gain.setTargetAtTime(g, ac.currentTime, .04); humF.frequency.setTargetAtTime((big ? 430 : 620) + kick * 700, ac.currentTime, .03); }
  if (on && Math.random() < dt * 60) { const d = rnd(1, range), a = rnd(-.35, .35), x = me.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, z = me.z + (fz * Math.cos(a) + fx * Math.sin(a)) * d, y = rnd(.05, .8), t = d / 9; spark(x, y, z, (nozzle.x - x) / t, (nozzle.y - y) / t, (nozzle.z - z) / t, t, 0, 0xcfe8ff); }

  // bunnies
  for (let i = 0; i < N; i++) {
    const b = bunnies[i], m = b.m;
    if (b.gone) {                                       // on its way into the nozzle
      b.gone += dt * 5.2; const k = Math.min(1, b.gone - 1);
      m.position.lerpVectors(b.from, nozzle, k * k); m.scale.set(b.s * (1 - k * .82), b.s * (1 - k * .82), b.s * (1 + k * .9) * (1 - k * .55)); m.lookAt(nozzle);
      blobs.setMatrixAt(shade.length + i, at(0, -9, 0));
      if (k >= 1) swallow(b);
      continue;
    }
    const dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz) || .01, facing = (dx * fx + dz * fz) / d;
    let vx = 0, vz = 0, spd = 0; b.t -= dt;
    const seen = run && d < 6 && facing > .55 && !blocked(me.x, me.z, b.x, b.z), scared = seen && (on || d < 3.4);
    if (b.st === 'wander') {
      if (b.t <= 0) { b.t = rnd(1, 3.2); b.rest = Math.random() < .35; b.dir += rnd(-1.6, 1.6); }
      if (!b.rest) spd = .75;
      if (scared) { const h = Math.random() < .5 && hidingPlace(b); if (h) { b.st = 'hide'; [b.tx, b.tz] = h; b.t = rnd(3, 6); } else { b.st = 'flee'; b.t = rnd(1.2, 2.4); } if (d < 7) tone(rnd(900, 1300), rnd(1500, 2100), .09, .035); }
    } else if (b.st === 'flee') {
      let a = Math.atan2(dx, dz) + Math.sin(clock * 5 + i) * .7; if (b.hit) a += (i % 2 ? 1 : -1) * 1.5; b.dir = a; spd = 2.35 * b.k.speed; if (b.t <= 0) b.st = 'wander';
    } else {
      const hx = b.tx - b.x, hz = b.tz - b.z, hd = Math.hypot(hx, hz);
      if (hd > .15) { b.dir = Math.atan2(hx, hz); spd = 2.5 * b.k.speed; } else { b.dir = Math.atan2(-dx, -dz); if (d < 1.9 && seen) { b.st = 'flee'; b.t = 1.4; } }
      if (b.t <= 0) b.st = 'wander';
    }
    // being pulled
    let pulled = 0;
    if (on && d < range && facing > (d < 1.1 ? .5 : cone) && !blocked(me.x, me.z, b.x, b.z)) {
      pulled = 1 - d / range * .62; b.pull = Math.min(1, b.pull + dt * force * pulled);
      const f = b.pull * force * 1.7; b.x += (nozzle.x - b.x) / d * f * dt; b.z += (nozzle.z - b.z) / d * f * dt; spd *= 1 - b.pull * .85;
      if (b.pull >= .97 && d < range * .62 || d < 1) { b.gone = 1; b.from = m.position.clone(); continue; }
    } else b.pull = Math.max(0, b.pull - dt * 1.4);
    vx = Math.sin(b.dir) * spd; vz = Math.cos(b.dir) * spd; b.x += vx * dt; b.z += vz * dt; b.hit = false; bump(b, .22);
    if (b.hit && b.st === 'wander') b.dir += 2.2 * dt * 8;
    b.hop += dt * (4 + spd * 5.2); const hop = spd > .1 ? Math.abs(Math.sin(b.hop)) : 0, sq = 1 + (spd > .1 ? (hop - .5) * .22 : Math.sin(b.hop * .6) * .03);
    m.position.set(b.x, hop * (.07 + spd * .055) + b.pull * .3, b.z);
    let turn = b.dir - m.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); m.rotation.set(-b.pull * .5, m.rotation.y + turn * Math.min(1, dt * 11), b.pull * Math.sin(clock * 38 + i) * .22);
    const w = b.s * (1 + b.pull * Math.sin(clock * 44) * .07); m.scale.set(w / Math.sqrt(sq), w * sq * (b.st === 'hide' && spd < .1 ? .82 : 1), w / Math.sqrt(sq));
    blobs.setMatrixAt(shade.length + i, at(b.x, .016, b.z, .62 * b.s * (1 - hop * .2), 1, .62 * b.s * (1 - hop * .2)));
  }
  blobs.instanceMatrix.needsUpdate = true;

  // badge
  if (badge.visible) {
    badge.position.set(0, 1.3 + Math.sin(clock * 2) * .08, -12.2); badge.rotation.y = Math.sin(clock * 1.3) * .8; halo.position.copy(badge.position); halo.position.z -= .06; halo.quaternion.copy(camera.quaternion);
    if (run && Math.hypot(me.x, me.z + 12.2) < 1.15) {
      badge.visible = halo.visible = false; big = true; vacMesh.geometry = G2; kick = 1.6; $('vac').textContent = 'Floor vacuum'; shout('Bigger vacuum!');
      for (let i = 0; i < 40; i++) { const a = rnd(0, 6.3); spark(0, 1.3, -12.2, Math.cos(a) * rnd(1, 3), rnd(0, 3), Math.sin(a) * rnd(1, 3) - 2, .8, 6, i % 2 ? 0xffc83d : 0xffffff); }
      [440, 554, 659, 880].forEach((f, i) => tone(f, f * 1.01, .22, .12, 'triangle', i * .07));
    }
  }
  // particles
  for (let i = 0; i < PN; i++) { const p = parts[i], j = i * 3; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.l <= 0) p.y = -99; } pp[j] = p.x; pp[j + 1] = p.y; pp[j + 2] = p.z; }
  pGeo.attributes.position.needsUpdate = true;

  if (run) {
    chainT -= dt; if (chainT <= 0) chain = 0;
    const s = Math.ceil(time); time -= dt; if (Math.ceil(time) !== s) { hudNow(); if (time <= 10 && time > 0) tone(880, 860, .07, .07, 'square'); }
    if (time <= 0) finish();
  }
}
function swallow(b) {
  if (run) {
    caught++; chain = chainT > 0 ? chain + 1 : 1; chainT = 2.4; const x = Math.min(chain, 5); score += b.k.pts * x; kick = 1; hudNow();
    if (b.k.pts === 500) shout('Golden bunny!'); else if (chain > 1) shout(`${chain} in a row`);
    tone(240 + x * 70, 900 + x * 130, .13, .17); if (navigator.vibrate && TOUCH) navigator.vibrate(14);
    for (let i = 0; i < 13; i++) spark(nozzle.x, nozzle.y, nozzle.z, rnd(-1.2, 1.2), rnd(.2, 1.9), rnd(-1.2, 1.2), rnd(.25, .5), 5, [0xffc83d, 0xff6b5e, 0x7fd0ff, 0xffffff][i % 4]);
  }
  place(b, false);
}

// ---------- loop, with quality that adapts to the phone ----------
let last = 0, slow = 0, frames = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw > 1) return;
  tick(Math.min(raw, .05)); renderer.render(scene, camera);
  slow += raw; if (++frames === 90) { const f = slow / 90; if (f > .024 && quality > .8) { quality = Math.max(.8, quality * .8); resize(); } slow = frames = 0; }
}
resize(); reset(); requestAnimationFrame(t => { last = t; loop(t); });
if (location.hash === '#test') window.game = { me, bunnies, look, stick, tick, begin, info: () => ({ run, time, score, caught, big, draws: renderer.info.render.calls, tris: renderer.info.render.triangles, quality, nan: bunnies.some(b => isNaN(b.x + b.z)) }) };
