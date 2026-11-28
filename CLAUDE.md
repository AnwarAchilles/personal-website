# CLAUDE.md

Personal website of Anwar Achilles, built with Rune + Exura, deployed to Vercel **from local** (`php vercel push`), not from GitHub.

## Working rules

- Answer short and simple.
- Work in `src/`. Only write code: do not build or run the site in the VM.
- Commit and push straight to `main`; the owner pulls and builds locally.
- Do not edit `src/exura/` (Exura vendor files, installed by `php exura setup`).

## Flow

1. Edit `src/` (`index.head.html`, `index.html`, `index.css`, `index.js`, `index.php`).
2. Owner runs `php cast build` → `public/index.html` (page) and `api/index.php` (API).
3. Owner runs `php vercel push` to deploy.

`public/index.html` and `api/index.php` are build output: ignored by git, never committed.
`src/` is always left out of the deploy by `.vercelignore`.

## Locking / unlocking src/

During development `src/` is **unlocked** (tracked by git). When done, the owner locks it again.

Lock (add `src/` to `.gitignore`, then drop it from the git cache; local files stay):

```bash
git rm -r --cached src
git commit -m "Lock src/ again"
git push origin main
```

Unlock (remove the `src/` line from `.gitignore`, then):

```bash
git add src .gitignore
```

If `src/` is locked and missing, restore it from the relic: `php cast reliquary --relic-runite --yes`
(it is packed with Windows paths like `src\index.html`; move them into `src/`).

## Official logo

Never crop or re-center `public/assets/brand/logo.png`: the off-center triangle is by design (see README.md, Official Logo). Smaller sizes are only the whole canvas resized.
