# Rigging catalog

A sample product site for a supplier of mooring, towing and lifting gear. The company is invented and the numbers are examples. Don't use them for lifting.

- `products.json` is the only place where products live. `node build.mjs` writes the 17 pages and the sitemap from it.
- Each product says where its data comes from. One maker: the page links to the maker (example.com here). Several makers, or made in the shop: the page links to the shop's own sheet.
- `draw.js` draws the products as SVG. The shackle's drawing, its 3D model and the STL file all use the sizes in the table. three.js (MIT, included) only loads when someone opens the 3D view.
- The spec sheets are encrypted (AES-256-GCM, key from the password with PBKDF2) and opened in the browser, so a plain static host is enough. Everyone shares one password. A real site with separate customers needs accounts.

Tested in headless Chromium at 1280 and 390 px, with software WebGL. Not tested on a real phone.
