"use client";
import { ImageUp, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import * as A from "../lib/actions";
import { art, PAGE_ART, PAGE_FOCUS, type PageKey } from "../lib/art";
import { useStore } from "../lib/store";
import { ImagePicker, Modal } from "./ui";

/** The painted header at the top of each page. Its picture can be swapped for one of yours. */
export default function Banner({ page, title, subtitle, children, tall }: { page: PageKey; title: ReactNode; subtitle: ReactNode; children?: ReactNode; tall?: boolean }) {
  const { state, run } = useStore();
  const [changing, setChanging] = useState(false);
  const own = state.covers[page];
  return (
    <header className={`banner ${tall ? "tall" : ""}`}>
      <img className="banner-img" src={own ?? art(PAGE_ART[page])} style={own ? undefined : { objectPosition: PAGE_FOCUS[page] }} alt="" />
      <button type="button" className="banner-change" onClick={() => setChanging(true)} aria-label="Change this page's picture" title="Change picture"><ImageUp size={16} /></button>
      <div className="banner-body">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {children && <div className="banner-actions">{children}</div>}
      </div>
      {changing && (
        <Modal title="Page picture" onClose={() => setChanging(false)}>
          <div className="form">
            <ImagePicker label="Upload a picture" value={own} max={1400} onChange={(image) => { run((s) => A.setCover(s, page, image)); if (image) setChanging(false); }} />
            {own && <button type="button" className="btn" onClick={() => { run((s) => A.setCover(s, page, undefined)); setChanging(false); }}><RotateCcw size={15} />Use the painted one again</button>}
            <p className="small muted">Pinterest saves work well here. Wide pictures fit best.</p>
          </div>
        </Modal>
      )}
    </header>
  );
}
