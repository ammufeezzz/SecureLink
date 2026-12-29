# 🔒 SecureLink

**An ML-powered "safe URL shortener" that detects phishing links *before* it shortens them.**

🌐 **Live:** [https://securelinkai.xyz](https://securelinkai.xyz)

Most URL shorteners will happily shorten a phishing link and help it spread. SecureLink runs every URL through a machine-learning phishing detector at shorten-time — **safe links get a short code, malicious links get blocked** with an explanation of *why*.

---

## ✨ Features

- 🧠 **ML phishing detection** — every URL is scored by a trained classifier (~96–97% accuracy) before it's shortened
- 🚫 **Explainable blocking** — unsafe links are rejected with human-readable reasons (e.g. *"contains an '@' symbol to disguise the real destination"*)
- 🔗 **Short links** — compact Base-62 codes or optional custom aliases
- 👤 **JWT authentication** — stateless auth; every user owns their own links
- ⚡ **Redis caching** — redirects are served from cache (sub-millisecond), not the database
- 🛡️ **Rate limiting** — per-user and per-IP limits (incl. brute-force protection on login)
- 📊 **Click analytics** — total clicks, 7-day chart, per-day breakdown, CSV export, and last-accessed, recorded asynchronously so redirects stay instant
- 📱 **QR codes** — preview and download an SVG QR code for any short link
- ⏯️ **Link controls** — pause, resume, delete, or set links to expire after 1, 7, or 30 days
- 🔒 **HTTPS** — automatic TLS via Caddy + Let's Encrypt on a custom domain

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    U[User / Browser] -->|HTTPS| C[Caddy<br/>reverse proxy + auto-TLS]

    C -->|/ static| R[React SPA]
    C -->|/api/*| API[FastAPI Backend]
    C -->|/r/:code| API

    subgraph Backend
      API --> AUTH[JWT Auth + Rate Limit]
      API --> ML[ML Phishing Model]
      ML --> EXT[Feature Extractor<br/>13 URL features]
    end

    API -->|links, users, analytics| M[(MongoDB Atlas)]
    API -->|cache + rate-limit counters| RD[(Redis Cloud)]

    subgraph AWS EC2
      C
      API
    end
```

### Request flow — shortening a link
1. Browser → **Caddy** (HTTPS, reverse proxy) → `/api/encode` → **FastAPI**
2. **JWT auth** validates the user; **Redis** rate-limiter checks the request budget
3. **Dedupe check** (MongoDB) — has *this user* already shortened this URL?
4. If new → **feature extractor** turns the URL into 13 numeric features → **ML model** predicts safe/unsafe
5. **SAFE** → use the requested alias or Base-62 encode an atomic counter → store `{code, url, owner, expires_at}` in MongoDB → return short URL
6. **UNSAFE** → log the attempt to `blocked_links` + return the reasons → **no short link created**

### Request flow — following a short link (`/r/:code`)
1. Browser → Caddy → `/r/:code` → FastAPI
2. **Redis cache** lookup on the code and its expiry/active status (fast path). Miss → fall back to MongoDB and back-fill the cache
3. Return `410 Gone` for paused or expired links; otherwise `302` redirect to the destination
4. Click analytics (`total_clicks`, `daily_clicks`, `last_accessed`) recorded in a **background task** so the redirect isn't delayed

---

## 🧠 How the ML actually works

SecureLink's model isn't trained on millions of URLs — it's trained to recognise **suspicious characteristics**. Each URL is converted into **13 features**, and the model learns which combinations indicate phishing.

The **feature extractor** (`URLUtils`) computes, for any URL:

| Category | Features |
|---|---|
| **Lexical** (parsed from the string) | IP-address host, URL length, shortening service, `@` symbol, `//` redirect, `-` in domain, sub-domain depth, `https` token |
| **Certificate** | SSL/TLS handshake validity |
| **HTML** (one page fetch) | request-URL origin, anchor-link origin, script/style origin, form-submission target |

Each feature is encoded as `1` (legit), `0` (suspicious), or `-1` (phishing) to **exactly match the training data**. The critical detail: the extractor's output column names, order, and encoding must line up with training — enforced at inference by reordering to `model.preprocessor.feature_names_in_`.

The model itself is a bundle: a `KNNImputer` preprocessor + the best classifier selected via `GridSearchCV` over several algorithms, saved as `final_models/model.pkl`. Training experiments are tracked with **MLflow / DagsHub**.

> **Design note:** the ML check (including a live page fetch for HTML features) runs **once, at shorten-time** — never on the redirect hot path. Redirects stay instant via the Redis cache.

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| **ML / Data** | scikit-learn, pandas, numpy, MLflow, DagsHub |
| **Backend** | FastAPI, Uvicorn, PyJWT, bcrypt, Pydantic |
| **Database** | MongoDB (Atlas in prod, local container in dev) |
| **Cache / Rate limiting** | Redis (Redis Cloud) |
| **Frontend** | React, Vite, Tailwind CSS, React Router |
| **Reverse proxy / TLS** | Caddy (automatic HTTPS via Let's Encrypt) |
| **Containerisation** | Docker, Docker Compose (multi-stage builds) |
| **Hosting** | AWS EC2 (Ubuntu) + Elastic IP + custom domain |

---

## 📡 API

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `GET`  | `/` | – | Health check |
| `POST` | `/predict` | – | Score a URL (safe / unsafe) without shortening |
| `POST` | `/encode` | ✅ | Shorten a URL (runs the ML gate); optional `alias` (3-30 lowercase letters, digits, or single hyphens) and `expires_in_days`: `1`, `7`, `30`, or `null` |
| `POST` | `/auth/register` | – | Create an account |
| `POST` | `/auth/login` | – | Log in → returns a JWT |
| `GET`  | `/my-links` | ✅ | List the current user's links + analytics |
| `PATCH` | `/my-links/{code}/status` | ✅ | Pause or resume one of the current user's links |
| `DELETE` | `/my-links/{code}` | ✅ | Delete one of the current user's links |
| `GET`  | `/r/{code}` | – | Redirect a short code to its destination |

Paused or expired short links return `410 Gone` instead of redirecting. Shortening a URL that's already in your links updates its expiration setting; an existing short code cannot be changed by submitting a new alias.

---

## 📁 Project Structure

```
SecureLink/
├── app/                      # FastAPI serving layer
│   ├── main.py               #   endpoints, auth, rate limiting, ML gate
│   ├── db.py                 #   MongoDB client, collections, atomic counter
│   ├── cache.py              #   Redis client
│   └── utils.py              #   base62 encoder, phishing reasons, password hashing
├── networksecurity/          # ML training pipeline
│   ├── components/           #   data ingestion → validation → transformation → model_trainer
│   ├── entity/ constant/ ... #   configs, artifacts, exceptions, logging
│   └── utils/ml_utils/model/ #   URLUtils feature extractor + NetworkModel bundle
├── frontend/                 # React (Vite + Tailwind) SPA
│   ├── src/pages/            #   LoginPage, Dashboard
│   ├── Dockerfile            #   multi-stage: node build → Caddy serve
│   └── Caddyfile             #   static serving + /api & /r reverse proxy + auto-HTTPS
├── final_models/model.pkl    # trained model (git-ignored)
├── Dockerfile                # backend image
├── docker-compose.yml        # local dev (app + mongo)
├── docker-compose.prod.yml   # production (frontend[Caddy] + backend)
└── requirements.txt
```

---

## 🚀 Running Locally

### Prerequisites
- Python 3.13, Node.js 20+, Docker
- A Redis instance (a free [Redis Cloud](https://redis.com/try-free/) tier works)
- MongoDB — either a local container (below) or MongoDB Atlas

### 1. Clone & install
```bash
git clone https://github.com/ammufeezzz/SecureLink.git
cd SecureLink
pip install -r requirements.txt
```

### 2. Start a local MongoDB (Docker)
```bash
docker run -d --name securelink-mongo -p 27017:27017 mongo:7
```

### 3. Configure environment
Create a `.env` in the project root:
```env
# MongoDB — local dev
MONGODB_URI=mongodb://localhost:27017
# (or Atlas: leave MONGODB_URI unset and set the three below)
# MONGODB_USERNAME=...
# MONGODB_PASSWORD=...
# MONGODB_CLUSTER=...

# Auth
JWT_SECRET=your-long-random-secret

# Redis (Redis Cloud)
REDIS_HOST=...
REDIS_PORT=...
REDIS_USERNAME=...
REDIS_PASSWORD=...

# Optional — base for generated short URLs (defaults to http://localhost:8000)
# BASE_URL=http://localhost:8000
```

> The model file `final_models/model.pkl` is git-ignored. Generate it by running the training pipeline (below), or drop in a pre-trained one.

### 4. Run the backend
```bash
uvicorn app.main:app --reload
# API docs at http://localhost:8000/docs
```

### 5. Run the frontend
```bash
cd frontend
npm install
npm run dev
# app at http://localhost:5173
```

### (Optional) Retrain the model
```bash
python main.py    # runs data ingestion → validation → transformation → model training
```
Requires MLflow/DagsHub env vars (`MLFLOW_TRACKING_REPO`, `MLFLOW_TRACKING_USERNAME`) for experiment tracking.

---

## 🐳 Deployment

Production runs on **AWS EC2** as two containers orchestrated by `docker-compose.prod.yml`:

- **`frontend`** — multi-stage build: Node builds the React app, then **Caddy** serves the static files, reverse-proxies `/api/*` and `/r/*` to the backend, and **automatically provisions + renews the TLS certificate** for the domain.
- **`backend`** — the FastAPI app, reachable only internally via the Caddy network (not published to the public).

Databases are managed services (**MongoDB Atlas** + **Redis Cloud**) — no database containers in production.

```bash
# on the server
docker compose -f docker-compose.prod.yml up -d --build
```

Networking: Caddy listens on `80`/`443`; short-link redirects live under `/r/` so they never collide with the SPA routes; the backend's `BASE_URL` is set to the public HTTPS domain so generated short links are secure.

---

## 💡 Key Engineering Decisions

- **Train/serve consistency** — inference reorders features to `model.preprocessor.feature_names_in_`, guaranteeing the model sees columns in the exact order/encoding it was trained on.
- **ML at shorten-time, not redirect-time** — expensive checks (incl. a live page fetch) run once; redirects are cache-served and instant.
- **Stateless JWT** — no server-side sessions; the signed token *is* the session, so the API scales horizontally.
- **Per-user dedupe** — a compound unique index on `(owner, url)` means each user gets their own code + analytics for a URL (matching how real shorteners behave).
- **Cache-aside** — MongoDB is the source of truth; Redis is a speed layer, back-filled on miss.
- **Reverse proxy over CORS** — Caddy serves the app and API from one origin, eliminating CORS entirely and keeping the backend off the public internet.
- **12-factor config** — every environment-specific value (`MONGODB_URI`, `BASE_URL`, API base) is driven by env vars, so the same image runs in dev and prod unchanged.

---

## 🗺️ Future Improvements

- Automated test suite (pytest for the extractor + API)
- Responsive / mobile-first UI
- Slimmer serving image (split training-only deps out of the runtime image)
- Public per-link analytics pages
- Model retraining on fresh phishing feeds to counter drift

---

## 📄 License

Built as a portfolio project. Feel free to explore and learn from it.
