# CV

This repository builds one Docker image that contains every person's CV. The live site for Antoine is at [www.jaussoin.com](https://www.jaussoin.com).

## People

Supported `CV_PERSON` values:

- `antoine` (default)
- `claire`

Person data lives in `src/data/people/<slug>.ts`. Portraits and other personal images live in `src/images/<slug>/`.

## Local development

Run a single person's site (defaults to Antoine):

```bash
npm run dev
CV_PERSON=claire npm run dev
```

## Downloads

Generate the downloadable RTF and PDF files for every person with:

```bash
make generate
```

This writes short and long variants for each person to `downloads/<person>/` and refreshes the copies under `dist/<person>/downloads/`:

- `{Name}_CV.pdf` / `{Name}_CV.rtf` — short (print-ready summary)
- `{Name}_CV_Long.pdf` / `{Name}_CV_Long.rtf` — full profile and long descriptions

## Build

Build every person's static site into `dist/<person>/` with:

```bash
npm run build
```

The Docker image build uses that multi-person output and does not generate PDFs inside the image.

## Docker

The image serves the person named by `CV_PERSON`:

```bash
docker run -p 3100:80 -e CV_PERSON=antoine antoinejaussoin/cv:latest
docker run -p 3101:80 -e CV_PERSON=claire antoinejaussoin/cv:latest
```

Or with Compose:

```yaml
environment:
  CV_PERSON: claire
```

Makefile helper:

```bash
make run
make run CV_PERSON=claire
```
