---
name: word-guides
description: Fill a branded Word (.docx) template from an Excel workbook without changing the template's design. Use when someone has a workbook with Days, Steps and Rules sheets plus a Word template containing {{placeholders}}, and wants the finished guide, handout or manual for one day or a range of days, or wants to know why a guide came out with gaps.
---

# Word guides

`guide.py`, next to this file, does the filling. Do not write the Word file yourself, and do not open and re-save the template with another library: that changes the design.

## Before running

You need the workbook, the template and the range of days. If the range is missing, ask for it. Look at the files read-only if you need to; never edit the person's workbook or template.

The script needs Python 3 and `lxml`. If `lxml` is missing, say so and ask before installing it.

## Run

    python guide.py WORKBOOK TEMPLATE OUTPUT 1-8

Use one number for a single day. Write to a new file name. If the output already exists, ask before replacing it.

The script prints a report in JSON. It exits with 1 when the report has errors, and the Word file is still written. That is a finished run with problems to report, not a crash. Do not run it again hoping for another result.

## Read the report

- `days`: what was made, with the workbook row and the rules each day used.
- `issues` with level `error`: something is wrong or was left out, such as a missing or repeated day.
- `issues` with level `warning`: a cell is empty. The gap is marked in yellow in the Word file.
- `asked` against the number of `days`: if they differ, days are missing from the guide.
- `unchanged` against `parts`: if they differ, a part of the template that should stay the same was changed. Tell the person not to use the file.

## Tell the person

1. Whether the guide is ready to use or needs a fix first. Any error means a fix first.
2. Where the file is, and how many of the days asked for are in it.
3. Every issue, errors first, with the sheet and row so they can find the cell.

Never fill a gap with a guess, even an obvious one. Suggest the fix, let them change the workbook, then run again. The script checks the content and the file's parts, not how the pages look, so ask them to open it in Word before it goes out.
