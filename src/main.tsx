import { useState } from "react";
import { createRoot } from "react-dom/client";
import { clubs, curves, localDateOf, type Club, type Curve, type Shot } from "../shared/shot";
import { openLog, useShotLog } from "./use-shot-log";
import "./style.css";

const clubIds = Object.keys(clubs) as Club[];
const curveIds = Object.keys(curves) as Curve[];
const arrows: Record<Curve, string> = { left: "↶", slightLeft: "↖", straight: "↑", slightRight: "↗", right: "↷" };
const dateLabel = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short" });
const timeLabel = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

function ShotLogger({ logId }: { logId: string }) {
  const { shots, date, save, pendingCount, writeError, readError, retry } = useShotLog(logId);
  const [club, setClub] = useState<Club>(() => {
    const last = localStorage.getItem("golf-ai.club");
    return last && Object.hasOwn(clubs, last) ? last as Club : "7I";
  });
  const [yards, setYards] = useState<number | null>(null);
  const [custom, setCustom] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [storageError, setStorageError] = useState(false);
  const latest = shots[0];
  const center = clubs[club].center;
  const presets = Array.from({ length: 9 }, (_, i) => center + (i - 4) * 5);
  const parsed = Number(customValue);
  const distance = custom ? (/^\d{1,3}$/.test(customValue) && parsed <= 500 ? parsed : null) : yards;

  function clearDistance() {
    setYards(null);
    setCustom(false);
    setCustomValue("");
  }

  function persist(shot: Shot): boolean {
    try {
      save(shot);
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }

  function record(curve: Curve) {
    if (distance === null) return;
    const now = new Date();
    if (persist({ id: crypto.randomUUID(), localDate: localDateOf(now), playedAt: now.getTime(),
      club, yards: distance, curve, fat: false })) clearDistance();
  }

  return <>
    <header className="mast"><div className="mast-inner">
      <span className="brand"><span className="flag" aria-hidden="true" />Golf AI</span>
      <span className="today">{dateLabel.format(new Date(date + "T12:00:00"))}</span>
    </div></header>
    <main>
      <div className="title-row"><h1>샷 기록</h1><span className="count">오늘 <b>{shots.length}</b>구</span></div>
      <section className="panel" aria-label="샷 입력">
        <div className="club-row">
          <label htmlFor="club">클럽</label>
          <select id="club" value={club} onChange={e => {
            const next = e.target.value as Club;
            setClub(next);
            clearDistance();
            localStorage.setItem("golf-ai.club", next);
          }}>{clubIds.map(id => <option key={id} value={id}>{clubs[id].name}</option>)}</select>
        </div>
        <div className="inputs">
          <div className="section-label"><h2 id="distance-title">거리 <small>yd</small></h2>
            <button type="button" className="text-button" aria-pressed={custom} onClick={() => {
              setCustom(!custom); setYards(null); setCustomValue("");
            }}>{custom ? "기본 거리" : "직접 입력"}</button></div>
          {custom ? <label className="custom">거리 (0–500 yd)
            <input aria-label="직접 입력 거리" type="text" inputMode="numeric" autoFocus
              value={customValue} onChange={e => setCustomValue(e.target.value)} />
          </label> : <div className="distances" role="group" aria-labelledby="distance-title">
            {presets.map(n => <button type="button" key={n} aria-pressed={yards === n}
              onClick={() => setYards(n)}>{n}</button>)}
          </div>}
          <h2 id="curve-title" className="curve-title">휨 <small>선택하면 저장</small></h2>
          <div className="curves" role="group" aria-labelledby="curve-title">
            {curveIds.map(id => <button type="button" key={id} disabled={distance === null}
              onClick={() => record(id)}><span aria-hidden="true">{arrows[id]}</span>{curves[id]}</button>)}
          </div>
        </div>
      </section>
      <div className="last-shot">
        <div role="status"><small>방금 친 샷</small><strong>{latest
          ? `${latest.club} · ${latest.yards} yd · ${curves[latest.curve]}`
          : "첫 샷을 입력하세요"}</strong></div>
        <button type="button" className="tag" disabled={!latest || latest.fat} onClick={() => {
          if (latest) persist({ ...latest, fat: true });
        }}>{latest?.fat ? "뒤땅 표시됨" : "방금 샷에 뒤땅"}</button>
      </div>
      {storageError && <p role="alert">기기에 저장하지 못했어요. 저장 공간을 확인하고 다시 눌러 주세요.</p>}
      {(pendingCount > 0 || readError || writeError) && <div role="status" className="sync">
        <span>{pendingCount > 0 ? `기기에 저장 · 전송 대기 ${pendingCount}구`
          : "오늘 기록을 불러오지 못했어요."}</span>
        {(readError || writeError) && <button type="button" className="text-button" onClick={retry}>다시 연결</button>}
      </div>}
      {shots.length > 0 && <section className="history">
        <h2>오늘 기록</h2>
        <ol>{shots.map((shot, i) => <li key={shot.id}>
          <span className="ordinal">{shots.length - i}구</span>
          <span>{shot.club} <strong>{shot.yards} yd</strong></span>
          <span>{curves[shot.curve]}{shot.fat && <em>뒤땅</em>}</span>
          <time dateTime={new Date(shot.playedAt).toISOString()}>{timeLabel.format(shot.playedAt)}</time>
        </li>)}</ol>
      </section>}
    </main>
  </>;
}

const root = createRoot(document.getElementById("root")!);
try {
  root.render(<ShotLogger logId={openLog()} />);
} catch {
  root.render(<main><h1>샷 기록</h1><p>기기 저장 공간을 사용할 수 있어야 샷을 기록할 수 있어요.</p></main>);
}
