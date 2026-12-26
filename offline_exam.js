/*
 * Varsna Offline Exam System (zero dependencies, works 100% offline)
 * Pure-JS SHA-256 works on https://, http://localhost, http://192.168.x.x, and file://
 * (WebCrypto crypto.subtle is unavailable on non-HTTPS LAN origins).
 */
(function (global) {
  "use strict";

  const ITERATIONS = 2000;
  const CHANNEL_NAME = "varsna_offline_room_v1";
  const SALT_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // unambiguous chars

  // Pure-JS SHA-256 (FIPS 180-4)
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function utf8Bytes(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }

  function sha256Hex(str) {
    const bytes = utf8Bytes(String(str));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const high = Math.floor(bitLen / 0x100000000);
    const low = bitLen >>> 0;
    bytes.push((high >>> 24) & 255, (high >>> 16) & 255, (high >>> 8) & 255, high & 255);
    bytes.push((low >>> 24) & 255, (low >>> 16) & 255, (low >>> 8) & 255, low & 255);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let i = 0; i < bytes.length; i += 64) {
      for (let j = 0; j < 16; j++) {
        const o = i + j * 4;
        w[j] = ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
      }
      for (let j = 16; j < 64; j++) {
        const a = w[j - 15], b = w[j - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let j = 0; j < 64; j++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  function randomSalt(len = 4) {
    let s = "";
    const buf = new Uint8Array(len);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(buf);
      for (let i = 0; i < len; i++) s += SALT_ALPHABET[buf[i] % SALT_ALPHABET.length];
    } else {
      for (let i = 0; i < len; i++) s += SALT_ALPHABET[Math.floor(Math.random() * SALT_ALPHABET.length)];
    }
    return s;
  }

  function randomUnlockCode() {
    if (global.crypto && global.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      global.crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
    return String(100000 + Math.floor(Math.random() * 900000));
  }

  function normalizeUnlock(code) {
    return String(code || "").trim().toUpperCase();
  }

  function computeTag(flagsChar, salt, unlockCode, length = 6) {
    let h = `VARSNA-EXAM-V1|${String(flagsChar).toUpperCase()}|${String(salt).toUpperCase()}|${normalizeUnlock(unlockCode)}`;
    for (let i = 0; i < ITERATIONS; i++) {
      h = sha256Hex(h);
    }
    return h.slice(0, length).toUpperCase();
  }

  function flagsToChar(r) {
    const mask = (r && r.regression ? 1 : 0) | (r && r.calculus ? 2 : 0) | (r && r.dist ? 4 : 0);
    return mask.toString(16).toUpperCase();
  }

  function charToFlags(ch) {
    const mask = parseInt(String(ch || "0"), 16) || 0;
    return {
      regression: Boolean(mask & 1),
      calculus: Boolean(mask & 2),
      dist: Boolean(mask & 4),
    };
  }

  function formatRestrictions(r) {
    const list = [];
    if (r && r.regression) list.push("No Regressions");
    if (r && r.calculus) list.push("No Calculus");
    if (r && r.dist) list.push("No Distributions");
    return list.length ? list.join(", ") : "None";
  }

  // Format: VRS-<1-hex-flag><4-char-salt>-<6-hex-tag>, e.g. VRS-3K9PR-A4F81C
  function generateExamCode({ unlockCode, restrictions }) {
    const cleanUnlock = String(unlockCode || "").trim();
    const finalUnlock = cleanUnlock.length >= 4 ? cleanUnlock : randomUnlockCode();
    const flagsChar = flagsToChar(restrictions);
    const salt = randomSalt(4);
    const tag = computeTag(flagsChar, salt, finalUnlock, 6);
    const examCode = `VRS-${flagsChar}${salt}-${tag}`;
    return {
      examCode,
      unlockCode: finalUnlock,
      flagsChar,
      salt,
      tag,
      restrictions: charToFlags(flagsChar),
    };
  }

  function parseExamCode(raw) {
    const compact = String(raw || "").toUpperCase().replace(/[\s\-_]/g, "");
    const m = /^VRS([0-7])([A-Z0-9]{4})([0-9A-F]{6})$/.exec(compact);
    if (!m) return null;
    const flagsChar = m[1];
    const salt = m[2];
    const tag = m[3];
    return {
      normalized: `VRS-${flagsChar}${salt}-${tag}`,
      flagsChar,
      salt,
      tag,
      restrictions: charToFlags(flagsChar),
    };
  }

  function isExamCode(raw) {
    return /^VRS/i.test(String(raw || "").trim());
  }

  function verifyUnlock(examCode, enteredCode) {
    const parsed = parseExamCode(examCode);
    if (!parsed) return false;
    const candidate = computeTag(parsed.flagsChar, parsed.salt, enteredCode, 6);
    return candidate === parsed.tag;
  }

  // Verify a server-supplied offline fallback tag (16 hex chars, salt = joinCode)
  function verifyServerTag(salt, expectedTag, enteredCode) {
    if (!salt || !expectedTag) return false;
    const clean = String(expectedTag).toUpperCase();
    const candidate = computeTag("0", salt, enteredCode, clean.length);
    return candidate === clean;
  }

  function receiptPayload(receipt) {
    return [
      "VARSNA-RECEIPT-V1",
      receipt.studentName || "",
      receipt.examCode || "",
      receipt.mode || "",
      String(receipt.startedAt || 0),
      String(receipt.endedAt || 0),
      String(receipt.exprCount || 0),
      String(receipt.violationsCount || 0),
      flagsToChar(receipt.restrictions),
      (receipt.violationLog || []).map((v) => `${v.elapsed || ""}:${v.reason || ""}`).join(","),
    ].join("|");
  }

  function generateReceiptChecksum(receipt) {
    return `CHK-${sha256Hex(receiptPayload(receipt)).slice(0, 6).toUpperCase()}`;
  }

  function verifyReceiptChecksum(receipt) {
    if (!receipt || !receipt.checksum) return false;
    return generateReceiptChecksum(receipt) === String(receipt.checksum).trim().toUpperCase();
  }

  function createRoomChannel() {
    if (typeof BroadcastChannel === "undefined") return null;
    try {
      return new BroadcastChannel(CHANNEL_NAME);
    } catch (_) {
      return null;
    }
  }

  global.OfflineExam = {
    ITERATIONS,
    CHANNEL_NAME,
    sha256Hex,
    randomUnlockCode,
    computeTag,
    flagsToChar,
    charToFlags,
    formatRestrictions,
    generateExamCode,
    parseExamCode,
    isExamCode,
    verifyUnlock,
    verifyServerTag,
    generateReceiptChecksum,
    verifyReceiptChecksum,
    createRoomChannel,
  };
})(typeof window !== "undefined" ? window : this);
