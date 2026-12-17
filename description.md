# LUXE — Full-Stack Editorial E-Commerce Platform & Admin Suite

**One-Line Summary:** A full-stack MERN (MongoDB, Express, React, Node.js) e-commerce platform combining an editorial luxury storefront, a dedicated catalog management admin dashboard, Razorpay online payments, Cloudinary image uploads, JWT authentication, and server-side PDF invoice generation.

---

## 2. Overview

**LUXE** is a multi-tier web commerce application designed to deliver both a high-fashion editorial shopping experience (fashion, watches, kids, electronics, home & living, beauty) and an everyday grocery catalog under one unified platform.

### Problem It Solves
Small and mid-sized retail brands often struggle with fragmented tools—using separate systems for storefront browsing, cart/wishlist persistence, payment collection, invoice generation, and catalog administration. LUXE consolidates these workflows into:
1. **Customer Storefront (`client/`):** Responsive product discovery, category/subcategory navigation, live search, price-range and attribute filtering, persistent cart and wishlist, Razorpay checkout, order history, and instant A4 PDF invoice downloads.
2. **Admin Dashboard (`admin/`):** Authenticated catalog portal to create, list, update, and delete categories, subcategories, and products (with multi-image Cloudinary uploads).
3. **RESTful Backend (`server/`):** Express 5 + MongoDB API handling authentication, authorization, ownership checks, input validation, image uploads, order persistence, and programmatic PDF invoice streaming.

### Target Audience
- **Online Shoppers:** Customers browsing lifestyle or grocery collections, managing wishlists/carts, paying online via Razorpay, and downloading order invoices.
- **Store Administrators / Merchandisers:** Staff managing product inventory, pricing, discounts, categories, subcategories, and product imagery.

---

## 3. Key Features

### Customer Storefront (`client/`)
- **Editorial Storefront & Product Discovery:** Animated hero/editorial landing view (`Home1`), curated fashion & horological spotlights, brand marquee (`12` brand pills), dual-row testimonials ticker (`12` cards), horizontal/staggered product scrollers, and `8`-item interactive FAQ section.
- **Catalog Filtering & Live Search:** Debounced (`300ms`) navbar product search, category & subcategory routing (`/cat`, `/subCat/:id`), interactive dual-thumb price-range slider (`react-range-slider-input`), material/movement/color filters, sorting, and pagination.
- **Product Details & Reviews:** Multi-image product zoom (`react-inner-image-zoom` / `inner-image-zoom`), quick-view modal, size/RAM/weight attributes, related products by subcategory, and authenticated customer star ratings & text reviews.
- **Cart, Wishlist & Location Selection:** Database-persisted shopping cart and wishlist scoped to the authenticated user, quantity controls, country selector (`countriesnow.space` API), and audio feedback tones via Web Audio API.
- **Razorpay Checkout & Automated PDF Invoices:** Billing form validation, shipping calculation (free above `₹2,000` subtotal, `₹5` otherwise), Razorpay Checkout SDK integration, order recording, cart clearing, and automatic A4 PDF invoice download streamed from the backend via `pdfkit`.
- **Authentication:** Email/password signup and signin via JWT + `bcrypt`, plus client-side Firebase Google Sign-In UI.

### Admin Dashboard (`admin/`)
- **Protected Admin Routing:** Route guard (`PrivateRoute`) redirecting unauthenticated users to `/login`.
- **Category & Subcategory Management:** Create, paginate (`10`/page), edit, and delete categories (with color tags and images) and parent-linked subcategories.
- **Product CRUD & Cloud Uploads:** Upload multiple product images via `multer` + Cloudinary (`p-limit` concurrency), create/edit/delete products with price, discount, stock count, RAM/size/weight options, and featured toggle, plus searchable paginated product tables.

### Backend & Security (`server/`)
- **Fail-Fast Environment Validation:** Validates required environment variables (`PORT`, `CONNECTION_STRING`, `JSON_WEB_TOKEN_SECRET_KEY`, `CLOUDINARY_*`) before booting.
- **Role-Aware Auth & Ownership Guards:** JWT verification (`authJwt`), `user`/`admin` role field, owner-or-admin checks on user updates, orders, PDF invoices, cart, and wishlist, plus `currentPassword` verification on password changes.
- **NoSQL Injection & Input Validation:** Query parameter allowlists, strict primitive type checks, regex escaping on search/filter routes, `ObjectId` validation, and pagination caps.

---

## 4. Tech Stack

| Category | Technology | Version (from `package.json`) | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend Library** | React / React DOM | `^19.2.3` | Component-based SPA UI for storefront (`client`) and dashboard (`admin`) |
| **Routing** | React Router DOM | `^7.11.0` | Client-side navigation and protected admin routes |
| **UI & Styling** | Material UI (`@mui/material`), Icons, Bootstrap, Styled-Components, Tailwind CDN | MUI `^7.3.6`, Bootstrap `^4.1.3` (client) / `^5.3.8`, Styled `^6.1.19` | Layout grids, dialogs, ratings, snackbars, pagination, editorial styling |
| **Animations & Carousels** | GSAP (`gsap`, `@gsap/react`), Swiper, React Slick | GSAP `^3.15.0`, Swiper `^12.0.3`, Slick `^0.31.0` | ScrollTrigger parallax, smooth scroll normalization, product/banner sliders |
| **HTTP Client** | Axios | `^1.13.2` | REST API communication with `Bearer` JWT header injection |
| **Client Utilities** | `react-hot-toast`, `notistack`, `react-top-loading-bar`, `react-icons`, `react-range-slider-input`, `react-inner-image-zoom`, `react-lazy-load-image-component` | Various (see `package.json`) | Notifications, loading indicators, icons, price sliders, image zoom, lazy loading |
| **Client Auth** | Firebase JS SDK | `^12.9.0` | Google Sign-In popup (`client/src/firebase.js`) |
| **Payments** | Razorpay Checkout JS SDK | External CDN (`v1/checkout.js`) | Online payment capture during checkout |
| **Backend Runtime & Framework** | Node.js + Express | Express `^5.2.1` | REST API server, routing, CORS, middleware pipeline |
| **Database & ODM** | MongoDB + Mongoose | Mongoose `^9.2.0` | Document database and schema modeling/validation |
| **Auth & Cryptography** | `jsonwebtoken`, `bcrypt` | JWT `^9.0.3`, bcrypt `^6.0.0` | Stateless Bearer token auth and salted password hashing |
| **File & Media Storage** | `multer`, `cloudinary`, `p-limit` | Multer `^2.1.1`, Cloudinary `^2.9.0`, p-limit `^7.3.0` | Disk upload staging and concurrent cloud image hosting |
| **Document Generation** | `pdfkit` | `^0.18.0` | Server-side A4 PDF invoice generation and streaming |
| **Middleware & Config** | `cors`, `dotenv`, `body-parser` | cors `^2.8.6`, dotenv `^17.2.4` | Cross-origin rules and `.env` configuration |
| **Build & Dev Tooling** | `react-scripts` (CRA), `nodemon` | `5.0.1` / `^3.1.11` | Frontend bundling/dev server and backend auto-reload |

---

## 5. System Architecture

LUXE follows a three-tier client–server architecture with two separate React single-page applications (`client` and `admin`) communicating over HTTPS/JSON with a shared Express REST API, backed by MongoDB and external cloud services.

```mermaid
flowchart LR
    subgraph Clients["Frontend Applications"]
        SF["Storefront SPA (client/ - React)"]
        AD["Admin Panel SPA (admin/ - React)"]
    end

    subgraph Hosting["Static Hosting / Proxy"]
        NL["Netlify (_redirects /api/* proxy)"]
    end

    subgraph Backend["Express 5 API Server (server/)"]
        CORS["CORS & Body Parsers"]
        JWT["authJwt Middleware"]
        RTR["8 Express Routers (/api/*)"]
        PDF["PDFKit Invoice Generator"]
    end

    subgraph DataAndCloud["Persistence & External Services"]
        MDB[("MongoDB (8 Collections)")]
        CLD["Cloudinary Media CDN"]
        RZP["Razorpay Checkout"]
        FB["Firebase Auth (Google)"]
        CN["CountriesNow API"]
    end

    SF -->|"HTTPS /api/*"| NL
    NL -->|"Proxy to Render"| CORS
    SF -->|"Local Dev HTTP :4000"| CORS
    AD -->|"HTTP/HTTPS :4000"| CORS
    CORS --> JWT --> RTR
    RTR --> MDB
    RTR --> CLD
    RTR --> PDF
    SF --> RZP
    SF --> FB
    SF --> CN
```

---

## 6. Project Structure

*(Excluding `node_modules`, `.git`, `build`, `server/uploads`, and local non-source folders)*

```text
fullstack/
├── client/                         # Customer-facing React storefront (Port 3001 locally)
│   ├── public/
│   │   ├── index.html              # HTML shell, SEO meta tags, Google Fonts (Bodoni Moda, Inter, Material Symbols), splash screen
│   │   ├── _redirects              # Netlify proxy (/api/* -> Render backend) & SPA fallback
│   │   └── manifest.json           # Web app manifest
│   ├── src/
│   │   ├── App.js                  # Root router (13 routes), Mycontext provider, snackbars, splash dismissal
│   │   ├── firebase.js             # Firebase app & GoogleAuthProvider config
│   │   ├── web.css / mobile.css    # Editorial design tokens, responsive layout & navbar styles
│   │   ├── components/             # 30 reusable UI folders (Header1, Footer1, BrandMarquee, ReviewsTicker, FAQ, Productitem*, etc.)
│   │   ├── pages/                  # 15 page folders (home1, Listing1, ProductDetails1, cart1, Checkout1, Wishlist1, order, MyAccount, Signin, Signup, FAQPage, etc.)
│   │   └── utils/
│   │       ├── api.js              # Axios CRUD wrappers attaching Bearer JWT from localStorage
│   │       ├── invoiceGenerator.js # Authenticated fetch + Blob download for server PDF invoices
│   │       └── useSmoothScroll.js  # GSAP ScrollTrigger touch scroll normalization
│   ├── .env.example                # Client environment template
│   ├── .env.production             # Production build config (DISABLE_ESLINT_PLUGIN=true)
│   └── package.json                # 29 dependencies
│
├── admin/                          # Store administrator React dashboard
│   ├── public/index.html           # Admin HTML shell ("HOTASH - Admin Dashboard")
│   ├── src/
│   │   ├── AdminApp.js             # Router (10 routes) with PrivateRoute JWT guard & top loading bar
│   │   ├── components/             # AdminHeader, AdminLayout, AdminSidebar
│   │   ├── pages/                  # AdminLogin, Signup, AdminDashboard, Category, CategoryUpload, SubCategory, SubCategoryAdd, ProductList, ProductUpload
│   │   └── utils/api.js            # Axios helpers using REACT_APP_BASE_URL
│   ├── .env.example                # Admin environment template
│   └── package.json                # 14 dependencies
│
├── server/                         # Node.js / Express 5 backend API (Port 4000 locally)
│   ├── app.js                      # Env validation, CORS policy, router mounting, DB connect & HTTP listen
│   ├── middleware/
│   │   └── authJwt.js              # Bearer JWT verification, normalized req.user.{id,role}, isAdmin helper
│   ├── models/                     # 8 Mongoose schemas (User, Product, Category, SubCategory, Cart, mylist, Order, productReview)
│   ├── routes/                     # 8 Express routers (45 route handlers total)
│   ├── .env.example                # Server environment template (no real secrets)
│   ├── .gitignore                  # Ignores .env*, node_modules, uploads/
│   └── package.json                # 12 dependencies
│
├── .gitignore                      # Root ignore rules (.env, **/.env, node_modules, build, uploads)
├── README.md                       # Project overview & setup guide
├── description.md                  # Full end-to-end technical documentation (this file)
└── SECURITY_FIXES.md               # Security audit & remediation guide
```

---

## 7. Workflows

### 7.1 Authentication & User Update Flow
```mermaid
sequenceDiagram
    actor User
    participant Client as React Client / Admin
    participant API as Express /api/user
    participant Auth as authJwt Middleware
    participant DB as MongoDB (users)

    User->>Client: Submit email & password
    Client->>API: POST /api/user/signin
    API->>DB: User.findOne({ email })
    DB-->>API: User document (hashed password + role)
    API->>API: bcrypt.compare(password, hash)
    API-->>Client: 200 OK { user (no password), token (JWT) }
    Client->>Client: Save token & user to localStorage

    User->>Client: Update profile / change password
    Client->>API: PUT /api/user/:id (Bearer JWT)
    API->>Auth: Verify JWT signature -> set req.user
    Auth->>API: Check ObjectId & (owner || admin)
    API->>API: Verify currentPassword via bcrypt if changing password
    API->>DB: User.findByIdAndUpdate($set whitelisted fields)
    DB-->>API: Updated user (without password)
    API-->>Client: 200 OK
```

### 7.2 Checkout, Payment & PDF Invoice Flow
```mermaid
flowchart TD
    A["User clicks Proceed to Payment on /checkout1"] --> B{"Validate billing form & terms"}
    B -- Invalid --> C["Show toast error"]
    B -- Valid --> D{"User logged in?"}
    D -- No --> E["Redirect to /signin"]
    D -- Yes --> F["Load Razorpay checkout.js SDK"]
    F --> G["Open Razorpay Modal (amount in paise)"]
    G -- Dismissed --> H["Show cancellation toast"]
    G -- Captured --> I["POST /api/order/create with Bearer JWT"]
    I --> J["Server sets userId from req.user.id & saves Order"]
    J --> K["GET /api/order/:id/invoice with Bearer JWT"]
    K --> L["Server checks ownership & streams PDFKit A4 PDF"]
    L --> M["Browser downloads luxe_invoice_<id>.pdf & clears cart"]
```

### 7.3 Build & Deployment Flow
```text
client/ (React) ──(npm run build)──> client/build/ ──> Netlify CDN
                                                         └─ /api/* (_redirects 200 proxy) ──> Render (server/app.js) ──> MongoDB Atlas
admin/  (React) ──(npm run build)──> admin/build/  ──> Static host ──(REACT_APP_BASE_URL)──> Render (server/app.js)
```
*(Note: No ML pipeline exists in this project.)*

---

## 8. Database / Data Design

MongoDB stores **8** Mongoose collections defined in `server/models/`:

| Model (`Collection`) | Key Fields | References / Relationships |
| :--- | :--- | :--- |
| **`User`** (`users`) | `name`, `email` (unique), `phone` (unique), `password` (bcrypt hash), `role` (`'user'` \| `'admin'`, default `'user'`) | Referenced logically by `userId` in `Cart`, `mylist`, `Order`, and `CustomerId` in `productReview` |
| **`Category`** (`categories`) | `name`, `images` (`[String]`), `color` | Parent of `SubCategory` and `Product` |
| **`SubCategory`** (`subcategories`) | `category` (`ObjectId` ref `Category`), `subCat` (`String`) | Belongs to `Category`; referenced by `Product.subcategory` |
| **`Product`** (`products`) | `name`, `description`, `brand`, `price`, `discount`, `catName`, `subCat`, `productRam[]`, `productSize[]`, `productWeight[]`, `category` (ref `Category`), `subcategory` (ref `SubCategory`), `countInstock`, `images[]`, `rating`, `isFeatured` | Belongs to `Category` and `SubCategory` |
| **`Cart`** (`carts`) | `title`, `image`, `rating`, `price`, `quantity`, `subtotal`, `productId`, `userId` | Scoped per `userId`; references `productId` |
| **`mylist`** (`mylists`) | `title`, `image`, `rating`, `price`, `productId`, `userId` | Wishlist item scoped per `userId` |
| **`Order`** (`orders`) | `userId`, `items[]`, `products[]`, `billingDetails` (embedded object), `paymentMethod`, `paymentId`, `subtotal`, `shipping`, `total`, `name`, `phoneNumber`, `address`, `pincode`, `amount`, `email`, `date`, `createdAt` | Owned by `userId` (set from verified JWT) |
| **`productReview`** (`productreviews`) | `ProductId`, `CustomerName`, `CustomerId`, `CustomerRating` (default `1`), `Review` | Linked to product by `ProductId` string |

```mermaid
erDiagram
    CATEGORY ||--o{ SUBCATEGORY : has
    CATEGORY ||--o{ PRODUCT : contains
    SUBCATEGORY ||--o{ PRODUCT : classifies
    USER ||--o{ CART : owns
    USER ||--o{ MYLIST : saves
    USER ||--o{ ORDER : places
    PRODUCT ||--o{ PRODUCTREVIEW : receives
```

---

## 9. API Endpoints

All **45** route handlers are mounted in `server/app.js` under `/api/*`:

### Users (`/api/user`) — `server/routes/user.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/user/signup` | Register a new `user` account and return JWT | Public |
| `POST` | `/api/user/signin` | Authenticate with email/password and return JWT | Public |
| `GET` | `/api/user/` | List all users (excluding password hashes) | `authJwt` + Admin |
| `GET` | `/api/user/:id` | Get single user profile | `authJwt` + Owner/Admin |
| `PUT` | `/api/user/:id` | Update whitelisted profile fields / password (`currentPassword` required) | `authJwt` + Owner/Admin |
| `DELETE` | `/api/user/:id` | Delete a user account | `authJwt` + Owner/Admin |

### Categories (`/api/category`) — `server/routes/categories.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/category/` | List all categories (or paginate `10`/page when `?page=` is passed) | Public |
| `GET` | `/api/category/:id` | Get category by ID | Public |
| `POST` | `/api/category/create` | Upload category images to Cloudinary and create category | Public *(unprotected)* |
| `PUT` | `/api/category/:id` | Re-upload images and update category | Public *(unprotected)* |
| `DELETE` | `/api/category/:id` | Delete category by ID | Public *(unprotected)* |

### Subcategories (`/api/subCat`) — `server/routes/subcategory.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/subCat/` | List subcategories populated with category (`10`/page if `?page=`) | Public |
| `GET` | `/api/subCat/subCat/:id` | Get products belonging to a subcategory ID | Public |
| `GET` | `/api/subCat/category/:categoryId` | List subcategories for a category ID | Public |
| `GET` | `/api/subCat/:id` | Get single subcategory by ID | Public |
| `POST` | `/api/subCat/create` | Create unique subcategory under a category | Public *(unprotected)* |
| `PUT` | `/api/subCat/:id` | Update subcategory | Public *(unprotected)* |
| `DELETE` | `/api/subCat/:id` | Delete subcategory | Public *(unprotected)* |

### Products (`/api/products`) — `server/routes/products.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products/` | Paginated/filtered product list (`catName`, `subCat`, `search`, `page`, `limit` default `50`) | Public |
| `GET` | `/api/products/products` | Filter by `category`, `subcategory`, `minprice`, `maxprice`, `brand`, `rating` | Public |
| `GET` | `/api/products/featured` | List all products with `isFeatured: true` | Public |
| `GET` | `/api/products/subCat/:id` | List products by subcategory ObjectId | Public |
| `GET` | `/api/products/:id` | Get single product by ObjectId (`400` invalid / `404` missing) | Public |
| `POST` | `/api/products/upload` | Upload multipart images via Multer to Cloudinary (`products` folder) | Public *(unprotected)* |
| `POST` | `/api/products/create` | Create product after validating category & uploading images | Public *(unprotected)* |
| `POST` | `/api/products/bulk` | Bulk-insert an array of validated product objects | Public *(unprotected)* |
| `PUT` | `/api/products/:id` | Update product fields | Public *(unprotected)* |
| `DELETE` | `/api/products/:id` | Delete product by ID | Public *(unprotected)* |

### Cart (`/api/cart`) — `server/routes/cart.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart/` | List cart items scoped to caller (or filtered for admin) | `authJwt` + Owner/Admin |
| `GET` | `/api/cart/:id` | Get single cart item | `authJwt` + Owner/Admin |
| `POST` | `/api/cart/add` | Add item to caller's cart (preventing duplicate `productId`) | `authJwt` |
| `PUT` | `/api/cart/:id` | Update quantity/subtotal/display fields on cart item | `authJwt` + Owner/Admin |
| `DELETE` | `/api/cart/clear/:userId` | Clear all cart items for caller (or target user if admin) | `authJwt` + Owner/Admin |
| `DELETE` | `/api/cart/:id` | Remove single cart item | `authJwt` + Owner/Admin |

### Wishlist (`/api/Whishlist`) — `server/routes/Mylist.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/Whishlist/` | List wishlist items scoped to caller | `authJwt` + Owner/Admin |
| `GET` | `/api/Whishlist/:id` | Get single wishlist item | `authJwt` + Owner/Admin |
| `POST` | `/api/Whishlist/add` | Add item to caller's wishlist (no duplicates) | `authJwt` |
| `DELETE` | `/api/Whishlist/:id` | Remove wishlist item | `authJwt` + Owner/Admin |

### Orders & Invoices (`/api/order`) — `server/routes/orders.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/order/` | List orders (whitelisted query params, capped at `100`/page, scoped to `req.user.id` for non-admins) | `authJwt` |
| `GET` | `/api/order/:id` | Get full order details | `authJwt` + Owner/Admin |
| `GET` | `/api/order/:id/invoice` | Generate and stream A4 PDF invoice via `pdfkit` | `authJwt` + Owner/Admin |
| `POST` | `/api/order/create` | Save order with `userId` enforced from verified JWT | `authJwt` |

### Product Reviews (`/api/review`) — `server/routes/ProductReview.js`
| Method | Route | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/review/` | List all reviews or filter by `?ProductId=` | Public |
| `GET` | `/api/review/:id` | Get single review by ID | Public |
| `POST` | `/api/review/add` | Create product review | `authJwt` |

---

## 10. Core Modules and Logic

- **`server/app.js`:** Bootstraps Express, validates required env vars (`validateEnv`), configures dynamic CORS (`CLIENT_URL`, `localhost`, private LAN ranges, `.netlify.app`, `.vercel.app`), mounts all 8 routers, and connects to MongoDB when run directly (`require.main === module`).
- **`server/middleware/authJwt.js`:** Extracts `Bearer <token>`, verifies it with `JSON_WEB_TOKEN_SECRET_KEY`, normalizes `req.user.{id, role}`, and exposes `authJwt.isAdmin(user)`.
- **`server/routes/orders.js`:** Enforces query-key allowlists, string type checks, pagination bounds, owner/admin verification on `:id` and `:id/invoice`, and builds a styled A4 PDF (`LUXE` header, billing & payment summary, line-item table with page-break handling, totals, and footer).
- **`client/src/App.js`:** Central `Mycontext` provider holding global state (`catData`, `subCatData`, `cartData`, `countrylist`, `isLogin`, `user`, `productmodal`), initial data loading, `addtocart`/`addToWishlist` actions, snackbar notifications, and font-aware splash-screen fadeout.
- **`client/src/utils/api.js` & `invoiceGenerator.js`:** Centralized Axios wrappers (`fetchDataFromAPI`, `postDataToAPI`, `Editdata`, `deletedata`) and authenticated `fetch` blob downloader that automatically attach `Authorization: Bearer <token>` from `localStorage`.
- **`client/src/pages/Listing/Listing1.jsx`:** Combines server-side category/subcategory/price queries with client-side attribute filters (material, movement, color), sorting, and incremental pagination.
- **`client/src/pages/Checkout/Checkout1.jsx`:** Validates billing inputs with regex checks, computes shipping (`0` if subtotal > `₹2,000`, else `₹5`), loads Razorpay Checkout, records orders, triggers invoice download, and clears the cart.

---

## 11. Configuration and Environment Variables

### Server (`server/.env`, documented in `server/.env.example`)
| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `PORT` | Yes | HTTP port for Express server (e.g., `4000` locally; auto-injected on Render) |
| `CONNECTION_STRING` | Yes | MongoDB Atlas or local MongoDB connection URI |
| `JSON_WEB_TOKEN_SECRET_KEY` | Yes | Secret key used to sign and verify JWT tokens |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary account cloud name for product/category images |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |
| `CLIENT_URL` | Recommended | Comma-separated allowed frontend origins for CORS |

### Storefront Client (`client/.env` / `client/.env.production`, documented in `client/.env.example`)
| Variable | Purpose |
| :--- | :--- |
| `REACT_APP_BASE_URL` | Backend API base URL (e.g., `http://localhost:4000` locally; unset in production so Netlify `_redirects` proxies `/api/*`) |
| `REACT_APP_RAZORPAY_KEY_ID` | Public Razorpay Key ID for Checkout SDK (never store key secrets in client env) |
| `REACT_APP_FIREBASE_*` | Firebase Web SDK config (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`, `MEASUREMENT_ID`) |
| `BROWSER` | Set to `none` to prevent auto-opening browser tab on `npm start` |
| `PORT` | Local React dev server port (`3001`) |
| `DISABLE_ESLINT_PLUGIN` | Set to `true` in `.env.production` so warnings do not fail CI builds |

### Admin Dashboard (`admin/.env`, documented in `admin/.env.example`)
| Variable | Purpose |
| :--- | :--- |
| `REACT_APP_BASE_URL` | Backend API base URL (e.g., `http://localhost:4000` locally or Render URL in production) |

---

## 12. Installation and Setup

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (MongoDB Atlas cluster or local `mongod` instance)
- **Cloudinary** account (for image uploads) and **Razorpay** test/live Key ID (for checkout)

### 1. Clone and Install Dependencies
```bash
git clone https://github.com/gulmohargautam2005-bit/LUXE.git
cd LUXE

cd server && npm install
cd ../client && npm install
cd ../admin && npm install
```

### 2. Configure Environment Files
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
cp admin/.env.example admin/.env
```
Fill in your real values inside `server/.env`, `client/.env`, and `admin/.env`.

---

## 13. Usage

### Run Locally (3 Terminals)
```bash
# Terminal 1 — Backend API (http://localhost:4000)
cd server
npm start

# Terminal 2 — Customer Storefront (http://localhost:3001)
cd client
npm start

# Terminal 3 — Admin Dashboard (http://localhost:3000)
cd admin
npm start
```

### Build for Production
```bash
# Storefront production bundle -> client/build/
cd client
npm run build

# Admin production bundle -> admin/build/
cd ../admin
npm run build
```

---

## 14. Testing

- **Automated Unit/Integration Test Suites in Repo:**
  - `server/package.json` defines `"test": "echo \"Error: no test specified\" && exit 1"` (no formal Jest/Mocha suite configured on backend).
  - `client/` and `admin/` include CRA's `react-scripts test` configuration (`@testing-library/react`, `@testing-library/jest-dom`), though no custom `*.test.js` test files exist in `client/src/` or `admin/src/` beyond CRA defaults (not determined from code whether any CI tests run).
- **Security & Build Verification Performed:**
  - Isolated local MongoDB `8.2` test runs verified `vuln-0001`–`vuln-0004` before/after behavior (documented in `SECURITY_FIXES.md`).
  - `client` production builds verified via `npm run build` (`DISABLE_ESLINT_PLUGIN=true`).

---

## 15. Deployment and DevOps

- **Storefront Hosting (Netlify):** `client/public/_redirects` proxies `/api/*` to the backend URL (`https://server-k53h.onrender.com/api/:splat`) with HTTP `200` and routes all SPA paths (`/*`) to `/index.html`.
- **Backend Hosting (Render):** Configured via `server/.env` / Render dashboard environment variables.
- **Containers & CI/CD:** No `Dockerfile`, `docker-compose.yml`, or `.github/workflows` CI/CD pipelines are present in the repository.

---

## 16. Security Considerations

*(Detailed in `SECURITY_FIXES.md`)*
- **Implemented Protections:**
  - Startup env validation fails fast if required secrets are missing.
  - Passwords hashed with `bcrypt` (10 rounds); `password` excluded from API responses.
  - `authJwt` verifies Bearer tokens and enforces `user`/`admin` role and resource ownership (`403`) on `PUT/GET/DELETE /api/user/:id`, `GET /api/user/`, `/api/order/*`, `/api/cart/*`, and `/api/Whishlist/*`.
  - Password changes on `PUT /api/user/:id` require `currentPassword` verification; editable fields are strictly whitelisted (`role` cannot be self-assigned).
  - Whitelisted `req.query` parameters, type validation, `ObjectId` checks, regex escaping, and pagination caps (`<=100` orders, `<=1000` products) defend against NoSQL injection and ReDoS.

---

## 17. Challenges, Limitations and Known Issues

1. **Unprotected Catalog Admin Write Endpoints:** `POST/PUT/DELETE` endpoints in `server/routes/categories.js`, `server/routes/subcategory.js`, and `server/routes/products.js` do not yet enforce `authJwt` + `admin` role checks, and `admin/src/utils/api.js` does not attach `Authorization: Bearer` headers.
2. **Firebase Google Sign-In Token Gap:** `client/src/pages/Signin/index.js` stores the Firebase `accessToken` directly in `localStorage` without exchanging it on the backend for a server-signed JWT, so Google-logged-in users cannot call `authJwt`-protected endpoints.
3. **Client-Supplied Order Totals & Payment Verification:** `POST /api/order/create` trusts `subtotal`, `shipping`, and `total` from `req.body` and does not verify Razorpay signatures server-side using `RAZORPAY_KEY_SECRET`.
4. **Placeholder UI Controls:**
   - "Forgot password" links/buttons in `client/src/pages/Signin/index.js` and `admin/src/pages/AdminLogin/index.js`, and "Reset Password" in `admin/src/components/AdminHeader/index.js` (`/reset-password`), have no implemented routes or backend reset token flow.
   - `client/src/pages/MyAccount/index.js` uses static placeholder user data (`Alexandra Vance`) and `alert()` handlers instead of calling `GET/PUT /api/user/:id`.
   - `client/src/pages/cart1/index.js` contains `fallbackMocks` shown when the cart API returns empty/errors.
5. **Manifest Icon Warning:** `client/public/manifest.json` references `/logo192.png`, which is not present in `client/public/`.
6. **External Tailwind CDN Usage:** Several editorial pages (`home1`, `Listing1`, `ProductDetails1`, `Checkout1`, `Wishlist1`, `order`, `MyAccount`) inject `https://cdn.tailwindcss.com` dynamically at runtime, which adds external network latency.

---

## 18. Future Scope / Improvements

1. **Admin API Authorization:** Attach JWT headers in `admin/src/utils/api.js` and enforce `authJwt` + `requireAdmin` on all product, category, and subcategory mutation routes.
2. **Server-Side Payment & Total Verification:** Create Razorpay orders on the backend (`orders.create`), verify `razorpay_signature` via HMAC-SHA256 before saving orders, and compute prices/shipping strictly from MongoDB `Product` records.
3. **Token-Based Password Reset & Account Management:** Implement `POST /api/user/forgot-password` and `POST /api/user/reset-password` using hashed one-time expiring tokens, and connect `MyAccount` to `GET/PUT /api/user/:id`.
4. **Google OAuth Backend Exchange:** Add `POST /api/user/google-signin` verifying Firebase ID tokens via `firebase-admin` and issuing a standard backend JWT.
5. **Performance Optimization:** Replace runtime Tailwind CDN injection with compile-time CSS, introduce React Query caching to deduplicate `/api/products` calls, enable `compression` middleware on Express, and add MongoDB indexes on `catName`, `category`, and `price`.
6. **Automated Test Suite & CI/CD:** Add Jest/Supertest integration tests for all 8 routers and GitHub Actions workflows for lint, test, and build checks.

---

## 19. Conclusion

LUXE demonstrates a complete end-to-end MERN e-commerce architecture spanning a high-craft customer storefront, an administrative catalog console, cloud media management, online payment capture, automated PDF invoicing, and layered API security controls. Addressing the remaining roadmap items—server-side Razorpay signature verification, admin route guards, OAuth token exchange, and automated test coverage—will make the platform fully production-hardened.
