import { z } from "zod";

const MAX_INT32 = 2_147_483_647;

export const dateStringSchema = z.iso
  .date()
  .refine((value) => !value.startsWith("0000-"), "Invalid calendar date");

export const positiveInt32Schema = z.union([
  z.int().min(1).max(MAX_INT32),
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.int().min(1).max(MAX_INT32)),
]);

export function isValidCalendarDate(value) {
  return dateStringSchema.safeParse(value).success;
}

export function validateDate(date) {
  if (typeof date !== "string") {
    throw new TypeError("Date must be a string");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Date must use YYYY-MM-DD format");
  }
  const parsed = dateStringSchema.safeParse(date);
  if (!parsed.success) {
    throw new Error("Invalid calendar date");
  }
  return parsed.data;
}

export function toDateString(value) {
  if (!value) {
    return null;
  }
  if (typeof value === "string") {
    return value.slice(0, 10);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = String(value.getFullYear()).padStart(4, "0");
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return null;
}

export function parseDogId(value) {
  const result = positiveInt32Schema.safeParse(value);
  return result.success ? result.data : null;
}

function requiredString(message) {
  return z
    .string({ error: message })
    .transform((value) => value.trim())
    .pipe(z.string().min(1, { error: message }).max(512));
}

function requiredNumericString(message) {
  return z
    .union([z.number(), z.string()], { error: message })
    .transform((value) =>
      typeof value === "number" ? String(value) : value.trim()
    )
    .pipe(z.string().min(1, { error: message }).max(512));
}

const REQUIRED_FIELDS_ERROR = "Please fill in all required fields.";

export const expenseInputSchema = z
  .object(
    {
      expenseDate: requiredString(REQUIRED_FIELDS_ERROR),
      vendorName: requiredString(REQUIRED_FIELDS_ERROR),
      categoryName: requiredString(REQUIRED_FIELDS_ERROR),
      amount: requiredNumericString(REQUIRED_FIELDS_ERROR),
    },
    { error: REQUIRED_FIELDS_ERROR }
  )
  .superRefine((data, ctx) => {
    const numericAmount = Number(data.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: "Amount must be greater than 0.",
      });
      return;
    }
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(data.amount)) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message:
          "Amount must be greater than 0 and have at most two decimal places.",
      });
    }
  })
  .transform((data) => ({
    expenseDate: data.expenseDate,
    vendorName: data.vendorName,
    categoryName: data.categoryName,
    amount: Number(data.amount),
  }));

export const applicationInputSchema = z
  .object(
    {
      email: requiredString(REQUIRED_FIELDS_ERROR),
      firstName: requiredString(REQUIRED_FIELDS_ERROR),
      lastName: requiredString(REQUIRED_FIELDS_ERROR),
      streetAddress: requiredString(REQUIRED_FIELDS_ERROR),
      city: requiredString(REQUIRED_FIELDS_ERROR),
      state: requiredString(REQUIRED_FIELDS_ERROR),
      zipCode: requiredString(REQUIRED_FIELDS_ERROR),
      phone: requiredString(REQUIRED_FIELDS_ERROR),
      familySize: requiredNumericString(REQUIRED_FIELDS_ERROR),
      applicationDate: requiredString(REQUIRED_FIELDS_ERROR),
    },
    { error: REQUIRED_FIELDS_ERROR }
  )
  .superRefine((data, ctx) => {
    if (!z.email().safeParse(data.email).success) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Please enter a valid email address.",
      });
      return;
    }
    if (!positiveInt32Schema.safeParse(data.familySize).success) {
      ctx.addIssue({
        code: "custom",
        path: ["familySize"],
        message: "Family size must be a whole number greater than 0.",
      });
      return;
    }
    if (!isValidCalendarDate(data.applicationDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["applicationDate"],
        message: "Application date must be a real date in YYYY-MM-DD format.",
      });
    }
  })
  .transform((data) => ({
    ...data,
    familySize: Number(data.familySize),
  }));

const REVIEW_REQUIRED_ERROR = "Email and application date are required.";

export const applicationReviewSchema = z
  .object(
    {
      email: requiredString(REVIEW_REQUIRED_ERROR),
      applicationDate: requiredString(REVIEW_REQUIRED_ERROR),
      decision: z
        .string({ error: "Decision must be approve or reject." })
        .transform((value) => value.trim())
        .pipe(
          z.enum(["approve", "reject"], {
            error: "Decision must be approve or reject.",
          })
        ),
    },
    { error: REVIEW_REQUIRED_ERROR }
  )
  .superRefine((data, ctx) => {
    if (!isValidCalendarDate(data.applicationDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["applicationDate"],
        message: "Application date must be a real date in YYYY-MM-DD format.",
      });
    }
  });

const trimmedDogIdSchema = z.union(
  [
    z.int().min(1).max(MAX_INT32),
    z
      .string()
      .transform((value) => value.trim())
      .pipe(positiveInt32Schema),
  ],
  { error: "Invalid dog ID." }
);

export const adoptionInputSchema = z.object(
  {
    dogId: trimmedDogIdSchema,
    email: requiredString("Adopter email is required."),
    applicationDate: z
      .string({ error: "Invalid application date." })
      .nullish()
      .transform((value) => {
        if (typeof value !== "string") {
          return null;
        }
        const trimmed = value.trim();
        return trimmed || null;
      })
      .refine((value) => value === null || isValidCalendarDate(value), {
        error: "This adoption can no longer be recorded.",
      }),
    adoptionDate: requiredString("Please enter an adoption date.").refine(
      isValidCalendarDate,
      { error: "Adoption date must be a valid YYYY-MM-DD date." }
    ),
  },
  { error: "Request body must be a JSON object." }
);
