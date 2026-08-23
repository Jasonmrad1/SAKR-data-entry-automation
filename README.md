# SAKR AI Product Data Entry & WooCommerce Sync MVP

Autonomous, AI-driven product cataloging system designed for SAKR Industrial Equipment & Tools.

## 🚀 Key Features

1. **Multimodal Ingestion**:
   - Upload any product photo, box packaging, or technical rating plate sticker.
   - Or paste directly from clipboard (`Ctrl + V`).
   - Or input quick model hints (e.g. *Bosch GSB 18V-50*).

2. **Gemini 2.5 Flash Autonomous Extraction**:
   - Extracts exact Brand, Model Number, Family, and standard SKU.
   - Generates SEO-optimized Product Titles and Short Descriptions.
   - Builds rich HTML Full Descriptions with professional application highlights.
   - Extracts complete structured Technical Specifications (Voltage, Torque, RPM, Chuck capacity, Drilling capacity, Weight).
   - Maps WooCommerce Category hierarchies and product tags.

3. **Official Studio Image Sourcing**:
   - Automatically queries clean, white-background studio photos for identified models.
   - Interactive thumbnail gallery to select primary featured image and secondary gallery images.

4. **Human-in-the-Loop Review Studio**:
   - Interactive side-by-side editing interface.
   - Add, edit, or delete custom specification attributes.
   - One-click export to **JSON** or **WooCommerce CSV** (WP All Import compatible).

5. **Direct WooCommerce REST API Sync**:
   - One-click **"Publish to Live Store"** or **"Save as WC Draft"** directly into your WordPress store (`POST /wp-json/wc/v3/products`).

---

## 💰 Cost & Bill Estimation (1,000 Products / Day)

- **Gemini 2.5 Flash API**: ~$0.48 / day (~$14.25 / month for 30,000 products).
- **Studio Image Search**: ~$1.00 / day (~$30.00 / month).
- **Total Operational Bill**: **~$1.48 / day** (~**$45 / month**).

---

## ⚡ Quick Start

### 1. Start the Server
```bash
node server.js
```
or
```bash
npm start
```

### 2. Open in Browser
Open `http://localhost:3000` in your web browser.

### 3. Configure Keys
Click on **"API & Store Keys"** in the top right to paste your Gemini API Key and your WooCommerce REST API keys.
*(Demo presets for Bosch drills, rotary hammers, and angle grinders work instantly even without an API key!)*
