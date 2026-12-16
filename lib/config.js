const rawCapacity = process.env.SHELTER_CAPACITY?.trim();
export const SHELTER_CAPACITY = rawCapacity ? Number(rawCapacity) : 15;

if (!Number.isInteger(SHELTER_CAPACITY) || SHELTER_CAPACITY <= 0) {
  throw new Error("SHELTER_CAPACITY must be a positive integer.");
}
