import { deckContent, type DeckContent, type DeckSection } from "./content";

/**
 * The DRAFT of the pitch, for Alex to review at `/presentar/borrador` before
 * anything replaces the live deck (`content.ts`, which this file never edits).
 * It applies her notes of 2026-11-23:
 *
 * - Purple Value keeps its title; its cards now say what makes Purple different
 *   (the team, honesty, "we only recommend people we would hire ourselves").
 *   Internet, equipment, workspace and free replacement moved to a new section,
 *   "How we vet candidates", because every agency does those.
 * - "We manage it" is gone: the client leads the VA, Purple supports both.
 * - What You'll Receive says it comes from the recruiting team, once recruiting starts.
 * - Time to Hire is a journey in two phases instead of eight small boxes.
 * - Next Steps is out (Alex never uses it); Contact Us closes on a warm line.
 *
 * The new wording here is a proposal, not approved copy: Sue is sending texts
 * for Purple Value, and Alex reviews every text change before it is published.
 *
 * Her corrections of 2026-12-04 are on top of that (Tarek's brief of that day):
 *
 * - Outsource Smarter shows the isotype rebuilt at 2000 px (`scripts/build-isotype-hd.js`).
 * - Purple Value has eight points, four on each screen. The two punchlines stay.
 *   "Our own bar" became "We set the bar high" and Free replacement came back from the vetting section.
 * - How we vet candidates has two parts: what we verify about the person, and their work setup.
 *   Purple does NOT run background checks unless a client asks for one: never promise it
 *   here and keep the word "background" out of this section.
 * - Time to Hire is a roadmap of six steps with arrows, still grouped by its two phases:
 *   the eight it had, without "We source & interview candidates" and "You review the batch, 48 hours".
 * - `review` marks each section that changed, so Alex sees what is waiting for her approval.
 */

const byId = new Map(deckContent.sections.map((s) => [s.id, s]));
const base = (id: string): DeckSection => {
  const section = byId.get(id);
  if (!section) throw new Error(`draft deck: no section "${id}" in the live deck`);
  return section;
};

const replacements: Record<string, DeckSection | null> = {
  "outsource-smarter": {
    ...base("outsource-smarter"),
    review: "To approve: the logo in high quality",
    blocks: [
      base("outsource-smarter").blocks[0],
      { kind: "figure", src: "/brand/logo-isotype-color-hd.webp", alt: "Purple", ratio: "square", fit: "contain" },
    ],
  },
  "purple-value": {
    ...base("purple-value"),
    review: "To approve: the four points and their texts",
    blocks: [
      base("purple-value").blocks[0],
      {
        kind: "numbered",
        title: "We only recommend people we would hire ourselves.",
        items: [
          { title: "A team that cares", detail: "We stay close to you and to your VA." },
          { title: "Real people, quick answers", detail: "A person who knows your account answers you quickly." },
          { title: "Honest from day one", detail: "We tell you the truth, even when it is not what you hoped to hear." },
          { title: "We set the bar high", detail: "Every candidate meets the standard we use for our own hires." },
        ],
      },
    ],
  },
  "purple-value-2": {
    ...base("purple-value-2"),
    review: "To approve: the four points and their texts",
    blocks: [
      base("purple-value-2").blocks[0],
      {
        kind: "numbered",
        title: "You lead your VA. We stay close and support you both, long after day one.",
        items: [
          { title: "Extra layer of support", detail: "Supervision, time management, quality control, HR and payroll" },
          { title: "Free AI classes", detail: "Purple trains your VA on AI" },
          { title: "Purple culture", detail: "Swag and events. We take care of your VA" },
          { title: "Free replacement", detail: "If your VA isn't performing, at no cost" },
        ],
      },
    ],
  },
  "what-youll-receive": {
    ...base("what-youll-receive"),
    mood: "paper",
    label: "What You'll Receive",
    title: "What you'll receive from recruiting.",
    blocks: [
      base("what-youll-receive").blocks[0],
      {
        kind: "numbered",
        title: "Once we start recruiting, our recruiting team sends you a complete package for every candidate, so you can decide with confidence.",
        items: [
          { title: "Resume", detail: "A complete professional resume" },
          { title: "2-Min Loom Video", detail: "The candidate introducing themselves on camera" },
          { title: "Portfolio", detail: "Real work samples, for creative positions" },
          { title: "Personality Tests", detail: "DISC · Predictive Index · 16 Personalities · optional" },
        ],
      },
    ],
  },
  "time-to-hire": {
    ...base("time-to-hire"),
    mood: "soft",
    layout: undefined,
    columns: undefined,
    review: "To approve: the roadmap in six steps",
    blocks: [
      {
        kind: "journey",
        intro: "We take you to the finish line, step by step.",
        phases: [
          {
            title: "Recruiting",
            steps: [
              "Confirm your VA's tasks & schedule",
              "Sign the recruiting agreement",
              "Interviews with your company",
              "You make the hiring decision",
            ],
          },
          { title: "Agreement and onboarding", steps: ["You sign the outsourcing agreement", "You onboard your VA"] },
        ],
      },
    ],
  },
  "next-steps": null,
  "contact-us": {
    ...base("contact-us"),
    blocks: [
      { kind: "cta", lines: ["Thank you.", "We're here to help you when you're ready."], text: "What questions do you have?" },
      base("contact-us").blocks[1],
    ],
  },
};

/**
 * What every candidate passes, in two parts. Part 1 is the person: what the
 * resume says is true. Part 2 is the place they work from. No background
 * checks here: Purple only runs one when a client asks for it.
 */
const howWeVet: DeckSection = {
  id: "how-we-vet",
  label: "How We Vet Candidates",
  mood: "soft",
  title: "How we vet candidates.",
  review: "To approve: the two part titles and the texts of part 1",
  blocks: [
    {
      kind: "groups",
      title: "What we check before you meet anyone.",
      groups: [
        {
          title: "We verify the resume",
          items: [
            { title: "Skills check", detail: "We confirm the skills on the resume" },
            { title: "Education check", detail: "We confirm the studies on the resume" },
            { title: "Culture fit check", detail: "We check the fit with your company" },
          ],
        },
        {
          title: "We verify the work setup",
          items: [
            { title: "Internet speed", detail: "Tested and verified" },
            { title: "Proper equipment", detail: "A device that can do the job" },
            { title: "Workspace", detail: "Quiet and professional" },
          ],
        },
      ],
    },
  ],
};

const sections: DeckSection[] = [];
for (const section of deckContent.sections) {
  if (section.id in replacements) {
    const next = replacements[section.id];
    if (next) sections.push(next);
  } else {
    sections.push(section);
  }
  if (section.id === "purple-value-2") sections.push(howWeVet);
}

export const deckContentDraft: DeckContent = { version: deckContent.version + 1, sections };
