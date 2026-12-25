# OfflineGraph — Offline Graphing Calculator

A fast, Desmos-inspired graphing calculator that runs **100% offline** in any modern browser — zero internet, zero CDNs, zero dependencies.

## How to Open

### Native macOS App (Recommended)
Double-click **`OfflineGraph.app`** (or drag it into `/Applications`), or run:

```bash
open /Users/Varshu/.gemini/antigravity/scratch/offline-graphing-calc/OfflineGraph.app
```

It runs natively via `AppKit` + `WKWebView` with a custom app icon, native menus (`⌘S` Save, `⌘O` Open, `⌘E` Export PNG, `⌘D` Dark/Light theme, `⌘C`/`⌘V`/`⌘Z`), persistent local autosave, and strict offline enforcement (blocks all `http://`/`https://` navigation).

To rebuild `OfflineGraph.app` after editing source files:
```bash
./build_app.sh
```

### Browser Mode
You can also double-click **`index.html`** directly in Finder.

## Features

- **Custom Math Engine (`math_engine.js`)** — No `eval`, zero external libs:
  - Implicit multiplication (`2x`, `3sin(x)`, `ax^2 + bx + c`, `x(x+1)`), Unicode (`π`, `θ`, `√`, `×`, `÷`, `≤`, `≥`, `²³`), `|abs|` (nested), `n!` & Gamma, `sin^2(x)`, right-associative powers (`-3^2 = -9`, `2^3^2 = 512`).
  - Built-in trig, inverse trig, hyperbolic, logs (`ln`, `log`, `log(x, b)`, `log2`), rounding, `gcd`, `lcm`, `nCr`, `nPr`, lists & ranges (`[1...10]`, `[0, 0.5...2]`), statistics (`mean`, `median`, `stdev`, `var`, `corr`, `cov`, `quantile`, `total`, `length`, `sort`).
  - **Calculus**: `deriv(expr, x, at)`, prime notation `f'(x)`, `f''(x)`, symbolic derivative display (`d/dx = ...`), adaptive numerical integration `int(expr, a, b)`, summations `sum(k=1, 10, k^2)`, products `prod(...)`.
  - **User functions & composition**: `f(x) = x^3 - 3x`, `f(x + 1)`, `g(x, y)`.
  - **Piecewise & domain restrictions**: `y = x^2 {-2 <= x <= 2}`, `{x < 0: -x, x^2}`.
- **Graph Types (`graph_renderer.js`)**:
  - Explicit `y = f(x)` (with asymptote/discontinuity breaks & list family broadcasting!)
  - Inverse `x = f(y)`
  - Implicit equations `F(x, y) = G(x, y)` via **Marching Squares** (e.g., heart curve!)
  - Inequalities (`y < x^2`, `sin(x) < y < cos(x)`, `x^2 + y^2 <= 16`)
  - Polar curves (`r = 3cos(4θ)`) with optional **Polar Grid**
  - Parametric curves (`(cos(t), sin(t))`)
  - Points, draggable points (`(a, f(a))`), tables (`x1`, `y1`), and **nonlinear regression** (`y1 ~ m*x1 + b` with live `R²`!)
- **Interactive Desmos-Style UI (`index.html`, `styles.css`, `app.js`)**:
  - Smooth pan & cursor-centered zoom (mouse wheel, trackpad, touch pinch).
  - Key-point discovery (**roots, y-intercept, extrema, curve intersections**) — hover or click to pin coordinates!
  - Hover curve tracing tooltip.
  - Auto-suggested **Sliders** with Play/Pause animation & editable bounds.
  - Resizable/collapsible sidebar, **Folders**, **Notes**, **Tables**, **Color/Line Style/Opacity** picker.
  - On-screen **Scientific Keypad** (`Main`, `Functions`, `Calculus & Stats`).
  - **Settings**: Light/Dark theme, Projector mode, Polar grid, `π`-radians axis ticks, Radians/Degrees, manual bounds, 1:1 square grid.
  - **Undo/Redo**, **Autosave** (`localStorage`), **Save/Open JSON**, **Export PNG**, and **Examples** gallery.
