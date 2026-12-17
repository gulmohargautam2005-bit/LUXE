
const express = require("express");
const mongoose = require("mongoose");
const { Cart } = require('../models/cart');
const authJwt = require('../middleware/authJwt');

const router = express.Router();
router.use(authJwt);

const isCartOwnerOrAdmin = (item, user) =>
    String(item.userId) === String(user.id) || authJwt.isAdmin(user);

router.get('/', async (req, res) => {
    try {
        for (const [key, val] of Object.entries(req.query)) {
            if (!["userId", "productId"].includes(key)) {
                return res.status(400).json({ msg: `Unsupported query parameter: ${key}`, success: false });
            }
            if (typeof val !== "string") {
                return res.status(400).json({ msg: `Invalid query parameter type for ${key}`, success: false });
            }
        }

        const filter = {};
        if (authJwt.isAdmin(req.user)) {
            if (req.query.userId) filter.userId = req.query.userId;
        } else {
            if (req.query.userId !== undefined && req.query.userId !== String(req.user.id)) {
                return res.status(403).json({ msg: "Forbidden: cannot access another user's cart", success: false });
            }
            filter.userId = String(req.user.id);
        }
        if (req.query.productId) {
            filter.productId = req.query.productId;
        }

        const cartList = await Cart.find(filter);
        return res.status(200).json({ cartList });
    } catch (err) {
        return res.status(500).json({ error: err.message || "Internal Server Error", success: false });
    }
});

router.post("/add", async (req, res) => {
    try {
        const userId = String(req.user.id);
        if (typeof req.body.productId !== "string" || !req.body.productId) {
            return res.status(400).json({ msg: "Invalid productId", success: false });
        }

        const existingItem = await Cart.findOne({
            productId: req.body.productId,
            userId,
        });

        if (existingItem) {
            return res.status(400).json({
                msg: "Item already in cart",
                success: false
            });
        }

        let cartList = new Cart({
            title: req.body.title,
            image: req.body.image,
            rating: req.body.rating,
            price: req.body.price,
            subtotal: req.body.subtotal,
            quantity: req.body.quantity,
            productId: req.body.productId,
            userId,
        });

        cartList = await cartList.save();
        res.status(201).json(cartList);

    } catch (err) {
        res.status(500).json({
            error: err.message || "Internal Server Error",
            success: false
        });
    }
});

router.delete('/clear/:userId', async (req, res) => {
    try {
        if (String(req.params.userId) !== String(req.user.id) && !authJwt.isAdmin(req.user)) {
            return res.status(403).json({ success: false, message: "Forbidden: cannot clear another user's cart" });
        }
        const targetUserId = authJwt.isAdmin(req.user) ? String(req.params.userId) : String(req.user.id);
        await Cart.deleteMany({ userId: targetUserId });
        return res.status(200).json({
            success: true,
            message: 'Cart cleared successfully!'
        });
    } catch (err) {
        return res.status(500).json({
            error: err.message || "Internal Server Error",
            success: false
        });
    }
});

router.delete('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid cart item ID', success: false });
    }
    const existingItem = await Cart.findById(req.params.id);
    if (!existingItem) {
        return res.status(404).json({ message: 'item not find!', success: false });
    }
    if (!isCartOwnerOrAdmin(existingItem, req.user)) {
        return res.status(403).json({ message: 'Forbidden: access denied', success: false });
    }

    await Cart.findByIdAndDelete(req.params.id);
    res.status(200).json({
        success: true,
        message: 'CartItem  Deleted!'
    });
});

router.put('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid cart item ID', success: false });
    }
    const existingItem = await Cart.findById(req.params.id);
    if (!existingItem) {
        return res.status(404).json({ message: 'Cart item not found!', success: false });
    }
    if (!isCartOwnerOrAdmin(existingItem, req.user)) {
        return res.status(403).json({ message: 'Forbidden: access denied', success: false });
    }

    const updateFields = {};
    if (req.body.title !== undefined || req.body.name !== undefined) {
        updateFields.title = req.body.title ?? req.body.name;
    }
    for (const field of ["image", "rating", "price", "subtotal", "quantity"]) {
        if (req.body[field] !== undefined) {
            updateFields[field] = req.body[field];
        }
    }

    const cartList = await Cart.findByIdAndUpdate(
        req.params.id,
        { $set: updateFields },
        { new: true }
    );

    if (!cartList) {
        return res.status(500).json({
            message: 'Cart  cannot be updated!',
            success: false
        });
    }
    res.send(cartList);
});

router.get('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid cart item ID.' });
    }
    const cartItem = await Cart.findById(req.params.id);
    if (!cartItem) {
        return res.status(404).json({ message: 'Cart item not found.' });
    }
    if (!isCartOwnerOrAdmin(cartItem, req.user)) {
        return res.status(403).json({ message: 'Forbidden: access denied.' });
    }
    return res.status(200).json(cartItem);
});

module.exports = router;