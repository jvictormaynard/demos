import { append, firstChanged, mark, gate, csv } from "./records.js";
import { COURSES, PEOPLE, LESSONS, QUESTIONS, WORDS } from "./content.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null && k !== undefined));
  return node;
};
const DAY = 86400000;
const KEY = "site-training-1";
const day = (ms) => new Date(ms).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
const who = (badge) => PEOPLE.find((p) => p.badge === badge)?.name ?? badge;
const courseName = (id) => COURSES.find((c) => c.id === id).name;

let log = [];
let queue = []; // records on the phone that the gate hasn't received
let signal = false;
let honest = null; // the log as it was, while the secret edit is showing
let open = null;
let badLine = 0;
let last = new Map();
let phone = { step: "pick", badge: "4417", lang: "en", i: 0, answers: [], result: null, id: null };

async function seed() {
  const now = Date.now();
  const past = [
    [340, "passed", "4102", "induction", 4], [333, "passed", "4102", "height"], [290, "passed", "4388", "induction", 3],
    [280, "passed", "4388", "height"], [201, "passed", "4230", "induction", 4], [400, "passed", "4230", "hotwork"],
    [34, "failed", "4391", "induction", 2], [33, "passed", "4391", "induction", 4],
    [6, "withdrawn", "4388", "height", null, "Not tied off on the north roof. Retrain before going back up."],
  ].sort((a, b) => b[0] - a[0]);
  let out = [];
  for (const [ago, kind, badge, course, right, note] of past) {
    const quiz = right ? { right, of: 4, language: "en" } : {};
    out = (await append(out, { id: `seed-${ago}`, at: now - ago * DAY, kind, badge, course, by: kind === "withdrawn" ? "Site supervisor" : right ? "Phone" : "Training provider", note, ...quiz })).log;
  }
  return out;
}

function keep() {
  try { localStorage.setItem(KEY, JSON.stringify({ log: honest ?? log, queue, signal })); } catch { /* private window: the page still works, it just forgets */ }
}

/* ---- gate list ---- */
const REASON = {
  missing: (c) => `${c.course.name}: no record has reached the gate`,
  failed: (c) => `${c.course.name}: not passed yet`,
  expired: (c) => `${c.course.name}: ran out on ${day(c.until)}`,
  withdrawn: (c) => `${c.course.name}: withdrawn. ${c.note}`,
};

function drawBoard() {
  const now = Date.now();
  $("#today").textContent = new Date(now).toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
  $("#board").replaceChildren(...PEOPLE.map((p) => {
    const g = gate(log, p, COURSES, now);
    const blocking = g.checks.filter((c) => REASON[c.state]);
    const ending = g.checks.find((c) => c.state === "ending");
    const plate = el("span", { className: `plate ${g.open ? "open" : "shut"}`, textContent: g.open ? "GO" : "STOP" });
    if (last.has(p.badge) && last.get(p.badge) !== g.open) plate.classList.add("new");
    last.set(p.badge, g.open);
    const text = blocking.length ? blocking.map(REASON_TEXT).join(" ") : ending ? `Cleared. ${ending.course.name} runs out on ${day(ending.until)}.` : "Cleared for today's work.";
    const button = el("button", { type: "button", onclick: () => { open = open === p.badge ? null : p.badge; drawBoard(); $(`#p${p.badge}`).focus(); }, id: `p${p.badge}` },
      plate, el("span", {}, el("span", { className: "name", textContent: p.name }), el("span", { className: "why", textContent: `${p.trade}. ${text}` })), el("span", { className: "badge", textContent: p.badge }));
    button.setAttribute("aria-expanded", String(open === p.badge));
    return el("li", { className: "row" }, button, open === p.badge ? details(p, g) : null);
  }));
}
const REASON_TEXT = (c) => REASON[c.state](c).replace(/\.?$/, ".");

function details(p, g) {
  const lines = g.checks.map((c) => el("li", {}, el("span", { textContent: c.course.name }), el("span", {
    textContent: c.state === "valid" || c.state === "ending" ? `Valid until ${day(c.until)}` : { missing: "No record", failed: "Not passed", expired: `Ran out on ${day(c.until)}`, withdrawn: "Withdrawn" }[c.state] })));
  const box = el("div", { className: "more" }, el("ul", {}, ...lines));
  const valid = g.checks.filter((c) => c.state === "valid" || c.state === "ending").at(-1);
  if (valid && !honest) {
    const why = el("input", { required: true, maxLength: 120, placeholder: "Reason", ariaLabel: `Reason to withdraw ${valid.course.name}` });
    const form = el("form", {}, why, el("button", { textContent: `Withdraw ${valid.course.name.toLowerCase()}` }));
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!why.value.trim()) return;
      log = (await append(log, { id: crypto.randomUUID(), at: Date.now(), kind: "withdrawn", badge: p.badge, course: valid.course.id, by: "Site supervisor", note: why.value.trim() })).log;
      changed();
    };
    box.append(form);
  }
  return box;
}

/* ---- log ---- */
function drawLog() {
  $("#rows").replaceChildren(...[...log].reverse().map((e) => {
    const score = e.right ? ` with ${e.right} of ${e.of}${e.language === "es" ? ", in Spanish" : ""}` : "";
    const what = { passed: `Passed ${courseName(e.course).toLowerCase()}${score}`, failed: `Didn't pass ${courseName(e.course).toLowerCase()}, ${e.right} of ${e.of}`, withdrawn: `${courseName(e.course)} withdrawn: ${e.note}` }[e.kind];
    const tr = el("tr", { className: badLine === e.seq ? "bad" : badLine && e.seq > badLine ? "after" : "" }, el("td", { textContent: e.seq }), el("td", { textContent: day(e.at) }), el("td", { textContent: who(e.badge) }), el("td", { className: "wrap", textContent: what }), el("td", {}, el("code", { textContent: e.hash.slice(0, 10) })));
    return tr;
  }));
  $("#tamper").textContent = honest ? "Put it back" : "Edit a score in secret";
}

async function check() {
  badLine = await firstChanged(log);
  const v = $("#verdict");
  v.className = badLine ? "bad" : "good";
  v.textContent = badLine ? `Line ${badLine} (${who(log[badLine - 1].badge)}) isn't what was written.${badLine > 1 ? ` The lines before it are fine.` : ""}` : `All ${log.length} lines are exactly as they were written.`;
  drawLog();
}
$("#check").onclick = check;
$("#tamper").onclick = () => {
  badLine = 0;
  if (honest) { log = honest; honest = null; $("#verdict").textContent = "The original line is back."; $("#verdict").className = ""; }
  else {
    honest = log;
    log = log.map((e) => (e.kind === "failed" ? { ...e, kind: "passed", right: 4 } : e));
    $("#verdict").textContent = "Done: a failed test now reads as passed. Check the log to see if it notices.";
    $("#verdict").className = "";
  }
  drawBoard(); drawLog();
};
$("#save").onclick = () => {
  const url = URL.createObjectURL(new Blob(["﻿" + csv(log)], { type: "text/csv" }));
  el("a", { href: url, download: "gate-4-training-log.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("#reset").onclick = async () => {
  log = await seed(); queue = []; signal = false; honest = null; open = null; badLine = 0;
  phone = { step: "pick", badge: "4417", lang: "en", i: 0, answers: [], result: null, id: null };
  $("#verdict").textContent = "";
  changed(); drawPhone();
};

/* ---- phone ---- */
function record(result) {
  const event = { id: crypto.randomUUID(), at: Date.now(), kind: result.passed ? "passed" : "failed", badge: phone.badge, course: "induction", right: result.right, of: result.of, language: phone.lang, by: "Phone" };
  queue.push(event);
  phone.id = event.id;
  keep();
  return send();
}

let sending = false;
async function send() {
  if (!signal || sending || honest) return;
  sending = true;
  while (queue.length && signal) {
    log = (await append(log, queue[0])).log; // safe to repeat: the id is checked
    queue.shift();
  }
  sending = false;
  changed();
}

function drawSignal() {
  $("#bars").textContent = signal ? "Signal" : "No signal";
  $("#signal").textContent = signal ? "Turn signal off" : "Turn signal on";
  $("#signal").setAttribute("aria-pressed", String(signal));
}
$("#signal").onclick = async () => { signal = !signal; if (signal && honest) $("#tamper").click(); const had = queue.length; await send(); keep(); drawSignal(); drawPhone(); if (had && !queue.length && matchMedia("(max-width:960px)").matches) $(".board").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };

function drawPhone(focus) {
  const s = $("#screen"), show = (...kids) => s.replaceChildren(...kids.filter(Boolean)), w = WORDS[phone.lang], t = (o) => o[phone.lang];
  s.lang = phone.step === "pick" ? "en" : phone.lang;
  const next = (label, fn, props = {}) => el("button", { className: "go", textContent: label, onclick: fn, ...props });
  const go = (change) => { Object.assign(phone, change); drawPhone(true); };

  if (phone.step === "pick") {
    const select = el("select", { id: "me", onchange: (e) => (phone.badge = e.target.value) }, ...PEOPLE.map((p) => el("option", { value: p.badge, textContent: `${p.name}, ${p.badge}`, selected: p.badge === phone.badge })));
    const start = (lang) => () => go({ lang, step: "read", i: 0, answers: [], result: null });
    show(el("div", { className: "pick" }, el("h2", { textContent: "Site induction", tabIndex: -1, style: "margin-bottom:20px;font-size:30px" }),
      el("label", { htmlFor: "me", textContent: "Name and badge" }), select,
      el("div", { className: "two" }, next("English", start("en")), next("Español", start("es"), { lang: "es" }))),
      queue.length ? el("p", { className: "queue", textContent: `${queue.length} ${queue.length === 1 ? "record is" : "records are"} waiting for signal.` }) : null);
  } else if (phone.step === "read") {
    const l = LESSONS[phone.i], [title, text] = t(l);
    const sign = el("article", { className: "sign" });
    sign.innerHTML = `<h3 tabindex="-1"></h3><svg viewBox="0 0 140 96" aria-hidden="true">${l.art}</svg><p></p>`;
    sign.querySelector("h3").textContent = title;
    sign.querySelector("p").textContent = text;
    const end = phone.i === LESSONS.length - 1;
    show(sign, el("div", { className: "foot" }, el("span", { textContent: `${phone.i + 1} ${w.of} ${LESSONS.length}` }), next(end ? w.quiz : w.read, () => go(end ? { step: "ask", i: 0 } : { i: phone.i + 1 }))));
  } else if (phone.step === "ask") {
    const q = t(QUESTIONS[phone.i]), end = phone.i === QUESTIONS.length - 1;
    const button = next(end ? w.last : w.check, async () => {
      const answers = [...phone.answers, Number(s.querySelector("input:checked").value)];
      if (!end) return go({ answers, i: phone.i + 1 });
      const result = mark(QUESTIONS, answers);
      button.disabled = true;
      if (!result.passed) await record(result);
      go({ answers, result, step: result.passed ? "sign" : "done" });
    }, { disabled: true });
    button.style.opacity = ".45";
    show(el("fieldset", {}, el("legend", {}, el("h3", { className: "ask", textContent: q.ask, tabIndex: -1 })),
      ...q.options.map((o, i) => el("label", { className: "opt" }, el("input", { type: "radio", name: "a", value: i, onchange: () => { button.disabled = false; button.style.opacity = ""; } }), o))),
      el("div", { className: "foot" }, el("span", { textContent: `${phone.i + 1} ${w.of} ${QUESTIONS.length}` }), button));
  } else {
    const r = phone.result, waiting = queue.some((e) => e.id === phone.id);
    const critical = QUESTIONS.some((q, i) => q.critical && phone.answers[i] !== q.answer);
    const head = el("div", { className: `res ${r.passed ? "y" : "n"}` }, el("h3", { textContent: r.passed ? w.pass : w.fail, tabIndex: -1 }), el("p", { textContent: `${w.score(r.right, r.of)}${r.passed ? "" : ` ${critical ? w.why : w.low}`}` }));
    const body = phone.step === "sign"
      ? next(w.sign(who(phone.badge)), async (e) => { e.target.disabled = true; await record(r); go({ step: "done" }); })
      : el("p", { className: "state", role: "status", textContent: waiting ? w.saved : w.sent });
    show(head, body, phone.step === "done" ? el("div", { className: "foot" }, el("span"), el("button", { textContent: r.passed ? "OK" : w.again, onclick: () => go(r.passed ? { step: "pick", id: null } : { step: "read", i: 0, answers: [] }) })) : null);
  }
  if (focus) s.querySelector('[tabindex="-1"]')?.focus({ preventScroll: true });
}

function changed() { badLine = 0; keep(); drawBoard(); drawLog(); drawSignal(); }

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved?.log?.length) ({ log, queue, signal } = saved);
} catch { /* start fresh */ }
if (!log.length) log = await seed();
changed();
drawPhone();
await send();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
