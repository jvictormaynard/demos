// The shackle as a 3D object, from the same numbers as the drawing. Used by the page and by the build, which saves it as an STL file.
import * as T from "./three.module.min.js";
import { shape } from "./draw.js";
export function shackleModel(dims) {
  const { D, P, W, x0, R, cy, eye } = shape(dims), g = new T.Group();
  const steel = new T.MeshStandardMaterial({ color: 0xaab6b8, metalness: .55, roughness: .48 });
  const red = new T.MeshStandardMaterial({ color: 0xd2321c, metalness: .1, roughness: .5 });
  const v = (x, y) => new T.Vector3(x, y, 0), path = new T.CurvePath();
  path.add(new T.CubicBezierCurve3(v(-x0, 0), v(-x0, cy * .55), v(-R, cy * .5), v(-R, cy)));
  const arc = new T.EllipseCurve(0, cy, R, R, Math.PI, 0, true);
  path.add(new T.CatmullRomCurve3(arc.getPoints(40).map((p) => v(p.x, p.y))));
  path.add(new T.CubicBezierCurve3(v(R, cy), v(R, cy * .5), v(x0, cy * .55), v(x0, 0)));
  path.getFrenetFrames = T.Curve.prototype.computeFrenetFrames;
  g.add(new T.Mesh(new T.TubeGeometry(path, 160, D / 2, 28), steel));
  const cyl = (r, len, x, m, n = 40) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, len, n), m); c.rotation.z = Math.PI / 2; c.position.x = x; g.add(c); };
  const e = W / 2 + D;
  for (const s of [-1, 1]) cyl(eye, D, s * x0, steel);
  cyl(P / 2, W + 2 * D + P * 1.35, P * .675, red);
  cyl(P * .95, P * .7, -e - P * .35, red, 6);
  cyl(P * .9, P * .8, e + P * .4, red, 6);
  const pin = new T.Mesh(new T.CylinderGeometry(P * .07, P * .07, P * 1.5, 12), steel); pin.position.x = e + P * 1.08; g.add(pin);
  g.traverse((o) => { if (o.isMesh) o.updateMatrixWorld(true); });
  return g;
}
