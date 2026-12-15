# Headless Chromium for screenshots of the pixel world. Built on first use by shot.sh.
FROM mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe
WORKDIR /lab
# The package comes from the lock, at the image's own Playwright version (lab/package.json).
COPY lab/package.json lab/package-lock.json ./
RUN npm ci --ignore-scripts >/dev/null
ENTRYPOINT ["node", "/lab/shot.mjs"]
