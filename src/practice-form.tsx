import { useRef, useState } from "react";
import { clubs, contactLabels, curves, floors, hasResult, metrics, newRevision, styles,
  type Club, type Curve, type Details, type Kind, type Metric, type Shot, type Strike } from "../shared/shot";
import { StrikePad } from "./strike-pad";
import { openSet, setSlot } from "./practice-set";

const choices = Object.keys(clubs) as Club[];
const shapes = Object.keys(curves) as Curve[];
const arrows: Record<Curve, string> = { left: "↶", slightLeft: "↖", straight: "↑", slightRight: "↗", right: "↷" };
const measures = Object.keys(metrics) as Metric[];
const optionalNumber = (s: string) => s === "" ? undefined : Number(s);
const asText = (n?: number | null) => n == null ? "" : String(n);

function lastClub(): Club {
  const value = localStorage.getItem("golf-ai.club");
  return value && Object.hasOwn(clubs, value) ? value as Club : "7I";
}

type Props = { entry?: Shot; date: string; logId: string; shots: Shot[];
  onSave: (shot: Shot, isNew?: boolean) => boolean; onDone: () => void };

export function PracticeForm({ entry, date, logId, shots, onSave, onDone }: Props) {
  const d = entry?.details;
  const form = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<Kind>(d?.kind ?? "shot");
  const [club, setClub] = useState<Club>(() => entry?.club ?? lastClub());
  const [floor, setFloor] = useState(() => entry ? d?.floor ?? "" : localStorage.getItem("golf-ai.floor") ?? "1F");
  const [style, setStyle] = useState(() => entry ? d?.style ?? "" : localStorage.getItem("golf-ai.style") ?? "full");
  const [carry, setCarry] = useState(asText(entry?.yards));
  const [curve, setCurve] = useState<Curve | null>(entry?.curve ?? null);
  const [contact, setContact] = useState(d?.contact);
  const [strike, setStrike] = useState<Strike | undefined>(d?.strike);
  const [legacyFat, setLegacyFat] = useState(entry?.fat ?? false);
  const [numbers, setNumbers] = useState<Partial<Record<Metric, string>>>(() =>
    Object.fromEntries(Object.entries(d?.monitor ?? {}).map(([k, v]) => [k, String(v)])));
  const [left, setLeft] = useState({ curveYards: (d?.monitor?.curveYards ?? 0) < 0, offline: (d?.monitor?.offline ?? 0) < 0 });
  const [rate, setRate] = useState(asText(d?.consistency));
  const [balls, setBalls] = useState(asText(d?.balls));
  const [setup, setSetup] = useState(d?.setup ?? "");
  const [note, setNote] = useState(d?.note ?? "");
  const [custom, setCustom] = useState(false);
  const [impactId, setImpactId] = useState<string>();
  const [impactHint, setImpactHint] = useState("");
  const group = !entry && openSet(localStorage, setSlot(logId, date, club, style, floor));
  const members = group ? shots.filter(s => s.details?.setId === group.id) : [];
  const previous = kind === "shot" ? members[0] : undefined;
  const target = previous && previous.id === impactId ? previous : undefined;
  const displayedContact = target ? target.details?.contact : contact;
  const displayedStrike = target ? target.details?.strike : strike;
  const ungradedFat = target ? target.fat : legacyFat;

  const motionScale: Record<string, number> = { half: 0.7, third: 0.45, sixty: 0.8, halfApproach: 0.35, approach: 0.3, flip: 0.25 };
  const center = Math.round(clubs[club].center * (motionScale[style] ?? 1) / 5) * 5;
  const start = Math.max(0, center - 20);
  const presets = Array.from({ length: 9 }, (_, i) => start + 5 * i);
  const yards = optionalNumber(carry) ?? null;
  const monitor = Object.fromEntries(measures.filter(k => numbers[k] !== "" && numbers[k] !== undefined)
    .map(k => [k, Number(numbers[k])]));
  const details: Details = { ...d, kind, floor: floor ? floor as Details["floor"] : undefined,
    style: style ? style as Details["style"] : undefined, contact, strike, monitor,
    consistency: kind === "set" ? optionalNumber(rate) : undefined, balls: kind === "set" ? optionalNumber(balls) : undefined,
    setup: setup.trim() || undefined, note: note.trim() || undefined };

  function hasEntry(shape: Curve | null) {
    return hasResult(yards, shape, details) || (kind === "set" && (!!group || d?.finishedAt !== undefined));
  }
  function markImpact(change: Pick<Details, "contact" | "strike">) {
    setImpactHint("");
    if (target?.details) {
      const updated = { ...target.details, ...change };
      if (!hasResult(target.yards, target.curve, updated)) {
        setImpactHint("이 샷에 기록한 유일한 항목이에요."); return;
      }
      onSave({ ...target, details: updated, revision: newRevision(target.revision),
        fat: "contact" in change ? (change.contact ?? 0) < 0 : target.fat });
    } else {
      if ("contact" in change) { setContact(change.contact); setLegacyFat(false); }
      if ("strike" in change) setStrike(change.strike);
    }
  }
  function submit(shape: Curve | null) {
    if (!form.current?.reportValidity() || !hasEntry(shape)) return;
    const closing = kind === "set" && group ? group : undefined;
    const now = Date.now();
    const shot: Shot = { id: entry?.id ?? closing?.id ?? crypto.randomUUID(), localDate: date,
      playedAt: entry?.playedAt ?? closing?.startedAt ?? now, club, yards, curve: shape,
      fat: contact === undefined ? legacyFat : contact < 0,
      details: closing ? { ...details, finishedAt: Math.max(now, closing.startedAt) } : details,
      revision: newRevision(entry?.revision) };
    if (!onSave(shot, !entry)) return;
    if (entry) { onDone(); return; }
    setCarry(""); setCurve(null); setCustom(false); setContact(undefined); setStrike(undefined);
    setLegacyFat(false); setNumbers({}); setLeft({ curveYards: false, offline: false }); setRate(""); setBalls(""); setNote("");
    setImpactId(kind === "shot" ? shot.id : undefined); setImpactHint("");
    if (kind === "set" && group) setKind("shot");
  }
  return <form ref={form} className="practice" onSubmit={e => { e.preventDefault(); submit(curve); }}
    onChangeCapture={() => { setImpactId(undefined); setImpactHint(""); }}>
    <div className="toolbar">
      <div className="kind-group" role="group" aria-label="기록 유형">
        {(["shot", "set"] as const).map(k => <button type="button" key={k} disabled={!!entry && kind !== k}
          aria-pressed={k === kind} onClick={() => { setKind(k); setImpactId(undefined); setImpactHint(""); }}>{k === "shot" ? "한 샷" : "세트"}</button>)}</div>
      <label>클럽<select aria-label="클럽" value={club} onChange={e => {
        const next = e.target.value as Club; setClub(next);
        if (!entry) { localStorage.setItem("golf-ai.club", next); setCarry(""); }
      }}>{choices.map(id => <option key={id} value={id}>{clubs[id].name}</option>)}</select></label>
      <label>스윙<select aria-label="스윙" value={style} onChange={e => {
        setStyle(e.target.value); if (!entry) localStorage.setItem("golf-ai.style", e.target.value);
      }}><option value="">미기록</option>{Object.entries(styles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>층<select aria-label="층" value={floor} onChange={e => {
        setFloor(e.target.value); if (!entry) localStorage.setItem("golf-ai.floor", e.target.value);
      }}><option value="">미기록</option>{floors.map(f => <option key={f}>{f}</option>)}</select></label>
    </div>
    <div className="panels">
      <section className="panel shot-panel">
        <div className="label-row"><h2>거리와 구질</h2>
          <button type="button" className="link" aria-pressed={custom} onClick={() => setCustom(!custom)}>{custom ? "거리 버튼" : "직접 입력"}</button></div>
        <h3>캐리 <small>yd</small>{carry && <output className="selection"> {carry}</output>}</h3>
        {custom ? <label className="custom">직접 입력 거리<input type="number" inputMode="decimal" min="0" max="500" step="any"
          value={carry} autoFocus onChange={e => setCarry(e.target.value)} /></label>
          : <div className="distances">{presets.map(n => <button type="button" key={n} aria-pressed={carry === String(n)}
            onClick={() => { setImpactId(undefined); setImpactHint(""); setCarry(carry === String(n) ? "" : String(n)); }}>{n}</button>)}</div>}
        <h3>휨 <small>{kind === "shot" && !entry ? "거리 후 선택하면 저장" : "방향과 정도"}</small></h3>
        <div className="curves">{shapes.map(key => <button type="button" key={key} aria-pressed={curve === key}
          onClick={() => { setImpactId(undefined); setImpactHint(""); if (kind === "shot" && !entry && yards !== null) submit(key); else setCurve(curve === key ? null : key); }}>
          <span aria-hidden="true">{arrows[key]}</span>{curves[key]}</button>)}</div>
        {kind === "set" && <div className="pair set-fields"><label>일관성 (%)<input type="number" inputMode="decimal" min="0" max="100" step="any"
          value={rate} onChange={e => setRate(e.target.value)} /></label><label>공 개수<input type="number" inputMode="numeric" min="1" max="999"
          value={balls} onChange={e => setBalls(e.target.value)} /></label></div>}
      </section>
      <section className="panel contact-panel"><div className="label-row"><h2>임팩트</h2>
        {previous && <div className="impact-target" role="group" aria-label="임팩트 입력 대상">
          <button type="button" aria-pressed={!!target} onClick={() => { setImpactId(previous.id); setImpactHint(""); }}>방금 샷</button>
          <button type="button" aria-pressed={!target} onClick={() => { setImpactId(undefined); setImpactHint(""); }}>다음 샷</button>
        </div>}</div>
        <h3>타격감 <small>{displayedContact === undefined ? (ungradedFat ? "뒤땅 · 강도 미기록" : "미기록") : contactLabels[displayedContact + 3]}</small></h3>
        <div className="contact-scale" role="group" aria-label="타격감">
          {contactLabels.map((label, i) => <button type="button" key={label} aria-label={label} aria-pressed={displayedContact === i - 3}
            onClick={() => markImpact({ contact: displayedContact === i - 3 ? undefined : i - 3 })}>
            {["심", "중", "약", "정타", "약", "중", "심"][i]}</button>)}</div>
        <div className="scale-ends"><span>뒤땅 · Fat</span><span>얇음 · Thin</span></div>
        <StrikePad value={displayedStrike} onChange={value => markImpact({ strike: value })} />
        {impactHint && <small role="status">{impactHint}</small>}
      </section>
      <section className="panel monitor-panel"><h2>런치 모니터</h2>
        <div className="measure-grid">{measures.map(k => {
          const m = metrics[k];
          const signed = k === "curveYards" || k === "offline";
          const val = numbers[k] ?? "";
          return <div key={k} className="measure"><label htmlFor={"measure-" + k}>{m.label} <small>{m.unit}</small></label><span className="number-box">
            {signed && <button type="button" aria-label={m.label + " 방향 " + (left[k] ? "좌" : "우")}
              onClick={e => { e.preventDefault(); const next = !left[k]; setLeft({ ...left, [k]: next });
                if (val !== "") setNumbers({ ...numbers, [k]: String(Math.abs(Number(val)) * (next ? -1 : 1)) }); }}>{left[k] ? "좌" : "우"}</button>}
            <input id={"measure-" + k} aria-label={m.label} type="number" inputMode="decimal" min={signed ? 0 : m.min} max={m.max} step="any"
              value={signed && val !== "" ? Math.abs(Number(val)) : val} onChange={e => {
                const s = e.target.value; setNumbers({ ...numbers, [k]: signed && s !== "" && left[k] ? String(-Number(s)) : s });
              }} /></span></div>;
        })}</div>
      </section>
    </div>
    <div className="notes"><label>셋업 · 볼 위치<input maxLength={500} value={setup} onChange={e => setSetup(e.target.value)} /></label>
      <label>연습 메모<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="actions">{group && <small>진행 중 · 기록 {members.length}구</small>}
        {entry && <button type="button" className="secondary" onClick={onDone}>수정 취소</button>}
        <button type="submit" className="primary" disabled={!hasEntry(curve)}>{entry ? "수정 저장" : kind === "set" ? group ? "세트 마감" : "세트 저장" : "샷 저장"}</button></div></div>
  </form>;
}
