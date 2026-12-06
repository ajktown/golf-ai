export const clubs = {
  "1W": { name: "드라이버", center: 240 },
  "3W": { name: "3번 우드", center: 215 },
  "5W": { name: "5번 우드", center: 200 },
  "4H": { name: "4번 하이브리드", center: 190 },
  "5H": { name: "5번 하이브리드", center: 180 },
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

export interface Shot {
  id: string;
  localDate: string;
  playedAt: number;
  club: Club;
  yards: number;
  curve: Curve;
  fat: boolean;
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
    && typeof shot.yards === "number" && Number.isInteger(shot.yards) && shot.yards >= 0 && shot.yards <= 500
    && typeof shot.curve === "string" && Object.hasOwn(curves, shot.curve)
    && typeof shot.fat === "boolean";
}
