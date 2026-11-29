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

The site is published automatically by GitHub Actions (`.github/workflows/deploy.yml`):
every push to the `main` branch builds `site/` and deploys it to GitHub Pages at
`https://<github-user>.github.io/<repository>/`. You can also start it by hand under **Actions → Deploy to GitHub Pages →
Run workflow**.

The workflow sets `SITE_URL` and `BASE_PATH` from the repository's owner and name, so the site works from that
sub-folder. Locally the site stays at `/`. To try a sub-folder build on your computer:

```sh
cd site
SITE_URL=https://user.github.io BASE_PATH=/learn-piano npx astro build && npx astro preview
```

(In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` in front, or Git Bash turns `/learn-piano` into a Windows path.)

Links in lessons are written as `/lessons/…` (English) or `/ru/lessons/…`; a small build step (`site/plugins/base-links.mjs`) adds the base path,
and components build links with `localizePath()` / `withBase()` from `site/src/i18n/utils.ts`.

### Ads (Google AdSense)

The workflow also sets `PUBLIC_ADSENSE_CLIENT` (the AdSense publisher ID). When it is set, `BaseLayout.astro` adds the
AdSense script and the `google-adsense-account` meta tag to every page; where ads appear is chosen in AdSense
(**Ads → Auto ads**). Local builds don't set it, so `npm run dev` shows no ads. `site/public/ads.txt` lists the
publisher ID — crawlers only read it at the root of a domain, so it takes effect with a custom domain. The privacy
policy that AdSense requires is `site/src/pages/[...lang]/privacy.astro` (linked in the footer).

## License

- **Lessons and course content** (`COURSE.md`, `site/src/content/`, lesson diagrams): **CC BY-SA 4.0** — see
  [`LICENSE-CONTENT.md`](LICENSE-CONTENT.md).
- **Code**: **MIT** — see [`LICENSE`](LICENSE).
- Traditional and classical music quoted in the lessons is in the public domain.
