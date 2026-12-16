import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import { getDogAdoptionPreview } from "@/lib/repositories/adoption-applications";
import { parseDogId } from "@/lib/validation";
import { formatFeePreview } from "@/app/api/adoptions/helpers";
import AddAdoptionFlow, { type DogPreview } from "./AddAdoptionFlow";

export default async function AddAdoptionPage({
  params,
}: {
  params: Promise<{ dogId: string }>;
}) {
  const requestHeaders = await headers();
  const request = new Request("http://localhost/dogs/adopt", {
    headers: requestHeaders,
  });
  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  if (!session.is_executive_director) {
    redirect("/dogs");
  }

  const { dogId: rawDogId } = await params;
  const dogId = parseDogId(rawDogId);
  if (!dogId) {
    notFound();
  }

  const preview = await getDogAdoptionPreview(dogId);

  if (!preview) {
    notFound();
  }

  const dog = formatFeePreview(preview) as DogPreview;

  return (
    <div className="mx-auto max-w-5xl p-6">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          Executive Director Action
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Add Adoption</h1>
      </div>

      {!dog.is_adoptable ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            {dog.is_adopted
              ? `${dog.name} has already been adopted.`
              : `${dog.name} is not currently adoptable (must be altered and microchipped before adoption).`}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/dogs/${dog.dog_id}`}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
            >
              Return to Dog Details
            </Link>
            <Link
              href="/dogs"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <AddAdoptionFlow initialDog={dog} />
      )}
    </div>
  );
}
