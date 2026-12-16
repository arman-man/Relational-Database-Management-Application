import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getServerSession } from "@/lib/server-session";
import { getMonthlyAdoptionsReport } from "../../../lib/repositories/reports.js";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function money(value: string | number) {
  return currency.format(Number(value));
}

export default async function MonthlyAdoptionsReportPage() {
  const session = await getServerSession();
  if (!session?.username) {
    redirect("/login");
  }
  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Monthly Adoptions Report</h1>

      <Suspense fallback={<p className="mb-6">Loading...</p>}>
        <MonthlyRows />
      </Suspense>

      <Link href="/dogs" className="rounded bg-blue-600 px-4 py-2 text-white">
        Return to Dashboard
      </Link>
    </div>
  );
}

async function MonthlyRows() {
  await connection();
  const rows = await getMonthlyAdoptionsReport();

  if (rows.length === 0) {
    return <p className="mb-6">No surrenders or adoptions in the last 12 months.</p>;
  }

  return (
    <div className="mb-6 overflow-x-auto">
      <table className="w-full border-collapse border">
        <thead>
          <tr className="bg-gray-100 text-black">
            <th className="border p-3 text-left">Month</th>
            <th className="border p-3 text-left">Breed</th>
            <th className="border p-3 text-right">Surrendered</th>
            <th className="border p-3 text-right">Adopted</th>
            <th className="border p-3 text-right">Total Expenses</th>
            <th className="border p-3 text-right">Adoption Fees</th>
            <th className="border p-3 text-right">Net Profit</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => (
            <tr key={`${row.month_year}-${row.breed}`}>
              <td className="border p-3">{row.month_year}</td>
              <td className="border p-3">{row.breed}</td>
              <td className="border p-3 text-right">{row.surrendered_count}</td>
              <td className="border p-3 text-right">{row.adopted_count}</td>
              <td className="border p-3 text-right">{money(row.total_expenses)}</td>
              <td className="border p-3 text-right">{money(row.total_adoption_fees)}</td>
              <td className="border p-3 text-right">{money(row.net_profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
