# Travis Study Hub: instructions for Claude

Static site (no build step) for Travis, Bryce de Bruyn's brother: his uni study hub across four years. Hosted on GitHub Pages from `main`. It has the same features as Bryce's StudyVault (classes with weeks, notes and files, deadline calendar with .ics export, research library, ⌘K search, study tools) with its own design: the home page is a 3D map with one continent per year.

## Where content lives

| What | Where |
|---|---|
| Degree, current year, classes, weeks, note index, file index, deadlines, research library, prep questions | `content/vault.json` |
| Note text (Markdown, one file per note) | `content/notes/y<Y>-c<C>-w<N>-<slug>.md` |
| Downloadable files (PDFs etc.) | `files/<class-id>/week-<NN>-<slug>.pdf` |
| Practice quiz / flashcard questions | `content/quiz.json` |

Class ids are `y<year>-class-<n>` (e.g. `y2-class-3`). Each class has `year`, `name`, `short` (`Y2·C3`) and `color`. Names are placeholders (`Class 1` … `Class 6`) until Travis gives the real ones: change `name` only, keep the `id` so saved browser data still matches.

`program.currentYear` sets which year is "now" (Travis can override it in Settings).

## Adding notes from a PDF

1. Ask which year, class and week if not given. Never guess a session date: leave `date` as `""` if the PDF doesn't state it.
2. Extract the text (`pdftotext -layout`) and write a faithful Markdown note in `content/notes/`: `# Title`, a bold metadata line, then `##` sections. Don't invent content.
3. Copy the PDF to `files/<class-id>/week-<NN>-<slug>.pdf`.
4. In `content/vault.json`: add a `files` entry `{ id, course, week, kind, title, path, size }`, a `notes` entry `{ id, course, week, title, date, path, source, tags }`, and add or update the week in the class's `weeks` (`{ n, title, date, notes, files }`).
5. Optionally add questions to `content/quiz.json` (`course`, `note`, `q`, `options`, `answer` index, `explain`). They test the theory, not class logistics.
6. Bump `TH.VERSION` in `js/app.js` and every `?v=` in `index.html`, validate the JSON, commit and push to `main` (with Bryce's OK).

## Deadlines

Add to `deadlines`: `{ id, date: "YYYY-MM-DD", time: "" or "09:00" or "09:00–11:00", course: <class-id> or "all", type: "Assignment"|"Exam"|…, title, notes }`.

## The map (`js/map.js`)

three.js 0.170 from jsDelivr (import map in `index.html`). Terrain, contour dots and cliff "drips" are generated in the browser from a fixed seed, so the map looks the same on every visit. Continent shapes and heights are in `CONTINENTS`. If WebGL fails, the home page falls back to a plain list of years and classes.

## Local vs repo data

Anything added on the site itself (notes, files, deadlines, library items, grades, answers) is stored in that browser only (localStorage keys `th:*` + IndexedDB `travis-study-hub`). Settings → Export backup moves it to another device.

## Design

Near-black `#060509`, dark violet terrain, mint `#8FF5DA` contour glow, violet `#9F72F5` cliff glow; per-year colours mint, ice, lavender, orchid. Instrument Serif for titles, Geist for text, Geist Mono for labels and codes (Google Fonts). Don't copy StudyVault's look.

## Learned
