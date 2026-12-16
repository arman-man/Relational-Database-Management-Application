import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import {
  getDogRescueDrillDownDirectSurrender,
  getDogRescueDrillDown60Days,
  getDogRescueDrillDownAdoptionExpenses,
} from "@/lib/repositories/reports";
import {
  DRILL_DOWN_CONFIG,
  formatCurrency,
  formatIsoCompliant,
  formatYesNo,
  parseDrillDownParams,
} from "./helpers";

type DrillDownType = keyof typeof DRILL_DOWN_CONFIG;

type DrillDownSearchParams = {
  monthStart?: string | string[];
  nextMonthStart?: string | string[];
  month?: string | string[];
  nextMonth?: string | string[];
  type?: string | string[];
};

type DirectSurrenderRow = {
  dog_id: number;
  breed: string;
  sex: string;
  alteration_status: boolean;
  microchip_number: string | null;
  iso_compliant: boolean | null;
  surrender_date: string;
};

type Adopted60PlusRow = {
  dog_id: number;
  breed: string;
  sex: string;
  microchip_number: string | null;
  iso_compliant: boolean | null;
  surrender_date: string;
  surrendered_by_partner_rescue: boolean;
  days_in_tnl: number;
};

type AdoptionExpensesRow = {
  dog_id: number;
  breed: string;
  sex: string;
  microchip_number: string | null;
  iso_compliant: boolean | null;
  surrender_date: string;
  surrendered_by_partner_rescue: boolean;
  total_expenses: string | number;
};

function StatusBadge({ value }: { value: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        value
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30"
          : "bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-500/20 dark:bg-neutral-800 dark:text-gray-300 dark:ring-neutral-600/40"
      }`}
    >
      {formatYesNo(value)}
    </span>
  );
}

function IsoCell({
  microchipNumber,
  isoCompliant,
}: {
  microchipNumber: string | null;
  isoCompliant: boolean | null;
}) {
  const label = formatIsoCompliant(microchipNumber, isoCompliant);
  if (!microchipNumber) {
    return <span className="text-gray-400 dark:text-neutral-500">{label}</span>;
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isoCompliant
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30"
          : "bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-500/20 dark:bg-neutral-800 dark:text-gray-300 dark:ring-neutral-600/40"
      }`}
    >
      {label}
    </span>
  );
}

async function DrillDownTable({
  monthStart,
  nextMonthStart,
  type,
}: {
  monthStart: string;
  nextMonthStart: string;
  type: DrillDownType;
}) {
  const meta = DRILL_DOWN_CONFIG[type];

  if (type === "direct_surrenders") {
    const rows = (await getDogRescueDrillDownDirectSurrender(
      monthStart,
      nextMonthStart
    )) as DirectSurrenderRow[];

    if (rows.length === 0) {
      return (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
          {meta.emptyMessage}
        </div>
      );
    }

    return (
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
              <th className="px-4 py-3">Dog ID</th>
              <th className="px-4 py-3">Breed</th>
              <th className="px-4 py-3">Sex</th>
              <th className="px-4 py-3">Alteration Status</th>
              <th className="px-4 py-3">Microchip Number</th>
              <th className="px-4 py-3">Microchip Type</th>
              <th className="px-4 py-3">Surrender Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-neutral-800">
            {rows.map((row) => (
              <tr
                key={row.dog_id}
                className="hover:bg-gray-50/80 dark:hover:bg-neutral-900/60"
              >
                <td className="px-4 py-3 font-mono font-medium">
                  {row.dog_id}
                </td>
                <td className="px-4 py-3">{row.breed}</td>
                <td className="px-4 py-3">{row.sex}</td>
                <td className="px-4 py-3">
                  <StatusBadge value={row.alteration_status} />
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {row.microchip_number ?? (
                    <span className="font-sans text-gray-400 dark:text-neutral-500">
                      None
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <IsoCell
                    microchipNumber={row.microchip_number}
                    isoCompliant={row.iso_compliant}
                  />
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {row.surrender_date}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (type === "adopted_60_plus") {
    const rows = (await getDogRescueDrillDown60Days(
      monthStart,
      nextMonthStart
    )) as Adopted60PlusRow[];

    if (rows.length === 0) {
      return (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
          {meta.emptyMessage}
        </div>
      );
    }

    return (
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
              <th className="px-4 py-3">Dog ID</th>
              <th className="px-4 py-3">Breed</th>
              <th className="px-4 py-3">Sex</th>
              <th className="px-4 py-3">Microchip Number</th>
              <th className="px-4 py-3">Microchip Type</th>
              <th className="px-4 py-3">Surrender Date</th>
              <th className="px-4 py-3">Partner Rescue Surrender</th>
              <th className="px-4 py-3 text-right">Days in TNL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-neutral-800">
            {rows.map((row) => (
              <tr
                key={row.dog_id}
                className="hover:bg-gray-50/80 dark:hover:bg-neutral-900/60"
              >
                <td className="px-4 py-3 font-mono font-medium">
                  {row.dog_id}
                </td>
                <td className="px-4 py-3">{row.breed}</td>
                <td className="px-4 py-3">{row.sex}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {row.microchip_number ?? (
                    <span className="font-sans text-gray-400 dark:text-neutral-500">
                      None
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <IsoCell
                    microchipNumber={row.microchip_number}
                    isoCompliant={row.iso_compliant}
                  />
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {row.surrender_date}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={row.surrendered_by_partner_rescue} />
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">
                  {row.days_in_tnl}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const rows = (await getDogRescueDrillDownAdoptionExpenses(
    monthStart,
    nextMonthStart
  )) as AdoptionExpensesRow[];

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
        {meta.emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-gray-300">
            <th className="px-4 py-3">Dog ID</th>
            <th className="px-4 py-3">Breed</th>
            <th className="px-4 py-3">Sex</th>
            <th className="px-4 py-3">Microchip Number</th>
            <th className="px-4 py-3">Microchip Type</th>
            <th className="px-4 py-3">Surrender Date</th>
            <th className="px-4 py-3">Partner Rescue Surrender</th>
            <th className="px-4 py-3 text-right">Total Expenses</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-neutral-800">
          {rows.map((row) => (
            <tr
              key={row.dog_id}
              className="hover:bg-gray-50/80 dark:hover:bg-neutral-900/60"
            >
              <td className="px-4 py-3 font-mono font-medium">
                {row.dog_id}
              </td>
              <td className="px-4 py-3">{row.breed}</td>
              <td className="px-4 py-3">{row.sex}</td>
              <td className="px-4 py-3 font-mono text-xs">
                {row.microchip_number ?? (
                  <span className="font-sans text-gray-400 dark:text-neutral-500">
                    None
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <IsoCell
                  microchipNumber={row.microchip_number}
                  isoCompliant={row.iso_compliant}
                />
              </td>
              <td className="px-4 py-3 font-mono text-xs">
                {row.surrender_date}
              </td>
              <td className="px-4 py-3">
                <StatusBadge value={row.surrendered_by_partner_rescue} />
              </td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums">
                {formatCurrency(row.total_expenses)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function DogRescueDrillDownPage({
  searchParams,
}: {
  searchParams: Promise<DrillDownSearchParams>;
}) {
  const requestHeaders = await headers();
  const request = new Request(
    "http://localhost/reports/dog-rescue/drill-down",
    { headers: requestHeaders }
  );
  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  const resolvedParams = await searchParams;
  const parsed = parseDrillDownParams(resolvedParams);

  if (
    !parsed.ok ||
    !parsed.monthStart ||
    !parsed.nextMonthStart ||
    !parsed.type
  ) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <h1 className="mb-4 text-2xl font-bold">
          Dog Rescue Report Drill-down
        </h1>
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {parsed.error ?? "Invalid report parameters."}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/reports/dog-rescue"
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
          >
            Back to Dog Rescue Report
          </Link>
          <Link
            href="/dogs"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { monthStart, nextMonthStart, monthLabel } = parsed;
  const type = parsed.type as DrillDownType;
  const meta = DRILL_DOWN_CONFIG[type];

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          Dog Rescue Report Drill-down
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          {meta.heading}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-0.5 font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-400/30">
            Month: {monthLabel}
          </span>
          <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-0.5 font-medium text-gray-700 ring-1 ring-inset ring-gray-500/20 dark:bg-neutral-800 dark:text-gray-300 dark:ring-neutral-600/40">
            Metric: {meta.label}
          </span>
        </div>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          {meta.description}
        </p>
      </div>

      <Suspense
        fallback={
          <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
            Loading drill-down details...
          </p>
        }
      >
        <DrillDownTable
          monthStart={monthStart}
          nextMonthStart={nextMonthStart}
          type={type}
        />
      </Suspense>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/reports/dog-rescue"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
        >
          Back to Dog Rescue Report
        </Link>
        <Link
          href="/dogs"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
