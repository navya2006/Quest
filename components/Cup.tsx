/** One day, drawn as a cup: the china shows the mood, the coffee gets milkier as the day gets better. */
import { MOOD_COLOR } from "./common";

export const MOOD_NAME = ["No mood", "Rough", "Low", "Okay", "Good", "Great"];
const COFFEE = ["#b9a6a0", "#3b2218", "#6b3f2a", "#935f3c", "#bd8a5e", "#dcb588"];

export default function Cup({ mood, empty }: { mood: number; empty?: boolean }) {
  if (empty)
    return (
      <svg className="cup" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M10 20 H34 V28 C34 35 29 40 22 40 S10 35 10 28Z M34 23 h2 a5 5 0 0 1 0 10 h-3" fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth="1.8" strokeDasharray="3 3" />
      </svg>
    );
  const china = mood ? MOOD_COLOR[mood] : "#efe3de";
  return (
    <svg className="cup" viewBox="0 0 48 48" aria-hidden="true">
      {mood >= 4 && <path d="M18 14 c-3 -3 3 -5 0 -9 M27 14 c-3 -3 3 -5 0 -9" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.8" strokeLinecap="round" />}
      <ellipse cx="22" cy="41" rx="17" ry="3.6" fill={china} opacity=".55" />
      <path d="M34 22 h2.5 a6 6 0 0 1 0 12 H32" fill="none" stroke={china} strokeWidth="3.6" />
      <path d="M8 20 H36 V27 C36 35.5 30 41 22 41 S8 35.5 8 27Z" fill={china} />
      <ellipse cx="22" cy="20" rx="14" ry="4.6" fill="#fffaf5" />
      <ellipse cx="22" cy="20.3" rx="11.6" ry="3.4" fill={COFFEE[mood]} />
      {mood === 5 && <path d="M22 22.6 c-5 -2.6 -3 -5.4 0 -3.2 c3 -2.2 5 .6 0 3.2Z" fill="#fff4e4" />}
    </svg>
  );
}
