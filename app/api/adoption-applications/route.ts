import {
  createAdopterAndApplication,
  listPendingApplications,
} from "@/lib/repositories/adoption-applications";
import { getSession } from "@/lib/session";
import { applicationInputSchema } from "@/lib/validation";

const APPLICATION_ERROR_STATUS = new Map<string, number>([
  ["APPLICATION_FUTURE_DATE", 400],
  ["ADOPTER_DETAILS_MISMATCH", 409],
  ["APPLICATION_DUPLICATE", 409],
]);

export async function GET(request: Request) {
  const session = await getSession(request);
  if (!session?.username) {
    return Response.json({ error: "Not logged in" }, { status: 401 });
  }
  if (!session.is_executive_director) {
    return Response.json(
      { error: "Executive Director only" },
      { status: 403 }
    );
  }

  try {
    const applications = await listPendingApplications();
    return Response.json(applications);
  } catch (error) {
    console.error("GET /api/adoption-applications failed:");
    return Response.json(
      { error: "Failed to retrieve pending applications." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getSession(request);
  if (!session?.username) {
    return Response.json({ error: "Not logged in" }, { status: 401 });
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

  const parsed = applicationInputSchema.safeParse(body);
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

  const {
    email,
    firstName,
    lastName,
    streetAddress,
    city,
    state,
    zipCode,
    phone,
    familySize: familySizeNum,
    applicationDate,
  } = parsed.data;

  try {
    await createAdopterAndApplication(
      email,
      phone,
      firstName,
      lastName,
      familySizeNum,
      streetAddress,
      city,
      state,
      zipCode,
      applicationDate
    );
  } catch (error) {
    const appError = error as {
      appCode?: string;
      code?: string;
      message?: string;
    };
    const status = appError?.appCode
      ? APPLICATION_ERROR_STATUS.get(appError.appCode)
      : undefined;

    if (status && appError.message) {
      return Response.json({ error: appError.message }, { status });
    }
    if (appError?.code === "23505") {
      return Response.json(
        {
          error:
            "This adopter has already submitted an application on this date.",
        },
        { status: 409 }
      );
    }
    if (appError?.code === "22001" || appError?.code === "22003") {
      return Response.json(
        { error: "One or more fields are too long." },
        { status: 400 }
      );
    }
    console.error("POST /api/adoption-applications failed:");
    return Response.json(
      { error: "Could not save the application. Try again." },
      { status: 500 }
    );
  }

  return Response.json({ ok: true }, { status: 201 });
}
