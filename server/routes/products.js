const { Category } = require('../models/category');
const { Product } = require('../models/products');
const express = require("express");
const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2
const router = express.Router();
const pLimit = require("p-limit").default;
const multer = require("multer")
const path = require("path");
const { SubCategory, subCategorySchema } = require('../models/subcategory');
var imagesArr = [];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");



cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});





const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);   // <-- get .png/.jpg/etc
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});
const upload = multer({ storage: storage })






router.post('/upload', upload.array("images"), async (req, res) => {
    try {
        const files = req.files;

        if (!files || files.length === 0) {
            return res.status(400).json({ message: "No files uploaded" });
        }

        const uploadedImages = [];

        for (let file of files) {
            const result = await cloudinary.uploader.upload(file.path, {
                folder: "products"
            });

            uploadedImages.push(result.secure_url);
        }

        res.status(200).json(uploadedImages);

    } catch (err) {
        console.error("UPLOAD ERROR:", err);
        res.status(500).json({ error: err.message });
    }
});


router.get('/', async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 1000);
    const skip = (page - 1) * limit;

    try {

        let filter = {};

        // 🔹 FIX 1: validate string types + escape regex
        if (req.query.catName !== undefined) {
            if (typeof req.query.catName !== "string") {
                return res.status(400).json({ success: false, message: "Invalid catName parameter" });
            }
            filter.catName = { $regex: new RegExp(escapeRegex(req.query.catName), "i") };
        }
        if (req.query.subCat !== undefined) {
            if (typeof req.query.subCat !== "string") {
                return res.status(400).json({ success: false, message: "Invalid subCat parameter" });
            }
            filter.subCat = { $regex: new RegExp(escapeRegex(req.query.subCat), "i") };
        }
        if (req.query.search !== undefined && req.query.search !== "") {
            if (typeof req.query.search !== "string") {
                return res.status(400).json({ success: false, message: "Invalid search parameter" });
            }
            const searchTerms = req.query.search.trim().split(/\s+/);
            const regexes = searchTerms.map(term => ({ name: { $regex: new RegExp(escapeRegex(term), "i") } }));
            
            if (filter.$and) {
                filter.$and.push(...regexes);
            } else {
                filter.$and = regexes;
            }
        }

        // 🔹 FIX 2: use filter in BOTH count + find
        const totalProducts = await Product.countDocuments(filter);

        const productList = await Product.find(filter)
            .populate("category")
            .skip(skip)
            .limit(limit);

        res.status(200).json({
            products: productList,
            total: totalProducts,
            page,
            totalPages: Math.ceil(totalProducts / limit)
        });

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
});
// GET products by subcategory id
router.get('/subCat/:id', async (req, res) => {
    try {
        const products = await Product.find({
            subcategory: req.params.id  
        })
        .populate('category')
        .populate('subcategory');

        res.status(200).json({
            products: products
        });

    } catch (err) {
        res.status(500).json({
            error: err.message
        });
    }
});
router.get("/products", async (req, res) => {
  try {

    const {
      category,
      subcategory,
      minprice,
      maxprice,
      brand,
      rating
    } = req.query;

    let filter = {};

    // category filter
    if (category !== undefined) {
      if (typeof category !== "string") {
        return res.status(400).json({ success: false, message: "Invalid category parameter" });
      }
      if (category) filter.catName = category;
    }

    // subcategory filter
    if (subcategory !== undefined) {
      if (typeof subcategory !== "string" || (subcategory && !mongoose.Types.ObjectId.isValid(subcategory))) {
        return res.status(400).json({ success: false, message: "Invalid subcategory parameter" });
      }
      if (subcategory) filter.subcategory = subcategory;
    }

    // price filter
    if (minprice || maxprice) {
      filter.price = {};

      if (minprice) {
        const minNum = Number(minprice);
        if (!Number.isFinite(minNum)) {
          return res.status(400).json({ success: false, message: "Invalid minprice parameter" });
        }
        filter.price.$gte = minNum;
      }

      if (maxprice) {
        const maxNum = Number(maxprice);
        if (!Number.isFinite(maxNum)) {
          return res.status(400).json({ success: false, message: "Invalid maxprice parameter" });
        }
        filter.price.$lte = maxNum;
      }
    }

    // brand filter
    if (brand !== undefined) {
      if (typeof brand !== "string") {
        return res.status(400).json({ success: false, message: "Invalid brand parameter" });
      }
      if (brand) filter.brand = brand;
    }

    // rating filter
    if (rating !== undefined && rating !== "") {
      const ratingNum = Number(rating);
      if (!Number.isFinite(ratingNum)) {
        return res.status(400).json({ success: false, message: "Invalid rating parameter" });
      }
      filter.rating = { $gte: ratingNum };
    }

    const products = await Product.find(filter);

    res.json({
      success: true,
      count: products.length,
      products
    });

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message
    });

  }
});
router.post('/create', async (req, res) => {
    try {
        const category = await Category.findById(req.body.category);
        if (!category) {
            return res.status(404).send("invalid Category!");
        }

        const limit = pLimit(2);
        const images = req.body.images || [];

        if (!images.length) {
            return res.status(400).json({
                success: false,
                message: "No images provided"
            });
        }
        const imagesToUpload = req.body.images.map((image) => {
            return limit(async () => {
                const result = await cloudinary.uploader.upload(image);
                return result;
            });
        });

        const uploadStatus = await Promise.all(imagesToUpload);
        const imgUrl = uploadStatus.map((item) => item.secure_url);
        let product = new Product({
            name: req.body.name,
            description: req.body.description,
            images: req.body.images,
            brand: req.body.brand,
            price: req.body.price,
            discount: req.body.discount,
            catName:req.body.catName,
            subCat:req.body.subCat,
            productRam:req.body.productRam,
            productWeight:req.body.productWeight,
            productSize:req.body.productSize,
            category: req.body.category,
            subcategory:req.body.subcategory,
            countInstock: req.body.countInstock,
            rating: req.body.rating,
            isFeatured: req.body.isFeatured === true,
        })
        product = await product.save();
        if (!product) {
            return res.status(500).json({
                message: "Product creation failed",
                success: false,
            });
        }
        res.status(201).json(product)




    }

    catch (err) {
        // This catches Cloudinary errors or DB errors
        res.status(500).json({
            error: err.message || "Internal Server Error",
            success: false
        });
    }
})
router.get("/featured", async (req, res) => {
  const products = await Product.find({ isFeatured: true });
  res.json(products);
});





router.delete('/:id', async (req, res) => {
    const deletProduct = await Product.findByIdAndDelete(req.params.id);

    if (!deletProduct) {
        return res.status(404).json({
            message: "product not found!",
            status: false
        });
    }

    res.status(200).send({
        message: "the product is deleted!",
        status: true
    });
});
router.get('/:id', async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid product ID.',
                success: false
            });
        }
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: 'The product with the given ID was not found.',
                success: false
            });
        }

        return res.status(200).send(product);
    } catch (err) {
        return res.status(500).json({
            message: err.message || 'Internal Server Error',
            success: false
        });
    }
});
router.put('/:id', async (req, res) => {
    try {
        const categoryDoc = await Category.findById(req.body.category)
        const subDoc = await SubCategory.findById(req.body.subcategory);

        const updatedData = {
            name: req.body.name,
            description: req.body.description,
            brand: req.body.brand,
            price: req.body.price,
            discount: req.body.discount,
            category: req.body.category,
            subcategory:req.body.subcategory,
            catName: categoryDoc ? categoryDoc.name : "",    
            subCat: req.body.subCat,
            productRam: req.body.productRam,
            productWeight: req.body.productWeight,
            productSize: req.body.productSize,
            countInstock: req.body.countInstock,
            rating: req.body.rating,
            isFeatured: req.body.isFeatured,
            images: req.body.images
        };

        const product = await Product.findByIdAndUpdate(
            req.params.id,
            updatedData,
            { new: true }
        );

        if (!product) {
            return res.status(404).json({
                message: 'Product not found',
                status: false
            });
        }

        res.status(200).json({
            message: "Product updated successfully",
            status: true,
            product
        });

    } catch (err) {
        res.status(500).json({
            message: err.message,
            status: false
        });
    }
});

router.post('/bulk', async (req, res) => {
    try {
        const products = req.body;
        
        // Input validation
        if (!Array.isArray(products) || products.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Request body must be a non-empty array of products"
            });
        }

        // Validate each product
        for (let i = 0; i < products.length; i++) {
            const prod = products[i];
            if (!prod.name || !prod.description || !prod.brand || !prod.category || !prod.subcategory || prod.countInstock === undefined) {
                return res.status(400).json({
                    success: false,
                    message: `Product at index ${i} is missing required fields (name, description, brand, category, subcategory, countInstock)`
                });
            }
            if (!Array.isArray(prod.images) || prod.images.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: `Product at index ${i} must have at least one image url in the images array`
                });
            }
        }

        // Mass insert products
        const savedProducts = await Product.insertMany(products);
        
        res.status(201).json({
            success: true,
            message: `Successfully uploaded ${savedProducts.length} products`,
            products: savedProducts
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: err.message || "Failed to bulk upload products"
        });
    }
});

module.exports = router