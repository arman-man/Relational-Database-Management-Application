import pool, { getCurrentDbDate } from "../db.js";
import { validateDate } from "../validation.js";
import {
  checkDogAdoptability,
  getDogAdoptionState,
  getDogBreeds,
} from "./dogs.js";

function adoptionError(message, appCode, extra = {}) {
  return Object.assign(new Error(message), { appCode, ...extra });
}

export async function findAdopterByEmail(email, queryable = pool) {
  const result = await queryable.query(
    `
    SELECT
        email,
        first_name,
        last_name,
        street_address,
        city,
        state,
        zip_code,
        phone,
        family_size
    FROM adopter
    WHERE email = $1;
    `,
    [email]
  );

  return result.rows[0] ?? null;
}

export async function countApplicationsOnDate(
  email,
  applicationDate,
  queryable = pool
) {
  const validDate = validateDate(applicationDate);
  const result = await queryable.query(
    `
    SELECT COUNT(*) AS duplicate_count
    FROM adoption_application
    WHERE email = $1
      AND application_date = $2;
    `,
    [email, validDate]
  );

  return Number(result.rows[0].duplicate_count);
}

export async function createAdopterAndApplication(
  email,
  phone,
  firstName,
  lastName,
  familySize,
  streetAddress,
  city,
  state,
  zipCode,
  applicationDate
) {
  const validDate = validateDate(applicationDate);

  const today = await getCurrentDbDate();
  if (validDate > today) {
    throw adoptionError(
      "Application date can't be in the future.",
      "APPLICATION_FUTURE_DATE"
    );
  }

  const existingAdopter = await findAdopterByEmail(email);
  if (existingAdopter) {
    const detailsMatch =
      existingAdopter.first_name === firstName &&
      existingAdopter.last_name === lastName &&
      existingAdopter.street_address === streetAddress &&
      existingAdopter.city === city &&
      existingAdopter.state === state &&
      existingAdopter.zip_code === zipCode &&
      existingAdopter.phone === phone &&
      Number(existingAdopter.family_size) === Number(familySize);

    if (!detailsMatch) {
      throw adoptionError(
        "This email is already registered to an adopter with different information.",
        "ADOPTER_DETAILS_MISMATCH"
      );
    }
  }

  const duplicateCount = await countApplicationsOnDate(email, validDate);
  if (duplicateCount > 0) {
    throw adoptionError(
      "This adopter has already submitted an application on this date.",
      "APPLICATION_DUPLICATE"
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (!existingAdopter) {
      await client.query(
        `
        INSERT INTO adopter (
            email,
            phone,
            first_name,
            last_name,
            family_size,
            street_address,
            city,
            state,
            zip_code
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);
        `,
        [
          email,
          phone,
          firstName,
          lastName,
          familySize,
          streetAddress,
          city,
          state,
          zipCode,
        ]
      );
    }

    await client.query(
      `
      INSERT INTO adoption_application (
          email,
          application_date
      )
      VALUES ($1, $2);
      `,
      [email, validDate]
    );

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    if (error?.code === "23505") {
      if (error.constraint === "adoption_application_pkey") {
        throw adoptionError(
          "This adopter has already submitted an application on this date.",
          "APPLICATION_DUPLICATE",
          { code: error.code, constraint: error.constraint }
        );
      }
      if (error.constraint === "adopter_pkey") {
        throw adoptionError(
          "This email is already registered to an adopter with different information.",
          "ADOPTER_DETAILS_MISMATCH",
          { code: error.code, constraint: error.constraint }
        );
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function listPendingApplications() {
  const result = await pool.query(
    `
    SELECT
        adpt_app.email,
        TO_CHAR(adpt_app.application_date, 'YYYY-MM-DD') AS application_date,
        adpt.first_name,
        adpt.last_name,
        adpt.street_address,
        adpt.city,
        adpt.state,
        adpt.zip_code,
        adpt.phone,
        adpt.family_size
    FROM adoption_application AS adpt_app
    JOIN adopter AS adpt
        ON adpt_app.email = adpt.email
    WHERE NOT EXISTS (
        SELECT 1
        FROM approved_application AS appr
        WHERE appr.email = adpt_app.email
          AND appr.application_date = adpt_app.application_date
    )
    AND NOT EXISTS (
        SELECT 1
        FROM rejected_application AS rej
        WHERE rej.email = adpt_app.email
          AND rej.application_date = adpt_app.application_date
    )
    ORDER BY adpt_app.application_date ASC;
    `
  );

  return result.rows;
}

export async function isApplicationReviewed(email, applicationDate) {
  const validDate = validateDate(applicationDate);
  const result = await pool.query(
    `
    SELECT (
        EXISTS (SELECT 1 FROM approved_application WHERE email = $1 AND application_date = $2)
        OR EXISTS (SELECT 1 FROM rejected_application WHERE email = $1 AND application_date = $2)
    ) AS is_already_reviewed;
    `,
    [email, validDate]
  );

  return Boolean(result.rows[0]?.is_already_reviewed);
}

async function recordApplicationDecision(email, applicationDate, decision) {
  const validDate = validateDate(applicationDate);

  const alreadyReviewed = await isApplicationReviewed(email, validDate);
  if (alreadyReviewed) {
    throw adoptionError(
      "This application has already been reviewed.",
      "APPLICATION_ALREADY_REVIEWED"
    );
  }

  try {
    if (decision === "approve") {
      await pool.query(
        `
        INSERT INTO approved_application (email, application_date, approval_date)
        VALUES ($1, $2, CURRENT_DATE);
        `,
        [email, validDate]
      );
    } else {
      await pool.query(
        `
        INSERT INTO rejected_application (email, application_date, rejection_date)
        VALUES ($1, $2, CURRENT_DATE);
        `,
        [email, validDate]
      );
    }
  } catch (error) {
    if (error?.code === "23505") {
      throw adoptionError(
        "This application has already been reviewed.",
        "APPLICATION_ALREADY_REVIEWED",
        { code: error.code, constraint: error.constraint }
      );
    }
    if (error?.code === "23503") {
      throw adoptionError("Application not found.", "APPLICATION_NOT_FOUND", {
        code: error.code,
        constraint: error.constraint,
      });
    }
    if (error?.code === "23514") {
      throw adoptionError(
        "This application is dated in the future and can't be reviewed yet.",
        "APPLICATION_FUTURE_DATE",
        { code: error.code, constraint: error.constraint }
      );
    }
    throw error;
  }

  return true;
}

export async function recordApproval(email, applicationDate) {
  return recordApplicationDecision(email, applicationDate, "approve");
}

export async function recordRejection(email, applicationDate) {
  return recordApplicationDecision(email, applicationDate, "reject");
}

export async function searchApprovedAdopters(lastNameSearch) {
  const escaped = String(lastNameSearch).replace(/[\\%_]/g, "\\$&");
  const result = await pool.query(
    `
    SELECT DISTINCT
        adpt.last_name,
        adpt.first_name,
        adpt.street_address,
        adpt.city,
        adpt.state,
        adpt.zip_code,
        adpt.phone,
        adpt.email,
        adpt.family_size
    FROM adopter AS adpt
    JOIN approved_application AS appr_app
        ON appr_app.email = adpt.email
    WHERE adpt.last_name ILIKE '%' || $1 || '%'
      AND NOT EXISTS (
          SELECT 1
          FROM adopted_via AS av
          WHERE av.email = appr_app.email
            AND av.application_date = appr_app.application_date
      )
    ORDER BY adpt.last_name ASC, adpt.first_name ASC, adpt.email ASC;
    `,
    [escaped]
  );

  return result.rows ?? [];
}

export async function getMostRecentApprovedUnusedApplication(email) {
  const result = await pool.query(
    `
    SELECT
        appr_app.email,
        TO_CHAR(appr_app.application_date, 'YYYY-MM-DD') AS application_date,
        TO_CHAR(appr_app.approval_date, 'YYYY-MM-DD') AS approval_date,
        adpt.first_name,
        adpt.last_name,
        adpt.street_address,
        adpt.city,
        adpt.state,
        adpt.zip_code,
        adpt.phone,
        adpt.family_size
    FROM approved_application AS appr_app
    JOIN adopter AS adpt
        ON appr_app.email = adpt.email
    WHERE appr_app.email = $1
      AND NOT EXISTS (
          SELECT 1
          FROM adopted_via AS av
          WHERE av.email = appr_app.email
            AND av.application_date = appr_app.application_date
      )
    ORDER BY appr_app.approval_date DESC, appr_app.application_date DESC
    LIMIT 1;
    `,
    [email]
  );

  return result.rows[0] ?? null;
}

export async function getAdoptionFeeInputs(dogId) {
  const result = await pool.query(
    `
    SELECT
        d.dog_id,
        d.name,
        TO_CHAR(d.surrender_date, 'YYYY-MM-DD') AS surrender_date,
        d.surrendered_by_partner_rescue,
        TO_CHAR(COALESCE(MAX(e.expense_date), d.surrender_date), 'YYYY-MM-DD') AS latest_expense_date,
        COALESCE(SUM(e.amount), 0) AS total_expenses,
        CASE
            WHEN d.surrendered_by_partner_rescue THEN ROUND(COALESCE(SUM(e.amount), 0) * 0.10, 2)
            ELSE ROUND(COALESCE(SUM(e.amount), 0) * 1.25, 2)
        END AS adoption_fee,
        CASE
            WHEN EXISTS (
                SELECT 1
                FROM has_breed AS hb
                WHERE hb.dog_id = d.dog_id
                  AND hb.breed_name = 'Beagle'
            ) AND LOWER(d.name) IN ('porthos', 'snoopy', 'underdog')
            THEN TRUE
            ELSE FALSE
        END AS is_fee_waived
    FROM dog AS d
    LEFT JOIN expense AS e
        ON d.dog_id = e.dog_id
    WHERE d.dog_id = $1
    GROUP BY d.dog_id;
    `,
    [dogId]
  );

  return result.rows[0] ?? null;
}

export async function getDogAdoptionPreview(dogId) {
  const feeRow = await getAdoptionFeeInputs(dogId);
  if (!feeRow) {
    return null;
  }

  const [breeds, isAdoptable, adoptionState] = await Promise.all([
    getDogBreeds(dogId),
    checkDogAdoptability(dogId),
    getDogAdoptionState(dogId),
  ]);

  return {
    ...feeRow,
    breeds,
    is_adopted: adoptionState?.is_adopted ?? false,
    is_adoptable: Boolean(isAdoptable),
  };
}

export async function verifyAdoptionEligibility(dogId, email, applicationDate) {
  const validDate = validateDate(applicationDate);
  const result = await pool.query(
    `
    SELECT
        EXISTS (SELECT 1 FROM adopted_via WHERE dog_id = $1) AS dog_already_adopted,
        EXISTS (SELECT 1 FROM adopted_via WHERE email = $2 AND application_date = $3) AS application_already_used,
        (
            d.alteration_status = TRUE
            AND EXISTS (SELECT 1 FROM microchip AS m WHERE m.dog_id = d.dog_id)
        ) AS dog_is_adoptable
    FROM dog AS d
    WHERE d.dog_id = $1;
    `,
    [dogId, email, validDate]
  );

  return result.rows[0] ?? null;
}

export async function recordAdoption({
  dogId,
  email,
  applicationDate,
  adoptionDate,
}) {
  const validAdoptionDate = validateDate(adoptionDate);
  const validRequestedAppDate = applicationDate
    ? validateDate(applicationDate)
    : null;

  const [feeInfo, app] = await Promise.all([
    getAdoptionFeeInputs(dogId),
    getMostRecentApprovedUnusedApplication(email),
  ]);

  if (!feeInfo) {
    throw adoptionError("Dog not found.", "DOG_NOT_FOUND");
  }

  if (
    !app ||
    (validRequestedAppDate && validRequestedAppDate !== app.application_date)
  ) {
    throw adoptionError(
      "This adoption can no longer be recorded.",
      "ADOPTION_UNRECORDABLE"
    );
  }

  const verification = await verifyAdoptionEligibility(
    dogId,
    app.email,
    app.application_date
  );
  if (!verification) {
    throw adoptionError("Dog not found.", "DOG_NOT_FOUND");
  }

  if (
    verification.dog_already_adopted ||
    verification.application_already_used ||
    !verification.dog_is_adoptable
  ) {
    throw adoptionError(
      "This adoption can no longer be recorded.",
      "ADOPTION_UNRECORDABLE"
    );
  }

  const today = await getCurrentDbDate();
  if (validAdoptionDate > today) {
    throw adoptionError(
      "Adoption date can't be in the future.",
      "ADOPTION_INVALID_DATE"
    );
  }

  if (
    validAdoptionDate < feeInfo.surrender_date ||
    validAdoptionDate < app.approval_date ||
    validAdoptionDate < feeInfo.latest_expense_date
  ) {
    throw adoptionError(
      "Adoption date must be on or after the surrender date, application approval date, and latest expense date.",
      "ADOPTION_INVALID_DATE"
    );
  }

  try {
    await pool.query(
      `
      INSERT INTO adopted_via (
          dog_id,
          email,
          application_date,
          adoption_date,
          adoption_fee
      )
      VALUES ($1, $2, $3, $4, $5);
      `,
      [
        dogId,
        app.email,
        app.application_date,
        validAdoptionDate,
        feeInfo.adoption_fee,
      ]
    );
  } catch (error) {
    if (error?.code === "23505" || error?.code === "23503") {
      throw adoptionError(
        "This adoption can no longer be recorded.",
        "ADOPTION_UNRECORDABLE",
        { code: error.code, constraint: error.constraint }
      );
    }
    if (error?.code === "22003") {
      throw adoptionError(
        "The adoption fee is too large to record.",
        "ADOPTION_FEE_OVERFLOW",
        { code: error.code }
      );
    }
    throw error;
  }

  return {
    dogId,
    dogName: feeInfo.name,
    email: app.email,
    applicationDate: app.application_date,
    adoptionDate: validAdoptionDate,
    adoptionFee: Number(feeInfo.adoption_fee),
    isFeeWaived: Boolean(feeInfo.is_fee_waived),
  };
}
