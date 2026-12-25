<div align="center">

<img src="logo.jpg" alt="Varsna mascot logo" width="128" style="border-radius: 28px;" />

# Varsna

**A sleek, Desmos-inspired graphing calculator built for classrooms — works globally online *and* 100% offline.**

[![Try Varsna Live](https://img.shields.io/badge/Try_Varsna_Live-Open_App-2f72dc?style=for-the-badge)](https://varsna.onrender.com)
[![Offline PWA](https://img.shields.io/badge/Works_Offline-PWA-22c55e?style=for-the-badge)](#offline-mode)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-f59e0b?style=for-the-badge)](#project-structure)
[![License: MIT](https://img.shields.io/badge/License-MIT-8b5cf6?style=for-the-badge)](LICENSE)

*One link for students, teachers, and solo practice — on Chromebooks, iPads, Windows, Mac, and phones.*

</div>

---

<p align="center">
  <img src="bg.jpg" alt="Custom digitized geometric artwork created for Varsna" width="100%" />
  <br />
  <sub><em>Original digitized Kandinsky-inspired artwork created by the author.</em></sub>
</p>

## Why Varsna?

| Feature | Varsna |
| --- | :---: |
| **Works 100% offline** after one visit (Service Worker PWA) | Yes |
| **Single universal website** for Students, Teachers & Practice | Yes |
| **All 9 regression models** + residuals & `R²` / `RMSE` | Yes |
| **Live Teacher Dashboard** with Join Codes & Focus-Lost alerts | Yes |
| **Refresh-proof Test Lockdown Mode** + 6-digit Unlock Code | Yes |
| **Desmos-style typing shortcuts** (`int`, `sum`, `prod`, `table`, `pi`, `sqrt`) | Yes |
| **Zero external libraries / CDNs** (100% self-contained) | Yes |
| **Free & open-source (MIT)** | Yes |

---

## Live Links

- **Main Homepage (Choose Student, Teacher, or Practice):** [https://varsna.onrender.com](https://varsna.onrender.com) *(or [backup mirror](https://offlinegraph-teacher.onrender.com))*
- **Direct Graphing Calculator:** `/student`
- **Direct Teacher Dashboard:** `/teacher`
- **Health Check:** `/health`

> *(On Render's free tier, the server sleeps after ~15 minutes of inactivity and wakes in ~20–30s on the first visit. After loading once, the calculator itself runs instantaneously offline!)*

---

## Use It in 30 Seconds

### For Students
1. Open the homepage and click **I'm a Student**.
2. Enter your name and the teacher's **Join Code** (hyphens optional — `482-915` or `482915`).
3. Click **Join Test & Start** to launch straight into the calculator in fullscreen lockdown mode.

*(Just want to graph or study? Click **Open Calculator (Works Offline)** — no code needed!)*

### For Teachers
1. Open the homepage and click **I'm a Teacher**.
2. Optionally set a custom **Unlock Code** and toggle feature restrictions (**Disable Regressions**, **Disable Calculus**, **Disable Distributions**).
3. Click **Create Test Session** → share the **Join Code** with students and keep the **6-digit Unlock Code** secret.
4. Watch your live roster update every 2 seconds: status (`Active`, `Idle`, `Focus Lost`, `Disconnected`, `Unlocked`), elapsed time, expression count, **Violations**, and **Last Event** — plus **Message**, **Broadcast to All**, and remote **Unlock / Unlock ALL**.

---

## Full Math & Graphing Power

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

Each regression renders a clean Desmos-style card with an inline model dropdown, **`EQUATION`**, **`STATISTICS`** (`R²`, `r`, `RMSE`), and **`RESIDUALS`** (`e₁ [plot]` toggle).

### Desmos-Style Typing Shortcuts & Autocomplete
Just type naturally — Varsna converts and suggests as you go:
- **`table`** → turns the row into an interactive `(x₁, y₁)` Table
- **`note`** / **`folder`** → turns the row into a Note or Folder
- **`int(`** → **`∫(`** *(shades exact positive/negative signed area!)*
- **`sum(`** → **`∑(`**, **`prod(`** → **`∏(`**, **`sqrt(`** → **`√(`**
- **`pi`** → **`π`**, **`theta`** → **`θ`**, **`tau`** → **`τ`**, **`inf`** → **`∞`**
- **`<=`** → **`≤`**, **`>=`** → **`≥`**, **`!=`** → **`≠`**
- **Subscripts:** `x_1`, `x₁`, and `x1` all work interchangeably — plus scalar tilde solving (`2*k ~ 10`).

### Categorized `functions` Menu (Bottom Keypad)
- **Trig, Inverse Trig & Hyperbolic:** `sin`, `cos`, `tan`, `csc`, `sec`, `cot`, `sin⁻¹`/`asin`… `acot`, `sinh`, `cosh`, `tanh`, `asinh`, `acosh`, `atanh`
- **Stats & Visualizations:** `histogram`, `boxplot` (median + 1.5×IQR outliers), `dotplot`, `mean`, `median`, `stdev`, `stdevp`, `var`, `IQR`, `MAD`, `quantile`, `corr`, `cov`, `total`, `sort`, `unique`, `reverse`, `cumsum`, plus one-click Table **`Stats`** cards
- **Probability Distributions & Inference:** `normaldist`, `tdist`, `binomialdist`, `poissondist`, `uniformdist`, `expdist`, `chi2dist` (with shaded probabilities!), `invnorm`, `invt`, `zscore`, `ztest`, `ttest`, `zinterval`, `tinterval`, `propztest`, `propzinterval`, `chi2gof`
- **Matrices:** `[[...]]`, `identity`, `det`, `inv`, `transpose`, `rref`, `trace`, `dims`, `dot`, `cross`, matrix `+`, `-`, `*`, `A⁻¹`, `A^n`
- **Number Theory & Geometry:** `gcd`, `lcm`, `mod`, `n!`, `nCr`, `nPr`, `isprime`, `factors`, `primefactors`, `distance`, `midpoint`, `slope`, `angle`, **`polygon`**, **`segment`**, **`circle`**, **`vector`**
- **Calculus:** `deriv`, `f'(x)` / `f''(x)`, visual shaded **`∫`**, `∑`, `∏`

### Butter-Smooth Graphing Canvas
- **Momentum / inertia panning**, **cubic ease-out zoom animations**, **double-click zoom**, **Shift + Drag box-zoom**, and **touch pinch zoom**.
- **Adaptive Marching Squares** for crisp implicit curves (like `(x² + y² - 1)³ - x²y³ = 0`).
- **Auto-discovered key points** (roots, y-intercept, extrema, intersections) — hover or click to pin!
- **Snap crosshairs** when tracing any curve + **draggable points** + **one-click `▦ Table` conversion**.
- **Animated sliders** with speed (`0.5×`–`4×`) and loop modes (`⇄` bounce, `↻` repeat, `→|` once).
- **Light / Dark / Projector themes**, **`π`-radians axis**, **Polar Grid**, **Radians / Degrees**, Undo/Redo, JSON Save/Open, PNG Export, and **Examples** gallery.

---

## Offline Mode

- **Solo graphing & Offline Test Mode (Local PIN):** Visit once, then turn Wi-Fi completely off — everything runs locally via the Service Worker (`sw.js`).
- **No-internet classroom monitoring:** Connect teacher and student devices to the **same local Wi-Fi router or hotspot** (internet not required) and run:
  ```bash
  python3 teacher_server.py
  ```
  Then share the printed `http://<teacher-ip>:8787` URL.

*(Browser note: websites detect tab switches, window blurs, fullscreen exits, and refreshes — and persist lockdown across reloads — but OS-level shortcuts like `Alt+Tab`/`⌘Q` can only be blocked by managed OS kiosk modes.)*

---

## Self-Host in 1 Minute

Deploy your own copy for free with `Dockerfile`, `render.yaml`, or `Procfile`:
- **Render.com:** New + → Blueprint → connect this repo → **Apply**
- **Fly.io / Railway / Cloud Run:** works out of the box with zero configuration!

See [DEPLOY.md](DEPLOY.md) for full details.

---

## Project Structure

| File | Purpose |
| --- | --- |
| `portal.html` | Unified Student / Teacher / Practice homepage with Kandinsky background & mascot logo |
| `index.html`, `styles.css`, `app.js` | Desmos-style calculator, bottom keypad, floating `functions` menu, autocomplete & lockdown mode |
| `math_engine.js` | Zero-dependency, `eval`-free parser, calculus, stats, inference, matrices, geometry & 9-model regression solver |
| `graph_renderer.js` | High-DPI Canvas 2D renderer with inertia pan, Marching Squares, shaded integrals, charts & crosshairs |
| `teacher_server.py`, `teacher.html` | Zero-dependency Python server & live Teacher Monitor Dashboard |
| `sw.js`, `manifest.json`, `logo.jpg`, `bg.jpg` | Offline PWA support, custom mascot logo & original digitized artwork background |

---

<div align="center">

**If Varsna helped you or your classroom, give it a ⭐ star and share it!**

Made with curiosity & math · [MIT License](LICENSE)

</div>
