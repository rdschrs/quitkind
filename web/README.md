# QuitKind Web

React + Vite public-beta web shell for QuitKind.

## Run Locally

```powershell
npm install
npm.cmd run dev -- --host 127.0.0.1 --port 4173
```

The web app talks to the backend through `VITE_API_URL`.

Local development defaults to:

- `http://127.0.0.1:8000`

Outside local development, `VITE_API_URL` is required and the app now fails closed if it is missing.

## Checks

```powershell
npm.cmd run lint
npm.cmd run build
```

Container build with an explicit API target:

```powershell
docker build -t puffless-web-test --build-arg VITE_API_URL=http://127.0.0.1:8010 .
```

## Launch Notes

- Session persistence is browser-session scoped through `sessionStorage`, not `localStorage`.
- The production container requires `VITE_API_URL` at build time and uses nginx with explicit security headers from [nginx.conf](nginx.conf).
- The Cloudflare Pages path is also supported. `npm.cmd run build` now generates `public/_headers` and `public/_redirects` so CSP and SPA routing survive static hosting.
- A direct upload deploy can be triggered with `npm.cmd run deploy:cloudflare` after `wrangler login`.