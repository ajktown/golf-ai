import { useRef, useState, type PointerEvent } from "react";
import { strikeZone, type Strike } from "../shared/shot";

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function StrikePad({ value, onChange }: { value?: Strike; onChange: (strike?: Strike) => void }) {
  const active = useRef<number | null>(null);
  const [preview, setPreview] = useState<Strike>();
  const point = preview ?? value;
  function position(e: PointerEvent<HTMLDivElement>): Strike {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(clamp((e.clientX - rect.left) / rect.width) * 1000) / 1000,
      y: Math.round(clamp((e.clientY - rect.top) / rect.height) * 1000) / 1000,
    };
  }
  return <div className="strike">
    <div className="label-row"><h3>페이스 타점 <small>{point ? strikeZone(point) : "미기록"}</small></h3>
      <button type="button" className="link" disabled={!value} onClick={() => onChange()}>타점 지우기</button></div>
    <div className="face-area"><span className="face-side">힐</span>
      <div className="face" role="group" tabIndex={0} aria-label="페이스 타점" aria-describedby="face-help"
        onPointerDown={e => {
          if (active.current !== null || e.button !== 0) return;
          active.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setPreview(position(e));
        }}
        onPointerMove={e => { if (active.current === e.pointerId) setPreview(position(e)); }}
        onPointerUp={e => {
          if (active.current !== e.pointerId) return;
          active.current = null;
          onChange(position(e)); setPreview(undefined);
        }}
        onLostPointerCapture={() => { active.current = null; setPreview(undefined); }}
        onKeyDown={e => {
          const step = e.shiftKey ? 0.1 : 0.025;
          const origin = value ?? { x: 0.5, y: 0.5 };
          const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0],
            ArrowUp: [0, -step], ArrowDown: [0, step], Enter: [0, 0], " ": [0, 0] };
          const move = moves[e.key];
          if (move) {
            e.preventDefault();
            onChange({ x: clamp(origin.x + move[0]), y: clamp(origin.y + move[1]) });
          }
        }}>
        {point && <span className="strike-dot" style={{ left: point.x * 100 + "%", top: point.y * 100 + "%" }} />}
      </div><span className="face-side">토</span></div>
    <small id="face-help">맞은 곳을 탭하거나 드래그 · 키보드는 방향키</small>
  </div>;
}
