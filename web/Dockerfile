# The web image (ghcr.io/zimmertr/trailhead-web): the pixel world, served by
# nginx. Built from the repo root, which holds the one lockfile:
#   docker build -f web/Dockerfile .
# The four Dockerfiles share one shape, and tests/dockerfiles.test.ts holds
# them to it. Records 0006, 0007 and 0009.

# The build stage writes dist/ from the game in web/www (web/build.mjs): the
# files, each named by its content, the page's head, and the fonts' licences.
FROM mirror.gcr.io/library/node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /repo
COPY package.json package-lock.json .npmrc tsconfig.base.json ./
# Every workspace's manifest, so npm can read the whole lock; only the ones
# named below are installed.
COPY content/package.json content/
COPY common/package.json common/
COPY web/package.json web/
COPY api/package.json api/
COPY admin/package.json admin/
COPY fetcher/package.json fetcher/
COPY e2e/package.json e2e/
# --ignore-scripts, and the same in .npmrc: nothing here needs an install
# script.
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts -w web
COPY web/ web/
# The site's own address, which the link preview names its picture by. Hostnames
# are not settled yet (docs/PRD.md), so this is the one place to change it.
ARG SITE_URL=https://tjzimmerman.com
RUN npm run build -w web

# The unprivileged nginx build, which listens on 8080 and needs no root.
# Alpine, by measured findings (record 0006).
FROM mirror.gcr.io/nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
LABEL org.opencontainers.image.title="trailhead-web" \
      org.opencontainers.image.description="The pixel world of tjzimmerman.com" \
      org.opencontainers.image.source="https://github.com/zimmertr/trailhead" \
      org.opencontainers.image.licenses="PolyForm-Noncommercial-1.0.0"
COPY web/nginx.conf /etc/nginx/nginx.conf
COPY web/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /repo/web/dist/ /usr/share/nginx/html/
COPY LICENSE /usr/share/doc/trailhead/LICENSE
# Below every COPY on purpose: APP_COMMIT changes on every build, and BuildKit
# keys a RUN on every ARG in scope, so the upgrade under it runs against
# Alpine's index of the day while nothing above it rebuilds (security.md 10).
# version.json is written here, from the same three values, for the rollout's
# version check and the trail conditions board, which shows the version, the
# commit and the build time (round 8, L27).
ARG APP_VERSION=dev
ARG APP_COMMIT=dev
ARG APP_BUILT_AT=dev
USER 0
RUN apk upgrade --no-cache \
    && addgroup -S -g 10001 trailhead \
    && adduser -S -D -H -u 10001 -G trailhead trailhead \
    && printf '{"version":"%s","commit":"%s","builtAt":"%s"}\n' "${APP_VERSION}" "${APP_COMMIT}" "${APP_BUILT_AT}" > /usr/share/nginx/html/version.json
# uid and gid 10001, what the chart runs every pod as, by number so
# runAsNonRoot can check it. nginx writes only under /tmp (nginx.conf).
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
