import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ClientLogo } from "@/components/deck/LogoMarquee";

/**
 * Files the pitch needs from disk: the LATAM map, inlined so its countries can
 * be styled, and the client logo manifest built by scripts/build-deck-logos.js.
 */
export async function loadDeckAssets(): Promise<{ mapSvg: string; logos: ClientLogo[] }> {
  const dir = path.join(process.cwd(), "public", "deck");
  const [mapSvg, logosJson] = await Promise.all([
    readFile(path.join(dir, "america-map.svg"), "utf8"),
    readFile(path.join(dir, "clients", "manifest.json"), "utf8").catch(() => "[]"),
  ]);
  return { mapSvg, logos: JSON.parse(logosJson) as ClientLogo[] };
}
