const jwt = require("jsonwebtoken");

const authJwt = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ msg: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
        return res.status(401).json({ msg: "No token provided" });
    }

    try {
        const decoded = jwt.verify(
            token,
            process.env.JSON_WEB_TOKEN_SECRET_KEY
        );

        const userId = decoded.id || decoded.is;
        if (!userId) {
            return res.status(401).json({ msg: "Invalid token payload" });
        }

        req.user = {
            ...decoded,
            id: String(userId),
            role: decoded.role || "user",
        };
        next();

    } catch (error) {
        return res.status(401).json({ msg: "Invalid token" });
    }
};

authJwt.isAdmin = (user) => Boolean(user && (user.role === "admin" || user.isAdmin === true));

module.exports = authJwt;