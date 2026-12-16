import pool from "../db.js";
import { validateDate } from "../validation.js";


/**
 * Creates an Dog Rescue Report
 * 
 * @returns {Promise<object> | 0} Newly generated Dog Rescue report, 0 if no records found
 */
export async function getDogRescueReport(){
    const result = await pool.query(
    `
    WITH months AS (
        SELECT generate_series(
            DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '6 months',
            DATE_TRUNC('month', CURRENT_DATE),
            INTERVAL '1 month'
        )::date AS report_month
    ),
    monthly_surrenders AS (
        SELECT
            DATE_TRUNC('month', d.surrender_date)::date AS report_month,
            COUNT(*) AS direct_surrenders
        FROM dog AS d
        WHERE d.surrendered_by_partner_rescue = FALSE
        AND d.surrender_date <= CURRENT_DATE
        AND d.surrender_date >= (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '6 months')::date
        GROUP BY DATE_TRUNC('month', d.surrender_date)::date
    ),
    monthly_adoptions_60_plus AS (
        SELECT
            DATE_TRUNC('month', av.adoption_date)::date AS report_month,
            COUNT(*) AS adopted_60_plus
        FROM adopted_via AS av
        JOIN dog AS d ON av.dog_id = d.dog_id
        WHERE av.adoption_date <= CURRENT_DATE
        AND av.adoption_date >= (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '6 months')::date
        AND (av.adoption_date - d.surrender_date + 1) >= 60
        GROUP BY DATE_TRUNC('month', av.adoption_date)::date
    ),
    monthly_adoption_expenses AS (
        SELECT
            DATE_TRUNC('month', av.adoption_date)::date AS report_month,
            COALESCE(SUM(e.amount), 0.00) AS adoption_expenses
        FROM adopted_via AS av
        LEFT JOIN expense AS e ON av.dog_id = e.dog_id
        WHERE av.adoption_date <= CURRENT_DATE
        AND av.adoption_date >= (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '6 months')::date
        GROUP BY DATE_TRUNC('month', av.adoption_date)::date
    )
    SELECT
        TO_CHAR(m.report_month, 'FMMonth YYYY') AS month_name,
        TO_CHAR(m.report_month, 'YYYY-MM-DD') AS month_start,
        TO_CHAR((m.report_month + INTERVAL '1 month')::date, 'YYYY-MM-DD') AS next_month_start,
        COALESCE(ms.direct_surrenders, 0) AS direct_surrenders,
        COALESCE(ma60.adopted_60_plus, 0) AS adopted_60_plus,
        COALESCE(mae.adoption_expenses, 0.00) AS adoption_expenses
    FROM months AS m
    LEFT JOIN monthly_surrenders AS ms ON m.report_month = ms.report_month
    LEFT JOIN monthly_adoptions_60_plus AS ma60 ON m.report_month = ma60.report_month
    LEFT JOIN monthly_adoption_expenses AS mae ON m.report_month = mae.report_month
    ORDER BY m.report_month ASC;
     `
  );

  return result.rows;
}

/**
 * Creates an Dog Rescue Drill-Down for Direct Surrenders
 * 
 * @param {string} selectedMonthStart - Start of the selected month in YYYY-MM-DD format
 * @param {string} nextMonthStart - Start of the next month in YYYY-MM-DD format
 * @returns {Promise<object>| 0 | null} Newly generated Drill-Down for Direct Surrenders or 0 if no records found or null if invalid month start dates
 */
function validateMonthRange(selectedMonthStart, nextMonthStart) {
    const validStart = validateDate(selectedMonthStart);
    const validNext = validateDate(nextMonthStart);
    if (validStart >= validNext) {
        throw new Error("Selected month start must be earlier than next month start.");
    }
    return [validStart, validNext];
}

export async function getDogRescueDrillDownDirectSurrender(selectedMonthStart, nextMonthStart){

    const [validStart, validNext] = validateMonthRange(selectedMonthStart, nextMonthStart);

    const result = await pool.query(
    `
    SELECT
        d.dog_id,
        STRING_AGG(hb.breed_name, '/' ORDER BY hb.breed_name) AS breed,
        d.sex,
        d.alteration_status,
        m.microchip_number,
        m.iso_compliant,
        TO_CHAR(d.surrender_date, 'YYYY-MM-DD') AS surrender_date
    FROM dog AS d
    JOIN has_breed AS hb
        ON d.dog_id = hb.dog_id
    LEFT JOIN microchip AS m
        ON d.dog_id = m.dog_id
    WHERE d.surrendered_by_partner_rescue = FALSE
        AND d.surrender_date >= $1::date
        AND d.surrender_date < $2::date
        AND d.surrender_date <= CURRENT_DATE
    GROUP BY
        d.dog_id,
        d.sex,
        d.alteration_status,
        m.microchip_number,
        m.iso_compliant,
        d.surrender_date
    ORDER BY d.dog_id ASC;
     `,[validStart, validNext]
  );

  return result.rows;
}

/**
 * Creates an Dog Rescue Drill-Down for Dogs adopted with 60 or more days in TNL
 * 
 * @param {string} selectedMonthStart - Start of the selected month in YYYY-MM-01 format
 * @param {string} nextMonthStart - Start of the next month in YYYY-MM-01 format
 * @returns {Promise<Array<object>>} Newly generated Drill-Down for TNL 60 Day Dogs
 */
export async function getDogRescueDrillDown60Days(selectedMonthStart,nextMonthStart ){

    const [validStart, validNext] = validateMonthRange(selectedMonthStart, nextMonthStart);

    const result = await pool.query(
    `
    SELECT
        d.dog_id,
        STRING_AGG(hb.breed_name, '/' ORDER BY hb.breed_name) AS breed,
        d.sex,
        m.microchip_number,
        m.iso_compliant,
        TO_CHAR(d.surrender_date, 'YYYY-MM-DD') AS surrender_date,
        d.surrendered_by_partner_rescue,
        (av.adoption_date - d.surrender_date + 1) AS days_in_tnl
    FROM adopted_via AS av
    JOIN dog AS d
        ON av.dog_id = d.dog_id
    JOIN has_breed AS hb
        ON d.dog_id = hb.dog_id
    LEFT JOIN microchip AS m
        ON d.dog_id = m.dog_id
    WHERE av.adoption_date >= $1::date
        AND av.adoption_date < $2::date
        AND av.adoption_date <= CURRENT_DATE
        AND (av.adoption_date - d.surrender_date + 1) >= 60
    GROUP BY
        d.dog_id,
        d.sex,
        m.microchip_number,
        m.iso_compliant,
        d.surrender_date,
        d.surrendered_by_partner_rescue,
        av.adoption_date
    ORDER BY days_in_tnl DESC, d.dog_id DESC;
     `,[validStart, validNext]
  );

  return result.rows;
}

/**
 * Creates an Dog Rescue Drill-Down for Adoption Expenses
 * 
 * @param {string} selectedMonthStart - Start of the selected month in YYYY-MM-01 format
 * @param {string} nextMonthStart - Start of the next month in YYYY-MM-01 format
 * @returns {Promise<Array<object>>} Newly generated Drill-Down for Adoption Expenses
 */
export async function getDogRescueDrillDownAdoptionExpenses(selectedMonthStart, nextMonthStart){

    const [validStart, validNext] = validateMonthRange(selectedMonthStart, nextMonthStart);

    const result = await pool.query(
    `
    SELECT
        d.dog_id,
        STRING_AGG(hb.breed_name, '/' ORDER BY hb.breed_name) AS breed,
        d.sex,
        m.microchip_number,
        m.iso_compliant,
        TO_CHAR(d.surrender_date, 'YYYY-MM-DD') AS surrender_date,
        d.surrendered_by_partner_rescue,
        COALESCE(
            (SELECT SUM(e.amount)
            FROM expense AS e
            WHERE e.dog_id = d.dog_id), 0
        ) AS total_expenses
    FROM adopted_via AS av
    JOIN dog AS d
        ON av.dog_id = d.dog_id
    JOIN has_breed AS hb
        ON d.dog_id = hb.dog_id
    LEFT JOIN microchip AS m
        ON d.dog_id = m.dog_id
    WHERE av.adoption_date >= $1::date
        AND av.adoption_date < $2::date
        AND av.adoption_date <= CURRENT_DATE
    GROUP BY
        d.dog_id,
        d.sex,
        m.microchip_number,
        m.iso_compliant,
        d.surrender_date,
        d.surrendered_by_partner_rescue
    ORDER BY d.dog_id ASC;
     `,[validStart, validNext]
  );

  return result.rows;
}


/**
 * Surrenders, adoptions, expenses, fees and net profit per month and breed for the last 12 complete months
 *
 * @returns {Promise<Array<{month_year: string, breed: string, surrendered_count: string, adopted_count: string, total_expenses: string, total_adoption_fees: string, net_profit: string}>>}
 */
export async function getMonthlyAdoptionsReport(){
    const result = await pool.query(
    `
    WITH lookback AS (
        SELECT
            (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '12 months')::date AS start_date,
            DATE_TRUNC('month', CURRENT_DATE)::date AS end_date
    ),
    months AS (
        SELECT generate_series(
            (SELECT start_date FROM lookback),
            (SELECT end_date FROM lookback) - INTERVAL '1 month',
            INTERVAL '1 month'
        )::date AS report_month
    ),
    dog_breeds AS (
        SELECT
            d.dog_id,
            d.surrender_date,
            d.surrendered_by_partner_rescue,
            STRING_AGG(hb.breed_name, '/' ORDER BY hb.breed_name) AS breed
        FROM dog AS d
        JOIN has_breed AS hb ON d.dog_id = hb.dog_id
        GROUP BY d.dog_id, d.surrender_date, d.surrendered_by_partner_rescue
    ),
    relevant_breeds AS (
        SELECT DISTINCT db.breed
        FROM dog_breeds AS db
        LEFT JOIN adopted_via AS av ON db.dog_id = av.dog_id
        CROSS JOIN lookback AS lb
        WHERE (db.surrender_date >= lb.start_date AND db.surrender_date < lb.end_date)
        OR (av.adoption_date >= lb.start_date AND av.adoption_date < lb.end_date)
    ),
    report_grid AS (
        SELECT m.report_month, rb.breed
        FROM months AS m
        CROSS JOIN relevant_breeds AS rb
    ),
    monthly_surrenders AS (
        SELECT
            DATE_TRUNC('month', db.surrender_date)::date AS report_month,
            db.breed,
            COUNT(*) AS surrendered_count
        FROM dog_breeds AS db
        CROSS JOIN lookback AS lb
        WHERE db.surrender_date >= lb.start_date AND db.surrender_date < lb.end_date
        GROUP BY DATE_TRUNC('month', db.surrender_date)::date, db.breed
    ),
    monthly_adoptions AS (
        SELECT
            DATE_TRUNC('month', av.adoption_date)::date AS report_month,
            db.breed,
            COUNT(*) AS adopted_count,
            SUM(av.adoption_fee) AS total_adoption_fees
        FROM adopted_via AS av
        JOIN dog_breeds AS db ON av.dog_id = db.dog_id
        CROSS JOIN lookback AS lb
        WHERE av.adoption_date >= lb.start_date AND av.adoption_date < lb.end_date
        GROUP BY DATE_TRUNC('month', av.adoption_date)::date, db.breed
    ),
    monthly_expenses AS (
        SELECT
            DATE_TRUNC('month', e.expense_date)::date AS report_month,
            db.breed,
            SUM(e.amount) AS total_expenses,
            SUM(CASE WHEN db.surrendered_by_partner_rescue = FALSE THEN e.amount ELSE 0.00 END) AS non_reimbursed_expenses
        FROM expense AS e
        JOIN dog_breeds AS db ON e.dog_id = db.dog_id
        CROSS JOIN lookback AS lb
        WHERE e.expense_date >= lb.start_date AND e.expense_date < lb.end_date
        GROUP BY DATE_TRUNC('month', e.expense_date)::date, db.breed
    )
    SELECT
        TO_CHAR(rg.report_month, 'YYYY-MM') AS month_year,
        rg.breed,
        COALESCE(ms.surrendered_count, 0) AS surrendered_count,
        COALESCE(ma.adopted_count, 0) AS adopted_count,
        COALESCE(me.total_expenses, 0.00) AS total_expenses,
        COALESCE(ma.total_adoption_fees, 0.00) AS total_adoption_fees,
        COALESCE(ma.total_adoption_fees, 0.00) - COALESCE(me.non_reimbursed_expenses, 0.00) AS net_profit
    FROM report_grid AS rg
    LEFT JOIN monthly_surrenders AS ms
        ON rg.report_month = ms.report_month AND rg.breed = ms.breed
    LEFT JOIN monthly_adoptions AS ma
        ON rg.report_month = ma.report_month AND rg.breed = ma.breed
    LEFT JOIN monthly_expenses AS me
        ON rg.report_month = me.report_month AND rg.breed = me.breed
    ORDER BY rg.report_month ASC, rg.breed ASC;
     `
  );

  return result.rows;
}

/**
 * Total spent at each vendor, sorted by vendor name
 *
 * @returns {Promise<Array<{vendor_name: string, total_spent: string}>>}
 */
export async function getExpenseAnalysisReport(){
    const result = await pool.query(
    `
    SELECT vendor_name, SUM(amount) AS total_spent
    FROM expense
    GROUP BY vendor_name
    ORDER BY vendor_name ASC;
     `
  );

  return result.rows;
}
