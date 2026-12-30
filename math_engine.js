/*
 * Offline Graphing Calculator — Math Engine
 * Zero-dependency, eval-free lexer, parser, compiler, symbolic differentiator,
 * adaptive numerical integrator, list/stats evaluator, and regression solver.
 */
(function (global) {
  "use strict";

  // ── Constants & Built-in Symbols ───────────────────────────────────────────
  const CONSTANTS = {
    pi: Math.PI,
    e: Math.E,
    tau: Math.PI * 2,
    phi: (1 + Math.sqrt(5)) / 2,
    inf: Infinity,
    infinity: Infinity,
  };

  // Lanczos approximation for Gamma(z), used for non-integer factorial.
  const LANCZOS_G = 7;
  const LANCZOS_C = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  function gamma(z) {
    if (!Number.isFinite(z)) return z > 0 ? Infinity : NaN;
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    z -= 1;
    let x = LANCZOS_C[0];
    for (let i = 1; i < LANCZOS_G + 2; i++) x += LANCZOS_C[i] / (z + i);
    const t = z + LANCZOS_G + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  function factorial(n) {
    if (!Number.isFinite(n)) return n > 0 ? Infinity : NaN;
    if (n < 0 && Math.floor(n) === n) return NaN;
    if (n > 170) return Infinity;
    if (n >= 0 && Math.floor(n) === n) {
      let r = 1;
      for (let i = 2; i <= n; i++) r *= i;
      return r;
    }
    return gamma(n + 1);
  }

  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a;
  }

  function lcm(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
    const g = gcd(a, b);
    return g === 0 ? 0 : Math.abs(Math.round(a) * Math.round(b)) / g;
  }

  function nCr(n, r) {
    if (r < 0 || r > n) return 0;
    return factorial(n) / (factorial(r) * factorial(n - r));
  }

  function nPr(n, r) {
    if (r < 0 || r > n) return 0;
    return factorial(n) / factorial(n - r);
  }

  function toList(x) {
    return Array.isArray(x) ? x : [x];
  }

  function flattenNums(args) {
    const out = [];
    for (const a of args) {
      if (Array.isArray(a)) {
        for (const v of a) {
          if (typeof v === "number" && Number.isFinite(v)) out.push(v);
        }
      } else if (typeof a === "number" && Number.isFinite(a)) {
        out.push(a);
      }
    }
    return out;
  }

  function statMean(arr) {
    if (!arr.length) return NaN;
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }

  function statMedian(arr) {
    if (!arr.length) return NaN;
    const s = arr.slice().sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function statVar(arr, sample) {
    const n = arr.length;
    if (n < (sample ? 2 : 1)) return NaN;
    const m = statMean(arr);
    let s = 0;
    for (let i = 0; i < n; i++) s += (arr[i] - m) ** 2;
    return s / (sample ? n - 1 : n);
  }

  function statQuantile(arr, q) {
    if (!arr.length || q < 0 || q > 1) return NaN;
    const s = arr.slice().sort((a, b) => a - b);
    const pos = q * (s.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (pos - lo);
  }

  function statCov(a, b) {
    const n = Math.min(a.length, b.length);
    if (n < 2) return NaN;
    const ma = statMean(a.slice(0, n));
    const mb = statMean(b.slice(0, n));
    let s = 0;
    for (let i = 0; i < n; i++) s += (a[i] - ma) * (b[i] - mb);
    return s / (n - 1);
  }

  function statCorr(a, b) {
    const n = Math.min(a.length, b.length);
    if (n < 2) return NaN;
    const sa = Math.sqrt(statVar(a.slice(0, n), true));
    const sb = Math.sqrt(statVar(b.slice(0, n), true));
    if (sa === 0 || sb === 0) return NaN;
    return statCov(a, b) / (sa * sb);
  }

  function statIqr(arr) {
    if (!arr.length) return NaN;
    return statQuantile(arr, 0.75) - statQuantile(arr, 0.25);
  }

  function statMad(arr) {
    if (!arr.length) return NaN;
    const m = statMean(arr);
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += Math.abs(arr[i] - m);
    return s / arr.length;
  }

  // Error function erf(x) (Abramowitz & Stegun 7.1.26, |err| < 1.5e-7)
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
    return sign * y;
  }

  function normalPdf(x, mu = 0, sigma = 1) {
    if (!(sigma > 0)) return NaN;
    const z = (x - mu) / sigma;
    return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
  }

  function normalCdf(x, mu = 0, sigma = 1) {
    if (!(sigma > 0)) return NaN;
    return 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2)));
  }

  // Peter J. Acklam's inverse standard normal approximation.
  function invNorm(p, mu = 0, sigma = 1) {
    if (!(sigma > 0) || p <= 0 || p >= 1) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r, z;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      z = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
          ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= phigh) {
      q = p - 0.5;
      r = q * q;
      z = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
          (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      z = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    return mu + sigma * z;
  }

  function tPdf(x, df) {
    if (!(df > 0)) return NaN;
    const c = gamma((df + 1) / 2) / (Math.sqrt(df * Math.PI) * gamma(df / 2));
    return c * Math.pow(1 + (x * x) / df, -(df + 1) / 2);
  }

  function tCdf(a, b, df) {
    if (!(df > 0)) return NaN;
    return integrate((x) => tPdf(x, df), a, b);
  }

  function binomialPdf(k, n, p) {
    k = Math.round(k);
    n = Math.round(n);
    if (k < 0 || k > n || p < 0 || p > 1) return 0;
    return nCr(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }

  function binomialCdf(k, n, p) {
    const hi = Math.floor(k);
    n = Math.round(n);
    let s = 0;
    for (let i = 0; i <= Math.min(n, hi); i++) s += binomialPdf(i, n, p);
    return s;
  }

  function invT(p, df) {
    // Bisect tCdf(-100, x, df) == p (for upper-tail confidence intervals).
    if (!(df > 0) || p <= 0 || p >= 1) return NaN;
    let lo = -50, hi = 50;
    const base = p;
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) * 0.5;
      const cdf = 0.5 + (mid >= 0 ? tCdf(0, mid, df) : -tCdf(mid, 0, df));
      if (cdf < base) lo = mid; else hi = mid;
    }
    return (lo + hi) * 0.5;
  }

  function poissonPdf(k, lam) {
    k = Math.round(k);
    if (k < 0 || !(lam >= 0)) return 0;
    return Math.exp(-lam) * Math.pow(lam, k) / factorial(k);
  }

  function poissonCdf(k, lam) {
    let s = 0;
    for (let i = 0; i <= Math.floor(k); i++) s += poissonPdf(i, lam);
    return s;
  }

  function uniformPdf(x, a, b) {
    return (b > a && x >= a && x <= b) ? 1 / (b - a) : 0;
  }

  function uniformCdf(x, a, b) {
    if (!(b > a)) return NaN;
    if (x <= a) return 0;
    if (x >= b) return 1;
    return (x - a) / (b - a);
  }

  function expPdf(x, lam) {
    return (lam > 0 && x >= 0) ? lam * Math.exp(-lam * x) : 0;
  }

  function expCdf(x, lam) {
    return lam > 0 ? (x <= 0 ? 0 : 1 - Math.exp(-lam * x)) : NaN;
  }

  function chi2Pdf(x, df) {
    if (!(df > 0) || x <= 0) return 0;
    const k = df / 2;
    return (Math.pow(x, k - 1) * Math.exp(-x / 2)) / (Math.pow(2, k) * gamma(k));
  }

  function chi2Cdf(x, df) {
    if (!(df > 0)) return NaN;
    if (x <= 0) return 0;
    return integrate((t) => chi2Pdf(t, df), 1e-6, x);
  }

  // ── Number Theory ──────────────────────────────────────────────────────────
  function isPrime(n) {
    n = Math.round(n);
    if (!Number.isFinite(n) || n < 2) return 0;
    if (n === 2 || n === 3) return 1;
    if (n % 2 === 0 || n % 3 === 0) return 0;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return 0;
    }
    return 1;
  }

  function factors(n) {
    n = Math.abs(Math.round(n));
    if (!Number.isFinite(n) || n === 0 || n > 1e7) return [];
    const lo = [], hi = [];
    for (let i = 1; i * i <= n; i++) {
      if (n % i === 0) {
        lo.push(i);
        if (i !== n / i) hi.push(n / i);
      }
    }
    return lo.concat(hi.reverse());
  }

  function primeFactors(n) {
    n = Math.abs(Math.round(n));
    if (!Number.isFinite(n) || n < 2 || n > 1e9) return [];
    const out = [];
    while (n % 2 === 0) { out.push(2); n /= 2; }
    for (let d = 3; d * d <= n; d += 2) {
      while (n % d === 0) { out.push(d); n /= d; }
    }
    if (n > 1) out.push(n);
    return out;
  }

  // ── Matrix Helpers ─────────────────────────────────────────────────────────
  function isMatrix(v) {
    return Array.isArray(v) && v.length > 0 && Array.isArray(v[0]) && typeof v[0][0] === "number";
  }

  function matIdentity(n) {
    n = Math.max(1, Math.min(12, Math.round(n)));
    return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)));
  }

  function matTranspose(A) {
    if (!isMatrix(A)) return NaN;
    const r = A.length, c = A[0].length;
    return Array.from({ length: c }, (_, j) => Array.from({ length: r }, (__, i) => A[i][j]));
  }

  function matMul(A, B) {
    const m = A.length, k = A[0].length, n = B[0].length;
    if (B.length !== k) return NaN;
    const out = Array.from({ length: m }, () => new Array(n).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let p = 0; p < k; p++) s += A[i][p] * B[p][j];
        out[i][j] = s;
      }
    }
    return out;
  }

  function matTrace(A) {
    if (!isMatrix(A) || A.length !== A[0].length) return NaN;
    let s = 0;
    for (let i = 0; i < A.length; i++) s += A[i][i];
    return s;
  }

  function matDet(A) {
    if (!isMatrix(A) || A.length !== A[0].length) return NaN;
    const n = A.length;
    const M = A.map((row) => row.slice());
    let det = 1;
    for (let i = 0; i < n; i++) {
      let pivot = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
      if (Math.abs(M[pivot][i]) < 1e-14) return 0;
      if (pivot !== i) { [M[i], M[pivot]] = [M[pivot], M[i]]; det = -det; }
      det *= M[i][i];
      for (let r = i + 1; r < n; r++) {
        const f = M[r][i] / M[i][i];
        for (let c = i; c < n; c++) M[r][c] -= f * M[i][c];
      }
    }
    return det;
  }

  function matInv(A) {
    if (!isMatrix(A) || A.length !== A[0].length) return NaN;
    const n = A.length;
    const aug = A.map((row, i) => row.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    for (let i = 0; i < n; i++) {
      let pivot = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(aug[r][i]) > Math.abs(aug[pivot][i])) pivot = r;
      if (Math.abs(aug[pivot][i]) < 1e-14) return NaN;
      [aug[i], aug[pivot]] = [aug[pivot], aug[i]];
      const div = aug[i][i];
      for (let c = 0; c < 2 * n; c++) aug[i][c] /= div;
      for (let r = 0; r < n; r++) {
        if (r === i) continue;
        const f = aug[r][i];
        for (let c = 0; c < 2 * n; c++) aug[r][c] -= f * aug[i][c];
      }
    }
    return aug.map((row) => row.slice(n).map((v) => (Math.abs(v) < 1e-12 ? 0 : v)));
  }

  function matRref(A) {
    if (!isMatrix(A)) return NaN;
    const M = A.map((row) => row.slice());
    const rows = M.length, cols = M[0].length;
    let lead = 0;
    for (let r = 0; r < rows; r++) {
      if (lead >= cols) break;
      let i = r;
      while (Math.abs(M[i][lead]) < 1e-12) {
        i++;
        if (i === rows) { i = r; lead++; if (lead === cols) return M; }
      }
      [M[i], M[r]] = [M[r], M[i]];
      const div = M[r][lead];
      for (let c = 0; c < cols; c++) M[r][c] /= div;
      for (let k = 0; k < rows; k++) {
        if (k === r) continue;
        const f = M[k][lead];
        for (let c = 0; c < cols; c++) M[k][c] -= f * M[r][c];
      }
      lead++;
    }
    return M.map((row) => row.map((v) => (Math.abs(v) < 1e-12 ? 0 : v)));
  }

  function summaryStats(arr) {
    const vals = arr.filter((v) => typeof v === "number" && Number.isFinite(v));
    if (!vals.length) return null;
    const s = vals.slice().sort((a, b) => a - b);
    const q1 = statQuantile(s, 0.25);
    const q3 = statQuantile(s, 0.75);
    return {
      n: s.length,
      mean: statMean(s),
      median: statMedian(s),
      stdev: Math.sqrt(statVar(s, true)),
      stdevp: Math.sqrt(statVar(s, false)),
      min: s[0],
      q1,
      q3,
      max: s[s.length - 1],
      iqr: q3 - q1,
      mad: statMad(s),
      total: s.reduce((a, b) => a + b, 0),
    };
  }

  const BUILTIN_FUNCS = new Set([
    "sin", "cos", "tan", "csc", "sec", "cot",
    "asin", "arcsin", "acos", "arccos", "atan", "arctan", "atan2",
    "acsc", "asec", "acot",
    "sinh", "cosh", "tanh", "csch", "sech", "coth",
    "asinh", "acosh", "atanh",
    "ln", "log", "log2", "log10", "exp", "sqrt", "cbrt", "nthroot",
    "abs", "sign", "sgn", "floor", "ceil", "round", "trunc", "mod",
    "gcd", "lcm", "nCr", "nPr", "ncr", "npr", "gamma",
    "min", "max", "clamp", "hypot",
    "mean", "median", "stdev", "stdevp", "var", "varp",
    "total", "length", "sort", "join", "quantile", "quartile", "corr", "cov", "covp",
    "unique", "reverse", "cumsum", "repeat", "shuffle",
    "iqr", "mad", "erf", "zscore",
    "isprime", "factors", "primefactors",
    "normalpdf", "normalcdf", "invnorm",
    "tpdf", "tcdf", "invt",
    "binomialpdf", "binomialcdf",
    "poissonpdf", "poissoncdf",
    "uniformpdf", "uniformcdf",
    "exppdf", "expcdf",
    "chi2pdf", "chi2cdf",
    "histogram", "boxplot", "dotplot",
    "normaldist", "tdist", "binomialdist", "poissondist", "uniformdist", "expdist", "chi2dist", "chisqdist",
    "ztest", "ttest", "zinterval", "tinterval", "propztest", "propzinterval", "chi2gof",
    "matrix", "identity", "det", "inv", "transpose", "rref", "trace", "dims", "dot", "cross",
    "distance", "midpoint", "slope", "angle", "polygon", "segment", "circle", "vector",
    "deriv", "int", "sum", "prod",
  ]);

  // Special-form functions that receive raw AST arguments.
  const SPECIAL_FORMS = new Set(["deriv", "int", "sum", "prod"]);

  const TRIG_FUNCTIONS_SET = new Set([
    "sin", "cos", "tan", "csc", "sec", "cot",
  ]);

  function callBuiltin(name, args, angleMode) {
    const toRad = angleMode === "deg" ? Math.PI / 180 : 1;
    const fromRad = angleMode === "deg" ? 180 / Math.PI : 1;
    const a = args[0];
    const b = args[1];

    switch (name) {
      case "sin": return Math.sin(a * toRad);
      case "cos": return Math.cos(a * toRad);
      case "tan": return Math.tan(a * toRad);
      case "csc": return 1 / Math.sin(a * toRad);
      case "sec": return 1 / Math.cos(a * toRad);
      case "cot": return Math.cos(a * toRad) / Math.sin(a * toRad);
      case "asin": case "arcsin": return Math.asin(a) * fromRad;
      case "acos": case "arccos": return Math.acos(a) * fromRad;
      case "atan": case "arctan": return Math.atan(a) * fromRad;
      case "atan2": return Math.atan2(a, b) * fromRad;
      case "acsc": return Math.asin(1 / a) * fromRad;
      case "asec": return Math.acos(1 / a) * fromRad;
      case "acot": return Math.atan(1 / a) * fromRad;
      case "sinh": return Math.sinh(a);
      case "cosh": return Math.cosh(a);
      case "tanh": return Math.tanh(a);
      case "csch": return 1 / Math.sinh(a);
      case "sech": return 1 / Math.cosh(a);
      case "coth": return Math.cosh(a) / Math.sinh(a);
      case "asinh": return Math.asinh(a);
      case "acosh": return Math.acosh(a);
      case "atanh": return Math.atanh(a);
      case "ln": return Math.log(a);
      case "log": case "log10":
        return args.length >= 2 ? Math.log(a) / Math.log(b) : Math.log10(a);
      case "log2": return Math.log2(a);
      case "exp": return Math.exp(a);
      case "sqrt": return Math.sqrt(a);
      case "cbrt": return Math.cbrt(a);
      case "nthroot": return a < 0 && Math.abs(b % 2) === 1 ? -Math.pow(-a, 1 / b) : Math.pow(a, 1 / b);
      case "abs": return Math.abs(a);
      case "sign": case "sgn": return Math.sign(a);
      case "floor": return Math.floor(a);
      case "ceil": return Math.ceil(a);
      case "round":
        if (args.length >= 2) {
          const p = Math.pow(10, b);
          return Math.round(a * p) / p;
        }
        return Math.round(a);
      case "trunc": return Math.trunc(a);
      case "mod": return ((a % b) + b) % b;
      case "gcd": return gcd(a, b);
      case "lcm": return lcm(a, b);
      case "nCr": case "ncr": return nCr(a, b);
      case "nPr": case "npr": return nPr(a, b);
      case "gamma": return gamma(a);
      case "clamp": return Math.max(b, Math.min(args[2], a));
      case "hypot": return Math.hypot(...args);
      case "erf": return erf(a);
      case "zscore": return (a - (b ?? 0)) / (args[2] ?? 1);
      case "normalpdf": return normalPdf(a, b ?? 0, args[2] ?? 1);
      case "normalcdf":
        if (args.length >= 4) return normalCdf(b, args[2], args[3]) - normalCdf(a, args[2], args[3]);
        if (args.length === 3) return normalCdf(a, b, args[2]);
        if (args.length === 2) return normalCdf(b, 0, 1) - normalCdf(a, 0, 1);
        return normalCdf(a, 0, 1);
      case "invnorm": return invNorm(a, b ?? 0, args[2] ?? 1);
      case "tpdf": return tPdf(a, b);
      case "tcdf": return args.length >= 3 ? tCdf(a, b, args[2]) : tCdf(-1e3, a, b);
      case "invt": return invT(a, b);
      case "binomialpdf": return binomialPdf(a, b, args[2]);
      case "binomialcdf": return binomialCdf(a, b, args[2]);
      case "poissonpdf": return poissonPdf(a, b);
      case "poissoncdf": return poissonCdf(a, b);
      case "uniformpdf": return uniformPdf(a, b, args[2]);
      case "uniformcdf": return uniformCdf(a, b, args[2]);
      case "exppdf": return expPdf(a, b);
      case "expcdf": return expCdf(a, b);
      case "chi2pdf": return chi2Pdf(a, b);
      case "chi2cdf": return chi2Cdf(a, b);
      case "isprime": return isPrime(a);
      case "identity": return matIdentity(a);
      default: return NaN;
    }
  }

  const LIST_REDUCING_FUNCS = new Set([
    "min", "max", "mean", "median", "stdev", "stdevp", "var", "varp",
    "total", "length", "sort", "join", "quantile", "quartile", "corr", "cov", "covp", "iqr", "mad",
    "unique", "reverse", "cumsum", "repeat", "shuffle", "factors", "primefactors",
    "matrix", "det", "inv", "transpose", "rref", "trace", "dims", "dot", "cross",
    "distance", "midpoint", "slope", "angle", "polygon", "segment", "circle", "vector",
    "ztest", "ttest", "zinterval", "tinterval", "propztest", "propzinterval", "chi2gof",
  ]);

  function callListFunc(name, args) {
    switch (name) {
      case "min": {
        const vals = flattenNums(args);
        return vals.length ? Math.min(...vals) : NaN;
      }
      case "max": {
        const vals = flattenNums(args);
        return vals.length ? Math.max(...vals) : NaN;
      }
      case "mean": return statMean(flattenNums(args));
      case "median": return statMedian(flattenNums(args));
      case "stdev": return Math.sqrt(statVar(flattenNums(args), true));
      case "stdevp": return Math.sqrt(statVar(flattenNums(args), false));
      case "var": return statVar(flattenNums(args), true);
      case "varp": return statVar(flattenNums(args), false);
      case "total": return flattenNums(args).reduce((a, b) => a + b, 0);
      case "length": return Array.isArray(args[0]) ? args[0].length : 1;
      case "sort": return flattenNums(args).sort((a, b) => a - b);
      case "join": {
        const out = [];
        for (const a of args) out.push(...toList(a));
        return out;
      }
      case "quantile": return statQuantile(toList(args[0]), args[1]);
      case "quartile": {
        const k = Number(args[1]);
        if (!Number.isFinite(k) || k < 0 || k > 4) return NaN;
        return statQuantile(toList(args[0]), k / 4);
      }
      case "corr": return statCorr(toList(args[0]), toList(args[1]));
      case "cov": return statCov(toList(args[0]), toList(args[1]));
      case "covp": {
        const a = toList(args[0]), b = toList(args[1]);
        const n = Math.min(a.length, b.length);
        if (n < 1) return NaN;
        const ma = statMean(a.slice(0, n)), mb = statMean(b.slice(0, n));
        let s = 0;
        for (let i = 0; i < n; i++) s += (a[i] - ma) * (b[i] - mb);
        return s / n;
      }
      case "repeat": {
        const count = Math.max(0, Math.min(500, Math.round(Number(args[1]))));
        if (Array.isArray(args[0])) {
          const out = [];
          for (let i = 0; i < count && out.length < 500; i++) out.push(...args[0]);
          return out.slice(0, 500);
        }
        return new Array(count).fill(args[0]);
      }
      case "shuffle": {
        const arr = toList(args[0]).slice();
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
        return arr;
      }
      case "iqr": return statIqr(flattenNums(args));
      case "mad": return statMad(flattenNums(args));
      case "unique": return [...new Set(flattenNums(args))];
      case "reverse": return toList(args[0]).slice().reverse();
      case "cumsum": {
        const arr = flattenNums(args);
        let acc = 0;
        return arr.map((v) => (acc += v));
      }
      case "factors": return factors(args[0]);
      case "primefactors": return primeFactors(args[0]);
      // Matrices
      case "matrix": return args[0];
      case "det": return matDet(args[0]);
      case "inv": return matInv(args[0]);
      case "transpose": return matTranspose(args[0]);
      case "rref": return matRref(args[0]);
      case "trace": return matTrace(args[0]);
      case "dims": return isMatrix(args[0]) ? [args[0].length, args[0][0].length] : [Array.isArray(args[0]) ? args[0].length : 1];
      case "dot": {
        const u = toList(args[0]), v = toList(args[1]);
        return u.reduce((s, x, i) => s + x * (v[i] ?? 0), 0);
      }
      case "cross": {
        const u = toList(args[0]), v = toList(args[1]);
        if (u.length !== 3 || v.length !== 3) return NaN;
        return [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      }
      // Geometry
      case "distance": {
        const p1 = args[0], p2 = args[1];
        if (!p1 || !p2 || !p1.__point || !p2.__point) return NaN;
        return Math.hypot(p2.x - p1.x, p2.y - p1.y);
      }
      case "midpoint": {
        const p1 = args[0], p2 = args[1];
        if (!p1 || !p2 || !p1.__point || !p2.__point) return NaN;
        return { __point: true, x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      }
      case "slope": {
        const p1 = args[0], p2 = args[1];
        if (!p1 || !p2 || !p1.__point || !p2.__point) return NaN;
        return p2.x === p1.x ? Infinity : (p2.y - p1.y) / (p2.x - p1.x);
      }
      case "angle": {
        const p1 = args[0], p2 = args[1], p3 = args[2];
        if (!p1?.__point || !p2?.__point || !p3?.__point) return NaN;
        const ax = p1.x - p2.x, ay = p1.y - p2.y, bx = p3.x - p2.x, by = p3.y - p2.y;
        const d = Math.hypot(ax, ay) * Math.hypot(bx, by);
        if (d === 0) return NaN;
        return Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / d))) * (180 / Math.PI);
      }
      case "polygon": {
        const pts = args.flatMap((a) => Array.isArray(a) ? a : [a]).filter((p) => p && p.__point);
        return { __geom: "polygon", points: pts };
      }
      case "segment": return { __geom: "segment", p1: args[0], p2: args[1] };
      case "circle": return { __geom: "circle", center: args[0], r: args[1] };
      case "vector": return { __geom: "vector", p1: args[0], p2: args[1] };
      // Inference
      case "ztest": {
        const [xbar, mu0, sigma, n] = args;
        const se = sigma / Math.sqrt(n);
        const z = (xbar - mu0) / se;
        const p = 2 * (1 - normalCdf(Math.abs(z), 0, 1));
        return { __result: "stats", label: "z-Test", fields: { z, p } };
      }
      case "ttest": {
        let xbar, mu0, s, n;
        if (Array.isArray(args[0])) {
          const st = summaryStats(args[0]);
          if (!st || st.n < 2) return NaN;
          xbar = st.mean; s = st.stdev; n = st.n; mu0 = args[1] ?? 0;
        } else {
          [xbar, mu0, s, n] = args;
        }
        const df = n - 1;
        const t = (xbar - mu0) / (s / Math.sqrt(n));
        const p = 2 * Math.max(0, 0.5 - tCdf(0, Math.abs(t), df));
        return { __result: "stats", label: "t-Test", fields: { t, df, p } };
      }
      case "zinterval": {
        const [xbar, sigma, n, conf = 0.95] = args;
        const z = invNorm(0.5 + conf / 2, 0, 1);
        const me = z * (sigma / Math.sqrt(n));
        return { __result: "stats", label: `${Math.round(conf * 100)}% z-CI`, fields: { lo: xbar - me, hi: xbar + me, ME: me } };
      }
      case "tinterval": {
        let xbar, s, n, conf = 0.95;
        if (Array.isArray(args[0])) {
          const st = summaryStats(args[0]);
          if (!st || st.n < 2) return NaN;
          xbar = st.mean; s = st.stdev; n = st.n; conf = args[1] ?? 0.95;
        } else {
          [xbar, s, n, conf = 0.95] = args;
        }
        const df = n - 1;
        const t = invT(0.5 + conf / 2, df);
        const me = t * (s / Math.sqrt(n));
        return { __result: "stats", label: `${Math.round(conf * 100)}% t-CI`, fields: { lo: xbar - me, hi: xbar + me, df } };
      }
      case "propztest": {
        const [x, n, p0] = args;
        const phat = x / n;
        const z = (phat - p0) / Math.sqrt((p0 * (1 - p0)) / n);
        const p = 2 * (1 - normalCdf(Math.abs(z), 0, 1));
        return { __result: "stats", label: "1-Prop z-Test", fields: { z, p, phat } };
      }
      case "propzinterval": {
        const [x, n, conf = 0.95] = args;
        const phat = x / n;
        const z = invNorm(0.5 + conf / 2, 0, 1);
        const me = z * Math.sqrt((phat * (1 - phat)) / n);
        return { __result: "stats", label: `${Math.round(conf * 100)}% Prop CI`, fields: { lo: phat - me, hi: phat + me, phat } };
      }
      case "chi2gof": {
        const obs = toList(args[0]), exp = toList(args[1]);
        const k = Math.min(obs.length, exp.length);
        let chi2 = 0;
        for (let i = 0; i < k; i++) chi2 += ((obs[i] - exp[i]) ** 2) / exp[i];
        const df = Math.max(1, k - 1);
        const p = Math.max(0, 1 - chi2Cdf(chi2, df));
        return { __result: "stats", label: "χ² GOF", fields: { chi2, df, p } };
      }
      default: return NaN;
    }
  }

  // ── Preprocessing & Unicode Normalization ──────────────────────────────────
  const SUPERSCRIPT_MAP = {
    "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
    "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
    "⁻": "-", "⁺": "+",
  };
  const SUBSCRIPT_MAP = {
    "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4",
    "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  };

  function normalizeInput(raw) {
    let s = String(raw || "");
    s = s.replace(/π/g, "pi")
         .replace(/θ/g, "theta")
         .replace(/τ/g, "tau")
         .replace(/φ/g, "phi")
         .replace(/∞inity/gi, "inf")
         .replace(/∞/g, "inf")
         .replace(/√/g, "sqrt")
         .replace(/∫/g, "int")
         .replace(/∑/g, "sum")
         .replace(/∏/g, "prod")
         .replace(/[×·•]/g, "*")
         .replace(/÷/g, "/")
         .replace(/[−–—]/g, "-")
         .replace(/[′’]/g, "'")
         .replace(/″/g, "''")
         .replace(/≤/g, "<=")
         .replace(/≥/g, ">=")
         .replace(/≠/g, "!=")
         .replace(/…/g, "...")
         .replace(/°/g, "*(pi/180)");

    // Convert subscripts into digits so x₁ or x_1 -> x1 seamlessly (preserve int_0^2 bounds!).
    s = s.replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, (m) => m.split("").map((ch) => SUBSCRIPT_MAP[ch]).join(""));
    s = s.replace(
      /\bint\s*_\s*(?:\{([^}]*)\}|([^\s^]+))\s*\^\s*(?:\{([^}]*)\}|([^\s(]+))\s+(.+?)(?:\s+|\*)?d\s*(theta|[a-zA-Z])\b/g,
      (_, a1, a2, b1, b2, body, v) => `int(${body.trim()}, ${v}, ${(a1 || a2).trim()}, ${(b1 || b2).trim()})`
    );
    s = s.replace(/([a-zA-Z])_(\d+)/g, "$1$2");

    // Inverse trig/hyperbolic superscripts: sin⁻¹ -> asin, cos^-1 -> acos, etc.
    s = s.replace(/\b(sinh|cosh|tanh|csch|sech|coth|sin|cos|tan|csc|sec|cot)\s*(?:⁻[¹1]|\^\(\s*-1\s*\)|\^-1)/g, "a$1");

    // Convert superscripts into ^(...) so x² -> x^(2).
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => "^(" + m.split("").map((ch) => SUPERSCRIPT_MAP[ch]).join("") + ")");

    // Replace LaTeX-ish aliases people naturally type.
    s = s.replace(/\\pi/g, "pi")
         .replace(/\\theta/g, "theta")
         .replace(/\\sqrt/g, "sqrt")
         .replace(/\\cdot/g, "*")
         .replace(/\\times/g, "*")
         .replace(/\\le/g, "<=")
         .replace(/\\ge/g, ">=");

    s = rewriteCalculusSyntax(s);

    return s.trim();
  }

  // Split top-level comma-separated arguments inside (...) respecting nested (), [], {}.
  function splitTopLevelCommas(inner) {
    const parts = [];
    let depth = 0, start = 0;
    for (let i = 0; i < inner.length; i++) {
      const c = inner[i];
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") depth = Math.max(0, depth - 1);
      else if (c === "," && depth === 0) {
        parts.push(inner.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(inner.slice(start).trim());
    return parts;
  }

  function findMatchingParen(s, openIdx) {
    let depth = 0;
    for (let i = openIdx; i < s.length; i++) {
      if (s[i] === "(") depth++;
      else if (s[i] === ")") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function stripTrailingDifferential(expr) {
    const m = /^(.*?)(?:\s+|\*)?d\s*(theta|[a-zA-Z])$/.exec(String(expr || "").trim());
    if (m && m[1].trim()) {
      return { expr: m[1].trim(), v: m[2] };
    }
    return null;
  }

  // Rewrite Desmos-style calculus notation into canonical int(expr, var, a, b) / deriv(expr, var).
  function rewriteCalculusSyntax(s) {
    // 1. Leibniz derivative: d/dx(expr) -> deriv(expr, x)
    let out = "";
    let i = 0;
    while (i < s.length) {
      const dMatch = /^d\s*\/\s*d\s*(theta|[a-zA-Z])\s*\(/.exec(s.slice(i));
      if (dMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        const openIdx = i + dMatch[0].length - 1;
        const closeIdx = findMatchingParen(s, openIdx);
        if (closeIdx !== -1) {
          const inner = rewriteCalculusSyntax(s.slice(openIdx + 1, closeIdx));
          out += `deriv(${inner}, ${dMatch[1]})`;
          i = closeIdx + 1;
          continue;
        }
      }
      out += s[i++];
    }
    s = out;

    // 2. Subscript/superscript definite integral: int_{a}^{b} expr dx  or  int_0^pi sin(x) dx
    s = s.replace(
      /\bint\s*_\s*(?:\{([^}]*)\}|([^\s^]+))\s*\^\s*(?:\{([^}]*)\}|([^\s(]+))\s+(.+?)(?:\s+|\*)?d\s*(theta|[a-zA-Z])\b/g,
      (_, a1, a2, b1, b2, body, v) => `int(${body.trim()}, ${v}, ${(a1 || a2).trim()}, ${(b1 || b2).trim()})`
    );

    // 3. Parenthesized int(...) with dx/dt/du/dy/dtheta inside OR trailing after ')'
    let res = "";
    i = 0;
    while (i < s.length) {
      const iMatch = /^int\s*\(/.exec(s.slice(i));
      if (iMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        const openIdx = i + iMatch[0].length - 1;
        const closeIdx = findMatchingParen(s, openIdx);
        if (closeIdx !== -1) {
          const rawInner = s.slice(openIdx + 1, closeIdx);
          const args = splitTopLevelCommas(rawInner);
          let trailingDiff = null;
          let afterIdx = closeIdx + 1;
          const afterMatch = /^\s*\*?\s*d\s*(theta|[a-zA-Z])\b/.exec(s.slice(afterIdx));
          if (afterMatch) {
            trailingDiff = afterMatch[1];
            afterIdx += afterMatch[0].length;
          }

          if (args.length === 3) {
            const firstDiff = stripTrailingDifferential(args[0]);
            const thirdDiff = stripTrailingDifferential(args[2]);
            if (firstDiff) {
              // int(expr dx, a, b)
              res += `int(${firstDiff.expr}, ${firstDiff.v}, ${args[1]}, ${args[2]})`;
              i = afterIdx;
              continue;
            }
            if (thirdDiff) {
              // Desmos order: int(a, b, expr dx)
              res += `int(${thirdDiff.expr}, ${thirdDiff.v}, ${args[0]}, ${args[1]})`;
              i = afterIdx;
              continue;
            }
            if (trailingDiff) {
              // int(expr, a, b) dx
              res += `int(${args[0]}, ${trailingDiff}, ${args[1]}, ${args[2]})`;
              i = afterIdx;
              continue;
            }
          } else if (args.length === 4) {
            const firstDiff = stripTrailingDifferential(args[0]);
            if (firstDiff) {
              res += `int(${firstDiff.expr}, ${args[1]}, ${args[2]}, ${args[3]})`;
              i = afterIdx;
              continue;
            }
          }
          res += s.slice(i, closeIdx + 1);
          i = closeIdx + 1;
          continue;
        }
      }
      res += s[i++];
    }
    return res;
  }

  // ── Lexer with Smart Identifier Splitting & Implicit Multiplication ────────
  function splitIdentRun(word, knownSymbols) {
    const out = [];
    let i = 0;
    const allKnown = ["theta"];
    for (const k of BUILTIN_FUNCS) allKnown.push(k);
    for (const k of Object.keys(CONSTANTS)) allKnown.push(k);
    if (knownSymbols) {
      for (const k of knownSymbols) allKnown.push(k);
    }
    // Sort longest first so "asin" beats "sin" / "a", "theta" beats "t".
    allKnown.sort((a, b) => b.length - a.length);

    while (i < word.length) {
      const rest = word.slice(i);
      let matched = null;

      // Exact match for the entire remainder takes top priority.
      if (rest === "theta" || BUILTIN_FUNCS.has(rest) || Object.prototype.hasOwnProperty.call(CONSTANTS, rest) ||
          (knownSymbols && knownSymbols.has(rest))) {
        out.push(rest);
        break;
      }

      // Variable with numeric subscript like x1, y2, a10 (matches even if not yet defined).
      const subMatch = /^([a-zA-Z]_?\d+)/.exec(rest);
      if (subMatch) {
        out.push(subMatch[1]);
        i += subMatch[1].length;
        continue;
      }

      // Check known multi-char prefixes.
      for (const k of allKnown) {
        if (k.length >= 2 && rest.startsWith(k)) {
          matched = k;
          break;
        }
      }
      if (matched) {
        out.push(matched);
        i += matched.length;
        continue;
      }

      // Fallback: single letter.
      out.push(word[i]);
      i += 1;
    }
    return out;
  }

  function tokenize(src, knownSymbols) {
    const rawTokens = [];
    let i = 0;
    const n = src.length;

    while (i < n) {
      const ch = src[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Range ellipsis ...
      if (src.slice(i, i + 3) === "...") {
        rawTokens.push({ type: "RANGE", value: "..." });
        i += 3;
        continue;
      }

      // Numbers (supports 3.14, .5, 1e-5, 2.3E+4)
      if (/[0-9]/.test(ch) || (ch === "." && i + 1 < n && /[0-9]/.test(src[i + 1]))) {
        let j = i;
        while (j < n && /[0-9]/.test(src[j])) j++;
        if (j < n && src[j] === "." && src[j + 1] !== ".") {
          j++;
          while (j < n && /[0-9]/.test(src[j])) j++;
        }
        if (j < n && (src[j] === "e" || src[j] === "E")) {
          let k = j + 1;
          if (k < n && (src[k] === "+" || src[k] === "-")) k++;
          if (k < n && /[0-9]/.test(src[k])) {
            j = k;
            while (j < n && /[0-9]/.test(src[j])) j++;
          }
        }
        rawTokens.push({ type: "NUM", value: parseFloat(src.slice(i, j)) });
        i = j;
        continue;
      }

      // Identifiers (with smart implicit-multiplication splitting)
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i;
        while (j < n && /[a-zA-Z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j);
        const parts = splitIdentRun(word, knownSymbols);
        for (const p of parts) {
          rawTokens.push({ type: "IDENT", value: p });
        }
        i = j;
        continue;
      }

      // Multi-char operators
      const two = src.slice(i, i + 2);
      if (two === "<=" || two === ">=" || two === "!=" || two === "==") {
        rawTokens.push({ type: "CMP", value: two === "==" ? "=" : two });
        i += 2;
        continue;
      }
      if (two === "&&") {
        rawTokens.push({ type: "AND", value: "&&" });
        i += 2;
        continue;
      }

      // Single-char operators and punctuation
      if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^" || ch === "%") {
        rawTokens.push({ type: "OP", value: ch });
        i++;
        continue;
      }
      if (ch === "<" || ch === ">" || ch === "=") {
        rawTokens.push({ type: "CMP", value: ch });
        i++;
        continue;
      }
      if (ch === "~") {
        rawTokens.push({ type: "TILDE", value: "~" });
        i++;
        continue;
      }
      if (ch === "!") {
        rawTokens.push({ type: "BANG", value: "!" });
        i++;
        continue;
      }
      if (ch === "'") {
        rawTokens.push({ type: "PRIME", value: "'" });
        i++;
        continue;
      }
      if (ch === "|") {
        rawTokens.push({ type: "BAR", value: "|" });
        i++;
        continue;
      }
      if (ch === "(") { rawTokens.push({ type: "LPAREN", value: "(" }); i++; continue; }
      if (ch === ")") { rawTokens.push({ type: "RPAREN", value: ")" }); i++; continue; }
      if (ch === "[") { rawTokens.push({ type: "LBRACK", value: "[" }); i++; continue; }
      if (ch === "]") { rawTokens.push({ type: "RBRACK", value: "]" }); i++; continue; }
      if (ch === "{") { rawTokens.push({ type: "LBRACE", value: "{" }); i++; continue; }
      if (ch === "}") { rawTokens.push({ type: "RBRACE", value: "}" }); i++; continue; }
      if (ch === ",") { rawTokens.push({ type: "COMMA", value: "," }); i++; continue; }
      if (ch === ":") { rawTokens.push({ type: "COLON", value: ":" }); i++; continue; }

      throw new Error(`Unexpected character '${ch}'`);
    }

    // Disambiguate | into ABS_OPEN / ABS_CLOSE.
    let absDepth = 0;
    const endsValue = (tok) =>
      tok && (
        tok.type === "NUM" || tok.type === "IDENT" || tok.type === "RPAREN" ||
        tok.type === "RBRACK" || tok.type === "RBRACE" || tok.type === "BANG" ||
        tok.type === "ABS_CLOSE" || tok.type === "PRIME"
      );

    for (let k = 0; k < rawTokens.length; k++) {
      if (rawTokens[k].type === "BAR") {
        const prev = rawTokens[k - 1];
        if (absDepth > 0 && endsValue(prev)) {
          rawTokens[k] = { type: "ABS_CLOSE", value: "|" };
          absDepth--;
        } else {
          rawTokens[k] = { type: "ABS_OPEN", value: "|" };
          absDepth++;
        }
      }
    }
    if (absDepth > 0) {
      throw new Error("Unclosed '|' absolute value bar");
    }

    // Insert implicit multiplication tokens.
    const out = [];
    const startsValue = (tok) =>
      tok && (
        tok.type === "NUM" || tok.type === "IDENT" || tok.type === "LPAREN" ||
        tok.type === "LBRACK" || tok.type === "ABS_OPEN"
      );

    for (let k = 0; k < rawTokens.length; k++) {
      const prev = out[out.length - 1];
      const curr = rawTokens[k];

      if (prev && endsValue(prev) && startsValue(curr)) {
        const isFuncCall = prev.type === "IDENT" && curr.type === "LPAREN";
        const prevIsPrimeBeforeCall = prev.type === "PRIME" && curr.type === "LPAREN";
        // Only suppress implicit '*' when prev is a function name immediately followed by '('.
        // Defined variables (like `a` in `y = ax` or `y = mx + b`) MUST still multiply with `x`!
        const isKnownFunc = isFuncCall && (
          BUILTIN_FUNCS.has(prev.value) ||
          (knownSymbols && knownSymbols.has(prev.value))
        );
        if (!isKnownFunc && !prevIsPrimeBeforeCall && !isFuncCall) {
          out.push({ type: "OP", value: "*", implicit: true });
        }
      }
      out.push(curr);
    }

    return out;
  }

  // ── Recursive-Descent Parser ───────────────────────────────────────────────
  function parseExpressionTokens(tokens, knownFuncs) {
    let pos = 0;
    const peek = (off = 0) => tokens[pos + off];
    const eat = () => tokens[pos++];
    const expect = (type, msg) => {
      const t = peek();
      if (!t || t.type !== type) {
        throw new Error(msg || `Expected ${type}, got ${t ? t.value : "end of input"}`);
      }
      return eat();
    };

    function parseComparison() {
      let left = parseAdd();
      const ops = [];
      const operands = [left];
      while (peek() && peek().type === "CMP") {
        ops.push(eat().value);
        operands.push(parseAdd());
      }
      if (ops.length === 0) return left;
      if (ops.length === 1) {
        return { type: "cmp", op: ops[0], left: operands[0], right: operands[1] };
      }
      // Chained comparisons: -2 <= x <= 2 -> AND of pairwise comparisons.
      let node = { type: "cmp", op: ops[0], left: operands[0], right: operands[1] };
      for (let i = 1; i < ops.length; i++) {
        node = {
          type: "and",
          left: node,
          right: { type: "cmp", op: ops[i], left: operands[i], right: operands[i + 1] },
        };
      }
      return node;
    }

    function parseAnd() {
      let left = parseComparison();
      while (peek() && peek().type === "AND") {
        eat();
        left = { type: "and", left, right: parseComparison() };
      }
      return left;
    }

    function parseAdd() {
      let left = parseMul();
      while (peek() && peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
        const op = eat().value;
        left = { type: "bin", op, left, right: parseMul() };
      }
      return left;
    }

    function parseMul() {
      let left = parseUnary();
      while (peek() && peek().type === "OP" && (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
        const op = eat().value;
        left = { type: "bin", op, left, right: parseUnary() };
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
        const op = eat().value;
        // Standard math & Desmos: -x^2 = -(x^2).
        const operand = parseUnary();
        return op === "-" ? { type: "neg", arg: operand } : operand;
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      if (peek() && peek().type === "OP" && peek().value === "^") {
        eat();
        // Right-associative power, allowing unary sign in exponent (e.g., 2^-x).
        const exp = parseUnary();
        return { type: "bin", op: "^", left: base, right: exp };
      }
      return base;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (peek()) {
        if (peek().type === "BANG") {
          eat();
          node = { type: "fact", arg: node };
        } else if (peek().type === "PRIME") {
          let order = 0;
          while (peek() && peek().type === "PRIME") {
            eat();
            order++;
          }
          if (node.type === "ident" && peek() && peek().type === "LPAREN") {
            eat();
            const args = parseArgList();
            expect("RPAREN", "Missing ')' after derivative call");
            node = { type: "prime_call", name: node.name, order, args };
          } else {
            throw new Error("Use prime notation on a function, e.g. f'(x)");
          }
        } else {
          break;
        }
      }
      return node;
    }

    function parseArgList() {
      const args = [];
      if (peek() && peek().type === "RPAREN") return args;
      args.push(parseAnd());
      while (peek() && peek().type === "COMMA") {
        eat();
        args.push(parseAnd());
      }
      return args;
    }

    function parseBraceExpr() {
      // Already consumed '{'.
      // Supports piecewise {cond: val, cond2: val2, default} or restriction {cond}.
      const branches = [];
      if (peek() && peek().type === "RBRACE") {
        eat();
        return { type: "num", value: 1 };
      }
      while (true) {
        const first = parseAnd();
        if (peek() && peek().type === "COLON") {
          eat();
          const val = parseAnd();
          branches.push({ cond: first, value: val });
        } else {
          branches.push({ cond: null, value: first });
        }
        if (peek() && peek().type === "COMMA") {
          eat();
          if (peek() && peek().type === "RBRACE") break;
        } else {
          break;
        }
      }
      expect("RBRACE", "Missing '}'");
      return { type: "piecewise", branches };
    }

    function parseListOrTuple() {
      // Already consumed '['.
      const items = [];
      if (peek() && peek().type === "RBRACK") {
        eat();
        return { type: "list", items: [] };
      }
      const first = parseAnd();
      if (peek() && peek().type === "RANGE") {
        eat();
        const end = parseAnd();
        expect("RBRACK", "Missing ']' in range");
        return { type: "range", start: first, step: null, end };
      }
      items.push(first);
      while (peek() && peek().type === "COMMA") {
        eat();
        const next = parseAnd();
        if (items.length === 1 && peek() && peek().type === "RANGE") {
          eat();
          const end = parseAnd();
          expect("RBRACK", "Missing ']' in range");
          return { type: "range", start: items[0], step: next, end };
        }
        items.push(next);
      }
      expect("RBRACK", "Missing ']'");
      return { type: "list", items };
    }

    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error("Unexpected end of expression");

      if (t.type === "NUM") {
        eat();
        return { type: "num", value: t.value };
      }

      if (t.type === "ABS_OPEN") {
        eat();
        const inner = parseAnd();
        expect("ABS_CLOSE", "Missing closing '|'");
        return { type: "call", name: "abs", args: [inner] };
      }

      if (t.type === "LBRACE") {
        eat();
        return parseBraceExpr();
      }

      if (t.type === "LBRACK") {
        eat();
        return parseListOrTuple();
      }

      if (t.type === "LPAREN") {
        eat();
        const first = parseAnd();
        if (peek() && peek().type === "COMMA") {
          eat();
          const second = parseAnd();
          expect("RPAREN", "Missing ')' in coordinate pair");
          return { type: "point", x: first, y: second };
        }
        expect("RPAREN", "Missing ')'");
        return first;
      }

      if (t.type === "IDENT") {
        eat();
        const name = t.value;

        // Trig/hyperbolic power syntax: sin^2(x) -> (sin(x))^2
        if (
          (TRIG_FUNCTIONS_SET.has(name) || name === "sinh" || name === "cosh" || name === "tanh") &&
          peek() && peek().type === "OP" && peek().value === "^"
        ) {
          // Peek ahead past ^ <exponent> to see if followed by '(' (allowing implicit '*' inserted by lexer).
          const savedPos = pos;
          eat(); // consume '^'
          const expNode = parseUnary();
          if (peek() && peek().type === "OP" && peek().value === "*" && peek().implicit && peek(1) && peek(1).type === "LPAREN") {
            eat(); // consume lexer-inserted implicit '*'
          }
          if (peek() && peek().type === "LPAREN") {
            eat();
            const args = parseArgList();
            expect("RPAREN", `Missing ')' in ${name}(...)`);
            return {
              type: "bin",
              op: "^",
              left: { type: "call", name, args },
              right: expNode,
            };
          }
          pos = savedPos;
        }

        // Check if followed by '(' -> function call or implicit multiplication.
        if (peek() && peek().type === "LPAREN") {
          const isFunc = BUILTIN_FUNCS.has(name) || (knownFuncs && knownFuncs.has(name));
          if (isFunc) {
            eat();
            const args = parseArgList();
            expect("RPAREN", `Missing ')' in ${name}(...)`);
            return { type: "call", name, args };
          }
          // Implicit multiplication like x(x+1) or a(b+c) when not a defined function.
          eat();
          const inner = parseAnd();
          if (peek() && peek().type === "COMMA") {
            // Looks like an undefined function call with multiple args; keep as call for clear error.
            const args = [inner];
            while (peek() && peek().type === "COMMA") {
              eat();
              args.push(parseAnd());
            }
            expect("RPAREN", `Missing ')' after ${name}(...)`);
            return { type: "call", name, args };
          }
          expect("RPAREN", "Missing ')'");
          return { type: "bin", op: "*", left: { type: "ident", name }, right: inner };
        }

        return { type: "ident", name };
      }

      throw new Error(`Unexpected token '${t.value}'`);
    }

    const ast = parseAnd();
    if (pos < tokens.length) {
      throw new Error(`Unexpected token '${tokens[pos].value}'`);
    }
    return ast;
  }

  function collectIdents(node, out = new Set()) {
    if (!node) return out;
    switch (node.type) {
      case "ident": out.add(node.name); break;
      case "neg":
      case "fact": collectIdents(node.arg, out); break;
      case "bin":
      case "cmp":
      case "and":
        collectIdents(node.left, out);
        collectIdents(node.right, out);
        break;
      case "point":
        collectIdents(node.x, out);
        collectIdents(node.y, out);
        break;
      case "list":
        node.items.forEach((it) => collectIdents(it, out));
        break;
      case "range":
        collectIdents(node.start, out);
        collectIdents(node.step, out);
        collectIdents(node.end, out);
        break;
      case "piecewise":
        node.branches.forEach((b) => {
          collectIdents(b.cond, out);
          collectIdents(b.value, out);
        });
        break;
      case "call":
        if (SPECIAL_FORMS.has(node.name)) {
          // Exclude bound variable in sum/prod/deriv/int.
          if ((node.name === "sum" || node.name === "prod") && node.args.length >= 4) {
            const boundVar = node.args[0].type === "ident" ? node.args[0].name : null;
            collectIdents(node.args[1], out);
            collectIdents(node.args[2], out);
            const inner = collectIdents(node.args[3], new Set());
            if (boundVar) inner.delete(boundVar);
            inner.forEach((v) => out.add(v));
          } else if (
            (node.name === "sum" || node.name === "prod") &&
            node.args.length >= 3 &&
            node.args[0].type === "cmp" &&
            node.args[0].op === "=" &&
            node.args[0].left.type === "ident"
          ) {
            const boundVar = node.args[0].left.name;
            collectIdents(node.args[0].right, out);
            collectIdents(node.args[1], out);
            const inner = collectIdents(node.args[2], new Set());
            inner.delete(boundVar);
            inner.forEach((v) => out.add(v));
          } else if (node.name === "deriv" && node.args.length === 2 && node.args[1].type === "ident") {
            const boundVar = node.args[1].name;
            const inner = collectIdents(node.args[0], new Set());
            inner.delete(boundVar);
            inner.forEach((v) => out.add(v));
          } else if (node.name === "deriv" && node.args.length >= 3 && node.args[1].type === "ident") {
            const boundVar = node.args[1].name;
            const inner = collectIdents(node.args[0], new Set());
            inner.delete(boundVar);
            inner.forEach((v) => out.add(v));
            collectIdents(node.args[2], out);
          } else if (node.name === "int" && node.args.length === 3) {
            const inner = collectIdents(node.args[0], new Set());
            inner.delete("x");
            inner.forEach((v) => out.add(v));
            collectIdents(node.args[1], out);
            collectIdents(node.args[2], out);
          } else if (node.name === "int" && node.args.length >= 4 && node.args[1].type === "ident") {
            const boundVar = node.args[1].name;
            const inner = collectIdents(node.args[0], new Set());
            inner.delete(boundVar);
            inner.forEach((v) => out.add(v));
            collectIdents(node.args[2], out);
            collectIdents(node.args[3], out);
          } else {
            node.args.forEach((a) => collectIdents(a, out));
          }
        } else {
          node.args.forEach((a) => collectIdents(a, out));
        }
        break;
      case "prime_call":
        out.add(node.name);
        node.args.forEach((a) => collectIdents(a, out));
        break;
    }
    return out;
  }

  // ── Adaptive Numerical Integration (Simpson's Rule) ────────────────────────
  function simpson(f, a, b) {
    const c = (a + b) * 0.5;
    return ((b - a) / 6) * (f(a) + 4 * f(c) + f(b));
  }

  function adaptiveSimpson(f, a, b, eps, whole, depth) {
    const c = (a + b) * 0.5;
    const left = simpson(f, a, c);
    const right = simpson(f, c, b);
    const delta = left + right - whole;
    if (depth <= 0 || Math.abs(delta) <= 15 * eps || !Number.isFinite(delta)) {
      return left + right + delta / 15;
    }
    return (
      adaptiveSimpson(f, a, c, eps * 0.5, left, depth - 1) +
      adaptiveSimpson(f, c, b, eps * 0.5, right, depth - 1)
    );
  }

  function integrateFinite(f, a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
    if (a === b) return 0;
    const sign = a > b ? -1 : 1;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const safeF = (x) => {
      const v = f(x);
      return Number.isFinite(v) ? v : 0;
    };
    const panels = 8;
    const step = (hi - lo) / panels;
    let total = 0;
    for (let i = 0; i < panels; i++) {
      const x0 = lo + i * step;
      const x1 = x0 + step;
      total += adaptiveSimpson(safeF, x0, x1, 1e-8, simpson(safeF, x0, x1), 12);
    }
    return sign * total;
  }

  function integrate(f, a, b) {
    if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
    if (a === b) return 0;
    const aInf = !Number.isFinite(a);
    const bInf = !Number.isFinite(b);
    if (!aInf && !bInf) return integrateFinite(f, a, b);

    // Improper integrals via smooth coordinate transforms + divergence guard!
    if (aInf && bInf) {
      if (a > b) return -integrate(f, b, a);
      const left = integrate(f, -Infinity, 0);
      const right = integrate(f, 0, Infinity);
      return Number.isFinite(left) && Number.isFinite(right) ? left + right : NaN;
    }
    if (b === Infinity && Number.isFinite(a)) {
      // x = a + t/(1-t), t in [0, 1), dx = dt/(1-t)^2
      const g = (t) => {
        if (t >= 1 - 1e-9) return 0;
        const oneMinus = 1 - t;
        const x = a + t / oneMinus;
        const v = f(x);
        return Number.isFinite(v) ? v / (oneMinus * oneMinus) : 0;
      };
      // Check tail divergence by comparing [a, 1e4] vs [a, 1e6]
      const tail1 = Math.abs(integrateFinite(f, a + 1000, a + 10000));
      const tail2 = Math.abs(integrateFinite(f, a + 10000, a + 100000));
      if (!Number.isFinite(tail1) || !Number.isFinite(tail2) || (tail2 > 0.05 && tail2 >= tail1 * 0.6)) {
        return NaN; // Divergent improper integral (e.g. int_1^inf 1/x dx)
      }
      const res = integrateFinite(g, 0, 1 - 1e-7);
      return Number.isFinite(res) && Math.abs(res) < 1e12 ? res : NaN;
    }
    if (a === -Infinity && Number.isFinite(b)) {
      return integrate((x) => f(-x), -b, Infinity);
    }
    if (a === Infinity && Number.isFinite(b)) return -integrate(f, b, Infinity);
    if (b === -Infinity && Number.isFinite(a)) return -integrate(f, -Infinity, a);
    return NaN;
  }

  // ── High-Accuracy Numerical Differentiation ────────────────────────────────
  function numericDeriv(f, x, order = 1) {
    if (order <= 0) return f(x);
    if (order === 1) {
      const h = Math.max(1e-6, Math.abs(x) * 1e-6);
      const f0 = f(x);
      const fm2 = f(x - 2 * h);
      const fm1 = f(x - h);
      const fp1 = f(x + h);
      const fp2 = f(x + 2 * h);
      // Detect non-differentiable corners (like |x| at x = 0) & jump discontinuities!
      if (Number.isFinite(f0) && Number.isFinite(fm1) && Number.isFinite(fp1)) {
        const dl1 = (f0 - fm1) / h;
        const dr1 = (fp1 - f0) / h;
        const scale = Math.max(1, Math.abs(dl1) + Math.abs(dr1));
        if (Math.abs(dr1 - dl1) > 1e-2 * scale) {
          // Confirm at smaller h so high-curvature smooth curves never false-positive.
          const h2 = h * 0.1;
          const fm1s = f(x - h2);
          const fp1s = f(x + h2);
          if (Number.isFinite(fm1s) && Number.isFinite(fp1s)) {
            const dl2 = (f0 - fm1s) / h2;
            const dr2 = (fp1s - f0) / h2;
            if (Math.abs(dr2 - dl2) > 0.5 * Math.abs(dr1 - dl1)) {
              return NaN; // Corner / cusp / jump -> undefined derivative!
            }
          }
        }
      }
      if ([fm2, fm1, fp1, fp2].every(Number.isFinite)) {
        return (-fp2 + 8 * fp1 - 8 * fm1 + fm2) / (12 * h);
      }
      return (fp1 - fm1) / (2 * h);
    }
    if (order === 2) {
      // Direct central 2nd-difference formula (avoids 100x nested-difference noise!)
      const h = Math.max(1e-4, Math.abs(x) * 1e-4);
      const fm1 = f(x - h);
      const f0 = f(x);
      const fp1 = f(x + h);
      if ([fm1, f0, fp1].every(Number.isFinite)) {
        return (fp1 - 2 * f0 + fm1) / (h * h);
      }
    }
    const h = Math.max(1e-3, Math.abs(x) * 1e-3);
    return (numericDeriv(f, x + h, order - 1) - numericDeriv(f, x - h, order - 1)) / (2 * h);
  }

  // Compute exact k-th symbolic derivative AST when possible (zero floating-point noise on zoom!).
  function symbolicDerivOrder(bodyAst, varName, order) {
    let cur = bodyAst;
    for (let k = 0; k < order; k++) {
      cur = symbolicDerivative(cur, varName);
      if (!cur) return null;
    }
    return cur;
  }

  // ── Symbolic Differentiator (for display & exact simple derivatives) ───────
  function symNum(v) { return { type: "num", value: v }; }
  function isZero(n) { return n.type === "num" && n.value === 0; }
  function isOne(n) { return n.type === "num" && n.value === 1; }

  function simplify(n) {
    if (!n) return n;
    if (n.type === "neg") {
      const a = simplify(n.arg);
      if (isZero(a)) return symNum(0);
      if (a.type === "num") return symNum(-a.value);
      if (a.type === "neg") return a.arg;
      return { type: "neg", arg: a };
    }
    if (n.type === "bin") {
      const l = simplify(n.left);
      const r = simplify(n.right);
      if (l.type === "num" && r.type === "num") {
        if (n.op === "+") return symNum(l.value + r.value);
        if (n.op === "-") return symNum(l.value - r.value);
        if (n.op === "*") return symNum(l.value * r.value);
        if (n.op === "/" && r.value !== 0) return symNum(l.value / r.value);
        if (n.op === "^") return symNum(Math.pow(l.value, r.value));
      }
      if (n.op === "+") {
        if (isZero(l)) return r;
        if (isZero(r)) return l;
      } else if (n.op === "-") {
        if (isZero(r)) return l;
        if (isZero(l)) return simplify({ type: "neg", arg: r });
      } else if (n.op === "*") {
        if (isZero(l) || isZero(r)) return symNum(0);
        if (isOne(l)) return r;
        if (isOne(r)) return l;
      } else if (n.op === "/") {
        if (isZero(l)) return symNum(0);
        if (isOne(r)) return l;
      } else if (n.op === "^") {
        if (isZero(r)) return symNum(1);
        if (isOne(r)) return l;
        if (isZero(l)) return symNum(0);
      }
      return { type: "bin", op: n.op, left: l, right: r };
    }
    if (n.type === "call") {
      return { type: "call", name: n.name, args: n.args.map(simplify) };
    }
    return n;
  }

  function symbolicDerivative(node, v) {
    if (!node) return null;
    const d = (x) => symbolicDerivative(x, v);
    const bin = (op, l, r) => simplify({ type: "bin", op, left: l, right: r });
    const neg = (a) => simplify({ type: "neg", arg: a });
    const call = (name, args) => simplify({ type: "call", name, args });

    switch (node.type) {
      case "num": return symNum(0);
      case "ident": return symNum(node.name === v ? 1 : 0);
      case "neg": {
        const da = d(node.arg);
        return da ? neg(da) : null;
      }
      case "bin": {
        const dl = d(node.left);
        const dr = d(node.right);
        if (!dl || !dr) return null;
        if (node.op === "+" || node.op === "-") return bin(node.op, dl, dr);
        if (node.op === "*") return bin("+", bin("*", dl, node.right), bin("*", node.left, dr));
        if (node.op === "/") {
          return bin(
            "/",
            bin("-", bin("*", dl, node.right), bin("*", node.left, dr)),
            bin("^", node.right, symNum(2))
          );
        }
        if (node.op === "^") {
          if (isZero(dr)) {
            return bin("*", bin("*", node.right, bin("^", node.left, bin("-", node.right, symNum(1)))), dl);
          }
          // General f^g = f^g * (g' ln f + g f'/f)
          const lnF = call("ln", [node.left]);
          const term = bin("+", bin("*", dr, lnF), bin("*", node.right, bin("/", dl, node.left)));
          return bin("*", node, term);
        }
        return null;
      }
      case "call": {
        if (node.args.length !== 1) return null;
        const u = node.args[0];
        const du = d(u);
        if (!du) return null;
        switch (node.name) {
          case "sin": return bin("*", call("cos", [u]), du);
          case "cos": return bin("*", neg(call("sin", [u])), du);
          case "tan": return bin("/", du, bin("^", call("cos", [u]), symNum(2)));
          case "exp": return bin("*", node, du);
          case "ln": return bin("/", du, u);
          case "log": case "log10":
            return bin("/", du, bin("*", u, symNum(Math.LN10)));
          case "sqrt": return bin("/", du, bin("*", symNum(2), node));
          case "abs": return bin("*", bin("/", u, node), du);
          case "sinh": return bin("*", call("cosh", [u]), du);
          case "cosh": return bin("*", call("sinh", [u]), du);
          case "tanh": return bin("/", du, bin("^", call("cosh", [u]), symNum(2)));
          case "asin": case "arcsin":
            return bin("/", du, call("sqrt", [bin("-", symNum(1), bin("^", u, symNum(2)))]));
          case "acos": case "arccos":
            return bin("/", neg(du), call("sqrt", [bin("-", symNum(1), bin("^", u, symNum(2)))]));
          case "atan": case "arctan":
            return bin("/", du, bin("+", symNum(1), bin("^", u, symNum(2))));
          default: return null;
        }
      }
      default: return null;
    }
  }

  function astToString(node) {
    if (!node) return "";
    switch (node.type) {
      case "num": return formatNumber(node.value);
      case "ident": return node.name;
      case "neg": return "-" + (node.arg.type === "bin" && (node.arg.op === "+" || node.arg.op === "-") ? `(${astToString(node.arg)})` : astToString(node.arg));
      case "bin": {
        const l = astToString(node.left);
        const r = astToString(node.right);
        const wrapAdd = (n) => n.type === "bin" && (n.op === "+" || n.op === "-");
        if (node.op === "*" || node.op === "/") {
          return `${wrapAdd(node.left) ? `(${l})` : l} ${node.op} ${wrapAdd(node.right) ? `(${r})` : r}`;
        }
        if (node.op === "^") {
          const wl = node.left.type === "bin" || node.left.type === "neg" ? `(${l})` : l;
          const wr = node.right.type === "bin" ? `(${r})` : r;
          return `${wl}^${wr}`;
        }
        return `${l} ${node.op} ${r}`;
      }
      case "call": return `${node.name}(${node.args.map(astToString).join(", ")})`;
      default: return "";
    }
  }

  // ── Complex Number Support (active when Complex Mode is enabled) ────────────
  function isComplex(v) {
    return Boolean(v && typeof v === "object" && v.__complex === true);
  }
  function makeComplex(re, im) {
    const r = Math.abs(re) < 1e-12 ? 0 : re;
    const i = Math.abs(im) < 1e-12 ? 0 : im;
    if (i === 0) return r;
    return { __complex: true, re: r, im: i };
  }
  function toComplex(v) {
    return isComplex(v) ? v : { __complex: true, re: Number(v), im: 0 };
  }
  function cMul(a, b) {
    return makeComplex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  }
  function cDiv(a, b) {
    const den = b.re * b.re + b.im * b.im;
    if (den === 0) return NaN;
    return makeComplex((a.re * b.re + a.im * b.im) / den, (a.im * b.re - a.re * b.im) / den);
  }
  function cExp(z) {
    const er = Math.exp(z.re);
    return makeComplex(er * Math.cos(z.im), er * Math.sin(z.im));
  }
  function cLn(z) {
    const mag = Math.hypot(z.re, z.im);
    if (mag === 0) return NaN;
    return makeComplex(Math.log(mag), Math.atan2(z.im, z.re));
  }
  function cSqrt(z) {
    const mag = Math.hypot(z.re, z.im);
    const re = Math.sqrt((mag + z.re) / 2);
    const im = (z.im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (mag - z.re) / 2));
    return makeComplex(re, im);
  }
  function cPow(a, b) {
    if (a.re === 0 && a.im === 0) {
      if (b.re === 0 && b.im === 0) return 1;
      if (b.re > 0 && b.im === 0) return 0;
      return NaN;
    }
    const lnA = toComplex(cLn(a));
    const prod = toComplex(cMul(b, lnA));
    return cExp(prod);
  }
  function formatComplex(v, maxDigits = 5) {
    if (!isComplex(v)) return formatNumber(v, maxDigits);
    const r = Math.abs(v.re) < 1e-10 ? 0 : v.re;
    const im = Math.abs(v.im) < 1e-10 ? 0 : v.im;
    if (im === 0) return formatNumber(r, maxDigits);
    const imAbs = Math.abs(im);
    const imStr = Math.abs(imAbs - 1) < 1e-10 ? "i" : `${formatNumber(imAbs, maxDigits)}i`;
    if (r === 0) return im < 0 ? `-${imStr}` : imStr;
    return `${formatNumber(r, maxDigits)} ${im < 0 ? "−" : "+"} ${imStr}`;
  }

  // ── AST Evaluator (supports scalars, lists, points, complex, closures) ────
  function realPow(x, y) {
    if (x < 0 && !Number.isInteger(y) && Number.isFinite(y)) {
      // Support real odd roots on negative bases: (-8)^(1/3) = -2, (-8)^(2/3) = 4, (-32)^(1/5) = -2.
      for (let q = 3; q <= 99; q += 2) {
        const p = Math.round(y * q);
        if (Math.abs(y - p / q) < 1e-9) {
          const sign = Math.abs(p) % 2 === 1 ? -1 : 1;
          return sign * Math.pow(-x, p / q);
        }
      }
    }
    return Math.pow(x, y);
  }

  function broadcastBinary(op, a, b, complexMode = false) {
    const fn = (x, y) => {
      switch (op) {
        case "+": return x + y;
        case "-": return x - y;
        case "*": return x * y;
        case "/": return y === 0 ? NaN : x / y;
        case "%": return ((x % y) + y) % y;
        case "^": return realPow(x, y);
        default: return NaN;
      }
    };
    if (complexMode && (isComplex(a) || isComplex(b) || (op === "^" && typeof a === "number" && a < 0 && typeof b === "number" && !Number.isInteger(b)))) {
      if (!Array.isArray(a) && !Array.isArray(b) && !isMatrix(a) && !isMatrix(b)) {
        const ca = toComplex(a);
        const cb = toComplex(b);
        switch (op) {
          case "+": return makeComplex(ca.re + cb.re, ca.im + cb.im);
          case "-": return makeComplex(ca.re - cb.re, ca.im - cb.im);
          case "*": return cMul(ca, cb);
          case "/": return cDiv(ca, cb);
          case "^": return cPow(ca, cb);
          default: return NaN;
        }
      }
    }
    if (typeof a === "number" && typeof b === "number") return fn(a, b);
    // Matrix arithmetic
    if (isMatrix(a) && isMatrix(b)) {
      if (op === "*") return matMul(a, b);
      if (op === "+" || op === "-") {
        return a.map((row, i) => row.map((v, j) => (op === "+" ? v + b[i][j] : v - b[i][j])));
      }
      return NaN;
    }
    if (isMatrix(a) && typeof b === "number") {
      if (op === "^" && Number.isInteger(b)) {
        if (b === 0) return matIdentity(a.length);
        if (b === -1) return matInv(a);
        let base = b < 0 ? matInv(a) : a;
        if (!isMatrix(base)) return NaN;
        let res = matIdentity(base.length);
        for (let k = 0; k < Math.abs(b); k++) res = matMul(res, base);
        return res;
      }
      return a.map((row) => row.map((v) => fn(v, b)));
    }
    if (typeof a === "number" && isMatrix(b)) {
      return b.map((row) => row.map((v) => fn(a, v)));
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      const n = Math.min(a.length, b.length);
      const out = new Array(n);
      for (let i = 0; i < n; i++) out[i] = broadcastBinary(op, a[i], b[i]);
      return out;
    }
    if (Array.isArray(a)) return a.map((v) => broadcastBinary(op, v, b));
    if (Array.isArray(b)) return b.map((v) => broadcastBinary(op, a, v));
    return NaN;
  }

  function evalNode(node, env, ctx, depth = 0) {
    if (depth > 40) throw new Error("Maximum recursion depth exceeded");
    if (!node) return NaN;

    switch (node.type) {
      case "num": return node.value;

      case "ident": {
        const name = node.name;
        if (Object.prototype.hasOwnProperty.call(env, name)) return env[name];
        if (ctx.vars && Object.prototype.hasOwnProperty.call(ctx.vars, name)) return ctx.vars[name];
        if (ctx.complexMode && name === "i") return { __complex: true, re: 0, im: 1 };
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) return CONSTANTS[name];
        return NaN;
      }

      case "neg": {
        const v = evalNode(node.arg, env, ctx, depth + 1);
        if (isComplex(v)) return makeComplex(-v.re, -v.im);
        return Array.isArray(v) ? v.map((x) => (isComplex(x) ? makeComplex(-x.re, -x.im) : -x)) : -v;
      }

      case "fact": {
        const v = evalNode(node.arg, env, ctx, depth + 1);
        return Array.isArray(v) ? v.map(factorial) : factorial(v);
      }

      case "bin": {
        const l = evalNode(node.left, env, ctx, depth + 1);
        const r = evalNode(node.right, env, ctx, depth + 1);
        return broadcastBinary(node.op, l, r, Boolean(ctx.complexMode));
      }

      case "cmp": {
        const l = evalNode(node.left, env, ctx, depth + 1);
        const r = evalNode(node.right, env, ctx, depth + 1);
        switch (node.op) {
          case "<": return l < r ? 1 : 0;
          case "<=": return l <= r ? 1 : 0;
          case ">": return l > r ? 1 : 0;
          case ">=": return l >= r ? 1 : 0;
          case "=": return Math.abs(l - r) < 1e-12 ? 1 : 0;
          case "!=": return Math.abs(l - r) >= 1e-12 ? 1 : 0;
          default: return 0;
        }
      }

      case "and": {
        const l = evalNode(node.left, env, ctx, depth + 1);
        if (!l) return 0;
        const r = evalNode(node.right, env, ctx, depth + 1);
        return r ? 1 : 0;
      }

      case "piecewise": {
        for (const br of node.branches) {
          if (br.cond === null) return evalNode(br.value, env, ctx, depth + 1);
          const ok = evalNode(br.cond, env, ctx, depth + 1);
          if (ok && Number.isFinite(ok)) return evalNode(br.value, env, ctx, depth + 1);
        }
        return NaN;
      }

      case "point": {
        const x = evalNode(node.x, env, ctx, depth + 1);
        const y = evalNode(node.y, env, ctx, depth + 1);
        if (Array.isArray(x) && Array.isArray(y)) {
          const n = Math.min(x.length, y.length);
          const pts = new Array(n);
          for (let i = 0; i < n; i++) pts[i] = { __point: true, x: x[i], y: y[i] };
          return pts;
        }
        if (Array.isArray(x)) return x.map((xv) => ({ __point: true, x: xv, y }));
        if (Array.isArray(y)) return y.map((yv) => ({ __point: true, x, y: yv }));
        return { __point: true, x, y };
      }

      case "list":
        return node.items.map((it) => evalNode(it, env, ctx, depth + 1));

      case "range": {
        const s = evalNode(node.start, env, ctx, depth + 1);
        const e = evalNode(node.end, env, ctx, depth + 1);
        const step = node.step ? evalNode(node.step, env, ctx, depth + 1) - s : (e >= s ? 1 : -1);
        if (!Number.isFinite(s) || !Number.isFinite(e) || !Number.isFinite(step) || step === 0) return [];
        const out = [];
        const maxLen = 500;
        if (step > 0) {
          for (let v = s; v <= e + 1e-12 && out.length < maxLen; v += step) out.push(v);
        } else {
          for (let v = s; v >= e - 1e-12 && out.length < maxLen; v += step) out.push(v);
        }
        return out;
      }

      case "prime_call": {
        const fnDef = ctx.funcs && ctx.funcs[node.name];
        if (!fnDef || fnDef.params.length !== 1) return NaN;
        const at = evalNode(node.args[0], env, ctx, depth + 1);
        const param = fnDef.params[0];
        // Cache exact symbolic derivative AST so zooming to 1e-12 is razor-clean!
        if (!fnDef.__symDeriv) fnDef.__symDeriv = {};
        if (!Object.prototype.hasOwnProperty.call(fnDef.__symDeriv, node.order)) {
          fnDef.__symDeriv[node.order] = symbolicDerivOrder(fnDef.body, param, node.order);
        }
        const exact = fnDef.__symDeriv[node.order];
        if (exact) {
          return evalNode(exact, Object.assign({}, env, { [param]: at }), ctx, depth + 1);
        }
        const f = (v) => evalNode(fnDef.body, Object.assign({}, env, { [param]: v }), ctx, depth + 1);
        return numericDeriv(f, at, node.order);
      }

      case "call": {
        const name = node.name;
        // Special calculus forms.
        if (name === "deriv") {
          if (node.args.length === 1) {
            const xVal = Object.prototype.hasOwnProperty.call(env, "x") ? env.x : NaN;
            const exact = symbolicDerivative(node.args[0], "x");
            if (exact) return evalNode(exact, Object.assign({}, env, { x: xVal }), ctx, depth + 1);
            const f = (v) => evalNode(node.args[0], Object.assign({}, env, { x: v }), ctx, depth + 1);
            return numericDeriv(f, xVal, 1);
          }
          if (node.args.length === 2) {
            // deriv(expr, var) wrt named variable (x, t, u, y, theta) OR deriv(expr, at) wrt x
            const at = evalNode(node.args[1], env, ctx, depth + 1);
            if (node.args[1].type === "ident" && !Object.prototype.hasOwnProperty.call(CONSTANTS, node.args[1].name)) {
              const vName = node.args[1].name;
              const cur = Number.isFinite(at) ? at : env[vName];
              const exact = symbolicDerivative(node.args[0], vName);
              if (exact) return evalNode(exact, Object.assign({}, env, { [vName]: cur }), ctx, depth + 1);
              const f = (v) => evalNode(node.args[0], Object.assign({}, env, { [vName]: v }), ctx, depth + 1);
              return numericDeriv(f, cur, 1);
            }
            const exact = symbolicDerivative(node.args[0], "x");
            if (exact) return evalNode(exact, Object.assign({}, env, { x: at }), ctx, depth + 1);
            const f = (v) => evalNode(node.args[0], Object.assign({}, env, { x: v }), ctx, depth + 1);
            return numericDeriv(f, at, 1);
          }
          if (node.args.length >= 3) {
            const vName = node.args[1].type === "ident" ? node.args[1].name : "x";
            const at = evalNode(node.args[2], env, ctx, depth + 1);
            const exact = symbolicDerivative(node.args[0], vName);
            if (exact) return evalNode(exact, Object.assign({}, env, { [vName]: at }), ctx, depth + 1);
            const f = (v) => evalNode(node.args[0], Object.assign({}, env, { [vName]: v }), ctx, depth + 1);
            return numericDeriv(f, at, 1);
          }
          return NaN;
        }

        if (name === "int") {
          if (node.args.length === 3) {
            const a = evalNode(node.args[1], env, ctx, depth + 1);
            const b = evalNode(node.args[2], env, ctx, depth + 1);
            const f = (v) => evalNode(node.args[0], Object.assign({}, env, { x: v }), ctx, depth + 1);
            return integrate(f, a, b);
          }
          if (node.args.length >= 4) {
            const vName = node.args[1].type === "ident" ? node.args[1].name : "x";
            const a = evalNode(node.args[2], env, ctx, depth + 1);
            const b = evalNode(node.args[3], env, ctx, depth + 1);
            const f = (v) => evalNode(node.args[0], Object.assign({}, env, { [vName]: v }), ctx, depth + 1);
            return integrate(f, a, b);
          }
          return NaN;
        }

        if (name === "sum" || name === "prod") {
          // Support sum(k, a, b, expr) and sum(k=a, b, expr)
          let varName = "k", lo = 1, hi = 1, body = null;
          if (node.args.length >= 4 && node.args[0].type === "ident") {
            varName = node.args[0].name;
            lo = Math.round(evalNode(node.args[1], env, ctx, depth + 1));
            hi = Math.round(evalNode(node.args[2], env, ctx, depth + 1));
            body = node.args[3];
          } else if (node.args.length >= 3 && node.args[0].type === "cmp" && node.args[0].op === "=") {
            varName = node.args[0].left.name;
            lo = Math.round(evalNode(node.args[0].right, env, ctx, depth + 1));
            hi = Math.round(evalNode(node.args[1], env, ctx, depth + 1));
            body = node.args[2];
          } else {
            return NaN;
          }
          if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo > 5000) return NaN;
          let acc = name === "sum" ? 0 : 1;
          for (let k = lo; k <= hi; k++) {
            const v = evalNode(body, Object.assign({}, env, { [varName]: k }), ctx, depth + 1);
            if (!Number.isFinite(v)) return NaN;
            acc = name === "sum" ? acc + v : acc * v;
          }
          return acc;
        }

        // User-defined function.
        const userFn = ctx.funcs && ctx.funcs[name];
        if (userFn) {
          const vals = node.args.map((a) => evalNode(a, env, ctx, depth + 1));
          if (vals.length !== userFn.params.length) return NaN;
          const localEnv = Object.assign({}, env);
          for (let i = 0; i < userFn.params.length; i++) localEnv[userFn.params[i]] = vals[i];
          return evalNode(userFn.body, localEnv, ctx, depth + 1);
        }

        // Built-in list-reducing functions.
        const evalArgs = node.args.map((a) => evalNode(a, env, ctx, depth + 1));
        if (LIST_REDUCING_FUNCS.has(name)) {
          return callListFunc(name, evalArgs);
        }

        // Built-in scalar functions (with automatic list broadcasting + complex mode support!).
        if (BUILTIN_FUNCS.has(name)) {
          if (ctx.complexMode && evalArgs.length === 1 && !Array.isArray(evalArgs[0])) {
            const z0 = evalArgs[0];
            if (name === "sqrt" && (isComplex(z0) || (typeof z0 === "number" && z0 < 0))) return cSqrt(toComplex(z0));
            if (isComplex(z0)) {
              if (name === "exp") return cExp(z0);
              if (name === "ln") return cLn(z0);
              if (name === "abs") return Math.hypot(z0.re, z0.im);
            }
          }
          if (evalArgs.some(Array.isArray)) {
            const len = Math.min(...evalArgs.filter(Array.isArray).map((a) => a.length));
            const out = new Array(len);
            for (let i = 0; i < len; i++) {
              const sliced = evalArgs.map((a) => (Array.isArray(a) ? a[i] : a));
              out[i] = callBuiltin(name, sliced, ctx.angleMode || "rad");
            }
            return out;
          }
          return callBuiltin(name, evalArgs, ctx.angleMode || "rad");
        }

        return NaN;
      }

      default: return NaN;
    }
  }

  // ── Statement Classifier ───────────────────────────────────────────────────
  function extractTrailingRestriction(src) {
    // Only extract a trailing {...} if it does NOT contain ':' (which is piecewise)
    // AND wraps the top level (starts after whitespace or operand, ends string).
    if (!src.endsWith("}")) return { main: src, restriction: null };
    let depth = 0;
    let start = -1;
    for (let i = src.length - 1; i >= 0; i--) {
      if (src[i] === "}") depth++;
      else if (src[i] === "{") {
        depth--;
        if (depth === 0) { start = i; break; }
      }
    }
    if (start <= 0) return { main: src, restriction: null };
    const before = src.slice(0, start).trim();
    const inside = src.slice(start + 1, -1).trim();
    // If preceded by an operator or comma/lparen, it's an inline piecewise expression, not a domain restriction.
    if (!before || /[+\-*/^=(,[{:,~<>!]$/.test(before) || inside.includes(":")) {
      return { main: src, restriction: null };
    }
    return { main: before, restriction: inside };
  }

  function findTopLevel(tokens, predicate) {
    let paren = 0, brack = 0, brace = 0, abs = 0;
    const hits = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === "LPAREN") paren++;
      else if (t.type === "RPAREN") paren--;
      else if (t.type === "LBRACK") brack++;
      else if (t.type === "RBRACK") brack--;
      else if (t.type === "LBRACE") brace++;
      else if (t.type === "RBRACE") brace--;
      else if (t.type === "ABS_OPEN") abs++;
      else if (t.type === "ABS_CLOSE") abs--;
      else if (paren === 0 && brack === 0 && brace === 0 && abs === 0 && predicate(t, i)) {
        hits.push(i);
      }
    }
    return hits;
  }

  function parseStatement(raw, knownVars, knownFuncs) {
    const trimmed = normalizeInput(raw);
    if (!trimmed) return { kind: "empty" };

    const knownFuncSet = knownFuncs instanceof Set ? knownFuncs : new Set(knownFuncs || []);
    const knownVarSet = knownVars instanceof Set ? knownVars : new Set(knownVars || []);
    const knownSymbols = new Set();
    for (const k of knownVarSet) knownSymbols.add(k);
    for (const k of knownFuncSet) knownSymbols.add(k);

    const { main, restriction } = extractTrailingRestriction(trimmed);
    const restrictionAst = restriction
      ? parseExpressionTokens(tokenize(restriction, knownSymbols), knownFuncSet)
      : null;

    const tokens = tokenize(main, knownSymbols);
    if (!tokens.length) return { kind: "empty" };

    // Regression: lhs ~ rhs
    const tildeHits = findTopLevel(tokens, (t) => t.type === "TILDE");
    if (tildeHits.length === 1) {
      const idx = tildeHits[0];
      const lhsAst = parseExpressionTokens(tokens.slice(0, idx), knownFuncSet);
      const rhsAst = parseExpressionTokens(tokens.slice(idx + 1), knownFuncSet);
      return { kind: "regression", lhsAst, rhsAst, restrictionAst, raw };
    }

    // Top-level comparison(s): =, <, <=, >, >=
    const cmpHits = findTopLevel(tokens, (t) => t.type === "CMP");

    // Chained inequality: a < y < b  or  a < x < b
    if (cmpHits.length === 2) {
      const mid = tokens.slice(cmpHits[0] + 1, cmpHits[1]);
      const op1 = tokens[cmpHits[0]].value;
      const op2 = tokens[cmpHits[1]].value;
      const lowAst = parseExpressionTokens(tokens.slice(0, cmpHits[0]), knownFuncSet);
      const hiAst = parseExpressionTokens(tokens.slice(cmpHits[1] + 1), knownFuncSet);
      if (mid.length === 1 && mid[0].type === "IDENT" && (mid[0].value === "y" || mid[0].value === "x")) {
        const axis = mid[0].value;
        return {
          kind: axis === "y" ? "band_y" : "band_x",
          lowAst, hiAst, op1, op2, restrictionAst, raw,
        };
      }
      // Fall back to general implicit inequality.
      const fullAst = parseExpressionTokens(tokens, knownFuncSet);
      return { kind: "inequality_implicit", fullAst, op: "<", restrictionAst, raw };
    }

    if (cmpHits.length === 1) {
      const idx = cmpHits[0];
      const op = tokens[idx].value;
      const lhsToks = tokens.slice(0, idx);
      const rhsToks = tokens.slice(idx + 1);
      if (!lhsToks.length || !rhsToks.length) {
        throw new Error("Incomplete equation or inequality");
      }

      // Function definition: f(x) = ... or g(x, y) = ...
      if (
        op === "=" &&
        lhsToks.length >= 4 &&
        lhsToks[0].type === "IDENT" &&
        lhsToks[1].type === "LPAREN" &&
        lhsToks[lhsToks.length - 1].type === "RPAREN" &&
        !BUILTIN_FUNCS.has(lhsToks[0].value)
      ) {
        const inner = lhsToks.slice(2, -1);
        const params = [];
        let ok = true;
        for (let k = 0; k < inner.length; k++) {
          if (k % 2 === 0 && inner[k].type === "IDENT") params.push(inner[k].value);
          else if (k % 2 === 1 && inner[k].type === "COMMA") continue;
          else { ok = false; break; }
        }
        if (ok && params.length >= 1) {
          const fnName = lhsToks[0].value;
          // Temporarily allow fnName? No, disallow direct self-recursion cleanly via eval guard.
          const bodyAst = parseExpressionTokens(rhsToks, knownFuncSet);
          return { kind: "func_def", name: fnName, params, bodyAst, restrictionAst, raw };
        }
      }

      const lhsAst = parseExpressionTokens(lhsToks, knownFuncSet);
      const rhsAst = parseExpressionTokens(rhsToks, knownFuncSet);
      const lhsVars = collectIdents(lhsAst);
      const rhsVars = collectIdents(rhsAst);

      if (op === "=") {
        // y = f(x)
        if (lhsAst.type === "ident" && lhsAst.name === "y" && !rhsVars.has("y")) {
          return { kind: "explicit_y", ast: rhsAst, restrictionAst, raw };
        }
        // x = f(y)
        if (lhsAst.type === "ident" && lhsAst.name === "x" && !rhsVars.has("x")) {
          return { kind: "explicit_x", ast: rhsAst, restrictionAst, raw };
        }
        // r = f(theta)
        if (lhsAst.type === "ident" && lhsAst.name === "r" && !rhsVars.has("r")) {
          return { kind: "polar", ast: rhsAst, restrictionAst, raw };
        }
        // Variable / slider assignment: a = 2.5
        if (
          lhsAst.type === "ident" &&
          !["x", "y", "r", "theta", "t"].includes(lhsAst.name) &&
          !Object.prototype.hasOwnProperty.call(CONSTANTS, lhsAst.name) &&
          !rhsVars.has("x") && !rhsVars.has("y") && !rhsVars.has("theta") && !rhsVars.has("t")
        ) {
          return { kind: "var_assign", name: lhsAst.name, ast: rhsAst, raw };
        }
        // General implicit equation F(x, y) = G(x, y)
        return { kind: "implicit", lhsAst, rhsAst, restrictionAst, raw };
      }

      // Single inequality (<, <=, >, >=)
      if (lhsAst.type === "ident" && lhsAst.name === "y" && !rhsVars.has("y")) {
        return { kind: "inequality_y", ast: rhsAst, op, restrictionAst, raw };
      }
      if (lhsAst.type === "ident" && lhsAst.name === "x" && !rhsVars.has("x")) {
        return { kind: "inequality_x", ast: rhsAst, op, restrictionAst, raw };
      }
      return { kind: "inequality_implicit", lhsAst, rhsAst, op, restrictionAst, raw };
    }

    // No top-level comparison: bare expression, point, list of points, or parametric curve.
    const ast = parseExpressionTokens(tokens, knownFuncSet);
    const vars = collectIdents(ast);

    if (ast.type === "point") {
      if (vars.has("t")) {
        return { kind: "parametric", xAst: ast.x, yAst: ast.y, restrictionAst, raw };
      }
      return { kind: "point", ast, restrictionAst, raw };
    }

    if (ast.type === "list" && ast.items.some((it) => it.type === "point")) {
      return { kind: "point", ast, restrictionAst, raw };
    }

    // Special visual calls MUST be checked before bare x/y/theta classification!
    if (ast.type === "call") {
      if (ast.name === "histogram" || ast.name === "boxplot" || ast.name === "dotplot") {
        return { kind: ast.name, args: ast.args, restrictionAst, raw };
      }
      if (
        ast.name === "normaldist" || ast.name === "tdist" || ast.name === "binomialdist" ||
        ast.name === "poissondist" || ast.name === "uniformdist" || ast.name === "expdist" ||
        ast.name === "chi2dist" || ast.name === "chisqdist"
      ) {
        return { kind: ast.name === "chisqdist" ? "chi2dist" : ast.name, args: ast.args, restrictionAst, raw };
      }
      if (ast.name === "polygon" || ast.name === "segment" || ast.name === "circle" || ast.name === "vector") {
        return { kind: "geometry", ast, restrictionAst, raw };
      }
      if (ast.name === "deriv" && ast.args.length === 2 && ast.args[1].type === "ident" && ast.args[1].name === "x") {
        return { kind: "explicit_y", ast, restrictionAst, raw };
      }
      if (ast.name === "int" && (ast.args.length === 3 || ast.args.length >= 4)) {
        const is4 = ast.args.length >= 4 && ast.args[1].type === "ident";
        return {
          kind: "integral_area",
          ast,
          exprAst: ast.args[0],
          varName: is4 ? ast.args[1].name : "x",
          lowAst: is4 ? ast.args[2] : ast.args[1],
          hiAst: is4 ? ast.args[3] : ast.args[2],
          raw,
        };
      }
    }

    if (vars.has("theta") && !vars.has("x") && !vars.has("y")) {
      return { kind: "polar", ast, restrictionAst, raw };
    }
    if (vars.has("x") && !vars.has("y")) {
      return { kind: "explicit_y", ast, restrictionAst, raw };
    }
    if (vars.has("y") && !vars.has("x")) {
      return { kind: "explicit_x", ast, restrictionAst, raw };
    }
    if (vars.has("x") && vars.has("y")) {
      return { kind: "implicit", lhsAst: ast, rhsAst: symNum(0), restrictionAst, raw };
    }

    // Pure value / list / calculation (like 2+3, mean([1,2,3]))
    return { kind: "value", ast, raw };
  }

  // ── Regression Solver (Levenberg-Marquardt Nonlinear Least Squares) ────────
  function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let i = 0; i < n; i++) {
      let maxRow = i;
      for (let k = i + 1; k < n; k++) {
        if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
      }
      [M[i], M[maxRow]] = [M[maxRow], M[i]];
      if (Math.abs(M[i][i]) < 1e-14) return null;
      for (let k = i + 1; k < n; k++) {
        const f = M[k][i] / M[i][i];
        for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  }

  function solveRegression(lhsAst, rhsAst, ctx) {
    const allVars = collectIdents(lhsAst, collectIdents(rhsAst, new Set()));
    const freeParams = [];
    for (const v of allVars) {
      if (
        !Object.prototype.hasOwnProperty.call(CONSTANTS, v) &&
        !(ctx.vars && Object.prototype.hasOwnProperty.call(ctx.vars, v)) &&
        !(ctx.funcs && Object.prototype.hasOwnProperty.call(ctx.funcs, v)) &&
        v !== "x" && v !== "y"
      ) {
        freeParams.push(v);
      }
    }
    // Check if LHS is a list column (e.g. y1) to get data length; also allow scalar tilde solving (e.g. 2*k ~ 10 or k+1 ~ 2*k-3)!
    const yDataRaw = evalNode(lhsAst, {}, ctx);
    const rhsRaw = evalNode(rhsAst, {}, ctx);
    const isListRegression = Array.isArray(yDataRaw) && yDataRaw.length >= 2;
    const isRhsListRegression = !isListRegression && Array.isArray(rhsRaw) && rhsRaw.length >= 2;
    const isScalarTilde = !isListRegression && !isRhsListRegression;
    const yData = isListRegression ? yDataRaw : (isRhsListRegression ? rhsRaw : [Number.isFinite(rhsRaw) ? rhsRaw : (Number.isFinite(yDataRaw) ? yDataRaw : 0)]);
    if (!freeParams.length) {
      throw new Error("Regression needs at least one unknown parameter");
    }

    const n = yData.length;
    const p = freeParams.length;
    const residualVec = (params) => {
      const localVars = Object.assign({}, ctx.vars);
      for (let i = 0; i < p; i++) localVars[freeParams[i]] = params[i];
      const localCtx = Object.assign({}, ctx, { vars: localVars });
      if (isScalarTilde) {
        const lv = evalNode(lhsAst, {}, localCtx);
        const rv = evalNode(rhsAst, {}, localCtx);
        const diff = lv - rv;
        return Number.isFinite(diff) ? [diff] : null;
      }
      const predRaw = evalNode(isRhsListRegression ? lhsAst : rhsAst, {}, localCtx);
      if (!Array.isArray(predRaw) || predRaw.length < n) return null;
      const r = new Array(n);
      for (let i = 0; i < n; i++) {
        const diff = yData[i] - predRaw[i];
        if (!Number.isFinite(diff)) return null;
        r[i] = diff;
      }
      return r;
    };

    const sse = (r) => r.reduce((acc, v) => acc + v * v, 0);

    let bestParams = new Array(p).fill(1);
    let bestSse = Infinity;
    const xVarGuess = xVarNameFromAst(rhsAst, ctx);
    const xArr = (ctx.vars && Array.isArray(ctx.vars[xVarGuess])) ? ctx.vars[xVarGuess] : [];
    const xMean = xArr.length ? statMean(xArr) : 1;
    const xMinG = xArr.length ? Math.min(...xArr) : 0;
    const xMaxG = xArr.length ? Math.max(...xArr) : 1;
    const xSpanG = Math.max(1e-3, xMaxG - xMinG);
    const yMinG = Math.min(...yData);
    const yMaxG = Math.max(...yData);
    const yMeanGuess = statMean(yData);
    const ySpanGuess = Math.max(1e-3, yMaxG - yMinG);
    const startVectors = [
      new Array(p).fill(1),
      new Array(p).fill(0.5),
      new Array(p).fill(-0.5),
      new Array(p).fill(0.1),
      new Array(p).fill(0.01),
      // Smart Logistic guess (L, k, x0)
      freeParams.map((name) => (name === "L" ? yMaxG * 1.15 : name === "k" ? 4 / xSpanG : name === "x0" ? xMean : 1)),
      // Smart Sinusoidal guess (a, b, c, d)
      freeParams.map((name) => (name === "a" ? ySpanGuess * 0.5 : name === "b" ? Math.PI * 2 / xSpanG : name === "c" ? 0 : name === "d" ? yMeanGuess : 1)),
      freeParams.map((name) => (name === "a" ? ySpanGuess * 0.5 : name === "b" ? Math.PI / xSpanG : name === "c" ? -Math.PI / 2 : name === "d" ? yMeanGuess : 0.5)),
      // Smart Exponential/Power guess
      freeParams.map((name) => (name === "a" ? Math.max(0.5, Math.abs(yMeanGuess)) : name === "b" ? 0.3 : name === "c" ? 0 : xMean * 0.1)),
      freeParams.map((name) => (name === "a" ? Math.max(0.5, Math.abs(yMinG)) : name === "b" ? -0.3 : 0.1)),
      new Array(p).fill(2),
    ];

    for (const sVec of startVectors) {
      let params = sVec.slice();
      let r = residualVec(params);
      if (!r) continue;
      let err = sse(r);
      let lambda = 0.01;

      for (let iter = 0; iter < 110; iter++) {
        const J = Array.from({ length: n }, () => new Array(p).fill(0));
        const eps = 1e-6;
        let ok = true;
        for (let j = 0; j < p; j++) {
          const pp = params.slice();
          pp[j] += eps;
          const rp = residualVec(pp);
          if (!rp) { ok = false; break; }
          for (let i = 0; i < n; i++) J[i][j] = (rp[i] - r[i]) / eps;
        }
        if (!ok) break;

        // Build (J^T J + lambda * I) delta = -J^T r
        const JTJ = Array.from({ length: p }, () => new Array(p).fill(0));
        const JTr = new Array(p).fill(0);
        for (let i = 0; i < p; i++) {
          for (let j = 0; j < p; j++) {
            let s = 0;
            for (let k = 0; k < n; k++) s += J[k][i] * J[k][j];
            JTJ[i][j] = s + (i === j ? lambda * (s + 1e-6) : 0);
          }
          let g = 0;
          for (let k = 0; k < n; k++) g += J[k][i] * r[k];
          JTr[i] = -g;
        }

        const delta = solveLinearSystem(JTJ, JTr);
        if (!delta) break;

        const nextParams = params.map((v, i) => v + delta[i]);
        const nextR = residualVec(nextParams);
        if (nextR) {
          const nextErr = sse(nextR);
          if (nextErr < err) {
            params = nextParams;
            r = nextR;
            const improvement = err - nextErr;
            err = nextErr;
            lambda = Math.max(1e-7, lambda * 0.3);
            if (improvement < 1e-12) break;
          } else {
            lambda = Math.min(1e7, lambda * 5);
          }
        } else {
          lambda = Math.min(1e7, lambda * 5);
        }
      }

      if (err < bestSse) {
        bestSse = err;
        bestParams = params;
      }
    }

    const yMean = statMean(yData);
    const sst = yData.reduce((acc, v) => acc + (v - yMean) ** 2, 0);
    const r2 = sst === 0 ? 1 : Math.max(0, 1 - bestSse / sst);
    const rmse = Math.sqrt(bestSse / Math.max(1, n));
    const paramMap = {};
    for (let i = 0; i < p; i++) paramMap[freeParams[i]] = bestParams[i];

    const xVarName = xVarNameFromAst(rhsAst, ctx);
    const xData = ctx.vars && Array.isArray(ctx.vars[xVarName]) ? ctx.vars[xVarName] : [];
    const residuals = [];
    const fitCtx = Object.assign({}, ctx, { vars: Object.assign({}, ctx.vars, paramMap) });
    const predFinal = evalNode(rhsAst, {}, fitCtx);
    if (Array.isArray(predFinal)) {
      for (let i = 0; i < n; i++) {
        const xv = i < xData.length ? xData[i] : i;
        const yHat = predFinal[i];
        if (Number.isFinite(xv) && Number.isFinite(yData[i]) && Number.isFinite(yHat)) {
          residuals.push({ x: xv, y: yData[i], yHat, r: yData[i] - yHat });
        }
      }
    }

    return { params: paramMap, r2, rmse, sse: bestSse, xVarName, residuals, isScalar: isScalarTilde };
  }

  function xVarNameFromAst(rhsAst, ctx) {
    const rhsIdents = collectIdents(rhsAst);
    for (const id of rhsIdents) {
      if (ctx.vars && Array.isArray(ctx.vars[id])) return id;
    }
    return "x1";
  }

  // ── Formatting Helpers ─────────────────────────────────────────────────────
  function formatNumber(v, maxDigits = 5) {
    if (typeof v !== "number") return String(v);
    if (!Number.isFinite(v)) return Number.isNaN(v) ? "undefined" : (v > 0 ? "∞" : "-∞");
    if (Math.abs(v) < 1e-10) return "0";
    if (Math.abs(v) >= 1e7 || (Math.abs(v) < 1e-4 && v !== 0)) {
      return v.toExponential(3).replace(/\.?0+e/, "e");
    }
    const fixed = Number(v.toFixed(maxDigits));
    return String(fixed);
  }

  // Convert a finite decimal to its simplest rational fraction p/q via continued fractions.
  // Returns { num, den, text } or null for integers / non-finite / irrationals.
  function toFraction(val, maxDen = 10000, tol = 1e-6) {
    if (typeof val !== "number" || !Number.isFinite(val)) return null;
    if (Math.abs(val) > 1e7 || Math.abs(val) < 1e-9) return null;
    const sign = val < 0 ? -1 : 1;
    const x0 = Math.abs(val);
    if (Math.abs(x0 - Math.round(x0)) < tol) return null;

    let x = x0;
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let best = null;
    for (let iter = 0; iter < 32; iter++) {
      const a = Math.floor(x);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      const err = Math.abs(x0 - h / k);
      const effTol = k <= 99 ? tol : 1e-10;
      if (k >= 2 && err <= effTol) {
        best = { num: sign * h, den: k };
        break;
      }
      const rem = x - a;
      if (rem < 1e-12) break;
      x = 1 / rem;
      h2 = h1; h1 = h;
      k2 = k1; k1 = k;
    }
    if (!best) return null;
    const g = gcd(Math.abs(best.num), best.den) || 1;
    const num = best.num / g;
    const den = best.den / g;
    if (den <= 1) return null;
    return { num, den, text: `${num}/${den}` };
  }

  global.MathEngine = {
    CONSTANTS,
    BUILTIN_FUNCS,
    normalizeInput,
    tokenize,
    parseExpressionTokens,
    parseStatement,
    collectIdents,
    evalNode,
    symbolicDerivative,
    astToString,
    toFraction,
    numericDeriv,
    integrate,
    solveRegression,
    summaryStats,
    statCorr,
    normalPdf,
    normalCdf,
    invNorm,
    tPdf,
    tCdf,
    binomialPdf,
    binomialCdf,
    poissonPdf,
    poissonCdf,
    uniformPdf,
    uniformCdf,
    expPdf,
    expCdf,
    chi2Pdf,
    chi2Cdf,
    invT,
    isMatrix,
    isComplex,
    formatComplex,
    formatNumber,
  };
})(typeof window !== "undefined" ? window : globalThis);
