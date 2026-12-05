const pool = require("../config/db");

// CREATE ACTIVITY
const createActivity = async (req, res) => {
    try {
        const {
            lead_id,
            contact_id,
            activity_type,
            subject,
            description,
            activity_at
        } = req.body;

        const performed_by = req.user.id;

        // Basic validation
        if (!activity_type) {
            return res.status(400).json({
                success: false,
                message: "Activity type is required"
            });
        }

        if (!lead_id && !contact_id) {
            return res.status(400).json({
                success: false,
                message: "Either lead_id or contact_id is required"
            });
        }

        if (lead_id && contact_id) {
            return res.status(400).json({
                success: false,
                message: "Activity cannot belong to both lead and contact"
            });
        }

        if (lead_id) {
            const leadCheck = await pool.query(`SELECT id, assigned_to FROM leads WHERE id = $1`, [lead_id]);
            if (leadCheck.rows.length === 0) {
                return res.status(404).json({ success: false, message: "Lead not found" });
            }
            if (req.user.role === "SALES_PERSON" && Number(leadCheck.rows[0].assigned_to) !== Number(req.user.id)) {
                return res.status(403).json({ success: false, message: "You can only log activities on leads assigned to you" });
            }
        }

        if (contact_id) {
            const contactCheck = await pool.query(`SELECT id, owner_id FROM contacts WHERE id = $1`, [contact_id]);
            if (contactCheck.rows.length === 0) {
                return res.status(404).json({ success: false, message: "Contact not found" });
            }
            if (req.user.role === "SALES_PERSON" && Number(contactCheck.rows[0].owner_id) !== Number(req.user.id)) {
                return res.status(403).json({ success: false, message: "You can only log activities on contacts assigned to you" });
            }
        }

        const result = await pool.query(
            `
            INSERT INTO activities
            (
                lead_id,
                contact_id,
                performed_by,
                activity_type,
                subject,
                description,
                activity_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
            `,
            [
                lead_id || null,
                contact_id || null,
                performed_by,
                activity_type,
                subject || null,
                description || null,
                activity_at || new Date()
            ]
        );

        res.status(201).json({
            success: true,
            message: "Activity created successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Create activity error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// GET ALL ACTIVITIES
const getActivities = async (req, res) => {
    try {
        const isSalesPerson = req.user.role === "SALES_PERSON";
        const params = isSalesPerson ? [req.user.id] : [];
        const scope = isSalesPerson
            ? `WHERE (a.performed_by = $1 OR l.assigned_to = $1 OR c.owner_id = $1)`
            : "";

        const result = await pool.query(
            `
            SELECT
                a.*,

                l.first_name AS lead_first_name,
                l.last_name AS lead_last_name,

                c.first_name AS contact_first_name,
                c.last_name AS contact_last_name,

                u.name AS performed_by_name

            FROM activities a

            LEFT JOIN leads l
                ON a.lead_id = l.id

            LEFT JOIN contacts c
                ON a.contact_id = c.id

            LEFT JOIN users u
                ON a.performed_by = u.id

            ${scope}

            ORDER BY a.activity_at DESC
            `,
            params
        );

        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });

    } catch (error) {
        console.error("Get activities error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// GET ACTIVITY BY ID
const getActivityById = async (req, res) => {
    try {

        const { id } = req.params;
        const isSalesPerson = req.user.role === "SALES_PERSON";
        const params = isSalesPerson ? [id, req.user.id] : [id];
        const scope = isSalesPerson
            ? `AND (a.performed_by = $2 OR l.assigned_to = $2 OR c.owner_id = $2)`
            : "";

        const result = await pool.query(
            `
            SELECT
                a.*,

                l.first_name AS lead_first_name,
                l.last_name AS lead_last_name,

                c.first_name AS contact_first_name,
                c.last_name AS contact_last_name,

                u.name AS performed_by_name

            FROM activities a

            LEFT JOIN leads l
                ON a.lead_id = l.id

            LEFT JOIN contacts c
                ON a.contact_id = c.id

            LEFT JOIN users u
                ON a.performed_by = u.id

            WHERE a.id = $1
            ${scope}
            `,
            params
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Activity not found"
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Get activity error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// UPDATE ACTIVITY
const updateActivity = async (req, res) => {
    try {

        const { id } = req.params;

        const {
            activity_type,
            subject,
            description,
            activity_at
        } = req.body;

        if (req.user.role === "SALES_PERSON") {
            const access = await pool.query(
                `SELECT a.id, a.performed_by, l.assigned_to AS lead_assigned_to, c.owner_id AS contact_owner_id
                 FROM activities a
                 LEFT JOIN leads l ON a.lead_id = l.id
                 LEFT JOIN contacts c ON a.contact_id = c.id
                 WHERE a.id = $1`,
                [id]
            );
            if (access.rows.length === 0) {
                return res.status(404).json({ success: false, message: "Activity not found" });
            }
            const row = access.rows[0];
            if (
                Number(row.performed_by) !== Number(req.user.id) &&
                Number(row.lead_assigned_to) !== Number(req.user.id) &&
                Number(row.contact_owner_id) !== Number(req.user.id)
            ) {
                return res.status(403).json({ success: false, message: "You can only update your own activities" });
            }
        }

        const result = await pool.query(
            `
            UPDATE activities
            SET
                activity_type = COALESCE($1, activity_type),
                subject = COALESCE($2, subject),
                description = COALESCE($3, description),
                activity_at = COALESCE($4, activity_at),
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $5

            RETURNING *
            `,
            [
                activity_type || null,
                subject || null,
                description || null,
                activity_at || null,
                id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Activity not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Activity updated successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error("Update activity error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// DELETE ACTIVITY
const deleteActivity = async (req, res) => {
    try {

        const { id } = req.params;

        const result = await pool.query(
            `
            DELETE FROM activities
            WHERE id = $1
            RETURNING *
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Activity not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Activity deleted successfully"
        });

    } catch (error) {
        console.error("Delete activity error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }

};


module.exports = {
    createActivity,
    getActivities,
    getActivityById,
    updateActivity,
    deleteActivity
};