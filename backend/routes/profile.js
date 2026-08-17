const express = require("express");

const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// ===== GET PROFILE + STATS =====
router.get("/", requireAuth, (req, res) => {
    const user = db.prepare(
        "SELECT id, name, email, semester, created_at FROM users WHERE id = ?"
    ).get(req.user.id);

    if(!user){
        return res.status(404).json({ error: "User not found." });
    }

    const stats = db.prepare(`
        SELECT
            COUNT(*) AS notes_uploaded,
            COALESCE(SUM(downloads), 0) AS total_downloads
        FROM notes
        WHERE uploaded_by = ?
    `).get(req.user.id);

    const bookmarkStats = db.prepare(`
        SELECT COUNT(*) AS notes_bookmarked
        FROM bookmarks
        WHERE user_id = ?
    `).get(req.user.id);

    res.json({
        user,
        stats: {
            notesUploaded: stats.notes_uploaded,
            totalDownloads: stats.total_downloads,
            notesBookmarked: bookmarkStats.notes_bookmarked
        }
    });
});

module.exports = router;