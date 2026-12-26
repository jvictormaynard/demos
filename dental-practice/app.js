// The practice's own details live in one place. The edit page changes them, and every page reads them.
const DEFAULTS = {
  notice: "We're closed on Friday 1 January. Need help that day? Call NHS 111.",
  phone: "01632 960 147",
  hours: { Monday: "9:00-13:00, 14:00-17:30", Tuesday: "9:00-13:00, 14:00-17:30", Wednesday: "9:00-13:00", Thursday: "9:00-13:00, 14:00-17:30", Friday: "9:00-13:00, 14:00-17:30", Saturday: "Closed", Sunday: "Closed" },
  closed: ["2026-12-25", "2026-12-28", "2027-01-01"],
};
const KEY = "wrenfold-details";
function details() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return DEFAULTS; }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mins = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
const nice = (t) => { let [h, m] = t.trim().split(":").map(Number); const s = h < 12 ? "am" : "pm"; h = h % 12 || 12; return h + (m ? ":" + String(m).padStart(2, "0") : "") + s; };
const spans = (text) => (text.match(/\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/g) || []).map((x) => x.split("-").map((t) => t.trim()));
const showHours = (text) => spans(text).map(([a, b]) => `${nice(a)} to ${nice(b)}`).join(", ") || "Closed";

// Always UK time, wherever the visitor is.
function londonNow(at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map((x) => [x.type, x.value]));
  return { day: p.weekday, date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
function status(d, at = new Date()) {
  const now = londonNow(at);
  const today = d.closed.includes(now.date) ? [] : spans(d.hours[now.day]);
  const open = today.find(([a, b]) => now.min >= mins(a) && now.min < mins(b));
  if (open) return { open: true, text: `Open now, until ${nice(open[1])}` };
  const later = today.find(([a]) => now.min < mins(a));
  if (later) return { open: false, text: `Closed now. Opens today at ${nice(later[0])}` };
  for (let i = 1; i < 15; i++) {
    const n = londonNow(new Date(at.getTime() + i * 864e5));
    const s = d.closed.includes(n.date) ? [] : spans(d.hours[n.day]);
    if (s.length) return { open: false, text: `Closed now. Opens ${i === 1 ? "tomorrow" : "on " + n.day} at ${nice(s[0][0])}` };
  }
  return { open: false, text: "Closed now" };
}
function paint(d = details()) {
  const st = status(d), tel = "tel:" + d.phone.replace(/\s/g, "");
  document.querySelectorAll("[data-notice]").forEach((e) => { e.hidden = !d.notice.trim(); e.firstElementChild.textContent = d.notice; });
  document.querySelectorAll("[data-status]").forEach((e) => { e.textContent = st.text; });
  document.querySelectorAll("[data-tel]").forEach((e) => { e.href = tel; e.textContent = (e.dataset.tel || "") + d.phone; });
  document.querySelectorAll("[data-open]").forEach((e) => { e.hidden = (e.dataset.open === "yes") !== st.open; });
  const day = londonNow().day;
  document.querySelectorAll("[data-hours]").forEach((t) => { t.innerHTML = Object.entries(d.hours).map(([k, v]) => `<tr${k === day ? ' class="today"' : ""}><th scope="row">${k}</th><td>${esc(showHours(v))}</td></tr>`).join(""); });
}
if (typeof document !== "undefined") {
  paint();
  document.querySelectorAll(".need li button").forEach((b) => b.addEventListener("click", () => {
    const was = b.getAttribute("aria-expanded") === "true";
    document.querySelectorAll(".need li button").forEach((x) => { x.setAttribute("aria-expanded", "false"); document.getElementById(x.getAttribute("aria-controls")).hidden = true; });
    if (!was) { b.setAttribute("aria-expanded", "true"); document.getElementById(b.getAttribute("aria-controls")).hidden = false; }
  }));
} else module.exports = { status, showHours, DEFAULTS };
