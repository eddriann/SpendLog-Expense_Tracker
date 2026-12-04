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

// 16px below 1024px so iOS Safari doesn't zoom on focus; 44px tall touch targets.
const FIELD_BASE =
  "w-full rounded-[4px] border border-field bg-white px-3 py-2 min-h-11 lg:min-h-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const INPUT = `${FIELD_BASE} text-base lg:text-sm`;
const LABEL = "mb-1 block text-sm text-slate";

export default function ExpenseForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<{
    message: string;
    field?: "category" | "date" | "amount" | "description";
  } | null>(null);
  // Every empty or invalid field gets its own message on submit.
  type Field = "amount" | "description" | "category" | "date";
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<Field, string>>
  >({});
  // "Added ₱120.00 to Food & Dining." Cleared after a few seconds.
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const [pending, setPending] = useState(false);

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

  const IDS = {
    amount: "expense-amount",
    description: "expense-description",
    category: "expense-category",
    date: "expense-date",
  } as const;

  function fail(field: keyof typeof IDS, message: string) {
    setError({ message, field });
    document.getElementById(IDS[field])?.focus();
  }

  async function handleAction(formData: FormData) {
    setNotice(null);

    const errs: Partial<Record<Field, string>> = {};

    const amountCheck = parseAmount(String(formData.get("amount") ?? ""));
    if (!amountCheck.ok) errs.amount = amountCheck.error;

    const descError = checkDescription(
      cleanDescription(String(formData.get("description") ?? "")),
    );
    if (descError) errs.description = descError;

    if (!isCategory(String(formData.get("category") ?? ""))) {
      errs.category = "Pick a category from the list.";
    }

    const dateError = checkDate(String(formData.get("date") ?? "").trim());
    if (dateError) errs.date = dateError;

    const firstBad = (
      ["amount", "description", "category", "date"] as Field[]
    ).find((f) => errs[f]);
    if (firstBad || !amountCheck.ok) {
      setFieldErrors(errs);
      setError(null);
      if (firstBad) document.getElementById(IDS[firstBad])?.focus();
      return;
    }
    setFieldErrors({});

    const result = await addExpense(formData);
    if (result.ok) {
      setError(null);
      setFieldErrors({});
      setNotice(
        `Added ${money(amountCheck.value)} to ${String(formData.get("category") ?? "")}.`,
      );
      formRef.current?.reset();
      setDescLength(0);
    } else {
      // Keep what the person typed so they only fix the one field.
      setFieldErrors({});
      setError({ message: result.error, field: result.field });
      if (result.field) document.getElementById(IDS[result.field])?.focus();
    }
  }

  const categoryInvalid = error?.field === "category" || !!fieldErrors.category;
  const dateInvalid = error?.field === "date" || !!fieldErrors.date;
  const amountInvalid = error?.field === "amount" || !!fieldErrors.amount;
  // Too long is flagged as soon as it happens, not only when the form is submitted.
  const overLimit = descLength > MAX_DESCRIPTION;
  const descriptionInvalid =
    error?.field === "description" || !!fieldErrors.description || overLimit;
  const describedBy = (field: string) => `expense-${field}-error`;
  const messageFor = (
    field: "amount" | "description" | "category" | "date",
  ) => {
    if (fieldErrors[field]) return fieldErrors[field]!;
    if (error?.field === field) return error.message;
    if (field === "description" && overLimit) {
      return `The description can't be longer than ${MAX_DESCRIPTION} characters.`;
    }
    return null;
  };
  // The message for a field sits right under that field, at every size.
  const fieldError = (
    field: "amount" | "description" | "category" | "date",
  ) => {
    const message = messageFor(field);
    return message ? (
      <span
        id={`expense-${field}-error`}
        role="alert"
        className="mt-1 block text-sm text-crimson"
      >
        {message}
      </span>
    ) : null;
  };
  const today = todayInZone().iso;
  const MinPlaceholder = "Minimum ₱" + MIN_AMOUNT;
  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[8rem_1fr_11rem_9.5rem_auto] lg:grid-cols-1"
    >
      <p className="col-span-2 text-sm text-slate sm:col-span-5 lg:col-span-1">
        All fields are required.
      </p>

      {/* A problem that belongs to no single field (for example, the save failed). */}
      {error && !error.field && (
        <p
          id="expense-error-top"
          role="alert"
          className="col-span-2 border border-crimson px-3 py-2 text-sm text-crimson sm:col-span-5 lg:col-span-1"
        >
          {error.message}
        </p>
      )}

      <div>
        <label htmlFor="expense-amount" className={LABEL}>
          Amount (₱)
        </label>
        <input
          id="expense-amount"
          type="number"
          name="amount"
          step="0.01"
          min={MIN_AMOUNT}
          max={MAX_AMOUNT}
          inputMode="decimal"
          placeholder={MinPlaceholder}
          required
          aria-invalid={amountInvalid ? true : undefined}
          aria-describedby={
            amountInvalid ? describedBy("amount") : "expense-amount-hint"
          }
          onChange={() => {
            if (amountInvalid) setError(null);
          }}
          className={`${FIELD_BASE} aria-invalid:border-crimson text-lg font-semibold tabular-nums placeholder:text-sm placeholder:font-normal`}
        />
        {fieldError("amount")}
      </div>

      <div className="col-span-2 sm:col-span-1">
        <label htmlFor="expense-description" className={LABEL}>
          Description 
        </label>
        {/* Full width on phones and wrapping at every size; it grows with the text where the browser supports it. */}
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
          className={`${INPUT} aria-invalid:border-crimson block max-h-32 resize-none overflow-y-auto whitespace-pre-wrap [field-sizing:content] lg:h-24`}
        />
        {fieldError("description")}
        {descLength > MAX_DESCRIPTION - 40 && (
          <p
            className={`mt-1 text-right text-sm tabular-nums ${
              descLength > MAX_DESCRIPTION ? "text-crimson" : "text-slate"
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
          className={`${INPUT} aria-invalid:border-crimson`}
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
        {fieldError("category")}
      </div>

      <div>
        <label htmlFor="expense-date" className={LABEL}>
          Date
        </label>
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
          className={`${INPUT} aria-invalid:border-crimson`}
        />
        {fieldError("date")}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="disabled:opacity-60 col-span-2 min-h-11 rounded-[4px] bg-ink px-4 py-2 text-base font-semibold lg:min-h-0 lg:text-sm text-paper hover:bg-ink-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:col-span-1 lg:col-span-1"
      >
        Add expense
      </button>

      {notice && (
        <p
          role="status"
          className="col-span-2 text-sm text-ink sm:col-span-5 lg:col-span-1"
        >
          {notice}
        </p>
      )}
    </form>
  );
}
