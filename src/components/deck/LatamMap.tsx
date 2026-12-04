"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Props {
  svg: string;
  countries: { code: string; name: string; side?: "left" | "right" }[];
  /** Runs the reveal once the map is on screen. */
  live?: boolean;
}

interface Label {
  code: string;
  name: string;
  /** Country centroid, as a percentage of the whole block. */
  x: number;
  y: number;
  /** Label row, spread so the labels on one side never overlap. */
  ly: number;
  side: "left" | "right";
  order: number;
}

/** Width of the label columns on each side of the map, in percent. */
const GUTTER = 21;
/** Minimum vertical distance between two labels on the same side, in percent. */
const GAP = 9;

/**
 * Inlines the LATAM map SVG, crops the viewBox to the countries Purple works
 * in, and marks each one with a pulsing pin. The names sit outside the map, in
 * a column on each side, joined to their country by a dotted leader line.
 * Positions are measured through the SVG's own transform matrix, so nested
 * transforms are handled and nothing is hard-coded, and they are re-measured
 * whenever the box changes size.
 */
export function LatamMap({ svg, countries, live = false }: Props) {
  const outer = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<Label[]>([]);

  const measure = useCallback(() => {
    const box = outer.current;
    const hostEl = host.current;
    const root = hostEl?.querySelector("svg");
    if (!box || !hostEl || !root) return;
    root.setAttribute("width", "100%");
    root.setAttribute("height", "100%");
    root.setAttribute("preserveAspectRatio", "xMidYMid meet");

    const ctm = root.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const toUser = (x: number, y: number) => {
      const p = new DOMPoint(x, y).matrixTransform(inv);
      return { x: p.x, y: p.y };
    };

    /**
     * The biggest landmass of a country, ignoring its islands. Ecuador's shape
     * includes the Galapagos, so the box of the whole element puts the pin out
     * in the Pacific. Each subpath is measured on its own and the largest one
     * wins, which is always the mainland.
     */
    const mainland = (el: SVGGraphicsElement): DOMRect => {
      const paths = el.tagName.toLowerCase() === "path" ? [el as unknown as SVGPathElement] : Array.from(el.querySelectorAll("path"));
      let best = el.getBoundingClientRect();
      let bestArea = -1;
      for (const path of paths) {
        const d = path.getAttribute("d") ?? "";
        // Only absolute moves start an independent subpath; a relative one
        // would carry coordinates over from the previous piece.
        const parts = d.split(/(?=M)/).filter((piece) => piece.trim().length > 8);
        const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.parentNode?.appendChild(probe);
        for (const piece of parts.length > 1 ? parts : [d]) {
          probe.setAttribute("d", piece);
          const r = probe.getBoundingClientRect();
          const area = r.width * r.height;
          if (area > bestArea) {
            bestArea = area;
            best = r;
          }
        }
        probe.remove();
      }
      return best;
    };

    const boxes: { code: string; name: string; side?: "left" | "right"; x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const c of countries) {
      const el = root.querySelector<SVGGraphicsElement>(`#${c.code}`);
      if (!el) continue;
      el.classList.add("is-active");
      const r = mainland(el);
      const a = toUser(r.left, r.top);
      const b = toUser(r.right, r.bottom);
      boxes.push({ code: c.code, name: c.name, side: c.side, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    if (boxes.length === 0) return;

    // Crop the viewBox to those countries. The labels live outside, so the
    // map itself only needs a little air.
    const minX = Math.min(...boxes.map((b) => b.x1));
    const minY = Math.min(...boxes.map((b) => b.y1));
    const maxX = Math.max(...boxes.map((b) => b.x2));
    const maxY = Math.max(...boxes.map((b) => b.y2));
    const padX = (maxX - minX) * 0.06;
    const padY = (maxY - minY) * 0.05;
    const vb = { x: minX - padX, y: minY - padY, w: maxX - minX + padX * 2, h: maxY - minY + padY * 2 };
    root.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);

    // Centroids as a percentage of the whole block, through the letterboxed
    // drawing area of the inner host.
    const outerRect = box.getBoundingClientRect();
    const hostRect = hostEl.getBoundingClientRect();
    if (outerRect.width === 0 || outerRect.height === 0) return;
    const scale = Math.min(hostRect.width / vb.w, hostRect.height / vb.h);
    const offX = hostRect.left - outerRect.left + (hostRect.width - vb.w * scale) / 2;
    const offY = hostRect.top - outerRect.top + (hostRect.height - vb.h * scale) / 2;
    const midX = vb.x + vb.w / 2;

    const placed: Label[] = boxes.map((b) => {
      const cx = (b.x1 + b.x2) / 2;
      const cy = (b.y1 + b.y2) / 2;
      const y = ((offY + (cy - vb.y) * scale) / outerRect.height) * 100;
      return {
        code: b.code,
        name: b.name,
        x: ((offX + (cx - vb.x) * scale) / outerRect.width) * 100,
        y,
        ly: y,
        side: b.side ?? (cx < midX ? "left" : "right"),
        order: 0,
      };
    });

    // Spread the labels on each side so none of them overlap, then pull the
    // column back up if it ran past the bottom.
    for (const side of ["left", "right"] as const) {
      const column = placed.filter((l) => l.side === side).sort((a, b) => a.y - b.y);
      let prev = -Infinity;
      for (const l of column) {
        l.ly = Math.max(l.y, prev + GAP);
        prev = l.ly;
      }
      const overflow = prev - 95;
      if (overflow > 0) for (const l of column) l.ly -= overflow;
    }

    // Reveal order follows the geography, north to south.
    const northToSouth = [...placed].sort((a, b) => a.y - b.y).map((l) => l.code);
    for (const l of placed) l.order = northToSouth.indexOf(l.code);
    for (const c of countries) {
      const el = root.querySelector<SVGGraphicsElement>(`#${c.code}`);
      if (el) el.style.setProperty("--i", String(Math.max(0, northToSouth.indexOf(c.code))));
    }
    setLabels(placed);
  }, [countries]);

  useEffect(() => {
    measure();
    const box = outer.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    ro.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [measure, svg]);

  const edge = (side: "left" | "right") => (side === "left" ? GUTTER - 1 : 100 - GUTTER + 1);

  return (
    <div ref={outer} className={`latam-map${live ? " is-live" : ""}`}>
      <div ref={host} className="latam-map__svg" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg className="latam-map__leaders" aria-hidden="true">
        {labels.map((l) => (
          <line
            key={l.code}
            x1={`${l.x}%`}
            y1={`${l.y}%`}
            x2={`${edge(l.side)}%`}
            y2={`${l.ly}%`}
            style={{ "--i": l.order } as React.CSSProperties}
          />
        ))}
      </svg>
      {labels.map((l) => (
        <span
          key={`pin-${l.code}`}
          className="map-pin"
          style={{ left: `${l.x}%`, top: `${l.y}%`, "--i": l.order } as React.CSSProperties}
        />
      ))}
      {labels.map((l) => (
        <div
          key={`label-${l.code}`}
          className={`map-label map-label--${l.side}`}
          style={{ top: `${l.ly}%`, "--i": l.order } as React.CSSProperties}
        >
          <span className="name">{l.name}</span>
        </div>
      ))}
      <style>{`
        .latam-map { position: relative; width: 100%; height: 100%; }
        .latam-map__svg { position: absolute; top: 0; bottom: 0; left: ${GUTTER}%; right: ${GUTTER}%; }
        /* Inkscape writes inline fills, so these need !important to win. */
        .latam-map svg path { fill: #14051c !important; fill-opacity: 0.07 !important; stroke: none !important; }
        .latam-map svg path.is-active,
        .latam-map svg .is-active path { fill: #5d0097 !important; fill-opacity: 1 !important; }

        .latam-map__leaders { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
        .latam-map__leaders line { stroke: #5d0097; stroke-opacity: 0.45; stroke-width: 1.5; stroke-dasharray: 2 5; stroke-linecap: round; }

        .latam-map .map-pin { position: absolute; width: clamp(10px, calc(0.8 * var(--vw)), 14px); height: clamp(10px, calc(0.8 * var(--vw)), 14px); border-radius: 50%; background: #c0189c; transform: translate(-50%, -50%); pointer-events: none; }
        .latam-map .map-pin::after { content: ""; position: absolute; inset: -3px; border-radius: 50%; border: 2px solid rgba(192, 24, 156, 0.55); animation: latam-pulse 2.4s ease-out infinite; animation-delay: calc(var(--i, 0) * 260ms); }

        .latam-map .map-label { position: absolute; width: ${GUTTER - 2}%; transform: translateY(-50%); pointer-events: none; }
        .latam-map .map-label--left { left: 0; text-align: right; }
        .latam-map .map-label--right { right: 0; text-align: left; }
        .latam-map .name { display: inline-block; font-weight: 800; font-size: clamp(10px, calc(0.78 * var(--vw)), 15px); letter-spacing: 0.07em; text-transform: uppercase; color: #5d0097; background: #ffffff; border: 1px solid rgba(20, 5, 28, 0.1); padding: clamp(4px, calc(0.45 * var(--vh)), 7px) clamp(9px, calc(0.9 * var(--vw)), 15px); border-radius: 999px; max-width: 100%; line-height: 1.25; }

        @keyframes latam-pulse { from { transform: scale(0.6); opacity: 0.9; } to { transform: scale(2.4); opacity: 0; } }
        @keyframes latam-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes latam-pin-in { from { opacity: 0; transform: translate(-50%, -50%) scale(0.4); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }

        /* No static hiding: without .is-live the map renders complete, which is
           what a screenshot and the PDF need. */
        .latam-map.is-live svg .is-active { animation: latam-in 460ms ease-out both; animation-delay: calc(120ms + var(--i, 0) * 80ms); }
        .latam-map.is-live .map-pin { animation: latam-pin-in 520ms cubic-bezier(0.16, 0.84, 0.28, 1) both; animation-delay: calc(360ms + var(--i, 0) * 80ms); }
        .latam-map.is-live .map-label,
        .latam-map.is-live .latam-map__leaders line { animation: latam-in 500ms ease-out both; animation-delay: calc(520ms + var(--i, 0) * 80ms); }

        @media (prefers-reduced-motion: reduce) {
          .latam-map .map-pin::after,
          .latam-map.is-live svg .is-active,
          .latam-map.is-live .map-pin,
          .latam-map.is-live .map-label,
          .latam-map.is-live .latam-map__leaders line { animation: none; opacity: 1; }
        }
      `}</style>
    </div>
  );
}
