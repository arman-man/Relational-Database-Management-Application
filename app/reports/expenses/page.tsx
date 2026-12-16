import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getServerSession } from "@/lib/server-session";
import { getExpenseAnalysisReport } from "../../../lib/repositories/reports.js";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default async function ExpenseAnalysisReportPage() {
  const session = await getServerSession();
  if (!session?.username) {
    redirect("/login");
  }
  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Expense Analysis Report</h1>

      <Suspense fallback={<p className="mb-6">Loading...</p>}>
        <VendorTotals />
      </Suspense>

      <Link href="/dogs" className="rounded bg-blue-600 px-4 py-2 text-white">
        Return to Dashboard
      </Link>
    </div>
  );
}

async function VendorTotals() {
  await connection();
  const vendors = await getExpenseAnalysisReport();

  if (vendors.length === 0) {
    return <p className="mb-6">No expenses recorded.</p>;
  }

  return (
    <div className="mb-6 overflow-x-auto">
      <table className="w-full border-collapse border">
        <thead>
          <tr className="bg-gray-100 text-black">
            <th className="border p-3 text-left">Vendor</th>
            <th className="border p-3 text-right">Total Spent</th>
          </tr>
        </thead>

        <tbody>
          {vendors.map((vendor) => (
            <tr key={vendor.vendor_name}>
              <td className="border p-3">{vendor.vendor_name}</td>
              <td className="border p-3 text-right">
                {currency.format(Number(vendor.total_spent))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
