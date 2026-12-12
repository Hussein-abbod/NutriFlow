# Deploying NutriFlow on a VPS (Docker + Cloudflare Tunnel)

This guide puts NutriFlow online as a public demo on one Linux VPS with Docker Compose.
Cloudflare sits in front: it serves HTTPS and reaches the server through a **Cloudflare Tunnel**.
The tunnel runs on the VPS (the `cloudflared` container), so the site stays online 24/7
without your laptop. The VPS opens no web ports and its IP stays hidden.

```
 Users ──HTTPS──▶ Cloudflare ◀────── tunnel (outbound from the VPS) ──────┐
                                                                          │
   VPS (Docker network, no public ports)                                  │
   ┌─────────────┐    ┌─────────┐    ┌──────────┐    ┌──────────┐         │
   │ cloudflared │───▶│  caddy  │───▶│ backend  │───▶│    db    │         │
   └──────┬──────┘    │ web app │    │ FastAPI  │    │ MariaDB  │         │
          └───────────┴─────────┴────┴──────────┴────┴──────────┴─────────┘
```

| Address | Served by |
| --- | --- |
| `https://example.com` | the web app (React PWA, static files from Caddy) |
| `https://www.example.com` | redirect to `https://example.com` |
| `https://api.example.com` | the FastAPI backend (through Caddy) |

| File | Purpose |
| --- | --- |
| `deploy/docker-compose.yml` | The four services, volumes and settings |
| `deploy/Caddyfile` | Routes each hostname, caching rules, proxy to the API, real visitor IP |
| `deploy/.env.example` | Template for the secrets (copy to `deploy/.env` on the server) |
| `backend/Dockerfile`, `backend/.dockerignore` | API image (runs migrations on start) |
| `frontend/Dockerfile`, `frontend/.dockerignore` | Builds the PWA and serves it with Caddy |

The `.dockerignore` files keep `venv`, `node_modules`, tests, coverage, local `.env` files,
build output and the raw USDA downloads out of the images.

Why the API lives on `api.example.com` and not on `example.com/api`: the refresh cookie uses
`Path=/auth` and `SameSite=strict`. A subdomain of the same domain keeps it "same-site"
and needs no change to the routes.

---

## Order of work

1. Domain + Cloudflare (nameserver change can take a few hours, so start here)
2. VPS (buy it while the nameservers update)
3. Cloudflare Tunnel (get the token)
4. Server setup and start

## 1. Buy a domain and add it to Cloudflare

1. Buy a domain from any registrar (Namecheap, Porkbun, ...), or directly from Cloudflare Registrar.
   This guide uses `example.com`; replace it with yours everywhere.
2. In the Cloudflare dashboard: **Add a domain**, choose the **Free** plan.
3. Cloudflare shows two nameservers. At your registrar, replace the domain's nameservers with these two.
4. Wait until Cloudflare marks the domain **Active** (you get an email).

Do **not** create A records for the app: the tunnel creates the DNS records itself (step 3).

Recommended Cloudflare settings for the domain:

- **SSL/TLS > Edge Certificates:** turn on **Always Use HTTPS**.
- **Speed / Optimization:** leave **Rocket Loader** off (it rewrites the app's JavaScript).

## 2. Buy a VPS

Any provider works (Hetzner, DigitalOcean, Contabo, Vultr, ...).

- **OS:** Ubuntu 24.04 LTS (or 22.04)
- **Size:** at least 2 GB RAM and 20 GB disk. The frontend build and the USDA seed need the memory.
  On a 1 GB server add swap first (see Troubleshooting).
- Log in with SSH.

## 3. Create the Cloudflare Tunnel

1. Cloudflare dashboard > **Zero Trust** > **Networks** > **Tunnels** > **Create a tunnel**.
2. Type **Cloudflared**, name it `nutriflow`, save.
3. On the install screen choose **Docker**. The command shown ends with `--token eyJ...`.
   Copy only the token (the long `eyJ...` value). Do not run the command; Docker Compose runs cloudflared.
4. Add three **public hostnames** (the tab may be called *Public Hostname* or *Published application routes*),
   all pointing to the same internal service:

   | Subdomain | Domain | Service type | URL |
   | --- | --- | --- | --- |
   | *(empty)* | `example.com` | HTTP | `caddy:80` |
   | `www` | `example.com` | HTTP | `caddy:80` |
   | `api` | `example.com` | HTTP | `caddy:80` |

   Cloudflare creates the DNS records for them automatically. Caddy tells the three apart by hostname.

The tunnel shows **Inactive / Down** until the containers start in step 7. That is expected.

## 4. Prepare the server

```bash
# updates and firewall: only SSH is needed (the tunnel is an outbound connection)
sudo apt update && sudo apt upgrade -y
sudo ufw allow OpenSSH
sudo ufw enable

# Docker Engine + Compose plugin (official script)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# log out and back in, then check:
docker compose version
```

## 5. Get the code

```bash
git clone https://github.com/<your-account>/nutriflow.git
cd nutriflow
```

For a private repository, use a GitHub deploy key or a personal access token.

## 6. Configure the secrets

```bash
cp deploy/.env.example deploy/.env
nano deploy/.env
```

| Variable | Value |
| --- | --- |
| `DOMAIN` | `example.com` (no `https://`, no `www.`) |
| `CLOUDFLARE_TUNNEL_TOKEN` | the token from step 3 |
| `DB_PASSWORD`, `DB_ROOT_PASSWORD` | output of `openssl rand -hex 32` (two different values) |
| `SECRET_KEY` | output of `openssl rand -hex 32` |
| `USDA_API_KEY` | your key from https://fdc.nal.usda.gov/api-key-signup (`DEMO_KEY` is heavily rate-limited) |
| `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY` | the same keys as in your local `backend/.env` |

`deploy/.env` is git-ignored. Never commit it, and never share the tunnel token: anyone with it can
serve content on your hostnames. Keep `DB_PASSWORD` to letters and digits, because it is placed inside
the database URL.

## 7. Build and start

```bash
cd deploy
docker compose up -d --build
docker compose ps          # all four running; db and backend "healthy"
docker compose logs -f     # Ctrl+C to stop following
```

On start, the backend waits for MariaDB and runs `alembic upgrade head`, so the tables are created
automatically. `docker compose logs cloudflared` should show `Registered tunnel connection`, and the
tunnel turns **Healthy** in the Cloudflare dashboard.

## 8. Load the food catalog (once)

The catalog is filled from USDA FoodData Central. The script downloads the data (a few hundred MB)
into the `usda_raw` volume and imports it:

```bash
docker compose exec backend python -m scripts.seed_foods
```

Run it once. The downloaded files stay in the volume, so a re-run does not download them again.

### Arabic food search (once)

Arabic searches and Arabic food names use two offline translation models (OPUS-MT, run on the CPU
inside the backend, no external service). Download them into the `translation_models` volume,
restart the backend so it loads them, then translate the catalog names in advance:

```bash
docker compose exec backend python -m scripts.download_translation_models
docker compose restart backend
docker compose exec backend python -m scripts.translate_foods
```

The default models take about 500 MB of disk and about as much RAM once loaded, and more while
the download is being converted. On a server with 1 GB of RAM use the smaller ones (about 160 MB in
all, slightly less accurate): add `--size small` to the first command. Without the models, Arabic search still
works for the common foods in the built-in dictionary.

## 9. Check that it works

- `https://example.com` opens the app.
- `https://www.example.com` redirects to `https://example.com`.
- `https://api.example.com/health` returns `{"status":"ok"}`.
- Register an account, log in, refresh the page (you stay logged in: the refresh cookie works),
  search a food, log a meal, and ask the coach a question.
- Switch the app to Arabic and search "رز": rice appears with its Arabic name.
- On a phone, open the site and use "Add to Home screen" to install the PWA.

---

## Updating to a new version

```bash
cd ~/nutriflow
git pull
cd deploy
docker compose up -d --build
docker image prune -f      # remove old images
```

New migrations run automatically when the backend restarts. Users get the new frontend on their next
visit (the service worker shows an update prompt). If an old version still shows, purge the cache in
Cloudflare (**Caching > Configuration > Purge Everything**).

## Backups

Database dump into a file on the server:

```bash
cd ~/nutriflow/deploy
docker compose exec -T db sh -c 'mariadb-dump -u root -p"$MARIADB_ROOT_PASSWORD" nutriflow' \
  | gzip > ~/nutriflow-$(date +%F).sql.gz
```

Restore:

```bash
gunzip -c ~/nutriflow-2026-12-12.sql.gz \
  | docker compose exec -T db sh -c 'mariadb -u root -p"$MARIADB_ROOT_PASSWORD" nutriflow'
```

Copy the dumps off the server (for example with `scp`) from time to time.

## Useful commands

```bash
docker compose ps                       # status
docker compose logs -f backend          # API logs
docker compose logs -f cloudflared      # tunnel logs
docker compose restart backend          # restart the API
docker compose exec db sh -c 'mariadb -u root -p"$MARIADB_ROOT_PASSWORD" nutriflow'   # SQL shell
docker compose down                     # stop (data is kept in the volumes)
```

Never run `docker compose down -v` unless you want to **delete the database**.

---

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| Cloudflare error 1033 / tunnel "Down" | cloudflared is not running or the token is wrong: `docker compose logs cloudflared`, fix `CLOUDFLARE_TUNNEL_TOKEN`, `docker compose up -d`. |
| Cloudflare error 502 | The public hostname URL is wrong. It must be type **HTTP** with URL `caddy:80`. Check `docker compose ps` that caddy runs. |
| Blank page or 404 for one hostname | `DOMAIN` in `deploy/.env` does not match the hostname in Cloudflare. Fix it and run `docker compose up -d --build`. |
| Logged out after every page refresh | Open the site on `https://` with your real domain. The cookie is `Secure` and `SameSite=strict`. |
| CORS error in the browser console | `DOMAIN` does not match the address in the browser. Fix it and rebuild (the API URL is built into the frontend). |
| Backend keeps restarting | `docker compose logs backend`. Usually a missing or short `SECRET_KEY` (32+ characters) or a database password mismatch. If you changed `DB_PASSWORD` after the first start, the old one is still stored in the `db_data` volume. |
| Build killed / out of memory on a small VPS | Add swap: `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile` |
| Food search returns nothing | The catalog is not seeded yet (step 8). |
| AI features fail | Check the `GROQ_API_KEY` / `GEMINI_API_KEY` values and `docker compose logs backend`. |

## Known limits of this setup

- **One API worker.** Revoked tokens and rate-limit counters are kept in memory, so the API runs
  with exactly one Uvicorn worker. A restart clears the revoked-token list (see AGENTS.md, Known issues).
  Moving them to the database or Redis would allow more workers.
- **Single server.** The app, API and database share one VPS. This is fine for a demo; for real users,
  add automatic off-site backups and monitoring.
- **Native apps later.** When the Capacitor apps are added, put their origins
  (for example `capacitor://localhost`, `https://localhost`) in `CORS_ORIGINS` in `docker-compose.yml`.
