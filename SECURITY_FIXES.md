# Security Vulnerability Audit & Fix Guide (`SECURITY_FIXES.md`)

> **Audience:** Written in plain, beginner-friendly English with step-by-step explanations from scratch, concrete HTTP examples, exact file/line references, before-and-after code diffs, and verified local test output. **No real secrets are included in this document.**

---

## Summary Table

| ID | Severity | Title | Location (Before → After) | Verification Verdict | Fix Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **vuln-0001** | **Critical** | Hardcoded Secrets & Missing Startup Env Checks | `server/.env:2,6-8` (untracked); `server/check.js:5`, `server/checkProducts.js:6` (tracked); `server/seedProducts.js:4`, `server/check-images.js:6`, `server/fix-broken-images.js:6`; `server/app.js:9,62-70 → 11-30,83-99` | **Partially confirmed** (`server/.env` is untracked, but 2 git-tracked scripts & 3 untracked scripts hardcoded live DB credentials) | **Fixed** (env fail-fast, hardcoded URIs removed, `.gitignore` & `.env.example` added; manual key rotation & git history scrub left to owner) |
| **vuln-0002** | **Critical** | Unauthenticated `PUT /api/user/:id` (Account Takeover & Password Reset) | `server/routes/user.js:127-159 → 166-230`; `server/models/user.js:21-28 → 21-33`; `server/middleware/authJwt.js:1-26 → 1-40` | **Confirmed** | **Fixed** (`authJwt` required, owner/admin check, whitelisted fields, `currentPassword` verified with `bcrypt.compare`) |
| **vuln-0003** | **Medium** | IDOR on Order Details & PDF Invoice Download | `server/routes/orders.js:20-163,165-197 → 74-231,233-267`; `client/src/utils/invoiceGenerator.js:21 → 21-24` | **Confirmed** | **Fixed** (ObjectId validation, owner/admin check on `GET /:id` and `GET /:id/invoice`, `userId` taken from JWT on `POST /create`, client sends `Bearer` token) |
| **vuln-0004** | **Medium** | NoSQL Injection & Unscoped Query via `req.query` in `Order.find()` | `server/routes/orders.js:5-18 → 21-72`; `client/src/pages/order/index.js:58 → 58` (also fixed in `cart.js`, `Mylist.js`, `products.js`) | **Confirmed** *(see Express 5 query-parser note below)* | **Fixed** (whitelisted query keys, strict string type checks, pagination cap, non-admin user scoping) |

---

## Before You Read: 4 Security Concepts Explained From Scratch

If you are new to web security, here is what each vulnerability class means in everyday terms:

1. **Secrets Management (`.env` files vs. Source Code):**
   Your backend needs passwords and API keys (database password, JWT signing key, Cloudinary secret) to connect to external services. Those belong in a private `.env` file on the server that is **never** committed to Git—never inside `.js` files. If even one commit pushes a database password to GitHub, bots scrape it within minutes.
2. **Authentication vs. Authorization (Who are you vs. What are you allowed to touch?):**
   - **Authentication (`401 Unauthorized`):** Checking your ID card (a signed JWT token) to prove *who you are*.
   - **Authorization (`403 Forbidden`):** Checking whether *you* are allowed to edit or view a specific resource (for example, Alice can edit Alice's profile, not Bob's).
3. **IDOR (Insecure Direct Object Reference):**
   Imagine a coat-check counter where your ticket says `#42`, and if you walk up and say "Give me coat `#43`," the clerk hands it over without checking if `#43` is yours. That is IDOR: an endpoint takes an ID from the URL (`/api/order/65f...`) and returns the database record without checking if the logged-in user actually owns it.
4. **NoSQL Injection:**
   In SQL databases, attackers inject SQL syntax like `' OR 1=1 --`. In MongoDB (a NoSQL database), queries are JavaScript objects. If your code passes user input straight into `Model.find(req.query)` or `User.findOne({ email: req.body.email })`, an attacker can send a MongoDB **operator object** such as `{ "$ne": "" }` ("not equal to empty string") instead of a normal string—tricking MongoDB into matching *every* user or *every* order.

---

## Detailed Findings & Fixes

---

## `vuln-0001` (Critical): Exposed Database Credentials in Repository & Missing Startup Env Checks

### 1. What it is
Sensitive credentials (MongoDB Atlas connection string with username and password, Cloudinary API key/secret, and JWT signing secret) were found in `server/.env`, and the live MongoDB connection string was **hardcoded directly inside five `.js` utility scripts**—two of which were committed to Git history. In addition, the Express server (`server/app.js`) did not check whether required environment variables were present before booting.

### 2. File and line numbers (before and after)
- `server/.env` (lines `2`, `6–8`): Contains real credentials (**untracked** by Git, ignored by `server/.gitignore`).
- `server/check.js`: line `5` (before) → lines `1–10` (after). *(Tracked in Git commits `b1fcc30`, `559297f`)*
- `server/checkProducts.js`: line `6` (before) → lines `1–11` (after). *(Tracked in Git commits `b1fcc30`, `559297f`)*
- `server/seedProducts.js`: line `4` (before) → lines `4–8` (after). *(Untracked)*
- `server/check-images.js`: line `6` (before) → lines `6–10` (after). *(Untracked)*
- `server/fix-broken-images.js`: line `6` (before) → lines `6–10` (after). *(Untracked)*
- `server/app.js`: lines `9, 62–72` (before) → lines `11–30, 83–99` (after).
- Added/updated config files: `.gitignore` (lines `10–20`), `server/.gitignore` (lines `1–5`), `server/.env.example`, `client/.env.example`, `admin/.env.example`.

### 3. Vulnerable code
In `server/check.js` (line `5`) and `server/checkProducts.js` (line `6`):
```js
const CONNECTION_STRING = 'mongodb+srv://<username>:<redacted_password>@<cluster>.mongodb.net/eShopDatabase?retryWrites=true&w=majority';
```
In `server/check-images.js` (line `6`) and `server/fix-broken-images.js` (line `6`):
```js
const connectionString = process.env.CONNECTION_STRING || 'mongodb+srv://<username>:<redacted_password>@<cluster>.mongodb.net/eShopDatabase?retryWrites=true&w=majority';
```
In `server/app.js` (lines `62–70`):
```js
mongoose.connect(process.env.CONNECTION_STRING, {
}).then(() => {
    ...
```
*(If `CONNECTION_STRING` or `JSON_WEB_TOKEN_SECRET_KEY` was missing, the app did not fail cleanly at startup.)*

### 4. Why it existed
- During quick debugging (`check.js`, `checkProducts.js`, `seedProducts.js`, etc.), the MongoDB connection URI was pasted straight into `.js` scripts instead of reading `process.env.CONNECTION_STRING` via `dotenv`.
- When those scripts were committed (`b1fcc30`, `559297f`), the database credentials entered Git history permanently.
- No `.env.example` templates existed to document required variables safely, and `server/app.js` lacked a startup "fail-fast" check.

### 5. How an attacker could abuse it, and the impact
Anyone who clones or views the Git repository (or inspects commit `b1fcc30` or `559297f`) can extract the MongoDB Atlas username/password and connect directly to the database from anywhere—reading, modifying, or deleting all users, orders, and products, completely bypassing the Express API.

### 6. Fixed code (diff)
```diff
--- a/server/check.js
+++ b/server/check.js
@@ -1,8 +1,13 @@
+require('dotenv').config();
 const mongoose = require('mongoose');
 const { Category } = require('./models/category');
 const { SubCategory } = require('./models/subcategory');
 
-const CONNECTION_STRING = 'mongodb+srv://<redacted>';
+const CONNECTION_STRING = process.env.CONNECTION_STRING;
+if (!CONNECTION_STRING) {
+  console.error("FATAL: Missing CONNECTION_STRING environment variable.");
+  process.exit(1);
+}
```
*(The same env-only + fail-fast pattern was applied to `server/checkProducts.js`, `server/check-images.js`, `server/fix-broken-images.js`, and `server/seedProducts.js`.)*

```diff
--- a/server/app.js
+++ b/server/app.js
@@ -8,6 +8,27 @@ const cors = require("cors");
 const authJwt = require("./middleware/authJwt");
 require("dotenv/config");
 
+const REQUIRED_ENV_VARS = [
+    "PORT",
+    "CONNECTION_STRING",
+    "JSON_WEB_TOKEN_SECRET_KEY",
+    "CLOUDINARY_CLOUD_NAME",
+    "CLOUDINARY_API_KEY",
+    "CLOUDINARY_API_SECRET",
+];
+
+function validateEnv() {
+    const missing = REQUIRED_ENV_VARS.filter((name) => !process.env[name]);
+    if (missing.length > 0) {
+        console.error(`FATAL: Missing required environment variable(s): ${missing.join(", ")}`);
+        process.exit(1);
+    }
+}
+
+if (require.main === module) {
+    validateEnv();
+}
```

### 7. Why the fix works
- **No secrets in code:** All scripts now read `process.env.CONNECTION_STRING` at runtime and never contain fallback credentials.
- **Fail-fast startup:** If any critical variable (`PORT`, `CONNECTION_STRING`, `JSON_WEB_TOKEN_SECRET_KEY`, `CLOUDINARY_*`) is missing, the process exits immediately with code `1` and names the missing variable instead of running insecurely (for example, signing JWTs with `undefined`).
- **Git protection:** `.gitignore` and `server/.gitignore` keep `.env` files untracked while `.env.example` documents the expected placeholders safely.

### 8. Test evidence
- Running `node server/app.js` without env vars exited with **code `1`**:
  `FATAL: Missing required environment variable(s): PORT, CONNECTION_STRING, JSON_WEB_TOKEN_SECRET_KEY, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET`
- Running `node server/check.js` without `CONNECTION_STRING` exited with **code `1`**:
  `FATAL: Missing CONNECTION_STRING environment variable.`
- `git check-ignore -v server/.env client/.env admin/.env` confirmed all three `.env` files are ignored by Git.

### 9. How to prevent it in future
- Never paste URLs with passwords, API keys, or secrets into `.js` files—even temporary debug scripts. Always use `require('dotenv').config()` + `process.env.*`.
- Add a pre-commit hook or CI secret scanner (e.g., `gitleaks` or GitHub Push Protection) to block commits containing credentials.
- Rotate credentials and rewrite Git history immediately whenever a secret is committed (see **Manual Actions** at the bottom).

---

## `vuln-0002` (Critical): Unauthenticated `PUT /api/user/:id` (Account Takeover & Password Reset)

### 1. What it is
Imagine a bank website where clicking "Save Profile" sends `PUT /api/user/123` with `{ "password": "NewPassword" }`, and the server updates user `123` **without checking who sent the request, without checking if they own account `123`, and without asking for the old password**. That was `PUT /api/user/:id`.

### 2. File and line numbers (before and after)
- `server/routes/user.js`: lines `127–159` (before) → lines `166–230` (after).
- `server/routes/user.js` (`signin`/`signup` JWT payload & input validation): lines `7–63` (before) → lines `15–88` (after).
- `server/models/user.js`: lines `21–28` (before) → lines `21–33` (after, added `role`).
- `server/middleware/authJwt.js`: lines `1–26` (before) → lines `1–40` (after, normalized `req.user.id` and `isAdmin`).

### 3. Vulnerable code
In `server/routes/user.js` (lines `127–154`):
```js
router.put("/:id", async (req, res) => {
    const { name, email, password, phone } = req.body
    try {
        const userexist = await User.findById(req.params.id)
        let newpassword
        if (req.body.password) {
            newpassword = bcrypt.hashSync(req.body.password, 10)
        }
        else {
            newpassword = userexist.password;
        }
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { name, email, password: newpassword, phone },
            { new: true }
        )
        if (!user) {
            return res.status(400).json({ msg: "user can not update" });
            res.send(user); // unreachable!
        }
```

### 4. Why it existed
1. `PUT /:id` had **no `authJwt` middleware** (unlike `GET /:id` and `DELETE /:id` right above it).
2. There was **no ownership check** comparing `req.user.id` against `req.params.id` (and the `User` schema had no `role` field).
3. Password updates did not verify the user's `currentPassword` with `bcrypt.compare`.
4. `POST /api/user/signin` (line `51`) also had a typo in the JWT payload (`is: existinguser._id` instead of `id: existinguser._id`), which would break any `req.user.id` check after login.
5. `res.send(user)` was placed *inside* `if (!user)` after `return`, causing successful requests to hang until timeout.

### 5. How an attacker could abuse it, and the impact
**Example attack (1 HTTP request, no login required):**
```http
PUT /api/user/65f1a2b3c4d5e6f7a8b9c0d1 HTTP/1.1
Content-Type: application/json

{ "password": "AttackerPassword123!" }
```
Even though the HTTP response timed out due to the unreachable `res.send(user)`, the server still executed `User.findByIdAndUpdate(...)` and **overwrote the victim's password hash in MongoDB**. The attacker could immediately call `POST /api/user/signin` with the victim's email and `"AttackerPassword123!"`, taking full control of the victim's account, saved cart, and order history.

### 6. Fixed code (diff)
```diff
--- a/server/models/user.js
+++ b/server/models/user.js
@@ -21,6 +21,11 @@ const userSchema = mongoose.Schema({
     password: {
         type: String,
         required: true,
+    },
+    role: {
+        type: String,
+        enum: ['user', 'admin'],
+        default: 'user',
     }
```

```diff
--- a/server/routes/user.js
+++ b/server/routes/user.js
@@ -165,30 +165,69 @@
-router.put("/:id", async (req, res) => {
-    const { name, email, password, phone } = req.body
+router.put("/:id", authJwt, async (req, res) => {
+    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
+        return res.status(400).json({ msg: "Invalid user ID" });
+    }
+
+    const isOwner = String(req.user.id) === String(req.params.id);
+    const isAdmin = authJwt.isAdmin(req.user);
+    if (!isOwner && !isAdmin) {
+        return res.status(403).json({ msg: "Forbidden: you can only update your own account" });
+    }
+
     try {
         const userexist = await User.findById(req.params.id)
+        if (!userexist) {
+            return res.status(404).json({ msg: "User not found" });
+        }
+
+        const updateFields = {};
+        for (const field of ["name", "email", "phone"]) {
+            if (req.body[field] !== undefined) {
+                if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
+                    return res.status(400).json({ msg: `${field} must be a non-empty string` });
+                }
+                updateFields[field] = req.body[field].trim();
+            }
+        }
+
         if (req.body.password !== undefined && req.body.password !== "") {
+            if (typeof req.body.password !== "string") {
+                return res.status(400).json({ msg: "New password must be a string" });
+            }
+            if (typeof req.body.currentPassword !== "string" || !req.body.currentPassword) {
+                return res.status(400).json({ msg: "Current password is required to change password" });
+            }
+            const isCurrentValid = await bcrypt.compare(req.body.currentPassword, userexist.password);
+            if (!isCurrentValid) {
+                return res.status(401).json({ msg: "Current password is incorrect" });
+            }
-            newpassword = bcrypt.hashSync(req.body.password, 10)
+            updateFields.password = await bcrypt.hash(req.body.password, 10);
         }
+
+        if (Object.keys(updateFields).length === 0) {
+            return res.status(400).json({ msg: "No valid editable fields provided" });
+        }
+
         const user = await User.findByIdAndUpdate(
             req.params.id,
-            { name, email, password: newpassword, phone },
-            { new: true }
-        )
+            { $set: updateFields },
+            { new: true, runValidators: true }
+        ).select("-password");
-        if (!user) {
-            return res.status(400).json({ msg: "user can not update" });
-            res.send(user);
-        }
+        return res.status(200).json(user);
```

### 7. Why the fix works
1. `authJwt` rejects anonymous requests with `401 Unauthorized`.
2. `isOwner || isAdmin` rejects logged-in users trying to edit someone else's account with `403 Forbidden`.
3. Only `name`, `email`, `phone` (and `password` after verifying `currentPassword`) are copied into `updateFields`, so sending `{ "role": "admin", "isAdmin": true }` is ignored and cannot escalate privileges.
4. Changing a password requires `currentPassword` to match the stored bcrypt hash (`400` if missing, `401` if wrong), and hashes the new password with bcrypt (salt rounds `10`).

### 8. Test evidence
Tested on an isolated local MongoDB `8.2` database (`127.0.0.1:27019`):
- **Before fix (`HEAD`):** `PUT /api/user/:aliceId` with `{ password: "HackedPassword!" }` and **no token** → `status: TIMEOUT`, `password overwritten in DB?: true` (account taken over).
- **After fix:**
  - Unauthenticated `PUT /api/user/:aliceId` → **`401`** `{ msg: 'No token provided' }`
  - Bob (`user`) sending `PUT /api/user/:aliceId` → **`403`** `{ msg: 'Forbidden: you can only update your own account' }`
  - Alice sending `{ name: 'Alice Legit', role: 'admin', isAdmin: true }` → **`200`**, DB `role` stayed `'user'`
  - Alice sending `{ password: 'NewPass456!' }` without `currentPassword` → **`400`** `{ msg: 'Current password is required to change password' }`
  - Alice sending wrong `currentPassword` → **`401`** `{ msg: 'Current password is incorrect' }`
  - Alice sending valid `currentPassword` + new password → **`200`**, followed by `POST /api/user/signin` with new password → **`200`** with JWT token.

### 9. How to prevent it in future (and Proposed Forgot-Password Flow)
- **Prevention:** Put `authJwt` at the router/app level for every private route, check ownership (`req.user.id === resource.userId`) on every `:id` handler, and always use an explicit field allowlist when updating Mongoose documents.
- **Note on Forgot-Password:** Neither `client/src/pages/Signin/index.js:213` nor `admin/src/pages/AdminLogin/index.js:196` calls `PUT /api/user/:id` (their "Forgot password" buttons are currently placeholders). **Never** implement forgot-password by letting an unauthenticated client call `PUT /api/user/:id`. Instead, use a **token-based reset flow**:
  1. `POST /api/user/forgot-password` accepts `{ email }`, generates a 32-byte cryptographically random token (`crypto.randomBytes(32).toString('hex')`), stores only its SHA-256 hash + a 15-minute expiry (`resetTokenHash`, `resetTokenExpires`) on the user document, and emails a one-time link to the user's registered email (always returning a generic `200` message so attackers cannot enumerate emails).
  2. `POST /api/user/reset-password` accepts `{ token, newPassword }`, hashes `token` with SHA-256, finds the user where `resetTokenHash` matches and `resetTokenExpires > Date.now()`, hashes `newPassword` with `bcrypt`, and clears `resetTokenHash` and `resetTokenExpires` so the token cannot be reused.

---

## `vuln-0003` (Medium): IDOR on Order Details & PDF Invoice Download Endpoints

### 1. What it is
In `server/app.js`, `/api/order` is mounted behind `authJwt`—meaning you have to be logged in. However, once logged in as **Bob**, you could ask for **Alice's** order (`GET /api/order/<aliceOrderId>`) or download **Alice's PDF invoice** (`GET /api/order/<aliceOrderId>/invoice`), because the server never checked whether the order's `userId` belonged to the person making the request.

### 2. File and line numbers (before and after)
- `server/routes/orders.js`:
  - `GET /:id`: lines `20–33` (before) → lines `74–94` (after)
  - `GET /:id/invoice`: lines `35–163` (before) → lines `96–231` (after)
  - `POST /create`: lines `165–197` (before) → lines `233–267` (after)
- `client/src/utils/invoiceGenerator.js`: line `21` (before) → lines `21–24` (after, added `Authorization: Bearer <token>` header so logged-in users can download their own invoices).

### 3. Vulnerable code
In `server/routes/orders.js` (lines `20–40`):
```js
router.get("/:id", async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ message: "Order not found.", success: false });
        }
        return res.status(200).json(order);
...
router.get("/:id/invoice", async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
```
And in `POST /api/order/create` (line `168`):
```js
let order = new Order({
    userId: req.body.userId,
```

### 4. Why it existed
1. The developer trusted `authJwt` alone—thinking "logged-in = authorized"—without comparing `order.userId` against `req.user.id`.
2. `POST /create` took `userId` from `req.body.userId` instead of `req.user.id`.
3. `client/src/utils/invoiceGenerator.js` used plain `fetch()` without sending the `Authorization` header, so the frontend invoice download button did not pass the user's JWT.

### 5. How an attacker could abuse it, and the impact
Any registered user (Bob) could guess or enumerate MongoDB ObjectIds on `/api/order/:id` or `/api/order/:id/invoice` using their own JWT token:
```http
GET /api/order/65f999.../invoice HTTP/1.1
Authorization: Bearer <Bob's_valid_JWT>
```
The server returned `200 OK` with Alice's PDF invoice containing **full name, street address, pincode, phone number, email address, payment reference ID, and purchased items**.

### 6. Fixed code (diff)
```diff
--- a/server/routes/orders.js
+++ b/server/routes/orders.js
@@ -1,6 +1,13 @@
 const express = require("express");
+const mongoose = require("mongoose");
 const { Order } = require("../models/order");
+const authJwt = require("../middleware/authJwt");
 const router = express.Router();
 
+router.use(authJwt);
+
+const isOwnerOrAdmin = (order, user) =>
+    String(order.userId) === String(user.id) || authJwt.isAdmin(user);
+
 router.get("/:id", async (req, res) => {
     try {
+        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
+            return res.status(400).json({ message: "Invalid order ID.", success: false });
+        }
         const order = await Order.findById(req.params.id);
         if (!order) {
             return res.status(404).json({ message: "Order not found.", success: false });
         }
+        if (!isOwnerOrAdmin(order, req.user)) {
+            return res.status(403).json({ message: "Forbidden: access denied.", success: false });
+        }
         return res.status(200).json(order);
```
*(Identical `ObjectId` + `isOwnerOrAdmin` check added to `GET /:id/invoice`, and `POST /create` sets `userId: String(req.user.id)` from the verified JWT.)*

```diff
--- a/client/src/utils/invoiceGenerator.js
+++ b/client/src/utils/invoiceGenerator.js
@@ -18,7 +18,10 @@ export const downloadLuxeInvoice = async (orderIdOrPayload) => {
   try {
     const baseUrl = process.env.REACT_APP_BASE_URL || '';
-    const res = await fetch(`${baseUrl}/api/order/${orderId}/invoice`);
+    const token = localStorage.getItem('token');
+    const res = await fetch(`${baseUrl}/api/order/${orderId}/invoice`, {
+      headers: token ? { Authorization: `Bearer ${token}` } : {},
+    });
```

### 7. Why the fix works
- Invalid IDs return `400` instead of triggering Mongoose `CastError` 500s.
- Every read (`GET /:id`), download (`GET /:id/invoice`), and write (`POST /create`) derives the caller's identity strictly from the verified JWT (`req.user.id`) and rejects non-owners (unless `role === 'admin'`) with `403 Forbidden`.
- Updating `invoiceGenerator.js` ensures legitimate users actually send their `Bearer` token when downloading their PDF invoice.

### 8. Test evidence
Tested on local MongoDB `8.2` (`127.0.0.1:27019`):
- **Before fix (`HEAD`):**
  - Bob requesting Alice's order `GET /api/order/:aliceOrderId` → **`200`**, `leakedEmail: alice@test.local`
  - Bob requesting Alice's PDF `GET /api/order/:aliceOrderId/invoice` → **`200`**, `<PDF 2402 bytes, header=%PDF->`
- **After fix:**
  - Unauthenticated `GET /api/order/:aliceOrderId` → **`401`** `{ msg: 'No token provided' }`
  - Bob requesting Alice's order `GET /api/order/:aliceOrderId` → **`403`** `{ message: 'Forbidden: access denied.', success: false }`
  - Bob requesting Alice's PDF `GET /api/order/:aliceOrderId/invoice` → **`403`** `{ message: 'Forbidden: access denied.', success: false }`
  - Bob sending `POST /api/order/create` with spoofed `userId: aliceId` → **`201`**, `saved userId === bobId: true`
  - Alice requesting her own order (`GET /:id`) → **`200`**, `email: alice@test.local`
  - Alice downloading her own invoice (`GET /:id/invoice`) → **`200`**, `<PDF 2402 bytes, header=%PDF->`
  - Admin requesting Alice's order (`GET /:id`) → **`200`**

### 9. How to prevent it in future
- Write a shared ownership check (`isOwnerOrAdmin`) and enforce it on every `:id` route across all user-owned models (`Order`, `Cart`, `Wishlist`, `User`).
- Never accept `userId` from `req.body` or `req.params` when the caller is already authenticated via JWT—always read `req.user.id`.

---

## `vuln-0004` (Medium): NoSQL Injection & Unscoped Listing via `req.query` in `Order.find()`

### 1. What it is
`GET /api/order/` passed `req.query` directly into `Order.find(req.query)`. This allowed any logged-in user to pass arbitrary filter parameters (such as another user's `userId`, or—under Express's extended query parser or JSON input—MongoDB query operators like `$ne` or `$gt`), with no pagination limit and no scoping to the logged-in user.

### 2. File and line numbers (before and after)
- `server/routes/orders.js`: lines `5–18` (before) → lines `21–72` (after).
- `client/src/pages/order/index.js`: line `58` (before: `fetchDataFromAPI(\`/api/order?userId=${userId}\`)`) → line `58` (after: `fetchDataFromAPI('/api/order')`).

### 3. Vulnerable code
In `server/routes/orders.js` (lines `5–11`):
```js
router.get("/", async (req, res) => {
    try {
        const orderList = await Order.find(req.query);
```

### 4. Why it existed
Passing `req.query` directly to `Model.find()` lets the HTTP client dictate the entire MongoDB query object, field names, and operators—and skips scoping non-admin users to their own `userId`.

### 5. How an attacker could abuse it, and the impact
- **Cross-user data leak:** Bob could send `GET /api/order?userId=<aliceId>` (or omit `userId` altogether: `GET /api/order`!) and receive **all orders for all users** in the database (`200 OK`), because `Order.find({})` had no `userId` filter enforced.
- **Operator injection (`$ne`, `$gt`, `$regex`):** Under Express 4's default `qs` query parser (or if `query parser: 'extended'` is enabled), `?userId[$ne]=null` parses as `{ userId: { $ne: "null" } }`, dumping every user's orders.
  *(Note on Express 5 verification: This app uses `express@^5.2.1`, whose default `simple` query parser treats `userId[$ne]=null` as the literal field name `'userId[$ne]'` returning `0` matches in `HEAD`—whereas omitting `userId` or passing `?userId=<aliceId>` still leaked all/other users' orders, and JSON body routes like `POST /api/user/signin` still parsed `{ $ne: "" }` objects.)*

### 6. Fixed code (diff)
```diff
--- a/server/routes/orders.js
+++ b/server/routes/orders.js
@@ -1,13 +1,52 @@
+const ALLOWED_ORDER_QUERY_KEYS = new Set([
+    "userId", "paymentMethod", "paymentId", "date", "page", "limit",
+]);
+
 router.get("/", async (req, res) => {
     try {
-        const orderList = await Order.find(req.query);
+        for (const [key, val] of Object.entries(req.query)) {
+            if (!ALLOWED_ORDER_QUERY_KEYS.has(key)) {
+                return res.status(400).json({ message: `Unsupported query parameter: ${key}`, success: false });
+            }
+            if (typeof val !== "string") {
+                return res.status(400).json({ message: `Invalid query parameter type for ${key}`, success: false });
+            }
+        }
+
+        const page = req.query.page !== undefined ? Number(req.query.page) : 1;
+        const limitRaw = req.query.limit !== undefined ? Number(req.query.limit) : 50;
+        if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limitRaw) || limitRaw < 1) {
+            return res.status(400).json({ message: "Invalid pagination parameter", success: false });
+        }
+        const limit = Math.min(limitRaw, 100);
+
+        const filter = {};
+        if (authJwt.isAdmin(req.user)) {
+            if (req.query.userId) filter.userId = req.query.userId;
+        } else {
+            if (req.query.userId !== undefined && req.query.userId !== String(req.user.id)) {
+                return res.status(403).json({ message: "Forbidden: cannot access another user's orders", success: false });
+            }
+            filter.userId = String(req.user.id);
+        }
+
+        for (const field of ["paymentMethod", "paymentId", "date"]) {
+            if (req.query[field] !== undefined && req.query[field] !== "") {
+                filter[field] = req.query[field];
+            }
+        }
+
+        const orderList = await Order.find(filter)
+            .sort({ createdAt: -1 })
+            .skip((page - 1) * limit)
+            .limit(limit);
         return res.status(200).json(orderList);
```

### 7. Why the fix works
- **Whitelist + type check:** Any unexpected key (including `userId[$ne]` or `total[$gt]`) or non-string value (objects/arrays) is rejected immediately with `400 Bad Request`.
- **Mandatory user scoping:** Non-admin callers can only ever query `filter.userId = req.user.id` (from the verified JWT), and explicitly asking for another user's `userId` returns `403 Forbidden`.
- **Pagination cap:** Limits query results to at most `100` orders per request, preventing bulk dumping / memory exhaustion.

### 8. Test evidence
Tested on local MongoDB `8.2` (`127.0.0.1:27019`):
- **Before fix (`HEAD`):**
  - `GET /api/order?userId[$ne]=null` (Bob's token) → `200`, `0` results (due to Express 5 `simple` query parser), while `GET /api/order` or `GET /api/order?userId=<aliceId>` had no scoping guard.
- **After fix:**
  - `GET /api/order?userId[$ne]=null` (Bob's token) → **`400`** `{ message: 'Unsupported query parameter: userId[$ne]', success: false }`
  - `GET /api/order?total[$gt]=0` (Bob's token) → **`400`** `{ message: 'Unsupported query parameter: total[$gt]', success: false }`
  - `GET /api/order?userId=<aliceId>` (Bob's token) → **`403`** `{ message: "Forbidden: cannot access another user's orders", success: false }`
  - `GET /api/order` (Alice's token) → **`200`**, `count: 1`, `allAlice: true`
  - `GET /api/order?limit=500` (Admin token) → **`200`**, `count: 1` (limit capped at `100`)

### 9. How to prevent it in future
- **Never** pass `req.query` or `req.body` directly into Mongoose `.find()`, `.findOne()`, or `.findByIdAndUpdate()`.
- Always build a fresh `filter` object from explicitly allowed keys, verify `typeof val === 'string'` (or validate numbers/ObjectIds), and enforce `filter.userId = req.user.id` for non-admin users.

---

## Same Patterns Found & Fixed Elsewhere in the Backend

During the Phase 1 full-codebase scan, the same IDOR and `req.query` / `req.body` NoSQL injection patterns were found and fixed in:
1. **`server/routes/user.js`** (`GET /` admin-only; `GET /:id` and `DELETE /:id` owner-or-admin + `ObjectId` check; `POST /signin` & `POST /signup` string type validation + JWT `id` typo fixed). Verified `POST /api/user/signin` with `{ email: { $ne: "" }, password: "x" }` now returns **`400`** `{ msg: 'Email and password must be strings' }`.
2. **`server/routes/cart.js`** (enforced `authJwt`, whitelisted `req.query`, scoped `GET /` and `POST /add` to `req.user.id`, added owner/admin checks to `GET /:id`, `PUT /:id`, `DELETE /:id`, `DELETE /clear/:userId`). Verified `GET /api/cart?userId[$ne]=null` returns **`400`** while Alice's `GET /api/cart` returns **`200`** (`count: 1`).
3. **`server/routes/Mylist.js`** (enforced `authJwt`, whitelisted `req.query`, scoped `GET /` and `POST /add` to `req.user.id`, added owner/admin checks to `GET /:id` and `DELETE /:id`).
4. **`server/routes/products.js`** (validated string/number/ObjectId types on `GET /` and `GET /api/products/products`, escaped regex metacharacters to prevent ReDoS, capped `limit` to `1000`).

*(Also verified `cd client && npm run build` completed cleanly after the frontend updates in `client/src/utils/invoiceGenerator.js` and `client/src/pages/order/index.js`.)*

---

## Manual Actions Left for You

Because database credentials were committed in `server/check.js` and `server/checkProducts.js` (commits `b1fcc30` and `559297f`), and `server/.env` / `client/.env` held active keys during development, **you must rotate those secrets and clean Git history**:

1. **Rotate compromised credentials immediately:**
   - **MongoDB Atlas:** Database Access → edit or replace the database user password (and optionally create a fresh username) → update `CONNECTION_STRING` in `server/.env` and your hosting dashboard (Render).
   - **JWT Secret:** Generate a new strong random secret (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) and update `JSON_WEB_TOKEN_SECRET_KEY` in `server/.env` and Render.
   - **Cloudinary:** Dashboard → Settings → Security / API Keys → regenerate your API Secret and update `CLOUDINARY_API_SECRET` in `server/.env` and Render.
   - **Razorpay:** Dashboard → Account & Settings → API Keys → regenerate Test/Live Key Secret, remove `REACT_APP_RAZORPAY_KEY_SECRET` from `client/.env` (frontend `.env` should only ever hold `REACT_APP_RAZORPAY_KEY_ID`).
2. **Scrub the hardcoded MongoDB URI from Git history (if this repo is or was pushed to GitHub):**
   ```bash
   # Install git-filter-repo (recommended by GitHub), back up first, then strip the old files from history:
   git filter-repo --invert-paths --path server/check.js --path server/checkProducts.js --force
   # Then force-push the cleaned history (only after coordinating with any collaborators):
   git push --force --all
   ```
   *(If you only want to replace the connection string text rather than removing the files from history, use `git filter-repo --replace-text expressions.txt`.)*
3. **Create an Admin Account in MongoDB:**
   Sign up normally via `/api/user/signup` (which always creates `role: "user"`), then promote your admin account directly in MongoDB Atlas / `mongosh`:
   ```js
   db.users.updateOne({ email: "your-admin@example.com" }, { $set: { role: "admin" } })
   ```

---

## Remaining Risks

1. **Unauthenticated Catalog Admin Endpoints:** `POST/PUT/DELETE` routes in `server/routes/categories.js`, `server/routes/subcategory.js`, and `server/routes/products.js` (`upload`, `create`, `bulk`, `/:id`) still have no `authJwt` + admin-role guard, because `admin/src/utils/api.js` currently does not send `Authorization: Bearer` headers and no admin login token flow is wired into admin mutations yet.
2. **Client-Side Google Sign-In Token Mismatch:** In `client/src/pages/Signin/index.js` (`handleGoogleLogin`), Firebase's `result.user.accessToken` is stored directly in `localStorage` instead of exchanging/verifying it on the backend for a server-signed JWT, so Google-signed-in users will receive `401` on `authJwt`-protected backend routes (`/api/cart`, `/api/Whishlist`, `/api/order`).
3. **Razorpay Key Secret in `client/.env`:** `client/.env` (untracked) still defines `REACT_APP_RAZORPAY_KEY_SECRET`; although `Checkout1.jsx` does not reference it, remove it manually so a future edit cannot accidentally bundle it into client JavaScript.
4. **Checkout Price/Total Integrity:** `POST /api/order/create` still accepts `subtotal`, `shipping`, and `total` from the client payload rather than recomputing prices from the `Product` collection and verifying Razorpay payment signatures server-side.
5. **Account Deletion & Review Authorship:** `POST /api/review/add` (`server/routes/ProductReview.js`) requires `authJwt` but still reads `CustomerId` and `CustomerName` from `req.body` rather than `req.user`.
