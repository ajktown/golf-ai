import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test, { type TestContext } from "node:test";
import app from "../worker/index.ts";
import { newRevision, type Shot } from "../shared/shot.ts";

const logId = "00000000-0000-4000-8000-000000000001";
const otherLog = "00000000-0000-4000-8000-000000000002";
const shot: Shot = {
  id: "00000000-0000-4000-8000-000000000003",
  localDate: "2026-05-20", playedAt: Date.UTC(2026, 4, 20, 4),
  club: "7I", yards: 170, curve: "slightRight", fat: false,
};

function practice(t: TestContext, legacy?: Shot) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/0001_shots.sql", import.meta.url), "utf8"));
  if (legacy) db.prepare("INSERT INTO shots VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    logId, legacy.id, legacy.localDate, legacy.playedAt, legacy.club, legacy.yards, legacy.curve, Number(legacy.fat));
  db.exec(readFileSync(new URL("../migrations/0002_practice_entries.sql", import.meta.url), "utf8"));
  const DB = {
    prepare(sql: string) {
      const stmt = db.prepare(sql);
      return {
        bind(...args: (number | string)[]) {
          return { all: () => ({ results: stmt.all(...args) }), first: () => stmt.get(...args) };
        },
      };
    },
  };
  return {
    put: (body: Shot, log = logId) => app.request("/api/shots/" + body.id, {
      method: "PUT", headers: { "X-Practice-Log": log, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }, { DB }),
    get: (date = shot.localDate, log = logId) => app.request("/api/shots?date=" + date, {
      headers: { "X-Practice-Log": log },
    }, { DB }),
  };
}

test("a contact tag survives an older retry without counting the shot twice", async t => {
  const api = practice(t);
  assert.equal((await api.put({ ...shot, fat: true })).status, 204);
  assert.equal((await api.put(shot)).status, 204);
  assert.equal((await api.put(shot)).status, 204);
  assert.deepEqual(await (await api.get()).json(), [{ ...shot, fat: true }]);
});

test("a tag can be added immediately after recording and shot ID collisions are rejected", async t => {
  const api = practice(t);
  assert.equal((await api.put(shot)).status, 204);
  assert.equal((await api.put({ ...shot, fat: true })).status, 204);
  assert.equal((await api.put({ ...shot, yards: 200 })).status, 409);
  assert.deepEqual(await (await api.get()).json(), [{ ...shot, fat: true }]);
});

test("history is isolated by browser log and practice day, newest shot first", async t => {
  const api = practice(t);
  const next = { ...shot, id: "00000000-0000-4000-8000-000000000004", playedAt: shot.playedAt + 1000 };
  for (const entry of [shot, next]) assert.equal((await api.put(entry)).status, 204);
  assert.deepEqual(await (await api.get()).json(), [next, shot]);
  assert.deepEqual(await (await api.get("2026-05-21")).json(), []);
  assert.deepEqual(await (await api.get(shot.localDate, otherLog)).json(), []);
});

test("invalid distances, dates, curves and log identifiers are rejected", async t => {
  const api = practice(t);
  assert.equal((await api.put({ ...shot, yards: 501 })).status, 400);
  assert.equal((await api.put({ ...shot, curve: "constructor" } as unknown as Shot)).status, 400);
  assert.equal((await api.get("2026-02-31")).status, 400);
  assert.equal((await api.get(shot.localDate, "unknown")).status, 400);
});

test("migrated shots keep ungraded fat contact and can receive a corrected strike", async t => {
  const old = { ...shot, fat: true };
  const api = practice(t, old);
  assert.deepEqual(await (await api.get()).json(), [old]);
  const edit: Shot = { ...shot, revision: newRevision(), details: { kind: "shot", contact: 2, strike: { x: 0.8, y: 0.2 } } };
  assert.equal((await api.put(edit)).status, 204);
  assert.equal((await api.put(old)).status, 204);
  assert.deepEqual(await (await api.get()).json(), [edit]);
});

test("partial sets retain zero consistency and no distance, direction or invented ball count", async t => {
  const api = practice(t);
  const set: Shot = { ...shot, yards: null, curve: null, revision: newRevision(), details: { kind: "set", consistency: 0 } };
  assert.equal((await api.put(set)).status, 204);
  const full: Shot = { ...set, revision: newRevision(set.revision), details: { ...set.details!, balls: 12,
    monitor: { total: 168, ballSpeed: 115, launch: 18, apex: 24, hangTime: 4.6, landing: 42, curveYards: -5, offline: 0 } } };
  assert.equal((await api.put(full)).status, 204);
  assert.equal((await api.put(set)).status, 204);
  assert.deepEqual(await (await api.get()).json(), [full]);
});

test("the capture API validates severity, normalized face coordinates and measured units", async t => {
  const api = practice(t);
  const base: Shot = { ...shot, revision: newRevision(), details: { kind: "shot" } };
  for (const details of [{ contact: 4 }, { strike: { x: 1.2, y: 0.2 } }, { monitor: { hangTime: -1 } },
    { kind: "set", consistency: 101 }, { balls: 3 }]) {
    assert.equal((await api.put({ ...base, details: { kind: "shot", ...details } } as Shot)).status, 400);
  }
  assert.equal((await api.put({ ...base, yards: null, curve: null })).status, 400);
  assert.equal((await api.put({ ...base, yards: null, curve: null, details: { kind: "shot", contact: 0 } })).status, 204);
});
