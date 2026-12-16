"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Props = {
  dogId: number;
  dogName: string;
  breeds: string | null;
  surrenderDate: string;
  categories: string[];
};

export default function AddExpenseForm({
  dogId,
  dogName,
  breeds,
  surrenderDate,
  categories,
}: Props) {
  const router = useRouter();
  const [expenseDate, setExpenseDate] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryName, setCategoryName] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedDate = expenseDate.trim();
    const trimmedVendor = vendorName.trim();
    const trimmedAmount = amount.trim();
    const trimmedCategory = categoryName.trim();

    if (!trimmedDate || !trimmedVendor || !trimmedAmount || !trimmedCategory) {
      setError("Please fill in all required fields.");
      return;
    }

    const numericAmount = Number(trimmedAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }

    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(trimmedAmount)) {
      setError(
        "Amount must be greater than 0 and have at most two decimal places."
      );
      return;
    }

    if (trimmedDate < surrenderDate) {
      setError("Expense date can't be before the surrender date.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`/api/dogs/${dogId}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expenseDate: trimmedDate,
          vendorName: trimmedVendor,
          amount: trimmedAmount,
          categoryName: trimmedCategory,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Could not save the expense.");
        return;
      }

      setSaved(true);
      setTimeout(() => {
        router.push(`/dogs/${dogId}`);
        router.refresh();
      }, 1200);
    } catch {
      setError("Unable to reach server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (saved) {
    return (
      <section
        role="status"
        className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
      >
        <h2 className="text-lg font-semibold">Expense saved successfully!</h2>
        <p className="mt-1 text-sm">
          Recorded ${Number(amount).toFixed(2)} ({categoryName}) at{" "}
          {vendorName.trim()} on {expenseDate} for {dogName}. Returning to Dog
          Details...
        </p>
        <div className="mt-4">
          <Link
            href={`/dogs/${dogId}`}
            className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Return to Dog Details
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          Dog #{dogId}
        </p>
        <h2 className="mt-0.5 text-xl font-bold">{dogName}</h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          {breeds ?? "Unknown breed"} · Surrendered {surrenderDate}
        </p>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="expenseDate"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Expense Date <span className="text-red-500">*</span>
              </label>
              <input
                id="expenseDate"
                name="expenseDate"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-100"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                On or after {surrenderDate} and not in the future.
              </p>
            </div>

            <div>
              <label
                htmlFor="categoryName"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Expense Category <span className="text-red-500">*</span>
              </label>
              <select
                id="categoryName"
                name="categoryName"
                required
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-100"
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="vendorName"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Vendor Name <span className="text-red-500">*</span>
              </label>
              <input
                id="vendorName"
                name="vendorName"
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g. Dr. Woof Animal Hospital"
                className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-100"
              />
            </div>

            <div>
              <label
                htmlFor="amount"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Amount (USD) <span className="text-red-500">*</span>
              </label>
              <input
                id="amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-100"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? "Saving..." : "Save"}
            </button>
            <Link
              href={`/dogs/${dogId}`}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
            >
              Cancel
            </Link>
          </div>
        </form>
      </section>
    </div>
  );
}
