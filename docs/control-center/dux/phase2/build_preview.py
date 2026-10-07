"""Owner visual preview builder (build §6.2): index.html + inline stub replaying allow-listed snapshots through the same use('db') shape.
No capabilities, no database, never the live URL. Every embedded string is handle-masked; the output is PII-scanned (exit 1 on any hit).
Usage: python3 -I build_preview.py <phase2_dir> <handles_file> <out_html>"""
import json, os, re, sys
root, handles_file, out = sys.argv[1:4]
handles = sorted([h.strip() for h in open(handles_file, encoding='utf-8') if h.strip()], key=len, reverse=True)
def scrub(v):
    if isinstance(v, str):
        for h in handles: v = re.sub(re.escape(h), '•••', v, flags=re.I)
        return v
    if isinstance(v, list): return [scrub(x) for x in v]
    if isinstance(v, dict): return {k: scrub(x) for k, x in v.items()}
    return v
SCEN = [('normal', 'live-v542', 'Live data as written (v543)'), ('owner', 'owner-present', 'Owner action present'),
        ('unsafe', 'unsafe', 'Current unsafe Production mutation'), ('window', 'window-report', 'Production window open'),
        ('degraded', 'sync-degraded', 'Control Center sync degraded'), ('unreachable', 'unreachable', 'Database unreachable'),
        ('skew', 'skew', 'Device clock skew')]
data = {k: scrub(json.load(open(os.path.join(root, 'fixtures', f + '.json'), encoding='utf-8'))) for k, f, _ in SCEN}
labels = {k: l for k, _, l in SCEN}
page = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
stub = r'''<title>Travel OS Preview</title>
<style>
:root{--pv-bg:#fff4d6;--pv-fg:#4a3500;--pv-line:#d9b860}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--pv-bg:#3a2e10;--pv-fg:#f5e2b0;--pv-line:#7a6326}}
:root[data-theme="dark"]{--pv-bg:#3a2e10;--pv-fg:#f5e2b0;--pv-line:#7a6326}
#pvbar{position:sticky;top:env(safe-area-inset-top,0px);z-index:50;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:8px 16px;font:12px/1.4 ui-monospace,Menlo,monospace;background:var(--pv-bg);color:var(--pv-fg);border-bottom:1px solid var(--pv-line)}
#pvbar a{color:inherit;text-decoration:underline;text-underline-offset:2px}#pvbar a[aria-current]{font-weight:700;text-decoration:none}
</style>
<div id="pvbar" role="note"><strong>PREVIEW · NOT LIVE</strong><span id="pvwhat"></span><span id="pvlinks"></span></div>
<script>
(function () {
  var ALL = __DATA__, LABELS = __LABELS__;
  var key = (location.hash || '#normal').slice(1); if (!ALL[key]) key = 'normal';
  var F = ALL[key], NOW = Date.parse(F.__now), RS = Date.now(), RD = Date;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW + (RD.now() - RS)); } static now() { return NOW + (RD.now() - RS); } }
  FD.parse = RD.parse; FD.UTC = RD.UTC; window.Date = FD;
  var mode = F.__mode || 'ok', liveCalls = 0;
  var snap = function (d) { return { exists: d != null, data: function () { return JSON.parse(JSON.stringify(d)); } }; };
  var fail = function (code) { return Promise.reject({ code: code, message: code }); };
  function query(list, onGet) {
    var q = { filters: [], order: null, lim: null };
    var api = {
      where: function (f, op, v) { q.filters.push([f, op, v]); return api; },
      orderBy: function (f, dir) { q.order = [f, dir || 'asc']; return api; },
      limit: function (n) { q.lim = n; return api; },
      get: async function () {
        if (onGet) { var r = onGet(q); if (r) return r; }
        var docs = list.slice();
        q.filters.forEach(function (w) { docs = docs.filter(function (d) { return w[1] === '==' ? d.data[w[0]] === w[2] : true; }); });
        if (q.order) { var f = q.order[0], dir = q.order[1]; docs.sort(function (a, b) { var x = a.data[f], y = b.data[f]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1); }); }
        else docs.sort(function (a, b) { return a.id > b.id ? 1 : -1; });
        if (q.lim) docs = docs.slice(0, q.lim);
        return { docs: docs.map(function (d) { return { id: d.id, data: function () { return JSON.parse(JSON.stringify(d.data)); } }; }) };
      },
    };
    return api;
  }
  var failNow = function () { return (mode === 'fail-after-first' && liveCalls > 1) ? 'unavailable' : null; };
  var db = {
    doc: function (p) {
      if (p === 'status/current') return {
        get: function () { liveCalls++; var c = failNow(); return c ? fail(c) : Promise.resolve(snap(F.status)); },
        collection: function () { return query(F.events, function () { var c = failNow(); return c ? fail(c) : null; }); },
      };
      if (p === 'board/summary') return { get: function () { return Promise.resolve(snap(F.board)); } };
      return { get: function () { return Promise.resolve(snap(null)); } };
    },
    collection: function (c) { var m = { phases: F.phases, waiting: F.waiting, log: F.log, features: F.features }; return query(m[c] || [], function () { var c2 = failNow(); return c2 ? fail(c2) : null; }); },
  };
  var shim = { use: async function (name) { return name === 'db' ? db : null; } };
  try { Object.defineProperty(window, 'claude', { value: shim, configurable: true, writable: true }); } catch (e) { try { window.claude = shim; } catch (e2) {} }
  document.getElementById('pvwhat').textContent = 'Scenario: ' + LABELS[key] + ' · snapshot ' + F.__now.replace('T', ' ');
  var links = document.getElementById('pvlinks');
  Object.keys(LABELS).forEach(function (k) { var a = document.createElement('a'); a.href = '#' + k; a.textContent = k; if (k === key) a.setAttribute('aria-current', 'page'); links.appendChild(a); links.appendChild(document.createTextNode(' ')); });
  window.addEventListener('hashchange', function () { location.reload(); });
})();
</script>
'''
stub = stub.replace('__DATA__', json.dumps(data, ensure_ascii=False).replace('</', '<\\/')).replace('__LABELS__', json.dumps(labels))
html = stub + page
PII = {'session_id': r'session_[A-Za-z0-9]{4,}', 'email': r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}',
       'github_profile': r'github\.com/(?!•)[A-Za-z0-9-]+(?![A-Za-z0-9/-])', 'phone': r'(?:\+|\b00)\d[\d\s-]{7,14}\d\b',
       'operator_name': r'(?i)mostafa', 'authorized_field': r'"authorized"', 'handle': '(?i)' + '|'.join(re.escape(h) for h in handles)}
hits = {k: sorted(set(re.findall(v, html)))[:5] for k, v in PII.items()}
hits = {k: v for k, v in hits.items() if v}
open(out, 'w', encoding='utf-8').write(html)
print(json.dumps({'out': out, 'bytes': len(html.encode()), 'scenarios': list(labels), 'pii_hits': hits}, ensure_ascii=False))
sys.exit(1 if hits else 0)
