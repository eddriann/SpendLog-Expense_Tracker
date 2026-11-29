// app/components/ExpenseForm.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { addExpense } from "../actions";
import { CATEGORIES, isCategory } from "../../lib/categories";
import { money, moneyWhole, todayInZone } from "../../lib/format";
import {
  MAX_AMOUNT,
  MIN_AMOUNT,
  MAX_DESCRIPTION,
  checkDate,
  checkDescription,
  cleanDescription,
  parseAmount,
} from "../../lib/validation";

const INPUT =
  "w-full rounded-[4px] border border-[#D5DDD7] bg-white px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2A43]";
const LABEL = "mb-1 block text-sm text-[#5E6D84]";

export default function ExpenseForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<{
    message: string;
    field?: "category" | "date" | "amount" | "description";
  } | null>(null);
  // "Added ₱120.00 to Food & Dining." Shown from 1024px up only, and cleared after a few seconds.
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // Submitted by hand instead of with <form action>: React 19 clears an action form after the
  // action finishes, even when the action found an error. That wiped everything the person typed.
  const [pending, setPending] = useState(false);
  // Length of the description as the server counts it, for the counter on large screens.
  const [descLength, setDescLength] = useState(0);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      await handleAction(new FormData(e.currentTarget));
    } finally {
      setPending(false);
    }
  }

  // From 1024px the browser's built-in pop-up messages are switched off (noValidate below)
  // so the message above the fields is the only one. Below that, nothing changes.
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const IDS = {
    amount: "expense-amount",
    description: "expense-description",
    category: "expense-category",
    date: "expense-date",
  } as const;

  function fail(field: keyof typeof IDS, message: string) {
    setError({ message, field });
    if (desktop) document.getElementById(IDS[field])?.focus();
  }

  async function handleAction(formData: FormData) {
    setNotice(null);
    // Same rules as the server, run first, top to bottom. Some phone browsers ignore `max` on
    // date and number inputs, and from 1024px the browser's own pop-ups are turned off,
    // so these checks are what show the message.
    const amountCheck = parseAmount(String(formData.get("amount") ?? ""));
    if (!amountCheck.ok) return fail("amount", amountCheck.error);

    const descError = checkDescription(
      cleanDescription(String(formData.get("description") ?? "")),
    );
    if (descError) return fail("description", descError);

    if (!isCategory(String(formData.get("category") ?? ""))) {
      return fail("category", "Pick a category from the list.");
    }

    const dateError = checkDate(String(formData.get("date") ?? "").trim());
    if (dateError) return fail("date", dateError);

    const result = await addExpense(formData);
    if (result.ok) {
      setError(null);
      setNotice(
        `Added ${money(amountCheck.value)} to ${String(formData.get("category") ?? "")}.`,
      );
      formRef.current?.reset();
      setDescLength(0);
    } else {
      // Keep what the person typed so they only fix the one field.
      setError({ message: result.error, field: result.field });
      if (desktop && result.field)
        document.getElementById(IDS[result.field])?.focus();
    }
  }

  const categoryInvalid = error?.field === "category";
  const dateInvalid = error?.field === "date";
  const amountInvalid = error?.field === "amount";
  const descriptionInvalid = error?.field === "description";
  const describedBy = (field: string) =>
    error
      ? `expense-${field}-error expense-error expense-error-top`
      : undefined;
  // From 1024px: the message for one field sits right above that field, under its label.
  const fieldError = (field: "amount" | "description" | "category" | "date") =>
    error?.field === field ? (
      <span
        id={`expense-${field}-error`}
        role="alert"
        className="mb-1 hidden text-sm text-[#B3261E] lg:block"
      >
        {error.message}
      </span>
    ) : null;
  const today = todayInZone().iso;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate={desktop}
      className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[8rem_1fr_11rem_9.5rem_auto] lg:grid-cols-1"
    >
      {/* From 1024px the error sits above all the fields. Below that it stays under the button. */}
      {error && !error.field && (
        <p
          id="expense-error-top"
          role="alert"
          className="hidden border-l-2 border-[#B3261E] pl-3 text-sm text-[#B3261E] lg:col-span-1 lg:block"
        >
          {error.message}
        </p>
      )}

      <div>
        <label htmlFor="expense-amount" className={LABEL}>
          Amount (₱)
        </label>
        {fieldError("amount")}
        <input
          id="expense-amount"
          type="number"
          name="amount"
          step="0.01"
          min={MIN_AMOUNT}
          max={MAX_AMOUNT}
          inputMode="decimal"
          placeholder={MIN_AMOUNT.toFixed(2)}
          required
          aria-invalid={amountInvalid ? true : undefined}
          aria-describedby={
            amountInvalid ? describedBy("amount") : "expense-amount-hint"
          }
          onChange={() => {
            if (amountInvalid) setError(null);
          }}
          className={`${INPUT} aria-invalid:border-[#B3261E] text-lg font-semibold tabular-nums`}
        />
        <p
          id="expense-amount-hint"
          className="mt-1 hidden text-sm text-[#5E6D84] lg:block"
        >
          Minimum {moneyWhole(MIN_AMOUNT)}
        </p>
      </div>

      <div>
        <label htmlFor="expense-description" className={LABEL}>
          Description
        </label>
        {fieldError("description")}
        {/* Below 1024px it behaves like the old one-line input; from 1024px it is a roomier box that wraps. */}
        <textarea
          id="expense-description"
          name="description"
          rows={1}
          placeholder="Lunch, groceries"
          required
          aria-invalid={descriptionInvalid ? true : undefined}
          aria-describedby={
            descriptionInvalid ? describedBy("description") : undefined
          }
          onChange={(e) => {
            setDescLength(cleanDescription(e.target.value).length);
            if (descriptionInvalid) setError(null);
          }}
          onKeyDown={(e) => {
            // Below 1024px Enter still submits, as it did with a one-line input.
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !window.matchMedia("(min-width: 1024px)").matches
            ) {
              e.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
          className={`${INPUT} aria-invalid:border-[#B3261E] block resize-none overflow-hidden whitespace-pre lg:h-24 lg:overflow-auto lg:whitespace-pre-wrap`}
        />
        {descLength > MAX_DESCRIPTION - 40 && (
          <p
            className={`mt-1 hidden text-right text-sm tabular-nums lg:block ${
              descLength > MAX_DESCRIPTION ? "text-[#B3261E]" : "text-[#5E6D84]"
            }`}
          >
            {descLength} / {MAX_DESCRIPTION}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="expense-category" className={LABEL}>
          Category
        </label>
        {fieldError("category")}
        <select
          id="expense-category"
          name="category"
          required
          defaultValue=""
          aria-invalid={categoryInvalid ? true : undefined}
          aria-describedby={
            categoryInvalid ? describedBy("category") : undefined
          }
          onChange={() => {
            if (categoryInvalid) setError(null);
          }}
          className={`${INPUT} aria-invalid:border-[#B3261E]`}
        >
          <option value="" disabled>
            Choose one
          </option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="expense-date" className={LABEL}>
          Date
        </label>
        {fieldError("date")}
        <input
          id="expense-date"
          type="date"
          name="date"
          required
          max={today}
          defaultValue={today}
          aria-invalid={dateInvalid ? true : undefined}
          aria-describedby={dateInvalid ? describedBy("date") : undefined}
          onChange={() => {
            if (dateInvalid) setError(null);
          }}
          className={`${INPUT} aria-invalid:border-[#B3261E]`}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="disabled:opacity-60 col-span-2 rounded-[4px] bg-[#1C2A43] px-4 py-2 text-sm font-semibold text-[#F5F7F3] hover:bg-[#2B3B5C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2A43] sm:col-span-1 lg:col-span-1"
      >
        Add expense
      </button>

      {error && (
        <p
          id="expense-error"
          role="alert"
          className="col-span-2 text-sm text-[#B3261E] sm:col-span-5 lg:hidden"
        >
          {error.message}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="hidden text-sm text-[#1C2A43] lg:col-span-1 lg:block"
        >
          {notice}
        </p>
      )}
    </form>
  );
}
