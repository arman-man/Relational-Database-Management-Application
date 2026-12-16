import {
  getDogDetail,
  updateDogSex,
  replaceDogBreeds,
  setAlterationStatus,
  addMicrochip,
} from "@/lib/repositories/dogs";

import { getSession } from "@/lib/session";
import { dogErrorResponse } from "@/lib/util/dog-api-errors.js";
import { parseDogId } from "@/lib/validation";

type DogRouteContext = {
  params: Promise<{ dogId: string }>;
};

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET(request: Request, { params }: DogRouteContext) {
  const session = await getSession(request);

  if (!session?.username) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { dogId: rawDogId } = await params;
  const dogId = parseDogId(rawDogId);

  if (dogId === null) {
    return Response.json({ error: "Invalid dog ID." }, { status: 400 });
  }

  try {
    const dog = await getDogDetail(dogId, session.is_executive_director);

    if (!dog) {
      return Response.json({ error: "Dog not found." }, { status: 404 });
    }

    return Response.json(dog);
  } catch (error) {
    console.error("Error retrieving dog:");
    return Response.json({ error: "Internal server error." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: DogRouteContext) {
  const session = await getSession(request);

  if (!session?.username) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const canAddMicrochip = Boolean(
    session.is_executive_director || session.has_two_years
  );

  const { dogId: rawDogId } = await params;
  const dogId = parseDogId(rawDogId);

  if (dogId === null) {
    return Response.json({ error: "Invalid dog ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!isJsonObject(body)) {
    return Response.json(
      { error: "Request body must be an object." },
      { status: 400 }
    );
  }

  try {
    switch (body.action) {
      case "updateSex": {
        await updateDogSex(dogId, body.sex);
        return Response.json({ dog_id: dogId, sex: body.sex });
      }

      case "updateBreed": {
        await replaceDogBreeds(dogId, body.breedNames);
        return Response.json({ dog_id: dogId });
      }

      case "setAlterationStatus": {
        await setAlterationStatus(dogId);
        return Response.json({ dog_id: dogId, alteration_status: true });
      }

      case "addMicrochip": {
        const result = await addMicrochip(dogId, body.microchip, canAddMicrochip);
        return Response.json(result);
      }

      default:
        return Response.json(
          { error: "Unknown update action." },
          { status: 400 }
        );
    }
  } catch (error) {
    return dogErrorResponse(error, "PATCH");
  }
}
