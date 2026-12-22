FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

# chromium pulls in all its own X11/graphics/audio deps automatically
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    chromium \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install deps (including devDeps needed by vite build)
COPY package*.json ./
RUN npm install

# Copy source and pre-built dist — skip vite build (pre-built locally)
COPY . .
RUN if [ ! -f "dist/index.html" ]; then NODE_OPTIONS=--max-old-space-size=1024 npm run build; fi

ENV NODE_ENV=production \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    CHROMIUM_PATH=/usr/bin/chromium

EXPOSE 3000

CMD ["node", "server.js"]
