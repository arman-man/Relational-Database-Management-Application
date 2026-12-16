import { validateDate } from "../../../../lib/validation.js";

export const DRILL_DOWN_CONFIG = {
  direct_surrenders: {
    label: "Direct Surrenders",
    heading: "Direct Surrenders",
    description:
      "Dogs surrendered directly (not by a partner rescue) during the selected month, sorted by Dog ID ascending.",
    emptyMessage: "No direct surrenders recorded for this month.",
  },
  adopted_60_plus: {
    label: "60+ Days Adopted",
    heading: "Dogs adopted that spent 60 days or more in the TNL shelter",
    description:
      "Dogs adopted during the selected month who spent 60 or more days in TNL, sorted by Days in TNL descending, then Dog ID descending.",
    emptyMessage:
      "No dogs adopted with 60 or more days in TNL for this month.",
  },
  adoption_expenses: {
    label: "Adoption Expenses",
    heading: "Total expenses for dogs adopted",
    description:
      "Total recorded expenses across all dates for dogs adopted during the selected month, sorted by Dog ID ascending.",
    emptyMessage: "No adopted dogs recorded for this month.",
  },
};

export const DRILL_DOWN_TYPES = Object.keys(DRILL_DOWN_CONFIG);

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function pickParam(value) {
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0].trim() : "";
  }
  return typeof value === "string" ? value.trim() : "";
}

export function formatMonthLabel(dateStr) {
  const [year, month] = dateStr.split("-").map(Number);
  return monthFormatter.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatYesNo(value) {
  return value ? "Yes" : "No";
}

export function formatIsoCompliant(microchipNumber, isoCompliant) {
  if (!microchipNumber) {
    return "—";
  }
  return isoCompliant ? "ISO-compliant" : "Non-ISO-compliant";
}

export function formatCurrency(value) {
  return currencyFormatter.format(Number(value));
}

export function parseDrillDownParams(rawParams) {
  const monthStart =
    pickParam(rawParams?.monthStart) || pickParam(rawParams?.month);
  const nextMonthStart =
    pickParam(rawParams?.nextMonthStart) || pickParam(rawParams?.nextMonth);
  const type = pickParam(rawParams?.type);

  if (!monthStart || !nextMonthStart || !type) {
    return {
      ok: false,
      error:
        "Missing required query parameters. Please open this page by selecting a metric from the Dog Rescue Report.",
    };
  }

  if (!Object.hasOwn(DRILL_DOWN_CONFIG, type)) {
    return {
      ok: false,
      error: `Invalid drill-down type "${type}".`,
    };
  }

  try {
    validateDate(monthStart);
    validateDate(nextMonthStart);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Invalid date range provided.",
    };
  }

  if (monthStart >= nextMonthStart) {
    return {
      ok: false,
      error: "Selected month start must be earlier than next month start.",
    };
  }

  return {
    ok: true,
    monthStart,
    nextMonthStart,
    type,
    monthLabel: formatMonthLabel(monthStart),
  };
}
