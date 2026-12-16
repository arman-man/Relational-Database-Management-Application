"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type AddDogFormProps = {
  breeds: string[];
  manufacturers: string[];
};

const inputClass = "w-full rounded border px-3 py-2";

export default function AddDogForm({
  breeds,
  manufacturers,
}: AddDogFormProps) {
  const [selectedBreeds, setSelectedBreeds] = useState<string[]>([]);
  const [partnerRescue, setPartnerRescue] = useState("");
  const [hasMicrochip, setHasMicrochip] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [createdDogId, setCreatedDogId] = useState<number | null>(null);

  // Unknown and Mixed cannot be combined with other breeds.
  function toggleBreed(breed: string) {
    setSelectedBreeds((current) => {
      if (current.includes(breed)) {
        return current.filter((b) => b !== breed);
      }

      if (breed === "Unknown" || breed === "Mixed") {
        return [breed];
      }

      return [
        ...current.filter((b) => b !== "Unknown" && b !== "Mixed"),
        breed,
      ];
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setError("");

    if (selectedBreeds.length === 0) {
      setError("Please select at least one breed.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const read = (name: string) =>
      String(form.get(name) ?? "").trim();

    const dogData = {
      name: read("name"),
      breeds: selectedBreeds,
      sex: read("sex"),
      alterationStatus: read("alterationStatus") === "true",
      ageMonths: Number(read("ageMonths")),
      description: read("description") || null,
      surrenderDate: read("surrenderDate"),
      partnerRescue: partnerRescue === "yes",
      surrendererPhoneNumber: read("surrendererPhoneNumber") || null,
      microchip: hasMicrochip
        ? {
            microchipNumber: read("microchipNumber"),
            isoCompliant: read("isoCompliant") === "true",
            manufacturerName: read("manufacturerName"),
          }
        : null,
    };

    setSaving(true);

    try {
      const response = await fetch("/api/dogs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dogData),
      });

      const result: { error?: string; dog_id?: number } =
        await response.json();

      if (!response.ok) {
        setError(result.error ?? "Failed to add dog.");
        return;
      }

      if (!Number.isInteger(result.dog_id)) {
        throw new Error("Invalid server response.");
      }

      setCreatedDogId(result.dog_id!);
    } catch (err) {
      console.error("Add Dog request failed:");
      setError("Failed to add dog. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (createdDogId !== null) {
    return (
      <section className="rounded-lg border p-6">
        <h2 className="mb-4 text-xl font-semibold">
          Dog added successfully!
        </h2>

        <p className="mb-6">
          Dog ID: {createdDogId}
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`/dogs/${createdDogId}`}
            className="rounded bg-blue-600 px-4 py-2 text-white"
          >
            View Dog Details
          </Link>

          <Link
            href="/dogs"
            className="rounded border px-4 py-2"
          >
            Return to Dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <label className="block">
        <span className="mb-1 block">Name *</span>
        <input name="name" type="text" required className={inputClass} />
      </label>

      <fieldset className="rounded border p-4">
        <legend className="px-2 font-semibold">Breeds *</legend>
        <p className="mb-3 text-sm">
          Select at least one breed.
        </p>

        <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {breeds.map((breed) => (
            <label key={breed} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedBreeds.includes(breed)}
                onChange={() => toggleBreed(breed)}
              />
              <span>{breed}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1 block">Sex *</span>
        <select
          name="sex"
          defaultValue=""
          required
          className={inputClass}
        >
          <option value="" disabled>Select sex</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Unknown">Unknown</option>
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block">Altered? *</span>
        <select
          name="alterationStatus"
          defaultValue=""
          required
          className={inputClass}
        >
          <option value="" disabled>Select status</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block">Age (months) *</span>
        <input
          name="ageMonths"
          type="number"
          min="0"
          step="1"
          required
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="mb-1 block">Description (optional)</span>
        <textarea
          name="description"
          rows={3}
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="mb-1 block">Surrender Date *</span>
        <input
          name="surrenderDate"
          type="date"
          required
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="mb-1 block">
          Surrendered by Partner Rescue? *
        </span>
        <select
          value={partnerRescue}
          onChange={(event) => setPartnerRescue(event.target.value)}
          required
          className={inputClass}
        >
          <option value="" disabled>Select an option</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block">
          Surrenderer Phone Number
          {partnerRescue === "yes" ? " *" : " (optional)"}
        </span>
        <input
          name="surrendererPhoneNumber"
          type="tel"
          required={partnerRescue === "yes"}
          className={inputClass}
        />
      </label>

      <fieldset className="rounded border p-4">
        <legend className="px-2 font-semibold">Microchip</legend>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={hasMicrochip}
            onChange={(event) =>
              setHasMicrochip(event.target.checked)
            }
          />
          Dog has a microchip
        </label>

        {hasMicrochip && (
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="mb-1 block">Microchip Number *</span>
              <input
                name="microchipNumber"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{9,15}"
                title="Enter 9 to 15 digits"
                required
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="mb-1 block">ISO Compliant? *</span>
              <select
                name="isoCompliant"
                defaultValue=""
                required
                className={inputClass}
              >
                <option value="" disabled>Select an option</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block">Manufacturer *</span>
              <select
                name="manufacturerName"
                defaultValue=""
                required
                className={inputClass}
              >
                <option value="" disabled>
                  Select manufacturer
                </option>
                {manufacturers.map((manufacturer) => (
                  <option key={manufacturer} value={manufacturer}>
                    {manufacturer}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Dog"}
        </button>

        <Link
          href="/dogs"
          className="rounded border px-4 py-2"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
