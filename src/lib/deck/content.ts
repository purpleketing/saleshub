import type { PricingKind } from "./types";

/**
 * The pitch, one section per slide of "Purple Sales Presentation demo.pptx",
 * in the deck's order and with the deck's wording. The original is the source
 * of truth and sits above the spec: titles, paragraphs and the text that was
 * drawn inside the slide images are transcribed as they are. The only edits
 * are typo fixes, the removal of em dashes (Tarek's standing rule), and two
 * changes he asked for on 2026-09-12: Chile out, the Dominican Republic in,
 * and the STR Bootcamp slide dropped because Purple no longer offers it.
 * The purple duotone the PPTX baked into its photos destroyed their colour, so
 * those four were replaced with new ones (see `scripts/import-new-photos.js`).
 * Next Steps still runs on the recovered black and white until its new photo
 * arrives.
 *
 * Per-client numbers (rates, fees, replacement window, rep) come from
 * `Overrides` at render time.
 */

export type Block =
  | { kind: "paragraphs"; items: string[] }
  | { kind: "checks"; title?: string; items: string[] }
  | { kind: "numbered"; title?: string; items: { title: string; detail: string }[] }
  | { kind: "photos"; items: { src: string; alt: string }[] }
  | { kind: "figure"; src: string; alt: string; ratio?: "wide" | "square" | "portrait"; fit?: "cover" | "contain" }
  | { kind: "map"; countries: { code: string; name: string; side?: "left" | "right" }[] }
  | { kind: "logos" }
  | { kind: "price"; service: PricingKind }
  | { kind: "timeline"; intro?: string; items: string[] }
  /** The hiring path as a journey in phases. Only the draft deck uses it so far. */
  | { kind: "journey"; intro?: string; phases: { title: string; steps: string[] }[] }
  /** One idea in parts, side by side: a short list under each part's title. Only the draft deck uses it so far. */
  | { kind: "groups"; title?: string; groups: { title: string; items: { title: string; detail: string }[] }[] }
  /** Opening screen: the words on purple beside a photo. Onboarding only. */
  | { kind: "hero"; kicker: string; title: string; text: string; photo: { src: string; alt: string } }
  /** Cards side by side, each with a big figure, a short list or a contact. `columns` sets their widths. Onboarding only. */
  | { kind: "cards"; intro?: string; columns?: string; cards: InfoCard[]; outro?: string }
  /** Stops on one road, with an arrow from each to the next. Onboarding only. */
  | { kind: "road"; intro?: string; stops: { mark: string; title: string; tag?: string; detail: string }[] }
  | { kind: "cta"; kicker?: string; lines?: string[]; text?: string };

export interface InfoCard {
  title?: string;
  /** File name in public/deck/onboarding-icons, shown beside the title. */
  icon?: string;
  figure?: { value: string; unit: string };
  text?: string;
  items?: string[];
  email?: string;
}

export interface DeckSection {
  id: string;
  /** Label in the left nav. */
  label: string;
  /** Indented under the section above it in the nav. */
  child?: boolean;
  /**
   * Two columns. "split-first" puts the first block on the left and the rest
   * on the right; "split-last" keeps the story on the left and the closing
   * block, usually the price, on the right. `splitAt` sets the cut directly.
   * Nothing set means the blocks stack.
   */
  layout?: "split-first" | "split-last";
  splitAt?: number;
  /** Column widths for a split layout, as a grid-template-columns value. */
  columns?: string;
  /** "side" puts the title in a left column with the content on the right. */
  heading?: "top" | "side";
  /** Can be hidden per client. */
  optional?: boolean;
  /** The cover already carries its words in the image, so its heading stays out. */
  titleHidden?: boolean;
  /** Surface: white or the soft off-white. The deck stays light throughout. */
  mood: "paper" | "soft";
  title: string;
  /**
   * What is waiting for approval on this section, as one short line. Only the
   * draft sets it: it shows beside the title and as a dot in the menu.
   */
  review?: string;
  /** Sales guidance for whoever is presenting. Never the content itself. */
  notes?: string;
  blocks: Block[];
}

export interface DeckContent {
  version: number;
  sections: DeckSection[];
}

export const deckContent: DeckContent = {
  version: 5,
  sections: [
    /* ---- slide 1 ---- */
    {
      id: "cover",
      label: "Cover",
      mood: "paper",
      titleHidden: true,
      title: "Go With PURPLE Hire Smart.",
      blocks: [{ kind: "figure", src: "/deck/cover.webp", alt: "Go With PURPLE Hire Smart.", ratio: "wide" }],
    },

    /* ---- slide 2 ---- */
    {
      id: "outsource-smarter",
      label: "Outsource Smarter",
      mood: "soft",
      layout: "split-last",
      columns: "1.15fr 0.85fr",
      title: "Outsource Smarter.",
      blocks: [
        {
          kind: "paragraphs",
          items: [
            "At PURPLE, we connect businesses with top talent from Latin America through expert recruiting and outsourcing services. Whether you're scaling your team or outsourcing key tasks, we offer cost-effective, high-quality solutions designed to help you grow. With our commitment to excellence, we ensure you get the right people to drive your success.",
          ],
        },
        // The PPTX graphic is a bleed crop with the P cut on two sides, so the
        // complete isotype from the brand kit stands in for it.
        { kind: "figure", src: "/brand/logo-isotype-color.png", alt: "Purple", ratio: "square", fit: "contain" },
      ],
    },

    /* ---- slide 3 ---- */
    {
      id: "about-us",
      label: "About Us",
      mood: "paper",
      heading: "side",
      title: "About Us.",
      blocks: [{ kind: "figure", src: "/deck/about-portrait.webp", alt: "Purple team member working on a laptop", ratio: "portrait" }],
    },

    /* ---- slide 4 ---- */
    {
      id: "go-with-purple",
      label: "Go with PURPLE",
      mood: "soft",
      layout: "split-first",
      columns: "0.82fr 1.18fr",
      title: "Go with PURPLE.",
      blocks: [
        {
          kind: "photos",
          items: [
            { src: "/deck/team-dinner.webp", alt: "The Purple team at a dinner" },
            { src: "/deck/team-garden.webp", alt: "The Purple team at an outdoor gathering" },
          ],
        },
        {
          kind: "paragraphs",
          items: [
            "We are a legally established U.S.-based company with a mission to unlock the full potential of Latin American talent by connecting it with global opportunities.",
            "We specialize in remote hiring across LATAM, providing businesses with access to a highly skilled, bilingual workforce fluent in both English and Spanish. Our team operates within U.S.-friendly time zones, ensuring seamless collaboration, real-time communication, and cultural alignment.",
            "Whether you're scaling operations or building your dream team, Purple offers a cost-effective, flexible, and human-centric solution for growing your business without borders.",
          ],
        },
      ],
    },

    /* ---- slide 5 ---- */
    {
      id: "our-locations",
      label: "Our Locations",
      mood: "paper",
      layout: "split-first",
      columns: "1.15fr 0.85fr",
      title: "Our Locations.",
      blocks: [
        {
          kind: "map",
          countries: [
            { code: "mx", name: "Mexico", side: "left" },
            { code: "do", name: "Dominican Republic", side: "right" },
            { code: "co", name: "Colombia", side: "right" },
            { code: "ec", name: "Ecuador", side: "left" },
            { code: "pe", name: "Peru", side: "left" },
            { code: "bo", name: "Bolivia", side: "left" },
            { code: "br", name: "Brazil", side: "right" },
            { code: "ar", name: "Argentina", side: "right" },
          ],
        },
        {
          kind: "paragraphs",
          items: [
            "PURPLE proudly sources and manages top-tier talent across Latin America and the Caribbean. Our current team includes professionals based in Bolivia, Colombia, Peru, Ecuador, the Dominican Republic, Argentina, Mexico and Brazil.",
            "This diverse regional presence allows us to tap into a rich pool of skilled, bilingual professionals who bring cultural insight, adaptability, and high performance to every project. By operating in countries with strong professional talent and U.S.-aligned time zones, we ensure optimal coverage and collaboration for our clients.",
          ],
        },
      ],
    },

    /* ---- slide 6 ---- */
    {
      id: "our-clients",
      label: "Our Clients",
      optional: true,
      mood: "soft",
      title: "Our Clients.",
      blocks: [
        {
          kind: "paragraphs",
          items: [
            "PURPLE collaborates with a dynamic portfolio of clients across the short-term rental, real estate, hospitality, and lifestyle sectors, each seeking top-tier Latin American talent to elevate their operations.",
          ],
        },
        { kind: "logos" },
      ],
    },

    /* ---- slide 7 ---- */
    {
      id: "our-services",
      label: "Our Services",
      mood: "paper",
      heading: "side",
      title: "Our Services.",
      blocks: [{ kind: "figure", src: "/deck/services-portrait.webp", alt: "Purple team member in a lounge", ratio: "portrait" }],
    },

    /* ---- slide 8 ---- */
    {
      id: "str-guest-communications",
      label: "STR Guest Communications",
      child: true,
      mood: "soft",
      layout: "split-last",
      title: "STR Guest Communications",
      blocks: [
        {
          kind: "paragraphs",
          items: [
            "At PURPLE, we provide top-quality outsourcing solutions for STRs, offering guest communications through dedicated virtual assistants available full-time or part-time.",
            "We guarantee that our VAs work the contracted hours and perform quality control on all guest communications to ensure your guests have the best experience.",
            "In addition, we conduct monthly evaluations with you to confirm that the VA is meeting expectations, and we offer complimentary replacement at any time if performance does not meet the required standards.",
          ],
        },
        { kind: "price", service: "str" },
      ],
    },

    /* ---- slide 10 ---- */
    {
      id: "outsourcing-virtual-assistants",
      label: "Outsourcing Virtual Assistants",
      child: true,
      mood: "soft",
      layout: "split-last",
      title: "Outsourcing Virtual Assistants.",
      blocks: [
        {
          kind: "paragraphs",
          items: [
            "In PURPLE, we provide virtual assistants at different experience levels to fit your business needs.",
            "Our entry-level professionals have 1-2 years of experience, are motivated, eager to learn, and ideal for companies with strong systems and processes in place, as they are coachable, adaptable, and ready to make an impact with the right training and support.",
            "For more advanced requirements, our mid and expert-level professionals bring 3-5 years of experience in their areas of expertise, offering deep knowledge, adaptability, and professionalism that allow them to integrate seamlessly into your systems and start performing at a high level from day one.",
          ],
        },
        { kind: "price", service: "va" },
      ],
    },

    /* ---- slide 11 ---- */
    {
      id: "direct-hire",
      label: "Direct Hire",
      child: true,
      optional: true,
      mood: "paper",
      layout: "split-last",
      title: "Direct Hire.",
      blocks: [
        {
          kind: "paragraphs",
          items: [
            "In PURPLE, our Direct Hire service is designed to connect you with highly qualified staff who are ready to become a long-term part of your team.",
            "We handle the entire recruitment process, from sourcing and vetting candidates to ensuring they align with your specific needs and company culture.",
            "With a focus on quality and reliability, we back our service with a replacement guarantee, giving you confidence that your business will always have the right support in place.",
          ],
        },
        { kind: "price", service: "direct-hire" },
      ],
    },

    /* ---- slide 12 ---- */
    {
      id: "purple-value",
      label: "Purple Value",
      mood: "soft",
      layout: "split-first",
      columns: "0.8fr 1.2fr",
      title: "Purple Value.",
      blocks: [
        {
          kind: "figure",
          src: "/deck/value.webp",
          alt: "A virtual assistant working from her home desk with a headset",
          ratio: "square",
        },
        {
          kind: "numbered",
          title:
            "Every VA we place is set up to perform: their full setup is verified before day one. No surprises. Your VA shows up ready to work, from a professional environment.",
          items: [
            { title: "Internet Speed", detail: "Connection tested & verified before day one" },
            { title: "Proper Equipment", detail: "A device fully capable of performing the work" },
            { title: "Dedicated Workspace", detail: "A quiet, professional setup, required" },
            { title: "Free Replacement", detail: "If your VA isn't performing, at no cost" },
          ],
        },
      ],
    },

    /* ---- slide 13 ---- */
    {
      id: "purple-value-2",
      label: "Purple Value (cont.)",
      child: true,
      mood: "paper",
      layout: "split-first",
      columns: "0.8fr 1.2fr",
      title: "Purple Value.",
      blocks: [
        {
          kind: "figure",
          src: "/deck/managed.webp",
          alt: "A Purple team member on a call from his home office",
          ratio: "square",
        },
        {
          kind: "numbered",
          title: "We don't just place talent, we manage it. Purple stays involved long after day one, with a full support layer behind every VA.",
          items: [
            {
              title: "Extra Layer of Support",
              detail: "Supervision · Time Management · Quality Control · HR · International Payroll",
            },
            { title: "AI Claude Classes", detail: "Your VA trained on AI, by Purple. FREE" },
            { title: "Purple Culture", detail: "Support, swag & events. We take care of your VA" },
          ],
        },
      ],
    },

    /* ---- slide 14 ---- */
    {
      id: "what-youll-receive",
      label: "What You'll Receive",
      mood: "soft",
      layout: "split-first",
      columns: "0.8fr 1.2fr",
      title: "What You'll Receive.",
      blocks: [
        {
          kind: "figure",
          src: "/deck/receive.webp",
          alt: "A candidate recording her introduction video",
          ratio: "square",
        },
        {
          kind: "numbered",
          title: "A complete candidate package for every VA we send you. Everything you need to make a confident hiring decision.",
          items: [
            { title: "Resume", detail: "A complete professional resume" },
            { title: "2-Min Loom Video", detail: "The VA introducing themselves on camera" },
            { title: "Portfolio", detail: "Real work samples, for creative positions" },
            { title: "Personality Tests", detail: "DISC · Predictive Index · 16 Personalities · optional" },
          ],
        },
      ],
    },

    /* ---- slide 15 ---- */
    {
      id: "time-to-hire",
      label: "Time to Hire",
      mood: "paper",
      layout: "split-first",
      columns: "0.7fr 1.3fr",
      title: "Time to Hire.",
      blocks: [
        {
          kind: "figure",
          src: "/deck/timeline.webp",
          alt: "A hiring manager reviewing candidates and taking notes",
          ratio: "square",
        },
        {
          kind: "timeline",
          intro: "From kickoff to Day 1, a clear 8-step path, managed by Purple.",
          items: [
            "Confirm the VA's tasks & schedule",
            "Sign the Recruiting Agreement",
            "We source & interview candidates",
            "You review the batch, 48 hours",
            "Interviews with your company",
            "You make the hiring decision",
            "Outsourcing Agreement, DocuSign",
            "Onboarding, Day 1",
          ],
        },
      ],
    },

    /* ---- slide 16 ---- */
    {
      id: "next-steps",
      label: "Next Steps",
      mood: "soft",
      layout: "split-first",
      columns: "0.8fr 1.2fr",
      title: "Next Steps.",
      blocks: [
        { kind: "figure", src: "/deck/next-steps.webp", alt: "Hands typing on a laptop", ratio: "square" },
        {
          kind: "cta",
          kicker: "Check your inbox",
          lines: ["Everything you need to get started is on its way.", "We'll take it from here."],
          text: "You'll receive an email with all the information and next steps to get started.",
        },
      ],
    },

    /* ---- slide 17 ---- */
    {
      id: "contact-us",
      label: "Contact Us",
      mood: "paper",
      layout: "split-last",
      columns: "1.1fr 0.9fr",
      title: "Contact Us.",
      blocks: [
        { kind: "cta", text: "Schedule a meeting with us." },
        { kind: "figure", src: "/deck/contact-portrait.webp", alt: "Purple team member smiling", ratio: "portrait" },
      ],
    },
  ],
};
