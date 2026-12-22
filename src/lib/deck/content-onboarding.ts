import type { DeckContent } from "./content";

/**
 * The client onboarding presentation, shown at `/presentar/onboarding` once a
 * client has signed. One version for everyone, with no per-client values.
 *
 * Its source is the Client Onboarding Guide (June 2026,
 * `generador-emails-purple/Clients guide/doc_content.txt`). The guide is made to
 * be read, so here each screen keeps its facts in short lines and the rest of
 * the guide's wording goes to the presenter notes. Policies (hours, PTO, grace
 * period, buyout, check-ins) are the guide's: change them only when Purple does.
 * Tarek confirmed 165 hours a month on 2026-12-22.
 *
 * Section ids start with "ob-": the fixed layout in globals.css hangs from them.
 */
export const onboardingContent: DeckContent = {
  version: 1,
  sections: [
    {
      id: "ob-welcome",
      label: "Welcome",
      mood: "paper",
      titleHidden: true,
      title: "Welcome to Purple.",
      notes:
        "Thank the client for choosing Purple. This presentation covers everything they need to work successfully with their VA: onboarding expectations, communication, billing, time off and who to contact.",
      blocks: [
        {
          kind: "hero",
          kicker: "Client onboarding",
          title: "Welcome to Purple.",
          text: "Thank you for choosing us. Here is how to work successfully with your virtual assistant (VA).",
          photo: { src: "/deck/team-garden.webp", alt: "The Purple team at an outdoor gathering" },
        },
      ],
    },
    {
      id: "ob-role",
      label: "What Purple Does for You",
      mood: "soft",
      title: "You lead. We support.",
      notes:
        "Purple is not the day-to-day manager of the VA. The client leads directly, and we stay involved as a dedicated support and accountability partner. To step in well, we need visibility into the work, the expectations and the communication.",
      blocks: [
        {
          kind: "cards",
          columns: "0.8fr 1.2fr",
          cards: [
            {
              title: "You lead your VA",
              icon: "compass",
              text: "You are the direct leader of your team member, day to day.",
              items: ["Goals and priorities", "Processes", "Company culture"],
            },
            {
              title: "Purple supports you both",
              icon: "lifebuoy",
              items: [
                "We monitor attendance, timesheets and time tracking",
                "We guide and coach your VA",
                "We follow up with regular check-ins",
                "We help with performance or communication concerns",
              ],
            },
          ],
        },
      ],
    },
    {
      id: "ob-success",
      label: "Set Your VA Up for Success",
      mood: "paper",
      layout: "split-first",
      title: "Set your VA up for success.",
      notes:
        "If responsibilities change significantly, ask the client to let us know so we can provide the right support. If the VA starts part-time, talk about any planned move to full-time. For training, recommend clear instructions, training materials, scheduled sessions, and time for questions and feedback.",
      blocks: [
        {
          kind: "figure",
          src: "/deck/onboarding-training.webp",
          alt: "A virtual assistant taking notes beside her laptop at her home desk",
          ratio: "square",
        },
        {
          kind: "numbered",
          title: "A learning curve is normal. Your VA improves as they get to know your business.",
          items: [
            { title: "Role", detail: "Keep tasks in line with the job description agreed during hiring." },
            { title: "Schedule", detail: "Confirm working hours, time zone and availability." },
            { title: "Training", detail: "Share clear instructions and materials, and make time for questions." },
          ],
        },
      ],
    },
    {
      id: "ob-meetings",
      label: "Weekly Meetings",
      mood: "soft",
      layout: "split-last",
      title: "Meet with your VA every week.",
      notes:
        "Regular communication is key to a successful partnership. Encourage the client to see the VA as an extension of their team, with clear direction, regular feedback and ongoing support.",
      blocks: [
        {
          kind: "cards",
          cards: [
            {
              title: "In each meeting",
              items: ["Review progress", "Align on priorities", "Share questions and feedback", "Improve the workflow"],
            },
            {
              title: "What makes it work",
              items: ["Clear expectations", "Consistent communication", "Regular feedback"],
            },
          ],
        },
        {
          kind: "figure",
          src: "/deck/onboarding-weekly-meeting.webp",
          alt: "A client on a video call with his virtual assistant",
          ratio: "square",
        },
      ],
    },
    {
      id: "ob-check-ins",
      label: "Our Check-Ins",
      mood: "paper",
      title: "Our check-ins with you.",
      notes:
        "Weeks 1 and 3 are required calls, so agree on both dates before the end of this meeting. These touchpoints help us identify opportunities and address concerns early.",
      blocks: [
        {
          kind: "road",
          intro: "Short calls while your VA settles in, so you are both set up for the long term.",
          stops: [
            { mark: "1", title: "Week 1", tag: "Required call", detail: "First feedback, onboarding progress and early questions" },
            { mark: "3", title: "Week 3", tag: "Required call", detail: "Progress review and alignment check" },
            { mark: "7", title: "Week 7", detail: "Performance and partnership review" },
            { mark: "12+", title: "Week 12 and on", detail: "Additional calls as needed" },
          ],
        },
      ],
    },
    {
      id: "ob-contact-purple",
      label: "When to Contact Us",
      child: true,
      mood: "soft",
      layout: "split-first",
      title: "When to contact us.",
      notes: "We encourage open communication. The client does not need to wait for a check-in to reach out.",
      blocks: [
        { kind: "figure", src: "/deck/contact-portrait.webp", alt: "Purple team member smiling", ratio: "square" },
        {
          kind: "cards",
          intro: "The earlier we know about a challenge, the better we can help.",
          cards: [
            {
              title: "Reach out to us about",
              items: [
                "Performance or productivity",
                "Attendance or reliability",
                "Changes in responsibilities or scope",
                "Extra training or coaching",
                "Managing or developing your VA",
              ],
            },
          ],
        },
      ],
    },
    {
      id: "ob-time-off",
      label: "Time Off",
      mood: "paper",
      title: "Time off.",
      notes:
        "We notify the client when the VA becomes eligible, so time off is planned with minimal disruption. Advance notice lets us coordinate coverage and keep the work moving. Agree on the holiday list in this meeting if possible.",
      blocks: [
        {
          kind: "cards",
          cards: [
            {
              title: "Paid time off (PTO)",
              icon: "umbrella",
              figure: { value: "5", unit: "days every 6 months, full-time" },
              items: ["We tell you when your VA becomes eligible", "We share vacations approved during hiring in advance"],
            },
            {
              title: "Holidays and schedule",
              icon: "calendar",
              items: [
                "At the start, we agree on the holidays your VA will observe",
                "We also agree on whether those days are paid or unpaid",
                "Please share time off, holidays and schedule changes as early as possible",
              ],
            },
          ],
        },
      ],
    },
    {
      id: "ob-billing",
      label: "Billing and Payments",
      mood: "soft",
      title: "Billing and payments.",
      notes:
        "The fixed monthly capacity gives the client predictable billing and consistent availability. To avoid interruptions in service, we ask that invoices are paid within the 5-day grace period. Offer to set up AutoPay.",
      blocks: [
        {
          kind: "cards",
          cards: [
            {
              title: "Monthly capacity",
              icon: "clock",
              figure: { value: "165", unit: "hours per month, full-time" },
              items: [
                "Part-time follows the agreed schedule",
                "Extra hours are billed at your VA's standard hourly rate",
                "Approved unpaid absences are not billed",
              ],
            },
            {
              title: "Invoices",
              icon: "invoice",
              figure: { value: "5", unit: "calendar days of grace period" },
              items: [
                "Sent on the last day of each month via QuickBooks",
                "AutoPay for recurring payments",
                "Prepayment available on request",
              ],
            },
          ],
        },
      ],
    },
    {
      id: "ob-next-steps",
      label: "Next Steps",
      mood: "paper",
      layout: "split-last",
      title: "Next steps.",
      notes: "Go through the list with the client and write down what is still open. Leave the meeting with an owner and a date for each one.",
      blocks: [
        {
          kind: "cards",
          intro: "Before your VA begins, we'll work together to:",
          cards: [
            {
              items: [
                "Confirm the role and responsibilities",
                "Confirm working hours and schedule",
                "Review communication preferences",
                "Agree on holidays and PTO",
                "Answer any remaining questions",
              ],
            },
          ],
        },
        {
          kind: "figure",
          src: "/deck/onboarding-first-day.webp",
          alt: "A virtual assistant smiling at her home desk with a mug",
          ratio: "square",
        },
      ],
    },
    {
      id: "ob-team",
      label: "Your Purple Team",
      mood: "soft",
      title: "Your Purple team.",
      notes: "The Outsourcing team is the client's primary point of contact for all day-to-day matters. Close by thanking them and asking what questions they have.",
      blocks: [
        {
          kind: "cards",
          intro: "We're excited to support you and your VA.",
          columns: "1.2fr 1fr 1fr",
          cards: [
            {
              title: "Outsourcing",
              icon: "chat",
              text: "Your main contact, day to day.",
              items: ["VA performance and feedback", "Check-ins and support", "General requests"],
              email: "outsourcingteam@gowithpurple.com",
            },
            {
              title: "Finance",
              icon: "wallet",
              text: "For all billing questions.",
              items: ["Invoices and payments", "Payment methods", "Account balances"],
              email: "finance@gowithpurple.com",
            },
            {
              title: "Leadership",
              icon: "bulb",
              text: "When you need Alex.",
              items: ["Strategic discussions", "Partnership opportunities", "Escalated concerns"],
              email: "alex@gowithpurple.com",
            },
          ],
        },
      ],
    },
    /* Backup, after the closing: only for when the client asks (Tarek, 2026-12-22). */
    {
      id: "ob-buyout",
      label: "Buyout Policy",
      mood: "paper",
      title: "Buyout policy.",
      notes: "Just in case: show this screen only if the client asks. Ask them to tell us in advance about any planned transition, so the process is smooth and professional for everyone.",
      blocks: [
        {
          kind: "cards",
          intro: "You can choose to hire your Purple VA directly.",
          cards: [
            { title: "After", figure: { value: "12", unit: "consecutive months of active engagement" } },
            { title: "Buyout fee", figure: { value: "$5,000", unit: "to hire your VA directly" } },
          ],
          outro: "Please tell us in advance, so we can support a smooth transition for everyone.",
        },
      ],
    },
  ],
};
