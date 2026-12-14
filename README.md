# flam rekod

Flam's internal bug-report recorder. A Chrome extension records a tab (or takes
a screenshot) with the minutes before you pressed record already captured,
console and network included, and a Next.js app plays it back on one timeline.

- **Production:** https://flam-rekod.vercel.app
- **Extension:** downloaded from the site and loaded unpacked. It is not on the
  Chrome Web Store.

> **Storage is public.** Recordings go through Flam's resource-svc to a public
> bucket, and files are never deleted. Don't record anything that must stay
> private. The [privacy page](apps/web/src/app/privacy/page.tsx) says so too.

## Repo layout

| Path | What it is |
|---|---|
| [`apps/extension/`](apps/extension/) | Vanilla JS, MV3. No build step, no dependencies: the source is what ships. |
| [`apps/web/`](apps/web/) | Next.js 16, React 19, Tailwind 4. The dashboard and the whole backend, and the only pnpm workspace package. |

The two share no code. The lockfile and `node_modules` live at the repo root.

## Run it locally

You need Node 24, pnpm (`corepack enable`), Chrome, and the values for
`apps/web/.env.local`: a database URL and the Google OAuth client.

```sh
pnpm install
cp apps/web/.env.example apps/web/.env.local   # then fill it in
pnpm dev                                        # http://localhost:8080
```

- The Google OAuth client needs `http://localhost:8080/api/auth/callback/google`
  as a redirect URI.
- `pnpm dev` also builds the extension zip into `apps/web/public/`.
- Load the extension unpacked from `apps/extension/`. Never load it from the repo
  root: Chrome reads everything in the folder, `node_modules` and `.env` files
  included.
- Sign out of flam-rekod.vercel.app in the same Chrome. Otherwise the extension
  uploads to production, not your local server.

## Deploy

Vercel project **`flam-rekod`**, root directory `apps/web`. Functions run in
`bom1` (Mumbai, `apps/web/vercel.json`), next to the database and the bucket.

| Variable | |
|---|---|
| `DATABASE_URL` | `mongodb+srv://…` or `postgres://…` |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`, unique to production |
| `BETTER_AUTH_URL` | `https://flam-rekod.vercel.app` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Redirect URI `https://flam-rekod.vercel.app/api/auth/callback/google` |
| `STORAGE_DRIVER`, `RESOURCE_SVC_URL` | `resource` and the resource-svc base URL |
| `ALLOWED_EMAIL_DOMAINS` | `flamapp.com` |
| `ADMIN_EMAILS` | Who can open `/admin` |
| `MIN_EXTENSION_VERSION` | Optional. Copies older than this get "please update". |

## Changing the extension

Every change under `apps/extension/` reaches people only through the site's zip:

1. Bump `version` in `apps/extension/manifest.json`.
2. Commit and deploy. The build rebuilds the zip.

Unpacked extensions never update themselves, so people re-download the zip and
reload it in `chrome://extensions`.

## Plans

Each user has a video limit: free is 20, pro is 200. Screenshots don't count.
Change it from `/admin`, or with:

```sh
pnpm set-plan someone@flamapp.com pro
pnpm set-plan someone@flamapp.com free 50
```

## Checks

```sh
pnpm test        # timeline logic and the tenant-isolation test, on both databases
pnpm typecheck
pnpm lint
pnpm build
```

CI (`.github/workflows/ci.yml`) runs these on every push and PR. The tests need
no database or bucket.

## Docs

| File | Contents |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | How the system works: server boundary, upload flow, extension invariants. |
| [`ADAPTERS.md`](ADAPTERS.md) | The MongoDB / Postgres adapter design. |
| [`REKOD_DESIGN_SYSTEM.md`](REKOD_DESIGN_SYSTEM.md) | The UI's authority: tokens, type, components. |
| [`apps/extension/README.md`](apps/extension/README.md) | Installing and using the extension. |
