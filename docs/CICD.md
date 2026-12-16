# CI/CD

How a change gets from a PR to a release. The pipeline is zimmertr/yggdrasil's reusable workflows, pinned by commit SHA with the version in a comment; Renovate moves the pins. Every Docker Hub image, the services' bases and the Makefile's tools, is pulled through `mirror.gcr.io`, Google's cache of Docker Hub, so a Docker Hub outage or rate limit doesn't fail CI, and Renovate still reads its tags and publish dates from Docker Hub (zimmertr/yggdrasil record 0070).

```mermaid
flowchart LR
    pr["PR"] --> checks["PR Checks, Lint, PR Title"]
    checks -- "squash merge" --> main["main"]
    main --> release["release.yml<br>yggdrasil release module"]
    release --> ghcr[("ghcr.io/zimmertr/trailhead-*<br>under the version")]
    release --> scan["Trivy, per image"]
    scan -- "all clean" --> tag["git tag and GitHub release"]
    weekly["image-scan.yml, Mondays"] --> ghcr
```

## Pull request checks

Each job of the repo's own runs a `make` target, so a red check reruns locally in Docker the same way ([DEVELOPMENT.md](DEVELOPMENT.md)).

| Check | Workflow | Runs |
|---|---|---|
| `PR Title / PR Title` | `pr-title.yml` | yggdrasil's title check: `type(scope): summary` |
| `Lint / actionlint`, `Lint / zizmor`, `Lint / semgrep`, `Lint / shellcheck`, `Lint / docs` | `lint.yml` | yggdrasil's lint: the workflows, the Dockerfiles, the scripts, and the docs' links and em dashes |
| `Static Checks` | `pr.yml` | `make lint` (ESLint and its rules' self-test), `make typecheck`, `make check-openapi` |
| `Unit Tests` | `pr.yml` | `make test`, with line and branch coverage as a sticky PR comment |
| `Database Tests` | `pr.yml` | `make test-db` against a throwaway Postgres, with its coverage as a sticky comment |
| `Docker Build / Docker Build (zimmertr/trailhead-<service>)`, one per image | `pr.yml` | yggdrasil's `docker-build` module over the release's four images: hadolint, the linux/amd64 build, a sticky Trivy comment, and a failure on any fixable Critical or High. Each image is saved for the jobs below (record [0012](architectural-decision-records/0012-the-pr-builds-the-images-through-yggdrasils-docker-build-module.md)) |
| `Smoke (web)`, `Smoke (api)`, `Smoke (admin)`, `Smoke (fetcher)` | `pr.yml` | `make smoke` against the image `Docker Build` saved |
| `Dependency Review / Dependency Review` | `pr.yml` | yggdrasil's `dependency-review` module: fails a PR that adds a package version with a known High or Critical vulnerability |
| `Changes` | `pr.yml` | Whether the PR changes anything but docs (Markdown and `design/art/`). When it does not, the browser suite is skipped |
| `Browser Smoke & Axe (1 of 4)` to `(4 of 4)` | `pr.yml` | The browser suite and axe in Chromium, cut in four with Playwright's `--shard` (`make browser-run PROJECT=chromium SHARD=1/4`), against the web image `Docker Build` saved. Skipped on a PR that changes only docs |
| `Browser Smoke & Axe` | `pr.yml` | Green only when all four quarters are, or when they were skipped for a PR that changes only docs. It is the name the ruleset requires |
| `Lighthouse / Lighthouse` | `pr.yml` | yggdrasil's `lighthouse` module against the same image, with the URLs and budgets in `.github/lighthouserc.json`. `make lighthouse` runs the same config locally |
| `Compose` | `pr.yml` | `make compose-smoke`: `docker-compose.yml` up, checked from outside |

yggdrasil's `repos/zimmertr/trailhead.yml` lists the ones branch protection requires. Renaming a job strands PRs on a check that never reports.

## Browsers on demand

A PR runs the browser suite in Chromium only. `browsers.yml` runs what it leaves out, and nothing requires it:

| Check | Runs |
|---|---|
| `Browser Smoke & Axe (Firefox)`, `Browser Smoke & Axe (WebKit)` | The same suite in the other two engines (`make browser PROJECT=firefox`), 17 to 21 minutes each |
| `Soak & Sound Lab` | A game hour of the map and of the crowded map, a quarter of an hour of each side scene and the off-route page, and the sound lab, as Playwright tests (`make browser PROJECT=lab`), 6 to 9 minutes |

Start it from the Actions tab ("Browsers On Demand", "Run workflow", pick the branch) or with `gh workflow run browsers.yml --ref <branch>`, before a release or after a change an engine could take differently. Its checks show on the branch's PR. It also runs by itself on a PR that changes `browsers.yml`.

## The release

Every push to main runs `release.yml`, which calls yggdrasil's `release` module with the four images, each built from the repo root with its own Dockerfile, for linux/amd64. In order: the module reads the bump from the squash commit's title; each image is built with `APP_VERSION`, `APP_COMMIT` and `APP_BUILT_AT`, an SBOM and provenance, pushed to `ghcr.io/zimmertr/trailhead-<service>` under the version only, and attested with GitHub's signed build provenance, which `gh attestation verify oci://ghcr.io/zimmertr/trailhead-<service>:<version> --owner zimmertr --signer-workflow zimmertr/yggdrasil/.github/workflows/release.yml` checks; Trivy scans each; and only when every scan passes, the commit is tagged and an immutable GitHub release is published. The checks it reports are `Release / Version`, `Release / Build & Push (zimmertr/trailhead-<service>)`, `Release / Scan Pushed Image (zimmertr/trailhead-<service>, linux/amd64)` and `Release / Tag and Release`.

Nothing deploys yet. The release passes no `deploys` and no `charts`: deploying waits until TJ picks the hostnames, and the chart releases from zimmertr/trailhead-helm. When it does, the release adds a deploy bump to Kubernetes-Manifests that pins each image by digest, as Bluebird's does.

A release that fails part way is finished with "Re-run failed jobs", or by releasing again from main. Fix forward: never push or move an image tag by hand.

## The weekly scan

`image-scan.yml` runs yggdrasil's `image-scan` module every Monday and on demand, over the latest release's four images. It sends the findings to the Security tab and fails only on a fixable Critical or High. It fails until the first release exists.

## Scorecard

`scorecard.yml` runs yggdrasil's `scorecard` module every Monday and on every push to main. OpenSSF Scorecard's findings go to the Security tab, and nothing fails a PR.

## Secrets

None. Every job uses its own `GITHUB_TOKEN`: the release pushes to GHCR with it, and the PR jobs use it for their sticky comments. When deploys arrive, the release needs `GH_PAT` (contents and pull-requests write on Kubernetes-Manifests) as its `deploy-token`, as Bluebird's does. The fetcher's GitHub token lives in the cluster, in the `trailhead-fetcher-tokens` Secret, never in GitHub Actions.
