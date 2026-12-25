# Hosting OfflineGraph Internationally

The graphing calculator itself stays **100% offline-capable** (zero CDNs or external dependencies), while `teacher_server.py` can be hosted on any HTTPS server so teachers and students anywhere in the world can connect.

---

## Option 1: Instant Global Test Link (No Signup — 10 Seconds)

If your server is already running locally on port `8787`, open a new Terminal and run a temporary HTTPS tunnel:

### Using Cloudflare Tunnel (recommended)
```bash
brew install cloudflared
cloudflared tunnel --url http://localhost:8787
```

It prints a public HTTPS URL like `https://random-words.trycloudflare.com`:
- **Teachers open:** `https://random-words.trycloudflare.com/teacher`
- **Students (browser) open:** `https://random-words.trycloudflare.com/student`
- **Students (`OfflineGraph.app`)**: Click **Test Mode** → **Connect to Teacher Dashboard** → paste `https://random-words.trycloudflare.com` + the Join Code!

---

## Option 2: Permanent Global Hosting (Render.com — Free Tier)

This folder already includes `Dockerfile`, `.dockerignore`, `render.yaml`, and `Procfile`.

1. Push this folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** (or **Web Service** → Docker) → select your repo.
3. Click **Deploy**. In ~1 minute you get a permanent HTTPS URL like `https://offlinegraph-teacher.onrender.com`:
   - Teacher Dashboard: `https://offlinegraph-teacher.onrender.com/teacher`
   - Student Web App: `https://offlinegraph-teacher.onrender.com/student`
   - Health Check: `https://offlinegraph-teacher.onrender.com/health`

*(Also works out of the box on **Railway**, **Fly.io** (`fly launch`), and **Google Cloud Run** (`gcloud run deploy --source .`).)*

---

## Security Built In for Public Internet Hosting

- **6-digit random unlock codes** (generated with `secrets.randbelow`).
- **Brute-force rate limiting** on `/api/verify-unlock` (8 wrong tries locks the student's unlock prompt for 30s).
- **Teacher token authentication** — only the browser that created a session can view the roster, send messages, or trigger remote unlocks.
- **Automatic session expiry** (12 hours) so memory stays bounded.
- **Offline resilience** — if a student's internet drops mid-test, all graphing, math, regressions, and stats continue working smoothly and heartbeats reconnect automatically when online again.

> **Production tip:** For very large deployments (multiple server replicas / persistent history across restarts), swap the in-memory `SESSIONS` dictionary in `teacher_server.py` for Redis or Postgres.
