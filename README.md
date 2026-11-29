# Learn Piano

A free piano course for adult beginners, from the first notes to intermediate level, and the website for it (English and Russian).

**Live site: <https://levmyshkin.github.io/learn-piano/>**

- [`COURSE.md`](COURSE.md): the course plan (levels, topics, checklists, sources)
- [`site/`](site/): the website (Astro, Markdown lessons, React trainers, English and Russian).
  Its [README](site/README.md) explains how to add lessons, trainers and translations.

## Commands

Run all commands from the `site/` folder:

```sh
cd site
```

### First time only

| Command | What it does |
|---------|--------------|
| `npm install` | Installs dependencies (needed once, and again after `package.json` changes) |

### Everyday work

| Command | What it does |
|---------|--------------|
| `npm run dev` | Starts the dev server at http://localhost:4321. Pages reload on save. Stop it with `Ctrl+C` |
| `npx astro dev --background` | Starts the dev server in the background, so the terminal stays free |
| `npx astro dev status` | Shows whether the background server is running |
| `npx astro dev logs` | Shows the background server's log (errors appear here) |
| `npx astro dev stop` | Stops the background server |

Site addresses:

- English: http://localhost:4321/
- Russian: http://localhost:4321/ru/
- Trainers: http://localhost:4321/trainers/

### Checking and building

| Command | What it does |
|---------|--------------|
| `npm run check` | Type-checks the code (also catches missing translations in trainers) |
| `npm run lint:music` | Checks the music written in lessons (bars, finger numbers, notes, English = Russian) |
| `npm run verify` | Runs every check: types, music, build, links, lessons, trainers — "All checks passed" means ready |
| `npm run build` | Builds the final static site into `site/dist/` |
| `npm run preview` | Serves the built `dist/` locally, to test it before publishing |

### Upgrading

| Command | What it does |
|---------|--------------|
| `node -v` | Shows the Node.js version (currently 22.22.0) |
| `npx @astrojs/upgrade` | Upgrades Astro and its add-ons to the latest versions |

Astro is pinned to 7.4.1 because newer versions need Node **22.23.4 or later**.
Update Node first (https://nodejs.org), then run `npx @astrojs/upgrade`.

## Troubleshooting

- **Trainers don't react to clicks**: run `npx astro dev logs` and look for `Error hydrating`.
  Then stop the server, delete `site/node_modules/.vite`, and start it again.
- **Port 4321 is busy**: a dev server is probably already running. Run `npx astro dev stop`.

## Publishing (GitHub Pages)

The live site is **https://levmyshkin.github.io/learn-piano/** (repository: https://github.com/levmyshkin/learn-piano).
It is built and published by the GitHub Actions workflow `.github/workflows/deploy.yml`, which runs **only when you
start it** — pushing to `main` uploads the code but does not change the live site.

### 1. Build and check the site on your computer

```sh
cd site
npm run verify      # type check, music lint, build, link check — must end with "All checks passed"
npm run build       # builds the site into site/dist/
npm run preview     # serves site/dist/ at http://localhost:4321
```

To build exactly as GitHub Pages does (in the `/learn-piano/` sub-folder, with ads), set the same variables as the
workflow. PowerShell:

```powershell
cd site
$env:SITE_URL = "https://levmyshkin.github.io"; $env:BASE_PATH = "/learn-piano"; $env:PUBLIC_ADSENSE_CLIENT = "ca-pub-1015104863221116"
npx astro build
npx astro preview          # open http://localhost:4321/learn-piano/
Remove-Item Env:SITE_URL, Env:BASE_PATH, Env:PUBLIC_ADSENSE_CLIENT   # back to normal local builds
```

Git Bash (`MSYS_NO_PATHCONV=1` stops Git Bash from turning `/learn-piano` into a Windows path):

```sh
cd site
MSYS_NO_PATHCONV=1 SITE_URL=https://levmyshkin.github.io BASE_PATH=/learn-piano npx astro build && npx astro preview
```

### 2. Upload the code

```sh
git add -A
git commit -m "Describe the change"
git push
```

### 3. Deploy to GitHub Pages

With the [GitHub CLI](https://cli.github.com/) (`gh`; if it isn't on PATH, use `"C:\Program Files\GitHub CLI\gh.exe"`):

```sh
gh workflow run deploy.yml -R levmyshkin/learn-piano     # start the build and deployment of the main branch
gh run watch -R levmyshkin/learn-piano                   # follow it; about a minute
```

Or on the website: **Actions → Deploy to GitHub Pages → Run workflow**. The workflow runs `npm ci`, the music lint and
`astro build`, then publishes `site/dist/`. If a step fails, `gh run view --log-failed -R levmyshkin/learn-piano` shows
why. The first login for `gh` is `gh auth login` (it needs the `workflow` scope: `gh auth refresh -s workflow`).

### How the sub-folder works

The workflow sets `SITE_URL` and `BASE_PATH` from the repository's owner and name, so the site works from
`https://<owner>.github.io/<repository>/`. Locally the site stays at `/`. English pages have no language prefix
(`/lessons/…`), Russian ones do (`/ru/lessons/…`). Links in lessons are written as `/lessons/…` or `/ru/lessons/…`;
a small build step (`site/plugins/base-links.mjs`) adds the base path, and components build links with
`localizePath()` / `withBase()` from `site/src/i18n/utils.ts`.

### Analytics (Google Analytics)

The workflow sets `PUBLIC_GOOGLE_TAG_ID` (`GTM-5FK3CZ33`, the Google tag of the Analytics stream for
`https://levmyshkin.github.io`). When it is set, `BaseLayout.astro` puts the Google tag at the top of every page's
`<head>`; reports are in Google Analytics. Local builds don't set it, so `npm run dev` sends nothing.

### Ads (Google AdSense)

The workflow also sets `PUBLIC_ADSENSE_CLIENT` (the AdSense publisher ID). When it is set, `BaseLayout.astro` adds the
AdSense script and the `google-adsense-account` meta tag to every page; where ads appear is chosen in AdSense
(**Ads → Auto ads**). Local builds don't set it, so `npm run dev` shows no ads. `site/public/ads.txt` lists the
publisher ID — crawlers only read it at the root of a domain, so it takes effect with a custom domain. The privacy
policy that AdSense requires is `site/src/pages/[...lang]/privacy.astro` (linked in the footer).

Ad units (created in AdSense under **Ads → By ad unit**, placed by `site/src/components/AdSlot.astro`):

| Unit | Slot | Where |
|------|------|-------|
| Learn Piano - lesson end | `4192056010` | after every lesson, before the previous/next links |
| Learn Piano - side rail | `5793299334` | sticky in the right margin of lessons, only on screens ≥ 1240 px wide |
| Learn Piano - list pages | `6462996134` | home page after the course map; lessons list after levels 1 and 3; trainers list after the 4th and 10th trainer |

On the dev server each unit shows as a dashed placeholder; on the live site an empty unit (no ad from Google) hides
itself. Ads are kept away from trainers and keyboards — ads next to buttons invite accidental clicks, which AdSense
does not allow. To add a placement: `<AdSlot lang={lang} unit="list" />` (the prop is `unit`, because `slot` is
reserved in Astro).

## License

- **Lessons and course content** (`COURSE.md`, `site/src/content/`, lesson diagrams): **CC BY-SA 4.0** — see
  [`LICENSE-CONTENT.md`](LICENSE-CONTENT.md).
- **Code**: **MIT** — see [`LICENSE`](LICENSE).
- Traditional and classical music quoted in the lessons is in the public domain.
