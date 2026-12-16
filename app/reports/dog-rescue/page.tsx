
import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest } from "next/server";

import { getSession } from "@/lib/session";
import { getDogRescueReport } from "@/lib/repositories/reports";

type DogRescueRow = {
  month_name: string;
  month_start: string;
  next_month_start: string;
  direct_surrenders: number | string;
  adopted_60_plus: number | string;
  adoption_expenses: number | string;
};

type DrillDownType =
  | "direct_surrenders"
  | "adopted_60_plus"
  | "adoption_expenses";

function getDrillDownUrl(
  row: DogRescueRow,
  type: DrillDownType
): string {
  const params = new URLSearchParams({
    monthStart: row.month_start,
    nextMonthStart: row.next_month_start,
    type,
  });

  return `/reports/dog-rescue/drill-down?${params.toString()}`;
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const thStyle = {
  border: "1px solid #ccc",
  padding: "12px",
  textAlign: "left" as const,
};

const tdStyle = {
  border: "1px solid #ccc",
  padding: "12px",
};

const linkStyle = {
  color: "#2563eb",
  textDecoration: "underline",
};

async function DogRescueReportContent() {
  const report = await getDogRescueReport();
  const rows = report as DogRescueRow[];

  return (
    <div
      style={{
        maxWidth: "1100px",
        margin: "32px auto",
        padding: "20px",
      }}
    >
      <h1>Dog Rescue Report</h1>

      <p>
        Report for the current month and previous six months.
        Click a metric to view its details.
      </p>

      <div style={{ overflowX: "auto", marginTop: "24px" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
          }}
        >
          <thead>
            <tr>
              <th style={thStyle}>Month</th>
              <th style={thStyle}>Direct Surrenders</th>
              <th style={thStyle}>Adopted 60+ Days</th>
              <th style={thStyle}>Adoption Expenses</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.month_start}>
                <td style={tdStyle}>
                  {row.month_name}
                </td>

                <td style={tdStyle}>
                  <Link
                    href={getDrillDownUrl(
                      row,
                      "direct_surrenders"
                    )}
                    style={linkStyle}
                  >
                    {Number(row.direct_surrenders)}
                  </Link>
                </td>

                <td style={tdStyle}>
                  <Link
                    href={getDrillDownUrl(
                      row,
                      "adopted_60_plus"
                    )}
                    style={linkStyle}
                  >
                    {Number(row.adopted_60_plus)}
                  </Link>
                </td>

                <td style={tdStyle}>
                  <Link
                    href={getDrillDownUrl(
                      row,
                      "adoption_expenses"
                    )}
                    style={linkStyle}
                  >
                    {currencyFormatter.format(
                      Number(row.adoption_expenses)
                    )}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: "24px" }}>
        <Link href="/dogs">
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}

export default async function DogRescueReportPage() {
  const cookieHeader = (await headers()).get("cookie") ?? "";

  const request = new NextRequest(
    "http://localhost/reports/dog-rescue",
    { headers: { cookie: cookieHeader } }
  );

  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  return (
    <Suspense fallback={<p>Loading Dog Rescue Report...</p>}>
      <DogRescueReportContent />
    </Suspense>
  );
}
