/*
 * Varsna Braille Module — Zero-dependency Nemeth & UEB Math Braille translator
 * plus Perkins Six-Key chord decoder (F=1, D=2, S=3, J=4, K=5, L=6).
 */
(function (global) {
  "use strict";

  // Grade-1 Braille letters (shared by Nemeth and UEB)
  const LETTERS = {
    a: "⠁", b: "⠃", c: "⠉", d: "⠙", e: "⠑", f: "⠋", g: "⠛", h: "⠓", i: "⠊", j: "⠚",
    k: "⠅", l: "⠇", m: "⠍", n: "⠉".replace("⠉", "⠝"), o: "⠕", p: "⠏", q: "⠟", r: "⠗", s: "⠎", t: "⠞",
    u: "⠥", v: "⠧", w: "⠺", x: "⠭", y: "⠽", z: "⠵",
  };
  LETTERS.n = "⠝";

  // Nemeth dropped digits (lower cell)
  const NEMETH_DIGITS = {
    "0": "⠴", "1": "⠂", "2": "⠆", "3": "⠒", "4": "⠲",
    "5": "⠢", "6": "⠖", "7": "⠶", "8": "⠦", "9": "⠔",
  };

  // UEB upper digits
  const UEB_DIGITS = {
    "1": "⠁", "2": "⠃", "3": "⠉", "4": "⠙", "5": "⠑",
    "6": "⠋", "7": "⠛", "8": "⠓", "9": "⠊", "0": "⠚",
  };

  // Reverse maps for basic Six-Key Braille math input
  const LETTER_BY_BRAILLE = {};
  for (const [k, v] of Object.entries(LETTERS)) LETTER_BY_BRAILLE[v] = k;

  const NEMETH_DIGIT_BY_BRAILLE = {};
  for (const [k, v] of Object.entries(NEMETH_DIGITS)) NEMETH_DIGIT_BY_BRAILLE[v] = k;

  function translateWord(word, mode) {
    if (word === "pi" || word === "π") return "⠨⠏";
    if (word === "theta" || word === "θ") return "⠨⠹";
    let out = "";
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const lower = ch.toLowerCase();
      if (ch >= "A" && ch <= "Z") out += "⠠";
      out += LETTERS[lower] || ch;
    }
    return out;
  }

  function toNemeth(raw) {
    if (!raw) return "";
    let s = String(raw).trim()
      .replace(/−/g, "-")
      .replace(/·/g, "*")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/≤/g, "<=")
      .replace(/≥/g, ">=")
      .replace(/≠/g, "!=");

    // Handle simple sqrt(...) -> ⠜...⠻ recursively
    let guard = 0;
    while (/sqrt\s*\(([^()]*)\)/i.test(s) && guard++ < 12) {
      s = s.replace(/sqrt\s*\(([^()]*)\)/i, (_, inner) => "\u0001" + inner + "\u0002");
    }

    let out = "";
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === " ") { i++; continue; }
      if (ch === "\u0001") { out += "⠜"; i++; continue; }
      if (ch === "\u0002") { out += "⠻"; i++; continue; }
      if (ch === "√") { out += "⠜"; i++; continue; }

      // Multi-char comparisons (spaced in Nemeth)
      const two = s.slice(i, i + 2);
      if (two === "<=") { out += "⠀⠈⠅⠱⠀"; i += 2; continue; }
      if (two === ">=") { out += "⠀⠨⠂⠱⠀"; i += 2; continue; }
      if (two === "!=") { out += "⠀⠨⠅⠈slash⠀".replace("⠈slash", "⠌"); i += 2; continue; }

      // Numbers (digits + decimal point)
      if ((ch >= "0" && ch <= "9") || (ch === "." && i + 1 < s.length && s[i + 1] >= "0" && s[i + 1] <= "9")) {
        out += "⠼";
        while (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === ".")) {
          out += s[i] === "." ? "⠨" : NEMETH_DIGITS[s[i]];
          i++;
        }
        continue;
      }

      // Letters / identifiers
      if (/[a-zA-Zπθ]/.test(ch)) {
        let w = "";
        while (i < s.length && /[a-zA-Zπθ]/.test(s[i])) { w += s[i]; i++; }
        out += translateWord(w, "nemeth");
        continue;
      }

      switch (ch) {
        case "+": out += "⠬"; break;
        case "-": out += "⠤"; break;
        case "*": out += "⠈⠡"; break;
        case "/": out += "⠌"; break;
        case "=": out += "⠀⠨⠅⠀"; break;
        case "<": out += "⠀⠈⠅⠀"; break;
        case ">": out += "⠀⠨⠂⠀"; break;
        case "~": out += "⠀⠈⠱⠀"; break;
        case "^": out += "⠘"; break;
        case "_": out += "⠸"; break;
        case "(": out += "⠷"; break;
        case ")": out += "⠾"; break;
        case "[": out += "⠈⠷"; break;
        case "]": out += "⠈⠾"; break;
        case "{": out += "⠨⠷"; break;
        case "}": out += "⠨⠾"; break;
        case "|": out += "⠳"; break;
        case ",": out += "⠠⠀"; break;
        case "'": out += "⠄"; break;
        case "!": out += "⠯"; break;
        default: out += ch; break;
      }
      i++;
    }
    return out.replace(/⠀{2,}/g, "⠀").trim();
  }

  function toUEB(raw) {
    if (!raw) return "";
    let s = String(raw).trim()
      .replace(/−/g, "-")
      .replace(/·/g, "*")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/≤/g, "<=")
      .replace(/≥/g, ">=")
      .replace(/≠/g, "!=");

    let guard = 0;
    while (/sqrt\s*\(([^()]*)\)/i.test(s) && guard++ < 12) {
      s = s.replace(/sqrt\s*\(([^()]*)\)/i, (_, inner) => "\u0001" + inner + "\u0002");
    }

    let out = "";
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === " ") { i++; continue; }
      if (ch === "\u0001") { out += "⠰⠦"; i++; continue; }
      if (ch === "\u0002") { out += "⠰⠴"; i++; continue; }
      if (ch === "√") { out += "⠰⠦"; i++; continue; }

      const two = s.slice(i, i + 2);
      if (two === "<=") { out += "⠀⠸⠈⠣⠀"; i += 2; continue; }
      if (two === ">=") { out += "⠀⠸⠈⠜⠀"; i += 2; continue; }
      if (two === "!=") { out += "⠀⠐⠶⠈⠌⠀"; i += 2; continue; }

      if ((ch >= "0" && ch <= "9") || (ch === "." && i + 1 < s.length && s[i + 1] >= "0" && s[i + 1] <= "9")) {
        out += "⠼";
        while (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === ".")) {
          out += s[i] === "." ? "⠲" : UEB_DIGITS[s[i]];
          i++;
        }
        continue;
      }

      if (/[a-zA-Zπθ]/.test(ch)) {
        let w = "";
        while (i < s.length && /[a-zA-Zπθ]/.test(s[i])) { w += s[i]; i++; }
        out += translateWord(w, "ueb");
        continue;
      }

      switch (ch) {
        case "+": out += "⠐⠖"; break;
        case "-": out += "⠐⠤"; break;
        case "*": out += "⠐⠦"; break;
        case "/": out += "⠸⠌"; break;
        case "=": out += "⠀⠐⠶⠀"; break;
        case "<": out += "⠀⠈⠣⠀"; break;
        case ">": out += "⠀⠈⠜⠀"; break;
        case "~": out += "⠀⠐⠔⠀"; break;
        case "^": out += "⠰⠔"; break;
        case "_": out += "⠢"; break;
        case "(": out += "⠐⠣"; break;
        case ")": out += "⠐⠜"; break;
        case "[": out += "⠨⠣"; break;
        case "]": out += "⠨⠜"; break;
        case "{": out += "⠸⠣"; break;
        case "}": out += "⠸⠜"; break;
        case "|": out += "⠸⠳"; break;
        case ",": out += "⠂⠀"; break;
        case "'": out += "⠄"; break;
        case "!": out += "⠖"; break;
        default: out += ch; break;
      }
      i++;
    }
    return out.replace(/⠀{2,}/g, "⠀").trim();
  }

  function toBraille(expr, mode) {
    return mode === "ueb" ? toUEB(expr) : toNemeth(expr);
  }

  // Perkins 6-key chord: f=dot1(1), d=dot2(2), s=dot3(4), j=dot4(8), k=dot5(16), l=dot6(32)
  const SIX_KEY_BITS = { f: 1, d: 2, s: 4, j: 8, k: 16, l: 32 };

  function dotsToBrailleChar(mask) {
    if (!mask) return "";
    return String.fromCharCode(0x2800 + (mask & 0x3f));
  }

  function brailleCharToText(ch, mode) {
    if (mode === "nemeth" && NEMETH_DIGIT_BY_BRAILLE[ch]) return NEMETH_DIGIT_BY_BRAILLE[ch];
    if (ch === "⠬") return "+";
    if (ch === "⠤") return "-";
    if (ch === "⠌") return "/";
    if (ch === "⠘") return "^";
    if (ch === "⠷") return "(";
    if (ch === "⠾") return ")";
    if (ch === "⠼" || ch === "⠨") return "";
    if (LETTER_BY_BRAILLE[ch]) return LETTER_BY_BRAILLE[ch];
    return "";
  }

  global.Braille = {
    toNemeth,
    toUEB,
    toBraille,
    SIX_KEY_BITS,
    dotsToBrailleChar,
    brailleCharToText,
  };
})(typeof window !== "undefined" ? window : globalThis);
