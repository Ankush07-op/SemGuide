const express = require("express");
const db = require("../db");

const router = express.Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ===== SUBMIT CONTACT MESSAGE =====
router.post("/", (req, res) => {
    const { name, email, message } = req.body;

    if (!name || !email || !message) {
        return res.status(400).json({ error: "Name, email, and message are required." });
    }

    if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ error: "Invalid email address." });
    }

    try {
        const result = db.prepare(`
            INSERT INTO messages (name, email, message)
            VALUES (?, ?, ?)
        `).run(name.trim(), email.toLowerCase().trim(), message.trim());

        res.status(201).json({ message: "Thank you! Your message has been sent successfully.", id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: "Failed to send message. Please try again later." });
    }
});

module.exports = router;
