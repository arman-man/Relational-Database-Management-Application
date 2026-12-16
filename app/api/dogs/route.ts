
import {
  listDogs,
  createDog,
} from "../../../lib/repositories/dogs.js";

import { SHELTER_CAPACITY } from "../../../lib/config.js";
import { dogErrorResponse } from "../../../lib/util/dog-api-errors.js";
import { getSession } from "../../../lib/session";

export async function GET(request: Request) {
  const session = await getSession(request);

  if (!session?.username) {
    return Response.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const adoptability = searchParams.get("adoptability") ?? "All";

  if (!["All", "Adoptable", "Not Adoptable"].includes(adoptability)) {
    return Response.json(
      { error: "Invalid adoptability filter." },
      { status: 400 }
    );
  }

  try {
    const dogs = await listDogs(adoptability);
    return Response.json(dogs, { status: 200 });
  } catch (error) {
    console.error("GET /api/dogs failed:");

    return Response.json(
      { error: "Failed to retrieve dogs." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getSession(request);

  if (!session?.username) {
    return Response.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const username = session.username;

  let data: unknown;

  try {
    data = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    return Response.json(
      { error: "Invalid dog data." },
      { status: 400 }
    );
  }

  const dogData = {
    ...data,
    username,
  };

  try {
    const dogId = await createDog(
      dogData,
      SHELTER_CAPACITY
    );

    return Response.json(
      {
        message: "Dog added successfully.",
        dog_id: dogId,
      },
      { status: 201 }
    );
  } catch (error) {
    return dogErrorResponse(error, "POST");
  }
}
