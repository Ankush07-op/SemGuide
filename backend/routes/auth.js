const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const db = require("../db");
const { requireAuth, JWT_SECRET } = require("../middleware/auth");

const router = express.Router();
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ===== REGISTER =====
router.post("/register", async (req, res) => {
    const { name, email, semester, password, confirmPassword } = req.body;

    if(!name || !email || !semester || !password || !confirmPassword){
        return res.status(400).json({ error: "All fields are required." });
    }

    if(!EMAIL_REGEX.test(email)){
        return res.status(400).json({ error: "Invalid email address." });
    }

    if(password.length < 6){
        return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    if(password !== confirmPassword){
        return res.status(400).json({ error: "Passwords do not match." });
    }

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
    if(existing){
        return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = db.prepare(`
        INSERT INTO users (name, email, password_hash, semester)
        VALUES (?, ?, ?, ?)
    `).run(name.trim(), email.toLowerCase(), passwordHash, semester);

    const user = {
        id: result.lastInsertRowid,
        name: name.trim(),
        email: email.toLowerCase(),
        semester
    };

    const token = jwt.sign(
        { id: user.id, name: user.name, email: user.email },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(201).json({ token, user });
});


// ===== LOGIN =====
router.post("/login", async (req, res) => {
    const { email, password } = req.body;

    if(!email || !password){
        return res.status(400).json({ error: "Email and password are required." });
    }

    const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase());

    if(!row){
        return res.status(401).json({ error: "Invalid email or password." });
    }

    const passwordMatches = await bcrypt.compare(password, row.password_hash);

    if(!passwordMatches){
        return res.status(401).json({ error: "Invalid email or password." });
    }

    const user = {
        id: row.id,
        name: row.name,
        email: row.email,
        semester: row.semester
    };

    const token = jwt.sign(
        { id: user.id, name: user.name, email: user.email },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({ token, user });
});


// ===== GET CURRENT USER =====
router.get("/me", requireAuth, (req, res) => {
    const row = db.prepare("SELECT id, name, email, semester, created_at FROM users WHERE id = ?")
        .get(req.user.id);

    if(!row){
        return res.status(404).json({ error: "User not found." });
    }

    res.json({ user: row });
});

module.exports = router;