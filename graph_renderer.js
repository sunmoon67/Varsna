/*
 * Offline Graphing Calculator — High-DPI 2D Canvas Renderer
 * Adaptive grid (Cartesian / π / Polar), explicit & inverse curves with
 * asymptote handling, Marching Squares implicit solver, inequality shading,
 * shaded definite integrals, histograms/boxplots/dotplots, probability
 * distributions (normal, t, binomial), residual plots, polar & parametric
 * curves, key-point discovery, hover tracing, and PNG export.
 */
(function (global) {
  "use strict";

  const M = global.MathEngine;

  const LINE_DASH = {
    solid: [],
    dashed: [9, 6],
    dotted: [2.5, 5],
  };

  function niceStep(rawStep) {
    if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
    const exp = Math.floor(Math.log10(rawStep));
    const mag = Math.pow(10, exp);
    const norm = rawStep / mag;
    if (norm <= 1.2) return 1 * mag;
    if (norm <= 2.5) return 2 * mag;
    if (norm <= 6.0) return 5 * mag;
    return 10 * mag;
  }

  function nicePiStep(rawStep) {
    const candidates = [
      Math.PI / 12, Math.PI / 6, Math.PI / 4, Math.PI / 3, Math.PI / 2,
      Math.PI, 2 * Math.PI, 4 * Math.PI, 8 * Math.PI,
    ];
    for (const c of candidates) {
      if (c >= rawStep * 0.85) return c;
    }
    return niceStep(rawStep / Math.PI) * Math.PI;
  }

  function formatTick(v, step, piMode) {
    if (Math.abs(v) < step * 1e-6) return "0";
    if (piMode) {
      const ratio = v / Math.PI;
      const denoms = [1, 2, 3, 4, 6, 12];
      for (const d of denoms) {
        const num = ratio * d;
        if (Math.abs(num - Math.round(num)) < 1e-4) {
          const n = Math.round(num);
          if (n === 0) return "0";
          const sign = n < 0 ? "−" : "";
          const absN = Math.abs(n);
          if (d === 1) return absN === 1 ? `${sign}π` : `${sign}${absN}π`;
          return absN === 1 ? `${sign}π/${d}` : `${sign}${absN}π/${d}`;
        }
      }
    }
    if (Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-3 && v !== 0)) {
      return v.toExponential(1).replace(/\.0e/, "e");
    }
    const digits = Math.max(0, Math.min(6, -Math.floor(Math.log10(step)) + 1));
    return String(Number(v.toFixed(digits))).replace("-", "−");
  }

  function formatCoord(x, y) {
    return `(${M.formatNumber(x, 3)}, ${M.formatNumber(y, 3)})`;
  }

  function hexToRgba(hex, alpha) {
    let c = (hex || "#2d70b3").trim().replace("#", "");
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    return `rgba(${Number.isNaN(r) ? 45 : r}, ${Number.isNaN(g) ? 112 : g}, ${Number.isNaN(b) ? 179 : b}, ${alpha})`;
  }

  function bisectRoot(f, a, b, iters = 28) {
    let fa = f(a);
    let fb = f(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) return NaN;
    if (Math.abs(fa) < 1e-12) return a;
    if (Math.abs(fb) < 1e-12) return b;
    if (fa * fb > 0) return NaN;
    for (let i = 0; i < iters; i++) {
      const mid = (a + b) * 0.5;
      const fm = f(mid);
      if (!Number.isFinite(fm)) return NaN;
      if (Math.abs(fm) < 1e-11 || b - a < 1e-11) return mid;
      if (fa * fm <= 0) {
        b = mid;
        fb = fm;
      } else {
        a = mid;
        fa = fm;
      }
    }
    return (a + b) * 0.5;
  }

  function goldenExtremum(f, a, b, findMax, iters = 26) {
    const invPhi = (Math.sqrt(5) - 1) / 2;
    let c = b - invPhi * (b - a);
    let d = a + invPhi * (b - a);
    let fc = findMax ? -f(c) : f(c);
    let fd = findMax ? -f(d) : f(d);
    for (let i = 0; i < iters; i++) {
      if (fc < fd) {
        b = d; d = c; fd = fc;
        c = b - invPhi * (b - a);
        fc = findMax ? -f(c) : f(c);
      } else {
        a = c; c = d; fc = fd;
        d = a + invPhi * (b - a);
        fd = findMax ? -f(d) : f(d);
      }
    }
    return (a + b) * 0.5;
  }

  const MS_SEGMENTS = {
    0: [], 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]],
    4: [[1, 2]], 5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 2]],
    8: [[2, 3]], 9: [[0, 2]], 10: [[3, 0], [1, 2]], 11: [[1, 2]],
    12: [[3, 1]], 13: [[0, 1]], 14: [[3, 0]], 15: [],
  };

  class GraphRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.dpr = window.devicePixelRatio || 1;
      this.width = 800;
      this.height = 600;

      this._shadeCanvas = document.createElement("canvas");
      this._shadeCtx = this._shadeCanvas.getContext("2d");
      this._imageCache = new Map();
      this.onImageLoad = null;

      this.viewport = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };
      this.options = {
        theme: "light",
        showGrid: true,
        showMinorGrid: true,
        polarGrid: false,
        showAxes: true,
        showXAxis: true,
        showYAxis: true,
        showNumbers: true,
        showArrows: false,
        piStep: false,
        xStep: "",
        yStep: "",
        xScale: "linear",
        yScale: "linear",
        lockViewport: false,
        brailleMode: false,
        brailleCode: "nemeth",
        brailleSixKey: false,
        complexMode: false,
        xLabel: "x",
        yLabel: "y",
        projector: false,
      };

      this.keyPoints = [];
      this.pinnedPoints = new Set();
      this.hoverKeyPoint = null;
      this.hoverTrace = null;
      this.draggablePoints = [];
      this.selectedImageId = null;
      this.imageHandles = [];
      this._lastImageItems = [];
      this._exporting = false;
      this.isInteracting = false;
      this.zoomBox = null; // { x1, y1, x2, y2 } for Shift+Drag box zoom
    }

    resize(w, h) {
      if (w <= 0 || h <= 0) return;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
    }

    xToScreen(x) {
      if (this.options.xScale === "log") {
        if (!(x > 0)) return -1e6;
        const lMin = Math.log10(Math.max(1e-12, this.viewport.xMin));
        const lMax = Math.log10(Math.max(1e-11, this.viewport.xMax));
        if (!(lMax > lMin)) return 0;
        return ((Math.log10(x) - lMin) / (lMax - lMin)) * this.width;
      }
      return ((x - this.viewport.xMin) / (this.viewport.xMax - this.viewport.xMin)) * this.width;
    }

    yToScreen(y) {
      if (this.options.yScale === "log") {
        if (!(y > 0)) return 1e6;
        const lMin = Math.log10(Math.max(1e-12, this.viewport.yMin));
        const lMax = Math.log10(Math.max(1e-11, this.viewport.yMax));
        if (!(lMax > lMin)) return 0;
        return ((lMax - Math.log10(y)) / (lMax - lMin)) * this.height;
      }
      return ((this.viewport.yMax - y) / (this.viewport.yMax - this.viewport.yMin)) * this.height;
    }

    screenToX(sx) {
      if (this.options.xScale === "log") {
        const lMin = Math.log10(Math.max(1e-12, this.viewport.xMin));
        const lMax = Math.log10(Math.max(1e-11, this.viewport.xMax));
        return Math.pow(10, lMin + (sx / Math.max(1, this.width)) * (lMax - lMin));
      }
      return this.viewport.xMin + (sx / this.width) * (this.viewport.xMax - this.viewport.xMin);
    }

    screenToY(sy) {
      if (this.options.yScale === "log") {
        const lMin = Math.log10(Math.max(1e-12, this.viewport.yMin));
        const lMax = Math.log10(Math.max(1e-11, this.viewport.yMax));
        return Math.pow(10, lMax - (sy / Math.max(1, this.height)) * (lMax - lMin));
      }
      return this.viewport.yMax - (sy / this.height) * (this.viewport.yMax - this.viewport.yMin);
    }

    makeSquare() {
      const vp = this.viewport;
      const cx = (vp.xMin + vp.xMax) / 2;
      const cy = (vp.yMin + vp.yMax) / 2;
      const xSpan = vp.xMax - vp.xMin;
      const desiredYSpan = xSpan * (this.height / Math.max(1, this.width));
      vp.yMin = cy - desiredYSpan / 2;
      vp.yMax = cy + desiredYSpan / 2;
    }

    getPalette() {
      const dark = this.options.theme === "dark";
      return {
        bg: dark ? "#14161c" : "#ffffff",
        gridMajor: dark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.18)",
        gridMinor: dark ? "rgba(255,255,255,0.055)" : "rgba(0,0,0,0.06)",
        axis: dark ? "rgba(255,255,255,0.72)" : "rgba(0,0,0,0.75)",
        label: dark ? "#d8dde8" : "#22252c",
        labelBg: dark ? "rgba(20,22,28,0.84)" : "rgba(255,255,255,0.86)",
        keyDot: dark ? "#f1f5f9" : "#111827",
        keyDotActive: dark ? "#ffffff" : "#000000",
        tooltipBg: dark ? "#222633" : "#1f2430",
        tooltipFg: "#ffffff",
      };
    }

    // ── Grid & Axes ──────────────────────────────────────────────────────────
    _drawGridAndAxes(ctx, pal) {
      const vp = this.viewport;
      const xSpan = vp.xMax - vp.xMin;
      const ySpan = vp.yMax - vp.yMin;
      const rawXStep = (xSpan / Math.max(1, this.width)) * 88;
      const rawYStep = (ySpan / Math.max(1, this.height)) * 78;

      const parseStepVal = (raw) => {
        if (raw === null || raw === undefined) return NaN;
        const s = String(raw).trim().toLowerCase().replace(/π/g, "pi");
        if (!s) return NaN;
        if (s === "pi") return Math.PI;
        const m = /^([0-9.]*)\s*\*?\s*pi\s*(?:\/\s*([0-9.]+))?$/.exec(s);
        if (m) {
          const num = m[1] ? parseFloat(m[1]) : 1;
          const den = m[2] ? parseFloat(m[2]) : 1;
          if (Number.isFinite(num) && Number.isFinite(den) && den > 0) return (num * Math.PI) / den;
        }
        const v = parseFloat(s);
        return Number.isFinite(v) && v > 0 ? v : NaN;
      };
      const customXStep = parseStepVal(this.options.xStep);
      const customYStep = parseStepVal(this.options.yStep);
      const isPiX = this.options.piStep || (typeof this.options.xStep === "string" && /pi|π/i.test(this.options.xStep));
      const xStep = Number.isFinite(customXStep) ? customXStep : (this.options.piStep ? nicePiStep(rawXStep) : niceStep(rawXStep));
      const yStep = Number.isFinite(customYStep) ? customYStep : niceStep(rawYStep);
      const minorDiv = isPiX ? 2 : 5;
      const lineScale = this.options.projector ? 1.5 : 1;
      const xIsLog = this.options.xScale === "log";
      const yIsLog = this.options.yScale === "log";

      const logMinX = xIsLog ? Math.log10(Math.max(1e-12, vp.xMin)) : 0;
      const logMaxX = xIsLog ? Math.log10(Math.max(1e-11, vp.xMax)) : 0;
      const logMinY = yIsLog ? Math.log10(Math.max(1e-12, vp.yMin)) : 0;
      const logMaxY = yIsLog ? Math.log10(Math.max(1e-11, vp.yMax)) : 0;

      const formatLogTick = (val) => {
        if (val >= 1 && val < 1e7) return String(Math.round(val));
        if (val >= 1e-4 && val < 1) return String(Number(val.toPrecision(1)));
        return `1e${Math.round(Math.log10(val))}`;
      };

      if (this.options.showGrid && this.options.polarGrid) {
        this._drawPolarGrid(ctx, pal, niceStep(Math.min(rawXStep, rawYStep)), lineScale);
      } else if (this.options.showGrid) {
        if (this.options.showMinorGrid) {
          ctx.beginPath();
          ctx.strokeStyle = pal.gridMinor;
          ctx.lineWidth = 1;
          if (xIsLog) {
            for (let k = Math.floor(logMinX); k <= Math.ceil(logMaxX); k++) {
              const base = Math.pow(10, k);
              for (let m = 2; m <= 9; m++) {
                const sx = Math.round(this.xToScreen(m * base)) + 0.5;
                if (sx >= 0 && sx <= this.width) { ctx.moveTo(sx, 0); ctx.lineTo(sx, this.height); }
              }
            }
          } else {
            const mx = xStep / minorDiv;
            for (let x = Math.floor(vp.xMin / mx) * mx; x <= vp.xMax + mx; x += mx) {
              const sx = Math.round(this.xToScreen(x)) + 0.5;
              ctx.moveTo(sx, 0); ctx.lineTo(sx, this.height);
            }
          }
          if (yIsLog) {
            for (let k = Math.floor(logMinY); k <= Math.ceil(logMaxY); k++) {
              const base = Math.pow(10, k);
              for (let m = 2; m <= 9; m++) {
                const sy = Math.round(this.yToScreen(m * base)) + 0.5;
                if (sy >= 0 && sy <= this.height) { ctx.moveTo(0, sy); ctx.lineTo(this.width, sy); }
              }
            }
          } else {
            const my = yStep / minorDiv;
            for (let y = Math.floor(vp.yMin / my) * my; y <= vp.yMax + my; y += my) {
              const sy = Math.round(this.yToScreen(y)) + 0.5;
              ctx.moveTo(0, sy); ctx.lineTo(this.width, sy);
            }
          }
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.strokeStyle = pal.gridMajor;
        ctx.lineWidth = 1 * lineScale;
        if (xIsLog) {
          for (let k = Math.floor(logMinX); k <= Math.ceil(logMaxX); k++) {
            const sx = Math.round(this.xToScreen(Math.pow(10, k))) + 0.5;
            if (sx >= 0 && sx <= this.width) { ctx.moveTo(sx, 0); ctx.lineTo(sx, this.height); }
          }
        } else {
          for (let x = Math.floor(vp.xMin / xStep) * xStep; x <= vp.xMax + xStep; x += xStep) {
            const sx = Math.round(this.xToScreen(x)) + 0.5;
            ctx.moveTo(sx, 0); ctx.lineTo(sx, this.height);
          }
        }
        if (yIsLog) {
          for (let k = Math.floor(logMinY); k <= Math.ceil(logMaxY); k++) {
            const sy = Math.round(this.yToScreen(Math.pow(10, k))) + 0.5;
            if (sy >= 0 && sy <= this.height) { ctx.moveTo(0, sy); ctx.lineTo(this.width, sy); }
          }
        } else {
          for (let y = Math.floor(vp.yMin / yStep) * yStep; y <= vp.yMax + yStep; y += yStep) {
            const sy = Math.round(this.yToScreen(y)) + 0.5;
            ctx.moveTo(0, sy); ctx.lineTo(this.width, sy);
          }
        }
        ctx.stroke();
      }

      const showX = this.options.showAxes !== false && this.options.showXAxis !== false;
      const showY = this.options.showAxes !== false && this.options.showYAxis !== false;
      if (!showX && !showY) return;

      const ox = this.xToScreen(0);
      const oy = this.yToScreen(0);
      const clampedOx = Math.max(24, Math.min(this.width - 24, ox));
      const clampedOy = Math.max(20, Math.min(this.height - 22, oy));

      ctx.beginPath();
      ctx.strokeStyle = pal.axis;
      ctx.lineWidth = 1.6 * lineScale;
      if (showX && oy >= 0 && oy <= this.height) {
        const sy = Math.round(oy) + 0.5;
        ctx.moveTo(0, sy); ctx.lineTo(this.width, sy);
      }
      if (showY && ox >= 0 && ox <= this.width) {
        const sx = Math.round(ox) + 0.5;
        ctx.moveTo(sx, 0); ctx.lineTo(sx, this.height);
      }
      ctx.stroke();

      if (this.options.showArrows) {
        ctx.fillStyle = pal.axis;
        if (showX && oy >= 0 && oy <= this.height) {
          ctx.beginPath();
          ctx.moveTo(this.width - 2, oy);
          ctx.lineTo(this.width - 11, oy - 4.5);
          ctx.lineTo(this.width - 11, oy + 4.5);
          ctx.closePath(); ctx.fill();
        }
        if (showY && ox >= 0 && ox <= this.width) {
          ctx.beginPath();
          ctx.moveTo(ox, 2);
          ctx.lineTo(ox - 4.5, 11);
          ctx.lineTo(ox + 4.5, 11);
          ctx.closePath(); ctx.fill();
        }
      }

      if (this.options.showNumbers) {
        const fontSize = this.options.projector ? 15.5 : 13;
        ctx.font = `${this.options.projector ? "600" : "500"} ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        if (showX) {
          if (xIsLog) {
            for (let k = Math.floor(logMinX); k <= Math.ceil(logMaxX); k++) {
              const val = Math.pow(10, k);
              const sx = this.xToScreen(val);
              if (sx < 18 || sx > this.width - 20) continue;
              const label = formatLogTick(val);
              const tw = ctx.measureText(label).width;
              const ly = yIsLog ? this.height - 20 : (oy > this.height - 24 ? this.height - 18 : oy < 4 ? 6 : clampedOy + 5);
              ctx.fillStyle = pal.labelBg;
              ctx.fillRect(sx - tw / 2 - 2, ly - 1, tw + 4, fontSize + 2);
              ctx.fillStyle = pal.label;
              ctx.fillText(label, sx, ly);
            }
          } else {
            for (let x = Math.floor(vp.xMin / xStep) * xStep; x <= vp.xMax + xStep; x += xStep) {
              if (Math.abs(x) < xStep * 1e-6) continue;
              const sx = this.xToScreen(x);
              if (sx < 18 || sx > this.width - 20) continue;
              const label = formatTick(x, xStep, isPiX);
              const tw = ctx.measureText(label).width;
              const ly = yIsLog ? this.height - 20 : (oy > this.height - 24 ? this.height - 18 : oy < 4 ? 6 : clampedOy + 5);
              ctx.fillStyle = pal.labelBg;
              ctx.fillRect(sx - tw / 2 - 2, ly - 1, tw + 4, fontSize + 2);
              ctx.fillStyle = pal.label;
              ctx.fillText(label, sx, ly);
            }
          }
        }

        ctx.textBaseline = "middle";
        if (showY) {
          if (yIsLog) {
            for (let k = Math.floor(logMinY); k <= Math.ceil(logMaxY); k++) {
              const val = Math.pow(10, k);
              const sy = this.yToScreen(val);
              if (sy < 14 || sy > this.height - 14) continue;
              const label = formatLogTick(val);
              const tw = ctx.measureText(label).width;
              const rx = xIsLog ? 8 : (ox < 34 ? 6 : ox > this.width - 10 ? this.width - 8 : clampedOx - 7);
              ctx.textAlign = xIsLog || ox < 34 ? "left" : "right";
              ctx.fillStyle = pal.labelBg;
              ctx.fillRect(ctx.textAlign === "left" ? rx - 2 : rx - tw - 2, sy - fontSize / 2 - 1, tw + 4, fontSize + 2);
              ctx.fillStyle = pal.label;
              ctx.fillText(label, rx, sy);
            }
          } else {
            for (let y = Math.floor(vp.yMin / yStep) * yStep; y <= vp.yMax + yStep; y += yStep) {
              if (Math.abs(y) < yStep * 1e-6) continue;
              const sy = this.yToScreen(y);
              if (sy < 14 || sy > this.height - 14) continue;
              const label = formatTick(y, yStep, false);
              const tw = ctx.measureText(label).width;
              const rx = xIsLog ? 8 : (ox < 34 ? 6 : ox > this.width - 10 ? this.width - 8 : clampedOx - 7);
              ctx.textAlign = xIsLog || ox < 34 ? "left" : "right";
              ctx.fillStyle = pal.labelBg;
              ctx.fillRect(ctx.textAlign === "left" ? rx - 2 : rx - tw - 2, sy - fontSize / 2 - 1, tw + 4, fontSize + 2);
              ctx.fillStyle = pal.label;
              ctx.fillText(label, rx, sy);
            }
          }
        }

        if ((showX || showY) && ox >= 14 && ox <= this.width - 8 && oy >= 8 && oy <= this.height - 18) {
          ctx.textAlign = "right";
          ctx.textBaseline = "top";
          ctx.fillStyle = pal.labelBg;
          ctx.fillRect(ox - 14, oy + 4, 11, fontSize + 2);
          ctx.fillStyle = pal.label;
          ctx.fillText("0", ox - 6, oy + 5);
        }
      }

      ctx.font = `italic 500 ${this.options.projector ? 16.5 : 14.5}px "Times New Roman", Times, serif`;
      ctx.fillStyle = pal.label;
      if (showX && oy >= 6 && oy <= this.height - 20) {
        ctx.textAlign = "right"; ctx.textBaseline = "bottom";
        ctx.fillText("x", this.width - 10, oy - 7);
      }
      if (showY && ox >= 6 && ox <= this.width - 24) {
        ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("y", ox + 9, 8);
      }
    }

    _drawPolarGrid(ctx, pal, step, lineScale) {
      const ox = this.xToScreen(0);
      const oy = this.yToScreen(0);
      const maxR = Math.hypot(
        Math.max(Math.abs(this.viewport.xMin), Math.abs(this.viewport.xMax)),
        Math.max(Math.abs(this.viewport.yMin), Math.abs(this.viewport.yMax))
      );
      const pxPerUnitX = this.width / (this.viewport.xMax - this.viewport.xMin);
      const pxPerUnitY = this.height / (this.viewport.yMax - this.viewport.yMin);

      ctx.strokeStyle = pal.gridMajor;
      ctx.lineWidth = 1 * lineScale;
      for (let r = step; r <= maxR + step; r += step) {
        ctx.beginPath();
        ctx.ellipse(ox, oy, r * pxPerUnitX, r * pxPerUnitY, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = pal.gridMinor;
      const radMax = Math.hypot(this.width, this.height);
      for (let k = 0; k < 12; k++) {
        const ang = (k * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(ang) * radMax, oy - Math.sin(ang) * radMax);
        ctx.stroke();
      }
    }

    // ── Curve Helpers ────────────────────────────────────────────────────────
    _restrictionOk(parsed, env, evalCtx) {
      if (!parsed || !parsed.restrictionAst) return true;
      const ok = M.evalNode(parsed.restrictionAst, env, evalCtx);
      return Boolean(ok && Number.isFinite(ok));
    }

    _applyStrokeStyle(ctx, item, forceDashed = false) {
      const scale = this.options.projector ? 1.45 : 1;
      ctx.strokeStyle = hexToRgba(item.color, item.opacity ?? 0.92);
      ctx.lineWidth = (item.lineWidth || 2.6) * scale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(forceDashed ? LINE_DASH.dashed : (LINE_DASH[item.lineStyle] || LINE_DASH.solid));
    }

    _drawExplicitY(ctx, item, evalFn, parsed, evalCtx, fillOp = null) {
      const vp = this.viewport;
      const samples = Math.min(1800, Math.max(400, Math.round(this.width * 1.6)));
      const yRange = vp.yMax - vp.yMin;
      const jumpLimit = yRange * 1.4;

      const pts = new Array(samples + 1);
      for (let i = 0; i <= samples; i++) {
        const x = this.screenToX((i / samples) * this.width);
        if (!this._restrictionOk(parsed, { x }, evalCtx)) { pts[i] = null; continue; }
        const y = evalFn(x);
        pts[i] = (!Number.isFinite(y) || Math.abs(y) > Math.max(1e6, yRange * 200))
          ? null
          : { x, y, sx: this.xToScreen(x), sy: this.yToScreen(y) };
      }

      if (fillOp) {
        const edgeY = (fillOp === "<" || fillOp === "<=") ? this.height + 2 : -2;
        ctx.save();
        ctx.fillStyle = hexToRgba(item.color, 0.22);
        let inSeg = false, firstSx = 0, prev = null;
        for (let i = 0; i <= samples; i++) {
          const p = pts[i];
          const breaks = !p || (prev && Math.abs(p.y - prev.y) > jumpLimit);
          if (breaks) {
            if (inSeg && prev) {
              ctx.lineTo(prev.sx, edgeY); ctx.lineTo(firstSx, edgeY);
              ctx.closePath(); ctx.fill(); inSeg = false;
            }
            if (p) {
              ctx.beginPath();
              ctx.moveTo(p.sx, Math.max(-20, Math.min(this.height + 20, p.sy)));
              firstSx = p.sx; inSeg = true;
            }
          } else {
            if (!inSeg) {
              ctx.beginPath();
              ctx.moveTo(p.sx, Math.max(-20, Math.min(this.height + 20, p.sy)));
              firstSx = p.sx; inSeg = true;
            } else {
              ctx.lineTo(p.sx, Math.max(-20, Math.min(this.height + 20, p.sy)));
            }
          }
          prev = p;
        }
        if (inSeg && prev) {
          ctx.lineTo(prev.sx, edgeY); ctx.lineTo(firstSx, edgeY);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      const hasStepCall = (node) => {
        if (!node) return false;
        if (node.type === "call" && (node.name === "floor" || node.name === "ceil" || node.name === "round" || node.name === "sign" || node.name === "sgn")) return true;
        return hasStepCall(node.left) || hasStepCall(node.right) || hasStepCall(node.arg) ||
          (Array.isArray(node.args) && node.args.some(hasStepCall));
      };
      const isStepExpr = Boolean(parsed && parsed.ast && hasStepCall(parsed.ast));

      ctx.save();
      this._applyStrokeStyle(ctx, item, fillOp === "<" || fillOp === ">");
      ctx.beginPath();
      let prev = null;
      for (let i = 0; i <= samples; i++) {
        const p = pts[i];
        if (!p) { prev = null; continue; }
        const stepJump = isStepExpr && prev && Math.abs(p.y - prev.y) >= 0.4;
        if (!prev || stepJump || Math.abs(p.y - prev.y) > jumpLimit) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
        prev = p;
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawExplicitX(ctx, item, evalFn, parsed, evalCtx, fillOp = null) {
      const vp = this.viewport;
      const samples = Math.min(1600, Math.max(400, Math.round(this.height * 1.6)));
      const dy = (vp.yMax - vp.yMin) / samples;
      const xRange = vp.xMax - vp.xMin;
      const jumpLimit = xRange * 1.4;

      const pts = new Array(samples + 1);
      for (let i = 0; i <= samples; i++) {
        const y = vp.yMin + i * dy;
        if (!this._restrictionOk(parsed, { y }, evalCtx)) { pts[i] = null; continue; }
        const x = evalFn(y);
        pts[i] = (!Number.isFinite(x) || Math.abs(x) > Math.max(1e6, xRange * 200))
          ? null
          : { x, y, sx: this.xToScreen(x), sy: this.yToScreen(y) };
      }

      if (fillOp) {
        const edgeX = (fillOp === "<" || fillOp === "<=") ? -2 : this.width + 2;
        ctx.save();
        ctx.fillStyle = hexToRgba(item.color, 0.22);
        let inSeg = false, firstSy = 0, prev = null;
        for (let i = 0; i <= samples; i++) {
          const p = pts[i];
          const breaks = !p || (prev && Math.abs(p.x - prev.x) > jumpLimit);
          if (breaks) {
            if (inSeg && prev) {
              ctx.lineTo(edgeX, prev.sy); ctx.lineTo(edgeX, firstSy);
              ctx.closePath(); ctx.fill(); inSeg = false;
            }
            if (p) {
              ctx.beginPath();
              ctx.moveTo(Math.max(-20, Math.min(this.width + 20, p.sx)), p.sy);
              firstSy = p.sy; inSeg = true;
            }
          } else {
            if (!inSeg) {
              ctx.beginPath();
              ctx.moveTo(Math.max(-20, Math.min(this.width + 20, p.sx)), p.sy);
              firstSy = p.sy; inSeg = true;
            } else {
              ctx.lineTo(Math.max(-20, Math.min(this.width + 20, p.sx)), p.sy);
            }
          }
          prev = p;
        }
        if (inSeg && prev) {
          ctx.lineTo(edgeX, prev.sy); ctx.lineTo(edgeX, firstSy);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      this._applyStrokeStyle(ctx, item, fillOp === "<" || fillOp === ">");
      ctx.beginPath();
      let prev = null;
      for (let i = 0; i <= samples; i++) {
        const p = pts[i];
        if (!p) { prev = null; continue; }
        if (!prev || Math.abs(p.x - prev.x) > jumpLimit) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
        prev = p;
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawBandY(ctx, item, parsed, evalCtx) {
      const vp = this.viewport;
      const samples = Math.min(1200, Math.max(300, Math.round(this.width * 1.2)));
      const dx = (vp.xMax - vp.xMin) / samples;
      const lowPts = [], hiPts = [];
      for (let i = 0; i <= samples; i++) {
        const x = vp.xMin + i * dx;
        if (!this._restrictionOk(parsed, { x }, evalCtx)) {
          lowPts.push(null); hiPts.push(null); continue;
        }
        const lo = M.evalNode(parsed.lowAst, { x }, evalCtx);
        const hi = M.evalNode(parsed.hiAst, { x }, evalCtx);
        lowPts.push(Number.isFinite(lo) ? { sx: this.xToScreen(x), sy: this.yToScreen(lo) } : null);
        hiPts.push(Number.isFinite(hi) ? { sx: this.xToScreen(x), sy: this.yToScreen(hi) } : null);
      }

      ctx.save();
      ctx.fillStyle = hexToRgba(item.color, 0.22);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= samples; i++) {
        if (!lowPts[i] || !hiPts[i]) continue;
        if (!started) { ctx.moveTo(lowPts[i].sx, lowPts[i].sy); started = true; }
        else ctx.lineTo(lowPts[i].sx, lowPts[i].sy);
      }
      for (let i = samples; i >= 0; i--) {
        if (!lowPts[i] || !hiPts[i]) continue;
        ctx.lineTo(hiPts[i].sx, hiPts[i].sy);
      }
      if (started) { ctx.closePath(); ctx.fill(); }
      ctx.restore();

      const drawBound = (arr, dashed) => {
        ctx.save();
        this._applyStrokeStyle(ctx, item, dashed);
        ctx.beginPath();
        let prev = null;
        for (const p of arr) {
          if (!p) { prev = null; continue; }
          if (!prev) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
          prev = p;
        }
        ctx.stroke();
        ctx.restore();
      };
      drawBound(lowPts, parsed.op1 === "<" || parsed.op1 === ">");
      drawBound(hiPts, parsed.op2 === "<" || parsed.op2 === ">");
    }

    _drawBandX(ctx, item, parsed, evalCtx) {
      const vp = this.viewport;
      const samples = Math.min(1000, Math.max(240, Math.round(this.height * 1.1)));
      const dy = (vp.yMax - vp.yMin) / samples;
      const lowPts = [], hiPts = [];
      for (let i = 0; i <= samples; i++) {
        const y = vp.yMin + i * dy;
        if (!this._restrictionOk(parsed, { y }, evalCtx)) {
          lowPts.push(null); hiPts.push(null); continue;
        }
        const lo = M.evalNode(parsed.lowAst, { y }, evalCtx);
        const hi = M.evalNode(parsed.hiAst, { y }, evalCtx);
        lowPts.push(Number.isFinite(lo) ? { sx: this.xToScreen(lo), sy: this.yToScreen(y) } : null);
        hiPts.push(Number.isFinite(hi) ? { sx: this.xToScreen(hi), sy: this.yToScreen(y) } : null);
      }

      ctx.save();
      ctx.fillStyle = hexToRgba(item.color, 0.22);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= samples; i++) {
        if (!lowPts[i] || !hiPts[i]) continue;
        if (!started) { ctx.moveTo(lowPts[i].sx, lowPts[i].sy); started = true; }
        else ctx.lineTo(lowPts[i].sx, lowPts[i].sy);
      }
      for (let i = samples; i >= 0; i--) {
        if (!lowPts[i] || !hiPts[i]) continue;
        ctx.lineTo(hiPts[i].sx, hiPts[i].sy);
      }
      if (started) { ctx.closePath(); ctx.fill(); }
      ctx.restore();

      const drawBound = (arr, dashed) => {
        ctx.save();
        this._applyStrokeStyle(ctx, item, dashed);
        ctx.beginPath();
        let prev = null;
        for (const p of arr) {
          if (!p) { prev = null; continue; }
          if (!prev) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
          prev = p;
        }
        ctx.stroke();
        ctx.restore();
      };
      drawBound(lowPts, parsed.op1 === "<" || parsed.op1 === ">");
      drawBound(hiPts, parsed.op2 === "<" || parsed.op2 === ">");
    }

    _drawImplicit(ctx, item, parsed, evalCtx, isIneq = false) {
      const vp = this.viewport;
      const evalF = (x, y) => {
        if (!this._restrictionOk(parsed, { x, y }, evalCtx)) return NaN;
        if (parsed.fullAst) {
          const v = M.evalNode(parsed.fullAst, { x, y }, evalCtx);
          return v ? -1 : 1;
        }
        return M.evalNode(parsed.lhsAst, { x, y }, evalCtx) - M.evalNode(parsed.rhsAst, { x, y }, evalCtx);
      };

      if (isIneq) {
        const step = 4;
        const sw = Math.max(40, Math.ceil(this.width / step));
        const sh = Math.max(40, Math.ceil(this.height / step));
        if (this._shadeCanvas.width !== sw || this._shadeCanvas.height !== sh) {
          this._shadeCanvas.width = sw;
          this._shadeCanvas.height = sh;
        }
        const img = this._shadeCtx.createImageData(sw, sh);
        const data = img.data;
        const c = (item.color || "#2d70b3").replace("#", "");
        const cr = parseInt(c.slice(0, 2), 16) || 45;
        const cg = parseInt(c.slice(2, 4), 16) || 112;
        const cb = parseInt(c.slice(4, 6), 16) || 179;
        const op = parsed.op;

        for (let py = 0; py < sh; py++) {
          const y = vp.yMax - ((py + 0.5) / sh) * (vp.yMax - vp.yMin);
          for (let px = 0; px < sw; px++) {
            const x = vp.xMin + ((px + 0.5) / sw) * (vp.xMax - vp.xMin);
            const f = evalF(x, y);
            const inside = Number.isFinite(f) && ((op === "<" || op === "<=") ? f <= 0 : (op === ">" || op === ">=") ? f >= 0 : false);
            if (inside) {
              const idx = (py * sw + px) * 4;
              data[idx] = cr; data[idx + 1] = cg; data[idx + 2] = cb; data[idx + 3] = 58;
            }
          }
        }
        this._shadeCtx.putImageData(img, 0, 0);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this._shadeCanvas, 0, 0, this.width, this.height);
        ctx.restore();
      }

      if (parsed.fullAst) return;

      const cellPx = this.isInteracting ? 9 : 4;
      const nx = Math.min(280, Math.max(48, Math.ceil(this.width / cellPx)));
      const ny = Math.min(210, Math.max(38, Math.ceil(this.height / cellPx)));
      const dx = (vp.xMax - vp.xMin) / nx;
      const dy = (vp.yMax - vp.yMin) / ny;

      const grid = new Float64Array((nx + 1) * (ny + 1));
      for (let j = 0; j <= ny; j++) {
        const y = vp.yMin + j * dy;
        const rowOff = j * (nx + 1);
        for (let i = 0; i <= nx; i++) grid[rowOff + i] = evalF(vp.xMin + i * dx, y);
      }

      ctx.save();
      this._applyStrokeStyle(ctx, item, isIneq && (parsed.op === "<" || parsed.op === ">"));
      ctx.beginPath();
      const interp = (v1, v2) => (Math.abs(v2 - v1) < 1e-12 ? 0.5 : Math.max(0, Math.min(1, -v1 / (v2 - v1))));

      for (let j = 0; j < ny; j++) {
        const y0 = vp.yMin + j * dy;
        const y1 = y0 + dy;
        const row0 = j * (nx + 1);
        const row1 = (j + 1) * (nx + 1);
        for (let i = 0; i < nx; i++) {
          const bl = grid[row0 + i], br = grid[row0 + i + 1], tr = grid[row1 + i + 1], tl = grid[row1 + i];
          if (!Number.isFinite(bl) || !Number.isFinite(br) || !Number.isFinite(tr) || !Number.isFinite(tl)) continue;
          let mask = 0;
          if (bl > 0) mask |= 1; if (br > 0) mask |= 2; if (tr > 0) mask |= 4; if (tl > 0) mask |= 8;
          if (mask === 0 || mask === 15) continue;
          const x0 = vp.xMin + i * dx, x1 = x0 + dx;
          const edgePt = (e) => {
            if (e === 0) return [x0 + interp(bl, br) * dx, y0];
            if (e === 1) return [x1, y0 + interp(br, tr) * dy];
            if (e === 2) return [x0 + interp(tl, tr) * dx, y1];
            return [x0, y0 + interp(bl, tl) * dy];
          };
          for (const [e1, e2] of MS_SEGMENTS[mask]) {
            const p1 = edgePt(e1), p2 = edgePt(e2);
            ctx.moveTo(this.xToScreen(p1[0]), this.yToScreen(p1[1]));
            ctx.lineTo(this.xToScreen(p2[0]), this.yToScreen(p2[1]));
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawPolar(ctx, item, parsed, evalCtx) {
      const tMin = Number.isFinite(item.tMin) ? item.tMin : 0;
      const tMax = Number.isFinite(item.tMax) ? item.tMax : Math.PI * 2;
      const steps = 1000;
      const dt = (tMax - tMin) / steps;
      const toRad = evalCtx.angleMode === "deg" ? Math.PI / 180 : 1;

      ctx.save();
      this._applyStrokeStyle(ctx, item);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= steps; i++) {
        const theta = tMin + i * dt;
        if (!this._restrictionOk(parsed, { theta }, evalCtx)) { started = false; continue; }
        const r = M.evalNode(parsed.ast, { theta }, evalCtx);
        if (!Number.isFinite(r) || Math.abs(r) > 1e5) { started = false; continue; }
        const ang = theta * toRad;
        const sx = this.xToScreen(r * Math.cos(ang));
        const sy = this.yToScreen(r * Math.sin(ang));
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawParametric(ctx, item, parsed, evalCtx) {
      const tMin = Number.isFinite(item.tMin) ? item.tMin : 0;
      const tMax = Number.isFinite(item.tMax) ? item.tMax : Math.PI * 2;
      const steps = 800;
      const dt = (tMax - tMin) / steps;

      ctx.save();
      this._applyStrokeStyle(ctx, item);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= steps; i++) {
        const t = tMin + i * dt;
        if (!this._restrictionOk(parsed, { t }, evalCtx)) { started = false; continue; }
        const x = M.evalNode(parsed.xAst, { t }, evalCtx);
        const y = M.evalNode(parsed.yAst, { t }, evalCtx);
        if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
          started = false; continue;
        }
        const sx = this.xToScreen(x);
        const sy = this.yToScreen(y);
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // ── Definite Integral Shaded Area ────────────────────────────────────────
    _drawIntegralArea(ctx, item, parsed, evalCtx, pal) {
      const a = M.evalNode(parsed.lowAst, {}, evalCtx);
      const b = M.evalNode(parsed.hiAst, {}, evalCtx);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const vName = parsed.varName || "x";
      const f = (x) => M.evalNode(parsed.exprAst, { [vName]: x }, evalCtx);

      const steps = 260;
      const dx = (hi - lo) / steps;
      const oy = this.yToScreen(0);
      const posColor = hexToRgba(item.color, 0.28);
      const negColor = "rgba(220, 68, 64, 0.26)";

      for (let i = 0; i < steps; i++) {
        const x0 = lo + i * dx, x1 = x0 + dx;
        const y0 = f(x0), y1 = f(x1);
        if (!Number.isFinite(y0) || !Number.isFinite(y1)) continue;
        const sx0 = this.xToScreen(x0), sx1 = this.xToScreen(x1);
        const sy0 = this.yToScreen(y0), sy1 = this.yToScreen(y1);
        ctx.fillStyle = (y0 + y1) * 0.5 >= 0 ? posColor : negColor;
        ctx.beginPath();
        ctx.moveTo(sx0, oy);
        ctx.lineTo(sx0, sy0);
        ctx.lineTo(sx1, sy1);
        ctx.lineTo(sx1, oy);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      this._applyStrokeStyle(ctx, item, false);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= steps; i++) {
        const x = lo + i * dx, y = f(x);
        if (!Number.isFinite(y)) { started = false; continue; }
        const sx = this.xToScreen(x), sy = this.yToScreen(y);
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      for (const bound of [lo, hi]) {
        const yb = f(bound);
        if (!Number.isFinite(yb)) continue;
        const sx = this.xToScreen(bound);
        ctx.beginPath();
        ctx.moveTo(sx, oy);
        ctx.lineTo(sx, this.yToScreen(yb));
        ctx.stroke();
      }
      ctx.restore();

      const val = M.integrate(f, a, b);
      if (Number.isFinite(val)) {
        const midX = (lo + hi) * 0.5;
        const midY = f(midX);
        const sx = this.xToScreen(midX);
        const sy = Number.isFinite(midY) ? (oy + this.yToScreen(midY)) * 0.5 : oy - 24;
        this._drawTooltip(ctx, sx - 36, sy, `∫ = ${M.formatNumber(val, 4)}`, pal, item.color);
      }
    }

    // ── Statistical Charts: Histogram, Boxplot, Dotplot ──────────────────────
    _drawHistogram(ctx, item, parsed, evalCtx, pal) {
      const dataArg = M.evalNode(parsed.args[0], {}, evalCtx);
      const vals = (Array.isArray(dataArg) ? dataArg : []).filter((v) => typeof v === "number" && Number.isFinite(v));
      if (!vals.length) return;
      const minV = Math.min(...vals), maxV = Math.max(...vals);
      let binW = parsed.args[1] ? M.evalNode(parsed.args[1], {}, evalCtx) : NaN;
      if (!Number.isFinite(binW) || binW <= 0) {
        const bins = Math.max(4, Math.min(18, Math.round(Math.sqrt(vals.length) * 1.5)));
        binW = Math.max(1e-3, (maxV - minV) / bins || 1);
      }
      const start = Math.floor(minV / binW) * binW;
      const end = Math.ceil(maxV / binW) * binW + binW * 0.001;
      const counts = new Map();
      for (const v of vals) {
        const idx = Math.floor((v - start) / binW);
        counts.set(idx, (counts.get(idx) || 0) + 1);
      }
      const oy = this.yToScreen(0);
      ctx.save();
      ctx.font = `600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      for (let b = 0; start + b * binW <= end; b++) {
        const cnt = counts.get(b) || 0;
        if (cnt === 0) continue;
        const sx0 = this.xToScreen(start + b * binW);
        const sx1 = this.xToScreen(start + (b + 1) * binW);
        const syTop = this.yToScreen(cnt);
        ctx.fillStyle = hexToRgba(item.color, 0.34);
        ctx.fillRect(sx0, Math.min(oy, syTop), Math.max(1, sx1 - sx0), Math.abs(oy - syTop));
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(sx0, Math.min(oy, syTop), Math.max(1, sx1 - sx0), Math.abs(oy - syTop));
        if (sx1 - sx0 > 18) {
          ctx.fillStyle = pal.label;
          ctx.fillText(String(cnt), (sx0 + sx1) * 0.5, syTop - 3);
        }
      }
      ctx.restore();
    }

    _drawBoxplot(ctx, item, parsed, evalCtx, pal) {
      const dataArg = M.evalNode(parsed.args[0], {}, evalCtx);
      const stats = Array.isArray(dataArg) ? M.summaryStats(dataArg) : null;
      if (!stats) return;
      const yCenter = parsed.args[1] ? M.evalNode(parsed.args[1], {}, evalCtx) : 1.5;
      const boxH = parsed.args[2] ? M.evalNode(parsed.args[2], {}, evalCtx) : 1.0;

      const sorted = dataArg.filter((v) => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
      const loFence = stats.q1 - 1.5 * stats.iqr;
      const hiFence = stats.q3 + 1.5 * stats.iqr;
      const whiskerLo = sorted.find((v) => v >= loFence) ?? stats.min;
      const whiskerHi = sorted.slice().reverse().find((v) => v <= hiFence) ?? stats.max;
      const outliers = sorted.filter((v) => v < loFence || v > hiFence);

      const syC = this.yToScreen(yCenter);
      const syT = this.yToScreen(yCenter + boxH * 0.5);
      const syB = this.yToScreen(yCenter - boxH * 0.5);
      const sLo = this.xToScreen(whiskerLo), sQ1 = this.xToScreen(stats.q1);
      const sMed = this.xToScreen(stats.median), sQ3 = this.xToScreen(stats.q3), sHi = this.xToScreen(whiskerHi);

      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sLo, syC); ctx.lineTo(sQ1, syC);
      ctx.moveTo(sQ3, syC); ctx.lineTo(sHi, syC);
      ctx.moveTo(sLo, syT + 6); ctx.lineTo(sLo, syB - 6);
      ctx.moveTo(sHi, syT + 6); ctx.lineTo(sHi, syB - 6);
      ctx.stroke();

      ctx.fillStyle = hexToRgba(item.color, 0.28);
      ctx.fillRect(sQ1, syT, Math.max(1, sQ3 - sQ1), syB - syT);
      ctx.strokeRect(sQ1, syT, Math.max(1, sQ3 - sQ1), syB - syT);

      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(sMed, syT); ctx.lineTo(sMed, syB); ctx.stroke();

      for (const o of outliers) {
        const sx = this.xToScreen(o);
        ctx.beginPath(); ctx.arc(sx, syC, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = pal.bg; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      }

      ctx.fillStyle = pal.label;
      ctx.font = `600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillText(`Med ${M.formatNumber(stats.median, 2)}`, sMed, syT - 4);
      ctx.restore();
    }

    _drawDotplot(ctx, item, parsed, evalCtx) {
      const dataArg = M.evalNode(parsed.args[0], {}, evalCtx);
      const vals = (Array.isArray(dataArg) ? dataArg : []).filter((v) => typeof v === "number" && Number.isFinite(v));
      if (!vals.length) return;
      const binW = parsed.args[1] ? M.evalNode(parsed.args[1], {}, evalCtx) : Math.max(0.1, (Math.max(...vals) - Math.min(...vals)) / 20 || 1);
      const buckets = new Map();
      const oy = this.yToScreen(0);
      const dotR = 5;
      ctx.save();
      ctx.fillStyle = item.color;
      for (const v of vals) {
        const key = Math.round(v / binW);
        const h = buckets.get(key) || 0;
        buckets.set(key, h + 1);
        ctx.beginPath();
        ctx.arc(this.xToScreen(key * binW), oy - dotR - 2 - h * (dotR * 2 + 2), dotR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ── Probability Distributions ────────────────────────────────────────────
    _drawDistribution(ctx, item, parsed, evalCtx, pal) {
      const vp = this.viewport;
      const evalArg = (i, fallback) => {
        if (!parsed.args[i]) return fallback;
        const v = M.evalNode(parsed.args[i], {}, evalCtx);
        return Number.isFinite(v) ? v : fallback;
      };

      if (parsed.kind === "binomialdist" || parsed.kind === "poissondist") {
        const isPois = parsed.kind === "poissondist";
        const n = isPois ? Math.max(8, Math.min(80, Math.ceil(evalArg(0, 4) * 3 + 6))) : Math.max(1, Math.min(80, Math.round(evalArg(0, 10))));
        const pOrLam = isPois ? Math.max(0, evalArg(0, 4)) : Math.max(0, Math.min(1, evalArg(1, 0.5)));
        const loIdx = isPois ? 1 : 2;
        const hiIdx = isPois ? 2 : 3;
        const lo = parsed.args[loIdx] ? evalArg(loIdx, -Infinity) : null;
        const hi = parsed.args[hiIdx] ? evalArg(hiIdx, Infinity) : null;
        const pmf = (k) => isPois ? M.poissonPdf(k, pOrLam) : M.binomialPdf(k, n, pOrLam);
        const oy = this.yToScreen(0);
        const barW = Math.max(4, Math.min(26, (this.xToScreen(1) - this.xToScreen(0)) * 0.72));
        let prob = 0;

        ctx.save();
        for (let k = 0; k <= n; k++) {
          const y = pmf(k);
          const inRange = lo !== null && k >= lo && k <= hi;
          if (inRange) prob += y;
          const sx = this.xToScreen(k), sy = this.yToScreen(y);
          ctx.fillStyle = inRange ? hexToRgba(item.color, 0.65) : hexToRgba(item.color, 0.25);
          ctx.fillRect(sx - barW / 2, sy, barW, oy - sy);
          ctx.strokeStyle = item.color; ctx.lineWidth = 1.4;
          ctx.strokeRect(sx - barW / 2, sy, barW, oy - sy);
        }
        ctx.restore();

        if (lo !== null) {
          const mid = Math.max(0, Math.min(n, (Math.max(0, lo) + Math.min(n, hi)) * 0.5));
          this._drawTooltip(ctx, this.xToScreen(mid), this.yToScreen(pmf(Math.round(mid))), `P = ${(prob * 100).toFixed(2)}%`, pal, item.color);
        }
        return;
      }

      let pdf, lo = null, hi = null, prob = NaN;
      if (parsed.kind === "normaldist") {
        const mu = evalArg(0, 0);
        const sigma = Math.max(1e-4, evalArg(1, 1));
        pdf = (x) => M.normalPdf(x, mu, sigma);
        if (parsed.args.length >= 4) {
          lo = evalArg(2, -Infinity); hi = evalArg(3, Infinity);
          prob = M.normalCdf(hi, mu, sigma) - M.normalCdf(lo, mu, sigma);
        }
      } else if (parsed.kind === "uniformdist") {
        const a = evalArg(0, 0), b = Math.max(a + 1e-4, evalArg(1, 1));
        pdf = (x) => M.uniformPdf(x, a, b);
        if (parsed.args.length >= 4) {
          lo = evalArg(2, a); hi = evalArg(3, b);
          prob = M.uniformCdf(hi, a, b) - M.uniformCdf(lo, a, b);
        }
      } else if (parsed.kind === "expdist") {
        const lam = Math.max(1e-4, evalArg(0, 1));
        pdf = (x) => M.expPdf(x, lam);
        if (parsed.args.length >= 3) {
          lo = evalArg(1, 0); hi = evalArg(2, Infinity);
          prob = M.expCdf(hi, lam) - M.expCdf(lo, lam);
        }
      } else if (parsed.kind === "chi2dist") {
        const df = Math.max(1, evalArg(0, 4));
        pdf = (x) => M.chi2Pdf(x, df);
        if (parsed.args.length >= 3) {
          lo = Math.max(0, evalArg(1, 0)); hi = evalArg(2, 10);
          prob = M.chi2Cdf(hi, df) - M.chi2Cdf(lo, df);
        }
      } else {
        const df = Math.max(0.5, evalArg(0, 5));
        pdf = (x) => M.tPdf(x, df);
        if (parsed.args.length >= 3) {
          lo = evalArg(1, -Infinity); hi = evalArg(2, Infinity);
          prob = M.tCdf(Math.max(vp.xMin, lo), Math.min(vp.xMax, hi), df);
        }
      }

      if (lo !== null && hi !== null && hi > lo) {
        const a = Math.max(vp.xMin, lo), b = Math.min(vp.xMax, hi);
        const oy = this.yToScreen(0);
        ctx.save();
        ctx.fillStyle = hexToRgba(item.color, 0.32);
        ctx.beginPath();
        ctx.moveTo(this.xToScreen(a), oy);
        for (let i = 0; i <= 160; i++) {
          const x = a + (i / 160) * (b - a);
          ctx.lineTo(this.xToScreen(x), this.yToScreen(pdf(x)));
        }
        ctx.lineTo(this.xToScreen(b), oy);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      this._drawExplicitY(ctx, item, pdf, { restrictionAst: null }, evalCtx);

      if (Number.isFinite(prob) && lo !== null && hi !== null) {
        const midX = Math.max(vp.xMin, Math.min(vp.xMax, (Math.max(vp.xMin, lo) + Math.min(vp.xMax, hi)) * 0.5));
        this._drawTooltip(ctx, this.xToScreen(midX) - 34, this.yToScreen(pdf(midX) * 0.5), `P = ${(prob * 100).toFixed(2)}%`, pal, item.color);
      }
    }

    // ── Geometry Shapes (Polygon, Segment, Circle, Vector) ───────────────────
    _drawGeometry(ctx, item, geom) {
      if (!geom) return;
      ctx.save();
      this._applyStrokeStyle(ctx, item);
      if (geom.__geom === "polygon" && geom.points.length >= 2) {
        ctx.beginPath();
        geom.points.forEach((p, idx) => {
          const sx = this.xToScreen(p.x), sy = this.yToScreen(p.y);
          if (idx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fillStyle = hexToRgba(item.color, 0.22);
        ctx.fill();
        ctx.stroke();
        for (const p of geom.points) {
          ctx.beginPath(); ctx.arc(this.xToScreen(p.x), this.yToScreen(p.y), 4.2, 0, Math.PI * 2);
          ctx.fillStyle = item.color; ctx.fill();
        }
      } else if (geom.__geom === "segment" && geom.p1?.__point && geom.p2?.__point) {
        ctx.beginPath();
        ctx.moveTo(this.xToScreen(geom.p1.x), this.yToScreen(geom.p1.y));
        ctx.lineTo(this.xToScreen(geom.p2.x), this.yToScreen(geom.p2.y));
        ctx.stroke();
      } else if (geom.__geom === "circle" && geom.center?.__point && Number.isFinite(geom.r)) {
        const cx = this.xToScreen(geom.center.x), cy = this.yToScreen(geom.center.y);
        const rx = Math.abs(this.xToScreen(geom.center.x + geom.r) - cx);
        const ry = Math.abs(this.yToScreen(geom.center.y + geom.r) - cy);
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(item.color, 0.12);
        ctx.fill(); ctx.stroke();
      } else if (geom.__geom === "vector" && geom.p1?.__point && geom.p2?.__point) {
        const x1 = this.xToScreen(geom.p1.x), y1 = this.yToScreen(geom.p1.y);
        const x2 = this.xToScreen(geom.p2.x), y2 = this.yToScreen(geom.p2.y);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const head = 11;
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
        ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // ── Regression Residuals Plot ────────────────────────────────────────────
    _drawResiduals(ctx, item, residuals, pal) {
      if (!residuals || !residuals.length) return;
      ctx.save();
      ctx.strokeStyle = hexToRgba(item.color, 0.55);
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      for (const pt of residuals) {
        const sx = this.xToScreen(pt.x);
        ctx.beginPath();
        ctx.moveTo(sx, this.yToScreen(pt.y));
        ctx.lineTo(sx, this.yToScreen(pt.yHat));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (const pt of residuals) {
        const sx = this.xToScreen(pt.x);
        const sy = this.yToScreen(pt.r);
        ctx.beginPath();
        ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = pal.bg; ctx.fill();
        ctx.strokeStyle = item.color; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    }

    _drawPointSet(ctx, item, pts, pal) {
      const scale = this.options.projector ? 1.3 : 1;
      const r = (item.pointSize || 5.2) * scale;
      ctx.save();
      if (item.connectPoints && pts.length >= 2) {
        this._applyStrokeStyle(ctx, item);
        ctx.beginPath();
        let started = false;
        for (const p of pts) {
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { started = false; continue; }
          const sx = this.xToScreen(p.x), sy = this.yToScreen(p.y);
          if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      for (const p of pts) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        const sx = this.xToScreen(p.x), sy = this.yToScreen(p.y);
        if (sx < -20 || sx > this.width + 20 || sy < -20 || sy > this.height + 20) continue;

        ctx.beginPath(); ctx.arc(sx, sy, r + 1.5, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(item.color, 0.22); ctx.fill();

        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = item.color; ctx.fill();
        ctx.lineWidth = 1.6; ctx.strokeStyle = pal.bg; ctx.stroke();

        if (item.showLabel) {
          const text = item.labelText || formatCoord(p.x, p.y);
          ctx.font = `600 ${this.options.projector ? 14.5 : 13}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
          const tw = ctx.measureText(text).width;
          const lx = sx + r + 7, ly = sy - 7;
          ctx.fillStyle = pal.labelBg;
          ctx.fillRect(lx - 3, ly - 9, tw + 6, 17);
          ctx.fillStyle = item.color;
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.fillText(text, lx, ly);
        }
      }
      ctx.restore();
    }

    // ── Key Points Discovery (Roots, Intercepts, Extrema, Intersections) ─────
    _computeKeyPoints(explicitCurves) {
      const vp = this.viewport;
      const pts = [];
      const maxPts = 40;
      const pushPoint = (x, y, kind, color, label) => {
        if (pts.length >= maxPts || !Number.isFinite(x) || !Number.isFinite(y)) return;
        if (x < vp.xMin || x > vp.xMax || y < vp.yMin || y > vp.yMax) return;
        for (const existing of pts) {
          if (Math.abs(existing.x - x) < (vp.xMax - vp.xMin) * 0.008 &&
              Math.abs(existing.y - y) < (vp.yMax - vp.yMin) * 0.008) return;
        }
        pts.push({ key: `${kind}:${x.toFixed(3)},${y.toFixed(3)}`, x, y, kind, color, label });
      };

      const scanN = 260;
      const dx = (vp.xMax - vp.xMin) / scanN;
      for (const c of explicitCurves) {
        const f = c.evalFn;
        const startCount = pts.length;
        if (vp.xMin <= 0 && vp.xMax >= 0) {
          const y0 = f(0);
          // Skip (0, 0) y-intercept dot if the entire line lies flat on y = 0.
          const flatOnZero = Math.abs(y0) < 1e-9 && Math.abs(f(dx)) < 1e-9 && Math.abs(f(-dx)) < 1e-9;
          if (Number.isFinite(y0) && !flatOnZero) pushPoint(0, y0, "y-int", c.color, "y-intercept");
        }
        let px = vp.xMin, py = f(px), pSlope = NaN;
        for (let i = 1; i <= scanN; i++) {
          if (pts.length - startCount >= 20) break;
          const x = vp.xMin + i * dx, y = f(x);
          if (Number.isFinite(py) && Number.isFinite(y) && Math.abs(y - py) < (vp.yMax - vp.yMin) * 1.2) {
            if ((py < 0 && y > 0) || (py > 0 && y < 0)) {
              const rx = bisectRoot(f, px, x);
              if (Number.isFinite(rx) && Math.abs(f(rx)) < (vp.yMax - vp.yMin) * 0.05) pushPoint(rx, 0, "root", c.color, "root");
            } else if (Math.abs(y) < 1e-9) {
              // Only mark isolated zero-touches (e.g. vertex of x^2), NOT flat lines lying on y = 0!
              const ny = f(x + dx);
              if ((Number.isFinite(py) && Math.abs(py) > 1e-7) || (Number.isFinite(ny) && Math.abs(ny) > 1e-7)) {
                pushPoint(x, 0, "root", c.color, "root");
              }
            }
            const slope = y - py;
            const ySpan = vp.yMax - vp.yMin;
            const noiseTol = Math.max(1e-12, ySpan * 1e-6);
            if (Number.isFinite(pSlope) && (Math.abs(pSlope) > noiseTol || Math.abs(slope) > noiseTol)) {
              if (pSlope > noiseTol && slope < -noiseTol) {
                const ex = goldenExtremum(f, Math.max(vp.xMin, px - dx), x, true);
                const ey = f(ex);
                if (Number.isFinite(ey) && (ey - py > noiseTol || ey - y > noiseTol)) {
                  pushPoint(ex, ey, "ext", c.color, "max");
                }
              } else if (pSlope < -noiseTol && slope > noiseTol) {
                const ex = goldenExtremum(f, Math.max(vp.xMin, px - dx), x, false);
                const ey = f(ex);
                if (Number.isFinite(ey) && (py - ey > noiseTol || y - ey > noiseTol)) {
                  pushPoint(ex, ey, "ext", c.color, "min");
                }
              }
            }
            pSlope = Math.abs(slope) > noiseTol ? slope : 0;
          } else { pSlope = NaN; }
          px = x; py = y;
        }
      }

      const pairCurves = explicitCurves.slice(0, 6);
      for (let a = 0; a < pairCurves.length; a++) {
        for (let b = a + 1; b < pairCurves.length; b++) {
          const fa = pairCurves[a].evalFn, fb = pairCurves[b].evalFn;
          const diff = (x) => fa(x) - fb(x);
          let px = vp.xMin, pd = diff(px);
          for (let i = 1; i <= 200; i++) {
            const x = vp.xMin + (i / 200) * (vp.xMax - vp.xMin), d = diff(x);
            if (Number.isFinite(pd) && Number.isFinite(d) &&
                Math.abs(d - pd) < (vp.yMax - vp.yMin) * 1.4 &&
                ((pd < 0 && d > 0) || (pd > 0 && d < 0))) {
              const ix = bisectRoot(diff, px, x);
              if (Number.isFinite(ix) && Math.abs(diff(ix)) < (vp.yMax - vp.yMin) * 0.05) {
                pushPoint(ix, fa(ix), "int", pairCurves[a].color, "intersection");
              }
            }
            px = x; pd = d;
          }
        }
      }
      return pts;
    }

    _drawTooltip(ctx, sx, sy, text, pal, accentColor = null) {
      ctx.save();
      ctx.font = `600 ${this.options.projector ? 14.5 : 13.5}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      const tw = ctx.measureText(text).width;
      const bw = tw + 14, bh = 24;
      let tx = sx + 10, ty = sy - bh - 10;
      if (tx + bw > this.width - 8) tx = sx - bw - 10;
      if (ty < 8) ty = sy + 12;

      ctx.fillStyle = pal.tooltipBg;
      ctx.beginPath(); ctx.roundRect(tx, ty, bw, bh, 6); ctx.fill();
      if (accentColor) { ctx.strokeStyle = accentColor; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.fillStyle = pal.tooltipFg;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(text, tx + 7, ty + bh / 2 + 0.5);
      ctx.restore();
    }

    _drawImageItem(ctx, item) {
      if (!item.src) return;
      let img = this._imageCache.get(item.src);
      if (!img) {
        img = new Image();
        img.onload = () => {
          if (typeof this.onImageLoad === "function") this.onImageLoad();
        };
        img.src = item.src;
        this._imageCache.set(item.src, img);
        if (this._imageCache.size > 40) {
          const firstKey = this._imageCache.keys().next().value;
          this._imageCache.delete(firstKey);
        }
      }
      if (!img.complete || img.naturalWidth === 0) return;

      const cx = Number.isFinite(Number(item.cx)) ? Number(item.cx) : 0;
      const cy = Number.isFinite(Number(item.cy)) ? Number(item.cy) : 0;
      const w = Number.isFinite(Number(item.width)) ? Math.abs(Number(item.width)) : 10;
      const h = Number.isFinite(Number(item.height)) ? Math.abs(Number(item.height)) : 10;
      const alpha = Number.isFinite(Number(item.opacity)) ? Math.max(0, Math.min(1, Number(item.opacity))) : 1;
      const angleDeg = Number.isFinite(Number(item.angle)) ? Number(item.angle) : 0;

      const sx = this.xToScreen(cx);
      const sy = this.yToScreen(cy);
      const pw = Math.abs(this.xToScreen(cx + w / 2) - this.xToScreen(cx - w / 2));
      const ph = Math.abs(this.yToScreen(cy - h / 2) - this.yToScreen(cy + h / 2));
      if (pw < 0.5 || ph < 0.5) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      if (angleDeg !== 0) ctx.rotate((-angleDeg * Math.PI) / 180);
      ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph);
      ctx.restore();
    }

    _getImageGeometry(item) {
      const cx = Number.isFinite(Number(item.cx)) ? Number(item.cx) : 0;
      const cy = Number.isFinite(Number(item.cy)) ? Number(item.cy) : 0;
      const w = Number.isFinite(Number(item.width)) ? Math.max(0.01, Math.abs(Number(item.width))) : 10;
      const h = Number.isFinite(Number(item.height)) ? Math.max(0.01, Math.abs(Number(item.height))) : 10;
      const angle = Number.isFinite(Number(item.angle)) ? Number(item.angle) : 0;
      const rad = (angle * Math.PI) / 180;
      const c = Math.cos(rad), s = Math.sin(rad);
      const ux = { x: c, y: s };
      const uy = { x: -s, y: c };
      const hx = w / 2, hy = h / 2;

      const toScreen = (lx, ly) => {
        const wx = cx + lx * ux.x + ly * uy.x;
        const wy = cy + lx * ux.y + ly * uy.y;
        return { sx: this.xToScreen(wx), sy: this.yToScreen(wy), wx, wy };
      };

      const pts = {
        tl: toScreen(-hx, hy),
        t:  toScreen(0, hy),
        tr: toScreen(hx, hy),
        r:  toScreen(hx, 0),
        br: toScreen(hx, -hy),
        b:  toScreen(0, -hy),
        bl: toScreen(-hx, -hy),
        l:  toScreen(-hx, 0),
      };
      const vx = pts.t.sx - pts.b.sx;
      const vy = pts.t.sy - pts.b.sy;
      const vLen = Math.hypot(vx, vy) || 1;
      const stem = 26;
      pts.rotate = {
        sx: pts.t.sx + (vx / vLen) * stem,
        sy: pts.t.sy + (vy / vLen) * stem,
      };
      return { cx, cy, w, h, angle, ux, uy, pts };
    }

    hitTestImageHandle(sx, sy) {
      for (const h of this.imageHandles) {
        if (Math.hypot(h.sx - sx, h.sy - sy) <= 11) return h;
      }
      return null;
    }

    hitTestImageBody(sx, sy) {
      const wx = this.screenToX(sx);
      const wy = this.screenToY(sy);
      for (let i = this._lastImageItems.length - 1; i >= 0; i--) {
        const item = this._lastImageItems[i];
        const g = this._getImageGeometry(item);
        const dx = wx - g.cx;
        const dy = wy - g.cy;
        const lx = dx * g.ux.x + dy * g.ux.y;
        const ly = dx * g.uy.x + dy * g.uy.y;
        if (Math.abs(lx) <= g.w / 2 && Math.abs(ly) <= g.h / 2) return item;
      }
      return null;
    }

    _drawImageSelection(ctx, item) {
      const g = this._getImageGeometry(item);
      const p = g.pts;
      ctx.save();
      ctx.strokeStyle = "#2f72dc";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.tl.sx, p.tl.sy);
      ctx.lineTo(p.tr.sx, p.tr.sy);
      ctx.lineTo(p.br.sx, p.br.sy);
      ctx.lineTo(p.bl.sx, p.bl.sy);
      ctx.closePath();
      ctx.stroke();

      // Stem + rotation handle
      ctx.beginPath();
      ctx.moveTo(p.t.sx, p.t.sy);
      ctx.lineTo(p.rotate.sx, p.rotate.sy);
      ctx.stroke();

      const drawHandle = (pt, radius, isRotate = false) => {
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = isRotate ? "#2f72dc" : "#ffffff";
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = isRotate ? "#ffffff" : "#2f72dc";
        ctx.stroke();
      };

      const order = ["tl", "t", "tr", "r", "br", "b", "bl", "l"];
      this.imageHandles = [];
      for (const kind of order) {
        drawHandle(p[kind], 5.2, false);
        this.imageHandles.push({ itemId: item.id, kind, sx: p[kind].sx, sy: p[kind].sy });
      }
      drawHandle(p.rotate, 6, true);
      this.imageHandles.push({ itemId: item.id, kind: "rotate", sx: p.rotate.sx, sy: p.rotate.sy });
      ctx.restore();
    }

    // ── Main Render Entry ────────────────────────────────────────────────────
    render(scene) {
      const ctx = this.ctx;
      const pal = this.getPalette();
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, this.width, this.height);

      const { renderItems, evalCtx } = scene;
      // Pass 0: Background images behind grid/axes & curves (Desmos-style)
      this._lastImageItems = [];
      for (const { item, parsed } of renderItems) {
        if (!item.visible || parsed.kind !== "image") continue;
        this._drawImageItem(ctx, item);
        this._lastImageItems.push(item);
      }

      this._drawGridAndAxes(ctx, pal);

      const explicitCurves = [];
      this.draggablePoints = [];

      // Pass 1: Shaded regions & inequalities behind curves
      for (const { item, parsed } of renderItems) {
        if (!item.visible) continue;
        if (parsed.kind === "inequality_y") {
          this._drawExplicitY(ctx, item, (x) => M.evalNode(parsed.ast, { x }, evalCtx), parsed, evalCtx, parsed.op);
        } else if (parsed.kind === "inequality_x") {
          this._drawExplicitX(ctx, item, (y) => M.evalNode(parsed.ast, { y }, evalCtx), parsed, evalCtx, parsed.op);
        } else if (parsed.kind === "band_y") {
          this._drawBandY(ctx, item, parsed, evalCtx);
        } else if (parsed.kind === "band_x") {
          this._drawBandX(ctx, item, parsed, evalCtx);
        } else if (parsed.kind === "inequality_implicit") {
          this._drawImplicit(ctx, item, parsed, evalCtx, true);
        } else if (parsed.kind === "integral_area") {
          this._drawIntegralArea(ctx, item, parsed, evalCtx, pal);
        } else if (parsed.kind === "histogram") {
          this._drawHistogram(ctx, item, parsed, evalCtx, pal);
        } else if (parsed.kind === "boxplot") {
          this._drawBoxplot(ctx, item, parsed, evalCtx, pal);
        } else if (parsed.kind === "dotplot") {
          this._drawDotplot(ctx, item, parsed, evalCtx);
        } else if (
          parsed.kind === "normaldist" || parsed.kind === "tdist" || parsed.kind === "binomialdist" ||
          parsed.kind === "poissondist" || parsed.kind === "uniformdist" || parsed.kind === "expdist" || parsed.kind === "chi2dist"
        ) {
          this._drawDistribution(ctx, item, parsed, evalCtx, pal);
        } else if (parsed.kind === "geometry") {
          const geom = M.evalNode(parsed.ast, {}, evalCtx);
          this._drawGeometry(ctx, item, geom);
        }
      }

      // Pass 2: Curves, regressions, points & tables
      for (const entry of renderItems) {
        const { item, parsed } = entry;
        if (!item.visible) continue;

        if (parsed.kind === "explicit_y") {
          const probe = M.evalNode(parsed.ast, { x: (this.viewport.xMin + this.viewport.xMax) / 2 }, evalCtx);
          if (Array.isArray(probe)) {
            const count = Math.min(20, probe.length);
            for (let k = 0; k < count; k++) {
              const fn = (x) => {
                const v = M.evalNode(parsed.ast, { x }, evalCtx);
                return Array.isArray(v) ? v[k] : v;
              };
              this._drawExplicitY(ctx, item, fn, parsed, evalCtx);
            }
          } else {
            const fn = (x) => M.evalNode(parsed.ast, { x }, evalCtx);
            this._drawExplicitY(ctx, item, fn, parsed, evalCtx);
            explicitCurves.push({ id: item.id, color: item.color, evalFn: fn, parsed });
          }
        } else if (parsed.kind === "explicit_x") {
          this._drawExplicitX(ctx, item, (y) => M.evalNode(parsed.ast, { y }, evalCtx), parsed, evalCtx);
        } else if (parsed.kind === "implicit") {
          this._drawImplicit(ctx, item, parsed, evalCtx, false);
        } else if (parsed.kind === "polar") {
          this._drawPolar(ctx, item, parsed, evalCtx);
        } else if (parsed.kind === "parametric") {
          this._drawParametric(ctx, item, parsed, evalCtx);
        } else if (parsed.kind === "regression_curve") {
          const regCtx = Object.assign({}, evalCtx, {
            vars: Object.assign({}, evalCtx.vars, parsed.params),
          });
          const xVar = parsed.xVarName || "x1";
          const fn = (x) => M.evalNode(parsed.rhsAst, { [xVar]: x, x }, regCtx);
          this._drawExplicitY(ctx, Object.assign({}, item, { lineStyle: "solid", lineWidth: item.lineWidth || 2.5 }), fn, parsed, regCtx);
          if (item.showResiduals && parsed.residuals) {
            this._drawResiduals(ctx, item, parsed.residuals, pal);
          }
        } else if (parsed.kind === "point") {
          const val = M.evalNode(parsed.ast, {}, evalCtx);
          const pts = Array.isArray(val) ? val.filter((v) => v && v.__point) : (val && val.__point ? [val] : []);
          this._drawPointSet(ctx, item, pts, pal);
          if (pts.length === 1 && parsed.ast.type === "point") {
            this.draggablePoints.push({
              itemId: item.id, x: pts[0].x, y: pts[0].y,
              sx: this.xToScreen(pts[0].x), sy: this.yToScreen(pts[0].y),
              ast: parsed.ast,
            });
          }
        } else if (parsed.kind === "table") {
          this._drawPointSet(ctx, item, entry.points || [], pal);
        } else if (parsed.kind === "complex_point") {
          this._drawPointSet(ctx, item, entry.points || [], pal);
        }
      }

      // Pass 3: Key points of interest
      this.keyPoints = this._computeKeyPoints(explicitCurves);
      for (const kp of this.keyPoints) {
        const sx = this.xToScreen(kp.x), sy = this.yToScreen(kp.y);
        const isHover = this.hoverKeyPoint && this.hoverKeyPoint.key === kp.key;
        const isPinned = this.pinnedPoints.has(kp.key);
        ctx.beginPath(); ctx.arc(sx, sy, isHover || isPinned ? 6.2 : 4.6, 0, Math.PI * 2);
        ctx.fillStyle = isHover || isPinned ? pal.keyDotActive : pal.keyDot;
        ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = pal.bg; ctx.stroke();
        if (isPinned || isHover) {
          const tip = formatCoord(kp.x, kp.y);
          this._drawTooltip(ctx, sx, sy, tip, pal, isPinned ? kp.color : null);
        }
      }

      // Pass 4: Hover curve trace with crisp axis crosshairs
      if (this.hoverTrace && !this.hoverKeyPoint) {
        const ht = this.hoverTrace;
        const sx = this.xToScreen(ht.x), sy = this.yToScreen(ht.y);
        const ox = this.xToScreen(0), oy = this.yToScreen(0);
        ctx.save();
        ctx.strokeStyle = hexToRgba(ht.color, 0.42);
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy); ctx.lineTo(sx, Math.max(0, Math.min(this.height, oy)));
        ctx.moveTo(sx, sy); ctx.lineTo(Math.max(0, Math.min(this.width, ox)), sy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.beginPath(); ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = ht.color; ctx.fill();
        ctx.lineWidth = 2.2; ctx.strokeStyle = pal.bg; ctx.stroke();
        this._drawTooltip(ctx, sx, sy, formatCoord(ht.x, ht.y), pal, ht.color);
      }

      // Pass 4.5: Selected image outline + drag/resize/rotate handles (skipped in PNG export)
      this.imageHandles = [];
      if (!this._exporting && this.selectedImageId) {
        const selImg = this._lastImageItems.find((it) => it.id === this.selectedImageId);
        if (selImg) this._drawImageSelection(ctx, selImg);
      }

      // Pass 5: Box-zoom overlay (Shift+Drag)
      if (this.zoomBox) {
        const zb = this.zoomBox;
        const x = Math.min(zb.x1, zb.x2);
        const y = Math.min(zb.y1, zb.y2);
        const w = Math.abs(zb.x2 - zb.x1);
        const h = Math.abs(zb.y2 - zb.y1);
        ctx.save();
        ctx.fillStyle = "rgba(45, 112, 179, 0.14)";
        ctx.strokeStyle = "rgba(45, 112, 179, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      }

      ctx.restore();
      this._lastExplicitCurves = explicitCurves;
    }

    hitTestHover(sx, sy) {
      let bestKp = null, bestDist = 13;
      for (const kp of this.keyPoints) {
        const d = Math.hypot(this.xToScreen(kp.x) - sx, this.yToScreen(kp.y) - sy);
        if (d < bestDist) { bestDist = d; bestKp = kp; }
      }
      this.hoverKeyPoint = bestKp;
      if (bestKp) { this.hoverTrace = null; return { type: "keypoint", point: bestKp }; }

      const x = this.screenToX(sx);
      let bestCurve = null, bestCd = 16;
      for (const c of this._lastExplicitCurves || []) {
        const y = c.evalFn(x);
        if (!Number.isFinite(y)) continue;
        const d = Math.abs(this.yToScreen(y) - sy);
        if (d < bestCd) { bestCd = d; bestCurve = { itemId: c.id, x, y, color: c.color }; }
      }
      this.hoverTrace = bestCurve;
      return bestCurve ? { type: "trace", trace: bestCurve } : null;
    }

    exportPNG(scene) {
      if (scene) {
        this._exporting = true;
        this.render(scene);
        const url = this.canvas.toDataURL("image/png");
        this._exporting = false;
        this.render(scene);
        return url;
      }
      return this.canvas.toDataURL("image/png");
    }
  }

  global.GraphRenderer = GraphRenderer;
})(window);
