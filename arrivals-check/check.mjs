// Fixed rules, no language model. Each finding carries the records it was built from.
const DAY = 86400000;
const day = d => Date.parse(d + "T00:00Z");
export const daysBetween = (a, b) => Math.round((day(b) - day(a)) / DAY);
const hour = t => { const [h, m] = t.split(":").map(Number); return h + m / 60; };
const overlap = (a, b) => a.from < b.to && b.from < a.to;
const eur = n => "€" + n.toLocaleString("en-GB");
const pretty = d => new Date(d + "T00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const nights = (a, b) => `${pretty(a)} to ${pretty(b)}`;

export const LOOK_AHEAD = 5; // days before arrival when a missing item becomes work for someone

export function freeVillas({ villas, bookings }, wanted) {
  return villas.filter(v => v.id !== wanted.villa && v.sleeps >= wanted.people &&
    !bookings.some(b => b.status === "confirmed" && b.villa === v.id && overlap(b, wanted)));
}

export function check(data, today) {
  const { villas, bookings, payments, guestForms, transfers } = data;
  const villa = id => villas.find(v => v.id === id);
  const live = bookings.filter(b => b.status === "confirmed" && b.to > today);
  const out = [];
  const add = (kind, rank, on, b, title, why, records, message, also = []) =>
    out.push({ id: `${kind}-${b.id}`, kind, rank, on, villa: b.villa, bookings: [b.id, ...also], title, why, records, message });

  for (const [i, a] of live.entries()) for (const b of live.slice(i + 1)) {
    if (a.villa !== b.villa) continue;
    const v = villa(a.villa), [first, second] = a.from <= b.from ? [a, b] : [b, a];
    if (overlap(a, b)) {
      const [keep, move] = a.bookedAt <= b.bookedAt ? [a, b] : [b, a];
      const free = freeVillas(data, move), near = free.filter(x => x.place === v.place), choice = (near[0] ?? free[0]);
      add("double", 0, move.from, move, `${v.name} is sold twice`,
        `${keep.guest} booked first. ${choice ? `${choice.name} is free for those nights and sleeps ${choice.sleeps}.` : "No other villa is free for those nights."}`,
        [["Channel manager", `${keep.id}, ${keep.guest}, ${keep.channel}, ${nights(keep.from, keep.to)}, booked ${pretty(keep.bookedAt)}`],
         ["Channel manager", `${move.id}, ${move.guest}, ${move.channel}, ${nights(move.from, move.to)}, booked ${pretty(move.bookedAt)}`]],
        choice ? `Hi, this is about your stay from ${pretty(move.from)}. We made a mistake and ${v.name} was already booked. We'd like to offer you ${choice.name} (${choice.place}) for the same nights and the same price. Would that work, or would you prefer a full refund?`
          : `Hi, this is about your stay from ${pretty(move.from)}. We made a mistake and ${v.name} was already booked. Someone from our team will ring you today to sort it out.`, [keep.id]);
    } else if (first.to === second.from) {
      const window = hour(second.checkIn) - hour(first.checkOut);
      if (window < v.cleanHours) add("turnover", 1, second.from, second, `${v.name} needs ${v.cleanHours} hours of cleaning and has ${window}`,
        `The ${first.guest} group leaves at ${first.checkOut} and the ${second.guest} group arrives at ${second.checkIn} the same day.`,
        [["Channel manager", `${first.id} checks out ${pretty(first.to)} at ${first.checkOut}`], ["Channel manager", `${second.id} checks in ${pretty(second.from)} at ${second.checkIn}`], ["Villa settings", `Cleaning takes ${v.cleanHours} hours`]],
        `Hi, we're getting ${v.name} ready for you. On ${pretty(second.from)} you can leave your bags with us from ${second.checkIn}, and the house will be ready at ${clock(hour(first.checkOut) + v.cleanHours)}. Is that all right?`, [first.id]);
    }
  }

  for (const b of live) {
    const left = daysBetween(today, b.from), v = villa(b.villa);
    if (left < 0 || left > LOOK_AHEAD) continue;
    const p = payments.find(x => x.booking === b.id);
    if (!p) add("payment", 2, b.from, b, `${b.guest} has no payment record`, "The booking is confirmed, and the payment provider doesn't know it.", [["Channel manager", `${b.id}, confirmed`], ["Payments", "Nothing found"]], null);
    else if (p.paid < p.due) add("payment", 2, b.from, b, `${b.guest}: ${eur(p.due - p.paid)} still to pay`,
      `They arrive ${left ? `in ${left} ${left === 1 ? "day" : "days"}` : "today"}.`,
      [["Payments", `${eur(p.paid)} of ${eur(p.due)} paid`], ["Channel manager", `${b.id}, arrives ${pretty(b.from)}`]],
      `Hi, we're looking forward to seeing you at ${v.name} on ${pretty(b.from)}. There's a balance of ${eur(p.due - p.paid)} left on the booking. Shall I send the payment link again?`);
    const got = guestForms[b.id] ?? 0;
    if (got < b.people) add("ids", 3, b.from, b, `ID details missing for ${b.people - got} of ${b.people} guests`,
      `${b.guest}, ${v.name}. Hosts in Italy have to report every guest to the police within 24 hours of arrival, so it's easier to ask now.`,
      [["Guest form", `${got} of ${b.people} filled in`], ["Channel manager", `${b.id}, ${b.people} guests, arrives ${pretty(b.from)}`]],
      `Hi, we still need the ID details of ${b.people - got} of your group before ${pretty(b.from)}. Italian law asks us to register everyone who stays. Here's the form again: [link]`);
    const t = transfers.find(x => x.booking === b.id);
    if (t && t.pickup < t.flightLands) add("transfer", 2, b.from, b, `The driver comes before the ${b.guest} flight lands`,
      "The pick-up time and the flight in the guest form don't agree.",
      [["Operations calendar", `Pick-up ${t.pickup.slice(11)}`], ["Guest form", `Flight lands ${t.flightLands.slice(11)}`]],
      `Hi, please move the pick-up for booking ${b.id} on ${pretty(b.from)}. The flight lands at ${t.flightLands.slice(11)}, not before. Can you confirm the new time?`);
  }

  for (const b of bookings.filter(b => b.status === "cancelled")) {
    const p = payments.find(x => x.booking === b.id), owed = (b.refundDue ?? 0) - (p?.refunded ?? 0);
    if (owed > 0 && b.cancelledAt <= today) add("refund", 2, b.cancelledAt, b, `${b.guest}: ${eur(owed)} refund not sent`,
      `The booking was cancelled ${daysBetween(b.cancelledAt, today)} days ago and no refund has gone out.`,
      [["Channel manager", `${b.id}, cancelled ${pretty(b.cancelledAt)}, refund due ${eur(b.refundDue)}`], ["Payments", `${eur(p?.refunded ?? 0)} refunded`]],
      `Hi, your refund of ${eur(owed)} for ${villa(b.villa).name} hasn't gone out yet, sorry about that. We're checking it today and will write again as soon as it's sent.`);
  }
  return out.sort((a, b) => a.rank - b.rank || a.on.localeCompare(b.on) || a.id.localeCompare(b.id));
}
const clock = h => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round(h % 1 * 60)).padStart(2, "0")}`;
