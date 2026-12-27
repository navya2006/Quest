"use client";
import { useEffect, useRef, useState } from "react";
import type { PlayStep } from "../lib/workout";
import { Bar, Modal } from "./ui";

let audio: AudioContext | null = null;
/** Browsers only allow sound after a tap, so this is primed by the Start button. */
export const primeSound = () => { try { audio ??= new AudioContext(); void audio.resume(); } catch { /* no sound on this device */ } };
const beep = () => {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  g.gain.value = 0.15;
  o.frequency.value = 880;
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.25);
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Counts from the wall clock, so it stays right if the screen sleeps or the tab is in the background. */
function Timer({ seconds, autoStart, onDone }: { seconds: number; autoStart: boolean; onDone: () => void }) {
  const [left, setLeft] = useState(seconds);
  const [endAt, setEndAt] = useState<number | null>(() => (autoStart ? Date.now() + seconds * 1000 : null));
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (endAt === null) return;
    const tick = () => {
      const now = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setLeft(now);
      if (now === 0) { window.clearInterval(t); beep(); done.current(); }
    };
    const t = window.setInterval(tick, 200);
    return () => window.clearInterval(t);
  }, [endAt]);
  return (
    <>
      <div className="display num" style={{ fontSize: 64, lineHeight: 1.1 }} role="timer">{clock(left)}</div>
      <button type="button" className="btn" onClick={() => setEndAt(endAt === null ? Date.now() + left * 1000 : null)}>{endAt !== null ? "Pause" : left === seconds ? "Start timer" : "Resume"}</button>
    </>
  );
}

export default function WorkoutPlayer({ steps, at, onMove, onFinish, onClose }: { steps: PlayStep[]; at: number; onMove: (i: number) => void; onFinish: (tough: boolean) => void; onClose: () => void }) {
  const step = steps[at];
  return (
    <Modal title={step ? step.title : "Done. How was it?"} onClose={onClose} wide>
      <div style={{ display: "grid", gap: 14, justifyItems: "center", textAlign: "center" }}>
        <div style={{ width: "100%" }}><Bar value={at / steps.length} label="How far through the session" /></div>
        {step ? (
          <>
            {step.count && <b style={{ fontSize: 24 }}>{step.count}</b>}
            <p className="muted" style={{ maxWidth: 420 }}>{step.how}</p>
            {step.seconds && <Timer key={at} seconds={step.seconds} autoStart={!step.wait} onDone={() => onMove(at + 1)} />}
            <div className="row" style={{ justifyContent: "center" }}>
              <button type="button" className="btn" disabled={at === 0} onClick={() => onMove(at - 1)}>Back</button>
              <button type="button" className="btn primary" onClick={() => onMove(at + 1)}>{step.seconds ? "Skip" : "Done, next"}</button>
            </div>
            {steps[at + 1] && <span className="small muted">Next: {steps[at + 1].title}</span>}
          </>
        ) : (
          <>
            <p className="muted" style={{ maxWidth: 420 }}>A tough session still counts. It just keeps you on this step a little longer.</p>
            <div className="row" style={{ justifyContent: "center" }}>
              <button type="button" className="btn primary" onClick={() => onFinish(false)}>Felt good</button>
              <button type="button" className="btn" onClick={() => onFinish(true)}>That was tough</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
