(() => {
  // src/legacy-backup.ts
  var listKeys = ["cy_h", "cy_wl"];
  var preferenceKeys = ["cy_adv", "cy_theme", "cy_tdays", "cyExTheme", "cyExHandle"];
  var keys = [...listKeys, ...preferenceKeys];
  var object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  var fresh = () => ({
    schema: "cyphr.atelier-backup",
    version: 1,
    history: [],
    watchlist: [],
    preferences: {},
    issues: []
  });
  var decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/;
  var labelSecret = /\bauthorization\s*[:=]\s*(?:basic|bearer)\s+\S+|\b(?:bearer|basic)\s+\S+|\b(?:authorization|credentials?|provider[\s_-]*key|api[\s_-]*key|access[\s_-]*token|refresh[\s_-]*token|token|secret|password|passwd|webhook)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;
  var longSecret = /\b(?:sk[_-]|pk[_-](?:live|test)[_-]|gh[pousr]_|xox[baprs]-|AKIA)[A-Za-z0-9_./+=-]+|\b[A-Fa-f0-9]{24,}\b|\b(?=[A-Za-z\d/_+=-]{28,}\b)(?=[A-Za-z\d/_+=-]*[A-Za-z])(?=[A-Za-z\d/_+=-]*[0-9])[A-Za-z\d/_+=-]+|\b(?:\d[ -]?){13,19}\b/g;
  var numericList = /^[\d.,+\-eE;\s]+$/;
  function safeText(value, allowList = false) {
    if (typeof value !== "string" && typeof value !== "number") return "";
    const original = String(value).trim().replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, " ");
    if (allowList && numericList.test(original) && original.split(/[\s,;]+/).filter(Boolean).every(
      (x) => decimalPattern.test(x) && Number.isFinite(Number(x)) && Math.abs(Number(x)) < 1e14
    ))
      return original;
    return original.replace(/https?:\/\/[^\s)]+/gi, "[link removed]").replace(labelSecret, "[redacted]").replace(longSecret, "[redacted]").replace(/[<>]/g, "").slice(0, 3e3);
  }
  function epoch(value) {
    if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return null;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 0 && n <= 864e13 ? n : null;
  }
  function price(value) {
    if (typeof value !== "number" && typeof value !== "string" || !decimalPattern.test(String(value).trim()))
      return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? String(value).trim() : null;
  }
  function issue(out, area, reason, count = 1) {
    const previous = out.issues.find((i) => i.area === area && i.reason === reason);
    if (previous) previous.count += count;
    else out.issues.push({ area, reason, count });
  }
  function consumeRows(out, area, rows) {
    if (rows === null || rows === void 0) return;
    let list = rows;
    if (typeof list === "string") {
      try {
        list = JSON.parse(list);
      } catch {
        issue(out, area, "unreadable");
        return;
      }
    }
    if (!Array.isArray(list)) {
      issue(out, area, "unreadable");
      return;
    }
    const seen = /* @__PURE__ */ new Set();
    for (const row of list) {
      if (!object(row)) {
        issue(out, area, "malformed");
        continue;
      }
      if (area === "history") {
        if (![row.mod, row.inp, row.res].some((x) => typeof x === "string" || typeof x === "number")) {
          issue(out, area, "malformed");
          continue;
        }
        const candidate = safeText(row.mod).toLowerCase();
        const mod = /^[a-z][\w -]{0,44}$/.test(candidate) ? candidate : "unknown";
        const retired = mod === "numerology";
        out.history.push({
          mod,
          inp: retired ? "" : safeText(row.inp, mod === "swing"),
          res: retired ? "Retired archival method" : safeText(row.res),
          t: epoch(row.t)
        });
      } else {
        if (typeof row.s !== "string") {
          issue(out, area, "malformed");
          continue;
        }
        const symbol = safeText(row.s).toUpperCase();
        if (!symbol || !/^[\p{L}\p{N}^.$][\p{L}\p{N} &.^$:/_-]{0,47}$/u.test(symbol) || symbol.includes("://") || seen.has(symbol)) {
          issue(out, area, seen.has(symbol) ? "duplicate" : "malformed");
          continue;
        }
        seen.add(symbol);
        out.watchlist.push({
          s: symbol,
          p: price(row.p),
          lv: price(row.lv),
          t: row.t === -1 ? -1 : epoch(row.t) ?? 0
        });
      }
    }
  }
  function theme(x) {
    if (x === "noir" || x === "dark") return "dark";
    if (x === "atelier" || x === "light") return "light";
  }
  function handle(x) {
    if (typeof x !== "string") return;
    if (x === "") return "";
    const value = safeText(x);
    if (value === x.trim() && /^@?[\p{L}\p{N}_. -]{1,40}$/u.test(value)) return value;
  }
  function readPreferences(out, source, normalized) {
    const idx = (oldKey, key) => source[normalized ? key : oldKey];
    const t = theme(idx("cy_theme", "theme")), exportTheme = theme(idx("cyExTheme", "exportTheme"));
    const a = idx("cy_adv", "advanced"), b = idx("cy_tdays", "countBasis"), h = handle(idx("cyExHandle", "exportHandle"));
    if (t) out.preferences.theme = t;
    if (exportTheme) out.preferences.exportTheme = exportTheme;
    if (a === "1" || a === true) out.preferences.advanced = true;
    if (a === "0" || a === false) out.preferences.advanced = false;
    if (b === "1" || b === "weekdays") out.preferences.countBasis = "weekdays";
    if (b === "0" || b === "civil") out.preferences.countBasis = "civil";
    if (h !== void 0) out.preferences.exportHandle = h;
  }
  function captureLegacy(storage) {
    const out = fresh(), values = {};
    for (const k of keys) {
      try {
        values[k] = storage.getItem(k);
      } catch {
        issue(
          out,
          k === "cy_h" ? "history" : k === "cy_wl" ? "watchlist" : "preferences",
          "unreadable"
        );
      }
    }
    consumeRows(out, "history", values.cy_h);
    consumeRows(out, "watchlist", values.cy_wl);
    readPreferences(out, values, false);
    return out;
  }

  // <stdin>
  var backup = captureLegacy(window.localStorage);
  var file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  var url = URL.createObjectURL(file);
  var download = document.createElement("a");
  download.href = url;
  download.download = "cyphr-atelier-local-backup.json";
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1e4);
})();
