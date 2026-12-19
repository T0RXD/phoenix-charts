# Phoenix + Wickline — Coolify Migration & Implementation Plan

**Status:** Docker/Compose deployment scaffold committed; VPS provisioning, Coolify connection, secrets, DNS and live deployment are still pending.  
**Target platform:** self-hosted Coolify on a Linux VPS.  
**Repository baseline:** `feat/live-multi-market-data` at `51c772b26f1ef5db8e66da89db09e0cc0a81ac86`.  
**Decision:** migrate Phoenix hosting and backend workloads to Coolify; Wickline is part of the initial infrastructure scope.

## 1. Goals and non-goals

### Goals
- Use Coolify as the single deployment and operations control plane for Phoenix web, APIs and Wickline, using its native Git repository integration, builds, deployments, domains, TLS and service management.
- Remove the production dependency on Vercel Functions by migrating the existing market-data routes to a persistent backend service.
- Run Wickline as an independently deployable application, preferably from a maintained Phoenix fork pinned to a reviewed upstream commit.
- Preserve the existing read-only market-data boundaries and clearly label provider, venue and volume semantics.
- Keep the NYS Markets MT5 terminal on a Windows host; connect it securely to the Linux-hosted Phoenix API.
- Establish repeatable deployments, health checks, secrets handling, backups, rollback and smoke tests before production cutover.

### Non-goals for this first infrastructure stage
- No live order execution, broker credentials in Phoenix, or trading automation.
- No assumption that Wickline's local browser settings become centrally stored data.
- No immediate rewrite of the Phoenix frontend or native port of Wickline's analytics engine.
- No public database ports or unauthenticated administrative endpoints.
- No migration of the MT5 terminal itself to Linux/Coolify.

## 2. Target architecture

| Component | Runtime | Responsibility | Initial exposure |
|---|---|---|---|
| Coolify control plane | Linux VPS / Coolify | Deployments, domains, TLS, service lifecycle | Admin access restricted |
| Phoenix Web | Static Vite build served by Nginx or equivalent | Phoenix Charts UI | `https://<phoenix-domain>` |
| Phoenix API | Persistent Node.js service | Market-data API, provider adapters, health/readiness, future application APIs | `https://api.<domain>` |
| Wickline | Separate web application + Node server | Standalone charting/research workspace and its optional proxy/streaming services | `https://wickline.<domain>` |
| PostgreSQL | Managed container on private network | Future users, journal, strategies, settings and audit records | Internal only |
| Redis (optional) | Private container | Cache/pub-sub/stream coordination when a measured need exists | Internal only |
| MT5 bridge | Windows VPS/host with NYS MT5 terminal | Read-only broker quotes, symbols and bars | HTTPS endpoint restricted to Phoenix API |

**Network rule:** only the web entry points should be public. PostgreSQL and Redis stay on Coolify's private service network. The MT5 bridge must accept traffic only from the Phoenix API where the host/network permits it, and must use TLS plus a high-entropy bearer token.

### Domain layout (placeholders)
- `phoenix.<your-domain>` — Phoenix web.
- `api.<your-domain>` — Phoenix API.
- `wickline.<your-domain>` — Wickline standalone.
- `mt5-bridge.<your-domain>` — only if a public HTTPS endpoint is unavoidable; prefer a private tunnel or allowlisted ingress.

Do not create DNS records until the domain and VPS IP are known.

## 3. Deployment model

### Coolify-native CI/CD decision
- Do not add Woodpecker, Jenkins, GitLab CI or another CI server in the initial scope. Coolify is the chosen platform for Git-triggered builds and deployments.
- Connect the Phoenix GitHub repository to Coolify using its supported GitHub source integration/webhook, and deploy the selected feature/release branch explicitly. Do not deploy `main` until the project owner approves the merge and release.
- Use Dockerfiles (or Docker Compose for the multi-service stack) as the reproducible build/deployment contract. Configure automatic deployments only for the intended branch and environment.
- Put deterministic validation in the build pipeline: dependency installation from lockfiles, unit tests, lint/type checks where configured, and production build. A failed build must prevent rollout. Add a staging environment and post-deploy smoke checks before promoting production.
- Use Coolify deployment logs, health checks, redeploy/rollback controls and resource monitoring for operations. Keep a documented manual release approval for production cutover.
- Important distinction: Coolify's native Git deployment/build workflow is not a full replacement for every GitHub Actions feature (for example, arbitrary matrix jobs, extensive artifact workflows or advanced test orchestration). If Phoenix later needs those, add a separate CI runner only for that demonstrated gap; do not introduce one now.

### Phoenix Web
- Build the existing Vite app in a multi-stage Docker build.
- Serve the generated `dist/` directory with Nginx (or another small static web server).
- Configure SPA fallback to `index.html`, compression and immutable caching for hashed assets.
- Keep API base URL configurable at build/runtime without embedding secrets in `VITE_*` variables.
- Add a container health check that verifies the static app responds.

### Phoenix API
- Replace the current Vercel-specific deployment contract for:
  - `api/markets/bitunix.js`
  - `api/markets/mt5.js`
- Extract provider logic from serverless request/response assumptions into reusable handlers, then expose those handlers from a persistent Node HTTP server.
- Preserve the existing public Bitunix read-only endpoints and authenticated MT5 proxy behavior.
- Add `/health` and `/ready`; readiness should report dependency status without leaking tokens or provider secrets.
- Apply request timeouts, response-size limits, rate limiting, CORS allowlist, structured logs and graceful shutdown.
- Keep all provider tokens and bridge credentials server-side. Never expose secrets through frontend build variables.
- Avoid selecting a new web framework until the handler extraction is reviewed; a small Node server is sufficient for the current API surface.

### Wickline
- Deploy as its own Coolify application from a Phoenix-maintained fork, not by copying its source into the Vite app.
- Pin the fork to a reviewed upstream release/commit and record the upstream license and attribution.
- Build/run on Node.js 22 or later; bind the server to `0.0.0.0` and the port supplied by Coolify.
- Initially expose it as a standalone subdomain. Do not assume it can be embedded in a Phoenix iframe: upstream CSP currently uses a restrictive `frame-ancestors` policy and must be deliberately reviewed before any framing change.
- Add authentication or an access gateway before public exposure if the deployment contains private features or user-specific state. Coolify itself is not an application login system.
- Document which preferences remain in browser storage and which data, if any, is persisted by the server. Do not claim browser localStorage is backed up by a server volume.
- Verify upstream health endpoints before configuring a Coolify health check; do not guess a path.

### Data services
- PostgreSQL is the planned durable store for Phoenix-owned user data, but no schema or data migration is included in the first deploy skeleton.
- Add Redis only when streaming fan-out, caching or job coordination requires it; do not introduce it as a mandatory dependency without a concrete consumer.
- Use private service networking, named persistent volumes and scheduled off-host backups. A Docker volume is not a backup.

## 4. Market-data and broker boundaries

- Bitunix public Futures API: retain read-only access for supported USDT perpetual markets; label the venue on every relevant view.
- NYS Markets MT5: the Windows terminal and bridge remain separate from Coolify. Configure the API's server-side `MT5_BRIDGE_URL` and `MT5_BRIDGE_TOKEN` only after the bridge is secured and verified.
- MT5 CFD bar volume is tick volume, not centralized exchange volume.
- Wickline's own provider adapters are independent until a common Phoenix data contract and adapter lifecycle are implemented.
- Wickline XAU/XAG USDT perpetuals are not NYS XAUUSD CFDs. US perpetual stock/ETF contracts are not NAS100/US30 index CFDs. Forex quote-book proxies are not consolidated interbank Level 2.
- No synthetic fallback prices should be silently substituted when a live provider is disconnected.
- Verify data-provider terms and redistribution rights before allowing multi-user access.

## 5. Phased implementation roadmap

### Phase 0 — Infrastructure decisions and readiness
- [ ] Select Linux VPS provider, region, OS and static IP.
- [ ] Confirm domain and DNS control.
- [ ] Choose initial capacity. Planning baseline: 4 vCPU, 8 GB RAM and 80 GB SSD for Coolify + Phoenix + Wickline + initial supporting services; this is a planning estimate, not a Coolify minimum or performance guarantee.
- [ ] Confirm firewall policy, SSH access, backup destination and recovery contact.
- [ ] Decide whether MT5 bridge connectivity will use private networking/VPN/tunnel or tightly allowlisted HTTPS ingress.
- [ ] Record monthly infrastructure budget and expected traffic.

**Exit criteria:** host, domain, access method, backup target and network design are documented.

### Phase 1 — Coolify foundation
- [ ] Provision a clean supported Linux server and install Coolify using its official installation process.
- [ ] Secure the Coolify admin panel (strong authentication, restricted access, SSH key-based administration).
- [ ] Connect the GitHub repository to Coolify using its native source integration and configure a webhook/automatic deployment for the selected staging branch.
- [ ] Configure DNS, HTTP/HTTPS ingress and automatic TLS.
- [ ] Configure firewall: expose only required SSH and web ingress ports; keep database/cache ports private.
- [ ] Configure off-host backup destination and test restore procedure.
- [ ] Create separate production and staging environments or clearly isolated resources.

**Exit criteria:** Coolify is reachable securely, TLS works, a test container deploys, and backup/restore is demonstrated.

### Phase 2 — Containerize and deploy Phoenix Web
- [x] Add a production Dockerfile for the Vite frontend (test gate + Vite build + Nginx runtime).
- [x] Add Nginx SPA routing, static asset caching and same-origin `/api/` reverse proxy.
- [ ] Add container health check and deployment documentation.
- [ ] Configure Coolify build steps to run locked dependency installation, available tests and the production build; verify a failing check blocks deployment.
- [ ] Deploy to a staging hostname through Coolify's Git-triggered deployment and run browser smoke tests on desktop and mobile.
- [ ] Verify no secrets are present in built assets.

**Exit criteria:** Phoenix UI loads over HTTPS from Coolify and passes build plus browser smoke tests.

### Phase 3 — Migrate Vercel API routes to Phoenix API
- [ ] Refactor Bitunix and MT5 route logic into framework-neutral handlers.
- [x] Add persistent Node API entrypoint and Dockerfile wrapping the existing read-only market-data handlers.
- [ ] Add health/readiness, timeouts, rate limits, CORS allowlist and structured error handling.
- [ ] Configure server-side environment variables in Coolify.
- [ ] Test Bitunix ticker, pairs and candles endpoints against live public API.
- [ ] Test MT5 proxy with a non-production bridge token and verify unauthorized requests fail.
- [ ] Update Phoenix frontend API base URL and remove reliance on Vercel route paths.
- [ ] Run contract tests during the Coolify build/release validation and end-to-end smoke tests after staging deployment.

**Exit criteria:** all required Phoenix API endpoints work through Coolify; Vercel is no longer on the request path.

### Phase 4 — Wickline service
- [x] Add a reproducible Wickline Docker build pinned to reviewed upstream commit `1c5196f7d37ce467fe39d85bf8ddf528e0e97e0d`; creating a Phoenix-owned fork remains a follow-up.
- [ ] Audit dependencies, scripts, CSP, network destinations, server routes and license notices.
- [x] Add production Dockerfile and Compose service configuration for Coolify.
- [ ] Set server bind host to `0.0.0.0` and use Coolify's assigned port.
- [ ] Confirm the actual health endpoint before adding a health check.
- [ ] Deploy to a staging subdomain through Coolify's native Git integration, initially standalone.
- [ ] Test chart rendering, provider connections, reconnect behavior, server streaming and browser persistence.
- [ ] Add authentication/access control before public release.
- [ ] Add a Phoenix navigation link only after the standalone service passes acceptance.

**Exit criteria:** Wickline is isolated, HTTPS-enabled, access-controlled and operational without relying on iframe embedding.

### Phase 5 — MT5 bridge connectivity
- [ ] Verify NYS Markets terminal host is Windows and MT5 is logged in.
- [ ] Confirm exact broker symbol names in Market Watch (XAUUSD, NAS100/US30 aliases and FX symbols).
- [ ] Restrict bridge ingress to the Phoenix API; enforce TLS and token rotation.
- [ ] Configure `MT5_BRIDGE_URL` and `MT5_BRIDGE_TOKEN` as server-only Coolify secrets.
- [ ] Test health, symbols, tick and bars endpoints; verify no order endpoint exists.
- [ ] Test stale-data detection, reconnects, timeout behavior and audit logs.

**Exit criteria:** Phoenix receives verified read-only broker data and correctly labels tick volume and broker-specific symbols.

### Phase 6 — Persistence, observability and production hardening
- [ ] Add PostgreSQL only with an agreed schema and migration strategy.
- [ ] Add Redis only if required by measured cache/streaming/job needs.
- [ ] Implement authentication and authorization for Phoenix-owned user data.
- [ ] Add structured logs, uptime/health monitoring, resource alerts and error reporting.
- [ ] Configure automated database backups and perform a restore drill.
- [ ] Add dependency/image scanning and a secret rotation procedure.
- [ ] Validate market-data licensing and data retention rules.

**Exit criteria:** security, recovery, monitoring and data governance are reviewed and accepted.

### Phase 7 — Cutover and Vercel retirement
- [ ] Freeze feature changes for the cutover window.
- [ ] Run full regression and provider E2E checks against Coolify.
- [ ] Lower DNS TTL in advance and prepare rollback to the previous Vercel deployment.
- [ ] Switch production DNS/API configuration to Coolify.
- [ ] Monitor error rates, latency, provider availability and user reports.
- [ ] Keep Vercel available during the agreed rollback window.
- [ ] Retire Vercel only after stable operation and explicit sign-off.

**Exit criteria:** production traffic is served by Coolify, rollback has been tested, and Vercel dependencies are removed or intentionally retained only as documented fallback.

## 6. Security and operations checklist

- [ ] No secrets committed to Git or included in frontend bundles.
- [ ] Coolify admin access restricted; SSH uses keys and least privilege.
- [ ] Public ingress limited to required web endpoints.
- [ ] PostgreSQL/Redis not publicly exposed.
- [ ] MT5 bridge uses TLS, high-entropy token, ingress restriction and read-only routes.
- [ ] Wickline authentication/access control is in place before public release.
- [ ] Health endpoints disclose no credentials, internal topology or sensitive provider errors.
- [ ] Persistent volumes have off-host backups and tested restores.
- [ ] Container images and npm dependencies are pinned/reviewed.
- [ ] Logs redact tokens, account identifiers and sensitive query parameters.
- [ ] Rate limits and request-size/time limits are enabled.
- [ ] Rollback procedure is documented and rehearsed.

## 7. Required configuration inventory

Values below are names/placeholders only. Real values must be entered directly into Coolify's secret/environment UI and must never be committed.

| Variable | Service | Purpose |
|---|---|---|
| `NODE_ENV` | Phoenix API / Wickline | Runtime mode |
| `PORT` | Phoenix API / Wickline | Internal listen port |
| `HOST` | Phoenix API / Wickline | Must bind to `0.0.0.0` in containers |
| `PHOENIX_ALLOWED_ORIGINS` | Phoenix API | Explicit browser origin allowlist |
| `MT5_BRIDGE_URL` | Phoenix API | Secured Windows bridge base URL |
| `MT5_BRIDGE_TOKEN` | Phoenix API | Bearer token shared with MT5 bridge |
| `DATABASE_URL` | Phoenix API (future) | Private PostgreSQL connection |
| `REDIS_URL` | Phoenix API (optional) | Private Redis connection |
| Wickline provider keys | Wickline | Only if required by selected adapters; server-side only |

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Current API functions are Vercel-specific | Extract handlers and test them independently before moving traffic |
| MT5 terminal is Windows-only | Keep it on a Windows host; connect via secured read-only bridge |
| Wickline is not a React component | Deploy separately first; consider deeper integration only after API/data contracts are stable |
| Wickline CSP blocks iframe embedding | Use standalone subdomain; review CSP/auth before any future iframe change |
| Provider data can be misinterpreted | Display provider, venue, instrument type and volume semantics |
| Single VPS failure | Off-host backups, documented restore, and later consider separate workload hosts |
| Public exposure of private analytics | Authentication, authorization, TLS, rate limiting and least-privilege networking |
| Licensing/redistribution constraints | Verify provider and upstream licenses before multi-user rollout |

## 9. Decisions still needed from the project owner

1. VPS provider/region and access to the server.
2. Domain to use for Phoenix, API and Wickline.
3. Whether the MT5 Windows host can reach the Coolify VPS over a private tunnel/VPN.
4. Whether Wickline should be private to the team initially or publicly accessible behind login.
5. Initial infrastructure budget and expected concurrent users.

## 10. Definition of done

The migration is complete only when:
- Phoenix Web, Phoenix API and Wickline deploy from their intended Git branches through Coolify's native Git integration, with build validation and health checks.
- The frontend no longer depends on Vercel Functions.
- Bitunix and MT5 read-only flows pass live end-to-end verification.
- Wickline is separately deployed, access-controlled and passes its provider/streaming smoke tests.
- Database/cache services, if introduced, are private and recoverable.
- TLS, monitoring, backups, restore and rollback are verified.
- Market-data provenance and licensing constraints are documented.
- Production DNS is cut over and the rollback window is closed with explicit approval.

---

## Initial deployment scaffold status

Committed in this branch: `Dockerfile`, `Dockerfile.api`, `Dockerfile.wickline`, `docker-compose.coolify.yml`, `deploy/nginx/phoenix.conf`, `server/index.mjs`, `.dockerignore`, `.env.coolify.example` and `docs/COOLIFY-DEPLOYMENT.md`. Phoenix Web runs the existing test suite before building the production bundle. Phoenix API exposes `/health`, `/ready`, `/api/markets/bitunix` and `/api/markets/mt5`; Nginx proxies `/api/` to it on the private Compose network. Wickline is pinned to the upstream commit above and its verified `/api/health` endpoint is used by the container health check.

The Compose stack deliberately does not publish the API port, database ports or Wickline to the public internet. Coolify must route the Phoenix domain to `phoenix-web:80`. Wickline must remain without a public domain until an authentication/access gateway is configured. PostgreSQL and Redis are not included yet because the current scaffold has no implemented persistence consumer.

## CI/CD platform decision

**Selected:** Coolify-native Git integration and deployment pipeline. **Not selected for the initial scope:** Woodpecker CI, Jenkins, GitLab CI or a second orchestration server. The repository remains on GitHub; Coolify watches the configured branch and builds/deploys the services. Tests and production builds must be included in the container build/release validation, with staging smoke tests and explicit production promotion. Reassess an external CI system only if the project later requires workflows Coolify cannot safely provide.

## Implementation note

This document and the Docker/Compose files are implementation artifacts, not evidence of a running Coolify host or deployed service. No VPS, DNS, secrets, broker connection, database or production deployment has been created. Container builds and live staging acceptance remain to be run.
