import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { getSession } from "@/lib/session";
import {
  getDogAdoptionState,
  getDogBreeds,
  getDogById,
  listExpenseCategories,
} from "@/lib/repositories/dogs";
import { parseDogId } from "@/lib/validation";
import AddExpenseForm from "./AddExpenseForm";

type DogBasicRow = {
  dog_id: number;
  name: string;
};

export default async function NewExpensePage({
  params,
}: {
  params: Promise<{ dogId: string }>;
}) {
  const requestHeaders = await headers();
  const request = new Request("http://localhost/dogs/expenses/new", {
    headers: requestHeaders,
  });
  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  const { dogId: rawDogId } = await params;
  const dogId = parseDogId(rawDogId);
  if (!dogId) {
    notFound();
  }

  const hasPermission =
    session.is_executive_director || session.has_two_years;

  if (!hasPermission) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <h1 className="mb-4 text-2xl font-bold tracking-tight">Add Expense</h1>
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          Only volunteers with 2 or more years at TNL can add expenses.
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/dogs/${dogId}`}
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
    );
  }

  const [adoptionState, rawDog, breeds, categories] = await Promise.all([
    getDogAdoptionState(dogId),
    getDogById(dogId),
    getDogBreeds(dogId),
    listExpenseCategories(),
  ]);

  const dog = rawDog as DogBasicRow | null;
  if (!dog || !adoptionState) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          Dog Expenses
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Add Expense</h1>
      </div>

      {adoptionState.is_adopted ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            Expenses cannot be added after a dog has been adopted.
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
        <AddExpenseForm
          dogId={dog.dog_id}
          dogName={dog.name}
          breeds={breeds}
          surrenderDate={adoptionState.surrender_date}
          categories={categories}
        />
      )}
    </div>
  );
}
