import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { contactLabels, curves, isLocalDate, localDateOf, newRevision, recordedAt, strikeZone, styles, type Shot } from "../shared/shot";
import { PracticeForm } from "./practice-form";
import { saveNewEntry } from "./practice-set";
import { openLog, useShotLog } from "./use-shot-log";
import "./style.css";

const timeLabel = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
function summary(shot: Shot) {
  const d = shot.details;
  return [shot.club, d?.style && styles[d.style], shot.yards !== null && `${shot.yards} yd`,
    shot.curve && curves[shot.curve], d?.consistency !== undefined && `일관성 ${d.consistency}%`,
    d?.contact !== undefined ? contactLabels[d.contact + 3] : shot.fat && "뒤땅",
    d?.strike && strikeZone(d.strike)].filter(Boolean).join(" · ");
}

function ShotLogger({ logId }: { logId: string }) {
  const [today, setToday] = useState(() => localDateOf(new Date()));
  const [chosenDate, setChosenDate] = useState("");
  const date = chosenDate || today;
  const { shots, save, pendingCount, writeError, readError, retry } = useShotLog(logId, date);
  const [storageError, setStorageError] = useState(false);
  const [editing, setEditing] = useState<Shot>();
  const [historySet, setHistorySet] = useState<string>();
  const latest = shots[0];
  const setCount = shots.filter(s => s.details?.kind === "set").length;
  const memberCounts = new Map<string, number>();
  for (const s of shots) {
    const id = s.details?.setId;
    if (id) memberCounts.set(id, (memberCounts.get(id) ?? 0) + 1);
  }
  const filter = historySet && shots.some(s => s.id === historySet) ? historySet : undefined;
  const visible = filter ? shots.filter(s => s.details?.setId === filter) : shots;
  useEffect(() => {
    const tick = () => setToday(localDateOf(new Date()));
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(tick, midnight.getTime() - Date.now() + 30);
    window.addEventListener("focus", tick);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", tick); };
  }, [today]);
  const selected = editing?.localDate === date ? editing : undefined;
  function persist(shot: Shot, isNew = false) {
    try {
      if (isNew) { saveNewEntry(localStorage, logId, shot, save); setHistorySet(undefined); }
      else save(shot);
      setStorageError(false);
      return true;
    }
    catch { setStorageError(true); return false; }
  }
  function edit(shot: Shot) {
    setEditing(shot);
    document.querySelector(".title-row")?.scrollIntoView({ block: "nearest" });
  }
  return <>
    <header className="mast"><div><span className="brand"><i aria-hidden="true" />Golf AI</span>
      <label className="date">연습일 <input type="date" value={date} onChange={e => {
        if (isLocalDate(e.target.value)) { setChosenDate(e.target.value === today ? "" : e.target.value); setEditing(undefined); setHistorySet(undefined); }
      }} /></label></div></header>
    <main>
      <div className="title-row"><h1>{selected ? "기록 수정" : "연습 기록"}</h1>
        <span>{date === today ? "오늘" : "선택일"} <b>{shots.length - setCount}</b>구 · <b>{setCount}</b>세트</span></div>
      <PracticeForm key={date + (selected?.id ?? "new")} entry={selected} logId={logId} shots={shots}
        date={date} onSave={persist} onDone={() => setEditing(undefined)} />
      <div className="last-shot"><div role="status"><small>방금 기록</small><strong>{latest ? summary(latest) : "첫 기록을 입력하세요"}</strong></div>
        <div className="quick-actions">{latest && <button type="button" onClick={() => edit(latest)}>수정</button>}
        <button type="button" disabled={!latest || latest.details?.kind === "set" || latest.fat || latest.details?.contact !== undefined}
          onClick={() => {
            if (latest) persist(latest.details ? { ...latest, fat: true, revision: newRevision(latest.revision) } : { ...latest, fat: true });
          }}>{latest?.fat ? "뒤땅 표시됨" : "방금 샷에 뒤땅"}</button></div>
      </div>
      {storageError && <p role="alert">기기에 저장하지 못했어요. 저장 공간을 확인하고 다시 눌러 주세요.</p>}
      {(pendingCount > 0 || readError || writeError) && <div role="status" className="sync">
        <span>{pendingCount > 0 ? `기기에 저장 · 전송 대기 ${pendingCount}건` : "기록을 불러오지 못했어요."}</span>
        {(readError || writeError) && <button type="button" className="link" onClick={retry}>다시 연결</button>}
      </div>}
      {shots.length > 0 && <section className="history"><div className="label-row">
        <h2>{filter ? `세트에 기록한 샷 · ${visible.length}구` : date === today ? "오늘 기록" : "연습 기록 목록"}</h2>
        {filter && <button type="button" className="link" onClick={() => setHistorySet(undefined)}>전체 기록</button>}</div>
        <ol tabIndex={0} aria-label="연습 기록 목록">{visible.map(s => <li key={s.id}><button type="button" onClick={() => edit(s)}>
          <span>{s.details?.kind === "set" ? "세트" : "샷"}</span><strong>{summary(s)}</strong>
          <time dateTime={new Date(recordedAt(s)).toISOString()}>{timeLabel.format(recordedAt(s))}</time></button>
          {s.details?.kind === "set" && memberCounts.has(s.id) && <button className="members" type="button"
            onClick={() => setHistorySet(s.id)}>샷 {memberCounts.get(s.id)}구 보기</button>}</li>)}</ol>
      </section>}
    </main>
  </>;
}

const root = createRoot(document.getElementById("root")!);
try { root.render(<ShotLogger logId={openLog()} />); }
catch { root.render(<main><h1>연습 기록</h1><p>기기 저장 공간을 사용할 수 있어야 샷을 기록할 수 있어요.</p></main>); }
