import { getSession } from "@/lib/session";
import { createExpense } from "@/lib/repositories/dogs";
import { expenseInputSchema, parseDogId } from "@/lib/validation";

const EXPENSE_ERROR_STATUS = new Map<string, number>([
  ["DOG_INVALID_INPUT", 400],
  ["DOG_INVALID_EXPENSE_CATEGORY", 400],
  ["DOG_EXPENSE_FORBIDDEN", 403],
  ["DOG_NOT_FOUND", 404],
  ["DOG_ALREADY_ADOPTED", 409],
  ["DOG_EXPENSE_DUPLICATE", 409],
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ dogId: string }> }
) {
  const session = await getSession(request);
  if (!session?.username) {
    return Response.json({ error: "Not logged in" }, { status: 401 });
  }

  if (!session.is_executive_director && !session.has_two_years) {
    return Response.json(
      {
        error: "Only volunteers with 2 or more years at TNL can add expenses.",
      },
      { status: 403 }
    );
  }

  const { dogId: rawDogId } = await params;
  const dogId = parseDogId(rawDogId);
  if (!dogId) {
    return Response.json({ error: "Invalid dog ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be JSON." },
      { status: 400 }
    );
  }

  const parsed = expenseInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Please fill in all required fields.",
      },
      { status: 400 }
    );
  }

  const { expenseDate, vendorName, categoryName, amount: parsedAmount } =
    parsed.data;

  try {
    await createExpense(
      dogId,
      {
        expenseDate,
        vendorName,
        amount: parsedAmount,
        categoryName,
      },
      Boolean(session.is_executive_director || session.has_two_years)
    );

    return Response.json(
      {
        ok: true,
        expense: {
          dogId,
          expenseDate,
          vendorName,
          amount: parsedAmount,
          categoryName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const appError = error as { appCode?: string; message?: string };
    const status = appError?.appCode
      ? EXPENSE_ERROR_STATUS.get(appError.appCode)
      : undefined;

    if (status && appError.message) {
      return Response.json({ error: appError.message }, { status });
    }

    console.error("POST /api/dogs/[dogId]/expenses failed:");
    return Response.json(
      { error: "Could not save the expense. Please try again." },
      { status: 500 }
    );
  }
}
