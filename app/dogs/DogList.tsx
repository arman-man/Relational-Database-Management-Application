"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export type DogListRow = {
  dog_id: number;
  name: string;
  breeds: string | null;
  sex: string;
  alteration_status: boolean;
  age_months: number;
  adoptability: "Adoptable" | "Not Adoptable";
};

export type AdoptabilityFilter = "All" | "Adoptable" | "Not Adoptable";

export default function DogList({
  dogs,
  filter = "All",
}: {
  dogs: DogListRow[];
  filter?: AdoptabilityFilter;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticFilter, setOptimisticFilter] = useOptimistic(filter);

  function handleFilterChange(nextFilter: AdoptabilityFilter) {
    startTransition(() => {
      setOptimisticFilter(nextFilter);
      if (nextFilter === "All") {
        router.push("/dogs");
      } else {
        const params = new URLSearchParams({ adoptability: nextFilter });
        router.push(`/dogs?${params.toString()}`);
      }
    });
  }

  return (
    <section aria-busy={isPending}>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <h2 className="text-xl font-semibold">
          Dogs in Shelter
        </h2>

        <label htmlFor="adoptability-filter">
          Adoptability:
        </label>

        <select
          id="adoptability-filter"
          value={optimisticFilter}
          disabled={isPending}
          onChange={(event) =>
            handleFilterChange(event.target.value as AdoptabilityFilter)
          }
          className="rounded border px-3 py-2 disabled:opacity-60"
        >
          <option value="All">All</option>
          <option value="Adoptable">Adoptable</option>
          <option value="Not Adoptable">Not Adoptable</option>
        </select>

        {isPending && (
          <span role="status" className="text-sm text-gray-500">
            Filtering...
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border">
          <thead>
            <tr className="bg-gray-100 text-black">
              <th className="border p-3 text-left">Name</th>
              <th className="border p-3 text-left">Breed</th>
              <th className="border p-3 text-left">Sex</th>
              <th className="border p-3 text-left">Altered</th>
              <th className="border p-3 text-left">Age (months)</th>
              <th className="border p-3 text-left">Adoptability</th>
            </tr>
          </thead>

          <tbody>
            {dogs.map((dog) => (
              <tr key={dog.dog_id}>
                <td className="border p-3">
                  <Link
                    href={`/dogs/${dog.dog_id}`}
                    className="text-blue-600 underline"
                  >
                    {dog.name}
                  </Link>
                </td>

                <td className="border p-3">
                  {dog.breeds ?? "Unknown"}
                </td>

                <td className="border p-3">
                  {dog.sex}
                </td>

                <td className="border p-3">
                  {dog.alteration_status ? "Yes" : "No"}
                </td>

                <td className="border p-3">
                  {dog.age_months}
                </td>

                <td className="border p-3">
                  {dog.adoptability}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {dogs.length === 0 && (
          <p className="py-6 text-center">
            No dogs match the selected filter.
          </p>
        )}
      </div>
    </section>
  );
}
