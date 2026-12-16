import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { getVolunteerAnniversariesReport } from "../../../lib/repositories/volunteer.js";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

type Props = {
  searchParams: Promise<{ month?: string | string[]; year?: string | string[] }>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function VolunteerAnniversariesReportPage({
  searchParams,
}: Props) {
  const request = new Request("http://localhost/reports/volunteer-anniversaries", {
    headers: await headers(),
  });
  const session = await getSession(request);
  if (!session?.username) {
    redirect("/login");
  }
  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  const params = await searchParams;
  const rawMonth = firstParam(params.month);
  const rawYear = firstParam(params.year);

  const report = await getVolunteerAnniversariesReport(rawMonth, rawYear);
  const selectedMonth = String(report.month ?? "");
  const selectedYear = String(report.year ?? report.years[0]);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Volunteer Anniversaries Report</h1>

      <form
        key={`${selectedMonth}-${selectedYear}`}
        method="get"
        className="mb-6 flex flex-wrap gap-3"
      >
        <select
          name="month"
          defaultValue={selectedMonth}
          aria-label="Month"
          className="rounded border px-3 py-2"
        >
          {MONTHS.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          name="year"
          defaultValue={selectedYear}
          aria-label="Year"
          className="rounded border px-3 py-2"
        >
          {report.years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          View Report
        </button>
      </form>

      {report.error ? (
        <p role="alert" className="mb-6 text-red-600">
          {report.error}
        </p>
      ) : report.volunteers.length === 0 ? (
        <p className="mb-6">No volunteer anniversaries this month!</p>
      ) : (
        <div className="mb-6 overflow-x-auto">
          <table className="w-full border-collapse border">
            <thead>
              <tr className="bg-gray-100 text-black">
                <th className="border p-3 text-left">First Name</th>
                <th className="border p-3 text-left">Last Name</th>
                <th className="border p-3 text-left">Email</th>
                <th className="border p-3 text-left">Milestone</th>
              </tr>
            </thead>

            <tbody>
              {report.volunteers.map((volunteer: {
                first_name: string;
                last_name: string;
                email: string;
                milestone: "Yes" | "No";
              }) => (
                <tr key={volunteer.email}>
                  <td className="border p-3">{volunteer.first_name}</td>
                  <td className="border p-3">{volunteer.last_name}</td>
                  <td className="border p-3">{volunteer.email}</td>
                  <td className="border p-3">{volunteer.milestone}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Link href="/dogs" className="rounded bg-blue-600 px-4 py-2 text-white">
        Return to Dashboard
      </Link>
    </div>
  );
}
