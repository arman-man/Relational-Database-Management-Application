import {
  recordApproval,
  recordRejection,
} from "@/lib/repositories/adoption-applications";
import { getSession } from "@/lib/session";
import { applicationReviewSchema } from "@/lib/validation";

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be JSON." },
      { status: 400 }
    );
  }

  const parsed = applicationReviewSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Email and application date are required.",
      },
      { status: 400 }
    );
  }

  const { email, applicationDate, decision } = parsed.data;

  try {
    if (decision === "approve") {
      await recordApproval(email, applicationDate);
    } else {
      await recordRejection(email, applicationDate);
    }
  } catch (error) {
    const appError = error as {
      appCode?: string;
      code?: string;
      message?: string;
    };

    if (appError?.appCode === "APPLICATION_ALREADY_REVIEWED") {
      return Response.json(
        { error: "This application has already been reviewed." },
        { status: 409 }
      );
    }
    if (appError?.appCode === "APPLICATION_NOT_FOUND") {
      return Response.json(
        { error: "Application not found." },
        { status: 404 }
      );
    }
    if (appError?.appCode === "APPLICATION_FUTURE_DATE") {
      return Response.json(
        {
          error:
            "This application is dated in the future and can't be reviewed yet.",
        },
        { status: 400 }
      );
    }
    if (appError?.code === "23503" || appError?.code === "22001") {
      return Response.json(
        { error: "Application not found." },
        { status: 404 }
      );
    }
    if (appError?.code === "23505") {
      return Response.json(
        { error: "This application has already been reviewed." },
        { status: 409 }
      );
    }
    if (appError?.code === "23514") {
      return Response.json(
        {
          error:
            "This application is dated in the future and can't be reviewed yet.",
        },
        { status: 400 }
      );
    }
    console.error("POST /api/adoption-applications/review failed:");
    return Response.json(
      { error: "Could not save the decision. Try again." },
      { status: 500 }
    );
  }

  return Response.json({ ok: true });
}
