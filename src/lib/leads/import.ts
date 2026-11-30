/**
 * Bulk import of leads from a pasted table (Excel and Google Sheets paste as
 * tab-separated text), a CSV or an Excel sheet. Works out which column holds
 * what: from the headers when the sheet has them, from the values when not.
 * Pure functions, shared by the import page (browser) and the server action.
 */

export const IMPORT_FIELDS = ["firstName", "lastName", "fullName", "company", "email", "website", "title", "source", "notes", "skip"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const IMPORT_FIELD_LABEL: Record<ImportField, string> = {
  firstName: "First name",
  lastName: "Last name",
  fullName: "Full name",
  company: "Company",
  email: "Email",
  website: "Website",
  title: "Title",
  source: "Source",
  notes: "Note",
  skip: "Skip",
};

export const MAX_IMPORT_ROWS = 1000;

/** What one imported lead looks like: a lead plus an optional first note. */
export interface ImportRow {
  firstName: string;
  lastName: string | null;
  company: string;
  email: string | null;
  website: string | null;
  title: string | null;
  source: string | null;
  sender: string;
  note: string | null;
}

/** Values applied to every row that does not bring its own. */
export interface ImportDefaults {
  sender: string;
  source: string;
}

export interface PreparedRow {
  index: number;
  row: ImportRow;
  issues: string[];
  /** False when the row will be skipped. */
  ok: boolean;
}

export interface DetectedTable {
  header: string[] | null;
  rows: string[][];
  mapping: ImportField[];
}

// ---------- parsing ----------

/** Splits pasted or CSV text into rows. Handles quoted cells, including line breaks inside quotes. */
export function parseDelimited(text: string): string[][] {
  const t = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const delimiter = detectDelimiter(t);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quoted) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

function detectDelimiter(t: string): string {
  const lines = t.split("\n").filter((l) => l.trim()).slice(0, 25);
  // a pasted table always comes with tabs
  if (lines.some((l) => l.includes("\t"))) return "\t";
  // otherwise the delimiter is the one present on every line
  let best = ",";
  let bestScore = 0;
  for (const d of [",", ";", "|"]) {
    const score = Math.min(...lines.map((l) => l.split(d).length - 1));
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

// ---------- what each column is ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /^(https?:\/\/|www\.)\S+$/i;
const DOMAIN_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;
const NAME_RE = /^\p{L}[\p{L}'’.-]*(?:\s+\p{L}[\p{L}'’.-]*){0,3}$/u;
const TITLE_RE =
  /\b(owner|ceo|coo|cfo|cmo|cto|founder|co-?founder|president|vice president|vp|director|manager|head|partner|principal|chief|officer|gm|host|superhost|broker|realtor|operations|coordinator|executive|administrator|supervisor|propietari[oa]|duen[oa]|gerente|fundador|fundadora|directora|encargad[oa])\b/i;
const SOURCE_RE =
  /^(linkedin|referral|referred|referid[oa]|instagram|facebook|ig|fb|tiktok|youtube|event|evento|conference|expo|trade show|cold|apollo|zoominfo|lusha|google|maps|website|web form|inbound|outbound|list|lista|airbnb|vrbo|newsletter|webinar|partner|network|networking|campaign|ads?|meta|upwork|indeed|yelp)\b/i;
const COMPANY_RE =
  /\b(llc|inc|co|corp|corporation|ltd|limited|group|rentals?|stays?|properties|property|hospitality|homes?|vacation|cleaning|cleaners|services|management|realty|real estate|hosting|hosts?|bnb|getaways?|lodging|suites?|retreats?|cabins?|villas?|solutions|partners|restaurant|cafe|kitchen|bar|grill|coaching|consulting|agency|studio|company|s\.?a\.?|s\.?r\.?l\.?|ltda|s\.?a\.?s\.?)\b\.?|&/i;

/** Lowercase without accents, so "Compañía" and "compania" compare equal. */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Common first names in the U.S. and Latin America. A column where these show up is people, not companies.
const FIRST_NAMES = new Set(
  `james john robert michael william david richard joseph thomas charles christopher daniel matthew anthony mark donald steven paul andrew joshua kenneth kevin brian george timothy ronald edward jason jeffrey ryan jacob gary nicholas eric jonathan stephen larry justin scott brandon benjamin samuel gregory alexander frank patrick raymond jack dennis jerry tyler aaron jose adam nathan henry douglas zachary peter kyle ethan walter noah jeremy christian keith roger terry austin sean gerald carl harold dylan arthur lawrence jordan jesse bryan billy bruce gabriel joe logan alan juan albert willie elijah wayne randy vincent mason roy ralph bobby russell bradley philip eugene mary patricia jennifer linda elizabeth barbara susan jessica sarah karen lisa nancy betty sandra margaret ashley kimberly emily donna michelle carol amanda melissa deborah stephanie dorothy rebecca sharon laura cynthia amy kathleen angela shirley brenda emma anna pamela nicole samantha katherine christine helen debra rachel carolyn janet maria catherine heather diane olivia julie joyce victoria ruth virginia lauren kelly christina joan evelyn judith andrea hannah megan cheryl jacqueline martha madison teresa gloria sara janice ann kathryn abigail sophia frances jean alice judy isabella julia grace amber denise danielle marilyn beverly charlotte natalie theresa diana brittany doris kayla alexis lori marie dana alex chris sam jamie taylor morgan casey riley avery drew robin tracy leslie courtney erin meghan kim pat dale lee jay max ben tom tim jim bob bill mike dave steve rick ron don ken greg jeff matt nick josh zach joel luke ian evan owen liam mia ava zoe chloe ella lily leah nora ellie hazel lucy stella ivy clara eva ada rose ruby jade iris faith hope brooke paige claire sofia aria layla penelope nova luna aurora violet savannah audrey bella skylar addison eleanor naomi elena lillian allison gabriella kennedy mackenzie peyton reagan willow camila valentina isla ximena daniela mariana gabriela fernanda alejandra carla carolina catalina cecilia claudia cristina elisa emilia estefania florencia guadalupe ines irene isabel jimena josefina juana julieta karina leticia lorena lucia luisa magdalena marcela margarita marta mercedes micaela milagros monica natalia noelia olga paola paula pilar raquel renata rocio rosa silvia soledad susana tatiana valeria vanessa veronica viviana yolanda alejandro alberto alonso andres angel antonio arturo bruno camilo carlos cesar cristian cristobal damian dario diego eduardo emiliano emilio enrique ernesto esteban fabian federico felipe fernando francisco gerardo gonzalo guillermo gustavo hector hernan hugo ignacio ivan jaime javier jesus joaquin jorge josue julian julio leonardo lorenzo lucas luis manuel marco marcos mario martin mateo matias mauricio maximiliano miguel nicolas octavio oscar pablo pedro rafael ramon raul ricardo roberto rodrigo ruben salvador santiago sebastian sergio tomas valentin vicente victor tarek alessandra ana ariel`.split(
    /\s+/,
  ),
);

/** The given name a value starts with, allowing for "Last, First". */
function firstToken(value: string): string {
  const [a, b] = value.split(",");
  return fold((b ?? a).trim().split(/\s+/)[0] ?? "");
}

const isDataLike = (c: string) => EMAIL_RE.test(c) || URL_RE.test(c) || DOMAIN_RE.test(c) || FIRST_NAMES.has(firstToken(c));

// Header words, accent-free, in the order they are tried. "Company website" is a website, so website goes first.
const HEADER_RULES: [ImportField, RegExp][] = [
  ["email", /\b(e ?mails?|correos?|mail)\b/],
  ["website", /\b(web ?sites?|web|urls?|sites?|domains?|dominio|links?|sitio|homepage|pagina)\b/],
  ["company", /\b(company|compania|empresa|business|organi[sz]ations?|organizacion|account|negocio|firm|brand|marca|employer|property|propiedad|listing|hotel)\b/],
  ["fullName", /\b(full ?name|nombre completo|nombre y apellidos?|contact ?name|nombre del? contacto)\b/],
  ["firstName", /\b(first ?name|first|given ?name|nombres?|primer nombre|fname)\b/],
  ["lastName", /\b(last ?name|last|surname|family ?name|apellidos?|lname)\b/],
  ["title", /\b(job ?title|title|role|position|cargo|puesto|rol|titulo)\b/],
  ["source", /\b(source|fuente|origin|origen|channel|canal|campaign|campana|list|lista)\b/],
  ["notes", /\b(notes?|notas?|comments?|comentarios?|remarks|observaciones)\b/],
  ["fullName", /\b(name|nombre|contact|contacto|person|persona|lead|owner|prospect|client|cliente)\b/],
];

function fromHeader(h: string): ImportField | null {
  const n = fold(h)
    .replace(/[_\-./()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!n) return null;
  for (const [field, re] of HEADER_RULES) if (re.test(n)) return field;
  return null;
}

/** Guesses a column's field from its values alone. */
function fromValues(values: string[]): ImportField {
  const v = values.filter((x) => x !== "").slice(0, 300);
  if (!v.length) return "skip";
  const share = (test: (x: string) => boolean) => v.filter(test).length / v.length;
  if (share((x) => EMAIL_RE.test(x)) >= 0.6) return "email";
  if (share((x) => URL_RE.test(x) || (DOMAIN_RE.test(x) && !x.includes("@"))) >= 0.6) return "website";
  if (share((x) => SOURCE_RE.test(x)) >= 0.5) return "source";
  if (share((x) => TITLE_RE.test(x)) >= 0.5) return "title";
  const nameLike = share((x) => NAME_RE.test(x) || (x.includes(",") && NAME_RE.test(x.replace(",", ""))));
  const knownFirst = share((x) => FIRST_NAMES.has(firstToken(x)));
  const companyMarks = share((x) => COMPANY_RE.test(x));
  const words = v.reduce((a, x) => a + x.split(/\s+/).length, 0) / v.length;
  if (nameLike >= 0.6 && knownFirst >= 0.25 && companyMarks < 0.3) return words < 1.5 ? "firstName" : "fullName";
  if (companyMarks >= 0.2) return "company";
  if (words >= 5) return "notes";
  // proper nouns without a known first name: single words read as names, several words as a company
  if (nameLike >= 0.6) return words < 1.5 ? "firstName" : "company";
  return "skip";
}

function looksLikeHeader(first: string[], rest: string[][]): boolean {
  if (first.some(isDataLike)) return false;
  const hits = first.filter((c) => fromHeader(c) !== null).length;
  return hits >= 2 || (hits >= 1 && rest.some((r) => r.some(isDataLike)));
}

function guessMapping(header: string[] | null, body: string[][]): ImportField[] {
  const columns = header ? header.length : Math.max(0, ...body.map((r) => r.length));
  const raw: ImportField[] = [];
  for (let i = 0; i < columns; i++) {
    let field: ImportField | null = header ? fromHeader(header[i]) : null;
    if (field === null) {
      const guess = fromValues(body.map((r) => r[i] ?? ""));
      // with headers present, only the unmistakable kinds are taken from the values
      field = header ? (guess === "email" || guess === "website" ? guess : "skip") : guess;
    }
    raw.push(field);
  }
  // one column per field: a second name column becomes the last name, anything else repeated is skipped
  const taken = new Set<ImportField>();
  return raw.map((f, i) => {
    if (f === "skip") return f;
    if (f === "firstName" && taken.has("fullName")) f = taken.has("company") ? "skip" : "company";
    if (!taken.has(f)) {
      taken.add(f);
      return f;
    }
    if ((f === "firstName" || f === "fullName") && !taken.has("lastName") && raw[i - 1] === "firstName") {
      taken.add("lastName");
      return "lastName";
    }
    return "skip";
  });
}

/** Reads the header (if any) and guesses what every column is. */
export function detectTable(raw: string[][]): DetectedTable {
  const columns = Math.max(0, ...raw.map((r) => r.length));
  const rows = raw.map((r) => Array.from({ length: columns }, (_, i) => r[i] ?? ""));
  const hasHeader = rows.length > 0 && looksLikeHeader(rows[0], rows.slice(1));
  const header = hasHeader ? rows[0] : null;
  const body = hasHeader ? rows.slice(1) : rows;
  return { header, rows: body, mapping: guessMapping(header, body) };
}

// ---------- tidying the values ----------

/** "Lopez, Maria" and "Maria Lopez" both become first "Maria", last "Lopez". */
export function splitName(full: string): { first: string; last: string | null } {
  const s = full.trim().replace(/\s+/g, " ");
  if (!s) return { first: "", last: null };
  if (s.includes(",")) {
    const [last, first] = s.split(",").map((x) => x.trim());
    return first ? { first, last: last || null } : { first: last, last: null };
  }
  const parts = s.split(" ");
  return { first: parts[0], last: parts.length > 1 ? parts.slice(1).join(" ") : null };
}

/** Capitalizes names typed all in lowercase or uppercase; leaves mixed case alone. */
export function tidyName(name: string): string {
  const s = name.trim().replace(/\s+/g, " ");
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (m) => m.toUpperCase());
}

function tidyWebsite(value: string): string | null {
  const s = value.trim().replace(/\/+$/, "");
  return s && !s.includes("@") ? s : null;
}

/** Turns the raw rows into leads, with the reasons a row would be skipped or deserves a look. */
export function prepareRows(body: string[][], mapping: ImportField[], defaults: ImportDefaults, existingEmails: Set<string>): PreparedRow[] {
  const seen = new Map<string, number>();
  return body.map((cells, index) => {
    const get = (f: ImportField) => {
      const i = mapping.indexOf(f);
      return i >= 0 ? (cells[i] ?? "").trim() : "";
    };
    const issues: string[] = [];
    let first = get("firstName");
    let last: string | null = get("lastName") || null;
    const full = get("fullName");
    if (!first && full) {
      const s = splitName(full);
      first = s.first;
      last = last ?? s.last;
    }
    let email: string | null = get("email").toLowerCase() || null;
    if (!email && EMAIL_RE.test(first)) {
      // an email typed in the name column
      email = first.toLowerCase();
      first = "";
    }
    first = tidyName(first);
    last = last ? tidyName(last) : null;
    if (email && !EMAIL_RE.test(email)) {
      issues.push(`Email "${email}" doesn't look valid, left empty`);
      email = null;
    }
    const company = get("company").replace(/\s+/g, " ");
    let ok = true;
    if (!company) {
      issues.push("No company");
      ok = false;
    }
    if (!first) issues.push('No first name, the emails will open with "Hi there"');
    if (email) {
      if (existingEmails.has(email)) {
        issues.push("Already in your leads");
        ok = false;
      } else if (seen.has(email)) {
        issues.push(`Same email as row ${(seen.get(email) ?? 0) + 1}`);
        ok = false;
      } else if (ok) seen.set(email, index);
    }
    return {
      index,
      ok,
      issues,
      row: {
        firstName: first,
        lastName: last,
        company,
        email,
        website: tidyWebsite(get("website")),
        title: get("title") || null,
        source: get("source") || defaults.source.trim() || null,
        sender: defaults.sender.trim() || "Alex",
        note: get("notes") || null,
      },
    };
  });
}
