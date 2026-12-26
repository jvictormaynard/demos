# Bootstrap to Tailwind, one part at a time

A caption editor whose four parts exist twice, in Bootstrap 5 and in Tailwind 4. A switch picks which version of each part is on the page, and both read the same data. Live: https://jvictormaynard.github.io/demos/bootstrap-to-tailwind/

The parts of the code worth reading:

- `src/styles.css`: how both frameworks share a page. Bootstrap goes into a CSS layer below Tailwind's utilities, Tailwind's classes carry a prefix, and its reset stays off until the last Bootstrap part is gone.
- `src/before/` and `src/after/`: the same four components with the same props.
- `src/checks.ts`: reading speed, line length, overlaps and the VTT export, with nine tests.

Run it with `npm install` and `npm run dev`, then open `/app.html`. `npm test` runs the rules and `npm run build` writes `site/`.

This is a sample. The film is invented, there is no real video, and nothing is saved after you close the page. Built with Claude Code.
