# portfolio-v3

Static portfolio in the layout of the Zolt Framer template, rebuilt with your CV content.
No build step, no dependencies — three files.

    index.html    content
    styles.css    design tokens + layout + animation
    app.js        scroll behaviour
    test.mjs      self-check for the contribution-graph maths

## Run

    python -m http.server 8000     # then open http://localhost:8000

Opening `index.html` directly works too, except `app.js` needs a server
(it is an ES module, so `file://` blocks it).

## Check

    node test.mjs     # prints "ok"

## Before you publish

- `assets/Mohansree_Vijayakumar_AI-CV.pdf` is what the Download CV button serves.
  Drop a new PDF there under that exact name and the site picks it up — no code change.
- `assets/me.jpg` is `portfolio/public/profile-new.jpg` resized to 760px wide
  (1.8MB → 80KB). Crop position is `object-position:50% 22%` in `styles.css`.
- The contribution graph pulls live from `github-contributions-api.jogruber.de`
  for `mohansree14`. If it is down the grid renders empty; nothing else breaks.

## Keeping the open-source section current

You do not edit it for routine changes. On every page load the site asks the
public GitHub search API for every PR and issue you have opened against a repo
you do not own (`author:mohansree14 -user:mohansree14`) and then:

- **flips a status chip** when a PR moves — open to merged, open to closed. Your
  hand-written labels ("Approved", "Pooled", "Policy-closed") are left alone
  unless the underlying state actually changed.
- **prepends any PR that has no write-up yet**, marked `NEW`, showing repo,
  number, status, date, title and a link.
- **recounts** the four tally numbers, the ledger entry count, and the squares
  in the About card.

No key, no build step, no rate-limit problem at one request per visitor. If the
API is unreachable the page keeps exactly what is written in `index.html`.

**When you want to write one up properly**, copy an existing `<li class="os">`
in `index.html`, fill in the prose and the defect-class tag, and set
`data-pr="owner/repo#number"` to match. The refresh then treats it as authored
and stops auto-listing it.
- The About chart's role durations and PR counts are the arrays at the top of the
  `#vizPlot` block in `app.js` — edit those, not the markup.
- The hero ID card is a verlet rope simulated in `app.js` (no physics library);
  it is hidden under 900px where the headline needs the room.
- **Booking:** set `CAL_USER` at the top of the booking block in `app.js` to your
  cal.com username and the three contact cards open a real booking popup. Create
  three event types there with the slugs `intro`, `deep-dive` and `project` (they
  are the `data-cal` values on the cards in `index.html`). Left empty, no
  third-party script is loaded at all and the cards prefill the contact form.
- The contact form opens the visitor's mail client. Swap the submit handler in
  `app.js` for a Formspree/Resend endpoint if you want submissions in an inbox.

## Deploy

Drag the folder onto Netlify Drop, or `vercel --prod`. Nothing to build.

## Design tokens

All colours live at the top of `styles.css`. The accent is `--accent:#ff5c00`.
Dark mode follows the OS and the dock toggle overrides it (stored in localStorage).
