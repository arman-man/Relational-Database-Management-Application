import { redirect } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";

import { getSession } from "../../lib/session";
import {
  countDogsInTnl,
  listDogs,
} from "../../lib/repositories/dogs.js";
import { SHELTER_CAPACITY } from "../../lib/config.js";

import DogList, { type AdoptabilityFilter, type DogListRow } from "./DogList";

const VALID_FILTERS: AdoptabilityFilter[] = ["All", "Adoptable", "Not Adoptable"];

function parseAdoptabilityFilter(
  value: string | string[] | undefined
): AdoptabilityFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return VALID_FILTERS.includes(raw as AdoptabilityFilter)
    ? (raw as AdoptabilityFilter)
    : "All";
}

const executiveLinks = [
  { label: "Adoption Application Review", href: "/adoption-applications" },
  { label: "Dog Rescue Report", href: "/reports/dog-rescue" },
  { label: "Monthly Adoptions Report", href: "/reports/monthly-adoptions" },
  { label: "Expense Analysis Report", href: "/reports/expenses" },
  { label: "Volunteer Lookup", href: "/volunteers/lookup" },
  { label: "Volunteer Anniversaries Report", href: "/reports/volunteer-anniversaries" },
];

export default async function DogsPage({
  searchParams,
}: {
  searchParams: Promise<{ adoptability?: string | string[] }>;
}) {
  const requestHeaders = await headers();
  const request = new Request("http://localhost/dogs", {
    headers: requestHeaders,
  });

  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  const resolvedSearchParams = await searchParams;
  const adoptability = parseAdoptabilityFilter(resolvedSearchParams.adoptability);

  const [dogs, occupied] = await Promise.all([
    listDogs(adoptability),
    countDogsInTnl(),
  ]);

  const availableSpaces = Math.max(
    0,
    SHELTER_CAPACITY - occupied
  );

  const rows: DogListRow[] = dogs.map((dog: DogListRow) => ({
    dog_id: dog.dog_id,
    name: dog.name,
    breeds: dog.breeds,
    sex: dog.sex,
    alteration_status: dog.alteration_status,
    age_months: dog.age_months,
    adoptability: dog.adoptability,
  }));

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-6 text-3xl font-bold">
        Dog Dashboard
      </h1>

      <section className="mb-6 rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">
          Shelter Capacity
        </h2>

        <p>Total capacity: {SHELTER_CAPACITY}</p>
        <p>Dogs currently in shelter: {occupied}</p>
        <p>Available spaces: {availableSpaces}</p>
      </section>

      <nav
        aria-label="Dog dashboard actions"
        className="mb-6 flex flex-wrap gap-3"
      >
        {availableSpaces > 0 && (
          <Link
            href="/dogs/new"
            className="rounded bg-blue-600 px-4 py-2 text-white"
          >
            Add Dog
          </Link>
        )}
        <Link
          href="/adoption-applications/new"
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          Add Adoption Application
        </Link>
      </nav>

      {session.is_executive_director && (
        <section className="mb-6">
          <h2 className="mb-3 text-xl font-semibold">
            Executive Director
          </h2>

          <nav
            aria-label="Executive Director actions"
            className="flex flex-wrap gap-3"
          >
            {executiveLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded border px-4 py-2 hover:bg-gray-100 hover:text-black"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </section>
      )}

      <DogList dogs={rows} filter={adoptability} />
    </div>
  );
}
