import db from "../config/db.mjs";

// Get notifications for the logged-in user
export const getNotifications = async (req, res) => {
    try {
        const userId = req.user.user_id;

        const [rows] = await db.query(
            `SELECT *
             FROM notifications
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [userId]
        );

        res.json(rows);

    } catch (error) {
        console.error("GET NOTIFICATIONS ERROR:", error.message);

        res.status(500).json({
            message: "Failed to fetch notifications"
        });
    }
};


// Mark a notification as read
export const markNotificationRead = async (req, res) => {
    try {
        const userId = req.user.user_id;
        const notificationId = Number(req.params.id);

        if (
            !Number.isInteger(notificationId) ||
            notificationId <= 0
        ) {
            return res.status(400).json({
                message: "Invalid notification ID"
            });
        }

        const [result] = await db.query(
            `UPDATE notifications
             SET is_read = TRUE
             WHERE notification_id = ?
             AND user_id = ?`,
            [notificationId, userId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Notification not found"
            });
        }

        res.json({
            message: "Notification marked as read"
        });

    } catch (error) {
        console.error("MARK NOTIFICATION ERROR:", error.message);

        res.status(500).json({
            message: "Failed to update notification"
        });
    }
};