require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth");
const notesRoutes = require("./routes/notes");
const profileRoutes = require("./routes/profile");
const contactRoutes = require("./routes/contact");
const ratingsRoutes = require("./routes/ratings");
const bookmarksRoutes = require("./routes/bookmarks");

const app = express();
const PORT = process.env.PORT || 5000;

// ===== MIDDLEWARE =====
app.use(cors());
app.use(express.json());

// Serve frontend static files (index.html, style.css, script.js, etc.)
app.use(express.static(path.join(__dirname, "..")));

// Serve uploaded files statically (optional direct access)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ===== ROUTES =====
app.use("/api/auth", authRoutes);
app.use("/api/notes", bookmarksRoutes);
app.use("/api/notes", ratingsRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/contact", contactRoutes);

// ===== HEALTH CHECK =====
app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
});

// ===== ERROR HANDLER (e.g. multer file size / type errors) =====
app.use((err, req, res, next) => {
    if (err) {
        return res.status(400).json({ error: err.message || "Something went wrong." });
    }
    next();
});

// ===== 404 HANDLER =====
app.use((req, res) => {
    res.status(404).json({ error: "Route not found." });
});

app.listen(PORT, () => {
    console.log(`SemGuide server running on http://localhost:${PORT}`);
});