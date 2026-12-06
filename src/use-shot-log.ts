import { useCallback, useEffect, useRef, useState } from "react";
import { isShot, isUuid, recordedAt, type Shot } from "../shared/shot";

export function openLog(): string {
  const key = "golf-ai.log";
  const saved = localStorage.getItem(key);
  if (isUuid(saved)) return saved;
  const id = crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}

function pendingShots(prefix: string): Shot[] {
  const shots: Shot[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isShot(value)) shots.push(value);
  }
  return mergeShots([], shots);
}

function mergeShots(previous: Shot[], incoming: Shot[]): Shot[] {
  const byId = new Map(previous.map(shot => [shot.id, shot]));
  for (const shot of incoming) {
    const prior = byId.get(shot.id);
    if (!prior || (shot.revision ?? "") > (prior.revision ?? "")) byId.set(shot.id, shot);
    else if (!prior.revision && !shot.revision && shot.fat) byId.set(shot.id, { ...prior, fat: true });
  }
  return [...byId.values()].sort((a, b) => recordedAt(b) - recordedAt(a) || b.id.localeCompare(a.id));
}

export function useShotLog(logId: string, date: string) {
  const prefix = `golf-ai.pending.${logId}.`;
  const [shots, setShots] = useState<Shot[]>(() => pendingShots(prefix));
  const [pendingCount, setPendingCount] = useState(() => pendingShots(prefix).length);
  const [readError, setReadError] = useState(false);
  const [writeError, setWriteError] = useState(false);
  const sending = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/shots?date=${date}`, { headers: { "X-Practice-Log": logId } });
      if (!response.ok) throw new Error("Could not load shots");
      const rows: unknown = await response.json();
      if (!Array.isArray(rows) || !rows.every(isShot)) throw new Error("Invalid shot history");
      setShots(previous => mergeShots(previous, rows));
      setReadError(false);
    } catch {
      setReadError(true);
    }
  }, [logId, date]);

  const sync = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      let pending = pendingShots(prefix);
      while (pending.length > 0) {
        const shot = pending[0];
        const body = JSON.stringify(shot);
        const response = await fetch(`/api/shots/${shot.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", "X-Practice-Log": logId },
          body,
        });
        if (!response.ok) throw new Error("Could not save shot");
        const key = prefix + shot.id;
        // Each edit has its own key. Only acknowledge revisions included in this upload.
        for (const stored of Object.keys(localStorage)) {
          if (stored.startsWith(key + ".r.") && stored.slice((key + ".r.").length) <= (shot.revision ?? "")) {
            localStorage.removeItem(stored);
          }
        }
        localStorage.removeItem(key);
        if (shot.fat || shot.revision) localStorage.removeItem(key + ".fat");
        pending = pendingShots(prefix);
        setPendingCount(pending.length);
      }
      setWriteError(false);
    } catch {
      setWriteError(true);
    } finally {
      sending.current = false;
    }
  }, [logId, prefix]);

  const retry = useCallback(() => {
    void refresh();
    void sync();
  }, [refresh, sync]);

  useEffect(() => {
    retry();
    function onStorage(event: StorageEvent) {
      if (!event.key?.startsWith(prefix)) return;
      const pending = pendingShots(prefix);
      setPendingCount(pending.length);
      setShots(previous => mergeShots(previous, pending));
      if (!event.newValue) void refresh();
    }
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
      window.removeEventListener("storage", onStorage);
    };
  }, [date, prefix, refresh, retry]);

  function save(shot: Shot) {
    const suffix = shot.revision ? ".r." + shot.revision : shot.fat ? ".fat" : "";
    localStorage.setItem(prefix + shot.id + suffix, JSON.stringify(shot));
    setShots(previous => mergeShots(previous, [shot]));
    setPendingCount(pendingShots(prefix).length);
    void sync();
  }

  return { shots: shots.filter(shot => shot.localDate === date), date, save,
    pendingCount, readError, writeError, retry };
}
