"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type DogUpdate =
  | { action: "updateSex"; sex: "Male" | "Female" }
  | { action: "updateBreed"; breedNames: string[] }
  | { action: "setAlterationStatus" }
  | {
      action: "addMicrochip";
      microchip: {
        microchipNumber: string;
        manufacturerName: string;
        isoCompliant: boolean;
      };
    };

type DogDetailEditsProps = {
  dogId: number;
  canUpdateSex: boolean;
  breedOptions: string[] | null;
  canUpdateAlterationStatus: boolean;
  manufacturerOptions: string[] | null;
  children?: ReactNode;
};

type Feedback = { kind: "success" | "error"; message: string };

const inputClass = "w-full rounded border px-3 py-2";
const buttonClass = "rounded border px-4 py-2 disabled:opacity-70";
const unconfirmedUpdate =
  "The update could not be confirmed. Check the dog’s details before retrying.";
const responseFallbacks: Partial<Record<number, string>> = {
  400: "Check the form values and try again.",
  401: "Sign in again before saving changes.",
  403: "You do not have permission to make this change.",
  404: "This dog could not be found.",
  409: "The update conflicts with the current record. Check the dog’s details before retrying.",
};

function focusEditForm(form: HTMLFormElement | null) {
  form?.focus();
}

function readUpdate(
  action: DogUpdate["action"],
  form: FormData
): DogUpdate | string {
  switch (action) {
    case "updateSex": {
      const sex = form.get("sex");
      if (sex !== "Male" && sex !== "Female") {
        return "Invalid sex";
      }
      return { action, sex };
    }
    case "updateBreed": {
      const breedNames = form.getAll("breedNames").filter(
        (breed): breed is string => typeof breed === "string"
      );
      if (breedNames.length === 0) {
        return "Please select at least one breed.";
      }
      if (breedNames.length > 1 && (breedNames.includes("Unknown") || breedNames.includes("Mixed"))) {
        return "Unknown or Mixed cannot be combined with other breeds.";
      }
      return { action, breedNames };
    }
    case "setAlterationStatus":
      return { action };
    case "addMicrochip": {
      const rawMicrochipNumber = form.get("microchipNumber");
      const microchipNumber =
        typeof rawMicrochipNumber === "string" ? rawMicrochipNumber.trim() : "";
      const manufacturerName = form.get("manufacturerName");
      const isoCompliant = form.get("isoCompliant");
      if (
        !microchipNumber ||
        typeof manufacturerName !== "string" || !manufacturerName ||
        (isoCompliant !== "true" && isoCompliant !== "false")
      ) {
        return "Please fill in all microchip fields.";
      }
      if (!/^[0-9]{9,15}$/.test(microchipNumber)) {
        return "Microchip number must be 9 to 15 digits.";
      }
      return {
        action,
        microchip: {
          microchipNumber,
          manufacturerName,
          isoCompliant: isoCompliant === "true",
        },
      };
    }
  }
}

export default function DogDetailEdits({
  dogId,
  canUpdateSex,
  breedOptions,
  canUpdateAlterationStatus,
  manufacturerOptions,
  children,
}: DogDetailEditsProps) {
  const router = useRouter();
  const [openAction, setOpenAction] = useState<DogUpdate["action"] | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const submitting = useRef(false);
  const opener = useRef<HTMLButtonElement>(null);
  const actionsHeading = useRef<HTMLHeadingElement>(null);
  const [refreshing, startRefresh] = useTransition();
  const busy = saving || refreshing;

  const edits = ([
    {
      action: "updateSex",
      label: "Update Sex",
      saveLabel: "Save Sex",
      success: "Sex updated.",
      visible: canUpdateSex,
    },
    {
      action: "updateBreed",
      label: "Update Breed",
      saveLabel: "Save Breed",
      success: "Breed updated.",
      visible: breedOptions !== null,
    },
    {
      action: "setAlterationStatus",
      label: "Update Alteration Status",
      saveLabel: "Save Alteration Status",
      success: "Alteration status updated.",
      visible: canUpdateAlterationStatus,
    },
    {
      action: "addMicrochip",
      label: "Add Microchip",
      saveLabel: "Save Microchip Status",
      success: "Microchip added.",
      visible: manufacturerOptions !== null,
    },
  ] as const).filter(({ visible }) => visible);
  const openEdit = edits.find(({ action }) => action === openAction);

  function selectAction(action: DogUpdate["action"] | null) {
    if (submitting.current || refreshing) return;

    setOpenAction(action);
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!openEdit || submitting.current || refreshing) return;

    const update = readUpdate(openEdit.action, new FormData(event.currentTarget));
    if (typeof update === "string") {
      setFeedback({ kind: "error", message: update });
      return;
    }

    submitting.current = true;
    setSaving(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/dogs/${dogId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      const result: unknown = await response.json().catch(() => null);
      const data = result && typeof result === "object" ? result : null;

      if (!response.ok) {
        const apiError = data && "error" in data && typeof data.error === "string"
          ? data.error.trim()
          : "";
        const message = apiError || responseFallbacks[response.status] || unconfirmedUpdate;
        setFeedback({ kind: "error", message });
        return;
      }

      if (response.status !== 200 || !data || !("dog_id" in data) || data.dog_id !== dogId) {
        setFeedback({ kind: "error", message: unconfirmedUpdate });
        return;
      }

      setOpenAction(null);
      setFeedback({ kind: "success", message: openEdit.success });
      actionsHeading.current?.focus();
      startRefresh(() => router.refresh());
    } catch {
      setFeedback({ kind: "error", message: unconfirmedUpdate });
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  if (edits.length === 0 && !feedback && !children) return null;

  return (
    <section className="space-y-4 rounded-lg border p-4">
      <h2 ref={actionsHeading} tabIndex={-1} className="text-xl font-semibold">
        Dog Actions
      </h2>
      {edits.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {edits.map(({ action, label }) => (
            <button
              key={action}
              type="button"
              ref={openEdit?.action === action ? opener : undefined}
              aria-expanded={openEdit?.action === action}
              aria-controls={openEdit?.action === action ? "dog-detail-edit-form" : undefined}
              className={buttonClass}
              disabled={busy}
              onClick={() => selectAction(openEdit?.action === action ? null : action)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {openEdit && (
        <form
          id="dog-detail-edit-form"
          key={openEdit.action}
          ref={focusEditForm}
          tabIndex={-1}
          aria-label={openEdit.label}
          aria-busy={saving}
          noValidate
          onSubmit={handleSubmit}
        >
          <fieldset disabled={busy} className="max-w-lg space-y-4">
            {openEdit.action === "updateSex" && (
              <label className="block">
                <span className="mb-1 block">Sex</span>
                <select name="sex" defaultValue="" required className={inputClass}>
                  <option value="">Select sex</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </label>
            )}
            {openEdit.action === "updateBreed" && (
              <fieldset className="rounded border p-4">
                <legend className="px-2 font-semibold">Breeds</legend>
                <p className="mb-3 text-sm">Select at least one breed. Choose Unknown or Mixed on its own.</p>
                <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
                  {breedOptions?.map((breed) => (
                    <label key={breed} className="flex items-center gap-2">
                      <input type="checkbox" name="breedNames" value={breed} />
                      {breed}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {openEdit.action === "setAlterationStatus" && <p>Mark this dog as altered.</p>}
            {openEdit.action === "addMicrochip" && (
              <>
                <label className="block">
                  <span className="mb-1 block">Microchip Number (9 to 15 digits)</span>
                  <input name="microchipNumber" type="text" inputMode="numeric" required className={inputClass} />
                </label>
                <label className="block">
                  <span className="mb-1 block">Manufacturer</span>
                  <select name="manufacturerName" defaultValue="" required className={inputClass}>
                    <option value="">Select manufacturer</option>
                    {manufacturerOptions?.map((manufacturer) => (
                      <option key={manufacturer} value={manufacturer}>{manufacturer}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block">ISO Compliant</span>
                  <select name="isoCompliant" defaultValue="" required className={inputClass}>
                    <option value="">Select Yes or No</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </label>
              </>
            )}

            <div className="flex flex-wrap gap-3">
              <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-70">
                {saving ? "Saving..." : openEdit.saveLabel}
              </button>
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                  opener.current?.focus();
                  selectAction(null);
                }}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      )}

      {feedback && (
        <p role={feedback.kind === "error" ? "alert" : "status"} className="font-medium">
          {feedback.message}
        </p>
      )}
      {children}
    </section>
  );
}
