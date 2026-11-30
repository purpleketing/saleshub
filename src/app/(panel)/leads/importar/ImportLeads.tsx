"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  detectTable,
  IMPORT_FIELD_LABEL,
  IMPORT_FIELDS,
  MAX_IMPORT_ROWS,
  parseDelimited,
  prepareRows,
  type DetectedTable,
  type ImportDefaults,
  type ImportField,
} from "@/lib/leads/import";
import { importLeadsAction, type ImportResult } from "../actions";

const input = "rounded-xl border border-purple-t1 bg-paper px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-purple";
const label = "flex flex-col gap-1 text-sm font-medium text-ink";
const primary =
  "rounded-xl bg-purple px-5 py-2.5 font-extrabold text-paper hover:bg-purple-deep disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple";
const quiet = "rounded-xl border border-purple-t1 bg-paper px-5 py-2.5 font-medium text-purple hover:bg-mist";

const PREVIEW_ROWS = 200;

/** Three steps: paste or upload, check the columns and the leads, import. */
export function ImportLeads({ existingEmails }: { existingEmails: string[] }) {
  const [text, setText] = useState("");
  const [table, setTable] = useState<DetectedTable | null>(null);
  const [mapping, setMapping] = useState<ImportField[]>([]);
  const [defaults, setDefaults] = useState<ImportDefaults>({ sender: "Alex", source: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const existing = useMemo(() => new Set(existingEmails), [existingEmails]);

  const load = (rows: string[][]) => {
    if (!rows.length) {
      setError("Nothing to import. Paste a table with at least one row.");
      return;
    }
    const detected = detectTable(rows);
    setTable(detected);
    setMapping(detected.mapping);
    setError(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      if (/\.xls[xm]?$/i.test(file.name)) {
        const { read, utils } = await import("xlsx");
        const workbook = read(await file.arrayBuffer(), { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = utils
          .sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" })
          .map((r) => r.map((c) => String(c ?? "").trim()))
          .filter((r) => r.some((c) => c !== ""));
        load(rows);
      } else {
        load(parseDelimited(await file.text()));
      }
    } catch (e) {
      setError(`Could not read ${file.name}. ${e instanceof Error ? e.message : ""}`.trim());
    }
  };

  const prepared = useMemo(() => (table ? prepareRows(table.rows, mapping, defaults, existing) : []), [table, mapping, defaults, existing]);
  const ready = prepared.filter((p) => p.ok);
  const skipped = prepared.length - ready.length;
  const overLimit = Math.max(0, ready.length - MAX_IMPORT_ROWS);
  const hasSourceColumn = mapping.includes("source");

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await importLeadsAction(ready.slice(0, MAX_IMPORT_ROWS).map((p) => p.row));
      if (r.ok) setResult(r);
      else setError(r.message);
    } catch {
      setError("The import failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setTable(null);
    setMapping([]);
    setText("");
    setResult(null);
    setError(null);
  };

  if (result?.ok) {
    return (
      <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <h2 className="text-xl font-extrabold text-ink">
          {result.created === 1 ? "Created 1 lead." : `Created ${result.created} leads.`}
        </h2>
        <p className="mt-2 text-sm text-ink/70">
          {result.duplicates > 0
            ? `${result.duplicates} ${result.duplicates === 1 ? "was" : "were"} already in your leads and ${result.duplicates === 1 ? "was" : "were"} left out. `
            : ""}
          Each new lead has its three emails ready to copy.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/leads" className={primary}>
            Go to leads
          </Link>
          <button type="button" onClick={reset} className={quiet}>
            Import more
          </button>
        </div>
      </section>
    );
  }

  if (!table) {
    return (
      <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <label className={label}>
          Paste a table
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text/plain");
              if (pasted.trim()) {
                e.preventDefault();
                setText(pasted);
                load(parseDelimited(pasted));
              }
            }}
            placeholder={"Name\tCompany\tEmail\tWebsite\nDana Rivera\tStay Conmigo\tdana@stayconmigo.com\tstayconmigo.com"}
            className={`${input} font-mono text-xs leading-relaxed`}
          />
        </label>
        <p className="mt-2 text-xs text-ink/60">
          Select the cells in Excel or Google Sheets, copy, and paste here. A header row helps but is not needed. Up to {MAX_IMPORT_ROWS} leads
          at a time.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => load(parseDelimited(text))} disabled={!text.trim()} className={primary}>
            Preview
          </button>
          <span className="text-sm text-ink/50">or</span>
          <label className={`${quiet} cursor-pointer`}>
            Upload a CSV or Excel file
            <input type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,.xlsm" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  const columns = mapping.length;
  const samples = (i: number) =>
    table.rows
      .map((r) => r[i])
      .filter((v) => v !== "")
      .slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-xl font-extrabold text-ink">Columns</h2>
          <p className="text-sm text-ink/60">
            {table.rows.length} {table.rows.length === 1 ? "row" : "rows"}, {columns} {columns === 1 ? "column" : "columns"}
            {table.header ? ", header row detected" : ", no header row"}. Change any column that was read wrong.
          </p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {mapping.map((field, i) => (
            <div key={i} className={`rounded-xl border p-3 ${field === "skip" ? "border-purple-t1/60 opacity-70" : "border-purple-t1"}`}>
              <p className="truncate text-xs font-bold uppercase tracking-wider text-ink/50" title={table.header?.[i]}>
                {table.header?.[i] || `Column ${i + 1}`}
              </p>
              <select
                data-column={i}
                value={field}
                onChange={(e) => setMapping(mapping.map((m, j) => (j === i ? (e.target.value as ImportField) : m)))}
                className={`${input} mt-2 w-full font-bold text-purple`}
              >
                {IMPORT_FIELDS.map((f) => (
                  <option key={f} value={f}>
                    {IMPORT_FIELD_LABEL[f]}
                  </option>
                ))}
              </select>
              <ul className="mt-2 flex flex-col gap-0.5 text-xs text-ink/70">
                {samples(i).map((v, j) => (
                  <li key={j} className="truncate" title={v}>
                    {v}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-paper p-6 ring-1 ring-purple-t1 md:p-8">
        <h2 className="text-xl font-extrabold text-ink">For every lead</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className={label}>
            Emails signed by
            <input value={defaults.sender} maxLength={60} onChange={(e) => setDefaults({ ...defaults, sender: e.target.value })} className={input} />
          </label>
          <label className={label}>
            Source
            <input
              value={defaults.source}
              maxLength={80}
              onChange={(e) => setDefaults({ ...defaults, source: e.target.value })}
              placeholder={hasSourceColumn ? "Only for rows without one" : "LinkedIn, referral, event"}
              className={input}
            />
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl bg-paper ring-1 ring-purple-t1">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-6 pt-6">
          <h2 className="text-xl font-extrabold text-ink">Leads</h2>
          <p className="text-sm text-ink/60">
            {ready.length} ready{skipped > 0 ? `, ${skipped} skipped` : ""}
            {prepared.length > PREVIEW_ROWS ? `, showing the first ${PREVIEW_ROWS}` : ""}.
          </p>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-mist text-xs uppercase tracking-wider text-ink/60">
              <tr>
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Company</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Note</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-t1/60">
              {prepared.slice(0, PREVIEW_ROWS).map((p) => (
                <tr key={p.index} className={p.ok ? "" : "opacity-60"}>
                  <td className="px-4 py-2 text-ink/50">{p.index + 1}</td>
                  <td className="px-4 py-2 font-bold text-ink">
                    {`${p.row.firstName} ${p.row.lastName ?? ""}`.trim() || <span className="font-normal text-ink/40">No name</span>}
                  </td>
                  <td className="px-4 py-2 text-ink">{p.row.company || <span className="text-ink/40">Missing</span>}</td>
                  <td className="px-4 py-2 text-ink/80">{p.row.email ?? ""}</td>
                  <td className="px-4 py-2 text-ink/80">{p.row.website ?? ""}</td>
                  <td className="px-4 py-2 text-ink/80">{p.row.title ?? ""}</td>
                  <td className="px-4 py-2 text-ink/80">{p.row.source ?? ""}</td>
                  <td className="max-w-56 truncate px-4 py-2 text-ink/80" title={p.row.note ?? ""}>
                    {p.row.note ?? ""}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {p.ok ? (
                      p.issues.length ? (
                        <span className="font-medium text-amber-700">{p.issues.join(". ")}</span>
                      ) : (
                        <span className="font-bold text-emerald-700">Ready</span>
                      )
                    ) : (
                      <span className="font-medium text-red-700">{p.issues.join(". ")}. Skipped</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3 px-6 py-6">
          <button type="button" onClick={submit} disabled={busy || ready.length === 0} className={primary}>
            {busy ? "Importing..." : ready.length === 1 ? "Import 1 lead" : `Import ${Math.min(ready.length, MAX_IMPORT_ROWS)} leads`}
          </button>
          <button type="button" onClick={reset} disabled={busy} className={quiet}>
            Start over
          </button>
          {overLimit > 0 ? <p className="text-sm text-amber-700">Only the first {MAX_IMPORT_ROWS} go in this time; import the rest after.</p> : null}
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
