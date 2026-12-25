# OfflineGraph

A fast, Desmos-inspired **graphing calculator web app** that works **online globally and offline** (as a Progressive Web App) on **Chromebooks, Windows, Mac, iPads, and phones** — zero external libraries, zero CDNs, zero installs.

Includes **all 9 regression models**, **subscripts & tilde `~` solving**, **statistics, probability distributions, inference, matrices, geometry, number theory**, **visual definite integrals**, and a **Teacher Monitor Dashboard with Test Lockdown Mode**.

---

## Live Website

Open one universal link on any device (Chromebook, Windows, Mac, iPad, or phone):

- **Main Homepage (Student / Teacher / Practice):** **https://offlinegraph-teacher.onrender.com**
- **Direct Calculator:** https://offlinegraph-teacher.onrender.com/student
- **Direct Teacher Dashboard:** https://offlinegraph-teacher.onrender.com/teacher
- **Health Check:** https://offlinegraph-teacher.onrender.com/health

> **Works offline!** After visiting the calculator once in a browser, the built-in Service Worker (`sw.js`) caches the app so it keeps graphing with **zero internet**. You can also double-click `index.html` locally. *(After an update, press `⌘ + Shift + R` or `Ctrl + Shift + R` if your browser shows an older cached page.)*

---

## Classroom Mode: Teacher Dashboard & Test Lockdown

### 1. Host Globally on Render.com (Free Tier)
This repo includes `Dockerfile`, `.dockerignore`, `render.yaml`, and `Procfile`.
1. Sign in to [render.com](https://render.com) with GitHub.
2. Click **New +** → **Blueprint** → select **`offline-graphing-calc`**.
3. Use Branch: **`main`**, Blueprint Path: **`render.yaml`**, click **Apply**.

*(On Render's free tier, the server sleeps after ~15 minutes of inactivity and wakes in ~20–30s on the first load. See [DEPLOY.md](DEPLOY.md) for Cloudflare Tunnel, Fly.io, Railway, and Cloud Run.)*

### 2. Run Locally (Optional)
```bash
python3 teacher_server.py
```
- Calculator: `http://localhost:8787/`
- Teacher Dashboard: `http://localhost:8787/teacher`

### 3. Run a Test Session
1. **Teacher:** Open **`/teacher`** → optionally enter a custom Unlock Code and check feature restrictions (**Disable Regressions**, **Disable Calculus**, **Disable Distributions & Inference**) → click **Create Test Session**.
   - Active sessions persist across page refreshes in `localStorage`. Click **End / New Session** when done.
2. Share the **Join Code** (hyphens optional — `482-915` and `482915` both work). Keep the **6-digit Unlock Code** private.
3. **Students:** Open **`/`** (or **`/student`**) → click **Test Mode** → select **Connect to Teacher Dashboard** → enter name + Join Code *(server URL auto-fills!)* → click **Start Test Lockdown**.
   - Enters browser fullscreen, shows a lockdown banner with timer, warns on tab close (`beforeunload`), and tracks **Focus Lost** events.
4. **Monitor live on `/teacher`:**
   - Status refreshes every 2 seconds (`Active`, `Idle`, `Focus Lost`, `Disconnected`, `Unlocked`)
   - Elapsed time, expression count, and **Focus Lost** warnings
   - Send individual **Messages**, **Broadcast to All**, or remotely **Unlock** one student / **Unlock ALL**
   - Brute-force protection: 8 wrong unlock tries trigger a 30-second lockout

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
- **Subscripts & Tilde Solving:** `x_1`, `x₁`, and `x1` work interchangeably (plus an `aₓ` subscript button), and scalar tilde solving works too (`2*k ~ 10`, `k + 3 ~ 2*k - 1`).

### Organized 7-Tab On-Screen Keypad (`Keypad` button)
- **Main:** variables, `aₓ` subscript, `~`, `π`, `e`, `√`, `|a|`, powers, inequalities, numbers
- **Trig:** `sin`, `cos`, `tan`, `csc`, `sec`, `cot`, inverse trig (`sin⁻¹`/`asin`… `acot`, `atan2`), hyperbolic (`sinh`, `cosh`, `tanh`, `csch`, `sech`, `coth`, `asinh`, `acosh`, `atanh`)
- **Stats & Lists:** `histogram`, `boxplot` (median + 1.5×IQR outliers), `dotplot`, `mean`, `median`, `stdev`, `stdevp`, `var`, `IQR`, `MAD`, `quantile`, `total`, `min`, `max`, `corr`, `cov`, `sort`, `unique`, `reverse`, `cumsum`, `join`, `length`, plus instant **Table `Stats` cards**
- **Dist & Infer:** `normaldist`, `tdist`, `binomialdist`, `poissondist`, `uniformdist`, `expdist`, `chi2dist` (with shaded probabilities), `invnorm`, `invt`, `zscore`, `erf`, **`ztest`**, **`ttest`**, **`zinterval`**, **`tinterval`**, **`propztest`**, **`propzinterval`**, **`chi2gof`**
- **Matrix:** `[[...]]`, `matrix`, `identity`, `det`, `inv`, `transpose`, `rref`, `trace`, `dims`, `dot`, `cross`, matrix `+`, `-`, `*`, `A⁻¹`, `A^n`
- **Num & Geom:** `distance`, `midpoint`, `slope`, `angle`, **`polygon`**, **`segment`**, **`circle`**, **`vector`**, `gcd`, `lcm`, `mod`, `n!`, `nCr`, `nPr`, `isprime`, `factors`, `primefactors`, `floor`, `ceil`, `round`, `ln`, `log`, `log2`, `exp`
- **Calc:** `deriv`, `f'(x)` / `f''(x)`, **`int(...)` visual shaded signed area**, `∑`, `∏`, `∞`

### Graphing & UI
- Explicit `y = f(x)` (asymptote-safe + list curve families), inverse `x = f(y)`, implicit equations via **Marching Squares**, inequalities & shaded bands, polar (`r = 3cos(4θ)`) with optional **Polar Grid**, parametric `(x(t), y(t))`, draggable points, folders, notes, and tables.
- Auto-discovered **roots, y-intercepts, local extrema, and intersections** — hover or click to pin coordinates.
- Smooth pan & cursor-centered zoom (mouse wheel, trackpad, touch pinch), Light / Dark / Projector themes, `π`-radians x-axis, Radians/Degrees toggle, Undo/Redo, JSON Save/Open, PNG export, and built-in **Examples** gallery.

---

## Project Structure

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Calculator web app, keypad, sliders, tables, Test Lockdown Mode |
| `math_engine.js` | Custom `eval`-free parser, evaluator, calculus, stats, matrices, geometry, inference, and 9-model regression solver |
| `graph_renderer.js` | High-DPI Canvas 2D renderer (grids, curves, Marching Squares, shaded integrals, charts, distributions, geometry, residuals) |
| `sw.js`, `manifest.json` | Offline PWA Service Worker & web manifest |
| `teacher_server.py`, `teacher.html` | Zero-dependency Python server & live Teacher Monitor Dashboard |
| `Dockerfile`, `.dockerignore`, `render.yaml`, `Procfile`, `DEPLOY.md` | Cloud deployment configuration & guide |
