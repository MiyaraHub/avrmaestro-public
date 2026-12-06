(function () {
  var STOP = {a:1,an:1,the:1,to:1,my:1,of:1,for:1,from:1,in:1,on:1,is:1,it:1,how:1,do:1,i:1,can:1,with:1,and:1,or:1,at:1,me:1};

  function near(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      var low = i;
      for (j = 1; j <= b.length; j++) {
        var c = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
        if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) c = Math.min(c, prev2[j - 2] + 1);
        cur[j] = c;
        if (c < low) low = c;
      }
      if (low > max) return false;
      prev2 = prev;
      prev = cur;
    }
    return prev[b.length] <= max;
  }
  var prev2 = [];

  var FIELDS = [["t", 8], ["h", 4], ["k", 2], ["b", 1]];

  function fuzzy(term, text) {
    if (term.length < 5) return false;
    var max = term.length > 8 ? 2 : 1, words = text.split(" ");
    for (var i = 0; i < words.length; i++) if (near(term, words[i], max) || (words[i].length > term.length && near(term, words[i].slice(0, term.length + 1), max))) return true;
    return false;
  }

  function score(p, term) {
    var best = 0;
    FIELDS.forEach(function (f) {
      var text = (f[0] === "t" ? p.t : p[f[0]] || "").toLowerCase();
      if (text.indexOf(term) >= 0) best = Math.max(best, f[1]);
    });
    if (!best && p.u.toLowerCase().indexOf(term) >= 0) best = 1;
    if (best) return best;
    FIELDS.forEach(function (f) {
      var text = (f[0] === "t" ? p.t : p[f[0]] || "").toLowerCase();
      if (fuzzy(term, text)) best = Math.max(best, f[1] / 2);
    });
    return best;
  }

  function rank(idx, q) {
    var all = q.toLowerCase().replace(/['\u2019]/g, "").split(/\s+/).filter(Boolean);
    var terms = all.filter(function (t) { return !STOP[t]; });
    if (!terms.length) terms = all;
    if (!terms.length) return [];
    var need = Math.max(1, Math.ceil(terms.length * 0.6));
    return idx.map(function (p) {
      var s = 0, hit = 0;
      terms.forEach(function (t) { var v = score(p, t); if (v) { hit++; s += v; } });
      if (hit < need) return null;
      for (var i = 0; i + 1 < terms.length; i++) {
        var pair = terms[i] + " " + terms[i + 1];
        if ((p.t.toLowerCase() + " " + (p.h || "") + " " + (p.k || "")).indexOf(pair) >= 0) s += 6;
      }
      return { p: p, s: s, hit: hit };
    }).filter(Boolean).sort(function (a, b) { return b.hit - a.hit || b.s - a.s; }).map(function (x) { return x.p; });
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { rank: rank }; }
  if (typeof document === "undefined") return;
  var LANG = (document.documentElement.getAttribute("lang") || "en").toLowerCase();
  var UI = (document.getElementById("m") || { dataset: {} }).dataset;
  var INDEX_URL = LANG === "en" ? "/assets/search-index.json" : "/assets/search-index." + LANG + ".json";
  var idx = null, loading = false;

  var css = document.createElement("style");
  css.textContent =
    ".site-search{position:relative;display:flex;align-items:center}" +
    ".site-search input{width:150px;max-width:44vw;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:#f4efe9;border-radius:999px;padding:7px 12px;font:inherit;font-size:.9rem;outline:none;transition:width .18s,border-color .18s}" +
    ".site-search input:focus{width:210px;border-color:#ff8a4d}" +
    ".site-search input::placeholder{color:rgba(244,239,233,.5)}" +
    ".ss-panel{position:absolute;top:calc(100% + 8px);right:0;width:min(360px,86vw);background:#1b1512;border:1px solid rgba(255,255,255,.14);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.55);padding:6px;z-index:200;max-height:min(70vh,460px);overflow:auto;display:none}" +
    ".ss-panel.open{display:block}" +
    ".ss-panel a{display:block;padding:10px 12px;border-radius:10px;color:#f4efe9;text-decoration:none}" +
    ".ss-panel a:hover,.ss-panel a.ss-active{background:rgba(255,138,77,.14)}" +
    ".ss-panel a b{color:#ff8a4d;font-weight:600;display:block;font-size:.95rem}" +
    ".ss-panel a span{color:rgba(244,239,233,.62);font-size:.82rem;display:block;margin-top:2px;line-height:1.35}" +
    ".ss-empty{padding:14px 12px;color:rgba(244,239,233,.55);font-size:.88rem}";
  document.head.appendChild(css);

  function decode(s) {
    var t = document.createElement("textarea");
    t.innerHTML = s;
    return t.value;
  }

  function load(cb) {
    if (idx) return cb(idx);
    if (loading) return;
    loading = true;
    fetch(INDEX_URL).then(function (r) { return r.json(); }).then(function (d) {
      idx = d; loading = false; cb(idx);
    }).catch(function () { loading = false; });
  }

  function search(q) { return rank(idx, q).slice(0, 8); }

  function build() {
    var nav = document.querySelector("header.nav .wrap") || document.querySelector("header .wrap");
    if (!nav) return;
    var box = document.createElement("div");
    box.className = "site-search";
    var input = document.createElement("input");
    input.type = "search";
    input.placeholder = UI.i18nSearch || "Search the guide...";
    input.setAttribute("aria-label", UI.i18nSearch || "Search the AVR Maestro guide");
    var panel = document.createElement("div");
    panel.className = "ss-panel";
    box.appendChild(input);
    box.appendChild(panel);
    nav.appendChild(box);

    var active = -1, results = [];
    function render() {
      var q = input.value.trim();
      if (!q) { panel.classList.remove("open"); panel.innerHTML = ""; return; }
      results = search(q);
      active = -1;
      if (!results.length) {
        panel.innerHTML = '<div class="ss-empty">' + (UI.i18nEmpty || "No matches for") + ' &ldquo;' + q.replace(/</g, "&lt;") + '&rdquo;</div>';
      } else {
        panel.innerHTML = results.map(function (p) {
          return '<a href="' + p.u + '"><b>' + decode(p.t) + "</b><span>" + decode(p.d) + "</span></a>";
        }).join("");
      }
      panel.classList.add("open");
    }
    input.addEventListener("input", function () { load(render); });
    input.addEventListener("focus", function () { if (input.value.trim()) load(render); });
    input.addEventListener("keydown", function (e) {
      var links = panel.querySelectorAll("a");
      if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(active + 1, links.length - 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(active - 1, 0); }
      else if (e.key === "Enter") { if (active >= 0 && links[active]) { window.location = links[active].getAttribute("href"); } return; }
      else if (e.key === "Escape") { panel.classList.remove("open"); input.blur(); return; }
      links.forEach(function (l, i) { l.classList.toggle("ss-active", i === active); });
    });
    document.addEventListener("click", function (e) { if (!box.contains(e.target)) panel.classList.remove("open"); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
