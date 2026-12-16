import { isValidCalendarDate, toDateString } from "../../../lib/validation.js";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatAdoptionFee(adoptionFee, isFeeWaived) {
  const formatted = currencyFormatter.format(Number(adoptionFee));
  return isFeeWaived ? `${formatted} (waived)` : formatted;
}

export function validateAdoptionDate({
  adoptionDate,
  surrenderDate,
  approvalDate,
  latestExpenseDate,
}) {
  const trimmed =
    typeof adoptionDate === "string" ? adoptionDate.trim() : "";

  if (!trimmed) {
    return { ok: false, error: "Please enter an adoption date." };
  }

  if (!isValidCalendarDate(trimmed)) {
    return {
      ok: false,
      error: "Adoption date must be a valid YYYY-MM-DD date.",
    };
  }

  const today = toDateString(new Date());
  if (today && trimmed > today) {
    return {
      ok: false,
      error: "Adoption date can't be in the future.",
    };
  }

  if (
    (surrenderDate && trimmed < surrenderDate) ||
    (approvalDate && trimmed < approvalDate) ||
    (latestExpenseDate && trimmed < latestExpenseDate)
  ) {
    return {
      ok: false,
      error:
        "Adoption date must be on or after the surrender date, application approval date, and latest expense date.",
    };
  }

  return { ok: true, adoptionDate: trimmed };
}

export function formatFeePreview(previewRow) {
  const adoptionFee = Number(previewRow.adoption_fee);
  const totalExpenses = Number(previewRow.total_expenses);
  const isFeeWaived = Boolean(previewRow.is_fee_waived);
  const chargedFee = isFeeWaived ? 0 : adoptionFee;
  const surrenderDate = toDateString(previewRow.surrender_date);
  const latestExpenseDate =
    toDateString(previewRow.latest_expense_date) ?? surrenderDate;

  return {
    dog_id: Number(previewRow.dog_id),
    name: previewRow.name,
    breeds: previewRow.breeds ?? null,
    surrender_date: surrenderDate,
    surrendered_by_partner_rescue: Boolean(
      previewRow.surrendered_by_partner_rescue
    ),
    latest_expense_date: latestExpenseDate,
    total_expenses: totalExpenses,
    adoption_fee: adoptionFee,
    is_fee_waived: isFeeWaived,
    charged_fee: chargedFee,
    display_fee: formatAdoptionFee(adoptionFee, isFeeWaived),
    is_adopted: Boolean(previewRow.is_adopted),
    is_adoptable: Boolean(previewRow.is_adoptable),
  };
}
