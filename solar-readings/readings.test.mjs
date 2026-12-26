import test from "node:test";
import assert from "node:assert/strict";
import { dublinToMs, judge, normalise } from "./readings.mjs";
import { at, homes, messages } from "./day.mjs";

const all = Object.fromEntries(homes.map(h => [h.id, messages(h).map(m => normalise(h.maker, m))]));
const okAt = (maker, now) => Math.max(...homes.filter(h => h.maker === maker).flatMap(h => all[h.id].map(r => r.readAt)).filter(t => t <= now));
const see = (id, time) => { const h = homes.find(h => h.id === id), now = at(time); return judge(all[id], now, okAt(h.maker, now)); };

test("both makers end up in the same units", () => {
  const a = normalise("Norrun", { state: 1, pac: 3120, eToday: 9.4, batteryCapacitySoc: 60, dataTimestamp: String(at("13:05")) });
  const b = normalise("Halvex", { collectTime: "2026-05-14 13:05", dataItemMap: { active_power: 3.12, day_cap: 9.4, battery_soc: 60, inverter_state: 512 } });
  for (const k of ["readAt", "watts", "todayKwh", "batteryPct", "fault"]) assert.equal(a[k], b[k], k);
});
test("Irish time is read right in summer and in winter", () => {
  assert.equal(dublinToMs("2026-05-14 13:05"), Date.UTC(2026, 4, 14, 12, 5));
  assert.equal(dublinToMs("2026-12-14 13:05"), Date.UTC(2026, 11, 14, 13, 5));
  assert.equal(dublinToMs("2026-05-14 00:30"), Date.UTC(2026, 4, 13, 23, 30));
});
test("a missing value stays unknown and never becomes zero", () => {
  const r = normalise("Halvex", { collectTime: "2026-05-14 13:05", dataItemMap: { active_power: 2, day_cap: 5, inverter_state: 512 } });
  assert.equal(r.batteryPct, null);
  assert.deepEqual(r.missing, ["batteryPct"]);
  assert.equal(see("keane", "13:00").kind, "partial");
});
test("a fault is a fault, even after the home goes quiet", () => {
  assert.equal(see("doyle", "12:45").kind, "ok");
  assert.equal(see("doyle", "12:55").kind, "fault");
  const quiet = all.doyle.filter(r => r.readAt <= at("13:00"));
  assert.equal(judge(quiet, at("14:00"), at("14:00")).label, "Fault, then silence");
});
test("silence is not reported as a fault", () => {
  assert.equal(see("walsh", "11:30").kind, "ok");
  assert.equal(see("walsh", "12:00").kind, "silent");
});
test("when the maker stops answering, homes that were fine don't raise calls", () => {
  assert.equal(see("foley", "16:00").kind, "maker");
  assert.equal(see("foley", "16:00").attention, false);
  assert.equal(see("walsh", "16:00").kind, "silent");
  assert.equal(see("foley", "16:25").kind, "ok");
});
test("no output counts in daylight only", () => {
  assert.equal(see("nolan", "14:20").kind, "ok");
  assert.equal(see("nolan", "14:45").kind, "zero");
  assert.equal(see("byrne", "21:00").kind, "ok");
  assert.equal(see("nolan", "20:00").kind, "ok");
});
