# Demos

All of them on one page: https://jvictormaynard.github.io/demos/

Small working examples. Names, places and data are invented, except the Bible text in the search demo.

- [News portal](https://jvictormaynard.github.io/demos/news-portal/): a news site and the editor desk behind it. Write, publish and edit stories; changes stay in your browser.
- [Support handoff](https://jvictormaynard.github.io/demos/support-handoff/): a shop assistant that answers from help pages, looks up orders and passes the chat to a person. Runs in the browser, with no language model or server.
- [Order intake](https://jvictormaynard.github.io/demos/order-intake/): order e-mails become orders in three systems. Clear ones go through, odd ones wait for a person with the reason, and nothing is sent twice when a system is down. Runs in the browser, with no language model or server.
- [Integration watch](https://jvictormaynard.github.io/demos/integration-watch/): connections and a scheduled job that retry, hold what is waiting and tell the person on duty, even when a job stops without an error. Runs in the browser, with no server or real messages.
- [Shift match](https://jvictormaynard.github.io/demos/shift-match/): a staffing agency gets a short ranked list for each open shift, with the reason for every place. An expired licence or a missing skill always excludes, and no message goes out without approval. Fixed rules in the browser, with tests and no language model or server.
- [Tool hire MCP server](https://jvictormaynard.github.io/demos/mcp-tool-hire/): an assistant checks stock, quotes and books through [this MCP server](mcp-tool-hire/). Runs over stdio, HTTP or inside the page, with tests and a recorded conversation with Claude.
- [Dust Patrol](https://jvictormaynard.github.io/demos/dust-patrol/): a first-person game prototype for phones. Everything is drawn in code, with three.js (MIT licence, included). Works with touch or with keyboard and mouse.
- [Search with citations](https://jvictormaynard.github.io/demos/busca-com-citacao/) (in Portuguese): questions over seven deuterocanonical books, answered with the exact passage or with "not found", plus 50 test questions with the score shown. Runs in the browser, with no language model or server. Text: Bíblia Figueiredo, edição Toma e Lê (https://tomaele.com.br), CC BY 4.0, seven of its 73 books, unchanged.
- [Word guides](https://jvictormaynard.github.io/demos/word-guides/): an Excel workbook, a Word template and a few rules become a finished Word file. The engine is [one Python file](word-guides/guide.py) that edits the document's XML and leaves every other part of the template as it was. It runs in the browser with Pyodide, with no language model or server. Checked in LibreOffice, not yet in Microsoft Word.
