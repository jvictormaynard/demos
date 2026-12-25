"""Fill a Word template from an Excel workbook, without touching the template's design.

The work happens on the Word file's own XML. Only word/document.xml and
word/numbering.xml change; every other part is copied byte for byte.

    python guide.py workbook.xlsx template.docx out.docx 1-8
"""
import copy, hashlib, io, json, re, sys, zipfile
from lxml import etree

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
S = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
WP = "{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}"
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"
PARSER = etree.XMLParser(resolve_entities=False, no_network=True)
FIELD = re.compile(r"\{\{\s*([^{}]+?)\s*\}\}")
CHANGED = {"word/document.xml", "word/numbering.xml"}
MAX_BYTES = 30_000_000

# Fonts that ship with Word and have the letters. (start, end, font, right to left)
SCRIPTS = [
    (0x0590, 0x05FF, "Arial", True), (0x0600, 0x06FF, "Arial", True),
    (0x10A0, 0x10FF, "Sylfaen", False), (0x1200, 0x139F, "Ebrima", False),
    (0x0900, 0x097F, "Nirmala UI", False), (0x3040, 0x30FF, "Yu Gothic", False),
    (0x4E00, 0x9FFF, "Microsoft YaHei", False),
]


def w(tag):
    return f"{{{W}}}{tag}"


def key(name):
    return re.sub(r"\W+", "_", str(name).strip().lower()).strip("_")


# ---------- reading ----------

def unzip(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if sum(i.file_size for i in z.infolist()) > MAX_BYTES:
            raise ValueError("The file is too big once opened.")
        return {i.filename: z.read(i) for i in z.infolist() if not i.is_dir()}


def column(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_workbook(data):
    """Each sheet becomes {"columns": [...], "rows": [{"_row": 2, "Day": "1", ...}]}."""
    files = unzip(data)
    shared = []
    if "xl/sharedStrings.xml" in files:
        for si in etree.fromstring(files["xl/sharedStrings.xml"], PARSER):
            shared.append("".join(t.text or "" for t in si.iter(S + "t")))
    links = {r.get("Id"): r.get("Target") for r in etree.fromstring(files["xl/_rels/workbook.xml.rels"], PARSER)}
    sheets = {}
    for sheet in etree.fromstring(files["xl/workbook.xml"], PARSER).iter(S + "sheet"):
        target = links[sheet.get(R + "id")]
        path = target.lstrip("/") if target.startswith("/") else "xl/" + target
        columns, rows = {}, []
        for row in etree.fromstring(files[path], PARSER).iter(S + "row"):
            cells = {}
            for c in row.iter(S + "c"):
                v = c.find(S + "v")
                if c.get("t") == "s":
                    text = shared[int(v.text)]
                elif c.get("t") == "inlineStr":
                    text = "".join(t.text or "" for t in c.iter(S + "t"))
                else:
                    text = (v.text or "") if v is not None else ""
                    if re.fullmatch(r"-?\d+\.0+", text):
                        text = text.split(".")[0]
                cells[column(c.get("r"))] = text.strip()
            if not columns:
                columns = {i: t for i, t in cells.items() if t}
            elif any(cells.values()):
                rows.append({"_row": int(row.get("r")), **{t: cells.get(i, "") for i, t in columns.items()}})
        sheets[sheet.get("name")] = {"columns": list(columns.values()), "rows": rows}
    for name in ("Days", "Steps", "Rules"):
        if name not in sheets:
            raise ValueError(f"The workbook has no sheet called {name}.")
    return sheets


# ---------- rules ----------

def matches(value, test):
    test = test.strip()
    m = re.match(r"(>=|<=|>|<)\s*(-?[\d.]+)$", test)
    if m:
        try:
            a, b = float(value), float(m.group(2))
        except ValueError:
            return False
        return {">": a > b, "<": a < b, ">=": a >= b, "<=": a <= b}[m.group(1)]
    if test.lower() == "empty":
        return value == ""
    return value.strip().lower() == test.lower()


def apply_rules(fields, rules, issues):
    used = []
    for rule in rules:
        when, target = key(rule.get("When", "")), key(rule.get("Set", ""))
        if not when or not target:
            continue
        if when not in fields:
            issue(issues, "error", f"Rules row {rule['_row']}", f"There is no column called {rule['When']}.")
            continue
        if matches(fields[when], rule.get("Is", "")):
            fields[target] = FIELD.sub(lambda m: fields.get(key(m.group(1)), ""), rule.get("To", ""))
            used.append(rule["_row"])
    return used


def issue(issues, level, where, text):
    item = {"level": level, "where": where, "text": text}
    if item not in issues:
        issues.append(item)


# ---------- Word ----------

def pieces(text):
    """Split text where the alphabet changes, so each part gets a font that has the letters."""
    out = []
    for ch in text:
        kind = next(((f, r) for a, b, f, r in SCRIPTS if a <= ord(ch) <= b), None)
        if ch == " " and out:
            kind = out[-1][0]
        if out and out[-1][0] == kind:
            out[-1][1] += ch
        else:
            out.append([kind, ch])
    return out


def text_run(model, text, kind=None, missing=False):
    run = etree.Element(w("r"))
    props = model.find(w("rPr"))
    props = copy.deepcopy(props) if props is not None else etree.Element(w("rPr"))
    if kind:
        font, rtl = kind
        fonts = props.find(w("rFonts"))
        if fonts is None:
            fonts = etree.Element(w("rFonts"))
            style = props.find(w("rStyle"))
            props.insert(0 if style is None else 1, fonts)
        for a in list(fonts.attrib):
            del fonts.attrib[a]
        for a in ("ascii", "hAnsi", "eastAsia", "cs"):
            fonts.set(w(a), font)
        size = props.find(w("sz"))
        if size is not None and props.find(w("szCs")) is None:  # Word sizes some alphabets separately
            put(props, "szCs").set(w("val"), size.get(w("val")))
        if rtl:
            put(props, "rtl")
    if missing:
        for old in props.findall(w("highlight")):
            props.remove(old)
        put(props, "highlight").set(w("val"), "yellow")
    if len(props):
        run.append(props)
    t = etree.SubElement(run, w("t"))
    t.text = text
    t.set(XML_SPACE, "preserve")
    return run


# Word refuses run properties in the wrong order, so new ones go in their place.
ORDER = ("rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid "
         "vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs "
         "em lang eastAsianLayout specVanish oMath").split()


def put(props, tag):
    el = etree.Element(w(tag))
    place = ORDER.index(tag)
    for i, child in enumerate(props):
        name = etree.QName(child).localname
        if name in ORDER and ORDER.index(name) > place:
            props.insert(i, el)
            return el
    props.append(el)
    return el


def split_runs(p):
    """One content element per run, so a placeholder never shares a run with a tab or a picture."""
    for run in list(p.iter(w("r"))):
        content = [c for c in run if c.tag != w("rPr")]
        if len(content) < 2:
            continue
        props, at = run.find(w("rPr")), run
        for c in content[1:]:
            new = etree.Element(w("r"))
            if props is not None:
                new.append(copy.deepcopy(props))
            new.append(c)
            at.addnext(new)
            at = new


def paragraph_text(p):
    return "".join(t.text or "" for t in p.iter(w("t")))


def fill_paragraph(p, lookup):
    """Word often breaks {{oven}} over several runs. Find it in the joined text, then write
    the value with the formatting of the run where it starts."""
    if "{{" not in paragraph_text(p):
        return
    split_runs(p)
    while True:
        nodes = [t for t in p.iter(w("t"))]
        joined = "".join(t.text or "" for t in nodes)
        m = FIELD.search(joined)
        if not m:
            return
        at, first, last = 0, None, None
        for t in nodes:
            end = at + len(t.text or "")
            if first is None and m.start() < end:
                first = (t, m.start() - at)
            if last is None and m.end() <= end:
                last = (t, m.end() - at)
                break
            at = end
        value, missing = lookup(m.group(1))
        run = first[0].getparent()
        before, after = first[0].text[:first[1]], last[0].text[last[1]:]
        new = [text_run(run, before)] if before else []
        new += [text_run(run, part, kind, missing) for kind, part in pieces(value)]
        if last[0] is first[0]:
            if after:
                new.append(text_run(run, after))
        else:
            last[0].text = after
            last[0].set(XML_SPACE, "preserve")
            inside = nodes[nodes.index(first[0]) + 1:nodes.index(last[0])]
            for t in inside:
                t.getparent().getparent().remove(t.getparent())
            if not after:
                last[0].getparent().getparent().remove(last[0].getparent())
        for r in reversed(new):
            run.addnext(r)
        run.getparent().remove(run)


def fill(block, lookup, lists):
    """Fill every paragraph under block. A paragraph or table row that uses {{step.x}} repeats for each step."""
    holder = etree.Element("holder")
    for el in block:
        holder.append(el)
    for name, items in lists.items():
        mark = re.compile(r"\{\{\s*" + name + r"\.")
        for p in [p for p in holder.iter(w("p")) if mark.search(paragraph_text(p))]:
            unit = next((a for a in p.iterancestors(w("tr"))), p)
            if unit.getparent() is None or unit.get("done"):
                continue
            for item in items:
                new = copy.deepcopy(unit)
                new.set("done", "1")
                for q in ([new] if new.tag == w("p") else list(new.iter(w("p")))):
                    fill_paragraph(q, lambda f, item=item: lookup(f, name, item))
                unit.addprevious(new)
            unit.getparent().remove(unit)
    for p in list(holder.iter(w("p"))):
        optional = re.match(r"\s*\{\{\?\s*([^{}]+?)\s*\}\}", paragraph_text(p))
        if optional and not lookup("?" + optional.group(1))[0]:
            cell = p.getparent()
            if cell.tag == w("tc") and len(cell.findall(w("p"))) == 1:
                for child in list(p):  # Word needs one paragraph in every cell
                    if child.tag != w("pPr"):
                        p.remove(child)
            else:
                cell.remove(p)
        else:
            fill_paragraph(p, lambda f: ("", False) if f.startswith("?") else lookup(f))
    for el in holder.iter():
        if el.get("done"):
            del el.attrib["done"]
    return list(holder)


def blocks(body):
    """Cut the template at its {{#name}} and {{/name}} paragraphs."""
    front, layouts, current = [], {}, None
    for el in [c for c in body if c.tag != w("sectPr")]:
        text = paragraph_text(el).strip() if el.tag == w("p") else ""
        start, end = re.fullmatch(r"\{\{#\s*(.+?)\s*\}\}", text), re.fullmatch(r"\{\{/\s*(.+?)\s*\}\}", text)
        if start:
            current = key(start.group(1))
            layouts[current] = []
        elif end:
            current = None
        else:
            (front if current is None else layouts[current]).append(el)
    return front, layouts


class Numbering:
    """A list that starts again at 1 on each day needs its own numbering entry in Word."""

    def __init__(self, data, styles):
        self.root = etree.fromstring(data, PARSER) if data else None
        self.by_style = {}  # the list can be set on the style and not on the paragraph
        for style in etree.fromstring(styles, PARSER).iter(w("style")) if styles else ():
            num = style.find(f"{w('pPr')}/{w('numPr')}/{w('numId')}")
            if num is not None:
                self.by_style[style.get(w("styleId"))] = num.get(w("val"))

    def spell_out(self, block):
        for p in (p for el in block for p in el.iter(w("p"))):
            style = p.find(f"{w('pPr')}/{w('pStyle')}")
            if style is None or p.find(f"{w('pPr')}/{w('numPr')}") is not None:
                continue
            number = self.by_style.get(style.get(w("val")))
            if number:
                props = etree.Element(w("numPr"))
                etree.SubElement(props, w("ilvl")).set(w("val"), "0")
                etree.SubElement(props, w("numId")).set(w("val"), number)
                after = style
                for el in style.itersiblings():  # the few properties Word wants before numPr
                    if etree.QName(el).localname in ("keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl"):
                        after = el
                after.addnext(props)

    def restart(self, block):
        if self.root is None:
            return
        self.spell_out(block)
        fresh = {}
        for el in block:
            for num in el.iter(w("numId")):
                old = num.get(w("val"))
                if old == "0":
                    continue
                if old not in fresh:
                    source = next((n for n in self.root.iter(w("num")) if n.get(w("numId")) == old), None)
                    if source is None:
                        continue
                    all_nums = self.root.findall(w("num"))
                    new = etree.Element(w("num"))
                    new.set(w("numId"), str(max(int(n.get(w("numId"))) for n in all_nums) + 1))
                    ref = etree.SubElement(new, w("abstractNumId"))
                    ref.set(w("val"), source.find(w("abstractNumId")).get(w("val")))
                    level = etree.SubElement(new, w("lvlOverride"))
                    level.set(w("ilvl"), "0")
                    etree.SubElement(level, w("startOverride")).set(w("val"), "1")
                    all_nums[-1].addnext(new)
                    fresh[old] = new.get(w("numId"))
                num.set(w("val"), fresh[old])

    def bytes(self):
        return etree.tostring(self.root, xml_declaration=True, encoding="UTF-8", standalone=True)


def page_break():
    p = etree.Element(w("p"))
    etree.SubElement(etree.SubElement(p, w("r")), w("br")).set(w("type"), "page")
    return p


# ---------- the whole thing ----------

def fingerprint(row):
    text = json.dumps({k: v for k, v in row.items() if k != "_row"}, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()[:8]


def build(book, template, first, last):
    """Return (docx bytes, report)."""
    files, issues, made = unzip(template), [], []
    if "word/document.xml" not in files:
        raise ValueError("The template is not a Word .docx file.")
    doc = etree.fromstring(files["word/document.xml"], PARSER)
    body = doc.find(w("body"))
    front, layouts = blocks(body)
    if not layouts:
        raise ValueError("The template has no {{#day}} ... {{/day}} block.")
    numbering = Numbering(files.get("word/numbering.xml"), files.get("word/styles.xml"))
    known = {key(c) for c in book["Days"]["columns"]} | {key(r.get("Set", "")) for r in book["Rules"]["rows"]}

    by_day = {}
    for row in book["Days"]["rows"]:
        number = row.get("Day", "")
        if not number.isdigit():
            issue(issues, "error", f"Days row {row['_row']}", "The day is not a whole number, so the row was left out.")
        elif int(number) in by_day:
            issue(issues, "error", f"Days row {row['_row']}", f"Day {number} is already on row {by_day[int(number)]['_row']}. This row was left out.")
        else:
            by_day[int(number)] = row

    days = []
    for number in range(first, last + 1):
        row = by_day.get(number)
        if row is None:
            issue(issues, "error", "Days", f"Day {number} is missing from the workbook.")
            continue
        fields = {key(k): v for k, v in row.items() if k != "_row"}
        fields.setdefault("layout", next(iter(layouts)))
        used = apply_rules(fields, book["Rules"]["rows"], issues)
        steps = [s for s in book["Steps"]["rows"] if s.get("Day") == str(number)]
        mark = fingerprint({**row, **{f"step{i}": fingerprint(s) for i, s in enumerate(steps)},
                            **{f"rule{r['_row']}": fingerprint(r) for r in book["Rules"]["rows"] if r["_row"] in used}})
        fields["source"] = f"Days row {row['_row']}, version {mark}"
        if key(fields["layout"]) not in layouts:
            issue(issues, "error", f"Days row {row['_row']}", f"The template has no layout called {fields['layout']}.")
            continue
        days.append((number, row, fields, steps, used, mark))

    overall = {"range": f"Day {first}" if first == last else f"Days {first} to {last}", "count": str(len(days))}

    def lookup_for(fields, where, day=None):
        def lookup(field, group=None, item=None):
            if field.startswith("?"):
                return fields.get(key(field[1:]), ""), False
            if group and field.startswith(group + "."):
                name = key(field.split(".", 1)[1])
                source, place = item, item.get("_where", where)
            else:
                name, source, place = key(field), fields, where
            value = source.get(name, "")
            if value:
                return value, False
            label = f"Day {day}, " if day else ""
            if name in source or name in known:
                issue(issues, "warning", place, f"{label}{name.replace('_', ' ')} is empty. The gap is marked in yellow in the guide.")
            else:
                issue(issues, "error", place, f"The template asks for {{{{{field}}}}} and the workbook has no such column.")
            return f"[{name}?]", True
        return lookup

    contents = [{**f, "_where": f"Days row {r['_row']}"} for _, r, f, _, _, _ in days]
    out = fill([copy.deepcopy(e) for e in front], lookup_for(overall, "Template, first page"), {"each": contents})
    for i, (number, row, fields, steps, used, mark) in enumerate(days):
        if i or front:
            out.append(page_break())
        block = [copy.deepcopy(e) for e in layouts[key(fields["layout"])]]
        wants_steps = any("{{step." in paragraph_text(p).replace(" ", "") for e in block for p in e.iter(w("p")))
        if wants_steps and not steps:
            issue(issues, "error", "Steps", f"Day {number} has no steps.")
        items = [{**{key(k): v for k, v in s.items() if k != "_row"}, "_where": f"Steps row {s['_row']}"} for s in steps]
        block = fill(block, lookup_for(fields, f"Days row {row['_row']}", number), {"step": items})
        numbering.restart(block)
        out += block
        made.append({"day": number, "title": fields.get("bread") or fields.get("title", ""), "layout": fields["layout"],
                     "row": row["_row"], "steps": len(steps) if wants_steps else 0, "rules": used, "version": mark})

    section = body.find(w("sectPr"))
    for el in list(body):
        body.remove(el)
    for el in out:
        body.append(el)
    if section is not None:
        body.append(section)
    for i, pic in enumerate(body.iter(WP + "docPr"), 1):
        pic.set("id", str(i))
    left = FIELD.findall("\n".join(paragraph_text(p) for p in body.iter(w("p"))))
    if left:
        issue(issues, "error", "Guide", f"{len(left)} placeholders were not filled.")

    result = dict(files)
    result["word/document.xml"] = etree.tostring(doc, xml_declaration=True, encoding="UTF-8", standalone=True)
    if numbering.root is not None:
        result["word/numbering.xml"] = numbering.bytes()
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in result.items():
            z.writestr(name, data)
    data = buffer.getvalue()

    # Read the finished file back, instead of trusting what was meant to be written.
    again = unzip(data)
    same = [n for n in files if n not in CHANGED and again.get(n) == files[n]]
    different = [n for n in files if n not in CHANGED and again.get(n) != files[n]]
    for n in different:
        issue(issues, "error", n, "This part of the template changed.")
    issues.sort(key=lambda i: i["level"] != "error")
    return data, {"days": made, "issues": issues, "asked": last - first + 1, "unchanged": len(same), "parts": len(same) + len(different)}


if __name__ == "__main__":
    book_path, template_path, out_path, span = sys.argv[1:5]
    a, _, b = span.partition("-")
    with open(book_path, "rb") as f:
        workbook = read_workbook(f.read())
    with open(template_path, "rb") as f:
        docx, report = build(workbook, f.read(), int(a), int(b or a))
    with open(out_path, "wb") as f:
        f.write(docx)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(any(i["level"] == "error" for i in report["issues"]))
