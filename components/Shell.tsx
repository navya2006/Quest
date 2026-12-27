"use client";
import { Dumbbell, BookOpen, CalendarDays, ChartNoAxesColumn, Compass, Flag, GraduationCap, House, Mountain, MoreHorizontal, Settings, StickyNote, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CHAPTERS } from "../lib/content";
import { arcInfo, levelFor, totalXp } from "../lib/game";
import { StoreProvider, useStore } from "../lib/store";
import { SyncBadge } from "./Cloud";
import Onboarding from "./Onboarding";
import { Bar, Modal } from "./ui";

const NAV = [
  ["/", "Today", House],
  ["/goals", "Goals", Flag],
  ["/calendar", "Calendar", CalendarDays],
  ["/arc", "My arc", Mountain],
  ["/workout", "Workout", Dumbbell],
  ["/study", "Study", GraduationCap],
  ["/progress", "Progress", ChartNoAxesColumn],
  ["/journal", "Journal", BookOpen],
  ["/notes", "Notes", StickyNote],
  ["/money", "Money", Wallet],
  ["/vision", "Vision", Compass],
  ["/settings", "Settings", Settings],
] as const;

function NavLink({ href, label, Icon, path, onClick }: { href: string; label: string; Icon: (typeof NAV)[number][2]; path: string; onClick?: () => void }) {
  return (
    <Link href={href} className="navlink" aria-current={path === href ? "page" : undefined} onClick={onClick}>
      <Icon size={18} aria-hidden />{label}
    </Link>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { state, today, notice, dismissNotice } = useStore();
  const path = usePathname().replace(/(.)\/$/, "$1");
  const [more, setMore] = useState(false);
  const xp = totalXp(state);
  const lv = levelFor(xp);
  const arc = arcInfo(state, today);
  const [toast, setToast] = useState<{ n: number; key: number } | null>(null);
  const [unlocked, setUnlocked] = useState<number | null>(null);
  const lastXp = useRef(xp);
  const best = useRef({ arc: state.arc.number, index: arc.index });

  useEffect(() => {
    const diff = xp - lastXp.current;
    lastXp.current = xp;
    if (diff) setToast({ n: diff, key: Date.now() });
  }, [xp]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Celebrate a chapter once: unticking and re-ticking does not show it again.
  useEffect(() => {
    if (best.current.arc !== state.arc.number) best.current = { arc: state.arc.number, index: arc.index };
    else if (arc.index > best.current.index) {
      best.current.index = arc.index;
      if (state.profile.onboarded) setUnlocked(arc.index);
    }
  }, [arc.index, state.arc.number, state.profile.onboarded]);

  if (!state.profile.onboarded) return <Onboarding />;

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">The Quest</div>
        <nav aria-label="Sections">{NAV.map(([href, label, Icon]) => <NavLink key={href} href={href} label={label} Icon={Icon} path={path} />)}</nav>
        <div className="player">
          <img className="player-art" src="/art/dawn.webp" alt="" />
          <div className="player-top">
            <div className="avatar">{state.profile.avatar ? <img src={state.profile.avatar} alt="" /> : (state.profile.name || "P")[0].toUpperCase()}</div>
            <div className="grow">
              <b>{state.profile.name || "Player one"}</b>
              <div className="small muted">{arc.chapter.character}</div>
            </div>
          </div>
          <div className="row between small"><b>Level {lv.level}</b><span className="muted num">{lv.into}/{lv.need} XP</span></div>
          <Bar value={lv.into / lv.need} label={`Progress to level ${lv.level + 1}`} />
        </div>
      </aside>
      <main className="main">
        {notice && <div className="notice" role="status"><span>{notice}</span><button className="btn small" onClick={dismissNotice}>Got it</button></div>}
        {children}
      </main>
      <nav className="tabbar" aria-label="Sections">
        {NAV.slice(0, 4).map(([href, label, Icon]) => <NavLink key={href} href={href} label={label} Icon={Icon} path={path} />)}
        <button className="navlink" onClick={() => setMore(true)}><MoreHorizontal size={18} aria-hidden />More</button>
      </nav>
      {more && (
        <Modal title="More" onClose={() => setMore(false)}>
          <div className="stack">
            {NAV.slice(4).map(([href, label, Icon]) => <NavLink key={href} href={href} label={label} Icon={Icon} path={path} onClick={() => setMore(false)} />)}
          </div>
        </Modal>
      )}
      <SyncBadge />
      <div aria-live="polite">
        {toast && <div key={toast.key} className={`toast ${toast.n < 0 ? "down" : ""}`}>{toast.n > 0 ? "+" : "−"}{Math.abs(toast.n)} XP</div>}
      </div>
      {unlocked !== null && (
        <Modal title={`Chapter ${CHAPTERS[unlocked].id}: ${CHAPTERS[unlocked].title}`} onClose={() => setUnlocked(null)}>
          <p>You are now <b>{CHAPTERS[unlocked].character}</b>. {CHAPTERS[unlocked].subtitle}</p>
          <p className="muted" style={{ marginTop: 8 }}>Three new rituals are on offer. Add only the ones you want.</p>
          <div className="row" style={{ marginTop: 16, justifyContent: "flex-end" }}>
            <button className="btn" onClick={() => setUnlocked(null)}>Later</button>
            <Link className="btn primary" href="/arc" onClick={() => setUnlocked(null)}>See new rituals</Link>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  // The login page stands alone: no data is loaded until someone has signed in.
  if (usePathname() === "/login") return <>{children}</>;
  return (
    <StoreProvider fallback={<div className="onboard muted">Loading your arc…</div>}>
      <Frame>{children}</Frame>
    </StoreProvider>
  );
}
