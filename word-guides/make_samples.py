"""Write the sample template and workbook. Needs python-docx, openpyxl and Pillow."""
import io
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
from PIL import Image, ImageDraw

RYE, CRUST, FLOUR = RGBColor(0x2B, 0x3A, 0x32), RGBColor(0xA8, 0x4B, 0x1E), "F1EBDD"


def wheat():
    im = Image.new("RGBA", (640, 160), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.line((20, 80, 610, 80), fill="#A84B1E", width=5)
    for x in range(180, 600, 42):
        for sign in (-1, 1):
            grain = Image.new("RGBA", (70, 34), (0, 0, 0, 0))
            ImageDraw.Draw(grain).ellipse((3, 5, 66, 28), fill="#C98A3A")
            grain = grain.rotate(30 * -sign, expand=True)
            im.alpha_composite(grain, (x - 20, 80 - 58 if sign < 0 else 80 + 4))
    out = io.BytesIO()
    im.save(out, "PNG")
    out.seek(0)
    return out


def shade(el, fill):
    s = OxmlElement("w:shd")
    for k, v in (("val", "clear"), ("color", "auto"), ("fill", fill)):
        s.set(qn("w:" + k), v)
    el.append(s)


def scattered(p, *parts):
    """A placeholder in several runs, the way Word leaves it after someone edits the text."""
    for text, bold in parts:
        p.add_run(text).bold = bold
    return p


doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin = sec.right_margin = Cm(2.4)
sec.top_margin, sec.bottom_margin = Cm(2.6), Cm(2.2)
st = doc.styles
st["Normal"].font.name, st["Normal"].font.size = "Calibri", Pt(11.5)
st["Normal"].paragraph_format.space_after = Pt(6)
for name, size, colour in (("Title", 34, RYE), ("Heading 1", 26, RYE), ("Heading 2", 14, CRUST)):
    s = st[name]
    s.font.name, s.font.size, s.font.bold, s.font.color.rgb = "Georgia", Pt(size), name != "Heading 2", colour
    tint = s.element.rPr.find(qn("w:color"))
    for a in [a for a in tint.attrib if "theme" in a]:
        del tint.attrib[a]
    fonts = s.element.rPr.rFonts
    for a in list(fonts.attrib):
        if "Theme" in a:
            del fonts.attrib[a]
    fonts.set(qn("w:ascii"), "Georgia"), fonts.set(qn("w:hAnsi"), "Georgia")
    link = s.element.find(qn("w:link"))
    if link is not None:
        s.element.remove(link)
fonts = st["Normal"].element.rPr.rFonts
for a in [a for a in fonts.attrib if "Theme" in a]:
    del fonts.attrib[a]
st["Heading 1"].paragraph_format.space_before = Pt(0)
st["Heading 2"].paragraph_format.space_before = Pt(16)
st["Heading 2"].paragraph_format.space_after = Pt(4)
border = st["Title"].element.pPr.find(qn("w:pBdr"))
if border is not None:
    st["Title"].element.pPr.remove(border)

head = sec.header.paragraphs[0]
head.add_run("Bread evenings").bold = True
head.add_run(", teacher's guide").font.color.rgb = CRUST
foot = sec.footer.paragraphs[0]
foot.add_run("Page ")
for kind, text in (("begin", None), (None, " PAGE "), ("end", None)):
    r = foot.add_run()
    el = OxmlElement("w:fldChar" if kind else "w:instrText")
    if kind:
        el.set(qn("w:fldCharType"), kind)
    else:
        el.text = text
    r._r.append(el)

doc.add_picture(wheat(), width=Cm(7))
doc.add_paragraph("Bread evenings", style="Title")
doc.add_paragraph("{{range}}, {{count}} evenings in this guide.")


def table(rows, cols, widths):
    t = doc.add_table(rows, cols)
    t.style = "Table Grid"
    b = OxmlElement("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement("w:" + side)
        on = side in ("top", "bottom", "insideH")
        for k, v in (("val", "single" if on else "nil"), ("sz", "4"), ("space", "0"), ("color", "C9BFA8")):
            e.set(qn("w:" + k), v)
        b.append(e)
    t._tbl.tblPr.append(b)
    for row in t.rows:
        for c, width in zip(row.cells, widths):
            c.width = Cm(width)
            c.paragraphs[0].paragraph_format.space_before = Pt(4)
            c.paragraphs[0].paragraph_format.space_after = Pt(4)
    return t


t = table(2, 3, (2.2, 7, 7))
for c, text in zip(t.rows[0].cells, ("Day", "Bread", "From")):
    c.paragraphs[0].add_run(text).bold = True
    shade(c._tc.get_or_add_tcPr(), FLOUR)
for c, text in zip(t.rows[1].cells, ("{{each.day}}", "{{each.bread}}", "{{each.place}}")):
    c.paragraphs[0].add_run(text)

doc.add_paragraph("{{#bake}}")
p = doc.add_paragraph()
r = p.add_run("Week {{week}}, day {{day}}")
r.font.color.rgb, r.bold = CRUST, True
doc.add_paragraph("{{bread}}", style="Heading 1")
p = doc.add_paragraph()
r = p.add_run("{{own name}}")
r.font.size, r.font.color.rgb = Pt(20), CRUST
p.add_run("   {{place}}")
t = table(2, 4, (4.05,) * 4)
for c, text in zip(t.rows[0].cells, ("Flour", "Rest", "Heat", "Cooking")):
    c.paragraphs[0].add_run(text).bold = True
    shade(c._tc.get_or_add_tcPr(), FLOUR)
cells = t.rows[1].cells
cells[0].paragraphs[0].add_run("{{flour}}")
scattered(cells[1].paragraphs[0], ("{{re", False), ("st", True), ("}} hours", False))
scattered(cells[2].paragraphs[0], ("{", False), ("{he", True), ("at}", True), ("} °C", None))
cells[3].paragraphs[0].add_run("{{cooking}} minutes")
doc.add_paragraph("Steps", style="Heading 2")
scattered(doc.add_paragraph(style="List Number"), ("{{step.", False), ("text", False), ("}}", False), (" ({{step.minutes}} min)", False))
doc.add_paragraph("Say to the group", style="Heading 2")
scattered(doc.add_paragraph(), ("{{op", False), ("ening}}", False))
p = doc.add_paragraph()
shade(p._p.get_or_add_pPr(), "FBE3D3")
p.add_run("{{?warning}}")
p.add_run("Before you start: ").bold = True
p.add_run("{{warning}}")
p = doc.add_paragraph()
r = p.add_run("{{source}}")
r.font.size, r.font.color.rgb = Pt(8.5), RGBColor(0x76, 0x6E, 0x5E)
doc.add_paragraph("{{/bake}}")

doc.add_paragraph("{{#review}}")
p = doc.add_paragraph()
r = p.add_run("Week {{week}}, day {{day}}")
r.font.color.rgb, r.bold = CRUST, True
doc.add_paragraph("{{bread}}", style="Heading 1")
doc.add_paragraph("{{opening}}")
t = table(2, 3, (9, 3.6, 3.6))
for c, text in zip(t.rows[0].cells, ("Can everyone do this?", "Yes", "Again")):
    c.paragraphs[0].add_run(text).bold = True
    shade(c._tc.get_or_add_tcPr(), FLOUR)
t.rows[1].cells[0].paragraphs[0].add_run("{{step.text}}")
for c in t.rows[1].cells[1:]:
    c.paragraphs[0].add_run("☐")
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(14)
r = p.add_run("{{source}}")
r.font.size, r.font.color.rgb = Pt(8.5), RGBColor(0x76, 0x6E, 0x5E)
doc.add_paragraph("{{/review}}")
doc.core_properties.author, doc.core_properties.title = "", "Bread evenings"
doc.core_properties.comments = ""
doc.save("template.docx")

DAYS = [
    ("Day", "Week", "Kind", "Bread", "Own name", "Place", "Flour", "Rest", "Heat", "Cooking"),
    (1, 1, "Bake", "Cheese bread", "pão de queijo", "Brazil", "Cassava starch", 0, 200, 22),
    (2, 1, "Bake", "Pita", "πίτα", "Greece", "White wheat", 2, 250, 5),
    (3, 1, "Bake", "Injera", "እንጀራ", "Ethiopia", "Teff", 72, 210, 3),
    (4, 1, "Review", "What we learned in week 1", "", "This kitchen", "", "", "", ""),
    (5, 2, "Bake", "Shotis puri", "შოთის პური", "Georgia", "White wheat", 3, 280, 9),
    (6, 2, "Bake", "Challah", "חלה", "Jewish kitchens everywhere", "White wheat", 2, "", 30),
    (7, 2, "Bake", "Mantou", "馒头", "China", "White wheat", 1, 100, 15),
    (8, 2, "Review", "What we learned in week 2", "", "This kitchen", "", "", "", ""),
]
STEPS = [("Day", "Text", "Minutes")] + [(d, t, m) for d, steps in {
    1: [("Boil the milk, water and oil and pour them over the starch", 10), ("Let it cool, then work in the eggs and the cheese", 15), ("Roll small balls and bake until golden", 25)],
    2: [("Mix, knead and leave the dough to double", 20), ("Divide and roll into thin rounds", 15), ("Bake on a very hot tray until each one puffs up", 10)],
    3: [("Stir the batter that has been fermenting for three days", 5), ("Thin it with water until it pours like cream", 5), ("Pour in a spiral, cover, and wait for the holes", 15), ("Lift it off without turning it", 5)],
    4: [("Tell when a dough has rested enough", ""), ("Roll an even round", ""), ("Explain why teff makes a batter and not a dough", "")],
    5: [("Shape the dough into a long boat with pointed ends", 15), ("Press it onto a hot stone", 5), ("Bake until the edges are dark", 9)],
    6: [("Knead in the eggs and oil", 15), ("Divide into strands and braid", 20), ("Brush with egg and bake", 35)],
    7: [("Knead until the dough is very smooth", 15), ("Roll it up, cut and let it rest again", 25), ("Steam over cold water that comes to a boil", 15), ("Wait five minutes before lifting the lid", 5)],
    8: [("Braid three strands", ""), ("Tell steaming from baking by the crust", ""), ("Bake one bread of the course without the sheet", "")],
}.items() for t, m in steps]
RULES = [
    ("When", "Is", "Set", "To"),
    ("Kind", "Bake", "Layout", "bake"),
    ("Kind", "Review", "Layout", "review"),
    ("Kind", "Bake", "Opening", "Tonight we make {{bread}}. Who has eaten it before?"),
    ("Kind", "Review", "Opening", "No recipe tonight. Everyone shows what they can already do."),
    ("Rest", ">=24", "Opening", "The batter for {{bread}} was started {{rest}} hours ago. Smell it first, then we talk."),
    ("Rest", ">=24", "Warning", "someone has to start the batter {{rest}} hours before the class."),
    ("Heat", ">=250", "Warning", "the oven is at {{heat}} °C. Long gloves for whoever opens it."),
    ("Rest", "0", "Rest", "No"),
]
wb = Workbook()
wb.remove(wb.active)
for name, rows in (("Days", DAYS), ("Steps", STEPS), ("Rules", RULES)):
    ws = wb.create_sheet(name)
    for row in rows:
        ws.append(["" if v == "" else v for v in row])
    for c in ws[1]:
        c.font, c.fill = Font(bold=True), PatternFill("solid", fgColor=FLOUR)
    for i in range(1, len(rows[0]) + 1):
        ws.column_dimensions[get_column_letter(i)].width = min(60, 3 + max(len(str(r[i - 1])) for r in rows))
    ws.freeze_panes = "A2"
wb.save("workbook.xlsx")

# What the page shows before Python has loaded.
import json
import guide
book = guide.read_workbook(open("workbook.xlsx", "rb").read())
data, report = guide.build(book, open("template.docx", "rb").read(), 1, 8)
open("sample.docx", "wb").write(data)
json.dump({"book": book, "report": report}, open("sample.json", "w"), ensure_ascii=False)
