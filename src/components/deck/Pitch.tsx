"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DeckSection } from "@/lib/deck/content";
import type { Overrides } from "@/lib/deck/types";
import { BlockView, type DeckCtx } from "./Blocks";
import { type ClientLogo } from "./LogoMarquee";
import { Isotype, Logo } from "@/components/brand/Brand";

interface Props {
  sections: DeckSection[];
  overrides: Overrides;
  mapSvg: string;
  logos: ClientLogo[];
  /** Where Esc goes. */
  exitHref?: string;
  /**
   * "draft" is the version under review at /presentar/borrador: larger type, a
   * nav that folds away behind an arrow, and a full screen that also works where
   * the browser refuses the Fullscreen API. "onboarding" is the client
   * onboarding presentation, on the same fixed layout. The live pitch leaves
   * this unset.
   */
  variant?: "draft" | "onboarding";
}

/** The draft's fixed canvas, in design px: a 320 menu beside a 2080 x 1170 stage. */
const FIXED = { menu: 320, stageW: 2080, stageH: 1170 };

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

/**
 * The pitch as one page. A fixed nav on the left picks the part of the story to
 * show and the stage on the right scrolls to it. Blocks reveal as they come on
 * screen, the logos travel on their own and the numbers count up, so the page
 * feels alive without the seller clicking through slides.
 *
 * Keys: down or space next section, up previous, 1 to 9 jump, P presenter
 * notes, B blackout, F fullscreen, Esc exit.
 */
export function Pitch({ sections, overrides, mapSvg, logos, exitHref = "/", variant }: Props) {
  // Both variants share the fixed layout; only the draft is marked as one.
  const draft = variant !== undefined;
  const [navOpen, setNavOpen] = useState(true);
  const [present, setPresent] = useState(false);
  const [activeId, setActiveId] = useState(sections[0]?.id ?? "");
  const [notes, setNotes] = useState(false);
  const [blackout, setBlackout] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<string, HTMLElement>());
  const startedAt = useRef(0);

  const ctx: DeckCtx = useMemo(() => ({ overrides, mapSvg, logos }), [overrides, mapSvg, logos]);
  const activeIndex = Math.max(0, sections.findIndex((s) => s.id === activeId));
  const active = sections[activeIndex];
  const next = sections[activeIndex + 1];

  // Only top-level sections are numbered, so the nav reads 01 to 09 even when
  // the services underneath are listed too.
  const numbers = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const section of sections) {
      if (section.child) continue;
      n += 1;
      map.set(section.id, n);
    }
    return map;
  }, [sections]);

  const goTo = useCallback((index: number) => {
    const section = sections[Math.max(0, Math.min(sections.length - 1, index))];
    if (!section) return;
    cells.current.get(section.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [sections]);

  // Which section is on screen.
  useEffect(() => {
    const box = stage.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActiveId(entry.target.id);
      },
      { root: box, rootMargin: "-45% 0px -50% 0px", threshold: 0 },
    );
    for (const el of cells.current.values()) io.observe(el);
    return () => io.disconnect();
  }, [sections]);

  // Reveal blocks as they come on screen, once each.
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const targets = Array.from(box.querySelectorAll<HTMLElement>(".rv"));
    if (typeof IntersectionObserver === "undefined") {
      for (const el of targets) el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      },
      // In the draft a section is exactly one screen and never scrolls further,
      // so whatever sits in its last tenth has to count as on screen too.
      { root: box, rootMargin: draft ? "0px" : "0px 0px -10% 0px", threshold: 0.1 },
    );
    for (const el of targets) io.observe(el);
    return () => io.disconnect();
  }, [sections, draft]);

  // Scroll progress.
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = box.scrollHeight - box.clientHeight;
        setProgress(max > 0 ? box.scrollTop / max : 0);
      });
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      box.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // The call clock, ticking only while the notes panel is open.
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  useEffect(() => {
    if (!notes) return;
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 500);
    return () => window.clearInterval(id);
  }, [notes]);

  // Full screen. The live pitch asks for it on its own element, as before. The
  // draft asks for it on the whole page, falls back to the WebKit call, and if
  // the browser has neither (or refuses) it still fills the window and folds the
  // nav, so "Full screen" always does something.
  const toggleFullscreen = useCallback(() => {
    if (!draft) {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void root.current?.requestFullscreen();
      return;
    }
    const doc = document as FsDoc;
    const el = document.documentElement as FsEl;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) void doc.exitFullscreen();
      else doc.webkitExitFullscreen?.();
      return;
    }
    if (present) {
      setPresent(false);
      setNavOpen(true);
      return;
    }
    setPresent(true);
    setNavOpen(false);
    try {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => undefined);
      else el.webkitRequestFullscreen?.();
    } catch {
      /* the window-filling mode above is already on */
    }
  }, [draft, present]);

  // Leaving the browser's full screen (Esc, F11) also leaves presentation mode.
  useEffect(() => {
    if (!draft) return;
    const onChange = () => {
      const doc = document as FsDoc;
      if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
      setPresent(false);
      setNavOpen(true);
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, [draft]);

  // The draft is a fixed canvas scaled to the window (see "DRAFT: FIXED LAYOUT"
  // in globals.css, which holds the same numbers). CSS works the scale out on
  // its own; this repeats it in plain arithmetic for browsers without atan2().
  useEffect(() => {
    if (!draft) return;
    const el = root.current;
    if (!el) return;
    const fit = () => {
      if (window.innerWidth < 1024) {
        el.style.removeProperty("--k");
        return;
      }
      const designW = navOpen ? FIXED.menu + FIXED.stageW : FIXED.stageW;
      el.style.setProperty("--k", String(Math.min(window.innerWidth / designW, window.innerHeight / FIXED.stageH)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [draft, navOpen]);

  // Keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const wanted = Number(e.key);
        const target = sections.findIndex((s) => !s.child && numbers.get(s.id) === wanted);
        if (target >= 0) goTo(target);
        return;
      }
      switch (e.key) {
        case "ArrowDown":
        case "PageDown":
        case " ":
          e.preventDefault();
          goTo(activeIndex + 1);
          break;
        case "ArrowUp":
        case "PageUp":
          e.preventDefault();
          goTo(activeIndex - 1);
          break;
        case "Home":
          e.preventDefault();
          goTo(0);
          break;
        case "End":
          e.preventDefault();
          goTo(sections.length - 1);
          break;
        case "p":
        case "P":
          setNotes((v) => !v);
          break;
        case "b":
        case "B":
          setBlackout((v) => !v);
          break;
        case "f":
        case "F":
          toggleFullscreen();
          break;
        case "m":
        case "M":
          if (draft) setNavOpen((v) => !v);
          break;
        case "Escape":
          if (blackout) setBlackout(false);
          else if (draft && present) toggleFullscreen();
          else if (document.fullscreenElement) void document.exitFullscreen();
          else window.location.assign(exitHref);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, blackout, draft, exitHref, goTo, numbers, present, sections, toggleFullscreen]);

  const client = overrides.client.displayName;

  return (
    <div
      className={`pitch${draft ? " pitch--draft" : ""}${draft && !navOpen ? " pitch--nav-closed" : ""}${draft && present ? " pitch--present" : ""}`}
      ref={root}
    >
      {draft ? (
        <button
          type="button"
          className="nav-toggle"
          onClick={() => setNavOpen((v) => !v)}
          aria-expanded={navOpen}
          aria-label={navOpen ? "Hide the menu" : "Show the menu"}
          title={navOpen ? "Hide the menu (M)" : "Show the menu (M)"}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d={navOpen ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}
      <nav className="nav" aria-hidden={draft && !navOpen ? true : undefined}>
        <div className="nav__brand">
          <Logo variant="color" width={120} />
        </div>
        <div className="nav__client">
          {client ? <strong>{client}</strong> : <strong>Purple Hiring Solutions</strong>}
          {client ? "Prepared for you" : variant === "onboarding" ? "Client onboarding" : "Sales presentation"}
          {variant === "draft" ? <span className="nav__draft">Draft for review</span> : null}
        </div>
        <div className="nav__list">
          {sections.map((section, i) => (
            <button
              key={section.id}
              type="button"
              onClick={() => goTo(i)}
              className={`nav__item${section.child ? " nav__item--child" : ""}${
                section.id === activeId ? " nav__item--active" : ""
              }`}
            >
              {section.child ? null : (
                <span className="nav__num">{String(numbers.get(section.id) ?? 0).padStart(2, "0")}</span>
              )}
              <span>{section.label}</span>
              {section.review ? <span className="nav__review" title={section.review} aria-label="Waiting for approval" /> : null}
            </button>
          ))}
        </div>
        <div className="nav__foot">
          <button type="button" className={`nav__btn${notes ? " nav__btn--on" : ""}`} onClick={() => setNotes((v) => !v)}>
            Notes
          </button>
          <button type="button" className="nav__btn" onClick={() => setBlackout(true)}>
            Blank
          </button>
          <button
            type="button"
            className="nav__btn"
            onClick={toggleFullscreen}
          >
            {draft && present ? "Exit full screen" : "Full screen"}
          </button>
        </div>
      </nav>

      <div className="stage" ref={stage}>
        <div className="stage__progress" style={{ width: `${progress * 100}%`, right: "auto", left: 0 }} />
        {sections.map((section, i) => (
          <section
            key={section.id}
            id={section.id}
            ref={(el) => {
              if (el) cells.current.set(section.id, el);
              else cells.current.delete(section.id);
            }}
            className={`sec sec--${section.mood}${splitIndex(section) !== undefined ? " sec--split" : ""}`}
          >
            {section.heading === "side" ? (
              <div className="sec__aside" style={section.columns ? { gridTemplateColumns: section.columns } : undefined}>
                <header className="sec__head">
                  <h2 className="t-title rv" style={{ maxWidth: "14ch" }}>
                    {section.title}
                  </h2>
                  <div className="rule rv" />
                </header>
                <div className="sec__body">
                  <SectionBody section={section} ctx={ctx} />
                </div>
              </div>
            ) : (
              <>
                {section.titleHidden ? (
                  <h2 className="sr-only">{section.title}</h2>
                ) : (
                  <header className="sec__head">
                    <h2 className={`${i === 0 ? "t-hero" : "t-title"} rv`} style={{ maxWidth: "22ch" }}>
                      {section.title}
                    </h2>
                    <div className="rule rv" />
                    {section.review ? <p className="review-note rv">{section.review}</p> : null}
                  </header>
                )}
                <div
                  className="sec__body"
                  style={splitIndex(section) !== undefined && section.columns ? { gridTemplateColumns: section.columns } : undefined}
                >
                  <SectionBody section={section} ctx={ctx} />
                </div>
              </>
            )}
          </section>
        ))}
      </div>

      {notes && active ? (
        <aside className="notes">
          <div className="notes__head">
            <span>{active.label}</span>
            <span style={{ color: "var(--ink-soft)", letterSpacing: "0.08em", fontVariantNumeric: "tabular-nums" }}>
              {clock(elapsed)}
            </span>
          </div>
          <p>{active.notes ?? "No notes for this section."}</p>
          <p style={{ marginTop: 12, fontSize: 12.5, color: "var(--ink-soft)" }}>
            Next: {next ? next.label : "End of the presentation"}
          </p>
        </aside>
      ) : null}

      <div
        className="blackout"
        onClick={() => setBlackout(false)}
        style={{ opacity: blackout ? 1 : 0, pointerEvents: blackout ? "auto" : "none" }}
      >
        <div style={{ opacity: 0.7 }}>
          <Isotype size={110} />
        </div>
      </div>
    </div>
  );
}

/**
 * Lays out the blocks of a section: stacked, or in two columns with either the
 * first block or the last one on its own side.
 */
function SectionBody({ section, ctx }: { section: DeckSection; ctx: DeckCtx }) {
  const blocks = section.blocks;
  const key = (i: number) => `${section.id}-${i}`;
  const column = (items: typeof blocks, offset: number) => (
    <div style={{ display: "grid", gap: "clamp(18px, calc(2.2 * var(--vh)), 38px)", alignContent: "center", minWidth: 0 }}>
      {items.map((block, i) => (
        <BlockView key={key(offset + i)} block={block} ctx={ctx} />
      ))}
    </div>
  );

  const at = splitIndex(section);
  if (at !== undefined && blocks.length > 1) {
    return (
      <>
        {column(blocks.slice(0, at), 0)}
        {column(blocks.slice(at), at)}
      </>
    );
  }
  return <>{blocks.map((block, i) => <BlockView key={key(i)} block={block} ctx={ctx} />)}</>;
}

/** How many blocks go in the left column, or undefined when the section stacks. */
function splitIndex(section: DeckSection): number | undefined {
  if (section.splitAt !== undefined) return section.splitAt;
  if (section.layout === "split-first") return 1;
  if (section.layout === "split-last") return section.blocks.length - 1;
  return undefined;
}

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
