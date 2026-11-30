/**
 * The three-step outreach sequence for new leads, exactly as Tarek wrote it
 * (2026-09-14). Plain text on purpose: no branding, no HTML, ready to paste
 * into any mail client. `{{FirstName}}`, `{{Company}}` and `{{Sender}}` are
 * filled from the lead; every email closes with the Learn more and Book a call
 * links, the same pair for every lead.
 */

export type EmailStep = 1 | 2 | 3;

/** The two links that close every email. One pair for everyone, Tarek's decision (2026-09-14). */
export const LEARN_MORE_URL = "https://gowithpurple.com";
export const BOOK_CALL_URL =
  "https://calendar.google.com/calendar/u/0/appointments/schedules/AcZssZ1hgfXtliHaLsmFF_2fbBcGDdS124t3-z-L5_r3r6GfGECewJOcnteMkJUkPemh44nu7DfepSWu";

export interface EmailTemplate {
  step: EmailStep;
  /** Days after the first email. */
  dayOffset: number;
  label: string;
  subject: string;
  body: string;
}

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    step: 1,
    dayOffset: 0,
    label: "Email 1",
    subject: "Quick hello from Purple Solutions",
    body: `Hi {{FirstName}},

Question. How much of your week goes on work that doesn't actually need you doing it?

I'm {{Sender}}, I run Purple Solutions. I've been looking at what you're building at {{Company}} and thought I'd reach out myself rather than have someone else do it.

We help U.S. teams bring on assistants from Latin America, and honestly the range surprises people. Marketing and sales support, guest communications for short term rentals, admin, even medical assistants. Pretty much everything except IT, which we leave to the specialists.

They work your hours, they speak English every day, and they tend to stay a long time.

I'd love to know what {{Company}} is juggling right now. Even if it's not the right moment, I'm happy to point you in a good direction.

Warmly,

{{Sender}}`,
  },
  {
    step: 2,
    dayOffset: 4,
    label: "Email 2",
    subject: "following up from my last email",
    body: `Hi {{FirstName}},

Just following up on my note from last week.

Are you considering adding talent to your team right now?

Purple Solutions helps U.S. companies build their teams with top Latin American talent quickly and flexibly.

Open to a quick chat?

Warmly,

{{Sender}}`,
  },
  {
    step: 3,
    dayOffset: 10,
    label: "Email 3",
    subject: "Let's chat!",
    body: `Hi {{FirstName}},

Last one from me, I promise. I'd rather ask than keep guessing.

And if it's simply not a fit, just say the word and I'll leave you be with no hard feelings.

But if it's a yes, I'd love to chat with you!

{{FirstName}} it's been good learning a bit about {{Company}}. <3

Warmly,

{{Sender}}`,
  },
];

export interface EmailFields {
  firstName: string;
  company: string;
  sender: string;
}

export interface EmailLink {
  label: string;
  url: string;
}

export interface RenderedEmail {
  step: EmailStep;
  label: string;
  dayOffset: number;
  subject: string;
  /** The email without the links, for rich-text copies that render them as buttons. */
  text: string;
  /** The links that close the email. */
  links: EmailLink[];
  /** The full plain-text email, links included, ready to paste anywhere. */
  body: string;
}

function fill(text: string, f: EmailFields): string {
  return text
    .replace(/\{\{\s*FirstName\s*\}\}/g, f.firstName.trim() || "there")
    .replace(/\{\{\s*Company\s*\}\}/g, f.company.trim() || "your company")
    .replace(/\{\{\s*Sender\s*\}\}/g, f.sender.trim() || "Alex");
}

/** The three emails with the lead's details in place. */
export function renderSequence(f: EmailFields): RenderedEmail[] {
  return EMAIL_TEMPLATES.map((t) => {
    const text = fill(t.body, f);
    const links: EmailLink[] = [
      { label: "Learn more", url: LEARN_MORE_URL },
      { label: "Book a call", url: BOOK_CALL_URL },
    ];
    const body = links.length ? `${text}\n\n${links.map((l) => `${l.label}: ${l.url}`).join("\n")}` : text;
    return { step: t.step, label: t.label, dayOffset: t.dayOffset, subject: fill(t.subject, f), text, links, body };
  });
}
