const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    },
    max: Number(process.env.DB_POOL_MAX || 5),
    idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS || 30000),
    connectionTimeoutMillis: Number(process.env.DB_CONNECTION_TIMEOUT_MS || 10000),
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000
});

pool.on("connect", () => {
    console.log("Connected to Supabase PostgreSQL");
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL error:", err);
});

module.exports = pool;

const initSalarySchema = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS salary_profiles (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            basic_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
            allowances NUMERIC(12,2) NOT NULL DEFAULT 0,
            deductions NUMERIC(12,2) NOT NULL DEFAULT 0,
            bonus NUMERIC(12,2) NOT NULL DEFAULT 0,
            incentive NUMERIC(12,2) NOT NULL DEFAULT 0,
            working_days INTEGER NOT NULL DEFAULT 26,
            present_days INTEGER NOT NULL DEFAULT 26,
            paid_leave INTEGER NOT NULL DEFAULT 0,
            target_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
            target_period VARCHAR(10) NOT NULL DEFAULT 'MONTHLY' CHECK (target_period IN ('MONTHLY', 'WEEKLY')),
            target_month INTEGER NOT NULL DEFAULT 0 CHECK (target_month BETWEEN 0 AND 11),
            target_year INTEGER NOT NULL DEFAULT 2026,
            target_week_start DATE,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        ALTER TABLE salary_profiles ADD COLUMN IF NOT EXISTS target_period VARCHAR(10) NOT NULL DEFAULT 'MONTHLY';
        ALTER TABLE salary_profiles ADD COLUMN IF NOT EXISTS target_week_start DATE;
        ALTER TABLE salary_profiles ADD COLUMN IF NOT EXISTS incentive_percent NUMERIC(5,2) NOT NULL DEFAULT 5;
        CREATE TABLE IF NOT EXISTS salary_records (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            month INTEGER NOT NULL CHECK (month BETWEEN 0 AND 11),
            year INTEGER NOT NULL,
            net_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
            achieved_sales NUMERIC(12,2) NOT NULL DEFAULT 0,
            target_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
            target_bonus NUMERIC(12,2) NOT NULL DEFAULT 0,
            working_days INTEGER NOT NULL DEFAULT 26,
            present_days INTEGER NOT NULL DEFAULT 26,
            paid_leave INTEGER NOT NULL DEFAULT 0,
            status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Processed', 'Paid')),
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (user_id, month, year)
        );
        CREATE TABLE IF NOT EXISTS employee_leaves (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            start_date DATE NOT NULL,
            end_date DATE NOT NULL,
            leave_type VARCHAR(10) NOT NULL CHECK (leave_type IN ('PAID', 'UNPAID')),
            days NUMERIC(5,2) NOT NULL CHECK (days > 0),
            reason TEXT,
            status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
            reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CHECK (end_date >= start_date)
        );
        CREATE TABLE IF NOT EXISTS company_holidays (
            id SERIAL PRIMARY KEY,
            holiday_date DATE NOT NULL UNIQUE,
            name VARCHAR(160) NOT NULL,
            description TEXT,
            created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        ALTER TABLE employee_leaves
            ALTER COLUMN start_date TYPE DATE USING start_date::date,
            ALTER COLUMN end_date TYPE DATE USING end_date::date;
    `);
};

module.exports.initSalarySchema = initSalarySchema;

/**
 * Adds GST-mode + invoice-conversion tracking columns to the quotations table.
 * Safe to run repeatedly (IF NOT EXISTS guards on every column).
 */
const initQuotationSchema = async () => {
    await pool.query(`
        ALTER TABLE quotations ADD COLUMN IF NOT EXISTS gst_mode VARCHAR(10) NOT NULL DEFAULT 'EXCLUSIVE';
        ALTER TABLE quotations ADD COLUMN IF NOT EXISTS is_invoice BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE quotations ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(50);
        ALTER TABLE quotations ADD COLUMN IF NOT EXISTS invoice_date TIMESTAMP;
        ALTER TABLE quotations ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMP;
        ALTER TABLE quotations ADD COLUMN IF NOT EXISTS converted_sale_id INTEGER;
    `);
};

module.exports.initQuotationSchema = initQuotationSchema;

/**
 * Adds GST-mode columns + quotation linkage to the sales (Invoices) table.
 * Safe to run repeatedly (IF NOT EXISTS guards on every column).
 */
const initSalesGstSchema = async () => {
    await pool.query(`
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS gst_mode VARCHAR(10) NOT NULL DEFAULT 'EXCLUSIVE';
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2) NOT NULL DEFAULT 18;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS quotation_id INTEGER;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS balance_due NUMERIC(12,2) NOT NULL DEFAULT 0;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS signature_image TEXT;
        ALTER TABLE sales ADD COLUMN IF NOT EXISTS stamp_image TEXT;
        ALTER TABLE sales DROP CONSTRAINT IF EXISTS sale_payment_status_check;
        UPDATE sales
        SET amount_paid = CASE
            WHEN payment_status = 'PAID' THEN GREATEST(COALESCE(final_amount, 0), 0)
            ELSE LEAST(GREATEST(COALESCE(amount_paid, 0), 0), GREATEST(COALESCE(final_amount, 0), 0))
        END;
        UPDATE sales
        SET balance_due = GREATEST(COALESCE(final_amount, 0) - COALESCE(amount_paid, 0), 0),
            payment_status = CASE
                WHEN payment_status = 'CANCELLED' THEN 'REFUNDED'
                WHEN COALESCE(amount_paid, 0) >= COALESCE(final_amount, 0) AND COALESCE(final_amount, 0) > 0 THEN 'PAID'
                WHEN COALESCE(amount_paid, 0) > 0 THEN 'PARTIAL'
                ELSE 'UNPAID'
            END;
        ALTER TABLE sales
            ADD CONSTRAINT sale_payment_status_check
            CHECK (payment_status IN ('UNPAID', 'PARTIAL', 'PAID', 'REFUNDED'));
    `);
};

module.exports.initSalesGstSchema = initSalesGstSchema;

/**
 * Store scheduled dates as instants so local and deployed databases use the
 * same timezone semantics. Existing timestamp values are application-local
 * India times and are converted accordingly.
 */
const initTimezoneSchema = async () => {
    await pool.query(`
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_name = 'follow_ups'
                  AND column_name = 'scheduled_at'
                  AND data_type = 'timestamp without time zone'
            ) THEN
                ALTER TABLE follow_ups
                    ALTER COLUMN scheduled_at TYPE TIMESTAMPTZ
                    USING scheduled_at AT TIME ZONE 'Asia/Kolkata';
            END IF;

            IF EXISTS (
                SELECT 1
                FROM information_schema.columns
                WHERE table_name = 'activities'
                  AND column_name = 'activity_at'
                  AND data_type = 'timestamp without time zone'
            ) THEN
                ALTER TABLE activities
                    ALTER COLUMN activity_at TYPE TIMESTAMPTZ
                    USING activity_at AT TIME ZONE 'Asia/Kolkata';
            END IF;
        END $$;
    `);
};

module.exports.initTimezoneSchema = initTimezoneSchema;
