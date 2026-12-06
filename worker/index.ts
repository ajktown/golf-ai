import { Hono } from "hono";
import { isLocalDate, isShot, isUuid, type Shot } from "../shared/shot.ts";

type Bindings = { DB: D1Database };
type Variables = { logId: string };
type ShotRow = Omit<Shot, "fat"> & { fat: number };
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
    SELECT id, local_date AS localDate, played_at AS playedAt, club, yards, curve, fat
    FROM shots WHERE log_id = ? AND local_date = ? ORDER BY played_at DESC, id DESC
  `).bind(c.get("logId"), date).all<ShotRow>();
  return c.json(results.map(row => ({ ...row, fat: Boolean(row.fat) })));
});

app.put("/api/shots/:id", async (c) => {
  const shot: unknown = await c.req.json().catch(() => null);
  if (!isShot(shot) || shot.id !== c.req.param("id")) {
    return c.json({ error: "Invalid shot." }, 400);
  }
  // The contact tag can arrive before the first write or be followed by an older retry.
  const result = await c.env.DB.prepare(`
    INSERT INTO shots (log_id, id, local_date, played_at, club, yards, curve, fat)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (log_id, id) DO UPDATE SET fat = MAX(shots.fat, excluded.fat)
    WHERE shots.local_date = excluded.local_date AND shots.played_at = excluded.played_at
      AND shots.club = excluded.club AND shots.yards = excluded.yards AND shots.curve = excluded.curve
    RETURNING id
  `).bind(c.get("logId"), shot.id, shot.localDate, shot.playedAt, shot.club, shot.yards, shot.curve, Number(shot.fat)).first();
  if (!result) return c.json({ error: "This shot ID already has a different result." }, 409);
  return c.body(null, 204);
});

export default app;
