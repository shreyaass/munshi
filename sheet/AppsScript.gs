/**
 * Expense Manager (Munshi) — single-file Apps Script backend (generated file).
 *
 * Source of truth: apps/script/{Code,Sheet,Api,Setup}.gs + ConnectionInfo.html
 * Paste ONLY this file into your bound Apps Script project's Code.gs.
 * No extra ConnectionInfo.html or appsscript.json steps needed.
 *
 * Do not edit this generated copy; edit the sources and regenerate.
 */

var INLINE_CONNECTION_INFO_HTML_ = "<!DOCTYPE html>\n<html>\n  <head>\n    <base target=\"_top\">\n    <style>\n      body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 16px; color: #14171B; background: #EFEDE8; font-size: 13px; }\n      h2 { font-size: 16px; margin: 0 0 4px; font-weight: 600; }\n      p.sub { margin: 0 0 12px; color: #5F6670; font-size: 12px; line-height: 1.45; }\n      .card { background: #FFFFFF; border: 1px solid #DDD9CF; border-radius: 10px; padding: 13px; margin-bottom: 11px; }\n      .field { margin-bottom: 11px; }\n      .field:last-child { margin-bottom: 0; }\n      .label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #5F6670; margin-bottom: 5px; display: flex; justify-content: space-between; align-items: center; }\n      .badge { font-size: 10px; padding: 1px 6px; border-radius: 99px; background: #F6F4EF; border: 1px solid #DDD9CF; color: #A95F32; text-transform: none; letter-spacing: 0; }\n      .row { display: flex; gap: 6px; }\n      input { flex: 1; min-width: 0; font-family: ui-monospace, Consolas, monospace; font-size: 11px; padding: 8px 9px; border: 1px solid #DDD9CF; border-radius: 6px; background: #F6F4EF; color: #14171B; outline: none; }\n      input:focus { border-color: #A95F32; background: #FFFFFF; }\n      button, a.btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; font-size: 12px; font-weight: 600; padding: 8px 12px; border: 0; border-radius: 6px; background: #14171B; color: #fff; cursor: pointer; white-space: nowrap; text-decoration: none; box-sizing: border-box; }\n      button.primary, a.btn.primary { background: #A95F32; color: #fff; }\n      button.soft, a.btn.soft { background: #F6F4EF; color: #14171B; border: 1px solid #DDD9CF; }\n      button:hover, a.btn:hover { opacity: 0.92; }\n      button:active, a.btn:active { transform: translateY(1px); }\n      .warn { background: #FEF3C7; border-left: 3px solid #D97706; padding: 9px 10px; border-radius: 4px; font-size: 11.5px; line-height: 1.45; margin-top: 8px; color: #78350F; }\n      .msg { font-size: 11.5px; margin-top: 6px; min-height: 16px; }\n      .ok { color: #059669 !important; font-weight: 600; }\n      .err { color: #B4482C; font-weight: 600; }\n      .quick-wrap { display: none; border: 1px solid #16A34A44; background: #F4FBF6; }\n      .quick-wrap.ready { display: block; }\n      .quick-grid { display: flex; gap: 12px; align-items: center; }\n      .qr-box { background: #FFFFFF; border: 1px solid #DDD9CF; border-radius: 8px; padding: 6px; flex-shrink: 0; line-height: 0; }\n      .quick-actions { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }\n      .quick-actions .btn, .quick-actions button { width: 100%; }\n      .hint { font-size: 11px; color: #5F6670; line-height: 1.4; margin: 0; }\n      code { background: #F6F4EF; border: 1px solid #DDD9CF; padding: 1px 4px; border-radius: 3px; font-size: 11px; }\n    </style>\n  </head>\n  <body>\n    <h2>Connect Munshi</h2>\n    <p class=\"sub\">Save your <code>/exec</code> URL once, then click <b>Open Munshi</b> or scan the QR code on your phone. Single-sheet access only.</p>\n\n    <div class=\"card\">\n      <div class=\"field\">\n        <div class=\"label\">\n          <span>1. Web App URL</span>\n          <span class=\"badge\">Must end in /exec</span>\n        </div>\n        <div class=\"row\">\n          <input id=\"url\" value=\"<?= url ?>\" placeholder=\"Paste https://script.google.com/macros/s/.../exec\">\n          <button type=\"button\" class=\"primary\" onclick=\"saveUrl(this)\">Save</button>\n          <button type=\"button\" onclick=\"copy('url', this)\">Copy</button>\n        </div>\n        <div id=\"urlMsg\" class=\"msg\"></div>\n\n        <? if (!url) { ?>\n          <div id=\"blankHint\" class=\"warn\">\n            <b>Next: Deploy once as Web App</b> — open <b>Extensions &rarr; Apps Script &rarr; Deploy &rarr; New deployment</b>, select <b>Web app</b> (<b>Execute as: Me</b> &middot; <b>Who has access: Anyone</b>), copy the <code>/exec</code> URL, and click <b>Save</b> above.\n          </div>\n        <? } ?>\n      </div>\n\n      <div class=\"field\">\n        <div class=\"label\">\n          <span>2. Access Token</span>\n          <span class=\"badge\">256-bit key</span>\n        </div>\n        <div class=\"row\">\n          <input id=\"token\" readonly value=\"<?= token ?>\">\n          <button type=\"button\" onclick=\"copy('token', this)\">Copy</button>\n        </div>\n      </div>\n    </div>\n\n    <div id=\"quickCard\" class=\"card quick-wrap\">\n      <div class=\"label\" style=\"margin-bottom:8px;\">\n        <span style=\"color:#065F46;\">3. Instant 1-Tap Connect</span>\n        <span class=\"badge\" style=\"color:#065F46;\">Web &middot; APK &middot; QR</span>\n      </div>\n      <div class=\"quick-grid\">\n        <div id=\"qrBox\" class=\"qr-box\" aria-label=\"Munshi Connect QR Code\"></div>\n        <div class=\"quick-actions\">\n          <a id=\"openWebBtn\" class=\"btn primary\" href=\"#\" target=\"_blank\" rel=\"noopener noreferrer\">Open in Munshi Web</a>\n          <a id=\"openApkBtn\" class=\"btn\" href=\"#\" target=\"_blank\" rel=\"noopener noreferrer\">Open in Android APK</a>\n          <button type=\"button\" class=\"soft\" onclick=\"copy('pairCode', this)\">Copy 1-Line Connect Link</button>\n        </div>\n      </div>\n      <input id=\"pairCode\" type=\"hidden\" value=\"\">\n      <p class=\"hint\" style=\"margin-top:8px;\">Scan the QR with your phone camera, or click <b>Open</b> to launch Munshi already connected.</p>\n    </div>\n\n    <script>\n      var MUNSHI_WEB = 'https://munshi.shreyaas.workers.dev/#/connect';\n\n      // Lightweight self-contained QR matrix (EC Level L, Byte mode, Versions 1..15)\n      var QR = (function () {\n        var SPECS = [\n          [0,0,0,0,0,0],[19,7,1,19,0,0],[34,10,1,34,0,0],[55,15,1,55,0,0],[80,20,1,80,0,0],[108,26,1,108,0,0],\n          [136,18,2,68,0,0],[156,20,2,78,0,0],[194,24,2,97,0,0],[232,30,2,116,0,0],[274,18,2,68,2,69],\n          [324,20,4,81,0,0],[370,24,2,92,2,93],[428,26,4,107,0,0],[461,30,3,115,1,116],[523,22,5,87,1,88]\n        ];\n        var ALIGN = [[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70]];\n        var EXP = new Uint8Array(512), LOG = new Uint8Array(256);\n        for (var i = 0, x = 1; i < 255; i++) {\n          EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285;\n        }\n        for (var i = 255; i < 512; i++) EXP[i] = EXP[i - 255];\n        function mul(a, b) { return (a && b) ? EXP[LOG[a] + LOG[b]] : 0; }\n        function rsRem(data, ecLen) {\n          var poly = [1];\n          for (var i = 0; i < ecLen; i++) {\n            var next = new Array(poly.length + 1).fill(0);\n            for (var j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= mul(poly[j], EXP[i]); }\n            poly = next;\n          }\n          var res = new Uint8Array(ecLen);\n          for (var i = 0; i < data.length; i++) {\n            var f = data[i] ^ res[0];\n            for (var j = 0; j < ecLen - 1; j++) res[j] = res[j + 1];\n            res[ecLen - 1] = 0;\n            if (f) for (var j = 0; j < ecLen; j++) res[j] ^= mul(poly[j + 1], f);\n          }\n          return res;\n        }\n        function toBytes(s) {\n          if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);\n          var e = unescape(encodeURIComponent(s)), a = new Uint8Array(e.length);\n          for (var i = 0; i < e.length; i++) a[i] = e.charCodeAt(i);\n          return a;\n        }\n        function makeSvg(text, px) {\n          var bytes = toBytes(text), ver = 0;\n          for (var v = 1; v < SPECS.length; v++) {\n            var ov = 4 + (v <= 9 ? 8 : 16);\n            if (bytes.length <= Math.floor((SPECS[v][0] * 8 - ov) / 8)) { ver = v; break; }\n          }\n          if (!ver) return '';\n          var sp = SPECS[ver], tot = sp[0], ec = sp[1], bits = [];\n          function push(val, n) { for (var k = n - 1; k >= 0; k--) bits.push((val >>> k) & 1); }\n          push(4, 4); push(bytes.length, ver <= 9 ? 8 : 16);\n          for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);\n          var term = Math.min(4, tot * 8 - bits.length);\n          for (var i = 0; i < term; i++) bits.push(0);\n          while (bits.length % 8) bits.push(0);\n          var data = new Uint8Array(tot), idx = 0;\n          for (var i = 0; i < bits.length; i += 8) {\n            var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data[idx++] = b;\n          }\n          for (var t = 0; idx < tot; t ^= 1) data[idx++] = t ? 17 : 236;\n          var blocks = [], eccs = [], off = 0;\n          for (var i = 0; i < sp[2]; i++) { var sl = data.subarray(off, off + sp[3]); blocks.push(sl); eccs.push(rsRem(sl, ec)); off += sp[3]; }\n          for (var i = 0; i < sp[4]; i++) { var sl = data.subarray(off, off + sp[5]); blocks.push(sl); eccs.push(rsRem(sl, ec)); off += sp[5]; }\n          var cw = new Uint8Array(tot + blocks.length * ec), p = 0, mx = Math.max(sp[3], sp[5]);\n          for (var i = 0; i < mx; i++) for (var b = 0; b < blocks.length; b++) if (i < blocks[b].length) cw[p++] = blocks[b][i];\n          for (var i = 0; i < ec; i++) for (var b = 0; b < blocks.length; b++) cw[p++] = eccs[b][i];\n\n          var sz = ver * 4 + 17;\n          var g = Array.from({ length: sz }, function () { return new Array(sz).fill(0); });\n          var fn = Array.from({ length: sz }, function () { return new Array(sz).fill(false); });\n          for (var i = 8; i < sz - 8; i++) { var tb = i % 2 === 0 ? 1 : 0; g[6][i] = g[i][6] = tb; fn[6][i] = fn[i][6] = true; }\n          function finder(r0, c0) {\n            for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {\n              var r = r0 + dr, c = c0 + dc; if (r < 0 || r >= sz || c < 0 || c >= sz) continue;\n              var d = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));\n              g[r][c] = d ? 1 : 0; fn[r][c] = true;\n            }\n          }\n          finder(0, 0); finder(0, sz - 7); finder(sz - 7, 0);\n          var ap = ALIGN[ver];\n          for (var i = 0; i < ap.length; i++) for (var j = 0; j < ap.length; j++) {\n            if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) continue;\n            for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) {\n              g[ap[i] + dr][ap[j] + dc] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0; fn[ap[i] + dr][ap[j] + dc] = true;\n            }\n          }\n          g[sz - 8][8] = 1; fn[sz - 8][8] = true;\n          for (var i = 0; i <= 8; i++) if (i !== 6) fn[8][i] = fn[i][8] = true;\n          for (var i = sz - 8; i < sz; i++) fn[8][i] = fn[i][8] = true;\n          if (ver >= 7) {\n            var rem = ver; for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);\n            var vb = (ver << 12) | rem;\n            for (var i = 0; i < 18; i++) {\n              var bit = (vb >>> i) & 1, a = sz - 11 + (i % 3), b = Math.floor(i / 3);\n              g[a][b] = g[b][a] = bit; fn[a][b] = fn[b][a] = true;\n            }\n          }\n          var bi = 0, tb = cw.length * 8;\n          for (var right = sz - 1; right >= 1; right -= 2) {\n            if (right === 6) right = 5;\n            for (var vert = 0; vert < sz; vert++) for (var j = 0; j < 2; j++) {\n              var col = right - j, up = ((right + 1) & 2) === 0, row = up ? sz - 1 - vert : vert;\n              if (!fn[row][col] && bi < tb) { g[row][col] = (cw[bi >>> 3] >>> (7 - (bi & 7))) & 1; bi++; }\n            }\n          }\n          function paintMask(m) {\n            var out = g.map(function (r) { return r.slice(); });\n            for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) {\n              if (fn[r][c]) continue;\n              var inv = m === 0 ? (r + c) % 2 === 0 : m === 1 ? r % 2 === 0 : m === 2 ? c % 3 === 0 : m === 3 ? (r + c) % 3 === 0 : m === 4 ? (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0 : m === 5 ? ((r * c) % 2) + ((r * c) % 3) === 0 : m === 6 ? (((r * c) % 2) + ((r * c) % 3)) % 2 === 0 : (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;\n              if (inv) out[r][c] ^= 1;\n            }\n            var d = (1 << 3) | m, rem = d; for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);\n            var fb = ((d << 10) | rem) ^ 0x5412;\n            for (var i = 0; i <= 5; i++) out[8][i] = (fb >>> i) & 1;\n            out[8][7] = (fb >>> 6) & 1; out[8][8] = (fb >>> 7) & 1; out[7][8] = (fb >>> 8) & 1;\n            for (var i = 9; i < 15; i++) out[14 - i][8] = (fb >>> i) & 1;\n            for (var i = 0; i < 7; i++) out[sz - 1 - i][8] = (fb >>> i) & 1;\n            for (var i = 7; i < 15; i++) out[8][sz - 15 + i] = (fb >>> i) & 1;\n            return out;\n          }\n          function score(gr) {\n            var s = 0;\n            for (var i = 0; i < sz; i++) {\n              var rh = 1, rv = 1;\n              for (var j = 1; j < sz; j++) {\n                if (gr[i][j] === gr[i][j - 1]) rh++; else { if (rh >= 5) s += 3 + (rh - 5); rh = 1; }\n                if (gr[j][i] === gr[j - 1][i]) rv++; else { if (rv >= 5) s += 3 + (rv - 5); rv = 1; }\n              }\n              if (rh >= 5) s += 3 + (rh - 5); if (rv >= 5) s += 3 + (rv - 5);\n            }\n            for (var r = 0; r < sz - 1; r++) for (var c = 0; c < sz - 1; c++) {\n              var v = gr[r][c]; if (v === gr[r][c + 1] && v === gr[r + 1][c] && v === gr[r + 1][c + 1]) s += 3;\n            }\n            var dk = 0; for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) dk += gr[r][c];\n            return s + Math.floor(Math.abs((dk * 100) / (sz * sz) - 50) / 5) * 10;\n          }\n          var best = paintMask(0), bestS = score(best);\n          for (var m = 1; m < 8; m++) { var cand = paintMask(m), sc = score(cand); if (sc < bestS) { bestS = sc; best = cand; } }\n          var mg = 4, vb = sz + mg * 2, path = '';\n          for (var r = 0; r < sz; r++) for (var c = 0; c < sz; c++) if (best[r][c]) path += 'M' + (c + mg) + ',' + (r + mg) + 'h1v1h-1z';\n          return '<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 ' + vb + ' ' + vb + '\" width=\"' + px + '\" height=\"' + px + '\" shape-rendering=\"crispEdges\"><rect width=\"' + vb + '\" height=\"' + vb + '\" fill=\"#fff\"/><path d=\"' + path + '\" fill=\"#14171B\"/></svg>';\n        }\n        return { makeSvg: makeSvg };\n      })();\n\n      function refreshQuickConnect() {\n        var url = document.getElementById('url').value.trim();\n        var token = document.getElementById('token').value.trim();\n        var card = document.getElementById('quickCard');\n        var m = /^https:\\/\\/script\\.google\\.com\\/macros\\/s\\/([A-Za-z0-9_-]+)\\/exec(?:\\?.*)?$/.exec(url);\n        if (!m || !token || token.indexOf('(') === 0) {\n          card.className = 'card quick-wrap';\n          return;\n        }\n        var q = 'd=' + encodeURIComponent(m[1]) + '&t=' + encodeURIComponent(token);\n        var webUrl = MUNSHI_WEB + '?' + q;\n        var apkUrl = 'munshi://connect?' + q;\n        document.getElementById('openWebBtn').href = webUrl;\n        document.getElementById('openApkBtn').href = apkUrl;\n        document.getElementById('pairCode').value = apkUrl;\n        document.getElementById('qrBox').innerHTML = QR.makeSvg(webUrl, 132);\n        card.className = 'card quick-wrap ready';\n        var blank = document.getElementById('blankHint');\n        if (blank) blank.style.display = 'none';\n      }\n\n      function copy(id, btn) {\n        var el = document.getElementById(id);\n        var val = el ? el.value : '';\n        if (!val) return;\n        if (navigator.clipboard && navigator.clipboard.writeText) {\n          navigator.clipboard.writeText(val).catch(function () {});\n        }\n        if (el.type !== 'hidden') {\n          el.select();\n          el.setSelectionRange(0, 99999);\n          try { document.execCommand('copy'); } catch (e) {}\n        } else {\n          var ta = document.createElement('textarea');\n          ta.value = val; ta.style.position = 'fixed'; ta.style.top = '-9999px';\n          document.body.appendChild(ta); ta.select();\n          try { document.execCommand('copy'); } catch (e) {}\n          document.body.removeChild(ta);\n        }\n        var original = btn.textContent;\n        btn.textContent = 'Copied!';\n        btn.classList.add('ok');\n        setTimeout(function () { btn.textContent = original; btn.classList.remove('ok'); }, 1400);\n      }\n\n      function saveUrl(btn) {\n        var val = document.getElementById('url').value.trim();\n        var msg = document.getElementById('urlMsg');\n        msg.textContent = 'Saving...';\n        msg.className = 'msg';\n        btn.disabled = true;\n\n        google.script.run\n          .withSuccessHandler(function (saved) {\n            document.getElementById('url').value = saved;\n            msg.textContent = 'Saved! Click Open Munshi or scan the QR below.';\n            msg.className = 'msg ok';\n            btn.disabled = false;\n            refreshQuickConnect();\n          })\n          .withFailureHandler(function (err) {\n            msg.textContent = err && err.message ? err.message : String(err);\n            msg.className = 'msg err';\n            btn.disabled = false;\n          })\n          .saveWebAppUrl(val);\n      }\n\n      refreshQuickConnect();\n    </script>\n  </body>\n</html>\n";

/* ===================== apps/script/Code.gs ===================== */
/**
 * @OnlyCurrentDoc
 *
 * Munshi (Expense Manager) — Apps Script Web App
 *
 * The whole backend. Deployed by the sheet's owner as:
 *   Deploy > New deployment > Web app
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * Contract v1:
 *   POST body: { token, action: "ping" | "readAll" | "batch", payload }
 *   Response:  { ok: true, result } | { ok: false, error }
 *
 * Keep this file's surface frozen. All product logic belongs in the app.
 */

var SCHEMA_VERSION = 3;

var DATA_TABS = [
  'Expenses',
  'Income',
  'Transfers',
  'Accounts',
  'Categories',
  'Budgets',
  'Recurring',
  'Goals',
  'Contributions',
  'GoalPeriods'
];

var HEADERS = {
  Expenses: ['id', 'date', 'amount_paise', 'category_id', 'account_id', 'payee', 'notes', 'tags', 'created_at', 'updated_at', 'device_id', 'deleted'],
  Income: ['id', 'date', 'amount_paise', 'category_id', 'account_id', 'payee', 'notes', 'tags', 'created_at', 'updated_at', 'device_id', 'deleted'],
  Transfers: ['id', 'date', 'amount_paise', 'from_account_id', 'to_account_id', 'notes', 'created_at', 'updated_at', 'device_id', 'deleted'],
  Accounts: ['id', 'name', 'type', 'opening_balance_paise', 'active', 'updated_at', 'device_id', 'deleted', 'kind', 'is_savings', 'last4', 'bank_name'],
  Categories: ['id', 'name', 'type', 'parent_id', 'icon', 'color', 'monthly_budget_paise', 'active', 'updated_at', 'device_id', 'deleted', 'pinned', 'sort_order'],
  Budgets: ['id', 'month', 'kind', 'category_id', 'amount_paise', 'updated_at', 'device_id', 'deleted'],
  Recurring: ['id', 'amount_paise', 'type', 'category_id', 'account_id', 'payee', 'rule', 'next_date', 'active', 'updated_at', 'device_id', 'deleted'],
  Goals: ['id', 'name', 'target_paise', 'recurrence', 'deadline', 'start_date', 'end_date', 'priority', 'linked_account_id', 'icon', 'status', 'created_at', 'updated_at', 'device_id', 'deleted'],
  Contributions: ['id', 'date', 'amount_paise', 'goal_id', 'from_account_id', 'to_account_id', 'notes', 'created_at', 'updated_at', 'device_id', 'deleted'],
  GoalPeriods: ['id', 'goal_id', 'period_key', 'target_paise', 'contributed_paise', 'status', 'created_at', 'updated_at', 'device_id', 'deleted'],
  Meta: ['key', 'value']
};

var NUMERIC_FIELDS = {
  amount_paise: true,
  opening_balance_paise: true,
  monthly_budget_paise: true,
  sort_order: true,
  target_paise: true,
  priority: true,
  contributed_paise: true
};

var BOOLEAN_FIELDS = { active: true, deleted: true, pinned: true, is_savings: true };

/* -------------------------------------------------------------------------- */
/* Router                                                                      */
/* -------------------------------------------------------------------------- */

function doPost(e) {
  try {
    cacheLiveExecUrl_();
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);

    var expected = getToken_();
    if (!expected) {
      return fail_('Setup has not been run. Open Munshi > 1. Setup / repair sheet in the sheet menu.');
    }
    if (!body || body.token !== expected) {
      return fail_('unauthorized: bad token');
    }

    var action = String(body.action || '');
    var payload = body.payload || {};
    var result;

    switch (action) {
      case 'ping':
        result = ping_();
        break;
      case 'readAll':
        result = readAll_(payload);
        break;
      case 'batch':
        result = batch_(payload);
        break;
      default:
        return fail_('unknown action: ' + action);
    }

    return ok_(result);
  } catch (err) {
    return fail_(String((err && err.message) || err));
  }
}

function doGet() {
  cacheLiveExecUrl_();
  return ContentService
    .createTextOutput('Munshi API is running. POST JSON to this URL.')
    .setMimeType(ContentService.MimeType.TEXT);
}

/** Caches the real /exec deployment URL when invoked over a live Web App request. */
function cacheLiveExecUrl_() {
  try {
    var u = ScriptApp.getService().getUrl() || '';
    if (/\/exec$/.test(u)) {
      var props = PropertiesService.getScriptProperties();
      if (props.getProperty('WEBAPP_URL') !== u) {
        props.setProperty('WEBAPP_URL', u);
      }
    }
  } catch (err) {
    // Non-fatal: manual save in ConnectionInfo still works.
  }
}

function ok_(result) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, result: result }))
    .setMimeType(ContentService.MimeType.JSON);
}

function fail_(message) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: false, error: String(message) }))
    .setMimeType(ContentService.MimeType.JSON);
}


/* ===================== apps/script/Sheet.gs ===================== */
/**
 * Sheet access. Every read and write goes through here so header handling,
 * locking and formula-injection escaping can never be bypassed.
 *
 * v2: columns are matched BY NAME. Extra columns a user adds are preserved and
 * ignored, and column order no longer matters. Schema migrations are additive.
 */

function ss_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('No spreadsheet bound to this script. Open the script from the sheet: Extensions > Apps Script.');
  return ss;
}

function sheetFor_(tab) {
  if (DATA_TABS.indexOf(tab) === -1 && tab !== 'Meta') throw new Error('unknown tab: ' + tab);
  var sh = ss_().getSheetByName(tab);
  if (!sh) throw new Error('missing tab: ' + tab + '. Run Setup from the sheet menu.');
  return sh;
}

function headerRow_(sh) {
  var needed = Math.max(sh.getLastColumn(), 1);
  return sh.getRange(1, 1, 1, needed).getValues()[0].map(function (v) { return String(v == null ? '' : v).trim(); });
}

/** Lowercase name -> 0-based column index. */
function headerIndex_(headers) {
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var name = String(headers[i] || '').trim().toLowerCase();
    if (name) map[name] = i;
  }
  return map;
}

function assertHeaders_(tab, headers) {
  var expected = HEADERS[tab];
  if (!expected) return;

  var present = headerIndex_(headers);
  var missing = [];
  for (var i = 0; i < expected.length; i++) {
    if (!(expected[i] in present)) missing.push(expected[i]);
  }
  if (missing.length > 0) {
    throw new Error('schema mismatch in "' + tab + '": missing columns ' + missing.join(', '));
  }
}

/**
 * Additive migration: writes the header row if the tab is empty, otherwise
 * appends any missing required columns to the right of what is already there.
 * Never moves or deletes a user column.
 */
function ensureHeaders_(sh, tab) {
  var expected = HEADERS[tab];
  if (!expected) return headerRow_(sh);

  var headers = headerRow_(sh).filter(function (h) { return h !== ''; });

  if (headers.length === 0) {
    sh.getRange(1, 1, 1, expected.length).setValues([expected.slice()]);
    headers = expected.slice();
  } else {
    var present = headerIndex_(headers);
    var missing = [];
    for (var i = 0; i < expected.length; i++) {
      if (!(expected[i] in present)) missing.push(expected[i]);
    }
    if (missing.length > 0) {
      sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      headers = headers.concat(missing);
    }
  }

  sh.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#f1f3f4');
  sh.setFrozenRows(1);
  return headers;
}

/** Known numeric columns become numbers; dates become YYYY-MM-DD; booleans become true/false. */
function coerceCell_(field, value) {
  var key = String(field || '').toLowerCase();
  if (value === null || value === undefined || value === '') return '';

  if (NUMERIC_FIELDS[key]) {
    var n = Number(String(value).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  if (BOOLEAN_FIELDS[key]) {
    return value === true || value === 'TRUE' || value === 'true' || value === 1 || value === '1';
  }
  if (key === 'date' || key === 'next_date' || key === 'month') {
    if (Object.prototype.toString.call(value) === '[object Date]') {
      return Utilities.formatDate(value, Session.getScriptTimeZone(), key === 'month' ? 'yyyy-MM' : 'yyyy-MM-dd');
    }
    return String(value);
  }
  if (key === 'created_at' || key === 'updated_at') {
    if (Object.prototype.toString.call(value) === '[object Date]') {
      return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss'Z'");
    }
    return String(value);
  }
  return escapeFormula_(value);
}

function escapeFormula_(value) {
  if (typeof value !== 'string') return value;
  // A leading = + - @ (or tab/CR) would be interpreted as a formula.
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

function readTab_(tab) {
  var sh = sheetFor_(tab);
  var headers = ensureHeaders_(sh, tab);
  assertHeaders_(tab, headers);

  var last = sh.getLastRow();
  if (last < 2) return [];

  var values = sh.getRange(2, 1, last - 1, headers.length).getValues();
  var out = [];

  for (var r = 0; r < values.length; r++) {
    var raw = values[r];
    var isEmpty = true;
    for (var c = 0; c < raw.length; c++) {
      if (raw[c] !== '' && raw[c] !== null && raw[c] !== undefined) { isEmpty = false; break; }
    }
    if (isEmpty) continue;

    var row = {};
    for (var i = 0; i < headers.length; i++) {
      var field = headers[i];
      if (!field) continue;
      row[field] = coerceCell_(field, raw[i]);
    }
    out.push(row);
  }
  return out;
}

/** Build a values array in the sheet's own column order, preserving unknown columns. */
function valuesForRow_(headers, row, previous) {
  var values = [];
  for (var i = 0; i < headers.length; i++) {
    var field = headers[i];
    if (!field) { values.push(''); continue; }

    if (row.hasOwnProperty(field)) {
      var value = row[field];
      if (field === 'updated_at' && !value) value = new Date().toISOString();
      values.push(coerceCell_(field, value));
    } else {
      values.push(previous && previous[i] !== undefined ? previous[i] : '');
    }
  }
  return values;
}

/** Insert or update, matched by `id`. Idempotent. */
function upsertRow_(tab, row) {
  if (!row || !row.id) throw new Error('row.id is required');

  var sh = sheetFor_(tab);
  var headers = ensureHeaders_(sh, tab);
  assertHeaders_(tab, headers);

  var idCol = headerIndex_(headers)['id'];
  var width = headers.length;
  var last = sh.getLastRow();

  if (idCol !== undefined && last >= 2) {
    var ids = sh.getRange(2, idCol + 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(row.id)) {
        var rowIndex = i + 2;
        var existing = sh.getRange(rowIndex, 1, 1, width).getValues()[0];
        sh.getRange(rowIndex, 1, 1, width).setValues([valuesForRow_(headers, row, existing)]);
        return 'updated';
      }
    }
  }

  sh.appendRow(valuesForRow_(headers, row, null));
  return 'inserted';
}

/** Tombstone, never a physical delete — deletes must propagate to other devices. */
function deleteRow_(tab, id) {
  var sh = sheetFor_(tab);
  var headers = ensureHeaders_(sh, tab);
  assertHeaders_(tab, headers);

  var map = headerIndex_(headers);
  var idCol = map['id'];
  var deletedCol = map['deleted'];
  var updatedCol = map['updated_at'];
  if (idCol === undefined) throw new Error('tab "' + tab + '" has no id column');
  if (deletedCol === undefined) throw new Error('tab "' + tab + '" has no deleted column');

  var last = sh.getLastRow();
  if (last < 2) return 'not-found';

  var ids = sh.getRange(2, idCol + 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.getRange(i + 2, deletedCol + 1).setValue(true);
      if (updatedCol !== undefined) sh.getRange(i + 2, updatedCol + 1).setValue(new Date().toISOString());
      return 'deleted';
    }
  }
  return 'not-found';
}

function readMeta_() {
  var sh = ss_().getSheetByName('Meta');
  if (!sh || sh.getLastRow() < 2) return {};
  var values = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  var meta = {};
  for (var i = 0; i < values.length; i++) {
    if (values[i][0]) meta[String(values[i][0])] = String(values[i][1]);
  }
  return meta;
}

function writeMeta_(key, value) {
  var sh = sheetFor_('Meta');
  var last = sh.getLastRow();
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, 2).getValues();
    for (var i = 0; i < values.length; i++) {
      if (String(values[i][0]) === String(key)) {
        sh.getRange(i + 2, 2).setValue(value);
        return;
      }
    }
  }
  sh.appendRow([key, value]);
}


/* ===================== apps/script/Api.gs ===================== */
/** API handlers. Keep the response shapes matched to packages/core/src/client.ts. */

function ping_() {
  var ss = ss_();
  var meta = readMeta_();

  // An untouched template sets itself up, so "connect" is one tap.
  if (!meta.schema_version) {
    setupSheet(false);
    meta = readMeta_();
  }

  var problems = [];
  var missing = [];

  for (var i = 0; i < DATA_TABS.length; i++) {
    var tab = DATA_TABS[i];
    var sh = ss.getSheetByName(tab);
    if (!sh) { missing.push(tab); continue; }
    try {
      assertHeaders_(tab, ensureHeaders_(sh, tab));
    } catch (err) {
      problems.push(String(err.message || err));
    }
  }
  if (ss.getSheetByName('Meta') === null) missing.push('Meta');

  if (missing.length > 0) {
    problems.push('Missing tabs: ' + missing.join(', ') + '. Run Setup from the sheet menu.');
  }

  var version = Number(meta.schema_version || 0);
  if (version > SCHEMA_VERSION) {
    problems.push('This sheet is schema v' + version + ' but the app only understands v' + SCHEMA_VERSION + '. Update the app.');
  }

  return {
    ok: problems.length === 0,
    version: version,
    currency: meta.currency || 'INR',
    locale: meta.locale || 'en-IN',
    problems: problems
  };
}

function readAll_(payload) {
  var tabs = payload && payload.tabs && payload.tabs.length ? payload.tabs : DATA_TABS;
  var data = {};
  var problems = [];

  for (var i = 0; i < tabs.length; i++) {
    var tab = tabs[i];
    if (DATA_TABS.indexOf(tab) === -1) continue;
    try {
      data[tab] = readTab_(tab);
    } catch (err) {
      problems.push(String(err.message || err));
    }
  }

  return {
    ok: problems.length === 0,
    version: Number(readMeta_().schema_version || SCHEMA_VERSION),
    data: data,
    problems: problems,
    serverTime: new Date().toISOString()
  };
}

function batch_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return { ok: false, applied: 0, rejected: [{ tab: '-', id: '-', reason: 'busy: another write is in progress' }] };
  }

  var applied = 0;
  var rejected = [];

  try {
    var upserts = (payload && payload.upserts) || [];
    var deletes = (payload && payload.deletes) || [];

    for (var i = 0; i < upserts.length; i++) {
      var u = upserts[i];
      try {
        validateRow_(u.tab, u.row);
        upsertRow_(u.tab, u.row);
        applied++;
      } catch (err) {
        rejected.push({ tab: u.tab, id: (u.row && u.row.id) || '-', reason: String(err.message || err) });
      }
    }

    for (var j = 0; j < deletes.length; j++) {
      var d = deletes[j];
      try {
        deleteRow_(d.tab, d.id);
        applied++;
      } catch (err) {
        rejected.push({ tab: d.tab, id: d.id, reason: String(err.message || err) });
      }
    }
  } finally {
    lock.releaseLock();
  }

  return { ok: rejected.length === 0, applied: applied, rejected: rejected };
}

function validateRow_(tab, row) {
  if (!row || !row.id) throw new Error('row.id is required');
  if (DATA_TABS.indexOf(tab) === -1) throw new Error('unknown tab: ' + tab);

  if (tab === 'Expenses' || tab === 'Income') {
    var amount = Number(row.amount_paise);
    if (!isFinite(amount) || amount <= 0) throw new Error('amount_paise must be a positive integer');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(row.date || ''))) throw new Error('date must be YYYY-MM-DD');
  }
  if (tab === 'Transfers') {
    var tAmount = Number(row.amount_paise);
    if (!isFinite(tAmount) || tAmount <= 0) throw new Error('amount_paise must be positive');
    if (String(row.from_account_id) === String(row.to_account_id)) throw new Error('transfer needs two different accounts');
  }
  if (row.deleted === true || row.deleted === 'TRUE') {
    // Tombstones are always allowed.
    return;
  }
}


/* ===================== apps/script/Setup.gs ===================== */
/**
 * Setup, menu and token management.
 *
 * The user deploys the Web App manually (Google does not allow automating it).
 * Everything else — tabs, headers, seed categories/budgets, token — happens here.
 */

var MENU_NAME = 'Munshi';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(MENU_NAME)
    .addItem('1. Setup / repair sheet', 'setupSheet')
    .addItem('2. Show connection info', 'showConnectionInfo')
    .addSeparator()
    .addItem('Validate sheet', 'validateSheet')
    .addItem('Rotate access token', 'rotateToken')
    .addToUi();
}

/** @param {boolean=} showDialog */
function setupSheet(showDialog) {
  var ss = ss_();

  // Additive migration: creates missing tabs, appends missing columns, never
  // moves or deletes anything the user put there.
  DATA_TABS.concat(['Meta']).forEach(function (tab) {
    var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
    ensureHeaders_(sh, tab);
    try {
      if (sh.getLastRow() > 1) {
        sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).createFilter();
      }
    } catch (err) {
      // A filter already exists — fine.
    }
  });

  removeDefaultSheet_(ss);
  seedIfEmpty_(ss);
  buildGeneratedTabs_(ss);
  writeMeta_('schema_version', String(SCHEMA_VERSION));

  if (!getToken_()) {
    PropertiesService.getScriptProperties().setProperty('API_TOKEN', generateToken_());
  }

  sortTabs_(ss);
  SpreadsheetApp.flush();

  if (showDialog !== false) showConnectionInfo();
  return { ok: true, version: SCHEMA_VERSION, url: serviceUrl_(), token: getToken_() };
}

function removeDefaultSheet_(ss) {
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) ss.deleteSheet(sheet1);
}

function seedIfEmpty_(ss) {
  // Accounts are deliberately NOT seeded: the app asks for the first account
  // (and its real current balance) during onboarding, so the sheet starts empty.
  if (ss.getSheetByName('Categories').getLastRow() < 2) {
    // name, icon, colour, pinned, sort_order
    // Only a few are pinned; the Add screen fills the remaining slots from
    // whatever the user actually spends on.
    var expense = [
      ['Food', '🍜', '#f97316', true, 1],
      ['Groceries', '🛒', '#22c55e', true, 2],
      ['Transport', '🚌', '#3b82f6', true, 3],
      ['Bills', '⚡', '#eab308', true, 4],
      ['Shopping', '🛍️', '#ec4899', false, 0],
      ['Health', '💊', '#ef4444', false, 0],
      ['Entertainment', '🎬', '#06b6d4', false, 0],
      ['Travel', '✈️', '#0ea5e9', false, 0],
      ['Other', '📦', '#64748b', false, 0]
    ];
    expense.forEach(function (c, i) {
      appendSeed_('Categories', ['cat-exp-' + (i + 1), c[0], 'expense', '', c[1], c[2], 0, true, c[3], c[4]]);
    });

    var income = [
      ['Salary', '💰', '#16a34a', true, 1],
      ['Refund', '↩️', '#0d9488', false, 0],
      ['Interest', '📈', '#7c3aed', false, 0],
      ['Gift', '🎁', '#db2777', false, 0],
      ['Other', '📦', '#64748b', false, 0]
    ];
    income.forEach(function (c, i) {
      appendSeed_('Categories', ['cat-inc-' + (i + 1), c[0], 'income', '', c[1], c[2], 0, true, c[3], c[4]]);
    });
  }

  var meta = readMeta_();
  if (!meta.schema_version) writeMeta_('schema_version', String(SCHEMA_VERSION));
  if (!meta.currency) writeMeta_('currency', 'INR');
  if (!meta.locale) writeMeta_('locale', 'en-IN');
  if (!meta.week_start) writeMeta_('week_start', '1');

  if (ss.getSheetByName('Budgets').getLastRow() < 2) {
    // Standing targets. `month` = * means every month; amount 0 = "not set".
    var budgets = [
      ['bud-total', '*', 'total', '', 0],
      ['bud-daily', '*', 'daily', '', 0]
    ];
    budgets.forEach(function (b) { appendSeed_('Budgets', b); });
  }
}

/** Seeds use the header order for that tab. */
function appendSeed_(tab, values) {
  var sh = sheetFor_(tab);
  var row = {};

  if (tab === 'Accounts') {
    row = { id: values[0], name: values[1], type: values[2], opening_balance_paise: values[3], active: values[4] };
  } else if (tab === 'Categories') {
    row = {
      id: values[0], name: values[1], type: values[2], parent_id: values[3],
      icon: values[4], color: values[5], monthly_budget_paise: values[6],
      active: values[7], pinned: values[8], sort_order: values[9]
    };
  } else if (tab === 'Budgets') {
    row = {
      id: values[0], month: values[1], kind: values[2],
      category_id: values[3], amount_paise: values[4]
    };
  }

  row.updated_at = new Date().toISOString();
  row.device_id = 'seed';
  row.deleted = false;
  sh.appendRow(valuesForRow_(ensureHeaders_(sh, tab), row, null));
}

function sortTabs_(ss) {
  var order = [
    'Expenses', 'Income', 'Transfers', 'Accounts', 'Categories',
    'Budgets', 'Goals', 'Contributions', 'GoalPeriods', 'Recurring',
    'Meta', 'View', 'Read me'
  ];
  order.forEach(function (name, i) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(i + 1);
  });
}

/* -------------------------------------------------------------------------- */
/* Generated tabs: View + Read me                                              */
/* -------------------------------------------------------------------------- */

/**
 * Both tabs are script-owned, never synced:
 *   View    — formula-only summary of Expenses in rupees with names resolved.
 *   Read me — what the tabs mean and which cells are safe to touch.
 * Setup rebuilds them, so they can never drift from the schema.
 */

var READ_ME_MARKER = 'Munshi — Read me (schema v' + SCHEMA_VERSION + ')';

function getOrCreateSheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

/** 0-based column index -> A1 column letters (0 -> A, 26 -> AA). */
function columnLetter_(index) {
  var n = index + 1;
  var letters = '';
  while (n > 0) {
    var rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function buildGeneratedTabs_(ss) {
  buildView_(ss);
  buildReadMe_(ss);
}

function buildView_(ss) {
  var sh = getOrCreateSheet_(ss, 'View');
  sh.clear();

  var expHeaders = ensureHeaders_(sheetFor_('Expenses'), 'Expenses');
  var catHeaders = ensureHeaders_(sheetFor_('Categories'), 'Categories');
  var accHeaders = ensureHeaders_(sheetFor_('Accounts'), 'Accounts');
  var exp = headerIndex_(expHeaders);
  var cat = headerIndex_(catHeaders);
  var acc = headerIndex_(accHeaders);

  // The view covers the first 5,000 data rows; more than enough for <100 people.
  var LAST = 5001;

  function col(map, name) {
    if (!(name in map)) throw new Error('View: missing column "' + name + '"');
    return columnLetter_(map[name]);
  }
  function range(tab, map, name) {
    var c = col(map, name);
    return tab + '!$' + c + '$2:$' + c + '$' + LAST;
  }

  var idRange = range('Expenses', exp, 'id');
  var deletedRange = range('Expenses', exp, 'deleted');
  var guard = '((' + idRange + '="")+(' + deletedRange + '=TRUE))';

  var catId = col(cat, 'id');
  var catName = col(cat, 'name');
  var accId = col(acc, 'id');
  var accName = col(acc, 'name');

  var catLookup =
    'XLOOKUP(' + range('Expenses', exp, 'category_id') +
    ',Categories!$' + catId + '$2:$' + catId + '$' + LAST +
    ',Categories!$' + catName + '$2:$' + catName + '$' + LAST +
    ',"?")';

  var accLookup =
    'XLOOKUP(' + range('Expenses', exp, 'account_id') +
    ',Accounts!$' + accId + '$2:$' + accId + '$' + LAST +
    ',Accounts!$' + accName + '$2:$' + accName + '$' + LAST +
    ',"?")';

  var formulas = [
    '=ARRAYFORMULA(IF(' + guard + ',"",' + range('Expenses', exp, 'date') + '))',
    '=ARRAYFORMULA(IF(' + guard + ',"",' + range('Expenses', exp, 'amount_paise') + '/100))',
    '=ARRAYFORMULA(IF(' + guard + ',"",' + catLookup + '))',
    '=ARRAYFORMULA(IF(' + guard + ',"",' + accLookup + '))',
    '=ARRAYFORMULA(IF(' + guard + ',"",' + range('Expenses', exp, 'payee') + '))',
    '=ARRAYFORMULA(IF(' + guard + ',"",' + range('Expenses', exp, 'notes') + '))'
  ];

  var header = ['DATE', 'AMOUNT (₹)', 'CATEGORY', 'ACCOUNT', 'PAYEE', 'NOTES'];

  sh.getRange(1, 1, 1, header.length).merge();
  sh.getRange(1, 1).setValue('Live expense view — generated from the Expenses tab. Do not edit; Setup rebuilds it.');
  sh.getRange(1, 1).setFontWeight('bold').setFontSize(12);

  sh.getRange(3, 1, 1, header.length).setValues([header])
    .setFontWeight('bold')
    .setBackground('#f1f3f4');
  sh.getRange(4, 1, 1, formulas.length).setFormulas([formulas]);

  sh.getRange(4, 1, LAST - 3, 1).setNumberFormat('yyyy-mm-dd');
  sh.getRange(4, 2, LAST - 3, 1).setNumberFormat('"₹"#,##0.00');

  sh.setFrozenRows(3);
  sh.setColumnWidths(1, 1, 108);
  sh.setColumnWidths(2, 1, 120);
  sh.setColumnWidths(3, 1, 160);
  sh.setColumnWidths(4, 1, 130);
  sh.setColumnWidths(5, 1, 160);
  sh.setColumnWidths(6, 1, 280);
  sh.setTabColor('#94a3b8');
}

function buildReadMe_(ss) {
  var sh = getOrCreateSheet_(ss, 'Read me');
  var current = sh.getLastRow() >= 1 ? String(sh.getRange(1, 1).getValue()) : '';
  if (current === READ_ME_MARKER) return;

  sh.clear();

  var lines = [
    '# ' + READ_ME_MARKER,
    '',
    'This spreadsheet is the database. The app talks to it through a small Apps Script Web App; the sheet stays private in your Google Drive.',
    '',
    '## Tabs',
    'Expenses / Income — one row per transaction.',
    'Transfers — money moved between your own accounts. Never counted as income or expense.',
    'Accounts — cash, bank, UPI, credit or wallet. active=FALSE hides an account without deleting its history.',
    'Categories — icon, colour, quick-chip pinning (pinned, sort_order).',
    'Budgets — targets. month is * for every month, or YYYY-MM for one month. kind is total, daily or category (category uses category_id).',
    'Recurring — rules for future automatic entries. Not wired into the app yet.',
    'Meta — app settings (schema_version, currency, locale, week_start). Do not edit by hand.',
    'View — generated expense view in rupees with names resolved. Read-only by convention.',
    'Read me — this tab. Setup rewrites it when the schema changes.',
    '',
    '## Columns',
    'Amounts are integer paise: 12500 means ₹125.00. Never type ₹125 or 125.00 into a paise column.',
    'Dates are YYYY-MM-DD. Timestamps are ISO UTC.',
    'id, created_at, updated_at, device_id and deleted are sync bookkeeping. Do not edit them.',
    'deleted=TRUE is a tombstone: the row stays so other devices learn about the delete. Never remove a row by hand.',
    'You may add your own columns anywhere; the app ignores them and preserves them on update.',
    'Do not rename or remove the required columns. Sync matches by name, so a renamed column looks missing.',
    '',
    '## Budgets cheat sheet',
    'id | month | kind | category_id | amount_paise',
    'bud-total | * | total | (empty) | 3000000    → ₹30,000 every month',
    'bud-daily | * | daily | (empty) | 100000     → ₹1,000 a day',
    'bud-2026-12 | 2026-12 | total | (empty) | 4000000    → December only',
    'bud-food | * | category | cat-exp-1 | 800000    → ₹8,000/month on Food',
    '',
    '## Setup and safety',
    'Run Munshi > 1. Setup / repair sheet after updating the script. It only appends missing tabs/columns; it never moves or deletes your data.',
    'Run Munshi > Rotate access token if the token leaks. Every device must then paste the new token.',
    'The app needs the /exec Web App URL (from Deploy → Manage deployments) and the access token. Treat both as passwords.'
  ];

  sh.getRange(1, 1, lines.length, 1).setValues(
    lines.map(function (line) { return [line.replace(/^#+\s*/, '')]; })
  );

  lines.forEach(function (line, i) {
    var row = sh.getRange(i + 1, 1);
    if (line.indexOf('# ') === 0) {
      row.setFontWeight('bold').setFontSize(14);
    } else if (line.indexOf('## ') === 0) {
      row.setFontWeight('bold').setBackground('#f1f3f4');
    }
  });

  sh.setColumnWidth(1, 760);
  sh.getRange(1, 1, lines.length, 1)
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP)
    .setVerticalAlignment('top');
  sh.setTabColor('#94a3b8');
}

/* -------------------------------------------------------------------------- */
/* Connection info dialog                                                      */
/* -------------------------------------------------------------------------- */

function showConnectionInfo() {
  var tpl =
    typeof INLINE_CONNECTION_INFO_HTML_ === 'string' && INLINE_CONNECTION_INFO_HTML_
      ? HtmlService.createTemplate(INLINE_CONNECTION_INFO_HTML_)
      : HtmlService.createTemplateFromFile('ConnectionInfo');
  tpl.url = serviceUrl_();
  tpl.token = getToken_() || '(run Setup first)';

  var html = tpl.evaluate()
    .setWidth(520)
    .setHeight(690);
  SpreadsheetApp.getUi().showModalDialog(html, 'Connect Munshi');
}

function serviceUrl_() {
  // 1. Prefer the verified /exec URL (saved by the user or cached by a live request).
  var saved = PropertiesService.getScriptProperties().getProperty('WEBAPP_URL') || '';
  if (/\/exec$/.test(saved)) return saved;

  // 2. Fallback to ScriptApp ONLY if it ends in /exec.
  // Container-bound scripts often return a /dev test URL from menu dialogs, which fails CORS & auth.
  try {
    var svc = ScriptApp.getService().getUrl() || '';
    if (/\/exec$/.test(svc)) return svc;
  } catch (err) {}
  return '';
}

function saveWebAppUrl(url) {
  var clean = String(url || '').trim();
  if (/\/dev(\?.*)?$/.test(clean)) {
    throw new Error('That is a /dev test URL, which will not work. Copy the /exec URL from Extensions → Apps Script → Deploy → Manage deployments.');
  }
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(clean)) {
    throw new Error('URL must look like https://script.google.com/macros/s/XXXX/exec');
  }
  PropertiesService.getScriptProperties().setProperty('WEBAPP_URL', clean);
  return clean;
}

function validateSheet() {
  var problems = [];
  var ss = ss_();
  DATA_TABS.forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh) { problems.push('Missing tab: ' + tab); return; }
    try {
      assertHeaders_(tab, ensureHeaders_(sh, tab));
    } catch (err) {
      problems.push(String(err.message || err));
    }
  });

  var ui = SpreadsheetApp.getUi();
  if (problems.length === 0) {
    ui.alert('Sheet looks good', 'All tabs and headers match schema v' + SCHEMA_VERSION + '.', ui.ButtonSet.OK);
  } else {
    ui.alert('Problems found', problems.join('\n'), ui.ButtonSet.OK);
  }
}

function rotateToken() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.alert('Rotate token?', 'Every connected device will need to paste the new token.', ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return;

  var token = generateToken_();
  PropertiesService.getScriptProperties().setProperty('API_TOKEN', token);
  ui.alert('New token', token, ui.ButtonSet.OK);
}

function getToken_() {
  return PropertiesService.getScriptProperties().getProperty('API_TOKEN') || '';
}

function generateToken_() {
  var bytes = [];
  for (var i = 0; i < 32; i++) bytes.push(Math.floor(Math.random() * 256));
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}
