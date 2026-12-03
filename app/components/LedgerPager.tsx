import Link from "next/link";
import { shortDate } from "../../lib/format";

type Props = {
  page: number; // 1 = the most recent days
  pageCount: number;
  firstDate: string; // newest day on this page
  lastDate: string; // oldest day on this page
  currentYear: number;
  start?: string; // active date filter, kept in the links
  end?: string;
};

export default function LedgerPager({
  page,
  pageCount,
  firstDate,
  lastDate,
  currentYear,
  start,
  end,
}: Props) {
  if (pageCount <= 1) return null;

  const href = (p: number) => {
    const q = new URLSearchParams();
    if (start) q.set("start", start);
    if (end) q.set("end", end);
    if (p > 1) q.set("page", String(p));
    const qs = q.toString();
    return qs ? `/?${qs}` : "/";
  };

  const BTN =
    "inline-flex min-h-11 min-w-[6rem] items-center justify-center rounded-[4px] border-2 px-4 py-2 text-base font-semibold sm:min-w-[7rem] sm:px-5";
  const LINK = `${BTN} border-ink text-ink hover:bg-ink hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`;
  const OFF = `${BTN} border-rule text-faint`;

  const range =
    firstDate === lastDate
      ? shortDate(firstDate, currentYear)
      : `${shortDate(lastDate, currentYear)} to ${shortDate(firstDate, currentYear)}`;

  return (
    <nav
      aria-label="Expenses pages"
      className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-rule pt-6"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} className={LINK}>
          Newer
        </Link>
      ) : (
        <span aria-disabled="true" className={OFF}>
          Newer
        </span>
      )}

      <p
        className="order-first w-full text-center sm:order-none sm:w-auto"
        aria-live="polite"
      >
        <span className="block text-lg font-bold">
          Page {page} of {pageCount}
        </span>
        <span className="block text-sm text-slate">{range}</span>
      </p>

      {page < pageCount ? (
        <Link href={href(page + 1)} className={LINK}>
          Older
        </Link>
      ) : (
        <span aria-disabled="true" className={OFF}>
          Older
        </span>
      )}
    </nav>
  );
}
