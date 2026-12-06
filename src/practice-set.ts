import { isUuid, type Club, type Shot } from "../shared/shot.ts";

type SetStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function setSlot(logId: string, date: string, club: Club, style = "", floor = "") {
  return ["golf-ai.set", logId, date, club, style, floor].join(".");
}

export function openSet(storage: SetStorage, key: string) {
  const value = storage.getItem(key);
  if (!value) return;
  const [time, id] = value.split("/");
  const startedAt = Number(time);
  if (isUuid(id) && Number.isSafeInteger(startedAt) && startedAt > 0) return { id, startedAt };
}

// A set starts with its first shot. Its closing summary uses the same ID even on a retry.
export function saveNewEntry(storage: SetStorage, logId: string, shot: Shot, save: (shot: Shot) => void) {
  const d = shot.details!;
  const key = setSlot(logId, shot.localDate, shot.club, d.style, d.floor);
  let group = openSet(storage, key);
  if (d.kind === "shot") {
    const isFirst = !group;
    if (!group) {
      group = { id: crypto.randomUUID(), startedAt: shot.playedAt };
      storage.setItem(key, group.startedAt + "/" + group.id);
    }
    try {
      save({ ...shot, details: { ...d, setId: group.id } });
    } catch (error) {
      if (isFirst && openSet(storage, key)?.id === group.id) storage.removeItem(key);
      throw error;
    }
  } else {
    save(shot);
    if (d.finishedAt !== undefined && openSet(storage, key)?.id === shot.id) storage.removeItem(key);
  }
}
