# golf-ai

A Korean-language, mobile-first golf practice log. Select a club once, then tap the distance and curvature to record each shot. The latest shot has a separate **방금 샷에 뒤땅** button for marking fat contact. Distances are in yards.

The React and Hono applications share a TypeScript shot model. Vite builds both into one Cloudflare Worker with static assets and a D1 database.

## Run locally

With Node.js 22.13+ and npm installed, run:

```sh
npm ci
npm run db:local
npm run dev
```

Open the local URL printed by Vite. The local D1 database persists between runs. Use `npm test` for the API regression tests and `npm run build` to type-check and build both applications.

## Deploy to Cloudflare

From a Wrangler session connected to your Cloudflare account:

1. Run `npx wrangler d1 create golf-ai-shots`. Copy the returned database ID into the existing `DB` binding as `database_id` in `wrangler.jsonc`.
2. Run `npm run db:remote` to apply the migration.
3. Run `npm run deploy`. Wrangler prints the HTTPS address on `workers.dev`. Open it on a phone and add it to the home screen for quick access at the range.

The UI and API share that URL. Each browser stores its own practice log ID. Clearing site data or switching browsers starts a separate log. For a private deployment, restrict the Worker URL with [Cloudflare Access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev).

## Shot storage

- `PUT /api/shots/:id` records a shot or adds the fat-contact tag to that shot. Retrying the same shot ID is idempotent.
- `GET /api/shots?date=YYYY-MM-DD` returns that log's shots for the selected local calendar date, newest first.

Both endpoints take the browser's log ID in the `X-Practice-Log` header. The open page keeps unsent shots in browser storage and retries when the connection returns or the page is reopened.
