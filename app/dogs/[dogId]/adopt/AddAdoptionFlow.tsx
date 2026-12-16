"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { validateAdoptionDate } from "@/app/api/adoptions/helpers";

export type DogPreview = {
  dog_id: number;
  name: string;
  breeds: string | null;
  surrender_date: string;
  surrendered_by_partner_rescue: boolean;
  latest_expense_date: string;
  total_expenses: number;
  adoption_fee: number;
  is_fee_waived: boolean;
  charged_fee: number;
  display_fee: string;
  is_adopted?: boolean;
  is_adoptable?: boolean;
};

type AdopterSummary = {
  last_name: string;
  first_name: string;
  street_address: string;
  city: string;
  state: string;
  zip_code: string;
  phone: string;
  email: string;
  family_size: number;
};

type SelectedApplication = AdopterSummary & {
  application_date: string;
  approval_date: string;
};

type Step = "search" | "details" | "confirm" | "success";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatAddress(adopter: AdopterSummary) {
  return `${adopter.street_address}, ${adopter.city}, ${adopter.state} ${adopter.zip_code}`;
}

export default function AddAdoptionFlow({
  initialDog,
}: {
  initialDog: DogPreview;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("search");
  const [dog, setDog] = useState<DogPreview>(initialDog);

  const [lastNameQuery, setLastNameQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [adopters, setAdopters] = useState<AdopterSummary[]>([]);

  const [selectingEmail, setSelectingEmail] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<SelectedApplication | null>(
    null
  );

  const [adoptionDate, setAdoptionDate] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [unrecordable, setUnrecordable] = useState(false);
  const [recordedDisplayFee, setRecordedDisplayFee] = useState<string | null>(
    null
  );
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = lastNameQuery.trim();
    if (!trimmed) {
      setSearchError("Please enter a last name to search.");
      setHasSearched(false);
      setAdopters([]);
      return;
    }

    setSearching(true);
    setSearchError(null);
    setHasSearched(false);

    try {
      const response = await fetch(
        `/api/adoptions?lastName=${encodeURIComponent(trimmed)}`
      );
      const data = await response.json();

      if (!response.ok) {
        setSearchError(data.error ?? "Failed to search approved applicants.");
        setAdopters([]);
        return;
      }

      setAdopters(Array.isArray(data.adopters) ? data.adopters : []);
      setHasSearched(true);
    } catch {
      setSearchError("Unable to reach server. Please try again.");
      setAdopters([]);
    } finally {
      setSearching(false);
    }
  }

  async function handleSelectAdopter(adopter: AdopterSummary) {
    setSelectingEmail(adopter.email);
    setSearchError(null);
    setDateError(null);
    setSubmitError(null);
    setUnrecordable(false);

    try {
      const response = await fetch(
        `/api/adoptions?dogId=${encodeURIComponent(String(dog.dog_id))}&email=${encodeURIComponent(adopter.email)}`
      );
      const data = await response.json();

      if (!response.ok) {
        setSearchError(
          data.error ?? "Could not load the selected applicant's details."
        );
        return;
      }

      if (data.dog) {
        setDog(data.dog);
        if (data.dog.is_adoptable === false) {
          setSearchError("This adoption can no longer be recorded.");
          return;
        }
      }
      setSelectedApp(data.application);
      setStep("details");
    } catch {
      setSearchError("Unable to load application details. Please try again.");
    } finally {
      setSelectingEmail(null);
    }
  }

  function handleContinueToConfirm(event: FormEvent) {
    event.preventDefault();
    if (!selectedApp) {
      return;
    }

    const check = validateAdoptionDate({
      adoptionDate,
      surrenderDate: dog.surrender_date,
      approvalDate: selectedApp.approval_date,
      latestExpenseDate: dog.latest_expense_date,
    });

    if (!check.ok) {
      setDateError(check.error ?? "Invalid adoption date.");
      return;
    }

    setDateError(null);
    setSubmitError(null);
    setStep("confirm");
  }

  async function handleSubmitAdoption() {
    if (!selectedApp) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/adoptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dogId: dog.dog_id,
          email: selectedApp.email,
          applicationDate: selectedApp.application_date,
          adoptionDate: adoptionDate.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMsg = data.error ?? "Could not record the adoption.";
        setSubmitError(errorMsg);
        if (response.status === 409) {
          setUnrecordable(true);
        }
        return;
      }

      setRecordedDisplayFee(data.adoption?.displayFee ?? dog.display_fee);
      setStep("success");
      redirectTimer.current = setTimeout(() => {
        router.push("/dogs");
        router.refresh();
      }, 1500);
    } catch {
      setSubmitError("Unable to submit adoption. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const minAllowedDate = selectedApp
    ? [
        dog.surrender_date,
        selectedApp.approval_date,
        dog.latest_expense_date,
      ]
        .filter(Boolean)
        .sort()
        .at(-1)
    : dog.surrender_date;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Dog #{dog.dog_id}
            </p>
            <h2 className="mt-0.5 text-xl font-bold">{dog.name}</h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {dog.breeds ?? "Unknown breed"} · Surrendered {dog.surrender_date}{" "}
              ·{" "}
              {dog.surrendered_by_partner_rescue
                ? "Partner Rescue (10% fee)"
                : "Direct Surrender (125% fee)"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Adoption Fee
            </p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums">
              {dog.display_fee}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Total expenses: {currencyFormatter.format(dog.total_expenses)}
            </p>
          </div>
        </div>
      </section>

      <ol className="flex flex-wrap items-center gap-2 text-xs font-medium">
        {[
          { id: "search", label: "1. Search Adopter" },
          { id: "details", label: "2. Fee & Adoption Date" },
          { id: "confirm", label: "3. Confirmation" },
        ].map((item) => {
          const active = step === item.id;
          const completed =
            (item.id === "search" &&
              (step === "details" || step === "confirm" || step === "success")) ||
            (item.id === "details" &&
              (step === "confirm" || step === "success")) ||
            (item.id === "confirm" && step === "success");

          return (
            <li
              key={item.id}
              className={`rounded-full px-3 py-1 ${
                active
                  ? "bg-blue-600 text-white"
                  : completed
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30"
                    : "bg-gray-100 text-gray-600 dark:bg-neutral-800 dark:text-gray-400"
              }`}
            >
              {item.label}
            </li>
          );
        })}
      </ol>

      {step === "search" && (
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <h3 className="text-lg font-semibold">
            Search Approved Adoption Applicants
          </h3>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Enter part of the applicant&apos;s last name (case-insensitive) to
            find adopters with an approved, unused adoption application.
          </p>

          <form
            onSubmit={handleSearch}
            className="mt-4 flex flex-wrap items-center gap-3"
          >
            <label htmlFor="lastNameSearch" className="sr-only">
              Applicant last name
            </label>
            <input
              id="lastNameSearch"
              name="lastName"
              type="text"
              value={lastNameQuery}
              onChange={(e) => setLastNameQuery(e.target.value)}
              placeholder="Enter part of last name (e.g. Foster)"
              className="w-full max-w-sm rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-100"
            />
            <button
              type="submit"
              disabled={searching}
              className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {searching ? "Searching..." : "Search"}
            </button>
            <Link
              href={`/dogs/${dog.dog_id}`}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
            >
              Cancel
            </Link>
          </form>

          {searchError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {searchError}
            </div>
          )}

          {hasSearched && adopters.length === 0 && !searchError && (
            <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
              No approved applicants match that name.
            </div>
          )}

          {adopters.length > 0 && (
            <div className="mt-5 overflow-x-auto rounded-lg border border-gray-200 dark:border-neutral-800">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Address</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3 text-right">Family Size</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-neutral-800">
                  {adopters.map((adopter) => (
                    <tr
                      key={adopter.email}
                      className="hover:bg-gray-50/80 dark:hover:bg-neutral-900/60"
                    >
                      <td className="px-4 py-3 font-medium">
                        {adopter.last_name}, {adopter.first_name}
                      </td>
                      <td className="px-4 py-3">{formatAddress(adopter)}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {adopter.phone}
                      </td>
                      <td className="px-4 py-3">{adopter.email}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {adopter.family_size}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={selectingEmail === adopter.email}
                          onClick={() => handleSelectAdopter(adopter)}
                          className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                          {selectingEmail === adopter.email
                            ? "Loading..."
                            : "Select"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {step === "details" && selectedApp && (
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold">
                Selected Application &amp; Adoption Date
              </h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                Most recently approved, unused application for this adopter.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep("search");
                setDateError(null);
              }}
              className="cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
            >
              Change Adopter
            </button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-neutral-800 dark:bg-neutral-900/70">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Adopter &amp; Application Details
              </h4>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">Name</dt>
                  <dd className="font-medium">
                    {selectedApp.first_name} {selectedApp.last_name}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">Email</dt>
                  <dd>{selectedApp.email}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">Phone</dt>
                  <dd className="font-mono text-xs">{selectedApp.phone}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">Address</dt>
                  <dd className="text-right">{formatAddress(selectedApp)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">
                    Family Size
                  </dt>
                  <dd>{selectedApp.family_size}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">
                    Application Date
                  </dt>
                  <dd className="font-mono text-xs">
                    {selectedApp.application_date}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">
                    Approval Date
                  </dt>
                  <dd className="font-mono text-xs">
                    {selectedApp.approval_date}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 dark:border-neutral-800 dark:bg-neutral-900/70">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Calculated Adoption Fee
              </h4>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">
                    Total Dog Expenses
                  </dt>
                  <dd className="tabular-nums">
                    {currencyFormatter.format(dog.total_expenses)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">Fee Rate</dt>
                  <dd>
                    {dog.surrendered_by_partner_rescue
                      ? "10% (Partner Rescue)"
                      : "125% (Direct Surrender)"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-t border-gray-200 pt-2 text-base font-semibold dark:border-neutral-700">
                  <dt>Adoption Fee</dt>
                  <dd className="tabular-nums">{dog.display_fee}</dd>
                </div>
              </dl>
              {dog.is_fee_waived && (
                <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                  Special Beagle waiver applies: adopter pays $0.00; the full
                  fee ({currencyFormatter.format(dog.adoption_fee)}) is recorded
                  on the adoption record.
                </p>
              )}
              <div className="mt-3 border-t border-gray-200 pt-2 text-xs text-gray-500 dark:border-neutral-700 dark:text-gray-400">
                <p>Surrender date: {dog.surrender_date}</p>
                {dog.total_expenses > 0 && (
                  <p>Latest expense date: {dog.latest_expense_date}</p>
                )}
                <p>Approval date: {selectedApp.approval_date}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleContinueToConfirm} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="adoptionDate"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Adoption Date
              </label>
              <input
                id="adoptionDate"
                name="adoptionDate"
                type="date"
                value={adoptionDate}
                onChange={(e) => setAdoptionDate(e.target.value)}
                className="mt-1.5 block w-full max-w-xs rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-100"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Must be on or after {minAllowedDate} and not in the future.
              </p>
            </div>

            {dateError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                {dateError}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Continue
              </button>
              <Link
                href={`/dogs/${dog.dog_id}`}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
              >
                Cancel
              </Link>
            </div>
          </form>
        </section>
      )}

      {step === "confirm" && selectedApp && (
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <h3 className="text-lg font-semibold">Adoption Confirmation</h3>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Review the details below before recording this adoption.
          </p>

          <dl className="mt-5 divide-y divide-gray-200 rounded-lg border border-gray-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-gray-500 dark:text-gray-400">
                Dog
              </dt>
              <dd className="font-semibold sm:col-span-2">
                {dog.name} (ID #{dog.dog_id}
                {dog.breeds ? ` · ${dog.breeds}` : ""})
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-gray-500 dark:text-gray-400">
                Adopter Name
              </dt>
              <dd className="sm:col-span-2">
                {selectedApp.first_name} {selectedApp.last_name}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-gray-500 dark:text-gray-400">
                Adopter Contact
              </dt>
              <dd className="space-y-0.5 sm:col-span-2">
                <div>{formatAddress(selectedApp)}</div>
                <div>
                  {selectedApp.phone} · {selectedApp.email}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  Family size: {selectedApp.family_size} · Application:{" "}
                  {selectedApp.application_date} (Approved:{" "}
                  {selectedApp.approval_date})
                </div>
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-gray-500 dark:text-gray-400">
                Adoption Fee
              </dt>
              <dd className="font-semibold tabular-nums sm:col-span-2">
                {dog.display_fee}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-gray-500 dark:text-gray-400">
                Adoption Date
              </dt>
              <dd className="font-mono sm:col-span-2">{adoptionDate}</dd>
            </div>
          </dl>

          {submitError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <p>{submitError}</p>
              {unrecordable && (
                <div className="mt-2">
                  <Link
                    href={`/dogs/${dog.dog_id}`}
                    className="font-medium underline"
                  >
                    Return to Dog Detail Screen
                  </Link>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitting || unrecordable}
              onClick={handleSubmitAdoption}
              className="cursor-pointer rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit"}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setStep("details");
                setSubmitError(null);
                setUnrecordable(false);
              }}
              className="cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
            >
              Back
            </button>
            <Link
              href={`/dogs/${dog.dog_id}`}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
            >
              Cancel
            </Link>
          </div>
        </section>
      )}

      {step === "success" && selectedApp && (
        <section
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <h3 className="text-lg font-semibold">
            Adoption recorded successfully!
          </h3>
          <p className="mt-1 text-sm">
            {dog.name} has been adopted by {selectedApp.first_name}{" "}
            {selectedApp.last_name} on {adoptionDate} (
            {recordedDisplayFee ?? dog.display_fee}). Redirecting to the Dog
            Dashboard...
          </p>
          <div className="mt-4">
            <Link
              href="/dogs"
              className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Return to Dashboard
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
