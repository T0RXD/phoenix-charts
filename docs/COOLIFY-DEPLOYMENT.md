# Coolify deployment runbook

This repository contains a first deployable Docker/Compose scaffold for Phoenix Web, Phoenix API and Wickline. It does not provision a VPS, create DNS records, configure secrets in Coolify, or publish services.

## Files

- `docker-compose.coolify.yml`: Phoenix Web, Phoenix API and Wickline services on a private Compose network.
- `Dockerfile`: Vite production build, test gate and Nginx static runtime.
- `Dockerfile.api`: minimal Node 22 API runtime.
- `server/index.mjs`: persistent HTTP server wrapping the existing read-only Bitunix and MT5 market routes.
- `Dockerfile.wickline`: Wickline server built from pinned upstream commit `1c5196f7d37ce467fe39d85bf8ddf528e0e97e0d`.
- `deploy/nginx/phoenix.conf`: SPA fallback and same-origin reverse proxy from `/api/*` to Phoenix API.
- `.env.coolify.example`: names and placeholders only; never add real secrets to Git.

## Coolify setup

1. Provision a supported Linux VPS and install Coolify using the official Coolify installation guide.
2. Connect the GitHub repository `T0RXD/phoenix-charts` to Coolify.
3. Create a Docker Compose resource and select `docker-compose.coolify.yml`.
4. Select branch `feat/live-multi-market-data` for staging. Do not deploy `main` until the feature branch has been reviewed and merged.
5. Set the Compose project environment variables in Coolify:
   - `PHOENIX_ALLOWED_ORIGINS=https://<your-phoenix-hostname>`
   - `MT5_BRIDGE_URL` and `MT5_BRIDGE_TOKEN` only after the Windows bridge is secured. Leave them unset until then.
6. Configure the Phoenix public domain on service `phoenix-web`, target container port `80`.
7. Configure the Wickline domain only after an authentication/access gateway is in place, target container port `5173`. Until then, do not create a public route for Wickline.
8. Do not publish `phoenix-api` directly. It is reachable through the Phoenix Nginx same-origin `/api/` proxy on the private Compose network.
9. Confirm container health checks, TLS, logs and restart behavior. Test `https://<your-phoenix-hostname>/`, `/api/markets/bitunix?action=ticker&symbol=BTCUSDT`, and `/api/markets/mt5?action=health` (the last returns 503 until the bridge is configured).
10. Keep a previous deployment available for rollback until staging and production acceptance are complete.

## Build and deployment behavior

- Phoenix Web Docker build runs `npm test` before `npm run build`; a failing test prevents the image from being built.
- The GitHub Actions workflow remains as a pull-request/push quality check. Coolify owns service builds and deployments; no additional CI server is introduced.
- Wickline is pinned to a reviewed upstream commit rather than floating `main`. To upgrade it, audit the new upstream commit, update `WICKLINE_COMMIT` in `Dockerfile.wickline`, then build and smoke-test.
- The Wickline upstream server exposes `GET /api/health`; the container health check uses that verified route. Its server must bind to `0.0.0.0` inside Docker.
- Wickline upstream CSP sets `frame-ancestors 'none'`; deploy it as a standalone service, not as a Phoenix iframe.

## Security boundaries

- Do not commit secrets or place them in Vite `VITE_*` variables.
- The API only exposes GET market-data routes; it has no order-placement route.
- MT5 remains on a Windows host. The Linux Coolify stack does not run the MT5 terminal.
- The MT5 bridge should be reachable only through a private tunnel/VPN or tightly allowlisted HTTPS ingress. Use a unique high-entropy token and TLS.
- The API's in-memory rate limit is a basic first guard, not a substitute for edge-level rate limiting/WAF in production.
- Wickline currently has no built-in multi-user authentication. Keep it private until protected by an access gateway or a reviewed authentication layer.
- PostgreSQL and Redis are intentionally not added to the initial Compose file: no current Phoenix feature in this scaffold requires them yet. Add persistent data services with schema, retention and off-host backup plans when Journal/user accounts are implemented.
- Configure off-host backups and perform a restore drill before production data is stored.

## Known limitations / acceptance work

- This is a deploy scaffold, not proof of a successful container build or running service.
- The Phoenix API still depends on the Windows MT5 bridge for broker CFD data; MT5 CFD volume remains tick volume.
- Confirm the exact broker symbols and bridge URL before configuring MT5 secrets.
- Verify provider redistribution terms before multi-user distribution.
- Run the GitHub checks and Coolify staging smoke tests before promoting production.
