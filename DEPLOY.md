# SiteWatch — Deployment Guide

Your project structure:
```
sitewatch/
├── server.js          ← Node.js backend (Puppeteer)
├── package.json
├── Dockerfile         ← For Railway (Docker), Render, Fly.io
├── nixpacks.toml      ← For Railway (no-Docker option)
├── render.yaml        ← For Render.com
├── fly.toml           ← For Fly.io
└── public/
    └── index.html     ← Frontend (vanilla JS)
```

---

## ✅ OPTION 1 — Railway (Recommended, Easiest)
**Cost:** Free $5 credit/month → ~$5-10/mo after  
**Effort:** 5 minutes, no CLI needed

1. Push your project to GitHub:
   ```bash
   git init
   git add .
   git commit -m "SiteWatch app"
   # Create a repo on github.com, then:
   git remote add origin https://github.com/YOUR_USERNAME/sitewatch.git
   git push -u origin main
   ```

2. Go to **railway.app** → New Project → Deploy from GitHub

3. Select your repo. Railway auto-detects `nixpacks.toml`.

4. Add these environment variables in Railway dashboard:
   ```
   NODE_ENV=production
   PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
   ```

5. Set **Start Command** to: `node server.js`

6. Done! Railway gives you a public URL like `https://sitewatch-xyz.railway.app`

---

## ✅ OPTION 2 — Render.com
**Cost:** Free tier sleeps after 15min idle; Starter plan $7/mo stays awake  
**Effort:** 5 minutes

1. Push to GitHub (same as above)

2. Go to **render.com** → New → Web Service → Connect GitHub repo

3. Set:
   - **Runtime:** Docker
   - **Build Command:** *(leave blank, Dockerfile handles it)*
   - **Start Command:** `node server.js`

4. Add Environment Variables:
   ```
   NODE_ENV=production
   PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
   ```

5. Click Deploy. Get URL like `https://sitewatch.onrender.com`

> ⚠️ Free tier "sleeps" after 15 min of no traffic — first request is slow.
> Use Starter ($7/mo) for always-on monitoring.

---

## ✅ OPTION 3 — Fly.io
**Cost:** Free allowance covers a small VM, ~$2-3/mo for 512MB  
**Effort:** 10 minutes, needs flyctl CLI

```bash
# Install flyctl
curl -L https://fly.io/install.sh | sh

# Login
fly auth login

# Edit fly.toml — change app name to something unique:
# app = "your-unique-sitewatch-name"

# Launch (first time — creates app)
fly launch --no-deploy

# Deploy
fly deploy

# Open in browser
fly open
```

---

## ✅ OPTION 4 — Your Own VPS (Most Control)
**Cost:** $4-6/mo (DigitalOcean, Linode, Hetzner, Vultr)  
**Effort:** 20 minutes

```bash
# On the VPS (Ubuntu 22.04):
# 1. Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# 2. Install Chromium
sudo apt install -y chromium-browser

# 3. Clone/upload your project
git clone https://github.com/YOUR_USERNAME/sitewatch.git
cd sitewatch
npm install

# 4. Set env vars
export PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
export PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# 5. Run with PM2 (keeps it alive after logout)
npm install -g pm2
pm2 start server.js --name sitewatch
pm2 save
pm2 startup

# App runs at http://YOUR_VPS_IP:3000
# Optional: set up Nginx reverse proxy for a domain name
```

---

## Quick Comparison

| Platform     | Cost/mo  | Free Tier | Puppeteer | Difficulty |
|-------------|----------|-----------|-----------|------------|
| Railway     | ~$5-10   | $5 credit | ✅ Easy   | ⭐ Easiest |
| Render      | $7+      | Yes*      | ✅ Easy   | ⭐ Easy    |
| Fly.io      | ~$2-3    | Yes       | ✅ Easy   | ⭐⭐ Medium |
| Own VPS     | $4-6     | No        | ✅ Full   | ⭐⭐ Medium |

*Render free tier sleeps and is NOT suitable for always-on monitoring.

**For a monitoring tool, Railway or a VPS are the best choices** — they stay awake 24/7 so captures happen on schedule.

---

## After Deploying

Update the API URL in `public/index.html` from:
```javascript
const API = 'http://localhost:3000/api';
```
To your deployed URL:
```javascript
const API = 'https://your-app.railway.app/api';
```

Or just access your app directly at `https://your-app.railway.app` — the frontend is served by the same Express server.
