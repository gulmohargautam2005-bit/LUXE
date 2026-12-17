
const express = require("express");
const mongoose = require("mongoose");
const { mylist } = require('../models/Mylist');
const authJwt = require('../middleware/authJwt');

const router = express.Router();
router.use(authJwt);

const isWishlistOwnerOrAdmin = (item, user) =>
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
                return res.status(403).json({ msg: "Forbidden: cannot access another user's wishlist", success: false });
            }
            filter.userId = String(req.user.id);
        }
        if (req.query.productId) {
            filter.productId = req.query.productId;
        }

        const MyList = await mylist.find(filter);
        return res.status(200).json({ MyList });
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

        const Item = await mylist.findOne({
            productId: req.body.productId,
            userId,
        });

        if (Item) {
            return res.status(400).json({
                msg: "Item already in List",
                success: false
            });
        }

        let MyList = new mylist({
            title: req.body.title,
            image: req.body.image,
            rating: req.body.rating,
            price: req.body.price,
            productId: req.body.productId,
            userId,
        });

        MyList = await MyList.save();
        res.status(201).json(MyList);

    } catch (err) {
        res.status(500).json({
            error: err.message || "Internal Server Error",
            success: false
        });
    }
});

router.delete('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid item ID', success: false });
    }
    const Item = await mylist.findById(req.params.id);
    if (!Item) {
        return res.status(404).json({
            message: 'item not find!',
            success: false
        });
    }
    if (!isWishlistOwnerOrAdmin(Item, req.user)) {
        return res.status(403).json({ message: 'Forbidden: access denied', success: false });
    }

    await mylist.findByIdAndDelete(req.params.id);
    res.status(200).json({
        success: true,
        message: 'Item  Deleted!'
    });
});

router.get('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid item ID.' });
    }
    const Item = await mylist.findById(req.params.id);
    if (!Item) {
        return res.status(404).json({ message: ' item not found.' });
    }
    if (!isWishlistOwnerOrAdmin(Item, req.user)) {
        return res.status(403).json({ message: 'Forbidden: access denied.' });
    }
    return res.status(200).json(Item);
});

module.exports = router;