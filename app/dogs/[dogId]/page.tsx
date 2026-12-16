import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import {
  getDogDetail,
  getDogExpenseTotals,
  listBreeds,
  listManufacturers,
} from "@/lib/repositories/dogs";
import { getSession, type SessionUser } from "@/lib/session";
import { parseDogId } from "@/lib/validation";

import DogDetailEdits from "./DogDetailEdits";


type ExpenseCategory = {
  category_name: string;
  category_total: string | number;
};

type DogDetailProps = {
  params: Promise<{ dogId: string }>;
};

type DogProfile = {
  dog_id: number;
  name: string;
  breeds: string | null;
  sex: string;
  alteration_status: boolean;
  age_months: number;
  description: string | null;
  surrender_date: string;
  surrendered_by_partner_rescue: boolean;
  surrenderer_phone_number: string | null;
  microchip_number: string | null;
  iso_compliant: boolean | null;
  manufacturer_name: string | null;
  is_adopted: boolean;
  adoptability: "Adoptable" | "Not Adoptable";
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatDisplayDate(dateStr: string): string {
  const [year, month, day] = dateStr.slice(0, 10).split("-").map(Number);
  return dateFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}

export default async function DogDetailPage({ params }: DogDetailProps) {
  const request = new Request("http://localhost/dogs", {
    headers: await headers(),
  });
  const session = await getSession(request);

  if (!session?.username) {
    redirect("/login");
  }

  const { dogId: rawDogId } = await params;
  const dogId = parseDogId(rawDogId);

  if (dogId === null) {
    notFound();
  }

  const dog = (await getDogDetail(dogId, session.is_executive_director)) as DogProfile | null;

  if (!dog) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <Suspense fallback={<p>Loading dog details...</p>}>
        <DogDetailContent dog={dog} session={session} />
      </Suspense>
    </div>
  );
}

async function DogDetailContent({ dog, session }: { dog: DogProfile; session: SessionUser }) {
  const dogId = dog.dog_id;
  const canAddExpenseOrMicrochip =
    session.is_executive_director || session.has_two_years;
  const isAdoptable = dog.adoptability === "Adoptable";
  const canUpdateSex = dog.sex === "Unknown";
  const canUpdateBreed =
    dog.breeds === "Unknown" || dog.breeds === "Mixed";
  const canUpdateAlterationStatus = !dog.alteration_status;
  const canAddMicrochip =
    dog.microchip_number === null && canAddExpenseOrMicrochip;
  const [expenses, breedOptions, manufacturerOptions] = await Promise.all([
    getDogExpenseTotals(dogId),
    canUpdateBreed ? listBreeds() : null,
    canAddMicrochip ? listManufacturers() : null,
  ]);

  const actions = [
    {
      label: "Add Expense",
      visible: !dog.is_adopted && canAddExpenseOrMicrochip,
      href: `/dogs/${dogId}/expenses/new`,
    },
    {
      label: "Add Adoption",
      visible: session.is_executive_director && isAdoptable,
      href: `/dogs/${dogId}/adopt`,
    },
  ].filter(({ visible }) => visible);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{dog.name}</h1>

      <section className="rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">Dog Profile</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Dog ID</dt>
            <dd>{dog.dog_id}</dd>
          </div>
          <div>
            <dt className="font-semibold">Breed</dt>
            <dd>{dog.breeds ?? "Unknown"}</dd>
          </div>
          <div>
            <dt className="font-semibold">Sex</dt>
            <dd>{dog.sex}</dd>
          </div>
          <div>
            <dt className="font-semibold">Altered</dt>
            <dd>{dog.alteration_status ? "Yes" : "No"}</dd>
          </div>
          <div>
            <dt className="font-semibold">Age (months)</dt>
            <dd>{dog.age_months}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-semibold">Description</dt>
            <dd className="whitespace-pre-wrap">{dog.description ?? "No description provided"}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">Surrender Information</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Surrender Date</dt>
            <dd>{formatDisplayDate(dog.surrender_date)}</dd>
          </div>
          <div>
            <dt className="font-semibold">Surrendered by Partner Rescue</dt>
            <dd>{dog.surrendered_by_partner_rescue ? "Yes" : "No"}</dd>
          </div>
          {dog.surrenderer_phone_number && (
            <div>
              <dt className="font-semibold">Surrenderer Phone Number</dt>
              <dd>{dog.surrenderer_phone_number}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">Microchip</h2>
        {dog.microchip_number !== null ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="font-semibold">Microchip Number</dt>
              <dd>{dog.microchip_number}</dd>
            </div>
            <div>
              <dt className="font-semibold">ISO Compliant</dt>
              <dd>{dog.iso_compliant ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Manufacturer</dt>
              <dd>{dog.manufacturer_name}</dd>
            </div>
          </dl>
        ) : (
          <p>No Microchip</p>
        )}
      </section>

      <section className="rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">Expenses</h2>
        {expenses.categories.length > 0 ? (
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Expenses grouped by category</caption>
            <thead>
              <tr className="border-b">
                <th scope="col" className="py-2 pr-4">Category</th>
                <th scope="col" className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {expenses.categories.map(({ category_name, category_total }: ExpenseCategory) => (
                <tr key={category_name} className="border-b">
                  <th scope="row" className="py-2 pr-4 font-normal">{category_name}</th>
                  <td className="py-2 text-right">
                    {currencyFormatter.format(Number(category_total))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No expenses recorded</p>
        )}
        <p className="mt-3 font-semibold">
          Grand total: {currencyFormatter.format(Number(expenses.grand_total))}
        </p>
      </section>

      <section className="rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">Adoption</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Adoption Status</dt>
            <dd>{dog.is_adopted ? "Adopted" : "Not adopted"}</dd>
          </div>
          <div>
            <dt className="font-semibold">Adoptability</dt>
            <dd>{isAdoptable ? "Adoptable" : "Not Adoptable"}</dd>
          </div>
        </dl>
      </section>

      <DogDetailEdits
        key={dogId}
        dogId={dogId}
        canUpdateSex={canUpdateSex}
        breedOptions={breedOptions}
        canUpdateAlterationStatus={canUpdateAlterationStatus}
        manufacturerOptions={manufacturerOptions}
      >
        {actions.length > 0 && (
          <ul className="flex flex-wrap gap-4">
            {actions.map(({ label, href }) => (
              <li key={label}>
                <Link href={href} className="inline-block rounded border px-4 py-2">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DogDetailEdits>

      <Link href="/dogs" className="text-blue-600 underline">
        Return to Dashboard
      </Link>
    </div>
  );
}
