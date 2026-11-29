"use client";

import SourceDetails from "./SourceDetails";
import { correctionOptions } from "@/lib/corrections";
import { type Company, type ExtractionFlag, formatLineItem } from "@/lib/api";

type Props = { flags: ExtractionFlag[]; company: Company };

export default function FlagsPanel({ flags, company }: Props) {
  if (flags.length === 0) return null;
  return (
    <section className="rounded-lg border border-amber-200 bg-amber-50 p-4 sm:p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-200">Items to review</h3>
        <span className="text-xs text-amber-700 dark:text-amber-300">
          {flags.length} item{flags.length === 1 ? "" : "s"} — check against the filing
        </span>
      </header>
      <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
        Shared financial records are read-only in this public demo. Saved corrections require authenticated maintainer access.
        Earlier corrections and their source notes remain available for review. A correction does not establish input qualification.
      </p>
      <ul className="mt-4 space-y-3">
        {flags.map((flag) => {
          const options = correctionOptions(company, flag);
          const aggregate = flag.field_path === "balance_sheet";
          const label = aggregate ? "Balance-sheet reconciliation"
            : options[0]?.label ?? flag.field_path.split(".").at(-1)!.replaceAll("_", " ");
          return (
            <li key={flag.field_path} className="rounded-md border border-amber-200/60 bg-white p-4 dark:border-amber-900/40 dark:bg-zinc-900">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{label}</span>
                <span className="text-xs text-amber-800 dark:text-amber-300">{flag.reason}</span>
              </div>
              <p className="mt-2 text-sm tabular-nums text-zinc-900 dark:text-zinc-100">
                {aggregate ? "Current total assets: " : ""}{formatLineItem(flag.current_value, flag.field_path)}
              </p>
              {options.map(({ fieldPath, item, label: sourceLabel }) => (
                <SourceDetails key={fieldPath} item={item} label={sourceLabel} />
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
