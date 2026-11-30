"use client";

import { useState } from "react";
import type { EmailLink } from "@/lib/leads/emails";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The same email as rich text: plain paragraphs and the links as two simple
 * buttons. No logo, no header, no footer. Gmail keeps these inline styles when
 * the HTML is pasted into a draft.
 */
function toHtml(text: string, links: EmailLink[]): string {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const buttons = links
    .map((l, i) => {
      const solid = i === links.length - 1;
      const style = solid
        ? "background:#5d0097;color:#ffffff;border:1px solid #5d0097"
        : "background:#ffffff;color:#5d0097;border:1px solid #5d0097";
      return `<a href="${esc(l.url)}" style="display:inline-block;margin:0 10px 8px 0;padding:10px 18px;border-radius:8px;font-weight:600;text-decoration:none;${style}">${esc(l.label)}</a>`;
    })
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#1a1a1a">${paragraphs}${
    buttons ? `<p style="margin:6px 0 0">${buttons}</p>` : ""
  }</div>`;
}

async function writeClipboard(plain: string, html?: string) {
  if (html && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([plain], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
      return;
    } catch {
      // fall through to plain text
    }
  }
  await navigator.clipboard.writeText(plain);
}

/** Copy buttons for one email. The server renders the text; this only copies it. */
export function CopyButtons({ subject, text, links, body }: { subject: string; text: string; links: EmailLink[]; body: string }) {
  const [copied, setCopied] = useState<"subject" | "body" | "both" | null>(null);

  const copy = async (what: "subject" | "body" | "both") => {
    const plain = what === "subject" ? subject : what === "body" ? body : `Subject: ${subject}\n\n${body}`;
    try {
      await writeClipboard(plain, what === "body" ? toHtml(text, links) : undefined);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      window.prompt("Copy the text below", plain);
    }
  };

  // two full class lists: text-purple and text-paper on the same button cancel each other out
  const quiet = "rounded-lg border border-purple-t1 bg-paper px-3 py-1.5 text-xs font-bold text-purple hover:bg-mist";
  const loud = "rounded-lg border border-purple bg-purple px-3 py-1.5 text-xs font-bold text-paper hover:bg-purple-deep";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={quiet} onClick={() => copy("subject")}>
        {copied === "subject" ? "Copied" : "Copy subject"}
      </button>
      <button type="button" className={loud} onClick={() => copy("body")}>
        {copied === "body" ? "Copied" : "Copy email"}
      </button>
      <button type="button" className={quiet} onClick={() => copy("both")}>
        {copied === "both" ? "Copied" : "Copy subject and email"}
      </button>
      {links.length ? <span className="text-xs text-ink/50">Pasted into Gmail, the links come out as buttons.</span> : null}
    </div>
  );
}
