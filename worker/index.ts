import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { isLocalDate, isShot, isUuid } from "../shared/shot.ts";

type Bindings = { DB: D1Database };
type Variables = { logId: string };
const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.use("/api/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  const logId = c.req.header("X-Practice-Log");
  if (!isUuid(logId)) return c.json({ error: "Invalid practice log." }, 400);
  c.set("logId", logId);
  await next();
});

app.get("/api/shots", async (c) => {
  const date = c.req.query("date");
  if (!isLocalDate(date)) return c.json({ error: "Expected date as YYYY-MM-DD." }, 400);
  const { results } = await c.env.DB.prepare(`
    SELECT payload FROM practice_entries
    WHERE log_id = ? AND local_date = ?
    ORDER BY COALESCE(payload ->> '$.details.finishedAt', played_at) DESC, id DESC
  `).bind(c.get("logId"), date).all<{ payload: string }>();
  return c.json(results.map(row => JSON.parse(row.payload)));
});

app.put("/api/shots/:id", bodyLimit({ maxSize: 16_384 }), async (c) => {
  const shot: unknown = await c.req.json().catch(() => null);
  if (!isShot(shot) || shot.id !== c.req.param("id")) {
    return c.json({ error: "Invalid shot." }, 400);
  }
  // New clients can correct an entry. An older offline snapshot must never undo that edit.
  // Two legacy requests can only add the original one-way fat tag.
  const result = await c.env.DB.prepare(`
    INSERT INTO practice_entries AS current (log_id, id, local_date, played_at, revision, payload)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (log_id, id) DO UPDATE SET
      revision = MAX(current.revision, excluded.revision),
      payload = CASE
        WHEN excluded.revision > current.revision THEN excluded.payload
        WHEN current.revision = '' AND excluded.payload ->> '$.fat' = 1
          THEN json_set(current.payload, '$.fat', json('true'))
        ELSE current.payload END
    WHERE current.local_date = excluded.local_date AND current.played_at = excluded.played_at
      AND (current.revision != '' OR excluded.revision != '' OR (
        (current.payload ->> '$.club') = (excluded.payload ->> '$.club') AND
        (current.payload ->> '$.yards') = (excluded.payload ->> '$.yards') AND
        (current.payload ->> '$.curve') = (excluded.payload ->> '$.curve')))
    RETURNING id
  `).bind(c.get("logId"), shot.id, shot.localDate, shot.playedAt, shot.revision ?? "", JSON.stringify(shot)).first();
  if (!result) return c.json({ error: "This shot ID already has a different result." }, 409);
  return c.body(null, 204);
});

export default app;
