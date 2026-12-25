// Invented agency, clinics and people. Two steps: rules that can exclude someone, then an order that only sorts who is left.
const SHIFTS = [
  { id: "harrow", clinic: "Harrow Street Clinic", date: "2027-01-16", when: "Saturday 16 January, 8 to 6", need: "Small animals, surgery.", skills: ["small animals", "surgery"], pay: 720 },
  { id: "dunmore", clinic: "Dunmore Farm Practice", date: "2027-01-19", when: "Tuesday 19 January, 7 to 5", need: "Cattle and sheep.", skills: ["farm animals"], pay: 680 },
  { id: "pier", clinic: "Pier Road Night Clinic", date: "2027-01-22", when: "Friday 22 January, 8 pm to 6 am", need: "Small animals, emergency.", skills: ["small animals", "emergency"], night: true, pay: 890 },
];
const VETS = [
  { id: "okafor", name: "Ruth Okafor", licence: "2027-09-30", skills: ["small animals", "surgery", "emergency"], asks: 700, maxDrive: 60, drive: { harrow: 25, dunmore: 70, pier: 30 }, worked: { harrow: 6 }, nights: true, off: [] },
  { id: "lindqvist", name: "Per Lindqvist", licence: "2028-02-28", skills: ["small animals", "surgery"], asks: 760, maxDrive: 45, drive: { harrow: 10, dunmore: 55, pier: 20 }, worked: { harrow: 1, pier: 2 }, nights: false, off: [] },
  { id: "castellanos", name: "Inés Castellanos", licence: "2027-06-30", skills: ["small animals", "surgery", "farm animals"], asks: 640, maxDrive: 90, drive: { harrow: 80, dunmore: 35, pier: 85 }, worked: { dunmore: 4 }, nights: true, off: [] },
  { id: "bright", name: "Tom Bright", licence: "2027-01-10", skills: ["small animals", "surgery", "emergency"], asks: 690, maxDrive: 60, drive: { harrow: 15, dunmore: 65, pier: 25 }, worked: { harrow: 9, pier: 5 }, nights: true, off: [] },
  { id: "hale", name: "Moira Hale", licence: "2027-11-30", skills: ["farm animals"], asks: 710, maxDrive: 60, drive: { harrow: 50, dunmore: 15, pier: 60 }, worked: { dunmore: 11 }, nights: false, off: [] },
  { id: "adeyemi", name: "Kemi Adeyemi", licence: "2027-08-31", skills: ["small animals", "emergency"], asks: 850, maxDrive: 40, drive: { harrow: 30, dunmore: 75, pier: 35 }, worked: { pier: 3 }, nights: true, off: [] },
  { id: "novak", name: "Jan Novak", licence: "2027-12-31", skills: ["farm animals", "small animals"], asks: 600, maxDrive: 50, drive: { harrow: 40, dunmore: 60, pier: 45 }, worked: {}, nights: false, off: ["2027-01-16"] },
];

const day = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

// Returns the reason someone can't take the shift, or null. No setting on the page changes this.
function blocked(shift, vet) {
  if (vet.licence < shift.date) return `Licence runs out on ${day(vet.licence)}, before the shift`;
  if (vet.off.includes(shift.date)) return "Said they're away that day";
  const missing = shift.skills.filter((s) => !vet.skills.includes(s));
  if (missing.length) return `No ${missing.join(" or ")} work on file`;
  if (shift.night && !vet.nights) return "Doesn't work nights";
  return null;
}

function match(shift, vets, weights) {
  const list = [], out = [];
  for (const vet of vets) {
    const because = blocked(shift, vet);
    if (because) { out.push({ vet, because }); continue; }
    const gap = shift.pay - vet.asks, drive = vet.drive[shift.id], times = vet.worked[shift.id] || 0;
    // Each part goes from 0 to 1. Missing the pay or the drive costs points in proportion, it doesn't exclude.
    const parts = {
      pay: gap >= 0 ? 1 : Math.max(0, 1 + gap / 150),
      drive: drive <= vet.maxDrive ? 1 - 0.5 * (drive / vet.maxDrive) : Math.max(0, 0.5 - (drive - vet.maxDrive) / 60),
      known: Math.min(1, times / 5),
    };
    const total = weights.pay + weights.drive + weights.known;
    const score = total ? (parts.pay * weights.pay + parts.drive * weights.drive + parts.known * weights.known) / total : 0;
    const reasons = [
      gap >= 0 ? { good: true, text: `Asks for $${vet.asks}, the shift pays $${shift.pay}` } : { good: false, text: `Asks for $${vet.asks}, which is $${-gap} more than the shift pays` },
      drive <= vet.maxDrive ? { good: true, text: `${drive} minutes away, inside the ${vet.maxDrive} they accept` } : { good: false, text: `${drive} minutes away, over the ${vet.maxDrive} they accept` },
      times ? { good: true, text: `Has worked there ${times === 1 ? "once" : times + " times"}` } : { good: false, text: "Has never worked there" },
    ];
    const misses = (gap < 0) + (drive > vet.maxDrive);
    list.push({ vet, score, reasons, gap, drive, times, fit: misses === 0 ? "fits what they asked for" : misses === 1 ? "one thing to talk about" : "a long shot" });
  }
  list.sort((a, b) => b.score - a.score || a.vet.name.localeCompare(b.vet.name));
  return { list, out };
}

// The draft says the awkward part out loud, so nobody finds out about the pay or the drive later.
function message(shift, m) {
  const lines = [`Hi ${m.vet.name.split(" ")[0]},`, "", `${shift.clinic} needs a vet on ${shift.when.replace(/, /, ", from ")}. ${shift.need} It pays $${shift.pay} for the day.`];
  if (m.times) lines.push(m.times === 1 ? "You've worked there once." : `You've worked there ${m.times} times.`);
  if (m.gap < 0) lines.push(`I know you usually ask for $${m.vet.asks}. Would you still consider it?`);
  if (m.drive > m.vet.maxDrive) lines.push(`It's about ${m.drive} minutes from you, further than you normally go.`);
  lines.push("", "Can you do it?", "", "Marlowe Relief Vets");
  return lines.join("\n");
}

if (typeof module !== "undefined") module.exports = { SHIFTS, VETS, blocked, match, message };
