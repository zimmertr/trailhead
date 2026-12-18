# Headless Chromium for screenshots of the pixel world. Built on first use by shot.sh.
FROM mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199
WORKDIR /lab
# The package comes from the lock, at the image's own Playwright version (lab/package.json).
COPY lab/package.json lab/package-lock.json ./
RUN npm ci --ignore-scripts >/dev/null
ENTRYPOINT ["node", "/lab/shot.mjs"]
