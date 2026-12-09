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

const initSalespersonDashboardSchema = async () => {
    await pool.query(`
        ALTER TABLE leads
            ADD COLUMN IF NOT EXISTS temperature VARCHAR(10),
            ADD COLUMN IF NOT EXISTS engagement_status VARCHAR(20) NOT NULL DEFAULT 'LEAD_PROGRESS',
            ADD COLUMN IF NOT EXISTS first_call_notes TEXT,
            ADD COLUMN IF NOT EXISTS middleman_name VARCHAR(255),
            ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(50),
            ADD COLUMN IF NOT EXISTS website TEXT,
            ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2);
        ALTER TABLE quotations
            ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP WITH TIME ZONE;

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'leads_temperature_check'
            ) THEN
                ALTER TABLE leads
                    ADD CONSTRAINT leads_temperature_check
                    CHECK (temperature IS NULL OR UPPER(temperature) IN ('HOT', 'WARM', 'COLD'));
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'leads_engagement_status_check'
            ) THEN
                ALTER TABLE leads
                    ADD CONSTRAINT leads_engagement_status_check
                    CHECK (UPPER(engagement_status) IN ('LEAD_PROGRESS', 'QUOTED', 'INTERESTED', 'NOT_INTERESTED'));
            END IF;
        END $$;

        UPDATE quotations
        SET sent_at = COALESCE(email_sent_at, updated_at, created_at, CURRENT_TIMESTAMP)
        WHERE UPPER(status) = 'SENT' AND sent_at IS NULL;

        CREATE TABLE IF NOT EXISTS lead_engagement_history (
            id SERIAL PRIMARY KEY,
            lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
            assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
            engagement_status VARCHAR(20) NOT NULL
                CHECK (engagement_status IN ('LEAD_PROGRESS', 'QUOTED', 'INTERESTED', 'NOT_INTERESTED')),
            changed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS lead_engagement_history_owner_time_idx
            ON lead_engagement_history (assigned_to, changed_at);

        CREATE OR REPLACE FUNCTION record_lead_engagement_change()
        RETURNS TRIGGER AS $$
        BEGIN
            IF TG_OP = 'UPDATE' THEN
                IF OLD.engagement_status IS NOT DISTINCT FROM NEW.engagement_status
                    AND OLD.assigned_to IS NOT DISTINCT FROM NEW.assigned_to THEN
                    RETURN NEW;
                END IF;
            END IF;
            INSERT INTO lead_engagement_history (lead_id, assigned_to, engagement_status, changed_at)
            VALUES (NEW.id, NEW.assigned_to, UPPER(NEW.engagement_status), CURRENT_TIMESTAMP);
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;

        DROP TRIGGER IF EXISTS leads_record_engagement_change ON leads;
        CREATE TRIGGER leads_record_engagement_change
            AFTER INSERT OR UPDATE ON leads
            FOR EACH ROW EXECUTE FUNCTION record_lead_engagement_change();

        INSERT INTO lead_engagement_history (lead_id, assigned_to, engagement_status, changed_at)
        SELECT l.id, l.assigned_to, UPPER(l.engagement_status), COALESCE(l.created_at, CURRENT_TIMESTAMP)
        FROM leads l
        WHERE NOT EXISTS (
            SELECT 1 FROM lead_engagement_history h WHERE h.lead_id = l.id
        );
    `);
};

module.exports.initSalespersonDashboardSchema = initSalespersonDashboardSchema;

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

const initStaffRegistrationSchema = async () => {
    await pool.query(`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(32);
        ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(32);
        ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique_idx
            ON users (LOWER(username))
            WHERE username IS NOT NULL AND username <> '';

        CREATE TABLE IF NOT EXISTS staff_registration_requests (
            id SERIAL PRIMARY KEY,
            full_name VARCHAR(160) NOT NULL,
            phone VARCHAR(32) NOT NULL,
            normalized_phone VARCHAR(15) NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'SALES_PERSON'
                CHECK (role = 'SALES_PERSON'),
            status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            reviewed_at TIMESTAMPTZ
        );
        CREATE UNIQUE INDEX IF NOT EXISTS staff_registration_pending_phone_idx
            ON staff_registration_requests (normalized_phone)
            WHERE status = 'PENDING';
        CREATE INDEX IF NOT EXISTS staff_registration_status_created_idx
            ON staff_registration_requests (status, created_at DESC);
    `);
};

module.exports.initStaffRegistrationSchema = initStaffRegistrationSchema;
