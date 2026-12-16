import pool from "../db.js";

export async function lookupVolunteers(searchString) {
  if (typeof searchString !== "string") {
    throw new TypeError("searchString must be a string");
  }

  const trimmed = searchString.trim();
  if (trimmed === "") {
    throw new RangeError("Please enter a name to search.");
  }

  const result = await pool.query(
    `
    SELECT first_name, last_name, email, phone
    FROM "User" AS u
    WHERE NOT EXISTS (
        SELECT 1
        FROM executive_director AS ed
        WHERE ed.username = u.username
    )
    AND (
        u.first_name ILIKE '%' || $1 || '%'
        OR u.last_name ILIKE '%' || $1 || '%'
    )
    ORDER BY u.last_name ASC, u.first_name ASC;
    `,
    [trimmed.replace(/[\\%_]/g, "\\$&")]
  );

  return result.rows;
}

export async function getVolunteerAnniversariesReport(
  selectedMonth,
  selectedYear
) {
  const dateResult = await pool.query(`
    SELECT
      EXTRACT(MONTH FROM CURRENT_DATE)::integer AS current_month,
      EXTRACT(YEAR FROM CURRENT_DATE)::integer AS current_year;
  `);

  const { current_month: currentMonth, current_year: currentYear } =
    dateResult.rows[0];
  const years = [currentYear, currentYear - 1];

  const hasMonth =
    selectedMonth !== undefined &&
    selectedMonth !== null &&
    String(selectedMonth).trim() !== "";
  const hasYear =
    selectedYear !== undefined &&
    selectedYear !== null &&
    String(selectedYear).trim() !== "";

  const resolvedMonth = hasMonth ? Number(selectedMonth) : currentMonth;
  const resolvedYear = hasYear ? Number(selectedYear) : currentYear;

  const validMonth =
    Number.isInteger(resolvedMonth) &&
    resolvedMonth >= 1 &&
    resolvedMonth <= 12;
  const validYear =
    Number.isInteger(resolvedYear) && years.includes(resolvedYear);

  if (!validMonth) {
    return {
      month: null,
      year: validYear ? resolvedYear : currentYear,
      years,
      error: "Pick a month from the list.",
      volunteers: [],
    };
  }

  if (!validYear) {
    return {
      month: resolvedMonth,
      year: null,
      years,
      error: "Pick the current or previous year.",
      volunteers: [],
    };
  }

  const result = await pool.query(
    `
    SELECT first_name, last_name, email,
           CASE
               WHEN MOD(($1 - EXTRACT(YEAR FROM u.join_date))::integer, 5) = 0
               THEN 'Yes'
               ELSE 'No'
           END AS milestone
    FROM "User" AS u
    WHERE NOT EXISTS (
        SELECT 1
        FROM executive_director AS ed
        WHERE ed.username = u.username
    )
    AND EXTRACT(MONTH FROM u.join_date) = $2
    AND ($1 - EXTRACT(YEAR FROM u.join_date)) > 0
    ORDER BY u.last_name ASC, u.first_name ASC;
    `,
    [resolvedYear, resolvedMonth]
  );

  return {
    month: resolvedMonth,
    year: resolvedYear,
    years,
    error: null,
    volunteers: result.rows,
  };
}
