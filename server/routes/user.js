const { User } = require("../models/user")
const express = require('express')
const mongoose = require('mongoose')
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken')
const authJwt = require("../middleware/authJwt");

const sanitizeUser = (userDoc) => {
    const obj = userDoc.toJSON ? userDoc.toJSON() : { ...userDoc };
    delete obj.password;
    return obj;
};

router.post('/signup', async (req, res) => {
    const { name, email, password, phone } = req.body
    if (
        typeof name !== "string" || !name.trim() ||
        typeof email !== "string" || !email.trim() ||
        typeof password !== "string" || !password ||
        typeof phone !== "string" || !phone.trim()
    ) {
        return res.status(400).json({ msg: "Name, email, phone, and password must be valid strings" });
    }
    try {
        const existinguser = await User.findOne({ email: email.trim() })
        if (existinguser) {
            return res.status(400).json({ msg: "User already exist" });
        }
        const hashpassword = await bcrypt.hash(password, 10);
        const result = await User.create({
            name: name.trim(),
            email: email.trim(),
            password: hashpassword,
            phone: phone.trim(),
            role: "user",
        })
        const token = jwt.sign(
            { email: result.email, id: result._id, role: result.role },
            process.env.JSON_WEB_TOKEN_SECRET_KEY
        );
        res.status(200).json({
            user: sanitizeUser(result),
            token: token

        })

    } catch (error) {
        console.log("SIGNUP ERROR:", error.message);
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern)[0];
            return res.status(400).json({ msg: `${field} already in use` });
        }
        res.status(500).json({ msg: error.message })
    }

})
// signin
router.post("/signin", async (req, res) => {
    const { email, password } = req.body
    if (typeof email !== "string" || typeof password !== "string") {
        return res.status(400).json({ msg: "Email and password must be strings" });
    }
    try {
        const existinguser = await User.findOne({ email: email.trim() })
        if (!existinguser) {
            return res.status(404).json({ msg: "User not exist" });
        }
        const matchpass = await bcrypt.compare(password, existinguser.password)
        if (!matchpass) {
            return res.status(400).json({ msg: "Invalid Credentials" })
        }
        const token = jwt.sign(
            { email: existinguser.email, id: existinguser._id, role: existinguser.role || "user" },
            process.env.JSON_WEB_TOKEN_SECRET_KEY
        )
        res.status(200).json({
            user: sanitizeUser(existinguser),
            token: token,
            msg: "User Authenticated"

        })

    } catch (error) {
        console.log(error);
        res.status(500).json({ msg: "Error signing in" })
    }
});
// get all (admin only)
router.get("/", authJwt, async (req, res) => {
    if (!authJwt.isAdmin(req.user)) {
        return res.status(403).json({ msg: "Forbidden: admin access required" });
    }

    try {

        const users = await User.find().select("-password");

        res.status(200).json(users);

    } catch (error) {

        res.status(500).json({ msg: "Error fetching users" });

    }

});
// get by id (owner or admin)
router.get("/:id", authJwt, async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ msg: "Invalid user ID" });
    }
    if (String(req.user.id) !== String(req.params.id) && !authJwt.isAdmin(req.user)) {
        return res.status(403).json({ msg: "Forbidden: access denied" });
    }

    try {

        const user = await User.findById(req.params.id).select("-password");

        if (!user) {
            return res.status(404).json({ msg: "User not found" });
        }

        res.status(200).json(user);

    } catch (error) {

        res.status(500).json({ msg: "Error fetching user" });

    }

});
// delete (owner or admin)
router.delete("/:id", authJwt, async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ msg: "Invalid user ID" });
    }
    if (String(req.user.id) !== String(req.params.id) && !authJwt.isAdmin(req.user)) {
        return res.status(403).json({ msg: "Forbidden: access denied" });
    }

    try {

        const user = await User.findByIdAndDelete(req.params.id);

        if (!user) {
            return res.status(404).json({ msg: "User not found" });
        }

        res.status(200).json({
            success: true,
            message: "User deleted"
        });

    } catch (error) {

        res.status(500).json({ msg: "Error deleting user" });

    }

});


// update user (authenticated owner or admin, whitelisted fields, currentPassword required for password change)
router.put("/:id", authJwt, async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ msg: "Invalid user ID" });
    }

    const isOwner = String(req.user.id) === String(req.params.id);
    const isAdmin = authJwt.isAdmin(req.user);
    if (!isOwner && !isAdmin) {
        return res.status(403).json({ msg: "Forbidden: you can only update your own account" });
    }

    try {
        const userexist = await User.findById(req.params.id);
        if (!userexist) {
            return res.status(404).json({ msg: "User not found" });
        }

        const updateFields = {};
        const allowedStrings = ["name", "email", "phone"];
        for (const field of allowedStrings) {
            if (req.body[field] !== undefined) {
                if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
                    return res.status(400).json({ msg: `${field} must be a non-empty string` });
                }
                updateFields[field] = req.body[field].trim();
            }
        }

        if (req.body.password !== undefined && req.body.password !== "") {
            if (typeof req.body.password !== "string") {
                return res.status(400).json({ msg: "New password must be a string" });
            }
            if (typeof req.body.currentPassword !== "string" || !req.body.currentPassword) {
                return res.status(400).json({ msg: "Current password is required to change password" });
            }
            const isCurrentValid = await bcrypt.compare(req.body.currentPassword, userexist.password);
            if (!isCurrentValid) {
                return res.status(401).json({ msg: "Current password is incorrect" });
            }
            updateFields.password = await bcrypt.hash(req.body.password, 10);
        }

        if (Object.keys(updateFields).length === 0) {
            return res.status(400).json({ msg: "No valid editable fields provided" });
        }

        const user = await User.findByIdAndUpdate(
            req.params.id,
            { $set: updateFields },
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({ msg: "User not found" });
        }

        return res.status(200).json(user);
    } catch (error) {
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern)[0];
            return res.status(400).json({ msg: `${field} already in use` });
        }
        return res.status(500).json({ msg: "Error updating user" });
    }
});
module.exports = router;