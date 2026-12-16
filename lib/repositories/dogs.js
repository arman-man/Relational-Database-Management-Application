import pool, { getCurrentDbDate } from "../db.js";
import { isValidCalendarDate } from "../validation.js";

function dogRepositoryError(message, appCode, ErrorType = Error) {
  return Object.assign(new ErrorType(message), { appCode });
}

function invalidDogInput(message, ErrorType = Error) {
  return dogRepositoryError(message, "DOG_INVALID_INPUT", ErrorType);
}

function duplicateMicrochipError() {
  return dogRepositoryError(
    "This microchip number is already registered.",
    "DOG_MICROCHIP_ALREADY_REGISTERED"
  );
}

function dogHasMicrochipError() {
  return dogRepositoryError(
    "This dog already has a microchip.",
    "DOG_ALREADY_HAS_MICROCHIP"
  );
}

export function dogConstraintError(error) {
  if (error?.code === "23503") {
    if (error.constraint === "fk_has_breed_breed_name_breed_breed_name") {
      return dogRepositoryError("Value Invalid!", "DOG_INVALID_BREED");
    }
    if (error.constraint === "fk_microchip_manufacturer_name_manufacturer_manufacturer_name") {
      return dogRepositoryError("Value Invalid!", "DOG_INVALID_MANUFACTURER");
    }
  }
  if (error?.code === "23505") {
    if (error.constraint === "microchip_pkey") return duplicateMicrochipError();
    if (error.constraint === "microchip_dog_id_key") return dogHasMicrochipError();
  }
  return error;
}

export async function countDogsInTnl(queryable = pool) {
  const result = await queryable.query(`
    SELECT COUNT(*) AS dog_count
    FROM dog AS d
    WHERE NOT EXISTS (
        SELECT 1
        FROM adopted_via AS av
        WHERE av.dog_id = d.dog_id
    );
  `);

  return Number(result.rows[0].dog_count);
}

export async function listDogs(adoptability = "All") {
  if (!["All", "Adoptable", "Not Adoptable"].includes(adoptability)) {
    throw invalidDogInput("Invalid adoptability filter.");
  }

  const result = await pool.query(`
    SELECT
        d.dog_id,
        d.name,
        d.sex,
        d.alteration_status,
        d.age_months,
        d.surrender_date,
        STRING_AGG(hb.breed_name, '/' ORDER BY hb.breed_name) AS breed,
        CASE
            WHEN d.alteration_status
                AND EXISTS (SELECT 1 FROM microchip m WHERE m.dog_id = d.dog_id)
            THEN 'Adoptable'
            ELSE 'Not Adoptable'
        END AS adoptability
    FROM dog AS d
    LEFT JOIN has_breed AS hb ON hb.dog_id = d.dog_id
    WHERE NOT EXISTS (SELECT 1 FROM adopted_via av WHERE av.dog_id = d.dog_id)
      AND (
        $1 = 'All'
        OR $1 = CASE
            WHEN d.alteration_status
                AND EXISTS (SELECT 1 FROM microchip m WHERE m.dog_id = d.dog_id)
            THEN 'Adoptable'
            ELSE 'Not Adoptable'
        END
      )
    GROUP BY d.dog_id
    ORDER BY d.surrender_date;
  `, [adoptability]);

  return result.rows.map(row => ({
    ...row,
    breeds: row.breed,
  }));
}

export async function listBreeds() {
  const result = await pool.query(`
    SELECT breed_name
    FROM breed
    ORDER BY breed_name ASC;
  `);

  return result.rows.map(row => row.breed_name);
}

export async function listManufacturers() {
  const result = await pool.query(`
    SELECT manufacturer_name
    FROM manufacturer
    ORDER BY manufacturer_name ASC;
  `);

  return result.rows.map(row => row.manufacturer_name);
}

export async function listExpenseCategories() {
  const result = await pool.query(`
    SELECT category_name
    FROM expense_category
    ORDER BY category_name ASC;
  `);

  return result.rows.map(row => row.category_name);
}

export async function getDogById(dogId, queryable = pool) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const result = await queryable.query(`
    SELECT
        dog_id,
        name,
        sex,
        alteration_status,
        age_months,
        description,
        TO_CHAR(surrender_date, 'YYYY-MM-DD') AS surrender_date,
        surrenderer_phone_number,
        surrendered_by_partner_rescue
    FROM dog
    WHERE dog_id = $1;
  `, [dogId]);

  return result.rows[0] ?? null;
}

export async function getDogBreeds(dogId, queryable = pool) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const result = await queryable.query(`
    SELECT STRING_AGG(breed_name, '/' ORDER BY breed_name) AS breed
    FROM has_breed
    WHERE dog_id = $1;
  `, [dogId]);

  return result.rows[0]?.breed ?? null;
}

export async function getMicrochip(dogId, queryable = pool) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const result = await queryable.query(`
    SELECT
        microchip_number,
        iso_compliant,
        manufacturer_name
    FROM microchip
    WHERE dog_id = $1;
  `, [dogId]);

  return result.rows[0] ?? null;
}

export async function checkDogAdoptability(dogId, queryable = pool) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const result = await queryable.query(`
    SELECT (
        d.alteration_status = TRUE
        AND EXISTS (SELECT 1 FROM microchip AS m WHERE m.dog_id = d.dog_id)
        AND NOT EXISTS (SELECT 1 FROM adopted_via AS av WHERE av.dog_id = d.dog_id)
    ) AS is_adoptable
    FROM dog AS d
    WHERE d.dog_id = $1;
  `, [dogId]);

  return result.rows[0]?.is_adoptable ?? null;
}

export async function getDogAdoptionState(dogId, queryable = pool) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const result = await queryable.query(`
    SELECT
        TO_CHAR(d.surrender_date, 'YYYY-MM-DD') AS surrender_date,
        TO_CHAR(av.adoption_date, 'YYYY-MM-DD') AS adoption_date
    FROM dog AS d
    LEFT JOIN adopted_via AS av
        ON d.dog_id = av.dog_id
    WHERE d.dog_id = $1;
  `, [dogId]);

  const row = result.rows[0];
  if (!row) return null;

  return {
    surrender_date: row.surrender_date,
    adoption_date: row.adoption_date,
    is_adopted: row.adoption_date !== null,
  };
}

export async function findMicrochipByNumber(microchipNumber, queryable = pool) {
  if (typeof microchipNumber !== "string" || !/^[0-9]{9,15}$/.test(microchipNumber.trim())) {
    throw new TypeError("Microchip number must be 9 to 15 digits.");
  }

  const result = await queryable.query(`
    SELECT COUNT(*) AS duplicate_count
    FROM microchip
    WHERE microchip_number = $1;
  `, [microchipNumber.trim()]);

  return Number(result.rows[0].duplicate_count) > 0;
}

export async function checkDuplicateExpense(dogId, vendorName, expenseDate, queryable = pool) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }
  if (typeof vendorName !== "string" || !vendorName.trim()) {
    throw new TypeError("vendorName must be a non-empty string");
  }
  if (typeof expenseDate !== "string" || !isValidCalendarDate(expenseDate.trim())) {
    throw new TypeError("expenseDate must be a valid YYYY-MM-DD date");
  }

  const result = await queryable.query(`
    SELECT COUNT(*) AS duplicate_count
    FROM expense
    WHERE dog_id = $1
    AND vendor_name = $2
    AND expense_date = $3;
  `, [dogId, vendorName.trim(), expenseDate.trim()]);

  return Number(result.rows[0].duplicate_count) > 0;
}

export async function getDogDetail(dogId, isExecutiveDirector = false) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const dog = await getDogById(dogId);
  if (!dog) {
    return null;
  }

  const [breed, microchip, isAdoptable, adoptionState] = await Promise.all([
    getDogBreeds(dogId),
    getMicrochip(dogId),
    checkDogAdoptability(dogId),
    getDogAdoptionState(dogId),
  ]);

  return {
    dog_id: dog.dog_id,
    name: dog.name,
    sex: dog.sex,
    alteration_status: dog.alteration_status,
    age_months: dog.age_months,
    description: dog.description,
    surrender_date: dog.surrender_date,
    surrendered_by_partner_rescue: dog.surrendered_by_partner_rescue,
    surrenderer_phone_number:
      dog.surrendered_by_partner_rescue || isExecutiveDirector
        ? dog.surrenderer_phone_number
        : null,
    breed,
    breeds: breed,
    microchip_number: microchip?.microchip_number ?? null,
    iso_compliant: microchip?.iso_compliant ?? null,
    manufacturer_name: microchip?.manufacturer_name ?? null,
    is_adopted: adoptionState?.is_adopted ?? false,
    adoptability: isAdoptable ? "Adoptable" : "Not Adoptable",
  };
}

export async function getDogExpenseTotals(dogId) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const [categoriesResult, totalResult] = await Promise.all([
    pool.query(`
      SELECT
          category_name,
          SUM(amount) AS category_total
      FROM expense
      WHERE dog_id = $1
      GROUP BY category_name
      ORDER BY category_name ASC;
    `, [dogId]),
    pool.query(`
      SELECT COALESCE(SUM(amount), 0) AS grand_total
      FROM expense
      WHERE dog_id = $1;
    `, [dogId]),
  ]);

  return {
    categories: categoriesResult.rows.map(({ category_name, category_total }) => ({
      category_name,
      category_total,
    })),
    grand_total: String(totalResult.rows[0]?.grand_total ?? "0"),
  };
}

export async function createDog(data, capacity = 15) {
  if (!data || typeof data !== "object") {
    throw invalidDogInput("Dog data is required", TypeError);
  }
  const {
    username,
    name,
    sex,
    alterationStatus,
    ageMonths,
    description = null,
    surrenderDate,
    surrendererPhoneNumber = null,
    partnerRescue,
    breeds,
    microchip = null,
  } = data;

  if (
    typeof username !== "string" || !username.trim() ||
    typeof name !== "string" || !name.trim() ||
    typeof sex !== "string" || !sex.trim() ||
    typeof alterationStatus !== "boolean" ||
    typeof partnerRescue !== "boolean" ||
    typeof surrenderDate !== "string" || !surrenderDate.trim()
  ) {
    throw invalidDogInput("Please fill in all required fields.");
  }

  if (!["Male", "Female", "Unknown"].includes(sex)) {
    throw invalidDogInput("Value Invalid!");
  }

  if (!isValidCalendarDate(surrenderDate)) {
    throw invalidDogInput(
      "Surrender date must be a valid YYYY-MM-DD date.",
      TypeError
    );
  }

  if (!Number.isInteger(ageMonths) || ageMonths < 0) {
    throw invalidDogInput(
      "Age must be a nonnegative whole number of months."
    );
  }

  if (!Array.isArray(breeds) || breeds.length === 0) {
    throw invalidDogInput("Please select at least one breed.");
  }

  if (breeds.some(b => typeof b !== "string" || !b.trim())) {
    throw invalidDogInput("Value Invalid!");
  }

  const normalizedBreeds = breeds.map(b => b.trim());

  if (new Set(normalizedBreeds).size !== normalizedBreeds.length) {
    throw invalidDogInput("Duplicate breeds are not allowed.");
  }

  if (
    normalizedBreeds.length > 1 &&
    (normalizedBreeds.includes("Unknown") ||
      normalizedBreeds.includes("Mixed"))
  ) {
    throw invalidDogInput(
      "Unknown or Mixed can't be combined with other breeds."
    );
  }

  if (
    (description !== null && typeof description !== "string") ||
    (surrendererPhoneNumber !== null && typeof surrendererPhoneNumber !== "string")
  ) {
    throw invalidDogInput("Value Invalid!");
  }

  if (name.trim().length > 100) {
    throw invalidDogInput("Name must be 100 characters or fewer.");
  }

  if (ageMonths > 2_147_483_647) {
    throw invalidDogInput("Age is too large.");
  }

  const phone = surrendererPhoneNumber?.trim() || null;
  const dogDescription = description?.trim() || null;

  if (phone !== null && phone.length > 25) {
    throw invalidDogInput("Phone number must be 25 characters or fewer.");
  }

  if (partnerRescue && !phone) {
    throw invalidDogInput(
      "Phone number is required for partner rescue surrenders."
    );
  }

  let normalizedChipNumber = null;
  let normalizedManufacturer = null;
  if (microchip !== null) {
    if (
      typeof microchip !== "object" ||
      typeof microchip.microchipNumber !== "string" ||
      typeof microchip.isoCompliant !== "boolean" ||
      typeof microchip.manufacturerName !== "string" ||
      !microchip.manufacturerName.trim()
    ) {
      throw invalidDogInput("Please fill in all microchip fields.");
    }

    normalizedChipNumber = microchip.microchipNumber.trim();
    if (!/^[0-9]{9,15}$/.test(normalizedChipNumber)) {
      throw invalidDogInput("Microchip number must be 9 to 15 digits.");
    }
    normalizedManufacturer = microchip.manufacturerName.trim();
  }

  if (!Number.isInteger(capacity) || capacity <= 0) {
    throw new Error("Invalid shelter capacity.");
  }

  const today = await getCurrentDbDate();
  if (surrenderDate > today) {
    throw invalidDogInput("Surrender date can't be in the future.");
  }

  if (microchip !== null) {
    const duplicate = await findMicrochipByNumber(normalizedChipNumber);
    if (duplicate) {
      throw duplicateMicrochipError();
    }
  }

  const currentCount = await countDogsInTnl();
  if (currentCount >= capacity) {
    throw dogRepositoryError("No shelter space available.", "DOG_SHELTER_FULL");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const dogResult = await client.query(`
      INSERT INTO dog (
          username,
          name,
          sex,
          alteration_status,
          age_months,
          description,
          surrender_date,
          surrenderer_phone_number,
          surrendered_by_partner_rescue
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING dog_id;
    `, [
      username.trim(),
      name.trim(),
      sex,
      alterationStatus,
      ageMonths,
      dogDescription,
      surrenderDate,
      phone,
      partnerRescue,
    ]);

    const dogId = dogResult.rows[0].dog_id;

    for (const breedName of normalizedBreeds) {
      await client.query(`
        INSERT INTO has_breed (
            breed_name, dog_id
        )
        VALUES ($1, $2);
      `, [breedName, dogId]);
    }

    if (microchip !== null) {
      await client.query(`
        INSERT INTO microchip (
            microchip_number,
            iso_compliant,
            dog_id,
            manufacturer_name
        )
        VALUES ($1, $2, $3, $4);
      `, [
        normalizedChipNumber,
        microchip.isoCompliant,
        dogId,
        normalizedManufacturer,
      ]);
    }

    await client.query("COMMIT");
    return dogId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw dogConstraintError(error);
  } finally {
    client.release();
  }
}

export async function updateDogSex(dogId, sex) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  if (!["Male", "Female"].includes(sex)) {
    throw invalidDogInput("Invalid sex");
  }

  const dog = await getDogById(dogId);
  if (!dog) {
    throw dogRepositoryError("Dog not found.", "DOG_NOT_FOUND");
  }

  if (dog.sex !== "Unknown") {
    throw dogRepositoryError(
      "Sex can only be changed when it is Unknown",
      "DOG_SEX_NOT_EDITABLE"
    );
  }

  const result = await pool.query(`
    UPDATE dog
    SET sex = $1
    WHERE dog_id = $2
    AND sex = 'Unknown';
  `, [sex, dogId]);

  if (result.rowCount === 0) {
    throw dogRepositoryError(
      "Sex can only be changed when it is Unknown",
      "DOG_SEX_NOT_EDITABLE"
    );
  }

  return true;
}

export async function setAlterationStatus(dogId) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  const dog = await getDogById(dogId);
  if (!dog) {
    throw dogRepositoryError("Dog not found.", "DOG_NOT_FOUND");
  }

  if (dog.alteration_status) {
    throw dogRepositoryError(
      "Alteration status has already been updated.",
      "DOG_ALTERATION_NOT_EDITABLE"
    );
  }

  const result = await pool.query(`
    UPDATE dog
    SET alteration_status = TRUE
    WHERE dog_id = $1
    AND alteration_status = FALSE;
  `, [dogId]);

  if (result.rowCount === 0) {
    throw dogRepositoryError(
      "Alteration status has already been updated.",
      "DOG_ALTERATION_NOT_EDITABLE"
    );
  }

  return true;
}

export async function replaceDogBreeds(dogId, breedNames) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  if (!Array.isArray(breedNames) || breedNames.length === 0) {
    throw invalidDogInput("Please select at least one breed");
  }

  if (breedNames.some(breed => typeof breed !== "string" || !breed.trim())) {
    throw invalidDogInput("Value Invalid!");
  }

  const breeds = breedNames.map(breed => breed.trim());

  if (new Set(breeds).size !== breeds.length) {
    throw invalidDogInput("Duplicate breeds are not allowed.");
  }

  if (
    breeds.length > 1 &&
    (breeds.includes("Unknown") || breeds.includes("Mixed"))
  ) {
    throw invalidDogInput(
      "Unknown or Mixed cannot be combined with other breeds"
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const dog = await getDogById(dogId, client);
    if (!dog) {
      throw dogRepositoryError("Dog not found.", "DOG_NOT_FOUND");
    }

    const editableResult = await client.query(`
      SELECT (
        COUNT(*) = 1
        AND BOOL_AND(breed_name IN ('Unknown', 'Mixed'))
      ) AS is_editable
      FROM has_breed
      WHERE dog_id = $1;
    `, [dogId]);

    if (!editableResult.rows[0].is_editable) {
      throw dogRepositoryError(
        "Breed can only be changed when it is Unknown or Mixed",
        "DOG_BREED_NOT_EDITABLE"
      );
    }

    await client.query(`
      DELETE FROM has_breed
      WHERE dog_id = $1;
    `, [dogId]);

    for (const breedName of breeds) {
      await client.query(`
        INSERT INTO has_breed (breed_name, dog_id)
        VALUES ($1, $2);
      `, [breedName, dogId]);
    }

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw dogConstraintError(error);
  } finally {
    client.release();
  }
}

export async function addMicrochip(dogId, microchip, hasMicrochipPermission = false) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  if (!hasMicrochipPermission) {
    throw dogRepositoryError(
      "Only volunteers with 2 or more years at TNL can add a microchip.",
      "DOG_MICROCHIP_FORBIDDEN"
    );
  }

  if (
    !microchip ||
    typeof microchip !== "object" ||
    typeof microchip.microchipNumber !== "string" ||
    !microchip.microchipNumber.trim() ||
    typeof microchip.isoCompliant !== "boolean" ||
    typeof microchip.manufacturerName !== "string" ||
    !microchip.manufacturerName.trim()
  ) {
    throw invalidDogInput("Please fill in all microchip fields.", TypeError);
  }

  const normalizedChipNumber = microchip.microchipNumber.trim();
  const normalizedManufacturer = microchip.manufacturerName.trim();

  if (!/^[0-9]{9,15}$/.test(normalizedChipNumber)) {
    throw invalidDogInput("Microchip number must be 9 to 15 digits.");
  }

  const dog = await getDogById(dogId);
  if (!dog) {
    throw dogRepositoryError("Dog not found.", "DOG_NOT_FOUND");
  }

  const existingChip = await getMicrochip(dogId);
  if (existingChip) {
    throw dogHasMicrochipError();
  }

  const duplicate = await findMicrochipByNumber(normalizedChipNumber);
  if (duplicate) {
    throw duplicateMicrochipError();
  }

  try {
    await pool.query(`
      INSERT INTO microchip (microchip_number, dog_id, iso_compliant, manufacturer_name)
      VALUES ($1, $2, $3, $4);
    `, [
      normalizedChipNumber,
      dogId,
      microchip.isoCompliant,
      normalizedManufacturer,
    ]);
    return {
      dog_id: dogId,
      microchip_number: normalizedChipNumber,
      iso_compliant: microchip.isoCompliant,
      manufacturer_name: normalizedManufacturer,
    };
  } catch (error) {
    throw dogConstraintError(error);
  }
}

export async function createExpense(dogId, expense, hasExpensePermission = false) {
  if (!Number.isInteger(dogId) || dogId <= 0) {
    throw new TypeError("dogId must be a positive integer");
  }

  if (!hasExpensePermission) {
    throw dogRepositoryError(
      "Only volunteers with 2 or more years at TNL can add expenses.",
      "DOG_EXPENSE_FORBIDDEN"
    );
  }

  if (!expense || typeof expense !== "object") {
    throw new TypeError("Expense data is required");
  }

  const { expenseDate, vendorName, amount, categoryName } = expense;

  if (
    typeof expenseDate !== "string" || !expenseDate.trim() ||
    typeof vendorName !== "string" || !vendorName.trim() ||
    typeof categoryName !== "string" || !categoryName.trim()
  ) {
    throw invalidDogInput("Please fill in all required fields.");
  }

  const normalizedExpenseDate = expenseDate.trim();
  const normalizedVendorName = vendorName.trim();
  const normalizedCategoryName = categoryName.trim();

  if (!isValidCalendarDate(normalizedExpenseDate)) {
    throw invalidDogInput(
      "Expense date must be a valid YYYY-MM-DD date.",
      TypeError
    );
  }

  if (normalizedVendorName.length > 100) {
    throw invalidDogInput("Vendor name must be 100 characters or fewer.");
  }

  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw invalidDogInput("Amount must be greater than 0.");
  }

  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(String(amount))) {
    throw invalidDogInput(
      "Amount must be greater than 0 and have at most two decimal places."
    );
  }

  if (amount > 99_999_999.99) {
    throw invalidDogInput("Amount must be less than $100,000,000.");
  }

  const dogState = await getDogAdoptionState(dogId);
  if (!dogState) {
    throw dogRepositoryError("Dog not found.", "DOG_NOT_FOUND");
  }

  if (normalizedExpenseDate < dogState.surrender_date) {
    throw invalidDogInput("Expense date can't be before the surrender date.");
  }

  const today = await getCurrentDbDate();
  if (normalizedExpenseDate > today) {
    throw invalidDogInput("Can't enter a future date.");
  }

  if (dogState.adoption_date !== null) {
    throw dogRepositoryError(
      "Expenses cannot be added after a dog has been adopted.",
      "DOG_ALREADY_ADOPTED"
    );
  }

  const isDuplicate = await checkDuplicateExpense(
    dogId,
    normalizedVendorName,
    normalizedExpenseDate
  );
  if (isDuplicate) {
    throw dogRepositoryError(
      "This expense is already recorded.",
      "DOG_EXPENSE_DUPLICATE"
    );
  }

  try {
    await pool.query(`
      INSERT INTO expense (dog_id, expense_date, vendor_name, amount, category_name)
      VALUES ($1, $2, $3, $4, $5);
    `, [
      dogId,
      normalizedExpenseDate,
      normalizedVendorName,
      amount,
      normalizedCategoryName,
    ]);
    return true;
  } catch (error) {
    if (error?.code === "23505" && error?.constraint === "expense_pkey") {
      throw Object.assign(
        dogRepositoryError(
          "This expense is already recorded.",
          "DOG_EXPENSE_DUPLICATE"
        ),
        { code: error.code, constraint: error.constraint }
      );
    }
    if (
      error?.code === "23503" &&
      error?.constraint === "fk_expense_category_name_expense_category_category_name"
    ) {
      throw Object.assign(
        dogRepositoryError(
          "Please select a valid expense category.",
          "DOG_INVALID_EXPENSE_CATEGORY"
        ),
        { code: error.code, constraint: error.constraint }
      );
    }
    if (error?.code === "22003") {
      throw invalidDogInput("Amount must be less than $100,000,000.");
    }
    if (error?.code === "22001") {
      throw invalidDogInput("Vendor name must be 100 characters or fewer.");
    }
    throw error;
  }
}
