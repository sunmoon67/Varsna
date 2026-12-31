/*
 * Offline Graphing Calculator — Application Controller
 * Connects MathEngine, GraphRenderer, expression sidebar, sliders & animation,
 * tables, folders, notes, keypad, presets, undo/redo, JSON save/load & PNG export.
 */
(function () {
  "use strict";

  const M = window.MathEngine;
  const GraphRenderer = window.GraphRenderer;

  const COLORS = [
    "#c74440", "#2d70b3", "#388c46", "#6042a6", "#fa7e19", "#000000",
    "#0e9aa7", "#d63384", "#eab308", "#16a34a", "#6366f1", "#64748b",
  ];

  const STORAGE_KEY = "offline_graph_calc_state_v1";

  const PRESETS = [
    {
      title: "Regression & Residuals",
      viewport: { xMin: -1, xMax: 10, yMin: -3, yMax: 15 },
      items: [
        { type: "note", text: "Pick any regression model below the table (Linear, Quad, Cubic, Exp, Power, Log, Sine) & toggle Residuals!" },
        {
          type: "table",
          xCol: "x1",
          yCol: "y1",
          color: "#2d70b3",
          showStats: true,
          rows: [
            { x: "1", y: "2.2" },
            { x: "2", y: "3.9" },
            { x: "3", y: "5.1" },
            { x: "4", y: "6.8" },
            { x: "5", y: "8.9" },
            { x: "6", y: "9.8" },
            { x: "7", y: "12.4" },
          ],
        },
        { type: "expr", expr: "y1 ~ m*x1 + b", color: "#c74440", showResiduals: true },
      ],
    },
    {
      title: "Visual Definite Integral",
      viewport: { xMin: -2, xMax: 7.5, yMin: -2.2, yMax: 2.2 },
      piStep: true,
      items: [
        { type: "note", text: "Drag or animate sliders a & b to watch the signed area update live." },
        { type: "expr", expr: "a = 0", color: "#2d70b3", slider: { min: -2, max: 6.28, step: 0.05 } },
        { type: "expr", expr: "b = 3.14", color: "#388c46", slider: { min: -2, max: 6.28, step: 0.05 } },
        { type: "expr", expr: "y = sin(x)", color: "#6042a6" },
        { type: "expr", expr: "int(sin(x), a, b)", color: "#2d70b3" },
      ],
    },
    {
      title: "Normal Distribution & P-Value",
      viewport: { xMin: -4.5, xMax: 4.5, yMin: -0.1, yMax: 0.5 },
      items: [
        { type: "note", text: "68-95-99.7 rule! Change the interval bounds to shade any probability." },
        { type: "expr", expr: "a = -1", color: "#2d70b3", slider: { min: -4, max: 4, step: 0.1 } },
        { type: "expr", expr: "b = 1", color: "#2d70b3", slider: { min: -4, max: 4, step: 0.1 } },
        { type: "expr", expr: "normaldist(0, 1, a, b)", color: "#2d70b3" },
      ],
    },
    {
      title: "Histogram & Boxplot",
      viewport: { xMin: 0, xMax: 12, yMin: -1, yMax: 8 },
      items: [
        { type: "expr", expr: "D = [2, 3, 3, 4, 5, 5, 5, 6, 6, 7, 7, 8, 9, 10]", color: "#6042a6" },
        { type: "expr", expr: "histogram(D, 1)", color: "#2d70b3" },
        { type: "expr", expr: "boxplot(D, 5.2, 1.1)", color: "#c74440" },
        { type: "expr", expr: "dotplot(D, 1)", color: "#388c46" },
      ],
    },
    {
      title: "Derivative & Tangent Line",
      viewport: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
      items: [
        { type: "expr", expr: "f(x) = x^3/3 - x", color: "#2d70b3" },
        { type: "expr", expr: "f'(x)", color: "#388c46", lineStyle: "dashed" },
        { type: "expr", expr: "a = 1.2", color: "#c74440", slider: { min: -3, max: 3, step: 0.05 } },
        { type: "expr", expr: "(a, f(a))", color: "#c74440", showLabel: true },
        { type: "expr", expr: "y = f'(a)(x - a) + f(a)", color: "#fa7e19", lineWidth: 2.4 },
      ],
    },
    {
      title: "Heart Curve (Implicit)",
      viewport: { xMin: -2.5, xMax: 2.5, yMin: -2, yMax: 2.2 },
      items: [
        { type: "note", text: "Classic algebraic heart curve rendered via Marching Squares." },
        { type: "expr", expr: "(x^2 + y^2 - 1)^3 - x^2 y^3 = 0", color: "#d63384", lineWidth: 3 },
        { type: "expr", expr: "(x^2 + y^2 - 1)^3 - x^2 y^3 <= 0", color: "#c74440", opacity: 0.6 },
      ],
    },
    {
      title: "Polar Rose & Lissajous",
      viewport: { xMin: -5, xMax: 5, yMin: -4, yMax: 4 },
      polarGrid: true,
      items: [
        { type: "expr", expr: "k = 4", color: "#6042a6", slider: { min: 1, max: 9, step: 1 } },
        { type: "expr", expr: "r = 3cos(k*theta)", color: "#6042a6", tMin: 0, tMax: Math.PI * 2 },
        { type: "expr", expr: "(2.2sin(3t), 2.2cos(2t))", color: "#0e9aa7", tMin: 0, tMax: Math.PI * 2, lineStyle: "dashed" },
      ],
    },
    {
      title: "Fourier Square Wave",
      viewport: { xMin: -6.5, xMax: 6.5, yMin: -2.5, yMax: 2.5 },
      piStep: true,
      items: [
        { type: "note", text: "Drag or play N to watch harmonics converge to a square wave!" },
        { type: "expr", expr: "N = 5", color: "#2d70b3", slider: { min: 0, max: 20, step: 1 } },
        { type: "expr", expr: "y = (4/pi)*sum(k=0, N, sin((2k+1)x)/(2k+1))", color: "#2d70b3", lineWidth: 2.8 },
        { type: "expr", expr: "y = sign(sin(x))", color: "#c74440", lineStyle: "dotted" },
      ],
    },
    {
      title: "Inequality Art",
      viewport: { xMin: -6, xMax: 6, yMin: -4.5, yMax: 4.5 },
      items: [
        { type: "expr", expr: "x^2 + y^2 <= 16", color: "#2d70b3" },
        { type: "expr", expr: "sin(x) < y < cos(x)", color: "#fa7e19" },
        { type: "expr", expr: "y = |x| - 2 {-3 <= x <= 3}", color: "#388c46", lineWidth: 3 },
      ],
    },
    {
      title: "Blank Graph",
      viewport: { xMin: -10, xMax: 10, yMin: -7, yMax: 7 },
      items: [{ type: "expr", expr: "" }],
    },
  ];

  const KEYPAD_TABS = {
    main: [
      { label: "x", ins: "x" }, { label: "y", ins: "y" }, { label: "θ", ins: "θ" }, { label: "t", ins: "t" }, { label: "π", ins: "π" }, { label: "e", ins: "e" },
      { label: "a²", ins: "^2" }, { label: "aᵇ", ins: "^" }, { label: "aₓ", ins: "_" }, { label: "√", ins: "sqrt(" }, { label: "|a|", ins: "|", pair: "|" }, { label: "~", ins: " ~ ", cls: "kp-op" },
      { label: "7", ins: "7" }, { label: "8", ins: "8" }, { label: "9", ins: "9" }, { label: "÷", ins: "/", cls: "kp-op" }, { label: "<", ins: "<", cls: "kp-op" }, { label: "≤", ins: "≤", cls: "kp-op" },
      { label: "4", ins: "4" }, { label: "5", ins: "5" }, { label: "6", ins: "6" }, { label: "×", ins: "*", cls: "kp-op" }, { label: ">", ins: ">", cls: "kp-op" }, { label: "≥", ins: "≥", cls: "kp-op" },
      { label: "1", ins: "1" }, { label: "2", ins: "2" }, { label: "3", ins: "3" }, { label: "−", ins: "-", cls: "kp-op" }, { label: "=", ins: "=", cls: "kp-op" }, { label: "(", ins: "(" },
      { label: "0", ins: "0" }, { label: ".", ins: "." }, { label: ",", ins: ", " }, { label: "+", ins: "+", cls: "kp-op" }, { label: "⌫", action: "backspace" }, { label: "↵", action: "enter", cls: "kp-accent" },
    ],
    trig: [
      { label: "sin", ins: "sin(" }, { label: "cos", ins: "cos(" }, { label: "tan", ins: "tan(" }, { label: "csc", ins: "csc(" }, { label: "sec", ins: "sec(" }, { label: "cot", ins: "cot(" },
      { label: "sin⁻¹", ins: "asin(" }, { label: "cos⁻¹", ins: "acos(" }, { label: "tan⁻¹", ins: "atan(" }, { label: "csc⁻¹", ins: "acsc(" }, { label: "sec⁻¹", ins: "asec(" }, { label: "cot⁻¹", ins: "acot(" },
      { label: "sinh", ins: "sinh(" }, { label: "cosh", ins: "cosh(" }, { label: "tanh", ins: "tanh(" }, { label: "csch", ins: "csch(" }, { label: "sech", ins: "sech(" }, { label: "coth", ins: "coth(" },
      { label: "asinh", ins: "asinh(" }, { label: "acosh", ins: "acosh(" }, { label: "atanh", ins: "atanh(" }, { label: "atan2", ins: "atan2(" }, { label: "deg°", ins: "°" }, { label: "π", ins: "π" },
    ],
    stats: [
      { label: "hist", ins: "histogram(" }, { label: "box", ins: "boxplot(" }, { label: "dot", ins: "dotplot(" }, { label: "mean", ins: "mean(" }, { label: "median", ins: "median(" }, { label: "stdev", ins: "stdev(" },
      { label: "stdevp", ins: "stdevp(" }, { label: "var", ins: "var(" }, { label: "IQR", ins: "iqr(" }, { label: "MAD", ins: "mad(" }, { label: "quant", ins: "quantile(" }, { label: "total", ins: "total(" },
      { label: "min", ins: "min(" }, { label: "max", ins: "max(" }, { label: "corr", ins: "corr(" }, { label: "cov", ins: "cov(" }, { label: "sort", ins: "sort(" }, { label: "unique", ins: "unique(" },
      { label: "reverse", ins: "reverse(" }, { label: "cumsum", ins: "cumsum(" }, { label: "join", ins: "join(" }, { label: "len", ins: "length(" }, { label: "[1…5]", ins: "[1...5]" }, { label: "{ : }", ins: "{x<0: -x, x}" },
    ],
    dist: [
      { label: "normal", ins: "normaldist(0, 1, -1, 1)" }, { label: "nPDF", ins: "normalpdf(" }, { label: "nCDF", ins: "normalcdf(" }, { label: "invN", ins: "invnorm(" }, { label: "zscore", ins: "zscore(" }, { label: "erf", ins: "erf(" },
      { label: "t-dist", ins: "tdist(10, -2, 2)" }, { label: "tPDF", ins: "tpdf(" }, { label: "tCDF", ins: "tcdf(" }, { label: "invT", ins: "invt(" }, { label: "χ²dist", ins: "chi2dist(4, 0, 9.49)" }, { label: "χ²CDF", ins: "chi2cdf(" },
      { label: "binom", ins: "binomialdist(10, 0.5, 4, 7)" }, { label: "bPDF", ins: "binomialpdf(" }, { label: "bCDF", ins: "binomialcdf(" }, { label: "poisson", ins: "poissondist(4, 2, 6)" }, { label: "unif", ins: "uniformdist(0, 10, 2, 6)" }, { label: "expdist", ins: "expdist(1, 0, 2)" },
      { label: "zTest", ins: "ztest(xbar, mu0, sigma, n)" }, { label: "tTest", ins: "ttest(" }, { label: "zInt", ins: "zinterval(xbar, sigma, n, 0.95)" }, { label: "tInt", ins: "tinterval(" }, { label: "1PropZ", ins: "propztest(x, n, p0)" }, { label: "χ²GOF", ins: "chi2gof(obs, exp)" },
    ],
    matrix: [
      { label: "[[…]]", ins: "[[1, 2], [3, 4]]" }, { label: "matrix", ins: "matrix(" }, { label: "I(n)", ins: "identity(3)" }, { label: "det", ins: "det(" }, { label: "inv", ins: "inv(" }, { label: "Aᵀ", ins: "transpose(" },
      { label: "rref", ins: "rref(" }, { label: "trace", ins: "trace(" }, { label: "dims", ins: "dims(" }, { label: "dot", ins: "dot(" }, { label: "cross", ins: "cross(" }, { label: "A⁻¹", ins: "^-1" },
    ],
    geom: [
      { label: "dist", ins: "distance((0,0), (3,4))" }, { label: "midpt", ins: "midpoint((0,0), (4,2))" }, { label: "slope", ins: "slope((0,0), (2,4))" }, { label: "angle", ins: "angle((1,0), (0,0), (0,1))" }, { label: "poly", ins: "polygon((0,0), (3,0), (1,3))" }, { label: "seg", ins: "segment((0,0), (3,2))" },
      { label: "circle", ins: "circle((0,0), 3)" }, { label: "vec", ins: "vector((0,0), (3,2))" }, { label: "gcd", ins: "gcd(" }, { label: "lcm", ins: "lcm(" }, { label: "mod", ins: "mod(" }, { label: "n!", ins: "!" },
      { label: "nCr", ins: "nCr(" }, { label: "nPr", ins: "nPr(" }, { label: "prime?", ins: "isprime(" }, { label: "factors", ins: "factors(" }, { label: "pfact", ins: "primefactors(" }, { label: "floor", ins: "floor(" },
      { label: "ceil", ins: "ceil(" }, { label: "round", ins: "round(" }, { label: "ln", ins: "ln(" }, { label: "log", ins: "log(" }, { label: "log₂", ins: "log2(" }, { label: "exp", ins: "exp(" },
    ],
    calc: [
      { label: "d/dx", ins: "deriv(" }, { label: "f'(x)", ins: "f'(x)" }, { label: "∫ Area", ins: "int(sin(x), 0, pi)" }, { label: "∑", ins: "sum(k=1, 10, " }, { label: "∏", ins: "prod(k=1, 5, " }, { label: "∞", ins: "inf" },
      { label: "ln", ins: "ln(" }, { label: "exp", ins: "exp(" }, { label: "√", ins: "sqrt(" }, { label: "∛", ins: "cbrt(" }, { label: "abs", ins: "abs(" }, { label: "sign", ins: "sign(" },
    ],
  };

  // ── DOM References ───────────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const canvas = $("graph-canvas");
  const renderer = new GraphRenderer(canvas);
  renderer.onImageLoad = () => requestDraw();
  const exprListEl = $("expression-list");
  const sidebarEl = $("sidebar");
  const graphPaneEl = $("graph-pane");
  const graphTitleEl = $("graph-title");
  const angleIndicatorEl = $("angle-indicator");

  // ── State ────────────────────────────────────────────────────────────────
  let nextId = 1;
  let colorCursor = 0;
  let angleMode = "rad";
  let theme = "light";
  let focusedItemId = null;
  let focusedSubInputEl = null;
  const editorsById = new Map();
  let activeStyleItemId = null;
  let tableCounter = 1;
  let activeKeypadTab = "main";

  let items = [];
  let evalCache = { renderItems: [], evalCtx: { vars: {}, funcs: {}, angleMode: "rad" }, byId: {} };

  let undoStack = [];
  let redoStack = [];
  let animRaf = null;
  let lastAnimTime = 0;

  // ── Test Lockdown State (persisted across page refreshes!) ───────────────
  const STUDENT_LOCK_KEY = "varsna_student_session_v1";
  const OfflineExam = window.OfflineExam || null;
  const roomChannel = OfflineExam ? OfflineExam.createRoomChannel() : null;
  let lastReceipt = null;

  const lockdown = {
    active: false,
    mode: "standalone", // "standalone" | "offline" | "teacher"
    studentName: "",
    studentId: "",
    examCode: "",
    localPin: "",
    serverUrl: "",
    joinCode: "",
    unlockSalt: "",
    unlockTag: "",
    startTime: 0,
    focusLostCount: 0,
    violationLog: [],
    failedUnlocks: 0,
    unlockLockedUntil: 0,
    restrictions: { regression: false, calculus: false, dist: false },
    timerHandle: null,
    heartbeatHandle: null,
  };

  if (roomChannel) {
    roomChannel.onmessage = (ev) => {
      const msg = ev.data || {};
      if (!lockdown.active) return;
      const matchesTarget = msg.target === "ALL" || msg.target === lockdown.studentId;
      const matchesRoom =
        (lockdown.examCode && msg.examCode === lockdown.examCode) ||
        (lockdown.joinCode && msg.joinCode === lockdown.joinCode);
      if (!matchesTarget || !matchesRoom) return;
      if (msg.type === "message" && msg.message) {
        alert(`Message from teacher: ${msg.message}`);
      } else if (msg.type === "unlock") {
        deactivateLockdown("Teacher remote unlock");
      }
    };
  }

  function persistStudentLockdown() {
    try {
      if (!lockdown.active) {
        localStorage.removeItem(STUDENT_LOCK_KEY);
        return;
      }
      localStorage.setItem(STUDENT_LOCK_KEY, JSON.stringify({
        active: true,
        mode: lockdown.mode,
        studentName: lockdown.studentName,
        studentId: lockdown.studentId,
        examCode: lockdown.examCode,
        localPin: lockdown.localPin,
        serverUrl: lockdown.serverUrl,
        joinCode: lockdown.joinCode,
        unlockSalt: lockdown.unlockSalt,
        unlockTag: lockdown.unlockTag,
        startTime: lockdown.startTime,
        focusLostCount: lockdown.focusLostCount,
        violationLog: lockdown.violationLog,
        failedUnlocks: lockdown.failedUnlocks,
        unlockLockedUntil: lockdown.unlockLockedUntil,
        restrictions: lockdown.restrictions,
        hasEntered: true,
      }));
    } catch (_) {}
  }

  function showLockShield(title, msg) {
    if (!lockdown.active) return;
    $("shield-title").textContent = title;
    $("shield-msg").textContent = msg;
    $("shield-count").textContent = `Violations recorded: ${lockdown.focusLostCount}`;
    $("lockdown-shield").classList.remove("hidden");
  }

  function hideLockShield() {
    $("lockdown-shield").classList.add("hidden");
  }

  async function enterBrowserFullscreen() {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
      } catch (_) {}
    }
    if (navigator.keyboard && navigator.keyboard.lock) {
      try { await navigator.keyboard.lock(["Escape"]); } catch (_) {}
    }
  }

  function formatElapsed(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function showTurnInReceipt(receipt) {
    lastReceipt = receipt;
    const dur = formatElapsed((receipt.endedAt || Date.now()) - (receipt.startedAt || Date.now()));
    const restText = OfflineExam ? OfflineExam.formatRestrictions(receipt.restrictions) : "None";
    const logHtml = (receipt.violationLog || []).length
      ? `<ul class="receipt-log">${receipt.violationLog.map((v) => `<li><code>${escHtml(v.elapsed)}</code> — ${escHtml(v.reason)}</li>`).join("")}</ul>`
      : `<div style="color:var(--text-muted);font-size:12px;margin-top:4px;">No violations recorded.</div>`;
    $("receipt-body").innerHTML = `
      <div class="receipt-row"><span>Student</span><strong>${escHtml(receipt.studentName)}</strong></div>
      <div class="receipt-row"><span>Session / Code</span><code>${escHtml(receipt.examCode || "Local PIN")}</code></div>
      <div class="receipt-row"><span>Mode</span><span>${escHtml(receipt.mode === "offline" ? "Offline Exam" : receipt.mode === "teacher" ? "Live Classroom" : "Local PIN")}</span></div>
      <div class="receipt-row"><span>Duration</span><strong>${dur}</strong></div>
      <div class="receipt-row"><span>Expressions</span><strong>${receipt.exprCount}</strong></div>
      <div class="receipt-row"><span>Restrictions</span><span>${escHtml(restText)}</span></div>
      <div class="receipt-row"><span>Violations</span><strong style="color:${receipt.violationsCount > 0 ? "#ef4444" : "#22c55e"};">${receipt.violationsCount}</strong></div>
      <div class="receipt-row"><span>Verification Checksum</span><span class="receipt-checksum">${escHtml(receipt.checksum || "—")}</span></div>
      <div style="margin-top:8px;font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);">Violation Log</div>
      ${logHtml}
    `;
    $("receipt-modal").classList.remove("hidden");
  }

  function broadcastLocalHeartbeat(eventLabel = "") {
    if (!roomChannel || !lockdown.active) return;
    try {
      const exprCount = items.filter((it) => it.type === "expr" && it.expr.trim()).length;
      roomChannel.postMessage({
        type: "heartbeat",
        studentId: lockdown.studentId || "local_tab",
        examCode: lockdown.examCode || "",
        joinCode: lockdown.joinCode || "",
        standalone: lockdown.mode === "standalone",
        name: lockdown.studentName,
        startTime: lockdown.startTime,
        exprCount,
        focusLost: lockdown.focusLostCount,
        focused: document.hasFocus() && !document.hidden,
        event: eventLabel || "",
      });
    } catch (_) {}
  }

  function activateLockdown(cfg, fromRefresh = false) {
    const mode = cfg.mode === "teacher" ? "teacher" : cfg.mode === "offline" ? "offline" : "standalone";
    lockdown.active = true;
    lockdown.mode = mode;
    lockdown.studentName = String(cfg.studentName || "Student");
    lockdown.studentId = String(cfg.studentId || ("off_" + Math.random().toString(36).slice(2, 10)));
    lockdown.examCode = mode === "offline" ? String(cfg.examCode || "") : "";
    lockdown.localPin = mode === "standalone" ? String(cfg.localPin || "").trim() : "";
    lockdown.serverUrl = mode === "teacher" ? String(cfg.serverUrl || location.origin).replace(/\/+$/, "") : "";
    lockdown.joinCode = mode === "teacher" ? String(cfg.joinCode || "") : "";
    lockdown.unlockSalt = String(cfg.unlockSalt || "");
    lockdown.unlockTag = String(cfg.unlockTag || "");
    lockdown.startTime = cfg.startTime || Date.now();
    lockdown.focusLostCount = cfg.focusLostCount || 0;
    lockdown.violationLog = Array.isArray(cfg.violationLog) ? cfg.violationLog : [];
    lockdown.failedUnlocks = cfg.failedUnlocks || 0;
    lockdown.unlockLockedUntil = cfg.unlockLockedUntil || 0;
    lockdown.restrictions = Object.assign({ regression: false, calculus: false, dist: false }, cfg.restrictions || {});

    $("lockdown-banner").classList.remove("hidden");
    $("lock-student-label").textContent = lockdown.studentName ? `• ${lockdown.studentName}` : "";
    $("lock-warnings").textContent = lockdown.focusLostCount > 0 ? `Violations: ${lockdown.focusLostCount}` : "";
    $("lock-conn").textContent =
      mode === "teacher" ? "Connecting…" :
      mode === "offline" ? `Offline Exam (${lockdown.examCode})` :
      "Local PIN (Offline)";
    document.querySelector(".topbar").style.visibility = "hidden";
    $("lock-timer").textContent = formatElapsed(Date.now() - lockdown.startTime);
    persistStudentLockdown();

    recomputeAll();
    renderExpressionList();
    requestDraw();

    if (fromRefresh) {
      showLockShield(
        "Test Lockdown Active",
        "Your session was restored. Click below to enter fullscreen and continue your test."
      );
      if (lockdown.mode === "teacher") sendHeartbeat("Refreshed / Re-entered");
      else broadcastLocalHeartbeat("Refreshed / Re-entered");
    } else {
      enterBrowserFullscreen().then(() => {
        if (!document.fullscreenElement) {
          showLockShield(
            "Enter Fullscreen to Start",
            "Click below to lock into fullscreen mode and begin your test."
          );
        }
      });
    }

    if (lockdown.timerHandle) clearInterval(lockdown.timerHandle);
    lockdown.timerHandle = setInterval(() => {
      $("lock-timer").textContent = formatElapsed(Date.now() - lockdown.startTime);
    }, 1000);

    if (lockdown.heartbeatHandle) clearInterval(lockdown.heartbeatHandle);
    if (lockdown.mode === "teacher") {
      sendHeartbeat(fromRefresh ? "Refreshed page" : "Joined test");
      lockdown.heartbeatHandle = setInterval(() => sendHeartbeat(), 2500);
    } else {
      broadcastLocalHeartbeat(fromRefresh ? "Refreshed page" : "Joined offline exam");
      lockdown.heartbeatHandle = setInterval(() => broadcastLocalHeartbeat(), 2000);
    }
  }

  function deactivateLockdown(reason = "Unlocked") {
    const exprCount = items.filter((it) => it.type === "expr" && it.expr.trim()).length;
    const receipt = {
      studentName: lockdown.studentName || "Student",
      mode: lockdown.mode,
      examCode: lockdown.examCode || lockdown.joinCode || "Local PIN",
      startedAt: lockdown.startTime,
      endedAt: Date.now(),
      exprCount,
      violationsCount: lockdown.focusLostCount,
      violationLog: lockdown.violationLog.slice(),
      restrictions: Object.assign({}, lockdown.restrictions),
      exitReason: reason,
    };
    if (OfflineExam) receipt.checksum = OfflineExam.generateReceiptChecksum(receipt);

    if (roomChannel) {
      try {
        roomChannel.postMessage({
          type: "exit",
          studentId: lockdown.studentId,
          examCode: lockdown.examCode,
          joinCode: lockdown.joinCode,
          event: reason,
        });
      } catch (_) {}
    }

    if (lockdown.mode === "teacher" && lockdown.serverUrl && lockdown.studentId) {
      fetch(`${lockdown.serverUrl}/api/student/exit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: lockdown.studentId, joinCode: lockdown.joinCode }),
      }).catch(() => {});
    }
    lockdown.active = false;
    lockdown.restrictions = { regression: false, calculus: false, dist: false };
    persistStudentLockdown();
    if (lockdown.timerHandle) { clearInterval(lockdown.timerHandle); lockdown.timerHandle = null; }
    if (lockdown.heartbeatHandle) { clearInterval(lockdown.heartbeatHandle); lockdown.heartbeatHandle = null; }
    $("lockdown-banner").classList.add("hidden");
    $("unlock-modal").classList.add("hidden");
    hideLockShield();
    document.querySelector(".topbar").style.visibility = "visible";
    if (navigator.keyboard && navigator.keyboard.unlock) {
      try { navigator.keyboard.unlock(); } catch (_) {}
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    recomputeAll();
    renderExpressionList();
    requestDraw();
    showTurnInReceipt(receipt);
  }

  async function sendHeartbeat(eventLabel = "") {
    if (!lockdown.active || lockdown.mode !== "teacher") return;
    broadcastLocalHeartbeat(eventLabel);
    try {
      const exprCount = items.filter((it) => it.type === "expr" && it.expr.trim()).length;
      const payload = {
        studentId: lockdown.studentId,
        joinCode: lockdown.joinCode,
        name: lockdown.studentName,
        exprCount,
        focusLost: lockdown.focusLostCount,
        focused: document.hasFocus() && !document.hidden,
      };
      if (eventLabel) payload.event = eventLabel;
      const res = await fetch(`${lockdown.serverUrl}/api/heartbeat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 404) {
        $("lock-conn").textContent = "○ Session ended on server";
        return;
      }
      const data = await res.json();
      $("lock-conn").textContent = "● Connected";
      if (data.message) {
        alert(`Message from teacher: ${data.message}`);
      }
      if (data.unlock) {
        deactivateLockdown("Teacher remote unlock");
      }
    } catch (_) {
      $("lock-conn").textContent = "○ Offline (Unlock Code still works)";
    }
  }

  function recordViolation(reason, title, msg) {
    if (!lockdown.active) return;
    lockdown.focusLostCount++;
    lockdown.violationLog.push({
      time: new Date().toISOString(),
      elapsed: formatElapsed(Date.now() - lockdown.startTime),
      reason,
    });
    $("lock-warnings").textContent = `Violations: ${lockdown.focusLostCount}`;
    persistStudentLockdown();
    showLockShield(title, msg);
    if (lockdown.mode === "teacher") sendHeartbeat(reason);
    else broadcastLocalHeartbeat(reason);
  }

  let hasUnsavedChanges = false;
  let savedViaButton = false;

  function hasAnyGraphContent() {
    return items.some((it) => {
      if (it.type === "expr") return Boolean((it.expr && it.expr.trim()) || (it.mathTree && it.mathTree.length > 0));
      if (it.type === "note") return Boolean(it.text && it.text.trim());
      if (it.type === "table") return Boolean(it.rows && it.rows.some((r) => String(r.x).trim() || String(r.y).trim()));
      if (it.type === "image") return Boolean(it.src);
      if (it.type === "folder") return true;
      return false;
    });
  }

  window.addEventListener("beforeunload", (e) => {
    if (lockdown.active) {
      persistStudentLockdown();
      e.preventDefault();
      return (e.returnValue = "Test Lockdown Mode is active. Teacher unlock code required.");
    }
    if (!savedViaButton && (hasUnsavedChanges || hasAnyGraphContent())) {
      e.preventDefault();
      return (e.returnValue = "Changes you made may not be saved.");
    }
  });

  window.addEventListener("contextmenu", (e) => {
    if (lockdown.active) e.preventDefault();
  });

  document.addEventListener("keydown", (e) => {
    if (!lockdown.active) return;
    const isReload = (e.key === "F5") || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "r");
    if (isReload) {
      e.preventDefault();
      recordViolation("Tried to refresh", "Refresh Blocked", "Refreshing is disabled during Test Lockdown Mode. Your teacher has been notified.");
    }
  }, true);

  document.addEventListener("fullscreenchange", () => {
    if (!lockdown.active) return;
    if (!document.fullscreenElement) {
      recordViolation("Exited fullscreen", "Fullscreen Exited!", "You left fullscreen mode during the test. Your teacher has been notified.");
    } else if (document.hasFocus()) {
      hideLockShield();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!lockdown.active) return;
    if (document.hidden) {
      recordViolation("Switched tab", "Tab Switch Detected!", "Switching tabs or windows is not allowed during the test. Your teacher has been notified.");
    }
  });

  window.addEventListener("blur", () => {
    if (!lockdown.active) return;
    // Ignore blur caused by opening alert/confirm dialogs
    if (!$("unlock-modal").classList.contains("hidden")) return;
    recordViolation("Left window", "Focus Lost!", "You clicked outside the test window. Your teacher has been notified.");
  });

  $("btn-shield-resume").onclick = async () => {
    await enterBrowserFullscreen();
    hideLockShield();
    if (lockdown.mode === "teacher") sendHeartbeat("Returned to test");
  };
  $("btn-shield-unlock").onclick = () => {
    $("unlock-error").textContent = "";
    $("unlock-code-input").value = "";
    $("unlock-modal").classList.remove("hidden");
    $("unlock-code-input").focus();
  };

  // Expose check for native macOS app close/quit interception
  window.__varsnaIsLocked = () => lockdown.active;
  window.__varsnaPromptUnlock = () => {
    if (!lockdown.active) return;
    $("unlock-error").textContent = "";
    $("unlock-code-input").value = "";
    $("unlock-modal").classList.remove("hidden");
    $("unlock-code-input").focus();
  };

  // Wire Test Mode setup & unlock modal
  $("btn-test-mode").onclick = () => {
    $("test-setup-error").textContent = "";
    const urlInput = $("test-server-url");
    try {
      const remembered = localStorage.getItem("offline_graph_server_url");
      if (location.protocol.startsWith("http")) {
        urlInput.value = location.origin;
      } else if (remembered) {
        urlInput.value = remembered;
      }
    } catch (_) {}
    syncTestModeFields();
    $("test-modal").classList.remove("hidden");
  };
  function syncTestModeFields() {
    const mode = $("test-mode-type").value;
    $("teacher-fields").classList.toggle("hidden", mode !== "teacher");
    $("field-local-pin").classList.toggle("hidden", mode !== "standalone");
    $("field-exam-code").classList.toggle("hidden", mode !== "offline");
  }
  $("test-mode-type").onchange = syncTestModeFields;
  $("btn-test-cancel").onclick = () => $("test-modal").classList.add("hidden");
  $("btn-test-start").onclick = async () => {
    const name = $("test-student-name").value.trim() || "Student";
    const mode = $("test-mode-type").value;
    const restrictions = {
      regression: $("rest-regression").checked,
      calculus: $("rest-calculus").checked,
      dist: $("rest-dist").checked,
    };

    if (mode === "offline") {
      const rawCode = $("test-exam-code").value.trim();
      const parsed = OfflineExam ? OfflineExam.parseExamCode(rawCode) : null;
      if (!parsed) {
        $("test-setup-error").textContent = "Enter a valid Offline Exam Code (e.g. VRS-0K9PR-A4F81C).";
        return;
      }
      $("test-modal").classList.add("hidden");
      activateLockdown({
        mode: "offline",
        studentName: name,
        examCode: parsed.normalized,
        restrictions: parsed.restrictions,
        violationLog: [],
      });
    } else if (mode === "standalone") {
      const pin = $("test-local-pin").value.trim();
      if (!pin) { $("test-setup-error").textContent = "Please set a Teacher Unlock Code."; return; }
      $("test-modal").classList.add("hidden");
      activateLockdown({ mode: "standalone", studentName: name, localPin: pin, restrictions, violationLog: [] });
    } else {
      let serverUrl = $("test-server-url").value.trim().replace(/\/+(teacher|student)\/?$/i, "").replace(/\/+$/, "");
      if (serverUrl && !/^https?:\/\//i.test(serverUrl)) {
        serverUrl = `https://${serverUrl}`;
        $("test-server-url").value = serverUrl;
      }
      const joinCode = $("test-join-code").value.trim();
      if (!serverUrl || !joinCode) {
        $("test-setup-error").textContent = "Enter both Teacher Server URL and Join Code.";
        return;
      }
      try {
        try { localStorage.setItem("offline_graph_server_url", serverUrl); } catch (_) {}
        const res = await fetch(`${serverUrl}/api/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, joinCode }),
        });
        const data = await res.json();
        if (!res.ok || !data.studentId) {
          $("test-setup-error").textContent = data.error || "Could not join session.";
          return;
        }
        $("test-modal").classList.add("hidden");
        activateLockdown({
          mode: "teacher",
          studentName: name,
          studentId: data.studentId,
          serverUrl,
          joinCode,
          unlockSalt: data.unlockSalt || "",
          unlockTag: data.unlockTag || "",
          restrictions: Object.assign(restrictions, data.restrictions || {}),
          violationLog: [],
        });
      } catch (err) {
        $("test-setup-error").textContent = `Cannot reach ${serverUrl} — use Offline Exam Code (VRS-…) to test offline.`;
      }
    }
  };

  function handleFailedUnlockAttempt(msg) {
    lockdown.failedUnlocks = (lockdown.failedUnlocks || 0) + 1;
    if (lockdown.failedUnlocks >= 8) {
      lockdown.unlockLockedUntil = Date.now() + 30000;
      lockdown.failedUnlocks = 0;
      $("unlock-error").textContent = "Too many attempts. Locked for 30s.";
    } else {
      $("unlock-error").textContent = msg;
    }
    persistStudentLockdown();
  }

  $("btn-unlock-open").onclick = window.__varsnaPromptUnlock;
  $("btn-unlock-cancel").onclick = () => $("unlock-modal").classList.add("hidden");
  $("unlock-code-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("btn-unlock-confirm").click();
  });
  $("btn-unlock-confirm").onclick = async () => {
    const code = $("unlock-code-input").value.trim();
    if (!code) { $("unlock-error").textContent = "Enter the unlock code."; return; }
    if (lockdown.unlockLockedUntil && Date.now() < lockdown.unlockLockedUntil) {
      const wait = Math.ceil((lockdown.unlockLockedUntil - Date.now()) / 1000);
      $("unlock-error").textContent = `Too many attempts. Try again in ${wait}s.`;
      return;
    }
    if (lockdown.mode === "offline") {
      if (OfflineExam && OfflineExam.verifyUnlock(lockdown.examCode, code)) {
        deactivateLockdown("Unlocked (offline code)");
      } else {
        handleFailedUnlockAttempt("Incorrect teacher unlock code.");
      }
      return;
    }
    if (lockdown.mode === "standalone" || !lockdown.serverUrl || !lockdown.studentId) {
      if (lockdown.localPin && code === String(lockdown.localPin).trim()) {
        deactivateLockdown("Unlocked (local PIN)");
      } else {
        handleFailedUnlockAttempt("Incorrect Local PIN.");
      }
      return;
    }
    try {
      const res = await fetch(`${lockdown.serverUrl}/api/verify-unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode: lockdown.joinCode, studentId: lockdown.studentId, unlockCode: code }),
      });
      if (res.status === 404) {
        deactivateLockdown("Unlocked (session expired)");
        return;
      }
      const data = await res.json();
      if (data.ok) {
        deactivateLockdown("Unlocked (code)");
      } else {
        $("unlock-error").textContent = data.error || "Incorrect teacher unlock code.";
      }
    } catch (_) {
      // Offline fallback for live sessions: verify against server-supplied salted SHA-256 tag!
      if (OfflineExam && lockdown.unlockSalt && lockdown.unlockTag) {
        if (OfflineExam.verifyServerTag(lockdown.unlockSalt, lockdown.unlockTag, code)) {
          deactivateLockdown("Unlocked offline (code)");
        } else {
          handleFailedUnlockAttempt("Incorrect teacher unlock code.");
        }
      } else {
        $("unlock-error").textContent = "Cannot reach teacher server right now. Reconnect to Wi-Fi and try again.";
      }
    }
  };

  // Turn-In Receipt modal buttons
  $("btn-receipt-close").onclick = () => $("receipt-modal").classList.add("hidden");
  $("btn-receipt-print").onclick = () => window.print();
  $("btn-receipt-dl").onclick = () => {
    if (!lastReceipt) return;
    const blob = new Blob([JSON.stringify(lastReceipt, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeName = (lastReceipt.studentName || "student").replace(/[^a-z0-9_-]/gi, "_");
    a.download = `varsna-receipt-${safeName}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  function pickColor() {
    const c = COLORS[colorCursor % COLORS.length];
    colorCursor++;
    return c;
  }

  function makeItem(spec = {}) {
    const type = spec.type || "expr";
    const id = spec.id || `item_${nextId++}`;
    if (type === "note") {
      return { id, type: "note", text: spec.text || "", folderId: spec.folderId || null };
    }
    if (type === "folder") {
      return { id, type: "folder", title: spec.title || "Folder", collapsed: Boolean(spec.collapsed), visible: spec.visible !== false };
    }
    if (type === "image") {
      return {
        id,
        type: "image",
        name: spec.name || "Image",
        src: spec.src || "",
        cx: Number.isFinite(Number(spec.cx)) ? Number(spec.cx) : 0,
        cy: Number.isFinite(Number(spec.cy)) ? Number(spec.cy) : 0,
        width: Number.isFinite(Number(spec.width)) && Number(spec.width) > 0 ? Number(spec.width) : 10,
        height: Number.isFinite(Number(spec.height)) && Number(spec.height) > 0 ? Number(spec.height) : 10,
        opacity: Number.isFinite(Number(spec.opacity)) ? Math.max(0, Math.min(1, Number(spec.opacity))) : 1,
        angle: Number.isFinite(Number(spec.angle)) ? Number(spec.angle) : 0,
        visible: spec.visible !== false,
        folderId: spec.folderId || null,
      };
    }
    if (type === "table") {
      // Pick the lowest unused table index (x1/y1 first!) so tables don't jump to x2/y2.
      const usedIdx = new Set(
        items.filter((it) => it.type === "table").map((it) => {
          const m = /(\d+)$/.exec(it.xCol || "");
          return m ? Number(m[1]) : 0;
        })
      );
      let idx = 1;
      while (usedIdx.has(idx)) idx++;
      return {
        id,
        type: "table",
        xCol: spec.xCol || `x${idx}`,
        yCol: spec.yCol || `y${idx}`,
        rows: spec.rows ? spec.rows.map((r) => ({ x: String(r.x), y: String(r.y) })) : [{ x: "", y: "" }, { x: "", y: "" }],
        color: spec.color || pickColor(),
        visible: spec.visible !== false,
        connectPoints: Boolean(spec.connectPoints),
        showLabel: Boolean(spec.showLabel),
        showStats: Boolean(spec.showStats),
        pointSize: spec.pointSize || 4.2,
        lineStyle: spec.lineStyle || "solid",
        lineWidth: spec.lineWidth || 2.5,
        opacity: spec.opacity ?? 0.92,
        tableRegression: spec.tableRegression || "",
        showResiduals: Boolean(spec.showResiduals),
        folderId: spec.folderId || null,
      };
    }
    return {
      id,
      type: "expr",
      expr: spec.expr || "",
      color: spec.color || pickColor(),
      visible: spec.visible !== false,
      lineStyle: spec.lineStyle || "solid",
      lineWidth: spec.lineWidth || 2.6,
      opacity: spec.opacity ?? 0.92,
      pointSize: spec.pointSize || 5.5,
      connectPoints: Boolean(spec.connectPoints),
      showLabel: Boolean(spec.showLabel),
      showResiduals: Boolean(spec.showResiduals),
      showFraction: Boolean(spec.showFraction),
      tMin: spec.tMin ?? 0,
      tMax: spec.tMax ?? Math.PI * 2,
      mathTree: spec.mathTree ? JSON.parse(JSON.stringify(spec.mathTree)) : null,
      integral: spec.integral ? Object.assign({ lo: "", hi: "", body: "", v: "x" }, spec.integral) : null,
      slider: spec.slider ? Object.assign({ min: -10, max: 10, step: 0.1, playing: false, dir: 1 }, spec.slider) : null,
      folderId: spec.folderId || null,
    };
  }

  function snapshot() {
    return JSON.stringify({
      title: graphTitleEl.value,
      theme,
      angleMode,
      viewport: renderer.viewport,
      options: renderer.options,
      items: items.map((it) => {
        const clone = JSON.parse(JSON.stringify(it));
        if (clone.slider) clone.slider.playing = false;
        return clone;
      }),
    });
  }

  function pushUndo() {
    const snap = snapshot();
    if (undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
    updateUndoRedoButtons();
  }

  function restoreSnapshot(snap) {
    const data = JSON.parse(snap);
    graphTitleEl.value = data.title || "Untitled Graph";
    setTheme(data.theme || "light", false);
    angleMode = data.angleMode || "rad";
    syncAngleUI();
    if (data.viewport) renderer.viewport = Object.assign({}, data.viewport);
    if (data.options) Object.assign(renderer.options, data.options);
    renderer.options.xLabel = "x";
    renderer.options.yLabel = "y";
    syncSettingsUI();
    items = (data.items || []).map(makeItem);
    if (!items.length) items.push(makeItem({ type: "expr", expr: "" }));
    recomputeAll();
    renderExpressionList();
    requestDraw();
    saveToStorage();
  }

  function updateUndoRedoButtons() {
    $("btn-undo").disabled = undoStack.length === 0;
    $("btn-redo").disabled = redoStack.length === 0;
  }

  function saveToStorage() {
    hasUnsavedChanges = true;
    savedViaButton = false;
    try {
      localStorage.setItem(STORAGE_KEY, snapshot());
    } catch (_) {}
  }

  // ── Compilation & Evaluation Pipeline ────────────────────────────────────
  function isFolderHidden(item) {
    if (!item.folderId) return false;
    const folder = items.find((f) => f.id === item.folderId);
    return folder ? !folder.visible : false;
  }

  function recomputeAll() {
    const vars = {};
    const funcs = {};
    const byId = {};
    const renderItems = [];

    // Pass 1: Gather table columns as numeric arrays so expressions/regressions can reference them.
    for (const item of items) {
      if (item.type === "image") {
        byId[item.id] = { kind: "image" };
        if (item.visible && !isFolderHidden(item) && item.src) {
          renderItems.push({ item, parsed: { kind: "image" } });
        }
        continue;
      }
      if (item.type !== "table") continue;
      const xs = [];
      const ys = [];
      const pts = [];
      for (const r of item.rows) {
        const xv = parseFloat(r.x);
        const yv = parseFloat(r.y);
        if (Number.isFinite(xv)) xs.push(xv);
        if (Number.isFinite(yv)) ys.push(yv);
        if (Number.isFinite(xv) && Number.isFinite(yv)) pts.push({ x: xv, y: yv });
      }
      vars[item.xCol] = xs;
      vars[item.yCol] = ys;
      byId[item.id] = { kind: "table", points: pts, tableReg: null };
      if (item.visible && !isFolderHidden(item)) {
        renderItems.push({ item, parsed: { kind: "table" }, points: pts });
      }
      // Compute embedded in-place table regression (blocked if teacher disables regressions in Test Mode).
      const regBlocked = lockdown.active && lockdown.restrictions.regression;
      if (item.tableRegression && pts.length >= 2 && !regBlocked) {
        try {
          const tempCtx = { vars: { [item.xCol]: xs, [item.yCol]: ys }, funcs: {}, angleMode };
          const knownT = new Set([item.xCol, item.yCol]);
          const parsedReg = M.parseStatement(item.tableRegression, knownT, new Set());
          if (parsedReg.kind === "regression") {
            const reg = M.solveRegression(parsedReg.lhsAst, parsedReg.rhsAst, tempCtx);
            byId[item.id].tableReg = { reg, rhsAst: parsedReg.rhsAst, xVar: reg.xVarName || item.xCol };
            if (item.visible && !isFolderHidden(item) && !reg.isScalar) {
              renderItems.push({
                item,
                parsed: {
                  kind: "regression_curve",
                  rhsAst: parsedReg.rhsAst,
                  params: reg.params,
                  xVarName: reg.xVarName || item.xCol,
                  residuals: reg.residuals,
                  restrictionAst: null,
                },
              });
            }
          }
        } catch (_) {}
      }
    }

    // Pass 2: Pre-register user-defined variable and function names for smart lexing.
    const knownVarNames = new Set(Object.keys(vars));
    const knownFuncNames = new Set();
    for (const item of items) {
      if (item.type !== "expr" || !item.expr.trim()) continue;
      const norm = M.normalizeInput(item.expr);
      const fnMatch = /^([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*=/.exec(norm);
      if (fnMatch && !M.BUILTIN_FUNCS.has(fnMatch[1])) knownFuncNames.add(fnMatch[1]);
      const varMatch = /^([a-zA-Z_]\w*)\s*=/.exec(norm);
      if (varMatch && !["x", "y", "r", "theta", "t"].includes(varMatch[1]) && !Object.prototype.hasOwnProperty.call(M.CONSTANTS, varMatch[1])) {
        knownVarNames.add(varMatch[1]);
      }
    }

    const evalCtx = { vars, funcs, angleMode, complexMode: Boolean(renderer.options.complexMode) };
    if (evalCtx.complexMode) knownVarNames.add("i");

    // Pass 3: Parse expressions and register function/variable definitions.
    const parsedList = [];
    for (const item of items) {
      if (item.type !== "expr") continue;
      if (!item.expr.trim()) {
        byId[item.id] = { kind: "empty" };
        continue;
      }
      try {
        const parsed = M.parseStatement(item.expr, knownVarNames, knownFuncNames);
        if (parsed.kind === "func_def") {
          funcs[parsed.name] = { params: parsed.params, body: parsed.bodyAst };
        }
        parsedList.push({ item, parsed });
      } catch (err) {
        byId[item.id] = { kind: "error", error: err.message };
      }
    }

    // Pass 4: Evaluate variable assignments (iteratively so out-of-order definitions resolve).
    for (let pass = 0; pass < 3; pass++) {
      for (const { item, parsed } of parsedList) {
        if (parsed.kind === "var_assign") {
          try {
            const val = M.evalNode(parsed.ast, {}, evalCtx);
            if (Array.isArray(val) || Number.isFinite(val)) {
              vars[parsed.name] = val;
            }
          } catch (_) {}
        }
      }
    }

    const astUsesCalculus = (node) => {
      if (!node) return false;
      if (node.type === "prime_call") return true;
      if (node.type === "call" && (node.name === "deriv" || node.name === "int" || node.name === "sum" || node.name === "prod")) return true;
      return astUsesCalculus(node.left) || astUsesCalculus(node.right) || astUsesCalculus(node.arg) ||
        astUsesCalculus(node.bodyAst) || astUsesCalculus(node.lowAst) || astUsesCalculus(node.hiAst) ||
        astUsesCalculus(node.xAst) || astUsesCalculus(node.yAst) ||
        (Array.isArray(node.args) && node.args.some(astUsesCalculus));
    };
    const astUsesDist = (node) => {
      if (!node) return false;
      if (node.type === "call" && /^(normaldist|tdist|binomialdist|poissondist|uniformdist|expdist|chi2dist|chisqdist|pdf|cdf|inversecdf)$/i.test(node.name)) return true;
      return astUsesDist(node.left) || astUsesDist(node.right) || astUsesDist(node.arg) ||
        (Array.isArray(node.args) && node.args.some(astUsesDist));
    };

    // Pass 5: Build render entries, numeric results, symbolic derivatives, regressions, missing sliders.
    for (const { item, parsed } of parsedList) {
      const info = { kind: parsed.kind, parsed, result: null, missingSliders: [], regression: null, derivHint: null, error: null };

      // Enforce Test Mode restriction checkboxes across ALL expression forms (no bypasses!).
      if (lockdown.active) {
        if (lockdown.restrictions.calculus) {
          const calcHit = parsed.kind === "integral_area" ||
            [parsed.ast, parsed.bodyAst, parsed.lhsAst, parsed.rhsAst, parsed.xAst, parsed.yAst].some(astUsesCalculus);
          if (calcHit) {
            info.error = "Calculus disabled during Test Mode";
            byId[item.id] = info;
            continue;
          }
        }
        if (lockdown.restrictions.dist) {
          const distHit = [parsed.ast, parsed.bodyAst, parsed.lhsAst, parsed.rhsAst].some(astUsesDist);
          if (distHit) {
            info.error = "Distributions disabled during Test Mode";
            byId[item.id] = info;
            continue;
          }
        }
      }

      try {
        if (parsed.kind === "var_assign") {
          const val = vars[parsed.name];
          info.result = val;
          if (typeof val === "number" && Number.isFinite(val) && !item.slider) {
            item.slider = { min: -10, max: 10, step: 0.1, playing: false, dir: 1 };
            if (Math.abs(val) > 10) {
              const span = Math.ceil(Math.abs(val) * 2);
              item.slider.min = -span;
              item.slider.max = span;
            }
          }
        } else if (parsed.kind === "value") {
          // If deriv(expr, t) has undefined t, prompt slider for t (just like Desmos!)
          if (parsed.ast && parsed.ast.type === "call" && parsed.ast.name === "deriv" &&
              parsed.ast.args.length === 2 && parsed.ast.args[1].type === "ident") {
            const vName = parsed.ast.args[1].name;
            if (!Object.prototype.hasOwnProperty.call(vars, vName) && !Object.prototype.hasOwnProperty.call(M.CONSTANTS, vName)) {
              info.missingSliders.push(vName);
              byId[item.id] = info;
              continue;
            }
          }
          info.result = M.evalNode(parsed.ast, {}, evalCtx);
          if (evalCtx.complexMode && M.isComplex(info.result) && item.visible && !isFolderHidden(item)) {
            renderItems.push({
              item,
              parsed: { kind: "complex_point" },
              points: [{ x: info.result.re, y: info.result.im }],
            });
          }
        } else if (parsed.kind === "integral_area") {
          if (lockdown.active && lockdown.restrictions.calculus) {
            info.error = "Calculus disabled during Test Mode";
            byId[item.id] = info;
            continue;
          }
          info.result = M.evalNode(parsed.ast, {}, evalCtx);
        } else if (
          parsed.kind === "histogram" || parsed.kind === "boxplot" || parsed.kind === "dotplot" ||
          parsed.kind === "normaldist" || parsed.kind === "tdist" || parsed.kind === "binomialdist" ||
          parsed.kind === "poissondist" || parsed.kind === "uniformdist" || parsed.kind === "expdist" || parsed.kind === "chi2dist" ||
          parsed.kind === "geometry"
        ) {
          if (lockdown.active && lockdown.restrictions.dist && parsed.kind !== "geometry" && parsed.kind !== "histogram" && parsed.kind !== "boxplot" && parsed.kind !== "dotplot") {
            info.error = "Distributions disabled during Test Mode";
            byId[item.id] = info;
            continue;
          }
          // Compute probability readout for shaded distributions
          if (parsed.kind === "normaldist" && parsed.args.length >= 4) {
            const mu = M.evalNode(parsed.args[0], {}, evalCtx);
            const sd = M.evalNode(parsed.args[1], {}, evalCtx);
            const lo = M.evalNode(parsed.args[2], {}, evalCtx);
            const hi = M.evalNode(parsed.args[3], {}, evalCtx);
            info.result = M.normalCdf(hi, mu, sd) - M.normalCdf(lo, mu, sd);
          } else if (parsed.kind === "tdist" && parsed.args.length >= 3) {
            const df = M.evalNode(parsed.args[0], {}, evalCtx);
            const lo = M.evalNode(parsed.args[1], {}, evalCtx);
            const hi = M.evalNode(parsed.args[2], {}, evalCtx);
            info.result = M.tCdf(lo, hi, df);
          } else if (parsed.kind === "binomialdist" && parsed.args.length >= 4) {
            const n = M.evalNode(parsed.args[0], {}, evalCtx);
            const p = M.evalNode(parsed.args[1], {}, evalCtx);
            const lo = M.evalNode(parsed.args[2], {}, evalCtx);
            const hi = M.evalNode(parsed.args[3], {}, evalCtx);
            let s = 0;
            for (let k = Math.max(0, Math.ceil(lo)); k <= Math.min(Math.round(n), Math.floor(hi)); k++) s += M.binomialPdf(k, n, p);
            info.result = s;
          } else if (parsed.kind === "poissondist" && parsed.args.length >= 3) {
            const lam = M.evalNode(parsed.args[0], {}, evalCtx);
            const lo = M.evalNode(parsed.args[1], {}, evalCtx);
            const hi = M.evalNode(parsed.args[2], {}, evalCtx);
            let s = 0;
            for (let k = Math.max(0, Math.ceil(lo)); k <= Math.floor(hi); k++) s += M.poissonPdf(k, lam);
            info.result = s;
          } else if (parsed.kind === "uniformdist" && parsed.args.length >= 4) {
            const a = M.evalNode(parsed.args[0], {}, evalCtx);
            const b = M.evalNode(parsed.args[1], {}, evalCtx);
            const lo = M.evalNode(parsed.args[2], {}, evalCtx);
            const hi = M.evalNode(parsed.args[3], {}, evalCtx);
            info.result = M.uniformCdf(hi, a, b) - M.uniformCdf(lo, a, b);
          } else if (parsed.kind === "expdist" && parsed.args.length >= 3) {
            const lam = M.evalNode(parsed.args[0], {}, evalCtx);
            const lo = M.evalNode(parsed.args[1], {}, evalCtx);
            const hi = M.evalNode(parsed.args[2], {}, evalCtx);
            info.result = M.expCdf(hi, lam) - M.expCdf(lo, lam);
          } else if (parsed.kind === "chi2dist" && parsed.args.length >= 3) {
            const df = M.evalNode(parsed.args[0], {}, evalCtx);
            const lo = M.evalNode(parsed.args[1], {}, evalCtx);
            const hi = M.evalNode(parsed.args[2], {}, evalCtx);
            info.result = M.chi2Cdf(hi, df) - M.chi2Cdf(lo, df);
          }
          if (item.visible && !isFolderHidden(item)) renderItems.push({ item, parsed });
        } else if (parsed.kind === "func_def") {
          if (parsed.params.length === 1 && item.visible && !isFolderHidden(item)) {
            renderItems.push({
              item,
              parsed: { kind: "explicit_y", ast: parsed.bodyAst, restrictionAst: parsed.restrictionAst },
            });
          }
        } else if (parsed.kind === "regression") {
          if (lockdown.active && lockdown.restrictions.regression) {
            info.error = "Regressions disabled during Test Mode";
            byId[item.id] = info;
            continue;
          }
          const reg = M.solveRegression(parsed.lhsAst, parsed.rhsAst, evalCtx);
          info.regression = reg;
          if (!reg.isScalar && item.visible && !isFolderHidden(item)) {
            renderItems.push({
              item,
              parsed: {
                kind: "regression_curve",
                rhsAst: parsed.rhsAst,
                params: reg.params,
                xVarName: reg.xVarName,
                residuals: reg.residuals,
                restrictionAst: parsed.restrictionAst,
              },
            });
          }
        } else {
          // Detect undefined free variables to suggest sliders!
          const used = new Set();
          [parsed.ast, parsed.lhsAst, parsed.rhsAst, parsed.lowAst, parsed.hiAst, parsed.xAst, parsed.yAst, parsed.restrictionAst].forEach((n) => {
            if (n) M.collectIdents(n, used);
          });
          const builtins = new Set(["x", "y", "r", "theta", "t"]);
          for (const id of used) {
            if (
              !builtins.has(id) &&
              !Object.prototype.hasOwnProperty.call(M.CONSTANTS, id) &&
              !Object.prototype.hasOwnProperty.call(vars, id) &&
              !Object.prototype.hasOwnProperty.call(funcs, id) &&
              !M.BUILTIN_FUNCS.has(id)
            ) {
              info.missingSliders.push(id);
            }
          }

          if (parsed.kind === "explicit_y") {
            const sd = M.symbolicDerivative(parsed.ast, "x");
            if (sd && M.astToString(sd).length <= 42) info.derivHint = M.astToString(sd);
          }

          if (item.visible && !isFolderHidden(item) && info.missingSliders.length === 0) {
            renderItems.push({ item, parsed });
          }
        }
      } catch (err) {
        info.error = err.message;
      }

      byId[item.id] = info;
    }

    evalCache = { renderItems, evalCtx, byId };
  }

  function requestDraw() {
    const focused = items.find((it) => it.id === focusedItemId);
    renderer.selectedImageId = focused && focused.type === "image" && focused.visible ? focused.id : null;
    renderer.render(evalCache);
  }

  // ── UI Rendering ─────────────────────────────────────────────────────────
  const SUB_DIGITS = "₀₁₂₃₄₅₆₇₈₉";
  const SUP_CHARS = { "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","-":"⁻","+":"⁺" };

  function prettyMath(raw) {
    if (!raw) return "";
    let s = String(raw)
      .replace(/\bpi\b/g, "π")
      .replace(/\btheta\b/g, "θ")
      .replace(/\binf\b|\binfinity\b/g, "∞")
      .replace(/\bsqrt\s*\(/g, "√(")
      .replace(/\basin\b/g, "sin⁻¹")
      .replace(/\bacos\b/g, "cos⁻¹")
      .replace(/\batan\b/g, "tan⁻¹")
      .replace(/<=/g, "≤")
      .replace(/>=/g, "≥")
      .replace(/!=/g, "≠")
      .replace(/\*/g, "·")
      .replace(/([a-zA-Z])_?(\d+)/g, (_, ch, num) => ch + num.split("").map((d) => SUB_DIGITS[+d]).join(""))
      .replace(/\^([+-]?\d+)/g, (_, exp) => exp.split("").map((c) => SUP_CHARS[c] || c).join(""));
    return s;
  }

  function formatResultValue(v) {
    if (M.isComplex && M.isComplex(v)) return M.formatComplex(v, 5);
    if (Array.isArray(v)) {
      if (v.length > 8) return `[${v.slice(0, 6).map((x) => (M.isComplex && M.isComplex(x) ? M.formatComplex(x, 3) : M.formatNumber(x, 3))).join(", ")}, …] (${v.length})`;
      return `[${v.map((x) => (x && x.__point ? `(${M.formatNumber(x.x, 3)}, ${M.formatNumber(x.y, 3)})` : (M.isComplex && M.isComplex(x) ? M.formatComplex(x, 3) : M.formatNumber(x, 3)))).join(", ")}]`;
    }
    return M.formatNumber(v, 5);
  }

  function updateRowMeta(item) {
    const metaEl = document.querySelector(`[data-meta="${item.id}"]`);
    const inlineEl = document.querySelector(`[data-inline-res="${item.id}"]`);
    const brailleEl = document.querySelector(`[data-braille-view="${item.id}"]`);
    if (brailleEl && window.Braille) {
      const code = renderer.options.brailleCode || "nemeth";
      brailleEl.textContent = renderer.options.brailleMode ? window.Braille.toBraille(item.expr || "", code) : "";
    }
    if (inlineEl) inlineEl.innerHTML = "";
    if (!metaEl) return;
    metaEl.innerHTML = "";
    const info = evalCache.byId[item.id];
    if (!info || info.kind === "empty") return;

    const setInlineAnswer = (txt, numericVal = null) => {
      if (inlineEl) {
        const frac = (typeof numericVal === "number" && M.toFraction) ? M.toFraction(numericVal) : null;
        const eq = document.createElement("span");
        eq.textContent = "=";
        const pill = document.createElement("span");
        pill.className = "ans-pill";
        if (frac && item.showFraction) {
          const sign = frac.num < 0 ? "−" : "";
          const absN = Math.abs(frac.num);
          pill.innerHTML = `<span class="ans-frac">${sign}<span class="af-stack"><span>${absN}</span><span class="af-bar"></span><span>${frac.den}</span></span></span>`;
          pill.title = `${txt} (click fraction button to switch to decimal)`;
        } else {
          pill.textContent = txt;
          if (frac) pill.title = `${frac.text} (click fraction button to convert)`;
        }
        inlineEl.append(eq, pill);
        if (frac) {
          const fBtn = document.createElement("button");
          fBtn.className = "frac-toggle-btn" + (item.showFraction ? " active" : "");
          fBtn.title = item.showFraction ? "Show as decimal" : `Convert to fraction (${frac.text})`;
          fBtn.innerHTML = `<span class="af-stack"><span>a</span><span class="af-bar"></span><span>b</span></span>`;
          fBtn.onmousedown = (e) => e.preventDefault();
          fBtn.onclick = (e) => {
            e.stopPropagation();
            item.showFraction = !item.showFraction;
            updateRowMeta(item);
            saveToStorage();
          };
          inlineEl.appendChild(fBtn);
        }
      } else {
        const res = document.createElement("span");
        res.className = "expr-result";
        res.textContent = `= ${txt}`;
        metaEl.appendChild(res);
      }
    };

    if (info.error) {
      const err = document.createElement("span");
      err.className = "expr-error";
      err.textContent = info.error;
      metaEl.appendChild(err);
      return;
    }

    if (info.kind === "value" && info.result !== null) {
      if (M.isMatrix(info.result)) {
        const card = document.createElement("div");
        card.className = "matrix-card";
        card.style.gridTemplateColumns = `repeat(${info.result[0].length}, auto)`;
        card.innerHTML = info.result
          .flat()
          .map((v) => `<span>${M.formatNumber(v, 3)}</span>`)
          .join("");
        metaEl.appendChild(card);
      } else if (info.result && info.result.__result === "stats") {
        const box = document.createElement("div");
        box.className = "reg-summary";
        const body = Object.entries(info.result.fields)
          .map(([k, v]) => `<strong>${k}</strong> = ${M.formatNumber(v, 4)}`)
          .join(" &nbsp; ");
        box.innerHTML = `<div><strong>${info.result.label}</strong></div><div>${body}</div>`;
        metaEl.appendChild(box);
      } else if (info.result && info.result.__point) {
        setInlineAnswer(`(${M.formatNumber(info.result.x, 4)}, ${M.formatNumber(info.result.y, 4)})`);
      } else {
        // Don't flash "= undefined" while user is halfway through typing a bare function name (like "log")
        if (info.kind === "value" && Number.isNaN(info.result) && M.BUILTIN_FUNCS && M.BUILTIN_FUNCS.has(item.expr.trim())) {
          return;
        }
        setInlineAnswer(formatResultValue(info.result), typeof info.result === "number" ? info.result : null);
      }
    } else if (info.kind === "integral_area" && info.result !== null) {
      setInlineAnswer(M.formatNumber(info.result, 6), info.result);
    } else if (
      (info.kind === "normaldist" || info.kind === "tdist" || info.kind === "binomialdist" ||
       info.kind === "poissondist" || info.kind === "uniformdist" || info.kind === "expdist" || info.kind === "chi2dist") &&
      info.result !== null
    ) {
      const res = document.createElement("span");
      res.className = "expr-result";
      res.textContent = `P = ${M.formatNumber(info.result, 5)} (${(info.result * 100).toFixed(2)}%)`;
      metaEl.appendChild(res);
    } else if (info.kind === "var_assign" && info.result !== null) {
      setInlineAnswer(formatResultValue(info.result), typeof info.result === "number" ? info.result : null);
    } else if (info.regression) {
      const card = document.createElement("div");
      card.className = "desmos-reg-card";

      // Model dropdown right inside the regression card (exact Desmos feel!)
      const hdr = document.createElement("div");
      hdr.className = "desmos-reg-header";
      const xVar = info.regression.xVarName || "x1";
      const yVarMatch = /^\s*([a-zA-Z_]\w*)\s*~/.exec(item.expr);
      const yVar = yVarMatch ? yVarMatch[1] : "y1";
      const sel = document.createElement("select");
      sel.className = "desmos-reg-select";
      const regModels = [
        [`${yVar} ~ m*${xVar} + b`, "Linear Regression"],
        [`${yVar} ~ a*${xVar}^2 + b*${xVar} + c`, "Quadratic Regression"],
        [`${yVar} ~ a*${xVar}^3 + b*${xVar}^2 + c*${xVar} + d`, "Cubic Regression"],
        [`${yVar} ~ a*${xVar}^4 + b*${xVar}^3 + c*${xVar}^2 + d*${xVar} + f`, "Quartic Regression"],
        [`${yVar} ~ a*exp(b*${xVar})`, "Exponential Regression"],
        [`${yVar} ~ a*ln(${xVar}) + b`, "Logarithmic Regression"],
        [`${yVar} ~ a*${xVar}^b`, "Power Regression"],
        [`${yVar} ~ L/(1 + exp(-k*(${xVar} - x0)))`, "Logistic Regression"],
        [`${yVar} ~ a*sin(b*${xVar} + c) + d`, "Sinusoidal Regression"],
      ];
      const normExpr = item.expr.replace(/\s+/g, "").replace(/₁/g, "1").replace(/_/g, "");
      for (const [val, label] of regModels) {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = label;
        if (val.replace(/\s+/g, "") === normExpr) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.onchange = () => {
        pushUndo();
        item.expr = sel.value;
        const inp = document.querySelector(`[data-input="${item.id}"]`);
        if (inp) inp.value = item.expr;
        recomputeAll();
        updateAllMeta();
        requestDraw();
        saveToStorage();
      };
      hdr.appendChild(sel);
      card.appendChild(hdr);

      // EQUATION section (formatted with fitted numbers)
      const eqSec = document.createElement("div");
      eqSec.innerHTML = `<div class="desmos-reg-section-label">EQUATION</div>`;
      const eqText = document.createElement("div");
      eqText.className = "desmos-reg-eq";
      let rhsPretty = info.parsed.raw.split("~")[1] || "";
      for (const [k, v] of Object.entries(info.regression.params)) {
        rhsPretty = rhsPretty.replace(new RegExp(`\\b${k}\\b`, "g"), M.formatNumber(v, 3));
      }
      rhsPretty = prettyMath(rhsPretty.replace(new RegExp(`\\b${xVar}\\b`, "g"), "x")).replace(/·x/g, "x").replace(/\+\s*-/g, "− ");
      eqText.textContent = info.regression.isScalar
        ? Object.entries(info.regression.params).map(([k, v]) => `${k} = ${M.formatNumber(v, 5)}`).join("   ")
        : `y = ${rhsPretty.trim()}`;
      eqSec.appendChild(eqText);
      card.appendChild(eqSec);

      // STATISTICS + RESIDUALS 2-column layout (exact Desmos screenshot!)
      if (!info.regression.isScalar) {
        const cols = document.createElement("div");
        cols.className = "desmos-reg-cols";

        const statCol = document.createElement("div");
        const xs = evalCache.evalCtx.vars[xVar] || [];
        const ys = evalCache.evalCtx.vars[yVar] || [];
        const rCorr = (Array.isArray(xs) && Array.isArray(ys) && xs.length >= 2 && ys.length >= 2) ? M.statCorr(xs, ys) : NaN;
        statCol.innerHTML =
          `<div class="desmos-reg-section-label">STATISTICS</div>` +
          `<div class="desmos-reg-stats">` +
          `<div><i>R</i>² = ${M.formatNumber(info.regression.r2, 4)}</div>` +
          (Number.isFinite(rCorr) ? `<div><i>r</i> = ${M.formatNumber(rCorr, 4)}</div>` : "") +
          `<div>RMSE = ${M.formatNumber(info.regression.rmse, 3)}</div>` +
          `</div>`;

        const resCol = document.createElement("div");
        resCol.innerHTML = `<div class="desmos-reg-section-label">RESIDUALS</div>`;
        const resLine = document.createElement("div");
        resLine.className = "desmos-reg-stats";
        resLine.innerHTML = `<i>e</i>₁`;
        const plotBtn = document.createElement("button");
        plotBtn.className = "plot-res-btn" + (item.showResiduals ? " active" : "");
        plotBtn.textContent = item.showResiduals ? "hide" : "plot";
        plotBtn.onclick = () => {
          item.showResiduals = !item.showResiduals;
          plotBtn.classList.toggle("active", item.showResiduals);
          plotBtn.textContent = item.showResiduals ? "hide" : "plot";
          requestDraw();
          saveToStorage();
        };
        resLine.appendChild(plotBtn);
        resCol.appendChild(resLine);

        cols.append(statCol, resCol);
        card.appendChild(cols);
      }

      metaEl.appendChild(card);
    }

    if (info.missingSliders && info.missingSliders.length > 0) {
      const btn = document.createElement("button");
      btn.className = "mini-btn";
      btn.textContent = `Add slider: ${info.missingSliders.join(", ")}`;
      btn.addEventListener("click", () => {
        pushUndo();
        const idx = items.findIndex((x) => x.id === item.id);
        const toAdd = info.missingSliders.map((name) =>
          makeItem({ type: "expr", expr: `${name} = 1`, slider: { min: -10, max: 10, step: 0.1 } })
        );
        items.splice(idx + 1, 0, ...toAdd);
        recomputeAll();
        renderExpressionList();
        requestDraw();
        saveToStorage();
      });
      metaEl.appendChild(btn);
    }

    // One-click Desmos-style Convert to Table for explicit functions!
    if ((info.kind === "explicit_y" || (info.kind === "func_def" && info.parsed.params.length === 1)) && (!info.missingSliders || info.missingSliders.length === 0)) {
      const tblBtn = document.createElement("button");
      tblBtn.className = "mini-btn";
      tblBtn.title = "Generate table of values (x, f(x))";
      tblBtn.textContent = "▦ Table";
      tblBtn.onclick = () => {
        pushUndo();
        const ast = info.kind === "func_def" ? info.parsed.bodyAst : info.parsed.ast;
        const param = info.kind === "func_def" ? info.parsed.params[0] : "x";
        const xs = [-2, -1, 0, 1, 2];
        const rows = xs.map((xv) => {
          const yv = M.evalNode(ast, { [param]: xv }, evalCache.evalCtx);
          return { x: String(xv), y: Number.isFinite(yv) ? M.formatNumber(yv, 4) : "" };
        });
        const idx = items.findIndex((x) => x.id === item.id);
        const tbl = makeItem({ type: "table", rows, color: item.color, connectPoints: false });
        items.splice(idx + 1, 0, tbl);
        recomputeAll();
        renderExpressionList();
        requestDraw();
        saveToStorage();
      };
      metaEl.appendChild(tblBtn);
    }
  }

  function renderExpressionList() {
    exprListEl.innerHTML = "";
    editorsById.clear();
    let num = 1;
    let currentFolder = null;

    for (const item of items) {
      if (item.type === "folder") {
        currentFolder = item;
        const row = document.createElement("div");
        row.className = "expr-row folder-row";
        row.dataset.id = item.id;

        const gutter = document.createElement("div");
        gutter.className = "expr-gutter";
        const toggle = document.createElement("button");
        toggle.className = "folder-toggle";
        toggle.textContent = item.collapsed ? "▸" : "▾";
        toggle.title = "Collapse / expand folder";
        toggle.onclick = () => {
          item.collapsed = !item.collapsed;
          renderExpressionList();
          saveToStorage();
        };
        gutter.appendChild(toggle);
        row.appendChild(gutter);

        const body = document.createElement("div");
        body.className = "expr-body";
        const line = document.createElement("div");
        line.className = "expr-input-line";
        const titleInput = document.createElement("input");
        titleInput.className = "folder-title";
        titleInput.value = item.title;
        titleInput.oninput = () => { item.title = titleInput.value; saveToStorage(); };
        const del = document.createElement("button");
        del.className = "delete-btn";
        del.textContent = "✕";
        del.onclick = (e) => { e.stopPropagation(); deleteItem(item.id); };
        line.append(titleInput, del);
        body.appendChild(line);
        row.appendChild(body);
        exprListEl.appendChild(row);
        continue;
      }

      if (item.folderId && currentFolder && currentFolder.id === item.folderId && currentFolder.collapsed) {
        continue;
      }

      const row = document.createElement("div");
      row.className = "expr-row";
      if (item.id === focusedItemId) row.classList.add("focused");
      if (item.folderId) row.classList.add("in-folder");
      row.dataset.id = item.id;

      // Gutter
      const gutter = document.createElement("div");
      gutter.className = "expr-gutter";
      const numEl = document.createElement("span");
      numEl.className = "row-num";
      numEl.textContent = String(num++);
      gutter.appendChild(numEl);

      if (item.type === "table") {
        gutter.classList.add("table-gutter");

        const regLocked = lockdown.active && lockdown.restrictions.regression;
        const regBtn = document.createElement("button");
        regBtn.type = "button";
        regBtn.className = "gutter-reg-btn" + (item.tableRegression && !regLocked ? " active" : "");
        regBtn.disabled = regLocked;
        regBtn.title = regLocked ? "Regressions disabled during Test Mode" : (item.tableRegression ? "Remove regression" : "Add regression");
        regBtn.style.opacity = regLocked ? "0.35" : "";
        regBtn.setAttribute("aria-label", regBtn.title);
        regBtn.innerHTML =
          `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">` +
          `<line x1="4.5" y1="19.5" x2="19.5" y2="4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>` +
          `<circle cx="8" cy="7.5" r="2.5" fill="currentColor"/>` +
          `<circle cx="16" cy="16.5" r="2.5" fill="currentColor"/>` +
          `</svg>`;
        regBtn.onclick = (e) => {
          e.stopPropagation();
          if (lockdown.active && lockdown.restrictions.regression) return;
          pushUndo();
          if (item.tableRegression) {
            item.tableRegression = "";
            item.showResiduals = false;
          } else {
            item.tableRegression = `${item.yCol} ~ m*${item.xCol} + b`;
          }
          focusedItemId = item.id;
          recomputeAll();
          renderExpressionList();
          requestDraw();
          saveToStorage();
        };
        gutter.appendChild(regBtn);

        const fitBtn = document.createElement("button");
        fitBtn.type = "button";
        fitBtn.className = "zoom-fit-btn";
        fitBtn.title = "Zoom Fit to Table Data";
        fitBtn.setAttribute("aria-label", "Zoom Fit to Table Data");
        fitBtn.innerHTML =
          `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
          `<circle cx="10.5" cy="10.5" r="6.5"/>` +
          `<line x1="15.5" y1="15.5" x2="20.5" y2="20.5"/>` +
          `<line x1="10.5" y1="7.5" x2="10.5" y2="13.5"/>` +
          `<line x1="7.5" y1="10.5" x2="13.5" y2="10.5"/>` +
          `</svg>`;
        fitBtn.onclick = (e) => {
          e.stopPropagation();
          const xs = item.rows.map((r) => parseFloat(r.x)).filter(Number.isFinite);
          const ys = item.rows.map((r) => parseFloat(r.y)).filter(Number.isFinite);
          if (!xs.length || !ys.length) return;
          const xMin = Math.min(...xs), xMax = Math.max(...xs);
          const yMin = Math.min(...ys), yMax = Math.max(...ys);
          const px = Math.max(1, (xMax - xMin) * 0.25);
          const py = Math.max(1, (yMax - yMin) * 0.25);
          animateViewportTo({ xMin: xMin - px, xMax: xMax + px, yMin: yMin - py, yMax: yMax + py }, 260);
        };
        gutter.appendChild(fitBtn);
      } else if (item.type === "expr") {
        const dot = document.createElement("button");
        dot.className = "color-dot" + (item.visible ? "" : " hidden-curve");
        dot.style.background = item.visible ? item.color : "transparent";
        dot.style.borderColor = item.color;
        dot.title = "Click: hide/show · Shift+Click or right-click: style options";
        dot.onclick = (e) => {
          if (e.shiftKey) {
            openStylePopover(item, dot);
            return;
          }
          item.visible = !item.visible;
          dot.classList.toggle("hidden-curve", !item.visible);
          dot.style.background = item.visible ? item.color : "transparent";
          recomputeAll();
          requestDraw();
          saveToStorage();
        };
        dot.oncontextmenu = (e) => {
          e.preventDefault();
          openStylePopover(item, dot);
        };
        gutter.appendChild(dot);

        // Small style trigger button on hover
        const stBtn = document.createElement("button");
        stBtn.className = "mini-btn";
        stBtn.style.cssText = "padding:0 4px;font-size:9px;border:none;background:transparent;";
        stBtn.title = "Color & line style";
        stBtn.textContent = "•••";
        stBtn.onclick = () => openStylePopover(item, dot);
        gutter.appendChild(stBtn);
      } else if (item.type === "image") {
        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = "img-gutter-thumb" + (item.visible ? "" : " hidden-img");
        thumb.title = "Click: hide/show image";
        if (item.src) {
          const im = document.createElement("img");
          im.src = item.src;
          im.alt = item.name || "Image";
          thumb.appendChild(im);
        }
        thumb.onclick = (e) => {
          e.stopPropagation();
          item.visible = !item.visible;
          thumb.classList.toggle("hidden-img", !item.visible);
          recomputeAll();
          requestDraw();
          saveToStorage();
        };
        gutter.appendChild(thumb);
      } else if (item.type === "note") {
        const icon = document.createElement("span");
        icon.textContent = "“ ”";
        icon.style.cssText = "font-weight:700;color:var(--text-muted);font-size:13px;margin-top:6px;";
        gutter.appendChild(icon);
      }
      row.appendChild(gutter);

      // Body
      const body = document.createElement("div");
      body.className = "expr-body";

      if (item.type === "note") {
        const line = document.createElement("div");
        line.className = "expr-input-line";
        const ta = document.createElement("textarea");
        ta.className = "note-input";
        ta.rows = Math.max(1, item.text.split("\n").length);
        ta.placeholder = "Write a note…";
        ta.value = item.text;
        ta.oninput = () => {
          item.text = ta.value;
          ta.rows = Math.max(1, item.text.split("\n").length);
          saveToStorage();
        };
        const del = document.createElement("button");
        del.className = "delete-btn";
        del.textContent = "✕";
        del.onclick = (e) => { e.stopPropagation(); deleteItem(item.id); };
        line.append(ta, del);
        body.appendChild(line);
      } else if (item.type === "table") {
        const formatColHeader = (name) => {
          const m = /^([a-zA-Z]+)(\d+)$/.exec(String(name || ""));
          return m ? `${m[1]}<sub>${m[2]}</sub>` : String(name || "");
        };
        const tWrap = document.createElement("div");
        tWrap.className = "desmos-table-wrap";
        const del = document.createElement("button");
        del.className = "delete-btn desmos-table-del";
        del.style.opacity = "0.6";
        del.textContent = "✕";
        del.title = "Delete table";
        del.onclick = (e) => { e.stopPropagation(); deleteItem(item.id); };
        tWrap.appendChild(del);

        const tbl = document.createElement("table");
        tbl.className = "data-table";
        const thead = document.createElement("thead");
        const htr = document.createElement("tr");
        const thX = document.createElement("th");
        thX.innerHTML = formatColHeader(item.xCol);
        const thY = document.createElement("th");
        const dotBadge = document.createElement("button");
        dotBadge.type = "button";
        dotBadge.className = "th-dot-badge" + (item.visible ? "" : " hidden-curve");
        dotBadge.style.background = item.visible ? item.color : "transparent";
        dotBadge.style.borderColor = item.color;
        dotBadge.title = "Click: hide/show · Shift+Click or right-click: color & style";
        dotBadge.onclick = (e) => {
          e.stopPropagation();
          if (e.shiftKey) { openStylePopover(item, dotBadge); return; }
          item.visible = !item.visible;
          dotBadge.classList.toggle("hidden-curve", !item.visible);
          dotBadge.style.background = item.visible ? item.color : "transparent";
          recomputeAll();
          requestDraw();
          saveToStorage();
        };
        dotBadge.oncontextmenu = (e) => {
          e.preventDefault();
          openStylePopover(item, dotBadge);
        };
        const yLabel = document.createElement("span");
        yLabel.innerHTML = formatColHeader(item.yCol);
        thY.append(dotBadge, yLabel);
        const thEnd = document.createElement("th");
        htr.append(thX, thY, thEnd);
        thead.appendChild(htr);
        tbl.appendChild(thead);
        const tbody = document.createElement("tbody");

        const maybeAppendRow = (rIdx) => {
          if (rIdx === item.rows.length - 1 && (item.rows[rIdx].x.trim() || item.rows[rIdx].y.trim())) {
            item.rows.push({ x: "", y: "" });
            const active = document.activeElement;
            const keepPart = active ? active.dataset.cell : null;
            renderExpressionList();
            if (keepPart) {
              const target = document.querySelector(`[data-cell="${keepPart}"]`);
              if (target) { target.focus(); target.setSelectionRange(target.value.length, target.value.length); }
            }
          }
        };

        let regCardBody = null;
        const fillRegBody = () => {
          if (!regCardBody) return;
          regCardBody.innerHTML = "";
          const info = evalCache.byId[item.id];
          if (info && info.tableReg) {
            const { reg } = info.tableReg;
            const eqWrap = document.createElement("div");
            let rhsRaw = (item.tableRegression.split("~")[1] || "").trim();
            let rhsExpr = rhsRaw;
            for (const [k, v] of Object.entries(reg.params || {})) {
              const prettyV = M.formatNumber(v, 3);
              const exprV = Number.isFinite(v)
                ? (Math.abs(v) < 1e-10 ? "0" : String(Number(v.toFixed(4))))
                : prettyV;
              rhsRaw = rhsRaw.replace(new RegExp(`\\b${k}\\b`, "g"), prettyV);
              rhsExpr = rhsExpr.replace(new RegExp(`\\b${k}\\b`, "g"), exprV);
            }
            const rhsPretty = prettyMath(rhsRaw.replace(new RegExp(`\\b${item.xCol}\\b`, "g"), "x"))
              .replace(/·x/g, "x")
              .replace(/\+\s*-/g, "− ")
              .replace(/-\s*-/g, "+ ");
            rhsExpr = rhsExpr
              .replace(new RegExp(`\\b${item.xCol}\\b`, "g"), "x")
              .replace(/\+\s*-/g, "- ")
              .replace(/-\s*-/g, "+ ")
              .replace(/\s*\*\s*/g, "*");

            const eqLabelRow = document.createElement("div");
            eqLabelRow.className = "desmos-reg-eq-label-row";
            const eqLabel = document.createElement("div");
            eqLabel.className = "desmos-reg-section-label";
            eqLabel.textContent = "EQUATION";
            const copyEqBtn = document.createElement("button");
            copyEqBtn.type = "button";
            copyEqBtn.className = "reg-copy-eq-btn";
            copyEqBtn.title = "Put equation into a new expression line";
            copyEqBtn.setAttribute("aria-label", "Put equation into a new expression line");
            copyEqBtn.innerHTML =
              `<svg viewBox="0 0 18 18" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
              `<path d="M10.5 3.5H4.5a1.5 1.5 0 0 0-1.5 1.5v8.5A1.5 1.5 0 0 0 4.5 15h8.5a1.5 1.5 0 0 0 1.5-1.5V9"/>` +
              `<path d="M11 3h4v4"/>` +
              `<path d="M8.5 9.5L15 3"/>` +
              `</svg>`;
            copyEqBtn.onclick = (e) => {
              e.stopPropagation();
              pushUndo();
              const newItem = makeItem({
                type: "expr",
                expr: `y = ${rhsExpr}`,
                color: item.color,
                folderId: item.folderId || null,
              });
              const tIdx = items.findIndex((it) => it.id === item.id);
              if (tIdx >= 0) items.splice(tIdx + 1, 0, newItem);
              else items.push(newItem);
              focusedItemId = newItem.id;
              recomputeAll();
              renderExpressionList();
              requestDraw();
              saveToStorage();
              const ed = editorsById.get(newItem.id);
              if (ed) ed.focus();
            };
            eqLabelRow.append(eqLabel, copyEqBtn);
            const eqVal = document.createElement("div");
            eqVal.className = "desmos-reg-eq";
            eqVal.innerHTML = `y = ${rhsPretty}`;
            eqWrap.append(eqLabelRow, eqVal);
            regCardBody.appendChild(eqWrap);

            const cols = document.createElement("div");
            cols.className = "desmos-reg-cols";
            const xs = item.rows.map((r) => parseFloat(r.x)).filter(Number.isFinite);
            const ys = item.rows.map((r) => parseFloat(r.y)).filter(Number.isFinite);
            const rCorr = (xs.length >= 2 && ys.length >= 2) ? M.statCorr(xs, ys) : NaN;
            const statCol = document.createElement("div");
            statCol.innerHTML =
              `<div class="desmos-reg-section-label">STATISTICS</div>` +
              `<div class="desmos-reg-stats">` +
              `<div><i>R</i>² = ${M.formatNumber(reg.r2, 4)}</div>` +
              (item.tableRegression.includes("m*") && Number.isFinite(rCorr) ? `<div><i>r</i> = ${M.formatNumber(rCorr, 4)}</div>` : "") +
              `</div>`;
            const resIdxMatch = /(\d+)$/.exec(item.yCol || "");
            const resSub = resIdxMatch ? resIdxMatch[1] : "1";
            const resCol = document.createElement("div");
            resCol.innerHTML = `<div class="desmos-reg-section-label">RESIDUALS</div>`;
            const resLine = document.createElement("div");
            resLine.className = "desmos-reg-stats";
            resLine.innerHTML = `<i>e</i><sub>${resSub}</sub>`;
            const plotBtn = document.createElement("button");
            plotBtn.type = "button";
            plotBtn.className = "plot-res-btn" + (item.showResiduals ? " active" : "");
            plotBtn.textContent = item.showResiduals ? "hide" : "plot";
            plotBtn.onclick = () => {
              item.showResiduals = !item.showResiduals;
              renderExpressionList();
              requestDraw();
              saveToStorage();
            };
            resLine.appendChild(plotBtn);
            resCol.appendChild(resLine);
            cols.append(statCol, resCol);
            regCardBody.appendChild(cols);
          } else {
            const hint = document.createElement("div");
            hint.className = "desmos-reg-hint";
            hint.textContent = "Enter at least 2 points to fit a regression.";
            regCardBody.appendChild(hint);
          }
        };

        const handleCellEnter = (col, rIdx, e) => {
          if (e.key !== "Enter" || e.shiftKey) return;
          e.preventDefault();
          e.stopPropagation();
          const nextIdx = rIdx + 1;
          const nextSelector = `[data-cell="${item.id}_${col}_${nextIdx}"]`;
          if (nextIdx >= item.rows.length) {
            item.rows.push({ x: "", y: "" });
            renderExpressionList();
            saveToStorage();
          }
          const nextEl = document.querySelector(nextSelector);
          if (nextEl) {
            nextEl.focus();
            nextEl.setSelectionRange(nextEl.value.length, nextEl.value.length);
          }
        };

        item.rows.forEach((r, rIdx) => {
          const tr = document.createElement("tr");
          const tdX = document.createElement("td");
          const inX = document.createElement("input");
          inX.type = "text";
          inX.value = r.x;
          inX.dataset.cell = `${item.id}_x_${rIdx}`;
          inX.onfocus = () => { focusedItemId = item.id; focusedSubInputEl = inX; };
          inX.onkeydown = (e) => handleCellEnter("x", rIdx, e);
          inX.oninput = () => { r.x = inX.value; recomputeAll(); fillRegBody(); requestDraw(); saveToStorage(); maybeAppendRow(rIdx); };
          tdX.appendChild(inX);

          const tdY = document.createElement("td");
          const inY = document.createElement("input");
          inY.type = "text";
          inY.value = r.y;
          inY.dataset.cell = `${item.id}_y_${rIdx}`;
          inY.onfocus = () => { focusedItemId = item.id; focusedSubInputEl = inY; };
          inY.onkeydown = (e) => handleCellEnter("y", rIdx, e);
          inY.oninput = () => { r.y = inY.value; recomputeAll(); fillRegBody(); requestDraw(); saveToStorage(); maybeAppendRow(rIdx); };
          tdY.appendChild(inY);

          const tdD = document.createElement("td");
          if (item.rows.length > 1) {
            const rm = document.createElement("button");
            rm.className = "tbl-rm-btn";
            rm.textContent = "×";
            rm.title = "Remove row";
            rm.onclick = () => {
              item.rows.splice(rIdx, 1);
              recomputeAll();
              renderExpressionList();
              requestDraw();
              saveToStorage();
            };
            tdD.appendChild(rm);
          }
          tr.append(tdX, tdY, tdD);
          tbody.appendChild(tr);
        });
        tbl.appendChild(tbody);
        tWrap.appendChild(tbl);
        body.appendChild(tWrap);

        const models = [
          [`${item.yCol} ~ m*${item.xCol} + b`, "Linear Regression"],
          [`${item.yCol} ~ a*${item.xCol}^2 + b*${item.xCol} + c`, "Quadratic Regression"],
          [`${item.yCol} ~ a*${item.xCol}^3 + b*${item.xCol}^2 + c*${item.xCol} + d`, "Cubic Regression"],
          [`${item.yCol} ~ a*${item.xCol}^4 + b*${item.xCol}^3 + c*${item.xCol}^2 + d*${item.xCol} + f`, "Quartic Regression"],
          [`${item.yCol} ~ a*exp(b*${item.xCol})`, "Exponential Regression"],
          [`${item.yCol} ~ a*ln(${item.xCol}) + b`, "Logarithmic Regression"],
          [`${item.yCol} ~ a*${item.xCol}^b`, "Power Regression"],
          [`${item.yCol} ~ L/(1 + exp(-k*(${item.xCol} - x0)))`, "Logistic Regression"],
          [`${item.yCol} ~ a*sin(b*${item.xCol} + c) + d`, "Sinusoidal Regression"],
        ];

        // Render embedded Desmos-style regression card right inside this table row!
        if (item.tableRegression) {
          const card = document.createElement("div");
          card.className = "desmos-reg-card";

          const hdr = document.createElement("div");
          hdr.className = "desmos-reg-header";
          const icon = document.createElement("span");
          icon.className = "desmos-reg-icon";
          icon.style.background = item.color;
          icon.textContent = "∿";

          const regSel = document.createElement("select");
          regSel.className = "desmos-reg-select";
          regSel.title = "Switch regression model";
          for (const [val, label] of models) {
            const opt = document.createElement("option");
            opt.value = val; opt.textContent = label;
            regSel.appendChild(opt);
          }
          regSel.value = item.tableRegression;
          regSel.onchange = () => {
            pushUndo();
            item.tableRegression = regSel.value;
            recomputeAll();
            renderExpressionList();
            requestDraw();
            saveToStorage();
          };

          const clearReg = document.createElement("button");
          clearReg.type = "button";
          clearReg.className = "delete-btn";
          clearReg.style.opacity = "0.7";
          clearReg.textContent = "✕";
          clearReg.title = "Remove regression";
          clearReg.onclick = () => {
            pushUndo();
            item.tableRegression = "";
            item.showResiduals = false;
            recomputeAll();
            renderExpressionList();
            requestDraw();
            saveToStorage();
          };
          hdr.append(icon, regSel, clearReg);
          card.appendChild(hdr);

          regCardBody = document.createElement("div");
          regCardBody.className = "desmos-reg-body";
          card.appendChild(regCardBody);
          fillRegBody();
          body.appendChild(card);
        }

        const actions = document.createElement("div");
        actions.className = "table-actions";
        const statsBtn = document.createElement("button");
        statsBtn.type = "button";
        statsBtn.className = "mini-btn table-subtle-btn";
        statsBtn.textContent = item.showStats ? "Hide stats" : "Stats";
        statsBtn.onclick = () => {
          item.showStats = !item.showStats;
          renderExpressionList();
          saveToStorage();
        };

        const connBtn = document.createElement("button");
        connBtn.type = "button";
        connBtn.className = "mini-btn table-subtle-btn";
        connBtn.textContent = item.connectPoints ? "Lines off" : "Lines";
        connBtn.onclick = () => {
          item.connectPoints = !item.connectPoints;
          renderExpressionList();
          requestDraw();
          saveToStorage();
        };
        actions.append(statsBtn, connBtn);
        body.appendChild(actions);

        if (item.showStats) {
          const xs = item.rows.map((r) => parseFloat(r.x)).filter(Number.isFinite);
          const ys = item.rows.map((r) => parseFloat(r.y)).filter(Number.isFinite);
          const st = M.summaryStats(ys);
          if (st) {
            const rVal = xs.length >= 2 && ys.length >= 2 ? M.statCorr(xs, ys) : NaN;
            const card = document.createElement("div");
            card.className = "stats-card";
            const cells = [
              ["n", st.n],
              ["x̄", M.formatNumber(st.mean, 3)],
              ["med", M.formatNumber(st.median, 3)],
              ["s", M.formatNumber(st.stdev, 3)],
              ["σ", M.formatNumber(st.stdevp, 3)],
              ["IQR", M.formatNumber(st.iqr, 3)],
              ["min", M.formatNumber(st.min, 3)],
              ["Q1", M.formatNumber(st.q1, 3)],
              ["Q3", M.formatNumber(st.q3, 3)],
              ["max", M.formatNumber(st.max, 3)],
              ["Σ", M.formatNumber(st.total, 3)],
              ["r", Number.isFinite(rVal) ? M.formatNumber(rVal, 3) : "—"],
            ];
            card.innerHTML = cells.map(([k, v]) => `<div class="stats-cell"><span>${k}</span><b>${v}</b></div>`).join("");
            body.appendChild(card);
          }
        }
      } else if (item.type === "image") {
        row.onclick = () => {
          focusedItemId = item.id;
          document.querySelectorAll(".expr-row").forEach((el) => el.classList.toggle("focused", el.dataset.id === item.id));
          requestDraw();
        };
        const hdr = document.createElement("div");
        hdr.className = "expr-input-line img-card-header";
        const nameInp = document.createElement("input");
        nameInp.type = "text";
        nameInp.className = "img-name-input";
        nameInp.value = item.name || "Image";
        nameInp.placeholder = "Image name";
        nameInp.oninput = () => { item.name = nameInp.value; saveToStorage(); };
        const del = document.createElement("button");
        del.type = "button";
        del.className = "delete-btn";
        del.style.opacity = "0.7";
        del.textContent = "✕";
        del.title = "Remove image";
        del.onclick = (e) => { e.stopPropagation(); deleteItem(item.id); };
        hdr.append(nameInp, del);
        body.appendChild(hdr);

        const grid = document.createElement("div");
        grid.className = "img-props-grid";
        const mkField = (label, key, opts = {}) => {
          const wrap = document.createElement("label");
          wrap.className = "img-prop-field";
          const lbl = document.createElement("span");
          lbl.textContent = label;
          const inp = document.createElement("input");
          inp.type = "number";
          inp.dataset.imgField = `${item.id}_${key}`;
          inp.step = opts.step || "any";
          if (opts.min !== undefined) inp.min = String(opts.min);
          if (opts.max !== undefined) inp.max = String(opts.max);
          inp.value = String(M.formatNumber(item[key], 3));
          inp.oninput = () => {
            const v = parseFloat(inp.value);
            if (!Number.isFinite(v)) return;
            if (key === "width" || key === "height") item[key] = Math.max(0.01, Math.abs(v));
            else if (key === "opacity") item[key] = Math.max(0, Math.min(1, v));
            else item[key] = v;
            requestDraw();
            saveToStorage();
          };
          wrap.append(lbl, inp);
          return wrap;
        };
        grid.append(
          mkField("Center X", "cx"),
          mkField("Center Y", "cy"),
          mkField("Width", "width", { min: 0.01 }),
          mkField("Height", "height", { min: 0.01 }),
          mkField("Opacity", "opacity", { step: "0.05", min: 0, max: 1 }),
          mkField("Angle°", "angle", { step: "1" })
        );
        body.appendChild(grid);
      } else {
        // Live Desmos/MathQuill-style visual equation editor (^, _, /, √, ∫, d/d[var])
        const line = document.createElement("div");
        line.className = "expr-input-line";

        // Upgrade legacy item.integral into mathTree seamlessly
        if (!item.mathTree && item.integral) {
          item.mathTree = [{
            t: "int",
            lo: window.MathEditorUtil.parseItems(item.integral.lo || ""),
            hi: window.MathEditorUtil.parseItems(item.integral.hi || ""),
            body: window.MathEditorUtil.parseItems(item.integral.body || ""),
            v: window.MathEditorUtil.parseItems(item.integral.v || "x"),
          }];
          item.integral = null;
        }

        const editor = new window.MathEditor({
          initialItems: item.mathTree ? JSON.parse(JSON.stringify(item.mathTree)) : undefined,
          initialExpr: item.mathTree ? "" : item.expr,
          placeholder: "",
          onFocus: () => {
            focusedItemId = item.id;
            focusedSubInputEl = null;
            document.querySelectorAll(".expr-row").forEach((el) => el.classList.toggle("focused", el.dataset.id === item.id));
          },
          onSpecialRow: (kind) => {
            pushUndo();
            const idx = items.findIndex((x) => x.id === item.id);
            if (idx < 0) return false;
            const replacement = makeItem({ type: kind, color: item.color, folderId: item.folderId });
            items[idx] = replacement;
            focusedItemId = replacement.id;
            hideAutocomplete();
            recomputeAll();
            renderExpressionList();
            requestDraw();
            saveToStorage();
            if (kind === "table") {
              const firstCell = document.querySelector(`[data-cell="${replacement.id}_x_0"]`);
              if (firstCell) firstCell.focus();
            }
            return true;
          },
          onChange: (exprStr, treeJson) => {
            const hadSlider = Boolean(item.slider);
            const prevInfo = evalCache.byId[item.id];
            const prevKind = prevInfo ? prevInfo.kind : "";
            item.expr = exprStr;
            item.mathTree = treeJson;
            recomputeAll();
            const nowHasSlider = Boolean(item.slider);
            const info = evalCache.byId[item.id];
            const nowKind = info ? info.kind : "";
            if (hadSlider !== nowHasSlider || (prevKind !== nowKind && (nowKind === "polar" || nowKind === "parametric" || prevKind === "polar" || prevKind === "parametric"))) {
              renderExpressionList();
              const refreshedEd = editorsById.get(item.id);
              if (refreshedEd) {
                refreshedEd.focus();
              }
            } else {
              updateRowMeta(item);
            }
            requestDraw();
            saveToStorage();
          },
          onEnter: () => {
            pushUndo();
            const last = items[items.length - 1];
            const blank = makeItem({ type: "expr", expr: "", folderId: last ? last.folderId : null });
            items.push(blank);
            focusedItemId = blank.id;
            renderExpressionList();
            focusExprInput(blank.id);
            saveToStorage();
          },
          onBackspaceEmpty: () => {
            if (items.length <= 1) return;
            const idx = items.findIndex((x) => x.id === item.id);
            const prev = items[idx - 1];
            deleteItem(item.id);
            if (prev) focusExprInput(prev.id);
          },
          onArrowRow: (dir) => {
            const idx = items.findIndex((x) => x.id === item.id);
            const target = dir > 0
              ? items.slice(idx + 1).find((x) => x.type === "expr")
              : items.slice(0, idx).reverse().find((x) => x.type === "expr");
            if (target) focusExprInput(target.id);
          },
        });
        editor.el.dataset.input = item.id;
        editorsById.set(item.id, editor);

        const inlineRes = document.createElement("span");
        inlineRes.className = "expr-inline-result";
        inlineRes.dataset.inlineRes = item.id;

        const dup = document.createElement("button");
        dup.className = "delete-btn";
        dup.textContent = "⧉";
        dup.title = "Duplicate expression";
        dup.onclick = () => {
          pushUndo();
          const idx = items.findIndex((x) => x.id === item.id);
          const clone = makeItem(JSON.parse(JSON.stringify(Object.assign({}, item, { id: undefined }))));
          items.splice(idx + 1, 0, clone);
          recomputeAll();
          renderExpressionList();
          requestDraw();
          saveToStorage();
        };

        const del = document.createElement("button");
        del.className = "delete-btn";
        del.textContent = "✕";
        del.title = "Delete expression";
        del.onclick = (e) => { e.stopPropagation(); deleteItem(item.id); };
        const brailleView = document.createElement("div");
        brailleView.className = "braille-expr-view";
        brailleView.dataset.brailleView = item.id;
        brailleView.tabIndex = 0;
        if (window.Braille && renderer.options.brailleMode) {
          brailleView.textContent = window.Braille.toBraille(item.expr || "", renderer.options.brailleCode || "nemeth");
        }
        brailleView.title = item.expr || "Braille expression";
        brailleView.onclick = () => {
          focusedItemId = item.id;
          document.querySelectorAll(".expr-row").forEach((el) => el.classList.toggle("focused", el.dataset.id === item.id));
          editor.focus();
        };
        line.append(brailleView, editor.el, inlineRes, dup, del);
        body.appendChild(line);

        const meta = document.createElement("div");
        meta.className = "expr-meta";
        meta.dataset.meta = item.id;
        body.appendChild(meta);

        // Slider UI for variable assignments (with speed + loop controls!)
        const info = evalCache.byId[item.id];
        if (info && info.kind === "var_assign" && item.slider && typeof info.result === "number") {
          item.slider.speed = item.slider.speed || 1;
          item.slider.loop = item.slider.loop || "bounce"; // "bounce" | "repeat" | "once"

          const sRow = document.createElement("div");
          sRow.className = "slider-row";

          const playBtn = document.createElement("button");
          playBtn.className = "play-btn" + (item.slider.playing ? " playing" : "");
          playBtn.textContent = item.slider.playing ? "❚❚" : "▶";
          playBtn.title = "Animate slider";
          playBtn.onclick = () => {
            item.slider.playing = !item.slider.playing;
            playBtn.classList.toggle("playing", item.slider.playing);
            playBtn.textContent = item.slider.playing ? "❚❚" : "▶";
            ensureAnimLoop();
          };

          const minIn = document.createElement("input");
          minIn.className = "slider-bound";
          minIn.type = "number";
          minIn.step = "any";
          minIn.value = item.slider.min;
          minIn.title = "Slider minimum";

          const range = document.createElement("input");
          range.className = "slider-range";
          range.type = "range";
          range.min = item.slider.min;
          range.max = item.slider.max;
          range.step = item.slider.step;
          range.value = info.result;
          range.dataset.slider = item.id;

          const maxIn = document.createElement("input");
          maxIn.className = "slider-bound";
          maxIn.type = "number";
          maxIn.step = "any";
          maxIn.value = item.slider.max;
          maxIn.title = "Slider maximum";

          const spdBtn = document.createElement("button");
          spdBtn.className = "mini-btn slider-opt";
          spdBtn.title = "Animation speed";
          spdBtn.textContent = `${item.slider.speed}×`;
          spdBtn.onclick = () => {
            const speeds = [0.5, 1, 2, 4];
            const nxt = speeds[(speeds.indexOf(item.slider.speed) + 1) % speeds.length];
            item.slider.speed = nxt;
            spdBtn.textContent = `${nxt}×`;
            saveToStorage();
          };

          const loopBtn = document.createElement("button");
          loopBtn.className = "mini-btn slider-opt";
          const loopIcons = { bounce: "⇄", repeat: "↻", once: "→|" };
          loopBtn.title = "Animation loop mode";
          loopBtn.textContent = loopIcons[item.slider.loop] || "⇄";
          loopBtn.onclick = () => {
            const modes = ["bounce", "repeat", "once"];
            const nxt = modes[(modes.indexOf(item.slider.loop) + 1) % modes.length];
            item.slider.loop = nxt;
            loopBtn.textContent = loopIcons[nxt];
            saveToStorage();
          };

          minIn.onchange = () => {
            const v = parseFloat(minIn.value);
            if (Number.isFinite(v)) { item.slider.min = v; range.min = v; saveToStorage(); }
          };
          maxIn.onchange = () => {
            const v = parseFloat(maxIn.value);
            if (Number.isFinite(v)) { item.slider.max = v; range.max = v; saveToStorage(); }
          };
          range.oninput = () => {
            const name = info.parsed.name;
            item.expr = `${name} = ${M.formatNumber(parseFloat(range.value), 4)}`;
            const ed = editorsById.get(item.id);
            if (ed) {
              ed.setFromExpr(item.expr);
              item.mathTree = ed.toJSON();
            }
            recomputeAll();
            updateAllMeta();
            requestDraw();
            saveToStorage();
          };

          sRow.append(playBtn, minIn, range, maxIn, spdBtn, loopBtn);
          body.appendChild(sRow);
        }

        // Domain bounds for polar / parametric curves
        if (info && (info.kind === "polar" || info.kind === "parametric")) {
          const tb = document.createElement("div");
          tb.className = "t-bounds";
          const varSym = info.kind === "polar" ? "θ" : "t";
          const tMinIn = document.createElement("input");
          tMinIn.type = "number";
          tMinIn.step = "any";
          tMinIn.value = Number(item.tMin.toFixed(3));
          const tMaxIn = document.createElement("input");
          tMaxIn.type = "number";
          tMaxIn.step = "any";
          tMaxIn.value = Number(item.tMax.toFixed(3));
          tMinIn.onchange = () => { const v = parseFloat(tMinIn.value); if (Number.isFinite(v)) { item.tMin = v; requestDraw(); saveToStorage(); } };
          tMaxIn.onchange = () => { const v = parseFloat(tMaxIn.value); if (Number.isFinite(v)) { item.tMax = v; requestDraw(); saveToStorage(); } };
          const span1 = document.createElement("span"); span1.textContent = `≤ ${varSym} ≤`;
          tb.append(tMinIn, span1, tMaxIn);
          body.appendChild(tb);
        }
      }

      row.appendChild(body);
      exprListEl.appendChild(row);
      if (item.type === "expr") updateRowMeta(item);
    }
  }

  function updateAllMeta() {
    for (const item of items) {
      if (item.type === "expr") {
        updateRowMeta(item);
        const prettyEl = document.querySelector(`[data-pretty="${item.id}"]`);
        if (prettyEl) {
          const pTxt = prettyMath(item.expr);
          prettyEl.textContent = pTxt && pTxt !== item.expr ? pTxt : "";
        }
      }
    }
  }

  function syncSliderValues(itemId) {
    const info = evalCache.byId[itemId];
    const range = document.querySelector(`[data-slider="${itemId}"]`);
    if (range && info && typeof info.result === "number" && Number.isFinite(info.result)) {
      range.value = info.result;
    }
  }

  function focusExprInput(id) {
    focusedItemId = id;
    const ed = editorsById.get(id);
    if (ed) { ed.focus(); return; }
    const el = document.querySelector(`[data-input="${id}"]`);
    if (el) el.focus();
  }

  function deleteItem(id) {
    pushUndo();
    renderer.pinnedPoints.clear();
    items = items.filter((it) => it.id !== id);
    if (!items.length) items.push(makeItem({ type: "expr", expr: "" }));
    recomputeAll();
    renderExpressionList();
    requestDraw();
    saveToStorage();
  }

  // ── Slider Animation Loop ────────────────────────────────────────────────
  function ensureAnimLoop() {
    if (animRaf !== null) return;
    lastAnimTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.06, (now - lastAnimTime) / 1000);
      lastAnimTime = now;
      let anyPlaying = false;
      for (const item of items) {
        if (!item.slider || !item.slider.playing) continue;
        const info = evalCache.byId[item.id];
        if (!info || info.kind !== "var_assign" || typeof info.result !== "number") {
          item.slider.playing = false;
          continue;
        }
        anyPlaying = true;
        const min = item.slider.min;
        const max = item.slider.max;
        const mult = item.slider.speed || 1;
        const speed = (max - min) * 0.25 * mult;
        const loop = item.slider.loop || "bounce";
        let next = info.result + item.slider.dir * speed * dt;
        if (next >= max) {
          if (loop === "bounce") { next = max; item.slider.dir = -1; }
          else if (loop === "repeat") { next = min; item.slider.dir = 1; }
          else { next = max; item.slider.playing = false; }
        } else if (next <= min) {
          if (loop === "bounce") { next = min; item.slider.dir = 1; }
          else if (loop === "repeat") { next = max; item.slider.dir = -1; }
          else { next = min; item.slider.playing = false; }
        }
        if (item.slider.step >= 1) next = Math.round(next);
        item.expr = `${info.parsed.name} = ${M.formatNumber(next, 3)}`;
        const ed = editorsById.get(item.id);
        if (ed) {
          ed.setFromExpr(item.expr);
          item.mathTree = ed.toJSON();
        }
        const rangeEl = document.querySelector(`[data-slider="${item.id}"]`);
        if (rangeEl) rangeEl.value = next;
      }
      if (anyPlaying) {
        recomputeAll();
        updateAllMeta();
        requestDraw();
        animRaf = requestAnimationFrame(tick);
      } else {
        animRaf = null;
        saveToStorage();
      }
    };
    animRaf = requestAnimationFrame(tick);
  }

  // ── Style Popover ────────────────────────────────────────────────────────
  function buildSwatches() {
    const wrap = $("color-swatches");
    wrap.innerHTML = "";
    for (const c of COLORS) {
      const sw = document.createElement("button");
      sw.className = "swatch";
      sw.style.background = c;
      sw.dataset.color = c;
      sw.onclick = () => {
        const item = items.find((x) => x.id === activeStyleItemId);
        if (!item) return;
        item.color = c;
        syncStylePopover(item);
        recomputeAll();
        renderExpressionList();
        requestDraw();
        saveToStorage();
      };
      wrap.appendChild(sw);
    }
  }

  function syncStylePopover(item) {
    document.querySelectorAll(".swatch").forEach((el) => el.classList.toggle("selected", el.dataset.color === item.color));
    document.querySelectorAll("[data-lstyle]").forEach((el) => el.classList.toggle("active", el.dataset.lstyle === item.lineStyle));
    $("style-width").value = item.lineWidth;
    $("width-val").textContent = Number(item.lineWidth).toFixed(1);
    $("style-opacity").value = item.opacity;
    $("opacity-val").textContent = `${Math.round(item.opacity * 100)}%`;
    $("style-connect").checked = Boolean(item.connectPoints);
    $("style-label").checked = Boolean(item.showLabel);
  }

  function openStylePopover(item, anchorEl) {
    activeStyleItemId = item.id;
    const pop = $("style-popover");
    syncStylePopover(item);
    const rect = anchorEl.getBoundingClientRect();
    pop.style.left = `${Math.min(window.innerWidth - 224, rect.right + 8)}px`;
    pop.style.top = `${Math.min(window.innerHeight - 280, Math.max(54, rect.top))}px`;
    pop.classList.remove("hidden");
  }

  // ── Desmos-Style Smart Autocomplete Popup (Graphing Calculator only) ────
  const AUTOCOMPLETE_ENTRIES = [
    { key: "int", action: "integral", desc: "Definite Integral ∫ (with bound slots)" },
    { key: "sum", insert: "∑(k=1, 10, ", desc: "Summation ∑" },
    { key: "prod", insert: "∏(k=1, 5, ", desc: "Product ∏" },
    { key: "deriv", insert: "d/dx(", desc: "Derivative d/dx" },
    { key: "sqrt", insert: "√(", desc: "Square root" },
    { key: "cbrt", insert: "cbrt(", desc: "Cube root" },
    { key: "table", action: "table", desc: "Insert interactive Table" },
    { key: "note", action: "note", desc: "Insert Note" },
    { key: "folder", action: "folder", desc: "Insert Folder" },
    { key: "pi", insert: "π", desc: "3.14159…" },
    { key: "theta", insert: "θ", desc: "Polar angle θ" },
    { key: "tau", insert: "τ", desc: "2π" },
    { key: "inf", insert: "∞", desc: "Infinity ∞" },
    { key: "sin", insert: "sin(", desc: "Sine" },
    { key: "cos", insert: "cos(", desc: "Cosine" },
    { key: "tan", insert: "tan(", desc: "Tangent" },
    { key: "csc", insert: "csc(", desc: "Cosecant" },
    { key: "sec", insert: "sec(", desc: "Secant" },
    { key: "cot", insert: "cot(", desc: "Cotangent" },
    { key: "asin", insert: "sin⁻¹(", desc: "Inverse sine" },
    { key: "acos", insert: "cos⁻¹(", desc: "Inverse cosine" },
    { key: "atan", insert: "tan⁻¹(", desc: "Inverse tangent" },
    { key: "acsc", insert: "csc⁻¹(", desc: "Inverse cosecant" },
    { key: "asec", insert: "sec⁻¹(", desc: "Inverse secant" },
    { key: "acot", insert: "cot⁻¹(", desc: "Inverse cotangent" },
    { key: "sinh", insert: "sinh(", desc: "Hyperbolic sine" },
    { key: "cosh", insert: "cosh(", desc: "Hyperbolic cosine" },
    { key: "tanh", insert: "tanh(", desc: "Hyperbolic tangent" },
    { key: "csch", insert: "csch(", desc: "Hyperbolic cosecant" },
    { key: "sech", insert: "sech(", desc: "Hyperbolic secant" },
    { key: "coth", insert: "coth(", desc: "Hyperbolic cotangent" },
    { key: "ln", insert: "ln(", desc: "Natural log" },
    { key: "log", insert: "log(", desc: "Log base 10 / log(x, b)" },
    { key: "exp", insert: "exp(", desc: "eˣ" },
    { key: "abs", insert: "|", desc: "Absolute value" },
    { key: "histogram", insert: "histogram(", desc: "Histogram chart" },
    { key: "boxplot", insert: "boxplot(", desc: "Box & whisker plot" },
    { key: "dotplot", insert: "dotplot(", desc: "Dot plot" },
    { key: "normaldist", insert: "normaldist(", desc: "Normal distribution" },
    { key: "tdist", insert: "tdist(", desc: "Student t-distribution" },
    { key: "chisqdist", insert: "chisqdist(", desc: "Chi-square distribution" },
    { key: "uniformdist", insert: "uniformdist(", desc: "Uniform distribution" },
    { key: "binomialdist", insert: "binomialdist(", desc: "Binomial distribution" },
    { key: "poissondist", insert: "poissondist(", desc: "Poisson distribution" },
    { key: "mean", insert: "mean(", desc: "Mean" },
    { key: "median", insert: "median(", desc: "Median" },
    { key: "min", insert: "min(", desc: "Minimum" },
    { key: "max", insert: "max(", desc: "Maximum" },
    { key: "quartile", insert: "quartile(", desc: "Quartile (1, 2, 3)" },
    { key: "quantile", insert: "quantile(", desc: "Quantile" },
    { key: "stdev", insert: "stdev(", desc: "Sample stdev (s)" },
    { key: "stdevp", insert: "stdevp(", desc: "Population stdev (σ)" },
    { key: "var", insert: "var(", desc: "Sample variance" },
    { key: "varp", insert: "varp(", desc: "Population variance" },
    { key: "mad", insert: "mad(", desc: "Mean absolute deviation" },
    { key: "total", insert: "total(", desc: "Sum of list" },
    { key: "length", insert: "length(", desc: "Length of list" },
    { key: "cov", insert: "cov(", desc: "Sample covariance" },
    { key: "covp", insert: "covp(", desc: "Population covariance" },
    { key: "corr", insert: "corr(", desc: "Correlation r" },
    { key: "repeat", insert: "repeat(", desc: "Repeat value/list" },
    { key: "join", insert: "join(", desc: "Join lists" },
    { key: "sort", insert: "sort(", desc: "Sort list" },
    { key: "shuffle", insert: "shuffle(", desc: "Shuffle list" },
    { key: "unique", insert: "unique(", desc: "Unique values" },
    { key: "lcm", insert: "lcm(", desc: "Least common multiple" },
    { key: "gcd", insert: "gcd(", desc: "Greatest common divisor" },
    { key: "mod", insert: "mod(", desc: "Modulo" },
    { key: "ceil", insert: "ceil(", desc: "Ceiling" },
    { key: "floor", insert: "floor(", desc: "Floor" },
    { key: "round", insert: "round(", desc: "Round" },
    { key: "sign", insert: "sign(", desc: "Sign (-1, 0, 1)" },
    { key: "nPr", insert: "nPr(", desc: "Permutations" },
    { key: "nCr", insert: "nCr(", desc: "Combinations" },
    { key: "distance", insert: "distance(", desc: "Distance between points" },
    { key: "midpoint", insert: "midpoint(", desc: "Midpoint" },
    { key: "polygon", insert: "polygon(", desc: "Shaded polygon" },
    { key: "regression", insert: "y1 ~ m*x1 + b", desc: "Linear regression" },
  ];

  let acEl = null;
  let acVisible = false;
  let acItems = [];
  let acIndex = 0;
  let acTarget = null; // { input, item, start, end }

  function ensureAcEl() {
    if (!acEl) {
      acEl = document.createElement("div");
      acEl.className = "autocomplete-pop hidden";
      document.body.appendChild(acEl);
    }
    return acEl;
  }

  function hideAutocomplete() {
    acVisible = false;
    acItems = [];
    if (acEl) acEl.classList.add("hidden");
  }

  function renderAutocompleteList() {
    const el = ensureAcEl();
    el.innerHTML = "";
    acItems.forEach((entry, idx) => {
      const b = document.createElement("button");
      b.className = "ac-item" + (idx === acIndex ? " selected" : "");
      b.innerHTML = `<span class="ac-key">${entry.key}</span><span class="ac-desc">${entry.desc}</span>`;
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => {
        if (acTarget) applyAutocomplete(entry, acTarget.input, acTarget.item);
      };
      el.appendChild(b);
    });
  }

  function applyAutocomplete(entry, input, item) {
    if (entry.action === "integral") {
      focusedItemId = item.id;
      hideAutocomplete();
      openVisualIntegralInCurrentRow();
      return;
    }
    if (entry.action) {
      pushUndo();
      const idx = items.findIndex((x) => x.id === item.id);
      const created = makeItem({ type: entry.action, folderId: item.folderId });
      items[idx] = created;
      focusedItemId = created.id;
      hideAutocomplete();
      recomputeAll();
      renderExpressionList();
      requestDraw();
      saveToStorage();
      return;
    }
    const start = acTarget ? acTarget.start : input.selectionStart;
    const end = acTarget ? acTarget.end : input.selectionEnd;
    input.value = input.value.slice(0, start) + entry.insert + input.value.slice(end);
    const caret = start + entry.insert.length;
    input.setSelectionRange(caret, caret);
    hideAutocomplete();
    input.focus();
    item.expr = input.value;
    recomputeAll();
    updateAllMeta();
    requestDraw();
    saveToStorage();
  }

  function updateAutocomplete(input, item) {
    const caret = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0, caret);
    const m = /([a-zA-Z]{2,})$/.exec(before);
    if (!m) { hideAutocomplete(); return; }
    const word = m[1].toLowerCase();
    const matches = AUTOCOMPLETE_ENTRIES
      .filter((e) => e.key.startsWith(word) && e.key !== word)
      .slice(0, 6);
    if (!matches.length) {
      const exact = AUTOCOMPLETE_ENTRIES.find((e) => e.key === word);
      if (!exact) { hideAutocomplete(); return; }
      acItems = [exact];
    } else {
      acItems = matches;
    }
    acIndex = 0;
    acTarget = { input, item, start: caret - m[1].length, end: caret };
    const el = ensureAcEl();
    const rect = input.getBoundingClientRect();
    el.style.left = `${Math.min(window.innerWidth - 260, rect.left)}px`;
    el.style.top = `${Math.min(window.innerHeight - 220, rect.bottom + 4)}px`;
    renderAutocompleteList();
    el.classList.remove("hidden");
    acVisible = true;
  }

  // Clicking blank space below the last expression creates & focuses a new line (Desmos behavior)
  exprListEl.addEventListener("click", (e) => {
    if (e.target !== exprListEl) return;
    const last = items[items.length - 1];
    if (last && last.type === "expr" && !last.expr.trim()) {
      focusExprInput(last.id);
      return;
    }
    pushUndo();
    const created = makeItem({ type: "expr", expr: "" });
    items.push(created);
    recomputeAll();
    renderExpressionList();
    focusExprInput(created.id);
    saveToStorage();
  });

  // Prevent clicking brand logo from leaving during Test Lockdown Mode
  const brandHomeLink = $("brand-home-link");
  if (brandHomeLink) {
    brandHomeLink.addEventListener("click", (e) => {
      if (lockdown.active) {
        e.preventDefault();
        window.__varsnaPromptUnlock();
      }
    });
  }

  // ── Keypad (Exact Desmos Layout + Alphabetical ABC Layer) ──────────────
  const DESMOS_LEFT_KEYS = [
    { label: "x", ins: "x" }, { label: "y", ins: "y" }, { label: "a²", ins: "^2" }, { label: "aᵇ", ins: "^" },
    { label: "(", ins: "(" }, { label: ")", ins: ")" }, { label: "<", ins: "<" }, { label: ">" , ins: ">" },
    { label: "|a|", ins: "|", pair: "|" }, { label: ",", ins: ", " }, { label: "≤", ins: "≤" }, { label: "≥", ins: "≥" },
    { label: "A B C", action: "toggle_abc", cls: "kp-abc-toggle" }, { label: "aₓ", ins: "_" }, { label: "√", ins: "sqrt(" }, { label: "π", ins: "π" },
  ];
  const DESMOS_MID_KEYS = [
    { label: "7", ins: "7", cls: "kp-num" }, { label: "8", ins: "8", cls: "kp-num" }, { label: "9", ins: "9", cls: "kp-num" }, { label: "÷", ins: "/" },
    { label: "4", ins: "4", cls: "kp-num" }, { label: "5", ins: "5", cls: "kp-num" }, { label: "6", ins: "6", cls: "kp-num" }, { label: "×", ins: "*" },
    { label: "1", ins: "1", cls: "kp-num" }, { label: "2", ins: "2", cls: "kp-num" }, { label: "3", ins: "3", cls: "kp-num" }, { label: "−", ins: "-" },
    { label: "0", ins: "0", cls: "kp-num" }, { label: ".", ins: "." }, { label: "=", ins: "=" }, { label: "+", ins: "+" },
  ];
  // Desmos's ABC keyboard is alphabetical (a–z) with ~, subscript, brackets, and 123 return.
  const DESMOS_ABC_ROWS = [
    ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
    ["k", "l", "m", "n", "o", "p", "q", "r", "s", "t"],
    ["u", "v", "w", "x", "y", "z", "~", "_", "[", "]"],
    [
      { label: "123", action: "toggle_abc", cls: "abc-util" },
      { label: "θ", ins: "θ" },
      { label: "′", ins: "'" },
      { label: "!", ins: "!" },
      { label: "{", ins: "{" },
      { label: "}", ins: "}" },
      { label: ":", ins: ":" },
      { label: "←", action: "left", cls: "abc-util" },
      { label: "⌫", action: "backspace", cls: "abc-util" },
      { label: "↵", action: "enter", cls: "dkp-enter abc-util" },
    ],
  ];
  // Exact Desmos Graphing Calculator functions menu — nothing more, nothing less.
  const FUNCTIONS_MENU_CATS = [
    { title: "TRIG FUNCTIONS", items: ["sin(", "cos(", "tan(", "csc(", "sec(", "cot("] },
    { title: "INVERSE TRIG FUNCTIONS", items: ["asin(", "acos(", "atan(", "acsc(", "asec(", "acot("] },
    { title: "STATISTICS", items: ["mean(", "median(", "min(", "max(", "length(", "total(", "quartile(", "quantile(", "stdev(", "stdevp(", "var(", "varp(", "mad(", "cov(", "covp(", "corr("] },
    { title: "LIST OPERATIONS", items: ["repeat(", "join(", "sort(", "shuffle(", "unique("] },
    { title: "VISUALIZATIONS", items: ["histogram(", "dotplot(", "boxplot("] },
    { title: "PROBABILITY DISTRIBUTIONS", items: ["normaldist(", "tdist(", "chisqdist(", "uniformdist(", "binomialdist(", "poissondist("] },
    { title: "CALCULUS", items: [
      { label: "exp", ins: "exp(" },
      { label: "ln", ins: "ln(" },
      { label: "log", ins: "log(" },
      { html: "log<sub><i>a</i></sub>", ins: "logb(", title: "log base a: logₐ(x)" },
      { html: "<span style=\"display:inline-flex;flex-direction:column;line-height:0.9;font-size:10px;\"><span style=\"border-bottom:1px solid currentColor;padding:0 2px;\"><i>d</i></span><span><i>dx</i></span></span>", ins: "d/dx(", title: "Derivative d/dx(...)" },
      { html: "<i>f′</i>", ins: "f'(x)", title: "Prime derivative f'(x)" },
      { label: "∫", action: "integral", title: "Definite Integral ∫" },
      { label: "∑", ins: "sum(k=1, 10, ", title: "Summation ∑" },
      { label: "∏", ins: "prod(k=1, 5, ", title: "Product ∏" },
    ] },
    { title: "HYPERBOLIC TRIG FUNCTIONS", items: ["sinh(", "cosh(", "tanh(", "csch(", "sech(", "coth("] },
    { title: "NUMBER THEORY", items: ["lcm(", "gcd(", "mod(", "ceil(", "floor(", "round(", "sign(", "nPr(", "nCr("] },
    { title: "GEOMETRY", items: ["distance(", "midpoint(", "polygon("] },
  ];

  function renderKeypad() {
    const leftEl = $("dkp-left");
    const midEl = $("dkp-mid");
    const abcEl = $("dkp-abc");
    const funcsPop = $("functions-popover");
    if (!leftEl || !midEl || !funcsPop) return;

    leftEl.innerHTML = "";
    midEl.innerHTML = "";
    funcsPop.innerHTML = "";

    const buildKeys = (container, list) => {
      for (const k of list) {
        const btn = document.createElement("button");
        btn.className = "kp-key" + (k.cls ? ` ${k.cls}` : "");
        btn.textContent = k.label;
        btn.onmousedown = (e) => e.preventDefault();
        btn.onclick = () => handleKeypadPress(k);
        container.appendChild(btn);
      }
    };
    buildKeys(leftEl, DESMOS_LEFT_KEYS);
    buildKeys(midEl, DESMOS_MID_KEYS);

    if (abcEl) {
      abcEl.innerHTML = "";
      for (const row of DESMOS_ABC_ROWS) {
        const rowEl = document.createElement("div");
        rowEl.className = "dkp-abc-row";
        for (const entry of row) {
          const k = typeof entry === "string" ? { label: entry, ins: entry } : entry;
          const btn = document.createElement("button");
          btn.className = "kp-key" + (k.cls ? ` ${k.cls}` : "");
          btn.textContent = k.label;
          btn.onmousedown = (e) => e.preventDefault();
          btn.onclick = () => handleKeypadPress(k);
          rowEl.appendChild(btn);
        }
        abcEl.appendChild(rowEl);
      }
    }

    for (const cat of FUNCTIONS_MENU_CATS) {
      const sec = document.createElement("div");
      const ttl = document.createElement("div");
      ttl.className = "fn-cat-title";
      ttl.textContent = cat.title;
      const g = document.createElement("div");
      g.className = "fn-cat-grid";
      for (const entry of cat.items) {
        const item = typeof entry === "string" ? { ins: entry } : entry;
        const b = document.createElement("button");
        if (item.html) {
          b.innerHTML = item.html;
        } else {
          b.textContent = item.label || item.ins.split("(")[0].replace("[[1,2],[3,4]]", "[[…]]");
        }
        b.title = item.title || item.ins || "";
        b.onmousedown = (e) => e.preventDefault();
        b.onclick = () => {
          if (item.action === "integral") {
            openVisualIntegralInCurrentRow();
          } else {
            handleKeypadPress({ ins: item.ins });
          }
          funcsPop.classList.add("hidden");
        };
        g.appendChild(b);
      }
      sec.append(ttl, g);
      funcsPop.appendChild(sec);
    }
  }

  function openVisualIntegralInCurrentRow() {
    let target = items.find((x) => x.id === focusedItemId && x.type === "expr");
    if (!target) {
      target = makeItem({ type: "expr", expr: "" });
      items.push(target);
      focusedItemId = target.id;
      recomputeAll();
      renderExpressionList();
    }
    const ed = editorsById.get(target.id);
    if (ed) {
      pushUndo();
      ed.insertIntegral();
      ed.focus();
    }
  }

  function handleKeypadPress(k) {
    if (k.action === "toggle_abc") {
      const inner = document.querySelector(".dkp-inner");
      const abcEl = $("dkp-abc");
      if (inner && abcEl) {
        const showingAbc = !abcEl.classList.contains("hidden");
        abcEl.classList.toggle("hidden", showingAbc);
        inner.classList.toggle("hidden", !showingAbc);
        $("functions-popover").classList.add("hidden");
      }
      return;
    }
    if (!focusedItemId) {
      const first = items.find((x) => x.type === "expr");
      if (first) focusExprInput(first.id);
    }
    const ed = editorsById.get(focusedItemId);
    if (ed) {
      if (k.action === "left") { ed.moveLeft(); ed.focus(); return; }
      if (k.action === "right") { ed.moveRight(); ed.focus(); return; }
      if (k.action === "backspace") { ed.backspace(); ed.focus(); return; }
      if (k.action === "enter") { ed.onEnter(); return; }
      if (k.pair) {
        ed.insertText(k.ins + k.pair);
        ed.moveLeft();
        ed.focus();
        return;
      }
      if (k.ins === "d/dx(") { ed.insertDeriv("x"); ed.focus(); return; }
      ed.insertText(k.ins || "");
      ed.focus();
      return;
    }
    const rowInput = document.querySelector(`[data-input="${focusedItemId}"]`);
    const input = (focusedSubInputEl && document.body.contains(focusedSubInputEl) && focusedSubInputEl.closest(`[data-id="${focusedItemId}"]`))
      ? focusedSubInputEl
      : rowInput;
    if (!input) return;

    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;

    if (k.action === "left") {
      const p = Math.max(0, start - 1);
      input.focus();
      input.setSelectionRange(p, p);
      return;
    }
    if (k.action === "backspace") {
      if (start !== end) {
        input.value = input.value.slice(0, start) + input.value.slice(end);
        input.setSelectionRange(start, start);
      } else if (start > 0) {
        input.value = input.value.slice(0, start - 1) + input.value.slice(end);
        input.setSelectionRange(start - 1, start - 1);
      }
    } else if (k.action === "enter") {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      return;
    } else if (k.pair) {
      const selected = input.value.slice(start, end);
      input.value = input.value.slice(0, start) + k.ins + selected + k.pair + input.value.slice(end);
      const caret = start + k.ins.length + selected.length;
      input.setSelectionRange(caret, caret);
    } else {
      input.value = input.value.slice(0, start) + k.ins + input.value.slice(end);
      const caret = start + k.ins.length;
      input.setSelectionRange(caret, caret);
    }
    input.focus();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // ── Theme, Settings & Bounds Sync ────────────────────────────────────────
  const MOON_ICON = `<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const SUN_ICON =
    `<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/>` +
    `<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;

  function setTheme(nextTheme, persist = true) {
    theme = nextTheme === "dark" ? "dark" : "light";
    document.body.dataset.theme = theme;
    renderer.options.theme = theme;
    const iconEl = $("theme-icon");
    if (iconEl) iconEl.innerHTML = theme === "dark" ? SUN_ICON : MOON_ICON;
    const btnEl = $("btn-theme");
    if (btnEl) btnEl.title = theme === "dark" ? "Switch to Light mode" : "Switch to Dark mode";
    const rcEl = $("opt-reverse-contrast");
    if (rcEl) rcEl.checked = theme === "dark";
    requestDraw();
    if (persist) saveToStorage();
  }

  function syncAngleUI() {
    angleIndicatorEl.textContent = angleMode.toUpperCase();
    document.querySelectorAll("[data-angle]").forEach((btn) =>
      btn.classList.toggle("active", btn.dataset.angle === angleMode)
    );
  }

  function syncSettingsUI() {
    const o = renderer.options;
    $("opt-projector").checked = Boolean(o.projector);
    if ($("opt-size-normal")) $("opt-size-normal").classList.toggle("active", !o.projector);
    if ($("opt-size-large")) $("opt-size-large").classList.toggle("active", Boolean(o.projector));
    if ($("opt-reverse-contrast")) $("opt-reverse-contrast").checked = theme === "dark";
    $("opt-grid").checked = Boolean(o.showGrid);
    $("opt-minor").checked = Boolean(o.showMinorGrid);
    $("opt-polar").checked = Boolean(o.polarGrid);
    if ($("opt-grid-cart")) $("opt-grid-cart").classList.toggle("active", !o.polarGrid);
    if ($("opt-grid-polar")) $("opt-grid-polar").classList.toggle("active", Boolean(o.polarGrid));
    $("opt-axes").checked = o.showAxes !== false;
    if ($("opt-xaxis")) $("opt-xaxis").checked = o.showXAxis !== false;
    if ($("opt-yaxis")) $("opt-yaxis").checked = o.showYAxis !== false;
    $("opt-numbers").checked = Boolean(o.showNumbers);
    $("opt-arrows").checked = Boolean(o.showArrows);
    $("opt-pi").checked = Boolean(o.piStep);
    if ($("opt-xstep")) $("opt-xstep").value = o.xStep || "";
    if ($("opt-ystep")) $("opt-ystep").value = o.yStep || "";
    if ($("opt-lock-vp")) $("opt-lock-vp").checked = Boolean(o.lockViewport);
    if ($("opt-braille")) $("opt-braille").checked = Boolean(o.brailleMode);
    document.body.dataset.braille = o.brailleMode ? "true" : "false";
    if ($("braille-options")) $("braille-options").classList.toggle("hidden", !o.brailleMode);
    if ($("opt-braille-nemeth")) $("opt-braille-nemeth").classList.toggle("active", o.brailleCode !== "ueb");
    if ($("opt-braille-ueb")) $("opt-braille-ueb").classList.toggle("active", o.brailleCode === "ueb");
    if ($("opt-braille-sixkey")) $("opt-braille-sixkey").checked = Boolean(o.brailleSixKey);
    if ($("bound-x-braille")) $("bound-x-braille").classList.toggle("hidden", !o.brailleMode);
    if ($("bound-y-braille")) $("bound-y-braille").classList.toggle("hidden", !o.brailleMode);
    // Refresh all Braille expression views whenever mode or code changes
    if (window.Braille) {
      const code = o.brailleCode || "nemeth";
      document.querySelectorAll("[data-braille-view]").forEach((el) => {
        const it = items.find((x) => x.id === el.dataset.brailleView);
        if (it) el.textContent = o.brailleMode ? window.Braille.toBraille(it.expr || "", code) : "";
      });
    }
    if ($("opt-xscale-lin")) $("opt-xscale-lin").classList.toggle("active", o.xScale !== "log");
    if ($("opt-xscale-log")) $("opt-xscale-log").classList.toggle("active", o.xScale === "log");
    if ($("opt-yscale-lin")) $("opt-yscale-lin").classList.toggle("active", o.yScale !== "log");
    if ($("opt-yscale-log")) $("opt-yscale-log").classList.toggle("active", o.yScale === "log");
    if ($("opt-complex")) $("opt-complex").checked = Boolean(o.complexMode);
    if ($("complex-hint")) $("complex-hint").classList.toggle("hidden", !o.complexMode);
    syncBoundsInputs();
  }

  function syncBoundsInputs() {
    const vp = renderer.viewport;
    const xMinStr = String(Number(vp.xMin.toFixed(4)));
    const xMaxStr = String(Number(vp.xMax.toFixed(4)));
    const yMinStr = String(Number(vp.yMin.toFixed(4)));
    const yMaxStr = String(Number(vp.yMax.toFixed(4)));
    $("bound-xmin").value = xMinStr;
    $("bound-xmax").value = xMaxStr;
    $("bound-ymin").value = yMinStr;
    $("bound-ymax").value = yMaxStr;
    if (window.Braille && renderer.options.brailleMode) {
      const code = renderer.options.brailleCode || "nemeth";
      const bx = $("bound-x-braille");
      const by = $("bound-y-braille");
      if (bx) bx.textContent = `${window.Braille.toBraille(xMinStr, code)}  ≤ x ≤  ${window.Braille.toBraille(xMaxStr, code)}`;
      if (by) by.textContent = `${window.Braille.toBraille(yMinStr, code)}  ≤ y ≤  ${window.Braille.toBraille(yMaxStr, code)}`;
    }
  }

  // ── Silky Smooth Canvas Camera: Inertia Pan, Eased Zoom, Box Zoom ────────
  let panState = null;
  let dragPointState = null;
  let dragImageState = null;
  let zoomBoxState = null;
  let camAnimRaf = null;
  let interactTimer = null;
  let inertiaVel = { vx: 0, vy: 0 };

  function markInteracting() {
    renderer.isInteracting = true;
    if (interactTimer) clearTimeout(interactTimer);
    interactTimer = setTimeout(() => {
      renderer.isInteracting = false;
      requestDraw();
    }, 110);
  }

  function animateViewportTo(target, duration = 220) {
    if (camAnimRaf) cancelAnimationFrame(camAnimRaf);
    const start = Object.assign({}, renderer.viewport);
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3); // smooth cubic ease-out
      renderer.viewport.xMin = start.xMin + (target.xMin - start.xMin) * ease;
      renderer.viewport.xMax = start.xMax + (target.xMax - start.xMax) * ease;
      renderer.viewport.yMin = start.yMin + (target.yMin - start.yMin) * ease;
      renderer.viewport.yMax = start.yMax + (target.yMax - start.yMax) * ease;
      renderer.isInteracting = p < 1;
      syncBoundsInputs();
      requestDraw();
      if (p < 1) {
        camAnimRaf = requestAnimationFrame(step);
      } else {
        camAnimRaf = null;
        renderer.isInteracting = false;
        saveToStorage();
      }
    };
    camAnimRaf = requestAnimationFrame(step);
  }

  function startInertia() {
    if (Math.hypot(inertiaVel.vx, inertiaVel.vy) < 0.04) return;
    if (camAnimRaf) cancelAnimationFrame(camAnimRaf);
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const friction = Math.pow(0.0018, dt);
      inertiaVel.vx *= friction;
      inertiaVel.vy *= friction;
      const xSpan = renderer.viewport.xMax - renderer.viewport.xMin;
      const ySpan = renderer.viewport.yMax - renderer.viewport.yMin;
      const dx = (inertiaVel.vx * dt * 60 / Math.max(1, renderer.width)) * xSpan;
      const dy = (inertiaVel.vy * dt * 60 / Math.max(1, renderer.height)) * ySpan;
      renderer.viewport.xMin -= dx; renderer.viewport.xMax -= dx;
      renderer.viewport.yMin += dy; renderer.viewport.yMax += dy;
      renderer.isInteracting = true;
      syncBoundsInputs();
      requestDraw();
      if (Math.hypot(inertiaVel.vx, inertiaVel.vy) > 0.15) {
        camAnimRaf = requestAnimationFrame(step);
      } else {
        camAnimRaf = null;
        renderer.isInteracting = false;
        requestDraw();
        saveToStorage();
      }
    };
    camAnimRaf = requestAnimationFrame(step);
  }

  function zoomAt(sx, sy, factor, smooth = false) {
    if (renderer.options.lockViewport) return;
    const vp = renderer.viewport;
    const mx = renderer.screenToX(sx);
    const my = renderer.screenToY(sy);
    let nxMin, nxMax, nyMin, nyMax;
    if (renderer.options.xScale === "log") {
      const lMin = Math.log10(Math.max(1e-12, vp.xMin));
      const lMax = Math.log10(Math.max(1e-11, vp.xMax));
      const lm = Math.log10(Math.max(1e-12, mx));
      const nlMin = lm - (lm - lMin) * factor;
      const nlMax = lm + (lMax - lm) * factor;
      if (nlMax - nlMin < 0.05 || nlMax - nlMin > 14) return;
      nxMin = Math.pow(10, nlMin);
      nxMax = Math.pow(10, nlMax);
    } else {
      nxMin = mx - (mx - vp.xMin) * factor;
      nxMax = mx + (vp.xMax - mx) * factor;
      if (nxMax - nxMin < 1e-8 || nxMax - nxMin > 1e10) return;
    }
    if (renderer.options.yScale === "log") {
      const lMin = Math.log10(Math.max(1e-12, vp.yMin));
      const lMax = Math.log10(Math.max(1e-11, vp.yMax));
      const lm = Math.log10(Math.max(1e-12, my));
      const nlMin = lm - (lm - lMin) * factor;
      const nlMax = lm + (lMax - lm) * factor;
      if (nlMax - nlMin < 0.05 || nlMax - nlMin > 14) return;
      nyMin = Math.pow(10, nlMin);
      nyMax = Math.pow(10, nlMax);
    } else {
      nyMin = my - (my - vp.yMin) * factor;
      nyMax = my + (vp.yMax - my) * factor;
    }
    if (nyMax - nyMin < 1e-8 || nyMax - nyMin > 1e10) return;
    if (smooth) {
      animateViewportTo({ xMin: nxMin, xMax: nxMax, yMin: nyMin, yMax: nyMax });
      return;
    }
    vp.xMin = nxMin; vp.xMax = nxMax; vp.yMin = nyMin; vp.yMax = nyMax;
    markInteracting();
    syncBoundsInputs();
    requestDraw();
    saveToStorage();
  }

  canvas.addEventListener("dblclick", (e) => {
    if (renderer.options.lockViewport) return;
    const rect = canvas.getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, 0.55, true);
  });

  canvas.addEventListener("mousedown", (e) => {
    if (camAnimRaf) { cancelAnimationFrame(camAnimRaf); camAnimRaf = null; }
    inertiaVel = { vx: 0, vy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Shift+Drag starts crisp box-zoom!
    if (e.shiftKey) {
      zoomBoxState = { x1: sx, y1: sy, x2: sx, y2: sy };
      renderer.zoomBox = zoomBoxState;
      canvas.style.cursor = "crosshair";
      return;
    }

    // Check if clicking a draggable point first!
    for (const dp of renderer.draggablePoints) {
      if (Math.hypot(dp.sx - sx, dp.sy - sy) < 13) {
        dragPointState = dp;
        canvas.classList.add("dragging");
        return;
      }
    }

    // Check selected image resize / rotate handles first!
    const imgHandle = renderer.hitTestImageHandle(sx, sy);
    if (imgHandle) {
      const imgItem = items.find((it) => it.id === imgHandle.itemId);
      if (imgItem) {
        pushUndo();
        const g = renderer._getImageGeometry(imgItem);
        const wx = renderer.screenToX(sx);
        const wy = renderer.screenToY(sy);
        const oppLocal = {
          tl: [g.w / 2, -g.h / 2],
          tr: [-g.w / 2, -g.h / 2],
          br: [-g.w / 2, g.h / 2],
          bl: [g.w / 2, g.h / 2],
          t:  [0, -g.h / 2],
          b:  [0, g.h / 2],
          r:  [-g.w / 2, 0],
          l:  [g.w / 2, 0],
        }[imgHandle.kind] || [0, 0];
        const anchorWx = g.cx + oppLocal[0] * g.ux.x + oppLocal[1] * g.uy.x;
        const anchorWy = g.cy + oppLocal[0] * g.ux.y + oppLocal[1] * g.uy.y;
        dragImageState = {
          item: imgItem,
          mode: imgHandle.kind,
          startCx: g.cx,
          startCy: g.cy,
          startW: g.w,
          startH: g.h,
          startAngle: g.angle,
          ux: g.ux,
          uy: g.uy,
          aspect: g.w / Math.max(0.01, g.h),
          startWx: wx,
          startWy: wy,
          startMouseAngle: Math.atan2(wy - g.cy, wx - g.cx),
          anchorWx,
          anchorWy,
        };
        canvas.style.cursor = imgHandle.kind === "rotate" ? "grabbing" : "move";
        return;
      }
    }

    // Check if clicking a key point to pin/unpin its label.
    const hit = renderer.hitTestHover(sx, sy);
    if (hit && hit.type === "keypoint") {
      const k = hit.point.key;
      if (renderer.pinnedPoints.has(k)) renderer.pinnedPoints.delete(k);
      else renderer.pinnedPoints.add(k);
      requestDraw();
      return;
    }

    // Check if clicking inside a placed image (select & move directly!).
    const bodyImg = renderer.hitTestImageBody(sx, sy);
    if (bodyImg) {
      pushUndo();
      focusedItemId = bodyImg.id;
      document.querySelectorAll(".expr-row").forEach((el) => el.classList.toggle("focused", el.dataset.id === bodyImg.id));
      dragImageState = {
        item: bodyImg,
        mode: "move",
        startCx: Number(bodyImg.cx) || 0,
        startCy: Number(bodyImg.cy) || 0,
        startWx: renderer.screenToX(sx),
        startWy: renderer.screenToY(sy),
      };
      canvas.style.cursor = "grabbing";
      requestDraw();
      return;
    }

    if (renderer.options.lockViewport) return;
    panState = {
      startX: sx,
      startY: sy,
      lastX: sx,
      lastY: sy,
      lastT: performance.now(),
      vp: Object.assign({}, renderer.viewport),
    };
    canvas.classList.add("dragging");
  });

  window.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (zoomBoxState) {
      zoomBoxState.x2 = sx;
      zoomBoxState.y2 = sy;
      renderer.zoomBox = zoomBoxState;
      requestDraw();
      return;
    }

    if (dragPointState) {
      const nx = Number(renderer.screenToX(sx).toFixed(2));
      const ny = Number(renderer.screenToY(sy).toFixed(2));
      const item = items.find((it) => it.id === dragPointState.itemId);
      if (item && dragPointState.ast) {
        const xNode = dragPointState.ast.x;
        const yNode = dragPointState.ast.y;
        const setSliderVar = (name, val) => {
          const sItem = items.find((it) => {
            const inf = evalCache.byId[it.id];
            return inf && inf.kind === "var_assign" && inf.parsed.name === name;
          });
          if (sItem) {
            sItem.expr = `${name} = ${val}`;
            const ed = editorsById.get(sItem.id);
            if (ed) {
              ed.setFromExpr(sItem.expr);
              sItem.mathTree = ed.toJSON();
            }
            const rng = document.querySelector(`[data-slider="${sItem.id}"]`);
            if (rng) rng.value = val;
          }
        };
        if (xNode.type === "ident" && yNode.type === "ident") {
          setSliderVar(xNode.name, nx);
          setSliderVar(yNode.name, ny);
        } else if (xNode.type === "num" || xNode.type === "neg") {
          item.expr = `(${nx}, ${ny})`;
          const inp = document.querySelector(`[data-input="${item.id}"]`);
          if (inp) inp.value = item.expr;
        } else if (xNode.type === "ident") {
          setSliderVar(xNode.name, nx);
        } else if (yNode.type === "ident") {
          setSliderVar(yNode.name, ny);
        }
        recomputeAll();
        updateAllMeta();
        requestDraw();
      }
      return;
    }

    if (dragImageState) {
      const st = dragImageState;
      const it = st.item;
      const wx = renderer.screenToX(sx);
      const wy = renderer.screenToY(sy);

      const syncImgFields = () => {
        ["cx", "cy", "width", "height", "angle"].forEach((k) => {
          const inp = document.querySelector(`[data-img-field="${it.id}_${k}"]`);
          if (inp && document.activeElement !== inp) inp.value = String(M.formatNumber(it[k], 3));
        });
      };

      if (st.mode === "move") {
        it.cx = st.startCx + (wx - st.startWx);
        it.cy = st.startCy + (wy - st.startWy);
      } else if (st.mode === "rotate") {
        const curMouseAngle = Math.atan2(wy - st.startCy, wx - st.startCx);
        let deg = st.startAngle + ((curMouseAngle - st.startMouseAngle) * 180) / Math.PI;
        if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        while (deg > 180) deg -= 360;
        while (deg <= -180) deg += 360;
        it.angle = deg;
      } else {
        const dx = wx - st.anchorWx;
        const dy = wy - st.anchorWy;
        const dlx = dx * st.ux.x + dy * st.ux.y;
        const dly = dx * st.uy.x + dy * st.uy.y;
        let newW = st.startW;
        let newH = st.startH;
        const signX = st.mode.includes("l") ? -1 : st.mode.includes("r") ? 1 : 0;
        const signY = st.mode.includes("b") ? -1 : st.mode.includes("t") ? 1 : 0;

        if (signX !== 0 && signY === 0) {
          newW = Math.max(0.2, signX * dlx);
          it.width = newW;
          it.cx = st.anchorWx + (signX * newW / 2) * st.ux.x;
          it.cy = st.anchorWy + (signX * newW / 2) * st.ux.y;
        } else if (signY !== 0 && signX === 0) {
          newH = Math.max(0.2, signY * dly);
          it.height = newH;
          it.cx = st.anchorWx + (signY * newH / 2) * st.uy.x;
          it.cy = st.anchorWy + (signY * newH / 2) * st.uy.y;
        } else if (signX !== 0 && signY !== 0) {
          newW = Math.max(0.2, signX * dlx);
          newH = Math.max(0.2, signY * dly);
          if (!e.shiftKey) {
            // Keep original aspect ratio locked by default (hold Shift to stretch freely).
            const scale = Math.max(newW / Math.max(0.01, st.startW), newH / Math.max(0.01, st.startH));
            newW = Math.max(0.2, st.startW * scale);
            newH = Math.max(0.2, st.startH * scale);
          }
          it.width = newW;
          it.height = newH;
          it.cx = st.anchorWx + (signX * newW / 2) * st.ux.x + (signY * newH / 2) * st.uy.x;
          it.cy = st.anchorWy + (signX * newW / 2) * st.ux.y + (signY * newH / 2) * st.uy.y;
        }
      }
      syncImgFields();
      requestDraw();
      return;
    }

    if (panState) {
      const now = performance.now();
      const dt = Math.max(8, now - panState.lastT);
      inertiaVel.vx = ((sx - panState.lastX) / dt) * 16.6;
      inertiaVel.vy = ((sy - panState.lastY) / dt) * 16.6;
      panState.lastX = sx;
      panState.lastY = sy;
      panState.lastT = now;

      const dx = sx - panState.startX;
      const dy = sy - panState.startY;
      if (renderer.options.xScale === "log") {
        const lMin = Math.log10(Math.max(1e-12, panState.vp.xMin));
        const lMax = Math.log10(Math.max(1e-11, panState.vp.xMax));
        const lShift = (dx / Math.max(1, renderer.width)) * (lMax - lMin);
        renderer.viewport.xMin = Math.pow(10, lMin - lShift);
        renderer.viewport.xMax = Math.pow(10, lMax - lShift);
      } else {
        const xSpan = panState.vp.xMax - panState.vp.xMin;
        const xShift = (dx / Math.max(1, renderer.width)) * xSpan;
        renderer.viewport.xMin = panState.vp.xMin - xShift;
        renderer.viewport.xMax = panState.vp.xMax - xShift;
      }
      if (renderer.options.yScale === "log") {
        const lMin = Math.log10(Math.max(1e-12, panState.vp.yMin));
        const lMax = Math.log10(Math.max(1e-11, panState.vp.yMax));
        const lShift = (dy / Math.max(1, renderer.height)) * (lMax - lMin);
        renderer.viewport.yMin = Math.pow(10, lMin + lShift);
        renderer.viewport.yMax = Math.pow(10, lMax + lShift);
      } else {
        const ySpan = panState.vp.yMax - panState.vp.yMin;
        const yShift = (dy / Math.max(1, renderer.height)) * ySpan;
        renderer.viewport.yMin = panState.vp.yMin + yShift;
        renderer.viewport.yMax = panState.vp.yMax + yShift;
      }
      markInteracting();
      syncBoundsInputs();
      requestDraw();
      return;
    }

    // Hover trace
    if (sx >= 0 && sy >= 0 && sx <= renderer.width && sy <= renderer.height) {
      const overDrag = renderer.draggablePoints.some((dp) => Math.hypot(dp.sx - sx, dp.sy - sy) < 13);
      const hitHandle = renderer.hitTestImageHandle(sx, sy);
      const hit = renderer.hitTestHover(sx, sy);
      const hitImg = !hitHandle && !overDrag && !(hit && hit.type === "keypoint") ? renderer.hitTestImageBody(sx, sy) : null;
      if (hitHandle) {
        if (hitHandle.kind === "rotate") canvas.style.cursor = "grab";
        else if (hitHandle.kind === "t" || hitHandle.kind === "b") canvas.style.cursor = "ns-resize";
        else if (hitHandle.kind === "l" || hitHandle.kind === "r") canvas.style.cursor = "ew-resize";
        else if (hitHandle.kind === "tl" || hitHandle.kind === "br") canvas.style.cursor = "nwse-resize";
        else canvas.style.cursor = "nesw-resize";
      } else if (hitImg) {
        canvas.style.cursor = "move";
      } else {
        canvas.style.cursor = "";
      }
      canvas.classList.toggle("pointer", overDrag || Boolean(hit && hit.type === "keypoint"));
      requestDraw();
    }
  });

  window.addEventListener("mouseup", () => {
    if (zoomBoxState) {
      const zb = zoomBoxState;
      zoomBoxState = null;
      renderer.zoomBox = null;
      canvas.style.cursor = "";
      if (Math.abs(zb.x2 - zb.x1) > 16 && Math.abs(zb.y2 - zb.y1) > 16) {
        const xMin = renderer.screenToX(Math.min(zb.x1, zb.x2));
        const xMax = renderer.screenToX(Math.max(zb.x1, zb.x2));
        const yMax = renderer.screenToY(Math.min(zb.y1, zb.y2));
        const yMin = renderer.screenToY(Math.max(zb.y1, zb.y2));
        animateViewportTo({ xMin, xMax, yMin, yMax }, 260);
      } else {
        requestDraw();
      }
    }
    if (dragImageState) {
      dragImageState = null;
      canvas.style.cursor = "";
      saveToStorage();
      requestDraw();
    }
    if (panState) {
      const moved = Math.hypot(panState.lastX - panState.startX, panState.lastY - panState.startY);
      const stale = performance.now() - panState.lastT > 80;
      panState = null;
      canvas.classList.remove("dragging");
      if (moved < 4) {
        let changed = false;
        if (renderer.pinnedPoints.size > 0) {
          // Clicking empty graph space unpins any stuck coordinate tooltips.
          renderer.pinnedPoints.clear();
          changed = true;
        }
        const curFocused = items.find((it) => it.id === focusedItemId);
        if (curFocused && curFocused.type === "image") {
          focusedItemId = null;
          document.querySelectorAll(".expr-row").forEach((el) => el.classList.remove("focused"));
          changed = true;
        }
        if (changed) requestDraw();
      }
      if (!stale && renderer.options.xScale !== "log" && renderer.options.yScale !== "log" && Math.hypot(inertiaVel.vx, inertiaVel.vy) > 1.2) {
        startInertia();
      } else {
        saveToStorage();
      }
    }
    if (dragPointState) {
      dragPointState = null;
      canvas.classList.remove("dragging");
      saveToStorage();
    }
  });

  canvas.addEventListener("mouseleave", () => {
    if (!panState && !dragPointState) {
      renderer.hoverKeyPoint = null;
      renderer.hoverTrace = null;
      requestDraw();
    }
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (renderer.options.lockViewport) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    // Scale gently with deltaY so MacBook trackpads feel smooth & precise instead of jumping!
    const delta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY;
    const clamped = Math.max(-100, Math.min(100, delta));
    const factor = Math.exp(clamped * 0.0062);
    zoomAt(sx, sy, factor);
  }, { passive: false });

  // Touch pan & pinch zoom
  let touchState = null;
  canvas.addEventListener("touchstart", (e) => {
    const rect = canvas.getBoundingClientRect();
    if (e.touches.length === 1) {
      touchState = { mode: "pan", x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top, vp: Object.assign({}, renderer.viewport) };
    } else if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      touchState = { mode: "pinch", dist: Math.hypot(dx, dy) };
    }
  }, { passive: true });
  canvas.addEventListener("touchmove", (e) => {
    if (!touchState) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    if (touchState.mode === "pan" && e.touches.length === 1) {
      const sx = e.touches[0].clientX - rect.left;
      const sy = e.touches[0].clientY - rect.top;
      const xSpan = touchState.vp.xMax - touchState.vp.xMin;
      const ySpan = touchState.vp.yMax - touchState.vp.yMin;
      renderer.viewport.xMin = touchState.vp.xMin - ((sx - touchState.x) / renderer.width) * xSpan;
      renderer.viewport.xMax = touchState.vp.xMax - ((sx - touchState.x) / renderer.width) * xSpan;
      renderer.viewport.yMin = touchState.vp.yMin + ((sy - touchState.y) / renderer.height) * ySpan;
      renderer.viewport.yMax = touchState.vp.yMax + ((sy - touchState.y) / renderer.height) * ySpan;
      requestDraw();
    } else if (touchState.mode === "pinch" && e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      if (touchState.dist > 10 && dist > 10) {
        const cx = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
        const cy = ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top;
        zoomAt(cx, cy, touchState.dist / dist);
        touchState.dist = dist;
      }
    }
  }, { passive: false });
  canvas.addEventListener("touchend", () => { touchState = null; saveToStorage(); });

  // ── Top Bar & Controls Wiring ────────────────────────────────────────────
  function loadPreset(preset) {
    pushUndo();
    graphTitleEl.value = preset.title;
    renderer.viewport = Object.assign({}, preset.viewport);
    renderer.options.polarGrid = Boolean(preset.polarGrid);
    renderer.options.piStep = Boolean(preset.piStep);
    renderer.pinnedPoints.clear();
    colorCursor = 0;
    tableCounter = 1;
    items = preset.items.map((spec) => makeItem(spec));
    focusedItemId = items[0] ? items[0].id : null;
    syncSettingsUI();
    recomputeAll();
    renderExpressionList();
    renderer.makeSquare();
    syncBoundsInputs();
    requestDraw();
    saveToStorage();
  }

  function initMenus() {
    const exMenu = $("examples-menu");
    for (const p of PRESETS) {
      const btn = document.createElement("button");
      btn.textContent = p.title;
      btn.onclick = () => {
        loadPreset(p);
        exMenu.classList.add("hidden");
      };
      exMenu.appendChild(btn);
    }

    $("btn-examples").onclick = (e) => { e.stopPropagation(); closePopovers("examples-menu"); exMenu.classList.toggle("hidden"); };
    $("btn-add").onclick = (e) => { e.stopPropagation(); closePopovers("add-menu"); $("add-menu").classList.toggle("hidden"); };
    $("btn-settings").onclick = (e) => { e.stopPropagation(); closePopovers("settings-popover"); $("settings-popover").classList.toggle("hidden"); syncBoundsInputs(); };

    document.querySelectorAll("[data-add]").forEach((btn) => {
      btn.onclick = () => {
        pushUndo();
        const kind = btn.dataset.add;
        let created;
        if (kind === "integral") {
          created = makeItem({ type: "expr", expr: "", mathTree: [{ t: "int", lo: [], hi: [], body: [], v: [{ t: "ch", v: "x" }] }] });
        } else if (kind === "histogram") {
          created = makeItem({ type: "expr", expr: "histogram(" });
        } else if (kind === "boxplot") {
          created = makeItem({ type: "expr", expr: "boxplot(" });
        } else if (kind === "normaldist") {
          created = makeItem({ type: "expr", expr: "normaldist(" });
        } else {
          created = makeItem({ type: kind });
        }
        items.push(created);
        focusedItemId = created.id;
        recomputeAll();
        renderExpressionList();
        if (created.type === "expr") {
          if (kind === "integral") {
            const ed = editorsById.get(created.id);
            if (ed && ed.root.items[0] && ed.root.items[0].t === "int") {
              ed.stack = [
                { node: ed.root, key: "items" },
                { node: ed.root.items[0], key: "lo", parentIdx: 0 },
              ];
              ed.pos = 0;
              ed.focus();
            } else {
              focusExprInput(created.id);
            }
          } else {
            focusExprInput(created.id);
          }
        } else if (created.type === "table") {
          const firstCell = document.querySelector(`[data-cell="${created.id}_x_0"]`);
          if (firstCell) firstCell.focus();
        }
        $("add-menu").classList.add("hidden");
        requestDraw();
        saveToStorage();
      };
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".popover") && !e.target.closest(".color-dot") && !e.target.closest(".mini-btn") && !e.target.closest("#btn-settings") && !e.target.closest("#btn-add") && !e.target.closest("#btn-examples")) {
        closePopovers();
      }
    });
  }

  function closePopovers(exceptId = null) {
    ["examples-menu", "add-menu", "settings-popover", "style-popover", "functions-popover"].forEach((id) => {
      if (id !== exceptId) { const el = $(id); if (el) el.classList.add("hidden"); }
    });
  }

  $("btn-theme").onclick = () => setTheme(theme === "dark" ? "light" : "dark");
  $("btn-undo").onclick = () => {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    restoreSnapshot(undoStack.pop());
    updateUndoRedoButtons();
  };
  $("btn-redo").onclick = () => {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    restoreSnapshot(redoStack.pop());
    updateUndoRedoButtons();
  };

  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      if (document.activeElement && document.activeElement.tagName === "INPUT") return;
      e.preventDefault();
      if (e.shiftKey) $("btn-redo").click();
      else $("btn-undo").click();
    }
  });

  $("btn-save").onclick = () => {
    const snap = snapshot();
    const blob = new Blob([snap], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(graphTitleEl.value || "graph").replace(/[^a-z0-9_-]+/gi, "_")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    savedViaButton = true;
    hasUnsavedChanges = false;
  };

  $("btn-load").onclick = () => $("file-load").click();
  $("file-load").onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const isImage = (file.type && file.type.startsWith("image/")) || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file.name);
    if (isImage) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const probe = new Image();
        probe.onload = () => {
          const vp = renderer.viewport;
          const vpW = Math.max(1e-3, vp.xMax - vp.xMin);
          const vpH = Math.max(1e-3, vp.yMax - vp.yMin);
          const cx = (vp.xMin + vp.xMax) / 2;
          const cy = (vp.yMin + vp.yMax) / 2;
          const natW = probe.naturalWidth || 1;
          const natH = probe.naturalHeight || 1;
          const aspect = natW / natH;
          // Fit image cleanly to ~60% of the current visible viewport preserving aspect ratio.
          let w = vpW * 0.6;
          let h = w / aspect;
          if (h > vpH * 0.65) {
            h = vpH * 0.65;
            w = h * aspect;
          }
          pushUndo();
          const imgItem = makeItem({
            type: "image",
            name: file.name.replace(/\.[^.]+$/, "") || "Image",
            src: dataUrl,
            cx: Number(cx.toPrecision(4)),
            cy: Number(cy.toPrecision(4)),
            width: Number(w.toPrecision(4)),
            height: Number(h.toPrecision(4)),
            opacity: 1,
            angle: 0,
            visible: true,
          });
          // Replace the single empty starter row if nothing else is there, otherwise append at bottom.
          if (items.length === 1 && items[0].type === "expr" && !items[0].expr.trim() && (!items[0].mathTree || !items[0].mathTree.length)) {
            items = [imgItem];
          } else {
            items.push(imgItem);
          }
          focusedItemId = imgItem.id;
          recomputeAll();
          renderExpressionList();
          requestDraw();
          saveToStorage();
        };
        probe.onerror = () => alert("Could not load that image file.");
        probe.src = dataUrl;
      };
      reader.readAsDataURL(file);
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        pushUndo();
        restoreSnapshot(String(reader.result));
      } catch (err) {
        alert("Could not open graph file: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  $("btn-export").onclick = () => {
    const a = document.createElement("a");
    a.href = renderer.exportPNG(evalCache);
    a.download = `${(graphTitleEl.value || "graph").replace(/[^a-z0-9_-]+/gi, "_")}.png`;
    a.click();
  };

  $("btn-clear").onclick = () => {
    if (!confirm("Clear all expressions?")) return;
    pushUndo();
    items = [makeItem({ type: "expr", expr: "" })];
    renderer.pinnedPoints.clear();
    recomputeAll();
    renderExpressionList();
    requestDraw();
    saveToStorage();
    hasUnsavedChanges = false;
    savedViaButton = true;
  };

  $("btn-zoom-in").onclick = () => { if (!renderer.options.lockViewport) zoomAt(renderer.width / 2, renderer.height / 2, 0.72, true); };
  $("btn-zoom-out").onclick = () => { if (!renderer.options.lockViewport) zoomAt(renderer.width / 2, renderer.height / 2, 1.38, true); };
  $("btn-home").onclick = () => {
    if (renderer.options.lockViewport) return;
    const target = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };
    const desiredYSpan = (target.xMax - target.xMin) * (renderer.height / Math.max(1, renderer.width));
    target.yMin = -desiredYSpan / 2;
    target.yMax = desiredYSpan / 2;
    animateViewportTo(target, 280);
  };
  $("btn-square").onclick = () => {
    if (renderer.options.lockViewport) return;
    const vp = renderer.viewport;
    const cy = (vp.yMin + vp.yMax) / 2;
    const desiredYSpan = (vp.xMax - vp.xMin) * (renderer.height / Math.max(1, renderer.width));
    animateViewportTo({ xMin: vp.xMin, xMax: vp.xMax, yMin: cy - desiredYSpan / 2, yMax: cy + desiredYSpan / 2 }, 220);
  };

  // Sidebar collapse & resize
  $("btn-collapse").onclick = () => {
    sidebarEl.classList.add("collapsed");
    $("sidebar-resizer").classList.add("hidden");
    $("btn-expand").classList.remove("hidden");
  };
  $("btn-expand").onclick = () => {
    sidebarEl.classList.remove("collapsed");
    $("sidebar-resizer").classList.remove("hidden");
    $("btn-expand").classList.add("hidden");
  };

  let resizingSidebar = false;
  $("sidebar-resizer").onmousedown = () => { resizingSidebar = true; };
  window.addEventListener("mousemove", (e) => {
    if (!resizingSidebar) return;
    const w = Math.max(240, Math.min(window.innerWidth * 0.62, e.clientX));
    sidebarEl.style.width = `${w}px`;
  });
  window.addEventListener("mouseup", () => { resizingSidebar = false; });

  // Keypad toggle + Desmos right-column controls
  $("btn-keypad").onclick = () => {
    const kp = $("keypad");
    kp.classList.toggle("hidden");
    const arrow = $("kp-arrow");
    if (arrow) arrow.textContent = kp.classList.contains("hidden") ? "▴" : "▾";
    if (kp.classList.contains("hidden")) $("functions-popover").classList.add("hidden");
  };
  $("btn-functions").onmousedown = (e) => e.preventDefault();
  $("btn-functions").onclick = (e) => {
    e.stopPropagation();
    $("functions-popover").classList.toggle("hidden");
  };
  const getActiveInput = () =>
    (focusedSubInputEl && document.body.contains(focusedSubInputEl) && focusedSubInputEl.closest(`[data-id="${focusedItemId}"]`))
      ? focusedSubInputEl
      : document.querySelector(`[data-input="${focusedItemId}"]`);
  $("kp-left").onmousedown = (e) => e.preventDefault();
  $("kp-left").onclick = () => {
    const ed = editorsById.get(focusedItemId);
    if (ed) { ed.moveLeft(); ed.focus(); return; }
    const inp = getActiveInput();
    if (inp) { const p = Math.max(0, inp.selectionStart - 1); inp.focus(); inp.setSelectionRange(p, p); }
  };
  $("kp-right").onmousedown = (e) => e.preventDefault();
  $("kp-right").onclick = () => {
    const ed = editorsById.get(focusedItemId);
    if (ed) { ed.moveRight(); ed.focus(); return; }
    const inp = getActiveInput();
    if (inp) { const p = Math.min(inp.value.length, inp.selectionEnd + 1); inp.focus(); inp.setSelectionRange(p, p); }
  };
  $("kp-back").onmousedown = (e) => e.preventDefault();
  $("kp-back").onclick = () => handleKeypadPress({ action: "backspace" });
  $("kp-enter").onmousedown = (e) => e.preventDefault();
  $("kp-enter").onclick = () => handleKeypadPress({ action: "enter" });

  // Angle mode toggle
  const setAngle = (m) => {
    angleMode = m;
    syncAngleUI();
    recomputeAll();
    updateAllMeta();
    requestDraw();
    saveToStorage();
  };
  angleIndicatorEl.onclick = () => setAngle(angleMode === "rad" ? "deg" : "rad");
  document.querySelectorAll("[data-angle]").forEach((btn) => { btn.onclick = () => setAngle(btn.dataset.angle); });

  // Settings checkboxes, Desmos toggles & bounds
  const optMap = {
    "opt-projector": "projector",
    "opt-grid": "showGrid",
    "opt-minor": "showMinorGrid",
    "opt-polar": "polarGrid",
    "opt-axes": "showAxes",
    "opt-xaxis": "showXAxis",
    "opt-yaxis": "showYAxis",
    "opt-numbers": "showNumbers",
    "opt-arrows": "showArrows",
    "opt-pi": "piStep",
    "opt-lock-vp": "lockViewport",
    "opt-braille": "brailleMode",
    "opt-braille-sixkey": "brailleSixKey",
  };
  for (const [id, key] of Object.entries(optMap)) {
    const el = $(id);
    if (!el) continue;
    el.onchange = () => {
      renderer.options[key] = el.checked;
      syncSettingsUI();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("opt-size-normal")) {
    $("opt-size-normal").onclick = () => {
      renderer.options.projector = false;
      syncSettingsUI();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("opt-size-large")) {
    $("opt-size-large").onclick = () => {
      renderer.options.projector = true;
      syncSettingsUI();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("opt-reverse-contrast")) {
    $("opt-reverse-contrast").onchange = () => {
      setTheme($("opt-reverse-contrast").checked ? "dark" : "light");
    };
  }
  if ($("opt-grid-cart")) {
    $("opt-grid-cart").onclick = () => {
      renderer.options.polarGrid = false;
      syncSettingsUI();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("opt-grid-polar")) {
    $("opt-grid-polar").onclick = () => {
      renderer.options.polarGrid = true;
      syncSettingsUI();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("opt-xstep")) {
    $("opt-xstep").onchange = () => {
      renderer.options.xStep = $("opt-xstep").value.trim();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("opt-ystep")) {
    $("opt-ystep").onchange = () => {
      renderer.options.yStep = $("opt-ystep").value.trim();
      requestDraw();
      saveToStorage();
    };
  }
  if ($("btn-more-options")) {
    $("btn-more-options").onclick = () => {
      const bodyEl = $("more-options-body");
      const open = bodyEl.classList.toggle("hidden") === false;
      $("btn-more-options").setAttribute("aria-expanded", String(open));
      const caret = $("btn-more-options").querySelector(".ds-caret");
      if (caret) caret.textContent = open ? "▾" : "▸";
    };
  }
  const setAxisScale = (axis, scale) => {
    const key = axis === "x" ? "xScale" : "yScale";
    renderer.options[key] = scale;
    if (scale === "log") {
      if (axis === "x" && (!(renderer.viewport.xMin > 0) || !(renderer.viewport.xMax > renderer.viewport.xMin))) {
        renderer.viewport.xMin = 0.1;
        renderer.viewport.xMax = 100;
      }
      if (axis === "y" && (!(renderer.viewport.yMin > 0) || !(renderer.viewport.yMax > renderer.viewport.yMin))) {
        renderer.viewport.yMin = 0.1;
        renderer.viewport.yMax = 100;
      }
    } else {
      if (axis === "x" && renderer.viewport.xMin > 0 && renderer.viewport.xMax >= 90) {
        renderer.viewport.xMin = -10;
        renderer.viewport.xMax = 10;
      }
      if (axis === "y" && renderer.viewport.yMin > 0 && renderer.viewport.yMax >= 90) {
        renderer.viewport.yMin = -7;
        renderer.viewport.yMax = 7;
      }
    }
    syncSettingsUI();
    requestDraw();
    saveToStorage();
  };
  if ($("opt-xscale-lin")) $("opt-xscale-lin").onclick = () => setAxisScale("x", "linear");
  if ($("opt-xscale-log")) $("opt-xscale-log").onclick = () => setAxisScale("x", "log");
  if ($("opt-yscale-lin")) $("opt-yscale-lin").onclick = () => setAxisScale("y", "linear");
  if ($("opt-yscale-log")) $("opt-yscale-log").onclick = () => setAxisScale("y", "log");
  if ($("opt-braille-nemeth")) {
    $("opt-braille-nemeth").onclick = () => {
      renderer.options.brailleCode = "nemeth";
      syncSettingsUI();
      saveToStorage();
    };
  }
  if ($("opt-braille-ueb")) {
    $("opt-braille-ueb").onclick = () => {
      renderer.options.brailleCode = "ueb";
      syncSettingsUI();
      saveToStorage();
    };
  }
  // Six-Key Perkins Braille chord input (F=dot1, D=dot2, S=dot3, J=dot4, K=dot5, L=dot6)
  const sixHeld = new Set();
  let sixChordMask = 0;
  window.addEventListener("keydown", (e) => {
    if (!renderer.options.brailleMode || !renderer.options.brailleSixKey || !window.Braille) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    const bit = window.Braille.SIX_KEY_BITS[k];
    if (!bit) return;
    e.preventDefault();
    sixHeld.add(k);
    sixChordMask |= bit;
  }, true);
  window.addEventListener("keyup", (e) => {
    if (!sixChordMask || !window.Braille) return;
    const k = e.key.toLowerCase();
    if (!sixHeld.has(k)) return;
    sixHeld.delete(k);
    if (sixHeld.size === 0) {
      const ch = window.Braille.dotsToBrailleChar(sixChordMask);
      const mathCh = window.Braille.brailleCharToText(ch, renderer.options.brailleCode || "nemeth");
      sixChordMask = 0;
      const ed = editorsById.get(focusedItemId);
      if (ed && mathCh) {
        ed.insertText(mathCh);
        ed.focus();
      }
    }
  }, true);
  if ($("opt-complex")) {
    $("opt-complex").onchange = () => {
      renderer.options.complexMode = $("opt-complex").checked;
      syncSettingsUI();
      recomputeAll();
      updateAllMeta();
      requestDraw();
      saveToStorage();
    };
  }

  ["bound-xmin", "bound-xmax", "bound-ymin", "bound-ymax"].forEach((id) => {
    $(id).onchange = () => {
      const xMin = parseFloat($("bound-xmin").value);
      const xMax = parseFloat($("bound-xmax").value);
      const yMin = parseFloat($("bound-ymin").value);
      const yMax = parseFloat($("bound-ymax").value);
      if ([xMin, xMax, yMin, yMax].every(Number.isFinite) && xMax > xMin && yMax > yMin) {
        renderer.viewport = { xMin, xMax, yMin, yMax };
        requestDraw();
        saveToStorage();
      }
    };
  });

  // Style popover controls
  document.querySelectorAll("[data-lstyle]").forEach((btn) => {
    btn.onclick = () => {
      const item = items.find((x) => x.id === activeStyleItemId);
      if (!item) return;
      item.lineStyle = btn.dataset.lstyle;
      syncStylePopover(item);
      requestDraw();
      saveToStorage();
    };
  });
  $("style-width").oninput = () => {
    const item = items.find((x) => x.id === activeStyleItemId);
    if (!item) return;
    item.lineWidth = parseFloat($("style-width").value);
    $("width-val").textContent = item.lineWidth.toFixed(1);
    requestDraw();
    saveToStorage();
  };
  $("style-opacity").oninput = () => {
    const item = items.find((x) => x.id === activeStyleItemId);
    if (!item) return;
    item.opacity = parseFloat($("style-opacity").value);
    $("opacity-val").textContent = `${Math.round(item.opacity * 100)}%`;
    requestDraw();
    saveToStorage();
  };
  $("style-connect").onchange = () => {
    const item = items.find((x) => x.id === activeStyleItemId);
    if (!item) return;
    item.connectPoints = $("style-connect").checked;
    requestDraw();
    saveToStorage();
  };
  $("style-label").onchange = () => {
    const item = items.find((x) => x.id === activeStyleItemId);
    if (!item) return;
    item.showLabel = $("style-label").checked;
    requestDraw();
    saveToStorage();
  };

  graphTitleEl.oninput = saveToStorage;

  // Responsive canvas sizing (preserves 1:1 square aspect ratio on resize!)
  let prevPaneW = 0;
  let prevPaneH = 0;
  const ro = new ResizeObserver(() => {
    const rect = graphPaneEl.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    if (
      prevPaneW > 0 && prevPaneH > 0 &&
      (Math.abs(w - prevPaneW) > 1 || Math.abs(h - prevPaneH) > 1) &&
      renderer.options.xScale !== "log" &&
      renderer.options.yScale !== "log" &&
      !renderer.options.lockViewport
    ) {
      const vp = renderer.viewport;
      const cy = (vp.yMin + vp.yMax) / 2;
      const xSpan = vp.xMax - vp.xMin;
      const desiredYSpan = xSpan * (h / w);
      vp.yMin = cy - desiredYSpan / 2;
      vp.yMax = cy + desiredYSpan / 2;
      syncBoundsInputs();
    }
    prevPaneW = w;
    prevPaneH = h;
    renderer.resize(w, h);
    requestDraw();
  });
  ro.observe(graphPaneEl);

  // ── Boot ─────────────────────────────────────────────────────────────────
  buildSwatches();
  renderKeypad();
  initMenus();

  const initialRect = graphPaneEl.getBoundingClientRect();
  renderer.resize(initialRect.width || 800, initialRect.height || 600);

  let loaded = false;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      restoreSnapshot(saved);
      loaded = true;
    }
  } catch (_) {}

  if (!loaded) {
    graphTitleEl.value = "Untitled Graph";
    const starter = makeItem({ type: "expr", expr: "" });
    items = [starter];
    focusedItemId = starter.id;
    const w = Math.max(1, initialRect.width || 800);
    const h = Math.max(1, initialRect.height || 600);
    const desiredYSpan = 20 * (h / w);
    renderer.viewport = { xMin: -10, xMax: 10, yMin: -desiredYSpan / 2, yMax: desiredYSpan / 2 };
    syncBoundsInputs();
    recomputeAll();
    renderExpressionList();
    requestDraw();
    undoStack.length = 0;
  }
  updateUndoRedoButtons();
  hasUnsavedChanges = false;
  savedViaButton = false;

  // Restore active student Test Lockdown Mode immediately across page refreshes!
  try {
    const savedLock = JSON.parse(localStorage.getItem(STUDENT_LOCK_KEY) || "null");
    if (savedLock && savedLock.active && (savedLock.examCode || savedLock.localPin || (savedLock.studentId && savedLock.joinCode))) {
      const isRefresh = Boolean(savedLock.hasEntered);
      if (isRefresh && savedLock.mode !== "standalone") {
        savedLock.focusLostCount = (savedLock.focusLostCount || 0) + 1;
        savedLock.violationLog = Array.isArray(savedLock.violationLog) ? savedLock.violationLog : [];
        savedLock.violationLog.push({
          time: new Date().toISOString(),
          elapsed: formatElapsed(Date.now() - (savedLock.startTime || Date.now())),
          reason: "Refreshed page",
        });
      }
      activateLockdown(savedLock, isRefresh);
    }
  } catch (_) {}

  // Auto-open Standalone Offline Test Mode modal when linked from /student?offlineTest=1
  if (new URLSearchParams(location.search).get("offlineTest") === "1" && !lockdown.active) {
    $("test-mode-type").value = "standalone";
    syncTestModeFields();
    $("test-modal").classList.remove("hidden");
  }
})();
