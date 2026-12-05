# Headless Chromium for screenshots of the pixel world. Built on first use by shot.sh.
FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5
WORKDIR /lab
# The package comes from the lock, at the image's own Playwright version (lab/package.json).
COPY lab/package.json lab/package-lock.json ./
RUN npm ci --ignore-scripts >/dev/null
ENTRYPOINT ["node", "/lab/shot.mjs"]
