const dogErrors = new Map([
  ["DOG_INVALID_INPUT", { status: 400 }],
  ["DOG_INVALID_BREED", { status: 400, patchMessage: "Invalid breed." }],
  ["DOG_INVALID_MANUFACTURER", { status: 400, patchMessage: "Invalid microchip manufacturer." }],
  ["DOG_MICROCHIP_FORBIDDEN", { status: 403 }],
  ["DOG_NOT_FOUND", { status: 404 }],
  ["DOG_SHELTER_FULL", { status: 409 }],
  ["DOG_ALREADY_ADOPTED", { status: 409 }],
  ["DOG_SEX_NOT_EDITABLE", { status: 409 }],
  ["DOG_ALTERATION_NOT_EDITABLE", { status: 409 }],
  ["DOG_BREED_NOT_EDITABLE", { status: 409 }],
  ["DOG_MICROCHIP_ALREADY_REGISTERED", { status: 409 }],
  ["DOG_ALREADY_HAS_MICROCHIP", { status: 409 }],
]);

/** @param {"POST" | "PATCH"} method */
export function dogErrorResponse(error, method) {
  const isPatch = method === "PATCH";
  const mapped = dogErrors.get(error?.appCode);
  if (mapped) {
    const message = isPatch && mapped.patchMessage ? mapped.patchMessage : error.message;
    return Response.json({ error: message }, { status: mapped.status });
  }

  const route = isPatch ? "PATCH /api/dogs/[dogId]" : "POST /api/dogs";
  console.error(`${route} failed:`);
  const message = isPatch ? "Internal server error." : "Failed to add dog.";
  return Response.json({ error: message }, { status: 500 });
}
