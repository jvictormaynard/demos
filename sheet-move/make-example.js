// Writes the invented workbook in example/. Same seed, same files.
// The "On hand" column is worked out the way the sheet's own formula would do it:
//   =SUMIF(Moves!B$2:B$200, A2, Moves!C$2:C$200)
// SUMIF ignores upper and lower case, does not trim spaces, and skips cells that hold text instead of a number.
import { writeFileSync } from "node:fs";

let seed = 7;
const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
const items = [
  ["OAK-18", "Oak board 18 mm", "sheet", 60], ["OAK-27", "Oak board 27 mm", "sheet", 40],
  ["BIRCH-12", "Birch ply 12 mm", "sheet", 90], ["BIRCH-18", "Birch ply 18 mm", "sheet", 75],
  ["PINE-40", "Pine batten 40 mm", "length", 120], ["PINE-45", "Pine batten 45 mm", "length", 110],
  ["HINGE-90", "Hinge 90°", "piece", 200], ["RUNNER-45", "Drawer runner 45 cm", "pair", 80],
  ["SCREW-35", "Screws 3.5 × 35", "box", 45], ["GLUE-5", "Wood glue 5 kg", "tub", 24],
  ["OIL-1", "Hard wax oil 1 l", "tin", 36], ["EDGE-22", "Oak edging 22 mm", "roll", 30],
];
const who = ["Marta", "Dele", "Iain"];
const jobs = ["Alder Road kitchen", "Pharmacy counter", "School lockers", "Stair, no. 14", "Window seats", "Library desks"];
const day = n => new Date(Date.UTC(2026, 0, 5 + n)).toISOString().slice(0, 10);

const stock = Object.fromEntries(items.map(i => [i[0], i[3]]));
const rows = items.map(([code, , , n]) => [day(0), code, String(n), "Marta", "Opening count"]);
for (let i = 0; rows.length < 236; i++) {
  const [code, , , open] = items[rnd(items.length)];
  const low = stock[code] < open * 0.4;
  const n = low ? Math.round(open / 2) : -(1 + rnd(open > 100 ? 9 : 4));
  stock[code] += n;
  rows.push([day(Math.floor(rows.length)), code, String(n), who[rnd(3)], low ? "Delivery" : jobs[rnd(jobs.length)]]);
}
const at = r => rows[r - 2];                      // r is the row number people see in the sheet
Object.assign(at(48), { 1: "HINGE-90", 2: "12 pcs", 4: "Delivery" });
at(60)[0] = "03/04/2026";                         // 4 March or 3 April?
Object.assign(at(77), { 1: "OAK-18 ", 2: "-4" });
Object.assign(at(93), { 1: "PINE-4", 2: "-6" });  // 40 or 45?
Object.assign(at(131), { 1: "GLUE-5", 2: "-2 tubs" });
at(150)[1] = "birch-12";
rows[165 - 2] = [...at(164)];                     // the same line twice

const shown = code => rows.slice(0, 199).reduce((s, r) =>
  r[1].toLowerCase() === code.toLowerCase() && /^-?\d+$/.test(r[2]) ? s + Number(r[2]) : s, 0);
const csv = list => list.map(r => r.map(c => /[",\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c).join(",")).join("\n") + "\n";
writeFileSync(new URL("example/items.csv", import.meta.url), csv([["Code", "Name", "Unit", "On hand"], ...items.map(i => [i[0], i[1], i[2], String(shown(i[0]))])]));
writeFileSync(new URL("example/moves.csv", import.meta.url), csv([["Date", "Item", "Qty", "Who", "Note"], ...rows]));
