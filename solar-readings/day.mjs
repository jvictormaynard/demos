// One invented day, 14 May 2026, in the shape each maker would send it. A reading every 5 minutes from 06:00 to 21:00.
export const START = Date.UTC(2026, 4, 14, 5, 0); // 06:00 in Ireland
export const END = START + 15 * 60 * 60000;
export const at = clock => { const [h, m] = clock.split(":").map(Number); return START + ((h - 6) * 60 + m) * 60000; };
export const clock = ms => { const t = 360 + Math.round((ms - START) / 60000); return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };

export const homes = [
  { id: "byrne", name: "Byrne", maker: "Norrun", kw: 4.4, seed: 1 },
  { id: "doyle", name: "Doyle", maker: "Norrun", kw: 5.0, seed: 2, faultFrom: "12:48" },
  { id: "nolan", name: "Nolan", maker: "Norrun", kw: 3.8, seed: 3, zeroFrom: "14:10" },
  { id: "walsh", name: "Walsh", maker: "Halvex", kw: 5.6, seed: 4, silentFrom: "11:20" },
  { id: "keane", name: "Keane", maker: "Halvex", kw: 4.0, seed: 5, noBatteryFrom: "10:00" },
  { id: "foley", name: "Foley", maker: "Halvex", kw: 6.1, seed: 6 },
];
export const outage = { maker: "Halvex", from: "15:30", to: "16:20" };

const past = (t, from) => from && t >= at(from);

export function messages(home) {
  const out = [];
  let kwh = 0;
  for (let t = START; t <= END; t += 5 * 60000) {
    const x = (t - START) / (END - START);
    const cloud = 1 - 0.32 * Math.abs(Math.sin(x * 23 + home.seed * 1.7) * Math.sin(x * 61 + home.seed));
    const stopped = past(t, home.faultFrom) || past(t, home.zeroFrom);
    const watts = stopped ? 0 : Math.round(home.kw * 820 * Math.sin(Math.PI * x) ** 1.4 * cloud / 10) * 10;
    kwh += watts / 12000;
    if (past(t, home.silentFrom)) break;
    if (home.maker === outage.maker && t >= at(outage.from) && t < at(outage.to)) continue;
    const soc = Math.min(100, Math.round(22 + 88 * Math.min(1, x * 1.5)));
    out.push(home.maker === "Norrun"
      ? { sn: `NR-${4100 + home.seed}`, state: past(t, home.faultFrom) ? 3 : 1, ...(past(t, home.faultFrom) && { alarmCode: "E031" }),
          pac: watts, eToday: +kwh.toFixed(1), batteryCapacitySoc: soc, dataTimestamp: String(t) }
      : { devSn: `HX${7700 + home.seed}`, collectTime: `2026-05-14 ${clock(t)}`,
          dataItemMap: { active_power: watts / 1000, day_cap: +kwh.toFixed(1), battery_soc: past(t, home.noBatteryFrom) ? null : soc, inverter_state: 512 } });
  }
  return out;
}
