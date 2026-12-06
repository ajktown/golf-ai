# golf-ai

A Korean-language practice log for the driving range. On a 13-inch iPad, shot entry, impact location, launch monitor fields and the save button share one screen in either orientation. History scrolls separately. The panels stack on phones.

Tablet previews · [Landscape](docs/preview/ipad-landscape.png) · [Portrait](docs/preview/ipad-portrait.png)

## At the range

- Select the practice date, floor, club and swing style. For a quick shot, tap carry distance and then curvature. For a detailed shot, enter observations first or open the saved row to edit it. The **샷 저장** button also accepts partial observations.
- Grade fat and thin strikes at three levels each, or mark solid contact. Tap or drag the impact marker across the clubface from heel to toe and high to low. The arrow keys move the marker. A missing observation stays blank.
- Record carry and total distance (yd), ball speed (mph), launch and landing angles (degrees), apex (yd), hang time (s), curve and final offline distance (yd). The last two fields have independent left/right controls. Setup, ball position and practice notes are optional.
- A first shot starts a set for that practice date, club, swing and floor. After the distance and curve taps, the impact panel targets **방금 샷**. Tap a contact grade or drag the marker to update that shot immediately. Picking the next distance switches the panel to **다음 샷**.
- To finish, select **세트**, enter any monitor consistency or total ball count and tap **세트 마감**. Open **샷 N구 보기** in history to review its individual shots. The logged-shot count is separate from the number of balls actually hit. You can also save just a set percentage, including 0%, without logging any shots.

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
3. Run `npm run deploy`. Wrangler prints the HTTPS address on `workers.dev`. On iPad, open that address in Safari, then choose **Share → Add to Home Screen → Add**. Enable **Open as Web App** if shown. Open Golf AI from its flag icon to start practice.

The UI and API share that URL. Each browser stores its own practice log ID. Clearing site data or switching browsers starts a separate log. For a private deployment, restrict the Worker URL with [Cloudflare Access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev).

## Shot storage

- `PUT /api/shots/:id` records a shot or set and accepts corrections. A revision on each new edit keeps delayed retries from replacing a newer observation.
- `GET /api/shots?date=YYYY-MM-DD` returns that log's shots for the selected local calendar date, newest first.

Both endpoints take the browser's log ID in the `X-Practice-Log` header. The open page keeps unsent entries and edits in browser storage and retries on reconnect or reopen. The second D1 migration preserves the original distance, curvature and ungraded fat flag for existing shots.
