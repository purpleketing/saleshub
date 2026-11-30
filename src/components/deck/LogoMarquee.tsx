"use client";

import Image from "next/image";

export interface ClientLogo {
  name: string;
  /** The client's name as it reads out loud, used for the alt text. */
  label?: string;
  src: string;
  width: number;
  height: number;
}

/**
 * Client logos travelling across the section, one row each way, looping with no
 * seam. The track holds the list twice and slides exactly half its width, so
 * the jump back lands on an identical frame. Hovering pauses it, which is handy
 * when a client asks about one of the names.
 */
export function LogoMarquee({ logos }: { logos: ClientLogo[] }) {
  if (logos.length === 0) return null;
  // Three rows once there are enough logos to fill them, otherwise two.
  const rowCount = logos.length >= 18 ? 3 : 2;
  const per = Math.ceil(logos.length / rowCount);
  const rows = Array.from({ length: rowCount }, (_, i) => logos.slice(i * per, (i + 1) * per));

  return (
    <div>
      {rows.map((row, i) => (
        <div key={i} className={`marquee${i % 2 === 1 ? " marquee--reverse" : ""}`} aria-hidden={i > 0}>
          <div className="marquee__track" style={{ animationDuration: `${46 + i * 9}s` }}>
            {[...row, ...row].map((logo, j) => (
              <div key={`${logo.name}-${j}`} className="logo-chip">
                <Image
                  src={logo.src}
                  alt={j < row.length ? logo.label ?? logo.name.replace(/-/g, " ") : ""}
                  width={logo.width}
                  height={logo.height}
                  sizes="260px"
                  // The track keeps most chips off screen, and a lazy image
                  // would scroll into view already blank.
                  loading="eager"
                  // Served straight from /public: these are small PNGs already
                  // built at the exact canvas the chip expects, and the
                  // optimizer's cache kept handing back the previous set.
                  unoptimized
                />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
