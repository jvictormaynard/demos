// Two makers send the same facts in different shapes. Everything after normalise() sees one shape.
// The makers, homes and values are invented.

export const STALE_MIN = 20;      // four missed readings
export const NO_OUTPUT_MIN = 30;  // zero for this long, in daylight, is worth a look
const MIN = 60000;

const number = v => (typeof v === "number" && Number.isFinite(v) ? v : null);

// "2026-05-14 13:05" is Irish wall-clock time with no zone on it. Read as UTC it would be an hour out all summer.
export function dublinToMs(text) {
  const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(text ?? "");
  if (!m) return null;
  const guess = Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5]);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Dublin", hour: "2-digit", hourCycle: "h23" }).format(guess));
  const offset = (hour - Number(m[4]) + 24) % 24;
  return guess - offset * 60 * MIN;
}

const adapters = {
  // Watts, epoch milliseconds in a string, state 3 means fault.
  Norrun: m => ({
    readAt: /^\d{13}$/.test(m.dataTimestamp ?? "") ? Number(m.dataTimestamp) : null,
    watts: number(m.pac), todayKwh: number(m.eToday), batteryPct: number(m.batteryCapacitySoc),
    fault: m.state === 3 ? String(m.alarmCode ?? "no code") : null,
    fields: { readAt: "dataTimestamp", watts: "pac", todayKwh: "eToday", batteryPct: "batteryCapacitySoc", fault: "alarmCode" },
  }),
  // Kilowatts, local time with no zone, state from 768 to 1023 means it stopped.
  Halvex: m => {
    const d = m.dataItemMap ?? {}, kw = number(d.active_power);
    return {
      readAt: dublinToMs(m.collectTime),
      watts: kw === null ? null : Math.round(kw * 1000), todayKwh: number(d.day_cap), batteryPct: number(d.battery_soc),
      fault: d.inverter_state >= 768 && d.inverter_state <= 1023 ? String(d.inverter_state) : null,
      fields: { readAt: "collectTime", watts: "active_power", todayKwh: "day_cap", batteryPct: "battery_soc", fault: "inverter_state" },
    };
  },
};

export function normalise(maker, message) {
  const r = adapters[maker](message);
  const missing = ["readAt", "watts", "todayKwh", "batteryPct"].filter(k => r[k] === null);
  return { maker, ...r, missing };
}

const daylight = ms => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Dublin", hour: "2-digit", hourCycle: "h23" }).format(ms));
  return h >= 9 && h < 18;
};

/* records: this home's readings, oldest first. makerOkAt: when the maker last answered for anybody.
   Returns what is known, what it might mean, and what to do next. It never turns silence into a fault. */
export function judge(records, now, makerOkAt) {
  const last = records.findLast(r => r.readAt !== null && r.readAt <= now);
  if (!last) return { kind: "silent", label: "No readings yet", next: "Check the home was connected.", age: null, attention: true };
  const age = Math.round((now - last.readAt) / MIN);
  const stale = age > STALE_MIN;
  const makerDown = (now - makerOkAt) / MIN > STALE_MIN;

  if (last.fault) return {
    kind: "fault", age, stale, attention: true, last,
    label: stale ? "Fault, then silence" : "Fault reported",
    next: `Check the warranty and offer a visit. The inverter reported ${last.fault}${stale ? " and hasn't been heard from since" : ""}.`,
  };
  // Went quiet well before the maker did: that is this home's own problem.
  if (stale && (!makerDown || (makerOkAt - last.readAt) / MIN > STALE_MIN)) return {
    kind: "silent", age, stale, attention: true, last, label: "Lost contact",
    next: "Ask about the Wi-Fi before sending anyone. No fault came in, so the panels may well be working.",
  };
  if (stale) return {
    kind: "maker", age, stale, attention: false, last, label: `Waiting for ${last.maker}`,
    next: `Don't call the homeowner. ${last.maker} isn't answering for any home.`,
  };
  const recent = records.filter(r => r.readAt !== null && r.readAt <= now && r.readAt >= now - NO_OUTPUT_MIN * MIN);
  if (daylight(now) && recent.length >= NO_OUTPUT_MIN / 5 && recent.every(r => r.watts === 0)) return {
    kind: "zero", age, stale, attention: true, last, label: "No output in daylight",
    next: "Ask if a switch was turned off. The inverter is online and reports no fault.",
  };
  if (last.missing.length) return {
    kind: "partial", age, stale, attention: false, last, label: "Part of the reading is missing",
    next: "Nothing to do for the homeowner. Raise it with the maker if it lasts all day.",
  };
  return { kind: "ok", age, stale, attention: false, last, label: "Working", next: "Nothing to do." };
}
