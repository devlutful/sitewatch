/**
 * SiteWatch Backend — server.js
 * Uses Puppeteer (headless Chrome) to capture real screenshots
 * of ANY website, bypassing X-Frame-Options / CSP restrictions.
 *
 * Install: npm install express cors puppeteer
 * Run:     node server.js
 */

const express = require('express');
const cors    = require('cors');
const puppeteer = require('puppeteer');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'))); // serve index.html

// ── In-memory capture store ──
const captures = {}; // { sessionId: [ captureObj, ... ] }

// ── Puppeteer browser singleton ──
let browser = null;
async function getBrowser() {
  if (!browser || !browser.connected) {
    // In cloud environments (Render, Railway, Fly.io), Chromium is installed
    // system-wide and PUPPETEER_EXECUTABLE_PATH is set. Locally, Puppeteer
    // uses its own bundled Chromium — both cases handled automatically.
    const launchOptions = {
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-zygote',
        '--single-process',       // important for low-memory cloud instances
        '--window-size=1280,800',
      ],
    };

    // Use system Chromium if env var is set (cloud deployments via Dockerfile)
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    }

    browser = await puppeteer.launch(launchOptions);
  }
  return browser;
}

// ── ROUTES ──

/**
 * POST /api/capture
 * Body: { url, sessionId, viewportWidth?, viewportHeight? }
 * Returns: { success, capture: { id, timestamp, dataUrl, title, url, loadTimeMs, status } }
 */
app.post('/api/capture', async (req, res) => {
  const { url, sessionId = 'default', viewportWidth = 1280, viewportHeight = 800 } = req.body;

  if (!url) return res.status(400).json({ success: false, error: 'url is required' });

  let finalUrl = url;
  if (!/^https?:\/\//i.test(finalUrl)) finalUrl = 'https://' + finalUrl;

  const startTime = Date.now();
  let page = null;

  try {
    const br = await getBrowser();
    page = await br.newPage();

    // Block heavy assets to speed up capture
    await page.setRequestInterception(true);
    page.on('request', req => {
      const type = req.resourceType();
      if (['font', 'media'].includes(type)) req.abort();
      else req.continue();
    });

    await page.setViewport({ width: viewportWidth, height: viewportHeight });
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    const response = await page.goto(finalUrl, {
      waitUntil: 'networkidle2',
      timeout: 30000,
    });

    const httpStatus = response?.status() ?? 0;
    const title = await page.title().catch(() => '');
    const loadTimeMs = Date.now() - startTime;

    // Full-page screenshot as base64 JPEG
    const buffer = await page.screenshot({
      type: 'jpeg',
      quality: 75,
      fullPage: false, // viewport only — faster & more consistent
    });

    const dataUrl = 'data:image/jpeg;base64,' + buffer.toString('base64');

    // Determine status
    let status = 'ok';
    if (httpStatus >= 500) status = 'server_error';
    else if (httpStatus >= 400) status = 'client_error';
    else if (httpStatus >= 300) status = 'redirect';

    const capture = {
      id: `${sessionId}_${Date.now()}`,
      timestamp: new Date().toISOString(),
      url: finalUrl,
      dataUrl,
      title,
      httpStatus,
      loadTimeMs,
      status,
      error: null,
    };

    if (!captures[sessionId]) captures[sessionId] = [];
    captures[sessionId].push(capture);

    // Keep last 200 per session
    if (captures[sessionId].length > 200) captures[sessionId].shift();

    res.json({ success: true, capture });

  } catch (err) {
    console.error('Capture error:', err.message);

    const capture = {
      id: `${sessionId}_${Date.now()}`,
      timestamp: new Date().toISOString(),
      url: finalUrl,
      dataUrl: null,
      title: '',
      httpStatus: 0,
      loadTimeMs: Date.now() - startTime,
      status: 'error',
      error: err.message,
    };

    if (!captures[sessionId]) captures[sessionId] = [];
    captures[sessionId].push(capture);

    res.json({ success: false, capture, error: err.message });

  } finally {
    if (page) await page.close().catch(() => {});
  }
});

/**
 * GET /api/captures/:sessionId
 * Returns all captures for a session (without dataUrl for speed)
 */
app.get('/api/captures/:sessionId', (req, res) => {
  const list = (captures[req.params.sessionId] || []).map(c => ({
    ...c,
    dataUrl: undefined, // omit for list view
  }));
  res.json({ success: true, captures: list });
});

/**
 * GET /api/capture/:id
 * Returns a single capture with full dataUrl
 */
app.get('/api/capture/:sessionId/:id', (req, res) => {
  const list = captures[req.params.sessionId] || [];
  const cap = list.find(c => c.id === req.params.id);
  if (!cap) return res.status(404).json({ success: false, error: 'Not found' });
  res.json({ success: true, capture: cap });
});

/**
 * DELETE /api/captures/:sessionId
 * Clear all captures for a session
 */
app.delete('/api/captures/:sessionId', (req, res) => {
  captures[req.params.sessionId] = [];
  res.json({ success: true });
});

/**
 * GET /api/health
 */
app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'running', timestamp: new Date().toISOString() });
});

// ── START ──
app.listen(PORT, async () => {
  console.log(`\n🚀 SiteWatch server running at http://localhost:${PORT}`);
  console.log(`📸 Real screenshots via Puppeteer (headless Chrome)`);
  console.log(`🌐 Open http://localhost:${PORT} in your browser\n`);
  // Warm up browser
  try { await getBrowser(); console.log('✅ Browser ready'); }
  catch(e) { console.error('❌ Browser init failed:', e.message); }
});

// Cleanup on exit
process.on('SIGINT', async () => {
  if (browser) await browser.close();
  process.exit();
});
