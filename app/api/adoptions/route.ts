import type { NextRequest } from "next/server";

import { getSession } from "@/lib/session";
import {
  getDogAdoptionPreview,
  getMostRecentApprovedUnusedApplication,
  recordAdoption,
  searchApprovedAdopters,
} from "@/lib/repositories/adoption-applications";
import { adoptionInputSchema, parseDogId } from "@/lib/validation";
import { formatAdoptionFee, formatFeePreview } from "./helpers";

const ADOPTION_ERROR_STATUS = new Map<string, number>([
  ["ADOPTION_INVALID_DATE", 400],
  ["ADOPTION_FEE_OVERFLOW", 400],
  ["DOG_NOT_FOUND", 404],
  ["ADOPTION_UNRECORDABLE", 409],
]);

async function requireExecutiveDirector(request: Request) {
  const session = await getSession(request);
  if (!session?.username) {
    return {
      error: Response.json({ error: "Not logged in" }, { status: 401 }),
    };
  }
  if (!session.is_executive_director) {
    return {
      error: Response.json(
        { error: "Executive Director only" },
        { status: 403 }
      ),
    };
  }
  return { session };
}

export async function GET(request: NextRequest) {
  const auth = await requireExecutiveDirector(request);
  if (auth.error) {
    return auth.error;
  }

  const searchParams = request.nextUrl.searchParams;
  const hasLastName = searchParams.has("lastName");
  const hasEmail = searchParams.has("email");
  const hasDogId = searchParams.has("dogId");

  if (!hasLastName && !hasEmail && !hasDogId) {
    return Response.json(
      { error: "Provide lastName, email, or dogId query parameter." },
      { status: 400 }
    );
  }

  try {
    if (hasLastName) {
      const lastName = (searchParams.get("lastName") ?? "").trim();
      if (!lastName) {
        return Response.json(
          { error: "Please enter a last name to search." },
          { status: 400 }
        );
      }

      const adopters = await searchApprovedAdopters(lastName);
      return Response.json({ adopters: adopters ?? [] });
    }

    const dogId = hasDogId
      ? parseDogId((searchParams.get("dogId") ?? "").trim())
      : null;
    if (hasDogId && !dogId) {
      return Response.json({ error: "Invalid dog ID." }, { status: 400 });
    }

    const email = hasEmail ? (searchParams.get("email") ?? "").trim() : "";
    if (hasEmail && !email) {
      return Response.json({ error: "Email is required." }, { status: 400 });
    }

    const [preview, application] = await Promise.all([
      dogId ? getDogAdoptionPreview(dogId) : Promise.resolve(null),
      hasEmail
        ? getMostRecentApprovedUnusedApplication(email)
        : Promise.resolve(null),
    ]);

    if (hasDogId && !preview) {
      return Response.json({ error: "Dog not found." }, { status: 404 });
    }
    if (hasEmail && !application) {
      return Response.json(
        { error: "No approved unused application found for this adopter." },
        { status: 404 }
      );
    }

    const dog = preview ? formatFeePreview(preview) : null;

    if (hasDogId && hasEmail) {
      return Response.json({ dog, application });
    }
    if (hasDogId) {
      return Response.json({ dog });
    }
    return Response.json({ application });
  } catch (error) {
    console.error("GET /api/adoptions failed:");
    return Response.json(
      { error: "Failed to load adoption details." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireExecutiveDirector(request);
  if (auth.error) {
    return auth.error;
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

  const parsed = adoptionInputSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const message = issue?.message ?? "Request body must be a JSON object.";
    const status =
      issue?.path[0] === "applicationDate" &&
      message === "This adoption can no longer be recorded."
        ? 409
        : 400;
    return Response.json({ error: message }, { status });
  }

  const {
    dogId,
    email,
    applicationDate: requestedAppDate,
    adoptionDate,
  } = parsed.data;

  try {
    const recorded = await recordAdoption({
      dogId,
      email,
      applicationDate: requestedAppDate || null,
      adoptionDate,
    });

    return Response.json(
      {
        ok: true,
        adoption: {
          ...recorded,
          displayFee: formatAdoptionFee(
            recorded.adoptionFee,
            recorded.isFeeWaived
          ),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const appError = error as { appCode?: string; message?: string };
    const status = appError?.appCode
      ? ADOPTION_ERROR_STATUS.get(appError.appCode)
      : undefined;

    if (status && appError.message) {
      return Response.json({ error: appError.message }, { status });
    }

    console.error("POST /api/adoptions failed:");
    return Response.json(
      { error: "Could not record the adoption. Please try again." },
      { status: 500 }
    );
  }
}
