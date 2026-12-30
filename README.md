<div align="center">

<img src="logo.jpg" alt="Varsna mascot logo" width="128" style="border-radius: 28px;" />

# Varsna

**A free, open-source, offline-first graphing calculator inspired by Desmos — built for students, AP Calculus, and classrooms.**

[![Try Varsna Live](https://img.shields.io/badge/Try_Varsna_Live-Open_App-2f72dc?style=for-the-badge)](https://sunmoon67.github.io/Varsna/)
[![Offline PWA](https://img.shields.io/badge/Works_Offline-PWA-22c55e?style=for-the-badge)](#offline-mode)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-f59e0b?style=for-the-badge)](#project-structure)
[![License: MIT](https://img.shields.io/badge/License-MIT-8b5cf6?style=for-the-badge)](LICENSE)

*No account, no login, no ads, zero external CDNs — runs on Chromebooks, iPads, Windows, Mac, and phones.*

</div>

---

## Live Links

- **Primary App (Fast, Always-On):** [https://sunmoon67.github.io/Varsna/](https://sunmoon67.github.io/Varsna/)
  - Direct Calculator: [calc.html](https://sunmoon67.github.io/Varsna/calc.html)
  - Teacher Dashboard: [teacher.html](https://sunmoon67.github.io/Varsna/teacher.html)
- **Backend / Mirror (Render):** [https://varsna.onrender.com/](https://varsna.onrender.com/) *(also powers live online classroom sessions)*

---

## Why Varsna?

| Feature | Varsna |
| --- | :---: |
| **Works 100% offline** after one visit (Service Worker PWA) | Yes |
| **Live visual MathEditor** (`^`, `_`, stacked `/`, stretching `√`, ghost `)`, `∫`, `d/dx`, `logₐ`) | Yes |
| **AP Calculus AB/BC support** (symbolic derivs, corner `undefined`, polar `θ`, improper `∫`) | Yes |
| **Braille Mode** (Nemeth & UEB Unicode Braille + Six-Key Perkins input) | Yes |
| **Complex Mode** (`i² = -1`, `√−4 = 2i`, complex point plotting) & **Logarithmic X/Y axes** | Yes |
| **Open-grid Tables & all 9 regression models** embedded in place + residual plots | Yes |
| **Image Tracing** (open PNG/JPEG/WebP/GIF/SVG, drag/resize/rotate on canvas) | Yes |
| **100% Offline Classroom Test Lockdown** (`VRS-…` codes + Turn-In Receipts) | Yes |
| **Live Teacher Dashboard** with Join Codes, Focus-Lost alerts & remote Unlock | Yes |
| **Zero external libraries / CDNs**, `eval`-free, **MIT open-source** | Yes |

---

## Key Features

### Live Visual Math Editor & Keypad
- Raised superscripts (`^`), lowered subscripts (`_`, plus automatic subscripts like `x₁`, `y₁`, `L₁`), stacked fractions (`/`), stretching square roots (`sqrt`, `√`), visual `logₐ(x)`, Leibniz derivatives (`d/dx`), and definite integrals with stacked bound slots (`∫`).
- **Ghost auto-closing brackets**: unclosed `)`, `]`, `}` appear in light grey and evaluate live immediately; press `Tab` or `→` to solidify.
- **Instant shortcuts**: `table`, `note`, `folder`, `int`, `sqrt`, `pi`, `theta`, `tau`, `inf`/`infinity`, `<=`, `>=`, `!=`.
- **Full Desmos-style bottom keypad** (`123` + `ABC` + strictly Graphing Calculator `functions` drawer) and **upright operator names** (`mean`, `median`, `stdev`, `sin`, `cos`, `log`, etc.) while variables stay italic.
- **Decimal-to-fraction toggle** (`a/b`) beside numeric answers.

### AP Calculus & Graphing Engine
- **Explicit, implicit, parametric & polar (`r = f(θ)`)** curves, piecewise definitions, compound inequalities (`0 < x < 3`, `0 < y < 3`), step functions (`floor`, `ceil` with clean breaks), and odd roots over negative numbers (`(-8)^(1/3) = -2`).
- **Exact symbolic derivatives** (`f'`, `f''`, `d/dx`) — correctly returning **`undefined`** at sharp corners like `|x|` at `x = 0`.
- **Numerical definite & improper integrals** (`∫₁^∞ 1/x² dx = 1`, `∫₀^∞ e⁻ˣ dx = 1`, divergence detection for `∫₁^∞ 1/x dx`) and finite sums/products.
- **Smart implicit multiplication** (`y = ax`, `y = mx + b`, `y = a(x + 1)`), animated sliders with live text sync, crisp `1:1` aspect ratio on resize, and adaptive Marching Squares for implicit curves.

### Interactive Tables & All 9 Regression Models
Clean open-grid tables (`x₁`, colored scatter-dot badge + `y₁`) with Enter-key row navigation, auto-row append, Zoom Fit, summary `Stats`, and an embedded regression card triggered by the left-gutter regression button:
- **Linear** (`y₁ ~ m·x₁ + b`) · **Quadratic** · **Cubic** · **Quartic** · **Exponential** · **Logarithmic** · **Power** · **Logistic** · **Sinusoidal**
- Live `EQUATION`, `R²` & `r`, `e₁` residual plot toggle, and a **1-click copy-to-expression** button right next to `EQUATION`.

### Image Tracing & Accessibility
- **Open button** loads PNG, JPEG, WebP, GIF, SVG, and BMP images directly onto the coordinate plane (alongside `.json` graphs). Click to select, drag to move, resize from 8 handles (aspect-locked corners or `Shift` free stretch), and rotate from the top handle.
- **Desmos-style Graph Settings panel**: `A` | `A` Projector Mode, **Reverse contrast** (Dark Mode), **Braille Mode** (**Nemeth** & **UEB** Unicode Braille + optional **Six-Key Perkins** input `F/D/S/J/K/L`), Cartesian/Polar grids, Arrows, Axis Numbers, Minor Gridlines, custom `Step:`, **Linear / Logarithmic X & Y axes**, **Lock Viewport**, **Complex Mode**, and **Radians / Degrees**.

### Classroom Test Lockdown Mode
- **100% Offline Exam Codes (`VRS-…`)**: Pure-JS SHA-256 salted codes work with zero internet. Students unlock offline with the teacher's code and get a tamper-evident **Turn-In Receipt** (`CHK-…` checksum + timestamped violation log) that teachers can verify in the dashboard.
- **Live Online Sessions**: Real-time teacher roster (`Active`, `Idle`, `Focus Lost`, `Disconnected`, `Unlocked`), elapsed timer, violation log, messaging, broadcasts, and remote Unlock / Unlock ALL.
- **Enforced feature restrictions**: Disable Regressions (including table regressions), Disable Calculus (`f'`, `d/dx`, `∫`, `∑`, `∏`), and Disable Distributions (`pdf`, `cdf`, `inversecdf`, and distribution plots).

---

## Offline Mode

- **Solo & Offline Exams:** Visit [https://sunmoon67.github.io/Varsna/](https://sunmoon67.github.io/Varsna/) once, then turn Wi-Fi off — everything stays cached locally via `sw.js`.
- **No-internet LAN monitoring:** Run the zero-dependency Python server on a local router or hotspot:
  ```bash
  python3 teacher_server.py
  ```
  Then share the printed `http://<teacher-ip>:8787` URL.

---

## Project Structure

| File | Purpose |
| --- | --- |
| `portal.html` | Unified Student / Teacher / Practice homepage with custom mascot logo & digitized artwork background |
| `index.html`, `styles.css`, `app.js` | Graphing calculator UI, bottom keypad, Graph Settings popover, image controls, tables & lockdown controller |
| `math_editor.js` | Zero-dependency MathQuill-style visual equation editor with ghost brackets, auto-subscripts & upright operator names |
| `math_engine.js` | Zero-dependency, `eval`-free parser, complex arithmetic, symbolic differentiator, improper integrator & 9-model regression solver |
| `graph_renderer.js` | High-DPI Canvas 2D renderer with log axes, polar/parametric/implicit plotting, image handles, key points & smooth pan/zoom |
| `braille.js` | Nemeth & UEB Unicode Math Braille translator + Six-Key Perkins chord decoder |
| `offline_exam.js` | Pure-JS SHA-256 offline exam code (`VRS-…`) & Turn-In Receipt checksum verifier |
| `teacher_server.py`, `teacher.html` | Zero-dependency Python server & Teacher Monitor Dashboard |
| `sw.js`, `manifest.json`, `logo.jpg`, `bg.jpg` | Offline PWA service worker, app manifest, mascot logo & background art |

---

## Self-Host in 1 Minute

Works out of the box with `Dockerfile`, `render.yaml`, or `Procfile` on Render, Fly.io, Railway, or Cloud Run — or deploy as a static site via the `gh-pages` branch.

---

<div align="center">

**If Varsna helped you or your classroom, give it a ⭐ star and share it!**

Created by **Srivarshini Senthilnathan** (`@sunmoon67`) · [MIT License](LICENSE)

</div>
