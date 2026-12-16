import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { lookupVolunteers } from "../../../lib/repositories/volunteer.js";

type Props = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default async function VolunteerLookupPage({ searchParams }: Props) {
  const request = new Request("http://localhost/volunteers/lookup", {
    headers: await headers(),
  });
  const session = await getSession(request);
  if (!session?.username) {
    redirect("/login");
  }
  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  const { q } = await searchParams;
  const search = Array.isArray(q) ? q[0] : q;

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Volunteer Lookup</h1>

      <form method="get" className="mb-6 flex gap-3">
        <input
          name="q"
          defaultValue={search}
          placeholder="First or last name"
          aria-label="Volunteer name"
          className="w-full max-w-sm rounded border px-3 py-2"
        />
        <button
          type="submit"
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          Search
        </button>
      </form>

      {search !== undefined && (
        <Suspense fallback={<p className="mb-6">Loading...</p>}>
          <Results search={search} />
        </Suspense>
      )}

      <Link href="/dogs" className="rounded bg-blue-600 px-4 py-2 text-white">
        Return to Dashboard
      </Link>
    </div>
  );
}

async function Results({ search }: { search: string }) {
  let volunteers: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
  }[];
  try {
    volunteers = await lookupVolunteers(search);
  } catch (error) {
    if (error instanceof RangeError) {
      return (
        <p role="alert" className="mb-6 text-red-600">
          {error.message}
        </p>
      );
    }
    throw error;
  }

  if (volunteers.length === 0) {
    return <p className="mb-6">No matching volunteer was found!</p>;
  }

  return (
    <div className="mb-6 overflow-x-auto">
      <table className="w-full border-collapse border">
        <thead>
          <tr className="bg-gray-100 text-black">
            <th className="border p-3 text-left">First Name</th>
            <th className="border p-3 text-left">Last Name</th>
            <th className="border p-3 text-left">Email</th>
            <th className="border p-3 text-left">Phone</th>
          </tr>
        </thead>

        <tbody>
          {volunteers.map((volunteer) => (
            <tr key={volunteer.email}>
              <td className="border p-3">{volunteer.first_name}</td>
              <td className="border p-3">{volunteer.last_name}</td>
              <td className="border p-3">{volunteer.email}</td>
              <td className="border p-3">{volunteer.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
