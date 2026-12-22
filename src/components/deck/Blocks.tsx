"use client";

import Image from "next/image";
import type { Block } from "@/lib/deck/content";
import type { Overrides } from "@/lib/deck/types";
import { strMonthly } from "@/lib/deck/resolve";
import { Logo } from "@/components/brand/Brand";
import { LatamMap } from "./LatamMap";
import { LogoMarquee, type ClientLogo } from "./LogoMarquee";
import { CountUp, d, useInView } from "./Motion";

export interface DeckCtx {
  overrides: Overrides;
  /** Cleaned inline SVG of the LATAM map, read on the server. */
  mapSvg: string;
  logos: ClientLogo[];
}

/** One content block of a section. Blocks stack, so a section can mix them. */
export function BlockView({ block, ctx }: { block: Block; ctx: DeckCtx }) {
  switch (block.kind) {
    case "paragraphs":
      return (
        <div className="paras measure">
          {block.items.map((text, i) => (
            <p key={text.slice(0, 28)} className="t-body rv" style={d(i * 90)}>
              {text}
            </p>
          ))}
        </div>
      );

    case "checks":
      return (
        <div>
          {block.title ? (
            <p className="t-body rv" style={{ marginBottom: "clamp(12px, calc(1.4 * var(--vh)), 22px)", fontWeight: 500 }}>
              {block.title}
            </p>
          ) : null}
          <ul className="checks">
            {block.items.map((item, i) => (
              <li key={item} className="rv" style={d(i * 90)}>
                <span className="tick">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      );

    case "numbered":
      return (
        <div>
          {block.title ? (
            <p className="t-lede rv" style={{ marginBottom: "clamp(14px, calc(1.6 * var(--vh)), 26px)", maxWidth: "54ch" }}>
              {block.title}
            </p>
          ) : null}
          <div className="numbered">
            {block.items.map((item, i) => (
              <div key={item.title} className="card rv" style={d(i * 100)}>
                <span className="n">{i + 1}</span>
                <h3 className="t-item">{item.title}</h3>
                <p className="t-body muted" style={{ marginTop: 6 }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      );

    case "photos":
      // Two photos become a collage, one over the other with an offset.
      if (block.items.length === 2) {
        const [a, b] = block.items;
        return (
          <div className="collage">
            <div className="frame collage__a rv" style={d(0)}>
              <Image src={a.src} alt={a.alt} fill sizes="(max-width: 1023px) 80vw, 34vw" unoptimized />
            </div>
            <div className="frame collage__b rv" style={d(160)}>
              <Image src={b.src} alt={b.alt} fill sizes="(max-width: 1023px) 70vw, 30vw" unoptimized />
            </div>
          </div>
        );
      }
      return (
        <div className="grid-auto">
          {block.items.map((photo, i) => (
            <div key={photo.src} className="frame rv" style={{ ...d(i * 140), aspectRatio: "4 / 3" }}>
              <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 1023px) 100vw, 40vw" unoptimized />
            </div>
          ))}
        </div>
      );

    case "figure":
      return (
        <div className={`frame figure figure--${block.ratio ?? "wide"}${block.fit === "contain" ? " figure--contain" : ""} rv`}>
          {/* Unoptimized on purpose: the files in /public/deck are already webp
              at the size the layout uses, and Next's optimizer kept serving the
              previous version of a photo after it was replaced on disk. */}
          <Image src={block.src} alt={block.alt} fill sizes="(max-width: 1023px) 100vw, 60vw" unoptimized />
        </div>
      );

    case "map":
      return <MapBlock block={block} ctx={ctx} />;

    case "logos":
      return (
        <div className="rv">
          <LogoMarquee logos={ctx.logos} />
        </div>
      );

    case "price":
      return <PriceBlock service={block.service} ctx={ctx} />;

    case "timeline":
      return (
        <div>
          <div className="chip chip--solid rv" style={{ marginBottom: "clamp(16px, calc(1.8 * var(--vh)), 30px)" }}>
            Average time to hire: {ctx.overrides.timeToHire.weeks}
          </div>
          {block.intro ? (
            <p className="t-body rv" style={{ marginBottom: "clamp(14px, calc(1.6 * var(--vh)), 24px)", maxWidth: "60ch", fontWeight: 500 }}>
              {block.intro}
            </p>
          ) : null}
          <div className="timeline">
            {block.items.map((step, i) => (
              <div key={step} className="timeline__step rv" style={d(i * 80)}>
                <span className="n">{i + 1}</span>
                <p>{step}</p>
              </div>
            ))}
          </div>
        </div>
      );

    case "journey": {
      // Steps are numbered across the phases, so the path reads as one road.
      const firstNumber = block.phases.map((_, p) => block.phases.slice(0, p).reduce((sum, ph) => sum + ph.steps.length, 0) + 1);
      return (
        <div>
          <div className="chip chip--solid rv" style={{ marginBottom: "clamp(16px, calc(1.8 * var(--vh)), 30px)" }}>
            Average time to hire: {ctx.overrides.timeToHire.weeks}
          </div>
          {block.intro ? (
            <p className="t-lede rv" style={{ marginBottom: "clamp(18px, calc(2.2 * var(--vh)), 34px)", maxWidth: "60ch" }}>
              {block.intro}
            </p>
          ) : null}
          <div className="journey">
            {block.phases.map((phase, p) => (
              <div key={phase.title} className="journey__phase card rv" style={{ ...d(p * 160), flexGrow: phase.steps.length }}>
                <div className="journey__head">
                  <span className="chip chip--tint">Phase {p + 1}</span>
                  <h3 className="t-sub">{phase.title}</h3>
                </div>
                <ol className="journey__steps">
                  {phase.steps.map((step, s) => (
                    <li key={step} className="journey__step">
                      <span className="n">{firstNumber[p] + s}</span>
                      <p>{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "groups": {
      return (
        <div>
          {block.title ? (
            <p className="t-lede rv" style={{ marginBottom: "clamp(14px, calc(1.6 * var(--vh)), 26px)", maxWidth: "54ch" }}>
              {block.title}
            </p>
          ) : null}
          <div className="groups">
            {block.groups.map((group, g) => (
              <div key={group.title} className="groups__part card rv" style={d(g * 160)}>
                <div className="groups__head">
                  <span className="chip chip--tint">Part {g + 1}</span>
                  <h3 className="t-sub">{group.title}</h3>
                </div>
                <ul className="groups__items">
                  {group.items.map((item) => (
                    <li key={item.title} className="groups__item">
                      <span className="tick">✓</span>
                      <div>
                        <h4 className="t-item">{item.title}</h4>
                        <p className="t-body muted">{item.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "hero":
      return (
        <div className="hero rv">
          <div className="hero__text">
            <Logo variant="white" width={240} />
            <div>
              <p className="hero__kicker">{block.kicker}</p>
              <p className="hero__title">{block.title}</p>
              <p className="hero__lede">{block.text}</p>
            </div>
          </div>
          <div className="hero__photo">
            <Image src={block.photo.src} alt={block.photo.alt} fill sizes="(max-width: 1023px) 100vw, 45vw" unoptimized />
          </div>
        </div>
      );

    case "cards":
      return (
        <div className="info">
          {block.intro ? <p className="t-lede rv">{block.intro}</p> : null}
          <div
            className="info__row"
            style={{ "--cols": block.columns ?? `repeat(${block.cards.length}, minmax(0, 1fr))` } as React.CSSProperties}
          >
            {block.cards.map((card, i) => (
              <div key={card.title ?? i} className="card info__card rv" style={d(i * 120)}>
                {card.icon ? (
                  <div className="info__head">
                    <Image src={`/deck/onboarding-icons/${card.icon}.webp`} alt="" width={256} height={256} className="info__icon" unoptimized />
                    <h3 className="t-item accent">{card.title}</h3>
                  </div>
                ) : card.title ? (
                  <h3 className="t-item accent">{card.title}</h3>
                ) : null}
                {card.figure ? (
                  <p className="info__figure">
                    <Figure value={card.figure.value} delay={250 + i * 120} />
                    <span className="t-body">{card.figure.unit}</span>
                  </p>
                ) : null}
                {card.text ? <p className="t-body muted">{card.text}</p> : null}
                {card.items ? (
                  <ul className="checks">
                    {card.items.map((item, n) => (
                      <li key={item} style={{ "--i": n } as React.CSSProperties}>
                        <span className="tick">✓</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {card.email ? (
                  <a href={`mailto:${card.email}`} className="info__email">
                    {card.email}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
          {block.outro ? <p className="t-body rv">{block.outro}</p> : null}
        </div>
      );

    case "road":
      return (
        <div className="info">
          {block.intro ? <p className="t-lede rv">{block.intro}</p> : null}
          <ol className="road card rv">
            {block.stops.map((stop, i) => (
              <li key={stop.title} className="road__stop" style={{ "--i": i } as React.CSSProperties}>
                <span className="n">{stop.mark}</span>
                <div>
                  <h3 className="t-item accent">{stop.title}</h3>
                  <p className="t-body">{stop.detail}</p>
                  {stop.tag ? <span className="chip chip--tint">{stop.tag}</span> : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
      );

    case "cta":
      return <CtaBlock block={block} ctx={ctx} />;
  }
}

/* ---------- the big figure of an onboarding card, "165" or "$5,000" ---------- */

/** Counts up once it is on screen. The final value, unseen, holds the width so the words beside it stay still. */
function Figure({ value, delay }: { value: string; delay: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>(0.3);
  return (
    <span ref={ref} className="info__value">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="info__hold">
        {value}
      </span>
      <span aria-hidden="true">
        {value.replace(/[\d,]+$/, "")}
        <CountUp key={String(inView)} value={Number(value.replace(/\D/g, ""))} run={inView} duration={1100} delay={delay} />
      </span>
    </span>
  );
}

/* ---------- map ---------- */

function MapBlock({ block, ctx }: { block: Extract<Block, { kind: "map" }>; ctx: DeckCtx }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.2);
  return (
    <div ref={ref}>
      <div style={{ height: "min(calc(56 * var(--vh)), 560px)", minHeight: 260 }}>
        <LatamMap svg={ctx.mapSvg} countries={block.countries} live={inView} />
      </div>
    </div>
  );
}

/* ---------- prices, transcribed from the deck's price panels ---------- */

function PriceBlock({ service, ctx }: { service: Extract<Block, { kind: "price" }>["service"]; ctx: DeckCtx }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.3);
  const o = ctx.overrides;
  return (
    <div ref={ref}>
      {service === "str" ? <StrPrice o={o} run={inView} /> : null}
      {service === "va" ? <VaPrice o={o} run={inView} /> : null}
      {service === "direct-hire" ? <DirectHirePrice o={o} run={inView} /> : null}
    </div>
  );
}

function PriceCard({
  title,
  sub,
  delay = 0,
  children,
}: {
  title: string;
  sub?: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="card rv" style={d(delay)}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <h3 className="t-item">{title}</h3>
        {sub ? <span className="t-micro muted">{sub}</span> : null}
      </div>
      <div className="price-row">{children}</div>
    </div>
  );
}

function PriceItem({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="price-item">
      {label ? <span className="label">{label}</span> : null}
      <div className="price">{children}</div>
    </div>
  );
}

function Money({ value, run, delay = 120 }: { value: number; run: boolean; delay?: number }) {
  return (
    <>
      <span className="cur">$</span>
      <span className="val">
        <CountUp key={String(run)} value={value} run={run} delay={delay} />
      </span>
    </>
  );
}

/** STR guest communications panel: Full Time, 35-40 hours per week, $9 hourly, $1,485 monthly (165 hours), 6-month minimum. */
function StrPrice({ o, run }: { o: Overrides; run: boolean }) {
  const monthly = strMonthly(o);
  return (
    <div className="price-cards">
      <PriceCard title="Full Time" sub={`${o.pricing.str.hoursPerWeek} hours per week`}>
        <PriceItem label="Hourly">
          <Money value={o.pricing.str.hourly} run={run} />
        </PriceItem>
        <PriceItem label="Monthly">
          <Money value={monthly.value} run={run} delay={300} />
        </PriceItem>
      </PriceCard>
      {o.pricing.str.partTimeEnabled ? (
        <PriceCard title="Part Time" delay={120}>
          <PriceItem label="Monthly">
            <Money value={o.pricing.str.monthlyPartTime} run={run} delay={380} />
          </PriceItem>
        </PriceCard>
      ) : null}
      <p className="t-body muted rv" style={{ ...d(220), gridColumn: "1 / -1" }}>
        Minimum service agreement of 6 months
      </p>
    </div>
  );
}

/** Virtual assistants panel: Entry Level $8-10 per hour, Mid and Expert Level $11-15 per hour. */
function VaPrice({ o, run }: { o: Overrides; run: boolean }) {
  const v = o.pricing.va;
  return (
    <div className="price-cards">
      <PriceCard title="Entry Level">
        <PriceItem label="Per hour">
          <Money value={v.entryMin} run={run} />
          <span className="to">to</span>
          <Money value={v.entryMax} run={run} delay={260} />
        </PriceItem>
      </PriceCard>
      <PriceCard title="Mid and Expert Level" delay={120}>
        <PriceItem label="Per hour">
          <Money value={v.midMin} run={run} delay={320} />
          <span className="to">to</span>
          <Money value={v.midMax} run={run} delay={400} />
        </PriceItem>
      </PriceCard>
    </div>
  );
}

/** Direct hire panel: deposit, placement fee, free replacement within 90 days. */
function DirectHirePrice({ o, run }: { o: Overrides; run: boolean }) {
  const dh = o.pricing.directHire;
  return (
    <div className="numbered">
      <div className="card rv" style={d(0)}>
        <span className="n">1</span>
        <h3 className="t-item">Deposit</h3>
        <p className="t-body muted" style={{ marginTop: 6 }}>
          To initiate recruiting process
        </p>
        <div className="price" style={{ marginTop: 10 }}>
          <Money value={dh.deposit} run={run} />
        </div>
      </div>
      <div className="card rv" style={d(110)}>
        <span className="n">2</span>
        <h3 className="t-item">Placement Fee</h3>
        <p className="t-body muted" style={{ marginTop: 6 }}>
          Placement Fee (one time only)
        </p>
        <p className="t-sub accent" style={{ marginTop: 10, fontWeight: 800 }}>
          {dh.model}
        </p>
      </div>
      <div className="card rv" style={d(220)}>
        <span className="n">3</span>
        <h3 className="t-item">Free replacement</h3>
        <p className="t-body muted" style={{ marginTop: 6 }}>
          Within first <strong className="accent">{dh.replacementDays} days</strong> of employment
        </p>
      </div>
    </div>
  );
}

/* ---------- closing blocks: Next Steps and Contact Us ---------- */

function CtaBlock({ block, ctx }: { block: Extract<Block, { kind: "cta" }>; ctx: DeckCtx }) {
  const rep = ctx.overrides.rep;
  const site = rep.calendarUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <div className="card rv" style={{ display: "grid", gap: "clamp(12px, calc(1.4 * var(--vh)), 22px)", maxWidth: 760 }}>
      {block.kicker ? <span className="chip chip--solid">{block.kicker}</span> : null}
      {block.lines?.map((line) => (
        <p key={line} className="t-sub" style={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
          {line}
        </p>
      ))}
      {block.text ? <p className="t-body cta-question">{block.text}</p> : null}
      <div style={{ display: "grid", gap: 4, paddingTop: 6, borderTop: "1px solid var(--line)" }}>
        <a href={rep.calendarUrl} target="_blank" rel="noreferrer" className="t-item accent" style={{ textDecoration: "none" }}>
          {site}
        </a>
        <a href={`mailto:${rep.email}`} className="t-body" style={{ color: "inherit", textDecoration: "none" }}>
          {rep.email}
        </a>
      </div>
    </div>
  );
}
