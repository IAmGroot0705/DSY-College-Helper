# DSY Sathi

A fast, single-page guide to **Direct Second Year (DSY / DSE) engineering admission in Maharashtra** for diploma students. It covers every government, aided, unaided and university institute in the state, with the real CAP-round closing cutoffs published by the State CET Cell — not estimates.

Enter your diploma percentage and category and the predictor tells you which colleges and branches are within reach. No sign-up, no backend, no tracking: the whole site is static files and one JSON dataset.

> An independent, student-built guide for Direct Second Year engineering admissions in Maharashtra. Not affiliated with the State CET Cell, DTE or MSBTE.

## What's inside

**College predictor** — Set your diploma percentage, category (OPEN, OBC, SC, ST, VJ/DT-NT-A, NT-B/C/D, SEBC, EWS), and General or Ladies seat type. The predictor checks every seat code you are actually eligible for — open seats, ladies seats and your reserved seats — takes the lowest closing cutoff among them, and buckets each branch as *Very likely*, *Likely*, *Borderline*, *Tough* or *Unlikely* based on the gap to your percentage. Filter by district, branch group and college type.

**Cutoff explorer** — Every branch and category for CAP Round I and II across three admission years (2025-26, 2024-25, 2023-24). Switch the year and category to see exact closing percentages and merit numbers, with a trend column comparing CAP Round I against the previous year. Sortable, searchable, paginated, and filterable by district, branch group and college type.

**College directory** — All 358 institutes as cards with type, district and best open-category cutoff. Open any college to see a per-branch, per-category grid of closing percentages and merit numbers for each round.

**Admission guide** — Eligibility, the merit-based (no entrance exam) process, document checklist, CAP round strategy and an FAQ, plus links to the official DSE portal, CET Cell, MSBTE and DTE.

**Dataset** — 358 institutes, 2,180 branches and 49,517 cutoff data points parsed from 5 official provisional cutoff lists.

## Run it locally

The website lives in `site/` and is built with Vite. Nothing outside `site/` is needed to run it.

```bash
cd site
bun install          # or: npm install
bun run dev          # or: npm run dev
```

The dev server starts on **http://127.0.0.1:5178**. To check a production build:

```bash
cd site
bun run build        # outputs to site/dist
bun run preview      # serves the build on http://127.0.0.1:5179
```

Requires Node 18+ (or Bun). There are no environment variables and no external services.

## Regenerating the dataset

The site reads one file: `site/public/data/colleges.json`. It is generated from the text of the official cutoff PDFs.

1. Put the text dumps of each cutoff PDF in `data/raw/` (see the file names in `SOURCES` at the top of `tools/parse_cutoffs.py`). The PDFs themselves are not committed to this repository; convert them with:

   ```bash
   pdftotext -layout input.pdf data/raw/dse_cap1_2025.txt
   ```

2. Parse the dumps into JSON:

   ```bash
   python3 tools/parse_cutoffs.py
   ```

The script prints how many rows it parsed per round and rewrites `site/public/data/colleges.json`. It needs Python 3.7+ and no third-party packages. District and city are inferred from the institute name using the `CITIES` map, with `CITY_OVERRIDES` covering institutes whose name omits the location.

To add another round or year, add an entry to `SOURCES` in the script — the key, label and year flow through to the explorer's year tabs, round columns and the predictor's "Cutoff basis" selector automatically.

## Data sources

All percentages and merit numbers come from the provisional cutoff lists published by the **State Common Entrance Test Cell, Maharashtra** (dse2025.mahacet.org.in):

| Round | Admission year | Source list |
| --- | --- | --- |
| CAP Round I | 2025-26 | `DSE_CAP1_CutOff_2025_26.pdf` |
| CAP Round II | 2025-26 | `dse_cap2_cut_off_2025_26.pdf` |
| CAP Round I | 2024-25 | `DSE_CAP_ROUND_I_CUTOFF_2024_25.pdf` |
| CAP Round II | 2024-25 | `DSE_CAP_ROUND_II_CUTOFF_2024_25.pdf` |
| CAP Round I | 2023-24 | `dse_cap1_cutoff_2023_24` (CAP Round I list) |

Values are reproduced as published. A cutoff is the percentage of the *last* candidate admitted in a category, so clearing it in a previous year does not guarantee a seat this year.

## Known gaps

- **2023-24 CAP Round II is not included.** The State CET Cell has not published a consolidated CAP Round II cutoff list for 2023-24, so only CAP Round I is shown for that year. Round I is complete for every college and category, and the UI states this on screen rather than filling in estimated values.
- **CAP Round III and institute-level rounds are not included.** Those cutoffs are published separately by each institute (and are usually lower than Round I/II), so they are outside this dataset.
- **Cutoffs are guidance only.** No cutoff, prediction or ranking on this site is an admission guarantee.
- **District inference is approximate** for a small number of institutes whose name does not state a location; those show as "Maharashtra" and the site notes it in the college directory.

## Deploying to Vercel

The site is a static Vite build, so it deploys as-is:

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project** and import the repository.
3. Set **Root Directory = `site`** — this is required, because the app lives in `site/` while the parser lives in `tools/`. Leaving it at the repo root makes Vercel look for `package.json` in the wrong place.
4. Framework is detected as **Vite**; build command `npm run build`, output directory `dist`.

`site/vercel.json` supplies the build settings plus security headers (a strict Content-Security-Policy, `nosniff`, `frame-ancestors 'none'`, referrer and permissions policies, HSTS) and caching rules for the hashed assets and the dataset.

## Disclaimer

An independent, student-built guide for Direct Second Year engineering admissions in Maharashtra. Not affiliated with the State CET Cell, DTE or MSBTE.

Data source: State Common Entrance Test Cell, Maharashtra (dse2025.mahacet.org.in). Cutoff lists used: CAP Round I 2025-26, CAP Round II 2025-26, CAP Round I 2024-25, CAP Round II 2024-25, CAP Round I 2023-24. Cutoffs are provisional lists published for Direct Second Year (DSY / DSE) Engineering & Technology and are reproduced here for guidance only. CAP Round III / institute-level rounds are published separately by institute; this site does not include them. No cutoff, prediction or ranking here is an admission guarantee — always confirm on the official CET Cell portal before filling your option form.

## License

Code is provided for reference and reuse. The underlying cutoff data remains the property of the State CET Cell, Maharashtra; verify any figure against the official portal before relying on it.
