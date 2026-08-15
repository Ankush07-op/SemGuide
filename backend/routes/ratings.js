const express = require("express");
const db = require("../db");
const { requireAuth, optionalAuth } = require("../middleware/auth");

const router = express.Router();

// ===== RATE A NOTE OR UPDATE RATING (requires auth) =====
// POST /api/notes/:id/rate
router.post("/:id/rate", requireAuth, (req, res) => {
    const noteId = parseInt(req.params.id, 10);
    const { rating, comment } = req.body;
    const userId = req.user.id;

    if (isNaN(noteId)) {
        return res.status(400).json({ error: "Invalid note ID." });
    }

    const parsedRating = parseInt(rating, 10);
    if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({ error: "Rating must be an integer between 1 and 5." });
    }

    const note = db.prepare("SELECT id FROM notes WHERE id = ?").get(noteId);
    if (!note) {
        return res.status(404).json({ error: "Note not found." });
    }

    const cleanComment = comment ? comment.trim() : "";

    try {
        db.prepare(`
            INSERT INTO ratings (note_id, user_id, rating, comment)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(note_id, user_id) DO UPDATE SET
                rating = excluded.rating,
                comment = excluded.comment,
                created_at = CURRENT_TIMESTAMP
        `).run(noteId, userId, parsedRating, cleanComment);

        const stats = db.prepare(`
            SELECT
                ROUND(COALESCE(AVG(rating), 0), 1) AS avg_rating,
                COUNT(id) AS total_ratings
            FROM ratings
            WHERE note_id = ?
        `).get(noteId);

        res.json({
            message: "Rating saved successfully!",
            stats: {
                avgRating: parseFloat(stats.avg_rating),
                totalRatings: stats.total_ratings,
                userRating: parsedRating,
                userComment: cleanComment
            }
        });
    } catch (err) {
        res.status(500).json({ error: "Failed to save rating: " + err.message });
    }
});


// ===== GET REVIEWS & RATINGS FOR A NOTE (public/optional auth) =====
// GET /api/notes/:id/ratings
router.get("/:id/ratings", optionalAuth, (req, res) => {
    const noteId = parseInt(req.params.id, 10);

    if (isNaN(noteId)) {
        return res.status(400).json({ error: "Invalid note ID." });
    }

    const note = db.prepare("SELECT id, title FROM notes WHERE id = ?").get(noteId);
    if (!note) {
        return res.status(404).json({ error: "Note not found." });
    }

    const reviews = db.prepare(`
        SELECT ratings.id, ratings.rating, ratings.comment, ratings.created_at,
               users.name AS reviewer_name, users.id AS reviewer_id
        FROM ratings
        JOIN users ON users.id = ratings.user_id
        WHERE ratings.note_id = ?
        ORDER BY ratings.created_at DESC
    `).all(noteId);

    const stats = db.prepare(`
        SELECT
            ROUND(COALESCE(AVG(rating), 0), 1) AS avg_rating,
            COUNT(id) AS total_ratings
        FROM ratings
        WHERE note_id = ?
    `).get(noteId);

    let myRating = null;
    if (req.user) {
        const existing = db.prepare("SELECT rating, comment FROM ratings WHERE note_id = ? AND user_id = ?")
            .get(noteId, req.user.id);
        if (existing) {
            myRating = { rating: existing.rating, comment: existing.comment };
        }
    }

    res.json({
        stats: {
            avgRating: parseFloat(stats.avg_rating),
            totalRatings: stats.total_ratings
        },
        myRating,
        reviews
    });
});

module.exports = router;
