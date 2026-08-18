const express = require("express");
const path = require("path");
const fs = require("fs");

const db = require("../db");
const { requireAuth, optionalAuth } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

// ===== UPLOAD A NOTE (requires auth) =====
router.post("/", requireAuth, upload.single("file"), (req, res) => {
    const { title, subject, semester, description } = req.body;

    if(!req.file){
        return res.status(400).json({ error: "A file is required." });
    }

    if(!title || !subject || !semester){
        // Remove the uploaded file since the request is invalid
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: "Title, subject, and semester are required." });
    }

    const result = db.prepare(`
        INSERT INTO notes (title, subject, semester, description, file_path, original_filename, uploaded_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
        title.trim(),
        subject.trim(),
        semester,
        description ? description.trim() : "",
        req.file.filename,
        req.file.originalname,
        req.user.id
    );

    const note = db.prepare(`
        SELECT notes.id, title, subject, semester, description, downloads,
               original_filename, created_at, users.name AS uploaded_by_name
        FROM notes
        JOIN users ON users.id = notes.uploaded_by
        WHERE notes.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ note });
});


// ===== LIST / SEARCH NOTES (public) =====
// Query params: ?search=keyword&semester=3&subject=dbms
router.get("/", optionalAuth, (req, res) => {
    const { search, semester, subject } = req.query;
    const currentUserId = req.user ? req.user.id : 0;

    let query = `
        SELECT notes.id, notes.title, notes.subject, notes.semester, notes.description, notes.downloads,
               notes.original_filename, notes.created_at, users.name AS uploaded_by_name, notes.uploaded_by,
               ROUND(COALESCE(AVG(ratings.rating), 0), 1) AS avg_rating,
               COUNT(ratings.id) AS ratings_count,
               CASE WHEN EXISTS(SELECT 1 FROM bookmarks WHERE bookmarks.note_id = notes.id AND bookmarks.user_id = ?) THEN 1 ELSE 0 END AS is_bookmarked
        FROM notes
        JOIN users ON users.id = notes.uploaded_by
        LEFT JOIN ratings ON ratings.note_id = notes.id
        WHERE 1=1
    `;
    const params = [currentUserId];

    if(search){
        query += ` AND (notes.title LIKE ? OR notes.subject LIKE ? OR notes.description LIKE ?)`;
        const term = `%${search}%`;
        params.push(term, term, term);
    }

    if(semester){
        query += ` AND notes.semester = ?`;
        params.push(semester);
    }

    if(subject){
        query += ` AND notes.subject LIKE ?`;
        params.push(`%${subject}%`);
    }

    query += ` GROUP BY notes.id ORDER BY created_at DESC`;

    const notes = db.prepare(query).all(...params);

    res.json({ notes });
});


// ===== GET NOTES UPLOADED BY CURRENT USER =====
router.get("/mine", requireAuth, (req, res) => {
    const notes = db.prepare(`
        SELECT notes.id, title, subject, semester, description, downloads, original_filename, created_at,
               ROUND(COALESCE(AVG(ratings.rating), 0), 1) AS avg_rating,
               COUNT(ratings.id) AS ratings_count
        FROM notes
        LEFT JOIN ratings ON ratings.note_id = notes.id
        WHERE uploaded_by = ?
        GROUP BY notes.id
        ORDER BY created_at DESC
    `).all(req.user.id);

    res.json({ notes });
});


// ===== VIEW A NOTE FILE (opens inline) =====
router.get("/:id/view", (req, res) => {
    const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(req.params.id);

    if(!note){
        return res.status(404).json({ error: "Note not found." });
    }

    const filePath = path.join(__dirname, "..", "uploads", note.file_path);

    if(!fs.existsSync(filePath)){
        return res.status(404).json({ error: "File not found on server." });
    }

    res.sendFile(filePath);
});


// ===== DOWNLOAD A NOTE FILE (increments download count) =====
router.get("/:id/download", (req, res) => {
    const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(req.params.id);

    if(!note){
        return res.status(404).json({ error: "Note not found." });
    }

    const filePath = path.join(__dirname, "..", "uploads", note.file_path);

    if(!fs.existsSync(filePath)){
        return res.status(404).json({ error: "File not found on server." });
    }

    db.prepare("UPDATE notes SET downloads = downloads + 1 WHERE id = ?").run(note.id);

    res.download(filePath, note.original_filename);
});


// ===== DELETE A NOTE (owner only) =====
router.delete("/:id", requireAuth, (req, res) => {
    const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(req.params.id);

    if(!note){
        return res.status(404).json({ error: "Note not found." });
    }

    if(note.uploaded_by !== req.user.id){
        return res.status(403).json({ error: "You can only delete your own notes." });
    }

    const filePath = path.join(__dirname, "..", "uploads", note.file_path);
    fs.unlink(filePath, () => {}); // ignore error if file already missing

    db.prepare("DELETE FROM notes WHERE id = ?").run(note.id);

    res.json({ message: "Note deleted successfully." });
});

module.exports = router;