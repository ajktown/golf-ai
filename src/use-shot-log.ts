import { useCallback, useEffect, useRef, useState } from "react";
import { isShot, isUuid, localDateOf, type Shot } from "../shared/shot";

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
    const fat = shot.fat || byId.get(shot.id)?.fat === true;
    byId.set(shot.id, { ...shot, fat });
  }
  return [...byId.values()].sort((a, b) => b.playedAt - a.playedAt || b.id.localeCompare(a.id));
}

export function useShotLog(logId: string) {
  const prefix = `golf-ai.pending.${logId}.`;
  const [shots, setShots] = useState<Shot[]>(() => pendingShots(prefix));
  const [pendingCount, setPendingCount] = useState(() => pendingShots(prefix).length);
  const [date, setDate] = useState(() => localDateOf(new Date()));
  const [readError, setReadError] = useState(false);
  const [writeError, setWriteError] = useState(false);
  const sending = useRef(false);

  const refresh = useCallback(async () => {
    const today = localDateOf(new Date());
    setDate(today);
    try {
      const response = await fetch(`/api/shots?date=${today}`, { headers: { "X-Practice-Log": logId } });
      if (!response.ok) throw new Error("Could not load shots");
      const rows: unknown = await response.json();
      if (!Array.isArray(rows) || !rows.every(isShot)) throw new Error("Invalid shot history");
      setShots(previous => mergeShots(previous, rows));
      setReadError(false);
    } catch {
      setReadError(true);
    }
  }, [logId]);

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
        // The tag has its own key so an earlier write from another tab cannot erase it.
        const key = prefix + shot.id;
        localStorage.removeItem(key);
        if (shot.fat) localStorage.removeItem(key + ".fat");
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
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(retry, midnight.getTime() - Date.now() + 50);
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
      window.removeEventListener("storage", onStorage);
    };
  }, [date, prefix, refresh, retry]);

  function save(shot: Shot) {
    localStorage.setItem(prefix + shot.id + (shot.fat ? ".fat" : ""), JSON.stringify(shot));
    setDate(localDateOf(new Date()));
    setShots(previous => mergeShots(previous, [shot]));
    setPendingCount(pendingShots(prefix).length);
    void sync();
  }

  return { shots: shots.filter(shot => shot.localDate === date), date, save,
    pendingCount, readError, writeError, retry };
}
