const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";

// Verifies the token and attaches req.user. Blocks request if missing/invalid.
function requireAuth(req, res, next){
    const authHeader = req.headers.authorization;

    if(!authHeader || !authHeader.startsWith("Bearer ")){
        return res.status(401).json({ error: "No token provided." });
    }

    const token = authHeader.split(" ")[1];

    try{
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { id, email, name }
        next();
    } catch(err){
        return res.status(401).json({ error: "Invalid or expired token." });
    }
}

// Attaches req.user if a valid token is present, but does NOT block the request.
function optionalAuth(req, res, next){
    const authHeader = req.headers.authorization;

    if(!authHeader || !authHeader.startsWith("Bearer ")){
        req.user = null;
        return next();
    }

    const token = authHeader.split(" ")[1];

    try{
        req.user = jwt.verify(token, JWT_SECRET);
    } catch(err){
        req.user = null;
    }

    next();
}

module.exports = { requireAuth, optionalAuth, JWT_SECRET };