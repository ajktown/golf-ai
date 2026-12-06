export const clubs = {
  "1W": { name: "드라이버", center: 240 },
  "3W": { name: "3번 우드", center: 215 },
  "5W": { name: "5번 우드", center: 200 },
  "4H": { name: "4번 하이브리드", center: 190 },
  "5H": { name: "5번 하이브리드", center: 180 },
  "6H": { name: "6번 하이브리드", center: 170 },
  "4U": { name: "4번 유틸리티 아이언", center: 190 },
  "4I": { name: "4번 아이언", center: 195 },
  "5I": { name: "5번 아이언", center: 185 },
  "6I": { name: "6번 아이언", center: 180 },
  "7I": { name: "7번 아이언", center: 170 },
  "8I": { name: "8번 아이언", center: 155 },
  "9I": { name: "9번 아이언", center: 140 },
  PW: { name: "피칭 웨지", center: 120 },
  GW: { name: "갭 웨지", center: 95 },
  SW: { name: "샌드 웨지", center: 75 },
  LW: { name: "로브 웨지", center: 55 },
  "50°": { name: "50° 웨지", center: 105 },
  "52°": { name: "52° 웨지", center: 100 },
  "56°": { name: "56° 웨지", center: 80 },
  "60°": { name: "60° 웨지", center: 60 },
} as const;

export const curves = {
  left: "좌로 크게",
  slightLeft: "좌로 조금",
  straight: "직선",
  slightRight: "우로 조금",
  right: "우로 크게",
} as const;

export type Club = keyof typeof clubs;
export type Curve = keyof typeof curves;

export const styles = { full: "풀", half: "하프", third: "⅓ 스윙", sixty: "60% 스윙",
  halfApproach: "하프 어프로치", approach: "어프로치", flip: "플립" } as const;
export const floors = ["1F", "2F", "3F"] as const;
export const contactLabels = ["뒤땅 심함", "뒤땅 보통", "뒤땅 약함", "정타", "얇음 약함", "얇음 보통", "얇음 심함"] as const;
export const metrics = {
  total: { label: "총거리", unit: "yd", min: 0, max: 600 },
  ballSpeed: { label: "볼 스피드", unit: "mph", min: 0, max: 300 },
  launch: { label: "발사각", unit: "°", min: -90, max: 90 },
  apex: { label: "최고점", unit: "yd", min: 0, max: 200 },
  hangTime: { label: "체공 시간", unit: "s", min: 0, max: 30 },
  landing: { label: "낙하각", unit: "°", min: 0, max: 90 },
  curveYards: { label: "휜 거리", unit: "yd ±", min: -300, max: 300 },
  offline: { label: "최종 좌우 편차", unit: "yd ±", min: -500, max: 500 },
} as const;
export type Metric = keyof typeof metrics;
export type Strike = { x: number; y: number };
export function strikeZone({ x, y }: Strike): string {
  const horizontal = x < 1 / 3 ? "힐" : x > 2 / 3 ? "토" : "중앙";
  const vertical = y < 1 / 3 ? "상단" : y > 2 / 3 ? "하단" : "";
  return [horizontal, vertical].filter(Boolean).join(" ");
}
export type Kind = "shot" | "set";
export interface Details {
  kind: Kind;
  setId?: string;
  finishedAt?: number;
  floor?: typeof floors[number];
  style?: keyof typeof styles;
  contact?: number; // -3 (very fat) through 0 (solid) to +3 (very thin)
  strike?: Strike; // x: heel to toe, y: high to low
  monitor?: Partial<Record<Metric, number>>;
  consistency?: number;
  balls?: number;
  setup?: string;
  note?: string;
}

export interface Shot {
  id: string;
  localDate: string;
  playedAt: number;
  club: Club;
  yards: number | null;
  curve: Curve | null;
  fat: boolean;
  details?: Details;
  revision?: string;
}

export function recordedAt(shot: Shot): number {
  return shot.details?.finishedAt ?? shot.playedAt;
}

export function newRevision(previous = ""): string {
  const time = Math.max(Date.now(), Number(previous.slice(0, 13)) + 1);
  return String(time).padStart(13, "0") + "." + crypto.randomUUID();
}

export function hasResult(yards: Shot["yards"], curve: Shot["curve"], d: Details): boolean {
  return yards !== null || curve !== null || d.contact !== undefined || !!d.strike
    || Object.keys(d.monitor ?? {}).length > 0 || d.consistency !== undefined || d.balls !== undefined || !!d.note?.trim();
}

function between(n: unknown, min: number, max: number): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
}

function validDetails(d: Details): boolean {
  if (!d || typeof d !== "object" || (d.kind !== "shot" && d.kind !== "set")) return false;
  if (d.setId !== undefined && (d.kind !== "shot" || !isUuid(d.setId))) return false;
  if (d.finishedAt !== undefined && !(d.kind === "set" && Number.isSafeInteger(d.finishedAt)
    && between(d.finishedAt, 0, 8640000000000000))) return false;
  if (d.floor !== undefined && !floors.includes(d.floor)) return false;
  if (d.style !== undefined && !Object.hasOwn(styles, d.style)) return false;
  if (d.contact !== undefined && !(between(d.contact, -3, 3) && Number.isInteger(d.contact))) return false;
  if (d.strike !== undefined && !(d.strike && between(d.strike.x, 0, 1) && between(d.strike.y, 0, 1))) return false;
  if (d.consistency !== undefined && !(d.kind === "set" && between(d.consistency, 0, 100))) return false;
  if (d.balls !== undefined && !(d.kind === "set" && between(d.balls, 1, 999) && Number.isInteger(d.balls))) return false;
  if (d.monitor !== undefined && (!d.monitor || typeof d.monitor !== "object" || Array.isArray(d.monitor)
    || !Object.entries(d.monitor).every(([key, n]) => Object.hasOwn(metrics, key)
      && between(n, metrics[key as Metric].min, metrics[key as Metric].max)))) return false;
  return [d.note, d.setup].every(s => s === undefined || (typeof s === "string" && s.length <= 500));
}

export function localDateOf(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isLocalDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);
}

export function isShot(value: unknown): value is Shot {
  if (!value || typeof value !== "object") return false;
  const shot = value as Partial<Shot>;
  return isUuid(shot.id) && isLocalDate(shot.localDate)
    && typeof shot.playedAt === "number" && Number.isSafeInteger(shot.playedAt)
    && shot.playedAt >= 0 && shot.playedAt <= 8640000000000000
    && typeof shot.club === "string" && Object.hasOwn(clubs, shot.club)
    && (shot.yards === null || between(shot.yards, 0, 500))
    && (shot.curve === null || (typeof shot.curve === "string" && Object.hasOwn(curves, shot.curve)))
    && typeof shot.fat === "boolean"
    && (shot.details === undefined
      ? shot.revision === undefined && shot.yards !== null && Number.isInteger(shot.yards) && shot.curve !== null
      : typeof shot.revision === "string" && /^\d{13}\./.test(shot.revision) && isUuid(shot.revision.slice(14))
        && validDetails(shot.details)
        && (shot.details.finishedAt === undefined || shot.details.finishedAt >= shot.playedAt)
        && (hasResult(shot.yards, shot.curve, shot.details) || shot.details.finishedAt !== undefined)
        && (shot.details.contact === undefined || shot.fat === (shot.details.contact < 0)));
}
