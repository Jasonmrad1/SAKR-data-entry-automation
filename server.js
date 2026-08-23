// SAKR AI - Product Data Entry Server
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { analyzeProductWithGemini } from './lib/gemini.js';
import { searchProductImages } from './lib/imageSearch.js';
import { testWooCommerceConnection, publishProductToWooCommerce } from './lib/woocommerce.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file automatically if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (key && !process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  });
}

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// MIME types dictionary for static file serving
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      // 50MB limit for high-res base64 images
      if (body.length > 50 * 1024 * 1024) {
        reject(new Error('Payload too large (50MB limit)'));
      }
    });
    req.on('end', () => {
      try {
        const json = body ? JSON.parse(body) : {};
        resolve(json);
      } catch (err) {
        reject(new Error('Invalid JSON format: ' + err.message));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = reqUrl.pathname;

  try {
    // 1. API: Analyze Product via Gemini Multimodal
    if (pathname === '/api/analyze-product' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const result = await analyzeProductWithGemini({
        apiKey: body.apiKey || process.env.GEMINI_API_KEY,
        serperApiKey: body.serperApiKey || process.env.SERPER_API_KEY,
        imageBase64: body.imageBase64,
        imageMimeType: body.imageMimeType,
        promptText: body.promptText,
        modelName: body.modelName || 'gemini-3.6-flash'
      });
      return sendJson(res, 200, result);
    }

    // 2. API: Search Product Images
    if (pathname === '/api/search-images' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const result = await searchProductImages({
        query: body.query,
        brand: body.brand,
        modelNumber: body.modelNumber,
        serperApiKey: body.serperApiKey || process.env.SERPER_API_KEY
      });
      return sendJson(res, 200, result);
    }

    // 3. API: Test WooCommerce Connection
    if (pathname === '/api/test-wc' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const result = await testWooCommerceConnection({
        siteUrl: body.siteUrl,
        consumerKey: body.consumerKey,
        consumerSecret: body.consumerSecret
      });
      return sendJson(res, 200, result);
    }

    // 4. API: Publish to WooCommerce
    if (pathname === '/api/publish-wc' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const result = await publishProductToWooCommerce({
        siteUrl: body.siteUrl,
        consumerKey: body.consumerKey,
        consumerSecret: body.consumerSecret,
        productData: body.productData,
        status: body.status || 'draft'
      });
      return sendJson(res, 200, result);
    }

    // 5. API: Health check
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        status: 'online',
        uptime: process.uptime(),
        node: process.version,
        timestamp: new Date().toISOString()
      });
    }

    // 6. Static File Serving
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
    
    // Security check to prevent directory traversal
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
    } else {
      // Fallback to index.html for SPA-like routes or 404
      const indexPath = path.join(PUBLIC_DIR, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexPath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    }
  } catch (err) {
    console.error('Server Request Error:', err);
    sendJson(res, 500, {
      success: false,
      error: err.message || 'Internal Server Error'
    });
  }
});

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` SAKR AI Product Entry MVP Server is Live!`);
  console.log(` URL: http://localhost:${PORT}`);
  console.log(` Mode: Multimodal Vision + WooCommerce REST Engine`);
  console.log(`====================================================`);
});
