# OfflineGraph

A fast, Desmos-inspired **offline graphing calculator** with a **native macOS desktop app**, **all 9 regression models**, **statistics, probability distributions, inference, matrices, geometry, number theory**, **visual definite integrals**, and an optional **global Teacher Dashboard & Test Lockdown Mode**.

> **Zero external dependencies.** No CDNs, no pip installs, no npm packages, no internet required for graphing.

---

## Quick Start

### 1. Use in Any Browser (100% Offline)
Open **`index.html`** directly in Chrome, Safari, Firefox, or Edge — no server or internet required.

### 2. Build & Launch the Native macOS App (`OfflineGraph.app`)
Requires macOS with Xcode Command Line Tools (`swiftc`):
```bash
chmod +x build_app.sh
./build_app.sh
open OfflineGraph.app
```
Drag `OfflineGraph.app` into `/Applications` to launch from Spotlight or your Dock. Includes:
- Custom Retina app icon (`AppIcon.icns`)
- Native menus (`⌘S` Save JSON, `⌘O` Open JSON, `⌘E` Export PNG, `⌘D` Dark/Light Theme, `⌘C`/`⌘V`/`⌘X`/`⌘A`/`⌘Z`, Full Screen)
- Persistent local autosave (`localStorage`)
- Strict offline enforcement (blocks external `http://` / `https://` navigation inside the app)
- Native macOS **Kiosk Test Lockdown Mode** (hides Dock/menu bar, disables app switching, blocks `⌘Q`/`⌘W`/closing until unlocked)

---

## Classroom Mode: Teacher Dashboard & Test Lockdown

Teachers can monitor students and enforce Test Lockdown Mode either **locally on Wi-Fi** or **globally over the internet (HTTPS)**.

### Option A — Deploy Globally on Render.com (Free Tier)
This repo includes `Dockerfile`, `.dockerignore`, `render.yaml`, and `Procfile`.

1. Sign in to [render.com](https://render.com) with GitHub.
2. Click **New +** → **Blueprint** → connect **`offline-graphing-calc`**.
3. Use:
   - **Blueprint Name:** `offlinegraph`
   - **Branch:** `main`
   - **Blueprint Path:** `render.yaml`
4. Click **Apply** and wait for the service to show **Live**.

You'll get a permanent HTTPS URL (e.g. `https://offlinegraph-teacher.onrender.com`):
- **Teacher Dashboard:** `https://<your-url>/teacher`
- **Student Web App:** `https://<your-url>/student`
- **Health Check:** `https://<your-url>/health`

### Option B — Run Locally (No Internet Needed)
```bash
python3 teacher_server.py
```
- **Teacher Dashboard:** `http://localhost:8787/teacher`
- **Student Web App:** `http://localhost:8787/student`
- **Same Wi-Fi LAN:** Share the printed `http://<your-ip>:8787` URL with students on the same network.

*(On Render's free tier, the server sleeps after ~15 minutes of inactivity and wakes in ~20–30s on the first request. See [DEPLOY.md](DEPLOY.md) for Cloudflare Quick Tunnel & other hosts like Fly.io, Railway, and Cloud Run.)*

### How to Run & Test a Classroom Session
1. **Teacher:** Open `/teacher` → optionally set a custom unlock code & feature restrictions (**Disable Regressions**, **Disable Calculus**, **Disable Distributions & Inference**) → click **Create Test Session**.
2. Share the **Join Code** with students. Keep the **6-digit Unlock Code** private.
3. **Students:** Open `/student` (browser or phone) or **`OfflineGraph.app`** → click **Test Mode** → select **Connect to Teacher Dashboard** → enter their name, the server URL *(auto-filled on the web & remembered in the Mac app)*, and the **Join Code** → click **Start Test Lockdown**.
4. **Monitor live on `/teacher`:**
   - Status updates every 2 seconds (`Active`, `Idle`, `Focus Lost`, `Disconnected`, `Unlocked`)
   - Elapsed timer, expression count, and **Focus Lost** warnings
   - Send an individual **Message**, **Broadcast to All**, or **Unlock** one student / **Unlock ALL**
   - Brute-force protection: 8 wrong unlock attempts trigger a 30-second lockout
   - Offline resilience: if a student's connection drops mid-test, all calculator features keep working seamlessly and heartbeats reconnect automatically

> **Note:** On macOS, Test Lockdown Mode uses standard Apple `NSApplication.presentationOptions` kiosk APIs. OS hardware power/reset controls always remain under operating-system control.

---

## Features

### All 9 Regression Models (Table Dropdown + Manual `~` Syntax)
1. **Linear Regression** — `y₁ ~ m*x₁ + b`
2. **Quadratic Regression** — `y₁ ~ a*x₁² + b*x₁ + c`
3. **Cubic Regression** — `y₁ ~ a*x₁³ + b*x₁² + c*x₁ + d`
4. **Quartic Regression** — `y₁ ~ a*x₁⁴ + b*x₁³ + c*x₁² + d*x₁ + f`
5. **Exponential Regression** — `y₁ ~ a*exp(b*x₁)`
6. **Logarithmic Regression** — `y₁ ~ a*ln(x₁) + b`
7. **Power Regression** — `y₁ ~ a*x₁ᵇ`
8. **Logistic Regression** — `y₁ ~ L / (1 + exp(-k*(x₁ - x0)))`
9. **Sinusoidal Regression** — `y₁ ~ a*sin(b*x₁ + c) + d`

- Displays fitted parameters, **`R²`**, **`RMSE`**, and a **`Plot residuals`** toggle.
- **Subscripts & Tilde Auto-Solving:** `x_1`, `x₁`, and `x1` work interchangeably (plus an `aₓ` subscript button on the keypad), and scalar tilde solving works too (e.g. `2*k ~ 10`, `k + 3 ~ 2*k - 1`).

### Organized 7-Tab On-Screen Keypad (`Keypad` button)
- **Main:** variables, `aₓ` subscript, `~`, `π`, `e`, `√`, `|a|`, powers, inequalities, numbers
- **Trig:** `sin`, `cos`, `tan`, `csc`, `sec`, `cot`, inverse trig (`sin⁻¹`/`asin`… `acot`, `atan2`), hyperbolic (`sinh`, `cosh`, `tanh`, `csch`, `sech`, `coth`, `asinh`, `acosh`, `atanh`)
- **Stats & Lists:** `histogram`, `boxplot` (with median & 1.5×IQR outliers), `dotplot`, `mean`, `median`, `stdev`, `stdevp`, `var`, `IQR`, `MAD`, `quantile`, `total`, `min`, `max`, `corr`, `cov`, `sort`, `unique`, `reverse`, `cumsum`, `join`, `length`, plus instant **Table `Stats` cards**
- **Dist & Infer:** `normaldist`, `tdist`, `binomialdist`, `poissondist`, `uniformdist`, `expdist`, `chi2dist` (with shaded probabilities!), `invnorm`, `invt`, `zscore`, `erf`, plus **`ztest`**, **`ttest`**, **`zinterval`**, **`tinterval`**, **`propztest`**, **`propzinterval`**, **`chi2gof`**
- **Matrix:** `[[...]]`, `matrix`, `identity`, `det`, `inv`, `transpose`, `rref`, `trace`, `dims`, `dot`, `cross`, matrix `+`, `-`, `*`, `A⁻¹`, `A^n`
- **Num & Geom:** `distance`, `midpoint`, `slope`, `angle`, **`polygon`**, **`segment`**, **`circle`**, **`vector`**, `gcd`, `lcm`, `mod`, `n!`, `nCr`, `nPr`, `isprime`, `factors`, `primefactors`, `floor`, `ceil`, `round`, `ln`, `log`, `log2`, `exp`
- **Calc:** `deriv`, `f'(x)` / `f''(x)`, **`int(...)` visual shaded signed area**, `∑`, `∏`, `∞`

### Graphing & UI
- Explicit `y = f(x)` (asymptote-safe + curve families from lists), inverse `x = f(y)`, implicit equations via **Marching Squares** (e.g. heart curve), inequalities & bands, polar (`r = 3cos(4θ)`) with optional **Polar Grid**, parametric `(x(t), y(t))`, draggable points, folders, notes, and tables.
- Auto-discovered **roots, y-intercepts, local extrema, and intersections** — hover or click to pin coordinates.
- Smooth pan & cursor-centered zoom (mouse wheel, trackpad, touch pinch), Light / Dark / Projector themes, `π`-radians x-axis, Radians/Degrees toggle, Undo/Redo, JSON Save/Open, PNG export, and built-in **Examples** menu.

---

## Project Structure

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Calculator UI, keypad, sliders, tables, Test Lockdown Mode |
| `math_engine.js` | Custom `eval`-free parser, evaluator, calculus, stats, matrices, geometry, inference, and 9-model regression solver |
| `graph_renderer.js` | High-DPI Canvas 2D renderer (grids, curves, Marching Squares, shaded integrals, charts, distributions, geometry, residuals) |
| `teacher_server.py`, `teacher.html` | Zero-dependency Python server & live Teacher Monitor Dashboard |
| `macos_app/`, `build_app.sh` | Native Swift (`AppKit` + `WKWebView`) macOS app wrapper with kiosk mode & custom icon |
| `Dockerfile`, `.dockerignore`, `render.yaml`, `Procfile`, `DEPLOY.md` | Cloud deployment configuration & guide |
