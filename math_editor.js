/*
 * Varsna MathEditor — Zero-dependency, 100%-offline MathQuill-style visual equation editor.
 * Supports live raised superscripts (^), lowered subscripts (_), stacked fractions (/),
 * stretching square roots (sqrt), definite integrals (int) with upper/lower bounds & editable d[var],
 * Leibniz derivatives (d/d[var]) with editable variable, blinking caret, full arrow/Tab navigation,
 * click-to-place-caret, and clean bidirectional serialization with MathEngine strings.
 */
(function (global) {
  "use strict";

  const GREEK_PRETTY = { pi: "π", theta: "θ", tau: "τ", inf: "∞" };

  function makeRoot(items = []) {
    return { t: "root", items };
  }

  function makeCh(v) {
    return { t: "ch", v: String(v) };
  }

  // Convert a raw text string (like "x^2 + y_1") into a MathEditor item list.
  function parseItems(raw) {
    const s = String(raw || "")
      .replace(/π/g, "π")
      .replace(/θ/g, "θ")
      .replace(/τ/g, "τ")
      .replace(/∞/g, "∞")
      .replace(/≤/g, "≤")
      .replace(/≥/g, "≥")
      .replace(/≠/g, "≠")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-");

    const out = [];
    let i = 0;

    function readGroup(openCh, closeCh) {
      let depth = 1;
      const start = i + 1;
      let j = start;
      while (j < s.length && depth > 0) {
        if (s[j] === openCh) depth++;
        else if (s[j] === closeCh) depth--;
        j++;
      }
      i = j;
      return s.slice(start, depth === 0 ? j - 1 : j);
    }

    function readScriptAtom() {
      if (i >= s.length) return [];
      if (s[i] === "(") return parseItems(readGroup("(", ")"));
      if (s[i] === "{") return parseItems(readGroup("{", "}"));
      // Read contiguous digits, letters (single var/number/sign)
      const m = /^([+-]?\d+(?:\.\d+)?|[a-zA-Zπθτ])/.exec(s.slice(i));
      if (m) {
        i += m[0].length;
        return m[0].split("").map(makeCh);
      }
      return [makeCh(s[i++])];
    }

    while (i < s.length) {
      const rest = s.slice(i);

      // int(expr, var, lo, hi) -> visual ∫ block
      if (/^(?:int|∫)\s*\(/.test(rest) && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        const m = /^(?:int|∫)\s*\(/.exec(rest);
        i += m[0].length - 1;
        const inner = readGroup("(", ")");
        const args = splitTopCommas(inner);
        if (args.length === 4) {
          out.push({
            t: "int",
            lo: parseItems(args[2]),
            hi: parseItems(args[3]),
            body: parseItems(args[0]),
            v: parseItems(args[1] || "x"),
          });
          continue;
        }
        if (args.length === 3) {
          out.push({
            t: "int",
            lo: parseItems(args[1]),
            hi: parseItems(args[2]),
            body: parseItems(args[0]),
            v: [makeCh("x")],
          });
          continue;
        }
        out.push(makeCh("∫"), makeCh("("), ...parseItems(inner), makeCh(")"));
        continue;
      }

      // deriv(expr, var) -> visual d/d[var](expr) block
      if (/^deriv\s*\(/.test(rest) && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        const m = /^deriv\s*\(/.exec(rest);
        i += m[0].length - 1;
        const inner = readGroup("(", ")");
        const args = splitTopCommas(inner);
        if (args.length === 2) {
          out.push({
            t: "deriv",
            v: parseItems(args[1] || "x"),
            body: parseItems(args[0]),
          });
          continue;
        }
        out.push(...parseItems("deriv(" + inner + ")"));
        continue;
      }

      // log(arg, base) -> visual log_[base](arg) block
      if (/^log\s*\(/.test(rest) && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        const m = /^log\s*\(/.exec(rest);
        i += m[0].length - 1;
        const inner = readGroup("(", ")");
        const args = splitTopCommas(inner);
        if (args.length === 2) {
          out.push({
            t: "logb",
            base: parseItems(args[1]),
            arg: parseItems(args[0]),
          });
          continue;
        }
        out.push(makeCh("l"), makeCh("o"), makeCh("g"), makeCh("("), ...parseItems(inner), makeCh(")"));
        continue;
      }

      // sqrt(...) / √(...) -> visual radical block
      if (/^(?:sqrt|√)\s*\(/.test(rest) && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        const m = /^(?:sqrt|√)\s*\(/.exec(rest);
        i += m[0].length - 1;
        const inner = readGroup("(", ")");
        out.push({ t: "sqrt", items: parseItems(inner) });
        continue;
      }

      // Superscript ^
      if (s[i] === "^") {
        i++;
        const items = readScriptAtom();
        out.push({ t: "sup", items });
        continue;
      }

      // Subscript _
      if (s[i] === "_") {
        i++;
        const items = readScriptAtom();
        out.push({ t: "sub", items });
        continue;
      }

      // Auto-convert variable + digits (like x1, y2, a10) into visual subscript if not inside a longer word
      const varSub = /^([a-zA-Z])(\d+)(?![a-zA-Z])/.exec(rest);
      if (varSub && (i === 0 || !/[a-zA-Z0-9_]/.test(s[i - 1]))) {
        // Don't convert log2 or log10 or atan2
        const prev = out.slice(-4).map((n) => (n.t === "ch" ? n.v : "")).join("");
        const full = prev + varSub[0];
        if (!/(?:log2|log10|atan2|chi2)$/.test(full)) {
          out.push(makeCh(varSub[1]), { t: "sub", items: varSub[2].split("").map(makeCh) });
          i += varSub[0].length;
          continue;
        }
      }

      // Pretty unicode superscript/subscript characters
      const supCharMap = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+" };
      const subCharMap = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9" };
      if (supCharMap[s[i]]) {
        let buf = "";
        while (i < s.length && supCharMap[s[i]]) buf += supCharMap[s[i++]];
        out.push({ t: "sup", items: buf.split("").map(makeCh) });
        continue;
      }
      if (subCharMap[s[i]]) {
        let buf = "";
        while (i < s.length && subCharMap[s[i]]) buf += subCharMap[s[i++]];
        out.push({ t: "sub", items: buf.split("").map(makeCh) });
        continue;
      }

      out.push(makeCh(s[i++]));
    }
    return out;
  }

  function splitTopCommas(inner) {
    const parts = [];
    let d = 0, st = 0;
    for (let i = 0; i < inner.length; i++) {
      const c = inner[i];
      if (c === "(" || c === "[" || c === "{") d++;
      else if (c === ")" || c === "]" || c === "}") d = Math.max(0, d - 1);
      else if (c === "," && d === 0) {
        parts.push(inner.slice(st, i).trim());
        st = i + 1;
      }
    }
    parts.push(inner.slice(st).trim());
    return parts;
  }

  // Compute unclosed opening brackets in an item array -> LIFO array of ghost closers (e.g. [")", "]"]).
  const OPEN_TO_CLOSE = { "(": ")", "[": "]", "{": "}" };
  const CLOSE_CHARS = new Set([")", "]", "}"]);

  function computeGhostClosers(arr) {
    const stack = [];
    for (let i = 0; i < arr.length; i++) {
      const n = arr[i];
      if (!n || n.t !== "ch") continue;
      if (OPEN_TO_CLOSE[n.v]) {
        stack.push(OPEN_TO_CLOSE[n.v]);
      } else if (CLOSE_CHARS.has(n.v)) {
        const idx = stack.lastIndexOf(n.v);
        if (idx !== -1) stack.splice(idx, 1);
      }
    }
    return stack.reverse();
  }

  // Serialize a MathEditor item list into a clean MathEngine expression string.
  function serializeItems(items) {
    let s = "";
    for (let i = 0; i < items.length; i++) {
      const n = items[i];
      if (!n) continue;
      if (n.t === "ch") {
        s += n.v;
      } else if (n.t === "sup") {
        const inner = serializeItems(n.items).trim();
        s += inner.length ? `^(${inner})` : "";
      } else if (n.t === "sub") {
        const inner = serializeItems(n.items).trim();
        // Keep numeric subscripts tightly attached (x1), otherwise wrap cleanly.
        s += inner.length ? (/^\d+$/.test(inner) ? inner : `_${inner}`) : "";
      } else if (n.t === "frac") {
        const num = serializeItems(n.num).trim();
        const den = serializeItems(n.den).trim();
        if (!num && !den) continue;
        s += `((${num || "0"})/(${den || "1"}))`;
      } else if (n.t === "sqrt") {
        const inner = serializeItems(n.items).trim();
        s += `sqrt(${inner})`;
      } else if (n.t === "logb") {
        const base = serializeItems(n.base).trim();
        const arg = serializeItems(n.arg).trim();
        if (base && arg) {
          s += `log((${arg}), (${base}))`;
        } else {
          return "";
        }
      } else if (n.t === "int") {
        const lo = serializeItems(n.lo).trim();
        const hi = serializeItems(n.hi).trim();
        const body = serializeItems(n.body).trim();
        const v = serializeItems(n.v).trim() || "x";
        if (lo && hi && body) {
          s += `int((${body}), ${v}, ${lo}, ${hi})`;
        } else {
          // Incomplete integral — emit empty so no bogus error flashes while filling slots.
          return "";
        }
      } else if (n.t === "deriv") {
        const v = serializeItems(n.v).trim() || "x";
        const body = serializeItems(n.body).trim();
        if (body) {
          s += `deriv(${body}, ${v})`;
        } else {
          return "";
        }
      }
    }
    // Auto-close ghost brackets so e.g. log(12 evaluates live immediately just like Desmos!
    const ghosts = computeGhostClosers(items);
    if (ghosts.length) {
      // Only auto-append if there is content inside (avoid turning bare "log(" into broken "log()")
      const lastChar = s.trimEnd().slice(-1);
      if (lastChar !== "(" && lastChar !== "[" && lastChar !== "{") {
        s += ghosts.join("");
      }
    }
    return s;
  }

  function hasIncompleteBlock(items) {
    for (const n of items) {
      if (n.t === "int") {
        if (!serializeItems(n.lo).trim() || !serializeItems(n.hi).trim() || !serializeItems(n.body).trim()) return true;
      } else if (n.t === "deriv") {
        if (!serializeItems(n.body).trim()) return true;
      } else if (n.t === "frac") {
        if (!serializeItems(n.num).trim() || !serializeItems(n.den).trim()) return true;
      } else if (n.t === "sqrt") {
        if (!serializeItems(n.items).trim()) return true;
      } else if (n.t === "logb") {
        if (!serializeItems(n.base).trim() || !serializeItems(n.arg).trim()) return true;
      } else if (n.t === "sup" || n.t === "sub") {
        if (hasIncompleteBlock(n.items)) return true;
      }
    }
    return false;
  }

  // Return ordered child slot keys inside a structured node.
  function childSlots(node) {
    if (node.t === "sup" || node.t === "sub" || node.t === "sqrt") return ["items"];
    if (node.t === "frac") return ["num", "den"];
    if (node.t === "logb") return ["base", "arg"];
    if (node.t === "int") return ["lo", "hi", "body", "v"];
    if (node.t === "deriv") return ["v", "body"];
    return [];
  }

  function isBlock(node) {
    return node && node.t !== "ch";
  }

  // Path helper: cursor.path is [{ arr, idx }, ...] pointing from root down to active array.
  // Specifically, editor stores: stack = [{ node: root, key: "items" }, ...] and pos = index in top array.
  class MathEditor {
    constructor(opts = {}) {
      this.onChange = opts.onChange || (() => {});
      this.onEnter = opts.onEnter || (() => {});
      this.onBackspaceEmpty = opts.onBackspaceEmpty || (() => {});
      this.onArrowRow = opts.onArrowRow || (() => {});
      this.onSpecialRow = opts.onSpecialRow || (() => false);
      this.onFocus = opts.onFocus || (() => {});
      this.onBlur = opts.onBlur || (() => {});
      this.placeholder = opts.placeholder || "";

      this.root = makeRoot(opts.initialItems || parseItems(opts.initialExpr || ""));
      this.stack = [{ node: this.root, key: "items" }];
      this.pos = this.root.items.length;
      this.focused = false;
      this.selectAll = false;

      this.el = document.createElement("div");
      this.el.className = "mq-field";
      this.el.tabIndex = 0;
      this.el.setAttribute("role", "textbox");
      this.el.setAttribute("aria-label", "Math expression");

      this.el.addEventListener("focus", () => {
        this.focused = true;
        this.el.classList.add("mq-focused");
        this.render();
        this.onFocus();
      });

      this.el.addEventListener("blur", () => {
        this.focused = false;
        this.selectAll = false;
        this.el.classList.remove("mq-focused");
        this.render();
        this.onBlur();
      });

      this.el.addEventListener("keydown", (e) => this.handleKeyDown(e));
      this.el.addEventListener("paste", (e) => {
        e.preventDefault();
        const txt = (e.clipboardData && e.clipboardData.getData("text")) || "";
        if (txt) this.insertText(txt);
      });

      this.render();
    }

    activeArr() {
      const top = this.stack[this.stack.length - 1];
      return top.node[top.key];
    }

    focus() {
      this.el.focus({ preventScroll: false });
      this.focused = true;
      this.el.classList.add("mq-focused");
      this.render();
    }

    toExpr() {
      if (hasIncompleteBlock(this.root.items)) return "";
      return serializeItems(this.root.items);
    }

    toRawText() {
      return serializeItems(this.root.items);
    }

    toJSON() {
      return JSON.parse(JSON.stringify(this.root.items));
    }

    setFromExpr(expr) {
      this.root.items = parseItems(expr);
      this.stack = [{ node: this.root, key: "items" }];
      this.pos = this.root.items.length;
      this.render();
    }

    isEmpty() {
      return this.root.items.length === 0;
    }

    // Grab the word immediately before the cursor in the active array.
    wordBeforeCursor() {
      const arr = this.activeArr();
      let s = "";
      for (let i = this.pos - 1; i >= 0; i--) {
        if (arr[i].t !== "ch" || !/[a-zA-Z0-9_]/.test(arr[i].v)) break;
        s = arr[i].v + s;
      }
      return s;
    }

    removeBeforeCursor(count) {
      const arr = this.activeArr();
      const start = Math.max(0, this.pos - count);
      const removed = arr.splice(start, this.pos - start);
      this.pos = start;
      return removed;
    }

    // Pop a simple term before cursor to become fraction numerator (like Desmos `/`).
    popNumerator() {
      const arr = this.activeArr();
      if (this.pos === 0) return [];
      const prev = arr[this.pos - 1];
      // Matching (...) group
      if (prev.t === "ch" && prev.v === ")") {
        let depth = 0, start = this.pos - 1;
        while (start >= 0) {
          if (arr[start].t === "ch" && arr[start].v === ")") depth++;
          else if (arr[start].t === "ch" && arr[start].v === "(") {
            depth--;
            if (depth === 0) break;
          }
          start--;
        }
        if (start >= 0) {
          // Include preceding function name letters too (e.g. sin(x)/2)
          while (start > 0 && arr[start - 1].t === "ch" && /[a-zA-Z]/.test(arr[start - 1].v)) start--;
          const sliced = arr.splice(start, this.pos - start);
          this.pos = start;
          return sliced;
        }
      }
      // Contiguous operand (digits, letters, scripts, sqrt)
      let start = this.pos;
      while (start > 0) {
        const n = arr[start - 1];
        if (n.t === "sup" || n.t === "sub" || n.t === "sqrt") { start--; continue; }
        if (n.t === "ch" && /[a-zA-Z0-9_.πθτ]/.test(n.v)) { start--; continue; }
        break;
      }
      if (start < this.pos) {
        const sliced = arr.splice(start, this.pos - start);
        this.pos = start;
        return sliced;
      }
      return [];
    }

    emitChange() {
      this.render();
      this.onChange(this.toExpr(), this.toJSON());
    }

    // Insert a structured math block cleanly.
    insertBlock(node, focusKey) {
      const arr = this.activeArr();
      arr.splice(this.pos, 0, node);
      const nodeIdx = this.pos;
      this.stack.push({ node, key: focusKey, parentIdx: nodeIdx });
      this.pos = node[focusKey].length;
      this.emitChange();
    }

    insertIntegral() {
      this.insertBlock({ t: "int", lo: [], hi: [], body: [], v: [makeCh("x")] }, "lo");
    }

    insertDeriv(varName = "x") {
      const vItems = varName ? varName.split("").map(makeCh) : [makeCh("x")];
      this.insertBlock({ t: "deriv", v: vItems, body: [] }, "body");
    }

    insertSup(initial = "") {
      this.insertBlock({ t: "sup", items: initial ? initial.split("").map(makeCh) : [] }, "items");
    }

    insertSub(initial = "") {
      this.insertBlock({ t: "sub", items: initial ? initial.split("").map(makeCh) : [] }, "items");
    }

    insertSqrt() {
      this.insertBlock({ t: "sqrt", items: [] }, "items");
    }

    insertLogBase(baseInitial = "") {
      const baseItems = baseInitial ? baseInitial.split("").map(makeCh) : [];
      this.insertBlock({ t: "logb", base: baseItems, arg: [] }, "base");
    }

    insertFrac() {
      const num = this.popNumerator();
      const frac = { t: "frac", num, den: [] };
      const arr = this.activeArr();
      arr.splice(this.pos, 0, frac);
      this.stack.push({ node: frac, key: "den", parentIdx: this.pos });
      this.pos = 0;
      this.emitChange();
    }

    insertChar(ch) {
      const arr = this.activeArr();
      const top = this.stack.length > 1 ? this.stack[this.stack.length - 1] : null;

      // Inside deriv variable slot (d/d[v]) or log base slot (log_[b]), typing '(' jumps straight into body/arg!
      if (top && top.node.t === "deriv" && top.key === "v" && ch === "(") {
        top.key = "body";
        this.pos = 0;
        this.render();
        return;
      }
      if (top && top.node.t === "logb" && top.key === "base" && ch === "(") {
        top.key = "arg";
        this.pos = 0;
        this.render();
        return;
      }

      // Inside subscript, typing operators/delimiters exits back to baseline automatically (Desmos muscle memory!).
      if (top && top.node.t === "sub" && /^[=~\,()+\-*\/^<>≤≥≠\[\]{}]$/.test(ch)) {
        this.stack.pop();
        this.pos = top.parentIdx + 1;
        this.insertChar(ch);
        return;
      }

      // Inside superscript, typing '=', '~', or ',' exits to baseline first.
      if (top && top.node.t === "sup" && (ch === "=" || ch === "~" || ch === ",")) {
        this.stack.pop();
        this.pos = top.parentIdx + 1;
        this.insertChar(ch);
        return;
      }

      if (ch === "^") { this.insertSup(); return; }
      if (ch === "√") { this.insertSqrt(); return; }
      if (ch === "_") {
        // Typing log_ jumps straight into a visual log_[base](arg) block!
        const wLog = this.wordBeforeCursor();
        if (wLog.toLowerCase() === "log") {
          this.removeBeforeCursor(wLog.length);
          this.insertLogBase();
          return;
        }
        this.insertSub();
        return;
      }

      // Desmos auto-subscript: typing a digit right after a letter (L1, x1, y2, mx1) turns into subscript!
      if (/^[0-9]$/.test(ch) && (!top || (top.node.t !== "sub" && top.node.t !== "sup"))) {
        const w = this.wordBeforeCursor();
        const wl = w.toLowerCase();
        const isFnPrefix = /^(log|sin|cos|tan|csc|sec|cot|asin|acos|atan|sinh|cosh|tanh|chi|var|exp|abs|sqrt|mod|gcd|lcm|mean|max|min|sum|prod)$/.test(wl);
        if (/[a-zA-Z]$/.test(w) && !isFnPrefix) {
          this.insertSub(ch);
          return;
        }
      }
      if (ch === "/") {
        // Check if user just typed d/d -> convert to visual Leibniz derivative d/d[v](...)!
        const w = this.wordBeforeCursor();
        if (w === "d") {
          this.removeBeforeCursor(1);
          this.insertBlock({ t: "deriv", v: [], body: [] }, "v");
          return;
        }
        this.insertFrac();
        return;
      }

      // If user just typed "inf" -> "∞", smoothly ignore the remaining letters of "infinity".
      if (this._infTail && this._infTail.length > 0) {
        if (ch.toLowerCase() === this._infTail[0]) {
          this._infTail = this._infTail.slice(1);
          return;
        }
        this._infTail = "";
      }

      // If inside d/d[v](...) with empty v slot and user types 'd' (typing "d/dx" from keyboard!),
      // skip the duplicate 'd' so "d/dx" renders cleanly instead of "d/ddx".
      if (ch === "d" && top && top.node.t === "deriv" && top.key === "v" && arr.length === 0) {
        return;
      }

      // Auto-replace <=, >=, !=
      if (ch === "=" && this.pos > 0 && arr[this.pos - 1].t === "ch") {
        const p = arr[this.pos - 1].v;
        if (p === "<") { arr[this.pos - 1] = makeCh("≤"); this.emitChange(); return; }
        if (p === ">") { arr[this.pos - 1] = makeCh("≥"); this.emitChange(); return; }
        if (p === "!") { arr[this.pos - 1] = makeCh("≠"); this.emitChange(); return; }
      }

      arr.splice(this.pos, 0, makeCh(ch));
      this.pos++;

      // Check instant keyword conversions (only at top level for row types)
      const word = this.wordBeforeCursor();
      const lower = word.toLowerCase();
      if (this.stack.length === 1) {
        const fullLower = serializeItems(this.root.items).trim().toLowerCase();
        if (fullLower === "table" || fullLower === "note" || fullLower === "folder") {
          if (this.onSpecialRow(fullLower)) return;
        }
      }

      if (lower === "int") {
        this.removeBeforeCursor(word.length);
        this.insertIntegral();
        return;
      }
      if (lower === "sqrt") {
        this.removeBeforeCursor(word.length);
        this.insertSqrt();
        return;
      }
      if (lower === "pi") {
        this.removeBeforeCursor(word.length);
        this.activeArr().splice(this.pos, 0, makeCh("π"));
        this.pos++;
      } else if (lower === "theta") {
        this.removeBeforeCursor(word.length);
        this.activeArr().splice(this.pos, 0, makeCh("θ"));
        this.pos++;
      } else if (lower === "tau") {
        this.removeBeforeCursor(word.length);
        this.activeArr().splice(this.pos, 0, makeCh("τ"));
        this.pos++;
      } else if (lower === "inf") {
        this.removeBeforeCursor(word.length);
        this.activeArr().splice(this.pos, 0, makeCh("∞"));
        this.pos++;
        this._infTail = "inity";
      } else if (ch === "(" && lower === "" && this.pos >= 5) {
        // Check sqrt(
        const beforeParen = this.getTextBefore(this.pos - 1);
        if (/(^|[^a-zA-Z])sqrt$/.test(beforeParen)) {
          this.removeBeforeCursor(5); // remove "sqrt("
          this.insertSqrt();
          return;
        }
      }

      this.emitChange();
    }

    getTextBefore(endIdx) {
      const arr = this.activeArr();
      let s = "";
      for (let i = endIdx - 1; i >= 0; i--) {
        if (arr[i].t !== "ch") break;
        s = arr[i].v + s;
      }
      return s;
    }

    // Handle multi-char insertions from keypad or paste (e.g. "sin(", "^2", "x1", "π").
    insertText(text) {
      this.clearSelectionIfReplacing();
      const str = String(text || "");
      if (str === "^2") {
        this.insertSup("2");
        this.moveRight(); // step right out like Desmos a²!
        return;
      }
      if (str === "^") { this.insertSup(); return; }
      if (str === "_") { this.insertSub(); return; }
      if (str === "sqrt(" || str === "√(" || str === "√") { this.insertSqrt(); return; }
      if (str === "logb(") { this.insertLogBase(); return; }
      if (str === "d/dx(") { this.insertDeriv("x"); return; }
      if (str === "int(" || str === "∫(") { this.insertIntegral(); return; }
      if (str === "/") { this.insertFrac(); return; }

      // Route single characters from the on-screen ABC/math keypad through insertChar
      // so table, note, folder, int, sqrt, pi, auto-subscripts, and <=/>= all work identically!
      if (str.length === 1) {
        this.insertChar(str);
        return;
      }

      // For multi-char strings containing ^, _, sqrt, insert parsed nodes
      if (/[\^_]|sqrt\(|int\(|deriv\(/.test(str)) {
        const nodes = parseItems(str);
        const arr = this.activeArr();
        arr.splice(this.pos, 0, ...nodes);
        this.pos += nodes.length;
        this.emitChange();
        return;
      }

      for (let i = 0; i < str.length; i++) {
        this.activeArr().splice(this.pos, 0, makeCh(str[i]));
        this.pos++;
      }
      // Check keyword row conversion on pasted plain text too (e.g. "table", "note", "folder")
      if (this.stack.length === 1) {
        const full = serializeItems(this.root.items).trim().toLowerCase();
        if (full === "table" || full === "note" || full === "folder") {
          if (this.onSpecialRow(full)) return;
        }
      }
      this.emitChange();
    }

    backspace() {
      const arr = this.activeArr();
      if (this.pos > 0) {
        const prev = arr[this.pos - 1];
        if (isBlock(prev)) {
          // Step into the last slot of the block to delete inside rather than nuking it accidentally.
          const slots = childSlots(prev);
          const lastKey = slots[slots.length - 1];
          this.stack.push({ node: prev, key: lastKey, parentIdx: this.pos - 1 });
          this.pos = prev[lastKey].length;
          this.render();
          return;
        }
        arr.splice(this.pos - 1, 1);
        this.pos--;
        this.emitChange();
        return;
      }
      // At start of a child slot -> pop out; if block is completely empty, delete it!
      if (this.stack.length > 1) {
        const top = this.stack.pop();
        const parentArr = this.activeArr();
        const pIdx = top.parentIdx;
        const allEmpty = childSlots(top.node).every((k) => {
          if (top.node.t === "int" && k === "v") return true;
          if (top.node.t === "deriv" && k === "v") return true;
          return top.node[k].length === 0;
        });
        if (allEmpty && pIdx >= 0 && pIdx < parentArr.length) {
          parentArr.splice(pIdx, 1);
          this.pos = pIdx;
          this.emitChange();
        } else {
          this.pos = Math.min(pIdx, parentArr.length);
          this.render();
        }
        return;
      }
      // Empty root expression -> ask row controller to delete row
      if (this.root.items.length === 0) {
        this.onBackspaceEmpty();
      }
    }

    moveLeft() {
      const arr = this.activeArr();
      if (this.pos > 0) {
        const prev = arr[this.pos - 1];
        if (isBlock(prev)) {
          const slots = childSlots(prev);
          const lastKey = slots[slots.length - 1];
          this.stack.push({ node: prev, key: lastKey, parentIdx: this.pos - 1 });
          this.pos = prev[lastKey].length;
        } else {
          this.pos--;
        }
        this.render();
        return;
      }
      if (this.stack.length > 1) {
        const top = this.stack[this.stack.length - 1];
        const slots = childSlots(top.node);
        const sIdx = slots.indexOf(top.key);
        if (sIdx > 0) {
          top.key = slots[sIdx - 1];
          this.pos = top.node[top.key].length;
        } else {
          this.stack.pop();
          this.pos = top.parentIdx;
        }
        this.render();
      }
    }

    // Solidify the next grey ghost closing bracket into a real dark bracket and step past it.
    solidifyNextGhost() {
      const arr = this.activeArr();
      const ghosts = computeGhostClosers(arr);
      if (ghosts.length === 0) return false;
      const closeCh = ghosts[0];
      arr.splice(this.pos, 0, makeCh(closeCh));
      this.pos++;
      this.emitChange();
      return true;
    }

    moveRight() {
      const arr = this.activeArr();
      if (this.pos < arr.length) {
        const next = arr[this.pos];
        if (isBlock(next)) {
          const slots = childSlots(next);
          this.stack.push({ node: next, key: slots[0], parentIdx: this.pos });
          this.pos = 0;
        } else {
          this.pos++;
        }
        this.render();
        return;
      }
      // At end of slot: solidify next ghost closer into solid dark text just like Desmos!
      if (this.solidifyNextGhost()) return;
      if (this.stack.length > 1) {
        const top = this.stack[this.stack.length - 1];
        const slots = childSlots(top.node);
        const sIdx = slots.indexOf(top.key);
        if (sIdx < slots.length - 1) {
          top.key = slots[sIdx + 1];
          this.pos = 0;
        } else {
          this.stack.pop();
          this.pos = top.parentIdx + 1;
        }
        this.render();
      }
    }

    moveVertical(dir) {
      if (this.stack.length > 1) {
        const top = this.stack[this.stack.length - 1];
        if (top.node.t === "int") {
          if (dir === -1 && top.key === "lo") { top.key = "hi"; this.pos = top.node.hi.length; this.render(); return true; }
          if (dir === 1 && top.key === "hi") { top.key = "lo"; this.pos = top.node.lo.length; this.render(); return true; }
        }
        if (top.node.t === "frac") {
          if (dir === -1 && top.key === "den") { top.key = "num"; this.pos = top.node.num.length; this.render(); return true; }
          if (dir === 1 && top.key === "num") { top.key = "den"; this.pos = top.node.den.length; this.render(); return true; }
        }
        if (top.node.t === "sup" && dir === 1) {
          this.stack.pop(); this.pos = top.parentIdx + 1; this.render(); return true;
        }
        if (top.node.t === "sub" && dir === -1) {
          this.stack.pop(); this.pos = top.parentIdx + 1; this.render(); return true;
        }
      }
      this.onArrowRow(dir);
      return false;
    }

    stepOutTab(shift) {
      // Pressing Tab with unclosed ghost brackets turns the ghost bracket solid dark just like Desmos!
      if (!shift && this.solidifyNextGhost()) {
        return true;
      }
      if (this.stack.length > 1) {
        const top = this.stack[this.stack.length - 1];
        const slots = childSlots(top.node);
        const sIdx = slots.indexOf(top.key);
        if (!shift && sIdx < slots.length - 1) {
          top.key = slots[sIdx + 1];
          this.pos = top.node[top.key].length;
        } else if (shift && sIdx > 0) {
          top.key = slots[sIdx - 1];
          this.pos = top.node[top.key].length;
        } else {
          this.stack.pop();
          this.pos = shift ? top.parentIdx : top.parentIdx + 1;
        }
        this.render();
        return true;
      }
      return false;
    }

    clearSelectionIfReplacing() {
      if (!this.selectAll) return false;
      const arr = this.activeArr();
      arr.length = 0;
      this.pos = 0;
      this.selectAll = false;
      return true;
    }

    handleKeyDown(e) {
      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        // Ctrl/Cmd + A selects ONLY the math inside this box — never the whole webpage!
        if (k === "a") {
          e.preventDefault();
          e.stopPropagation();
          this.selectAll = true;
          this.render();
          return;
        }
        // Ctrl/Cmd + C copies just this box's expression (or active slot)
        if (k === "c" && this.selectAll) {
          e.preventDefault();
          const txt = serializeItems(this.activeArr());
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(() => {});
          }
          return;
        }
        // Ctrl/Cmd + X cuts just this box's expression (or active slot)
        if (k === "x" && this.selectAll) {
          e.preventDefault();
          const txt = serializeItems(this.activeArr());
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(() => {});
          }
          this.clearSelectionIfReplacing();
          this.emitChange();
          return;
        }
        return; // allow paste, browser undo, etc.
      }
      if (e.key === "ArrowLeft") { e.preventDefault(); this.selectAll = false; this.moveLeft(); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); this.selectAll = false; this.moveRight(); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); this.selectAll = false; this.moveVertical(-1); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); this.selectAll = false; this.moveVertical(1); return; }
      if (e.key === "Tab") {
        this.selectAll = false;
        if (this.stepOutTab(e.shiftKey)) { e.preventDefault(); return; }
        return;
      }
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        if (this.selectAll) {
          this.clearSelectionIfReplacing();
          this.emitChange();
          return;
        }
        this.backspace();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        this.selectAll = false;
        if (this.stack.length === 1) {
          const full = serializeItems(this.root.items).trim().toLowerCase();
          if (full === "table" || full === "note" || full === "folder") {
            if (this.onSpecialRow(full)) return;
          }
        }
        this.onEnter();
        return;
      }
      if (e.key === " ") {
        this.selectAll = false;
        // Space exits superscript/subscript/frac denominator cleanly like Desmos!
        if (this.stack.length > 1 && ["sup", "sub", "frac", "v"].includes(this.stack[this.stack.length - 1].node.t === "sup" ? "sup" : this.stack[this.stack.length - 1].key)) {
          e.preventDefault();
          const top = this.stack.pop();
          this.pos = top.parentIdx + 1;
          this.render();
          return;
        }
        e.preventDefault();
        this.insertChar(" ");
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        this.clearSelectionIfReplacing();
        this.insertChar(e.key);
      }
    }

    // Build clickable DOM for a node array at a given stack path.
    renderArray(node, key, pathSoFar, extraClass = "") {
      const span = document.createElement("span");
      span.className = "mq-slot" + (extraClass ? ` ${extraClass}` : "");
      const arr = node[key];
      const isHere = this.focused && this.stack.length === pathSoFar.length &&
        this.stack[this.stack.length - 1].node === node &&
        this.stack[this.stack.length - 1].key === key;

      if (arr.length === 0 && !isHere) span.classList.add("mq-empty");
      if (isHere) span.classList.add("mq-active-slot");
      if (isHere && this.selectAll && arr.length > 0) span.classList.add("mq-selected");

      const placeAt = (idx, ev) => {
        ev.stopPropagation();
        this.selectAll = false;
        this.stack = pathSoFar.slice();
        this.pos = idx;
        this.focus();
      };

      const makeCaret = () => {
        const c = document.createElement("span");
        c.className = "mq-caret";
        return c;
      };

      // Mark built-in function / operator names (sin, cos, log, mean, median, stdev, histogram, ...)
      // so they render upright in normal Roman font just like Desmos while variables stay italic!
      const OPERATOR_NAMES = new Set([
        "sin", "cos", "tan", "csc", "sec", "cot",
        "arcsin", "arccos", "arctan", "asin", "acos", "atan",
        "sinh", "cosh", "tanh", "csch", "sech", "coth",
        "arcsinh", "arccosh", "arctanh", "asinh", "acosh", "atanh",
        "exp", "ln", "log", "sqrt", "cbrt", "nthroot", "abs", "sign", "sgn",
        "floor", "ceil", "round", "mod", "gcd", "lcm", "npr", "ncr", "min", "max",
        "mean", "median", "stdev", "stdevp", "var", "varp", "mad", "cov", "covp",
        "corr", "spearman", "quantile", "quartile", "stats", "total", "length",
        "count", "join", "sort", "shuffle", "unique", "repeat", "for",
        "histogram", "boxplot", "dotplot", "normaldist", "tdist",
        "binomialdist", "poissondist", "uniformdist", "chisqdist", "chi2dist",
        "pdf", "cdf", "inversecdf", "random", "distance", "midpoint", "polygon",
        "deriv", "int", "sum", "prod",
      ]);
      const builtinSet = global.MathEngine && global.MathEngine.BUILTIN_FUNCS;
      const fnIdx = new Set();
      let runStart = -1;
      let runText = "";
      const flushRun = () => {
        if (runStart >= 0) {
          const low = runText.toLowerCase();
          if (OPERATOR_NAMES.has(low) || (builtinSet && builtinSet.has(low))) {
            for (let k = runStart; k < runStart + runText.length; k++) fnIdx.add(k);
          }
          runStart = -1;
          runText = "";
        }
      };
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (it.t === "ch" && /[a-zA-Z]/.test(it.v)) {
          if (runStart < 0) runStart = i;
          runText += it.v;
        } else {
          flushRun();
        }
      }
      flushRun();

      if (isHere && this.pos === 0) span.appendChild(makeCaret());

      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        if (item.t === "ch") {
          const ch = document.createElement("span");
          const isFn = fnIdx.has(i);
          ch.className = "mq-ch" + (isFn ? " mq-fn" : /[a-zA-Zπθτ]/.test(item.v) ? " mq-var" : /[+\-−=<>≤≥≠~*/,]/.test(item.v) ? " mq-op" : item.v === "'" ? " mq-prime" : "");
          ch.textContent = item.v === "-" ? "−" : item.v === "*" ? "·" : item.v;
          ch.addEventListener("mousedown", (ev) => {
            const rect = ch.getBoundingClientRect();
            const after = ev.clientX > rect.left + rect.width / 2;
            placeAt(after ? i + 1 : i, ev);
          });
          span.appendChild(ch);
        } else if (item.t === "sup") {
          const el = document.createElement("span");
          el.className = "mq-sup";
          el.appendChild(this.renderArray(item, "items", pathSoFar.concat([{ node: item, key: "items", parentIdx: i }])));
          span.appendChild(el);
        } else if (item.t === "sub") {
          const el = document.createElement("span");
          el.className = "mq-sub";
          el.appendChild(this.renderArray(item, "items", pathSoFar.concat([{ node: item, key: "items", parentIdx: i }])));
          span.appendChild(el);
        } else if (item.t === "frac") {
          const el = document.createElement("span");
          el.className = "mq-frac";
          el.appendChild(this.renderArray(item, "num", pathSoFar.concat([{ node: item, key: "num", parentIdx: i }]), "mq-num"));
          const bar = document.createElement("span");
          bar.className = "mq-frac-bar";
          el.appendChild(bar);
          el.appendChild(this.renderArray(item, "den", pathSoFar.concat([{ node: item, key: "den", parentIdx: i }]), "mq-den"));
          span.appendChild(el);
        } else if (item.t === "sqrt") {
          const el = document.createElement("span");
          el.className = "mq-sqrt";
          const rad = document.createElement("span");
          rad.className = "mq-rad";
          rad.textContent = "√";
          el.appendChild(rad);
          el.appendChild(this.renderArray(item, "items", pathSoFar.concat([{ node: item, key: "items", parentIdx: i }]), "mq-sqrt-body"));
          span.appendChild(el);
        } else if (item.t === "logb") {
          const el = document.createElement("span");
          el.className = "mq-logb";
          const lbl = document.createElement("span");
          lbl.className = "mq-fn-name";
          lbl.textContent = "log";
          const baseEl = document.createElement("span");
          baseEl.className = "mq-sub mq-log-base";
          baseEl.appendChild(this.renderArray(item, "base", pathSoFar.concat([{ node: item, key: "base", parentIdx: i }])));
          const lp = document.createElement("span"); lp.className = "mq-ch"; lp.textContent = "(";
          const argEl = this.renderArray(item, "arg", pathSoFar.concat([{ node: item, key: "arg", parentIdx: i }]), "mq-log-arg");
          const rp = document.createElement("span"); rp.className = "mq-ch"; rp.textContent = ")";
          el.append(lbl, baseEl, lp, argEl, rp);
          span.appendChild(el);
        } else if (item.t === "int") {
          const el = document.createElement("span");
          el.className = "mq-int";
          const g = document.createElement("span");
          g.className = "mq-int-glyph";
          g.textContent = "∫";
          const bounds = document.createElement("span");
          bounds.className = "mq-int-bounds";
          bounds.appendChild(this.renderArray(item, "hi", pathSoFar.concat([{ node: item, key: "hi", parentIdx: i }]), "mq-bound mq-hi"));
          bounds.appendChild(this.renderArray(item, "lo", pathSoFar.concat([{ node: item, key: "lo", parentIdx: i }]), "mq-bound mq-lo"));
          const ilp = document.createElement("span"); ilp.className = "mq-ch"; ilp.textContent = "(";
          const bodyEl = this.renderArray(item, "body", pathSoFar.concat([{ node: item, key: "body", parentIdx: i }]), "mq-int-body");
          const irp = document.createElement("span"); irp.className = "mq-ch"; irp.textContent = ")";
          const diff = document.createElement("span");
          diff.className = "mq-int-diff";
          const dCh = document.createElement("span");
          dCh.className = "mq-ch mq-var";
          dCh.textContent = "d";
          diff.appendChild(dCh);
          diff.appendChild(this.renderArray(item, "v", pathSoFar.concat([{ node: item, key: "v", parentIdx: i }]), "mq-int-var"));
          el.append(g, bounds, ilp, bodyEl, irp, diff);
          span.appendChild(el);
        } else if (item.t === "deriv") {
          const el = document.createElement("span");
          el.className = "mq-deriv";
          const frac = document.createElement("span");
          frac.className = "mq-frac mq-d-frac";
          const num = document.createElement("span");
          num.className = "mq-num mq-ch mq-var";
          num.textContent = "d";
          const bar = document.createElement("span");
          bar.className = "mq-frac-bar";
          const den = document.createElement("span");
          den.className = "mq-den mq-d-den";
          const dCh = document.createElement("span");
          dCh.className = "mq-ch mq-var";
          dCh.textContent = "d";
          den.appendChild(dCh);
          den.appendChild(this.renderArray(item, "v", pathSoFar.concat([{ node: item, key: "v", parentIdx: i }]), "mq-deriv-var"));
          frac.append(num, bar, den);
          const lp = document.createElement("span"); lp.className = "mq-ch"; lp.textContent = "(";
          const bodyEl = this.renderArray(item, "body", pathSoFar.concat([{ node: item, key: "body", parentIdx: i }]), "mq-deriv-body");
          const rp = document.createElement("span"); rp.className = "mq-ch"; rp.textContent = ")";
          el.append(frac, lp, bodyEl, rp);
          span.appendChild(el);
        }

        if (isHere && this.pos === i + 1) span.appendChild(makeCaret());
      }

      // Render light-grey ghost closing brackets for any unclosed (, [, { (exact Desmos feel!)
      const ghosts = computeGhostClosers(arr);
      for (let gIdx = 0; gIdx < ghosts.length; gIdx++) {
        const gEl = document.createElement("span");
        gEl.className = "mq-ch mq-ghost";
        gEl.textContent = ghosts[gIdx];
        gEl.title = "Press Tab or → to close bracket";
        gEl.addEventListener("mousedown", (ev) => {
          ev.stopPropagation();
          this.stack = pathSoFar.slice();
          this.pos = arr.length;
          // Solidify clicked ghost bracket(s) up to and including gIdx
          for (let k = 0; k <= gIdx; k++) {
            arr.push(makeCh(ghosts[k]));
          }
          this.pos = arr.length;
          this.focus();
          this.emitChange();
        });
        span.appendChild(gEl);
      }

      span.addEventListener("mousedown", (ev) => {
        if (ev.target === span) placeAt(arr.length, ev);
      });
      return span;
    }

    render() {
      this.el.innerHTML = "";
      if (this.root.items.length === 0 && !this.focused && this.placeholder) {
        const ph = document.createElement("span");
        ph.className = "mq-placeholder";
        ph.textContent = this.placeholder;
        this.el.appendChild(ph);
        return;
      }
      this.el.appendChild(this.renderArray(this.root, "items", [{ node: this.root, key: "items" }], "mq-root"));
      if (this.focused && this.el.scrollWidth > this.el.clientWidth) {
        const caret = this.el.querySelector(".mq-caret");
        if (caret && caret.getBoundingClientRect && this.el.getBoundingClientRect) {
          const box = this.el.getBoundingClientRect();
          const cRect = caret.getBoundingClientRect();
          if (cRect.right > box.right - 6) {
            this.el.scrollLeft += cRect.right - box.right + 12;
          } else if (cRect.left < box.left + 4) {
            this.el.scrollLeft -= box.left - cRect.left + 12;
          }
        }
      }
    }
  }

  global.MathEditor = MathEditor;
  global.MathEditorUtil = { parseItems, serializeItems };
})(typeof window !== "undefined" ? window : this);
