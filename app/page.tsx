// app/page.tsx
import { Suspense } from "react";
import connectDB from "../lib/db";
import Expense from "./models/Expense";
import Budget from "./models/Budget";
import { todayInZone } from "../lib/format";
import BudgetHero from "./components/BudgetHero";
import ExpenseForm from "./components/ExpenseForm";
import DateFilter from "./components/DateFilter";
import CategoryBars from "./components/CategoryBars";
import LedgerByDay from "./components/LedgerByDay";
import LedgerPager from "./components/LedgerPager";
import ExportPanel from "./components/ExportPanel";
import { checkRange } from "../lib/validation";

const DAYS_PER_PAGE = 7;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    start?: string | string[];
    end?: string | string[];
    page?: string | string[];
  }>;
}) {
  const resolvedSearchParams = await searchParams;

  const one = (v: string | string[] | undefined) =>
    typeof v === "string" ? v : undefined;
  const rawStart = one(resolvedSearchParams?.start);
  const rawEnd = one(resolvedSearchParams?.end);
  const rawPage = one(resolvedSearchParams?.page);

  const rangeError = checkRange(rawStart, rawEnd);
  const start = rangeError ? undefined : rawStart;
  const end = rangeError ? undefined : rawEnd;

  await connectDB();

  const today = todayInZone();

  const dailyAgg: { _id: string; total: number }[] = await Expense.aggregate([
    {
      $match: {
        date: { $gte: `${today.month}-01`, $lte: `${today.month}-31` },
      },
    },
    { $group: { _id: "$date", total: { $sum: "$amount" } } },
  ]);

  const daily: number[] = Array.from({ length: today.daysInMonth }, () => 0);
  for (const row of dailyAgg) {
    const d = Number(row._id.slice(8, 10));
    if (d >= 1 && d <= today.daysInMonth) daily[d - 1] += row.total;
  }

  let budgetDoc = (await Budget.findOne({
    month: today.month,
  }).lean()) as { month: string; amount: number } | null;
  let carriedFrom: string | null = null;
  if (!budgetDoc) {
    const prev = (await Budget.findOne({ month: { $lt: today.month } })
      .sort({ month: -1 })
      .lean()) as { month: string; amount: number } | null;
    if (prev) {
      budgetDoc = prev;
      carriedFrom = prev.month;
    }
  }

  const query: Record<string, any> = {};
  if (start || end) {
    query.date = {};
    if (start) query.date.$gte = start;
    if (end) query.date.$lte = end;
  }

  // The database does the counting; only the days on the current page are loaded.
  const [dayList, categoryAgg] = await Promise.all([
    Expense.distinct("date", query) as Promise<string[]>,
    Expense.aggregate([
      { $match: query },
      { $group: { _id: "$category", total: { $sum: "$amount" }, n: { $sum: 1 } } },
    ]) as Promise<{ _id: string; total: number; n: number }[]>,
  ]);

  const dayKeys = [...dayList].sort().reverse(); // newest first
  const pageCount = Math.max(1, Math.ceil(dayKeys.length / DAYS_PER_PAGE));
  const requested = /^[1-9]\d{0,5}$/.test(rawPage ?? "") ? Number(rawPage) : 1;
  const page = Math.min(requested, pageCount);
  const pageDays = dayKeys.slice(
    (page - 1) * DAYS_PER_PAGE,
    page * DAYS_PER_PAGE,
  );

  const rawExpenses = pageDays.length
    ? await Expense.find({ $and: [query, { date: { $in: pageDays } }] })
        .sort({ date: -1, _id: -1 })
        .lean()
    : [];

  const pageExpenses = rawExpenses.map((exp: any) => ({
    id: exp._id.toString(),
    date: exp.date as string,
    description: exp.description as string,
    category: exp.category as string,
    amount: exp.amount as number,
  }));

  const expenseCount = categoryAgg.reduce((a, r) => a + r.n, 0);
  const categoryReport = categoryAgg
    .map((r) => ({ category: r._id, total: r.total }))
    .sort((a, b) => b.total - a.total);

  return (
    <main className="min-h-dvh px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-[860px] lg:max-w-[1120px]">
        <BudgetHero
          month={today.month}
          day={today.day}
          daysInMonth={today.daysInMonth}
          daily={daily}
          budget={budgetDoc ? budgetDoc.amount : null}
          carriedFrom={carriedFrom}
        />
        {/* Below 1024px these two sections stack. From 1024px: form on the left, ledger on the right. */}
        <div className="lg:mt-12 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-x-14">
          <section
            aria-labelledby="add-heading"
            className="mt-12 border-t border-rule pt-6 lg:sticky lg:top-8 lg:mt-0 lg:self-start"
          >
            <h2 id="add-heading" className="mb-4 text-xl font-semibold">
              Add expense
            </h2>
            <ExpenseForm />
          </section>

          <section
            aria-labelledby="ledger-heading"
            className="mt-12 border-t border-rule pt-6 lg:mt-0"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="ledger-heading" className="text-xl font-semibold">
                Expenses
                <span
                  className={`ml-3 text-base font-normal text-slate ${expenseCount === 0 ? "lg:hidden" : ""}`}
                >
                  {expenseCount}{" "}
                  {expenseCount === 1 ? "expense" : "expenses"}
                </span>
              </h2>
            </div>

            {/* 1. Date filter: its own row. It reserves a line for its error, so nothing moves. */}
            <div className="mt-5">
              <Suspense fallback={null}>
                <DateFilter />
              </Suspense>
            </div>

            {/* 2. Category summary: a dark panel (drawn by CategoryBars) on large screens. */}
            <div className="mt-8 lg:mt-3">
              <CategoryBars
                rows={categoryReport}
                filtered={Boolean(start || end)}
              />
            </div>

            {/* 3. Expense list: starts after a gap. */}
            <div className="mt-10">
              <h3 className="mb-4 text-base font-semibold">Expenses by day</h3>
              <LedgerByDay
                expenses={pageExpenses}
                filtered={Boolean(start || end)}
                currentYear={today.year}
                todayIso={today.iso}
              />
              {pageDays.length > 0 && (
                <LedgerPager
                  page={page}
                  pageCount={pageCount}
                  firstDate={pageDays[0]}
                  lastDate={pageDays[pageDays.length - 1]}
                  currentYear={today.year}
                  start={start}
                  end={end}
                />
              )}
            </div>
          </section>
        </div>

        {/* Export is a rare action, so it sits quietly at the bottom, at every size. */}
        <ExportPanel />
      </div>
    </main>
  );
}
