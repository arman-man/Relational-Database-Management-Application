// Offline review copy: database access is intentionally disabled.
// No database client is initialized and no environment credentials are read.
async function unavailable() {
  throw new Error("Database access is disabled in this archive.");
}

const pool = Object.freeze({ query: unavailable, connect: unavailable });

export async function getCurrentDbDate() {
  return unavailable();
}

export default pool;
