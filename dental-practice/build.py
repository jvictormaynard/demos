"""Writes the four pages. Header and footer are written once here. Run: python3 build.py"""
from pathlib import Path
import math
HERE = Path(__file__).parent
NAV = [("index.html#treatments", "Treatments"), ("index.html#times", "Opening times"), ("index.html#team", "Our team"), ("contact.html", "Ask for an appointment")]

def arch():
    """The upper arch of a dental chart, back teeth at the sides and front teeth in the middle."""
    w = [66, 70, 74, 54, 52, 56, 50, 62]                       # molars to front tooth, one side
    out, x = [], 1120 / 2 - sum(w) - 45
    for i, tw in enumerate(w + w[::-1]):
        k = i if i < 8 else 15 - i
        top = 14 + (7 - k) ** 2 * 1.5
        h = 78 if k > 4 else 66
        r = tw * (.30 if k > 4 else .22)
        out.append(f'<path d="M{x:.0f} 160V{top + r:.0f}q0-{r:.0f} {r:.0f}-{r:.0f}h{tw - 2 * r:.0f}q{r:.0f} 0 {r:.0f} {r:.0f}V160z"/>')
        x += tw + 6
    return f'<svg class="arch" viewBox="0 0 1120 120" aria-hidden="true">{"".join(out)}</svg>'

def page(file, title, desc, body, cls=""):
    nav = "".join(f'<a href="{h}"{" aria-current=page" if h == file else ""}>{t}</a>' for h, t in NAV)
    (HERE / file).write_text(f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>{title}</title><meta name="description" content="{desc}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23c43f4c'/%3E%3Cpath d='M8 25V13q0-6 8-6t8 6v12z' fill='white'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>
<div class="example"><div class="in">Example site by João Victor Maynard. This practice isn't real. <a href="edit.html">See how staff change it</a></div></div>
<div class="notice" data-notice hidden><div class="in"></div></div>
<header><div class="in"><a class="name" href="index.html">Wrenfold Dental Practice</a><nav aria-label="Main">{nav}</nav></div></header>
<main id="main"{f' class="{cls}"' if cls else ""}>
{body}
</main>
<footer><div class="in">
<p>Wrenfold Dental Practice, 12 Example Street, Wrenfold. <a data-tel="Phone "></a></p>
<p>On a real site this is where the practice shows what the General Dental Council asks for: names and registration numbers, the complaints procedure and the date the page was last updated.</p>
<p>Last updated 26 December 2026. <a href="../">More examples</a></p>
</div></footer>
<script src="app.js"></script>
</body></html>
""", encoding="utf-8")

page("index.html", "Wrenfold Dental Practice", "Example website for a small NHS and private dental practice.", f"""
<div class="hero"><div class="in">
<div><h1>Your family dentist in Wrenfold</h1><p class="lead">NHS and private dentistry for adults and children. Tell us what you need and we'll show you what to do next.</p></div>
<div class="need"><h2>What do you need today?</h2><ul>
<li><button type="button" aria-expanded="false" aria-controls="a1">I'm in pain</button><div class="ans" id="a1" hidden>
<div data-open="yes" hidden><p>We're open. Call now and ask for an urgent appointment.</p><a class="btn" data-tel="Call "></a></div>
<div data-open="no" hidden><p>We're closed at the moment. NHS 111 can find you an urgent dentist, day or night.</p><a class="btn" href="tel:111">Call 111</a></div>
<p class="ae"><b>Go to A&amp;E</b> if you have heavy bleeding that won't stop, or swelling in your mouth or neck that makes it hard to breathe, swallow or speak.</p></div></li>
<li><button type="button" aria-expanded="false" aria-controls="a2">I'd like a check-up</button><div class="ans" id="a2" hidden><p>Send a request and we'll offer you a time. Tell us if mornings or afternoons suit you.</p><a class="btn" href="contact.html">Ask for an appointment</a></div></li>
<li><button type="button" aria-expanded="false" aria-controls="a3">I'm not a patient yet</button><div class="ans" id="a3" hidden><p>You're welcome to join us. Children can be seen on the NHS. For adults, ask us about NHS places first, because they change.</p><a class="btn" href="contact.html">Ask about joining</a></div></li>
</ul></div>
</div>{arch()}</div>
<section class="s" id="treatments"><div class="in two">
<div><h2>Treatments</h2><p>We'll tell you what it costs before we start, and whether the NHS covers it.</p></div>
<ul class="treat">
<li><a href="root-canal.html"><b>Root canal treatment</b><small>Saves a tooth that's infected inside</small><i>NHS and private</i></a></li>
<li><span class="row"><b>Check-ups</b><small>Teeth, gums and mouth, with advice for home</small><i>NHS and private</i></span></li>
<li><span class="row"><b>Fillings and crowns</b><small>Repairs a tooth that's decayed or broken</small><i>NHS and private</i></span></li>
<li><span class="row"><b>Gum treatment</b><small>For gums that bleed or feel sore</small><i>NHS and private</i></span></li>
<li><span class="row"><b>Tooth whitening</b><small>Prescribed by a dentist, done at home</small><i>Private</i></span></li>
</ul></div></section>
<section class="s dark" id="times"><div class="in">
<div><h2>Opening times</h2><p data-status aria-live="polite"></p><table data-hours aria-label="Opening times"></table></div>
<div><h2>Find us</h2><p>12 Example Street, Wrenfold</p><p><a data-tel=""></a></p><p>There's a step-free door at the side and an accessible toilet. Street parking is free for an hour, and the bus stops outside.</p><p>Do you need an interpreter, large print or a longer appointment? Tell us when you book.</p></div>
</div></section>
<section class="s" id="team"><div class="in"><h2 style="padding-bottom:26px">Our team</h2><ul class="team">
<li><h3>Dr Priya Nandakumar</h3><p>Dentist and practice owner. Looks after many of our nervous patients.</p></li>
<li><h3>Dr Owen Pritchard</h3><p>Dentist. Root canal treatment and crowns.</p></li>
<li><h3>Leanne Marsh</h3><p>Dental hygienist. Gum care and help with cleaning at home.</p></li>
</ul></div></section>""")

page("root-canal.html", "Root canal treatment, Wrenfold Dental Practice", "What root canal treatment is, what happens and what it costs.", """<div class="in">
<h1>Root canal treatment</h1><p class="lead">It treats an infection inside a tooth, so you can often keep the tooth instead of having it taken out.</p>
<h2>Why you might need it</h2><p>Pain when you bite, pain with hot or cold drinks, a loose tooth or swelling near it. Sometimes there's no pain at all and we see it on an X-ray.</p>
<h2>What happens</h2><ol class="steps"><li>We numb the area. It usually feels much like having a filling.</li><li>We clean out the infection inside the tooth.</li><li>We fill and seal it. Many back teeth need a crown afterwards.</li></ol><p>It may take more than one visit.</p>
<h2>Afterwards</h2><p>The tooth can feel tender for a few days. Call us if the pain gets worse or your face swells.</p>
<h2>What it costs</h2><p>Root canal treatment is available on the NHS when you need it. The charge is set nationally and changes each April, so we link to the <a href="https://www.nhs.uk/nhs-services/dentists/how-much-nhs-dental-treatment-costs/">current NHS charges</a> instead of copying a price that goes out of date.</p>
<div class="box"><h3>Worried about it?</h3><p style="padding:6px 0 16px">Lots of people are. Tell us when you book and we'll take more time.</p><a class="btn" href="contact.html?about=root-canal">Ask for an appointment</a></div>
<p style="padding-top:30px;color:var(--soft);font-size:16px">Example text. On a real site, the dentist writes or approves every page about treatment.</p></div>""", "page")

page("contact.html", "Ask for an appointment, Wrenfold Dental Practice", "Ask for an appointment or about joining the practice.", """<div class="in">
<div id="ask"><h1>Ask for an appointment</h1><p class="lead">We reply on the next working day. In pain now? <a data-tel="Call "></a>, or NHS 111 when we're closed.</p>
<form id="f" novalidate>
<fieldset class="pick"><legend>What is it about?</legend>
<label><input type="radio" name="about" value="A check-up" checked> A check-up</label><label><input type="radio" name="about" value="A treatment"> A treatment</label><label><input type="radio" name="about" value="Joining the practice"> Joining the practice</label></fieldset>
<div><label for="n">Your name</label><input id="n" name="name" autocomplete="name" required></div>
<div><label for="c">Phone or email<small>We'll use it to answer this request</small></label><input id="c" name="contact" required></div>
<fieldset class="pick"><legend>When suits you?</legend><label><input type="checkbox" name="when" value="Mornings"> Mornings</label><label><input type="checkbox" name="when" value="Afternoons"> Afternoons</label></fieldset>
<div><label for="m">Anything we should know? <small>For example, that you're nervous or need step-free access. Please leave out medical details, we'll ask for those in person.</small></label><textarea id="m" name="note" rows="4"></textarea></div>
<div><button class="btn">Send request</button></div>
</form></div>
<div id="done" tabindex="-1" hidden><h1>That's all we'd need</h1><p class="lead">This is an example, so nothing was sent or saved. On a real site the practice would get:</p><div class="box"><dl id="sum"></dl></div><p style="padding-top:24px"><a href="index.html">Back to the home page</a></p></div>
</div>
<script>
if (new URLSearchParams(location.search).get("about")) document.querySelector('[value="A treatment"]').checked = true;
const f = document.getElementById("f");
f.addEventListener("submit", (e) => {
  e.preventDefault();
  f.querySelectorAll(".err").forEach((x) => x.remove());
  const ok = { n: (v) => v ? "" : "Please add your name.", c: (v) => /^\\S+@\\S+\\.\\S+$/.test(v) || v.replace(/\\D/g, "").length >= 10 ? "" : "Please add a full phone number or an email address." };
  let first;
  for (const id in ok) {
    const i = document.getElementById(id), msg = ok[id](i.value.trim());
    i.setAttribute("aria-invalid", !!msg); i.removeAttribute("aria-describedby");
    if (msg) { i.insertAdjacentHTML("afterend", `<p class="err" id="${id}-e">${msg}</p>`); i.setAttribute("aria-describedby", id + "-e"); first ??= i; }
  }
  if (first) return first.focus();
  const d = new FormData(f), rows = [["About", d.get("about")], ["Name", d.get("name")], ["Contact", d.get("contact")], ["Best time", d.getAll("when").join(" or ") || "Any time"], ["Note", d.get("note") || "None"]];
  const dl = document.getElementById("sum"); dl.textContent = "";
  for (const [k, v] of rows) { const p = document.createElement("div"), b = document.createElement("b"); b.textContent = k + ": "; p.append(b, v); dl.append(p); }
  document.getElementById("ask").hidden = true; const done = document.getElementById("done"); done.hidden = false; done.focus(); scrollTo(0, 0);
});
</script>""", "page")

page("edit.html", "Change the site, Wrenfold Dental Practice", "How practice staff change the notice and opening times.", """<div class="in"><h1>Change the site yourself</h1><p class="lead" style="padding-bottom:30px">Staff can post a notice or change the opening times without calling a developer. Try it: your changes show on every page, only in this browser.</p>
<div class="edit"><form id="e"><div><label for="no">Notice at the top<small>Leave it empty to hide it</small></label><textarea id="no" rows="3" maxlength="140"></textarea></div><div><label for="ph">Phone</label><input id="ph"></div><div><button class="btn">Save</button> <button class="btn line" type="button" id="r">Undo my changes</button><p id="ok" role="status" style="padding-top:12px;font-weight:700;color:var(--ok)"></p></div></form>
<div><label style="padding-bottom:10px">Opening times<small>Like 9:00-13:00, 14:00-17:30, or Closed</small></label><div id="hs"></div></div></div>
<div class="box"><h3>On your real site</h3><p style="padding-top:6px">Editing is behind a login, each person has their own account, and you can go back to an earlier version.</p></div></div>
<script>
addEventListener("DOMContentLoaded", () => {
  const $ = (i) => document.getElementById(i);
  const fill = () => { const d = details(); $("no").value = d.notice; $("ph").value = d.phone; $("hs").innerHTML = Object.entries(d.hours).map(([k, v]) => `<div class="row"><label for="h-${k}">${k}</label><input id="h-${k}" data-day="${k}" form="e" value="${esc(v)}"></div>`).join(""); };
  const keep = (v) => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); return true; } catch { return false; } };
  fill();
  $("e").addEventListener("submit", (ev) => {
    ev.preventDefault(); let bad;
    const hours = {}; document.querySelectorAll("[data-day]").forEach((i) => { const v = i.value.trim(), ok = /^closed$/i.test(v) || (/^\\d{1,2}:\\d{2}\\s*-\\s*\\d{1,2}:\\d{2}(\\s*,\\s*\\d{1,2}:\\d{2}\\s*-\\s*\\d{1,2}:\\d{2})*$/.test(v) && spans(v).every(([a, b]) => mins(a) < mins(b) && mins(b) <= 1440)); i.setAttribute("aria-invalid", !ok); if (!ok) bad ??= i; hours[i.dataset.day] = v; });
    if (bad) { $("ok").textContent = `Check ${bad.dataset.day}. Write it like 9:00-13:00, or Closed.`; return bad.focus(); }
    const d = { notice: $("no").value, phone: $("ph").value, hours };
    $("ok").textContent = keep(d) ? "Saved. The change is on every page." : "This browser doesn't let the page save, so nothing changed."; paint();
  });
  $("r").addEventListener("click", () => { keep(null); fill(); paint(); $("ok").textContent = "Back to how it was."; });
});
</script>""", "page wide")
