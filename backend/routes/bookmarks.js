const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// ===== GET ALL SAVED / BOOKMARKED NOTES (requires auth) =====
// GET /api/notes/saved
router.get("/saved", requireAuth, (req, res) => {
    try {
        const notes = db.prepare(`
            SELECT notes.id, notes.title, notes.subject, notes.semester, notes.description, notes.downloads, notes.original_filename, notes.created_at,
                   users.name AS uploaded_by_name, notes.uploaded_by,
                   ROUND(COALESCE(AVG(ratings.rating), 0), 1) AS avg_rating,
                   COUNT(ratings.id) AS ratings_count,
                   1 AS is_bookmarked
            FROM bookmarks
            JOIN notes ON notes.id = bookmarks.note_id
            JOIN users ON users.id = notes.uploaded_by
            LEFT JOIN ratings ON ratings.note_id = notes.id
            WHERE bookmarks.user_id = ?
            GROUP BY notes.id
            ORDER BY bookmarks.created_at DESC
        `).all(req.user.id);

        res.json({ notes });
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch saved notes: " + err.message });
    }
});


// ===== TOGGLE BOOKMARK FOR A NOTE (requires auth) =====
// POST /api/notes/:id/bookmark
router.post("/:id/bookmark", requireAuth, (req, res) => {
    const noteId = parseInt(req.params.id, 10);
    const userId = req.user.id;

    if (isNaN(noteId)) {
        return res.status(400).json({ error: "Invalid note ID." });
    }

    const note = db.prepare("SELECT id FROM notes WHERE id = ?").get(noteId);
    if (!note) {
        return res.status(404).json({ error: "Note not found." });
    }

    try {
        const existing = db.prepare("SELECT id FROM bookmarks WHERE user_id = ? AND note_id = ?")
            .get(userId, noteId);

        if (existing) {
            db.prepare("DELETE FROM bookmarks WHERE id = ?").run(existing.id);
            res.json({ bookmarked: false, message: "Removed from saved notes." });
        } else {
            db.prepare("INSERT INTO bookmarks (user_id, note_id) VALUES (?, ?)").run(userId, noteId);
            res.json({ bookmarked: true, message: "Saved to bookmarks 📌" });
        }
    } catch (err) {
        res.status(500).json({ error: "Failed to update bookmark: " + err.message });
    }
});

module.exports = router;
