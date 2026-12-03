// app/components/DateFilter.tsx
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { checkRange } from "../../lib/validation";

const INPUT =
  "rounded-[4px] border border-field bg-white px-3 py-1.5 min-h-11 text-base lg:min-h-0 lg:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const LABEL = "mb-1 block text-sm text-slate";

export default function DateFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [start, setStart] = useState(searchParams.get("start") || "");
  const [end, setEnd] = useState(searchParams.get("end") || "");

  // Also shown when someone opens a link with a bad range, e.g. /?start=2026-11-28&end=2026-10-30
  const [error, setError] = useState<string | null>(
    checkRange(searchParams.get("start") || "", searchParams.get("end") || ""),
  );

  const handleFilter = (e: React.FormEvent) => {
    e.preventDefault();
    const rangeError = checkRange(start, end);
    if (rangeError) {
      setError(rangeError);
      return;
    }
    setError(null);
    const params = new URLSearchParams();
    if (start) params.set("start", start);
    if (end) params.set("end", end);

    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  const handleReset = () => {
    setStart("");
    setEnd("");
    setError(null);
    router.push("/");
  };

  return (
    <div>
      <form onSubmit={handleFilter} className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="filter-from" className={LABEL}>
            From
          </label>
          <input
            id="filter-from"
            type="date"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "filter-error" : undefined}
            className={`${INPUT} aria-invalid:border-crimson`}
          />
        </div>

        <div>
          <label htmlFor="filter-to" className={LABEL}>
            To
          </label>
          <input
            id="filter-to"
            type="date"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "filter-error" : undefined}
            className={`${INPUT} aria-invalid:border-crimson`}
          />
        </div>

        <button
          type="submit"
          className="rounded-[4px] min-h-11 bg-ink px-4 py-1.5 text-base font-semibold lg:min-h-0 lg:text-sm text-paper hover:bg-ink-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="min-h-11 px-2 py-1.5 text-base font-semibold text-ink underline lg:min-h-0 lg:text-sm underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Clear
        </button>
      </form>

      <p
        id="filter-error"
        role={error ? "alert" : undefined}
        className="mt-2 min-h-5 text-sm text-crimson"
      >
        {error}
      </p>
    </div>
  );
}
