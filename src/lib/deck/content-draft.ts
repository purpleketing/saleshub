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
 */

const byId = new Map(deckContent.sections.map((s) => [s.id, s]));
const base = (id: string): DeckSection => {
  const section = byId.get(id);
  if (!section) throw new Error(`draft deck: no section "${id}" in the live deck`);
  return section;
};

const replacements: Record<string, DeckSection | null> = {
  "purple-value": {
    ...base("purple-value"),
    blocks: [
      base("purple-value").blocks[0],
      {
        kind: "numbered",
        title: "We only recommend people we would hire ourselves.",
        items: [
          { title: "A team that cares", detail: "Real people behind every placement, close to you and to your VA." },
          { title: "Honest from day one", detail: "We tell you the truth, even when it is not what you hoped to hear." },
          { title: "Our own bar", detail: "If we would not hire them ourselves, we do not send them to you." },
        ],
      },
    ],
  },
  "purple-value-2": {
    ...base("purple-value-2"),
    blocks: [
      base("purple-value-2").blocks[0],
      {
        kind: "numbered",
        title: "You lead your VA. We stay close and support you both, long after day one.",
        items: [
          { title: "Extra Layer of Support", detail: "Supervision · Time Management · Quality Control · HR · International Payroll" },
          { title: "AI Claude Classes", detail: "Your VA trained on AI, by Purple. FREE" },
          { title: "Purple Culture", detail: "Support, swag & events. We take care of your VA" },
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
    blocks: [
      {
        kind: "journey",
        intro: "We take you to the finish line, step by step.",
        phases: [
          {
            title: "Recruiting",
            steps: [
              "Confirm the VA's tasks & schedule",
              "Sign the Recruiting Agreement",
              "We source & interview candidates",
              "You review the batch, 48 hours",
              "Interviews with your company",
              "You make the hiring decision",
            ],
          },
          { title: "Agreement and onboarding", steps: ["Outsourcing Agreement, DocuSign", "Onboarding, Day 1"] },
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

/** The basics every candidate passes, taken out of Purple Value. */
const howWeVet: DeckSection = {
  id: "how-we-vet",
  label: "How We Vet Candidates",
  mood: "soft",
  title: "How we vet candidates.",
  blocks: [
    {
      kind: "numbered",
      title: "What we check before you meet anyone.",
      items: [
        { title: "Internet Speed", detail: "Tested and verified" },
        { title: "Proper Equipment", detail: "A device that can do the job" },
        { title: "Dedicated Workspace", detail: "Quiet and professional" },
        { title: "Free Replacement", detail: "If your VA isn't performing, at no cost" },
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
