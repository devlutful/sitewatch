# ── SiteWatch Dockerfile ──
# Works on Railway, Render, Fly.io, DigitalOcean, any VPS

FROM node:20-slim

# Install Chromium and all dependencies Puppeteer needs
RUN apt-get update && apt-get install -y \
    chromium \
    fonts-liberation \
    fonts-noto-color-emoji \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libxss1 \
    libxtst6 \
    xdg-utils \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Tell Puppeteer to use system Chromium (don't download its own)
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

WORKDIR /app

# Copy and install deps
COPY package*.json ./
RUN npm ci --only=production

# Copy app files
COPY server.js .
COPY public/ ./public/

EXPOSE 3000

CMD ["node", "server.js"]
