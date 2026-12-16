import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSession } from "../../../lib/session";
import {
  countDogsInTnl,
  listBreeds,
  listManufacturers,
} from "../../../lib/repositories/dogs.js";
import { SHELTER_CAPACITY } from "../../../lib/config.js";

import AddDogForm from "./AddDogForm";

export default async function NewDogPage() {
  const requestHeaders = await headers();
  const request = new Request("http://localhost/dogs/new", {
    headers: requestHeaders,
  });

  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  const [occupied, breeds, manufacturers] = await Promise.all([
    countDogsInTnl(),
    listBreeds(),
    listManufacturers(),
  ]);

  if (occupied >= SHELTER_CAPACITY) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <h1 className="mb-4 text-3xl font-bold">Add Dog</h1>
        <p className="mb-4">No shelter space available.</p>
        <Link href="/dogs" className="text-blue-600 underline">
          Return to Dashboard
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Add Dog</h1>

      <AddDogForm
        breeds={breeds}
        manufacturers={manufacturers}
      />
    </main>
  );
}
