// Column detection check for the leads import, no browser needed:
//   npx tsx qa/import-detect.ts
import { detectTable, parseDelimited, prepareRows, splitName, tidyName } from "../src/lib/leads/import";

const cases: [string, string, string[]][] = [
  [
    "spanish headers tsv",
    "Nombre\tApellido\tEmpresa\tCorreo\tSitio web\tCargo\tFuente\tNotas\ndana\trivera\tQA Stays\tdana@qastays.test\tqastays.test\tOwner\tLinkedIn\tMet at the expo",
    ["firstName", "lastName", "company", "email", "website", "title", "source", "notes"],
  ],
  [
    "headerless csv shuffled",
    '"Lopez, Maria Fernanda",maria@qavillas.test,www.qavillas.test,QA Villas\nJohn Smith,john@qahomes.test,qahomes.test,"QA Homes, LLC"\nDana Rivera,dana@qastays.test,qastays.test,QA Stays',
    ["fullName", "email", "website", "company"],
  ],
  [
    "english headers with extras",
    "First name,Last name,Company,Email address,Phone,City,Job title\nSofia,Marin,QA Retreats,sofia@qaretreats.test,+1 305 555 0100,Miami,Co-founder",
    ["firstName", "lastName", "company", "email", "skip", "skip", "title"],
  ],
  [
    "semicolon csv, generic headers",
    "Name;Business;Mail;Web\nAna Torres;Casa Azul;ana@casaazul.com;https://casaazul.com",
    ["fullName", "company", "email", "website"],
  ],
  [
    "headerless, first and last in two columns",
    "Dana\tRivera\tStay Conmigo\tdana@stayconmigo.com\nLuis\tPerez\tCoastal Cleaning Co\tluis@coastal.com\nAna\tGomez\tCasa Azul\tana@casaazul.com",
    ["firstName", "lastName", "company", "email"],
  ],
  ["only emails", "info@a.com\ninfo@b.com", ["email"]],
];

let failed = 0;
for (const [name, text, expected] of cases) {
  const t = detectTable(parseDelimited(text));
  const ok = JSON.stringify(t.mapping) === JSON.stringify(expected);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  header=${t.header ? "yes" : "no"}  got=${t.mapping.join(",")}${ok ? "" : `  expected=${expected.join(",")}`}`);
}

const t = detectTable(parseDelimited(cases[1][1]));
const rows = prepareRows(t.rows, t.mapping, { sender: "Alex", source: "" }, new Set(["dana@qastays.test"]));
console.log(rows.map((r) => `${r.ok ? "ok  " : "skip"} ${r.row.firstName}|${r.row.lastName}|${r.row.company}|${r.row.email}|${r.row.website} ${r.issues.join("; ")}`).join("\n"));
console.log(splitName("Lopez, Maria Fernanda"), splitName("John Smith"), splitName("Cher"), tidyName("mary-ann o'brien"), tidyName("DANA"), tidyName("McDonald"));
process.exit(failed ? 1 : 0);
