# CV

This repository serves Antoine's CV from a Node app with Postgres. The live site is at [www.jaussoin.com](https://www.jaussoin.com).

- `/` is the canonical CV
- `/admin` is the password-protected editor
- `/{slug}` is a tailored version created in admin
- Styles are edited separately from CV content. Each CV version chooses which style it uses.

Claire's previous CV data is kept in [`backup/claire.ts`](backup/claire.ts).

## Local development

Start Postgres and pgAdmin:

```bash
docker compose up postgres pgadmin
```

Copy the example environment file and install dependencies:

```bash
cp .env.example .env
npm install
npm run dev
```

The site runs at [http://localhost:3000](http://localhost:3000). Admin is at [http://localhost:3000/admin](http://localhost:3000/admin). pgAdmin is at [http://localhost:5050](http://localhost:5050) with `admin@example.com` / `admin`. Connect it to host `localhost`, port `5432`, database `cv`, user `cv`, password `cv`.

On first boot the app seeds the canonical CV from `src/data/seed.ts`, then generates PDF and RTF downloads.

## Environment

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Password for `/admin` |
| `SESSION_SECRET` | Signs the admin session cookie |
| `ANTHROPIC_API_KEY` | Claude API key for editor assistance |
| `CLAUDE_MODEL` | Claude model ID, default `claude-sonnet-5-5` |
| `DATABASE_URL` | Postgres connection string |
| `SITE_URL` | Public site URL used for canonical SEO tags |

## Docker

```bash
cp .env.example .env
docker compose up --build
```

The app is then available on [http://localhost:3600](http://localhost:3600).

## Downloads

Saving a CV version regenerates:

- `{Name}_CV.pdf` / `{Name}_CV.rtf` — short
- `{Name}_CV_Long.pdf` / `{Name}_CV_Long.rtf` — full

Canonical files stay at `/downloads/...`. Tailored versions use `/{slug}/downloads/...`.
