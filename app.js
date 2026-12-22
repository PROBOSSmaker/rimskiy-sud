(function () {
  "use strict";
  // ---------- настройки ----------
  var APP_LINK = "https://t.me/rimskiyybot?startapp"; // ссылка на мини-апп
  // Личные записки при повышении. Пустые не показываются.
  var NOTES = { 1: "", 2: "", 3: "", 4: "", 5: "" };
  var KEY = "sud.v1";

  var C = window.CASES, BY = {};
  C.forEach(function (c, i) { c.n = i + 1; c.sec = +c.id.split(".")[0]; BY[c.id] = c; });
  var SEC = { 1: "Источники права", 2: "Лица", 3: "Семья", 4: "Договоры", 5: "Вещи", 6: "Иски и процесс", 7: "Обязательства и залог", 8: "Деликты", 9: "Наследство" };
  var RANK = [
    { n: "Ученица", s: [1] }, { n: "Квестор", s: [2, 3] }, { n: "Эдил", s: [4, 5] },
    { n: "Претор", s: [6, 7, 8] }, { n: "Консул", s: [9] }, { n: "Цензор", s: [] }
  ];
  var RTXT = {
    1: "Квестор ведал казной. С этой должности римляне начинали карьеру, cursus honorum.",
    2: "Курульный эдил следил за рынком и играми. Хромых ослов на базаре теперь судишь ты.",
    3: "Претор ведал судом и менял право своим эдиктом. В городе перед ним шли два ликтора.",
    4: "Консулов было двое, и всего на год. Консулу полагались двенадцать ликторов. Вот они.",
    5: "Вершина карьеры. Цензор вёл списки граждан и следил за нравами. Ликторов у него не было, зато побаивались его все."
  };
  var WHO = { duck: ["Утка", "Кряквиния", "утки", "Кряквинии"], drake: ["Селезень", "Селезний", "селезня", "Селезния"], hare: ["Заяц", "Ушастий", "зайца", "Ушастия"], hareF: ["Зайчиха", "Прыгилла", "зайчихи", "Прыгиллы"] };
  var GEN = { "Ушастий-сын": "Ушастия-сына", "Ушастий-младший": "Ушастия-младшего" };

  var app = document.getElementById("app"), tg = null, who = "", view = null, cur = null, ex = null, timers = [];
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- прогресс: только на этом телефоне ----------
  var S = { v: 1, c: {}, q: [], n: 0, ex: {}, r: 0, g: {} };
  try { var raw = localStorage.getItem(KEY); if (raw) { var o = JSON.parse(raw); if (o && o.v === 1) for (var k in o) S[k] = o[k]; } } catch (e) { /* приватный режим */ }
  S.q = (Array.isArray(S.q) ? S.q : []).filter(function (a) { return a && BY[a.id]; });
  if (!S.g || typeof S.g !== "object") S.g = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* не страшно */ } }

  // ---------- мелочи ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); }
  function T(s) { return esc(s).replace(/(^|[\s(«])([А-Яа-яЁё]{1,2}) (?=\S)/g, "$1$2\u00a0").replace(/(\d) (?=\S)/g, "$1\u00a0").replace(/(\(|\s)([DCI])\. (?=\d)/g, "$1$2.\u00a0"); }
  function rom(n) { var r = "", m = [[50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; m.forEach(function (p) { while (n >= p[0]) { r += p[1]; n -= p[0]; } }); return r; }
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function idx(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function plural(n, a, b, c) { var d = n % 100; if (d > 10 && d < 20) return c; d = n % 10; return d === 1 ? a : d > 1 && d < 5 ? b : c; }
  function later(ms, f) { timers.push(setTimeout(f, still ? Math.min(ms, 60) : ms)); }
  function draw(html, keep) { SND.hush(); guide(null); timers.forEach(clearTimeout); timers = []; app.innerHTML = html; if (!keep) window.scrollTo(0, 0); }
  function $(q) { return app.querySelector(q); }
  function on(q, f) { Array.prototype.forEach.call(app.querySelectorAll(q), function (el) { el.addEventListener("click", function () { f(el, +el.getAttribute("data-i")); }); }); }
  function nameOf(p) { return p[1] || WHO[p[0]][0] + " " + WHO[p[0]][1]; }
  function versus(c) { return nameOf(c.p) + " против " + (c.d[1] ? GEN[c.d[1]] || c.d[1] : WHO[c.d[0]][2] + " " + WHO[c.d[0]][3]); }
  var LAUREL = '<path d="M20 34C9 31 5 21 8 9M20 34c11-3 15-13 12-25" fill="none" stroke="#6d8a45" stroke-width="2.4"/>' +
    [[7, 11, -70], [6.5, 18, -40], [9, 25, -15], [14, 31, 15], [33, 11, 70], [33.5, 18, 40], [31, 25, 15], [26, 31, -15]].map(function (l) { return '<ellipse cx="' + l[0] + '" cy="' + l[1] + '" rx="5.2" ry="2.7" transform="rotate(' + l[2] + " " + l[0] + " " + l[1] + ')" fill="#8fae5a" stroke="#1d1613"/>'; }).join("");
  function laurels(n) { var h = ""; for (var i = 0; i < 3; i++) h += '<svg viewBox="0 0 40 40" class="' + (i < n ? "yes" : "no") + '">' + LAUREL + "</svg>"; return '<div class="laur" role="img" aria-label="Лавров: ' + n + ' из 3">' + h + "</div>"; }
  function top(title, step) {
    var d = ""; if (step) { d = '<span class="dots" role="img" aria-label="Шаг ' + step + ' из 3">'; for (var i = 1; i < 4; i++) d += '<i class="' + (i <= step ? "on" : "") + (i === step ? " now" : "") + '"></i>'; d += "</span>"; }
    return '<div class="top"><button class="x" data-back aria-label="Назад"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4L7 11l7 7"/></svg></button><b>' + title + "</b>" + d + (SND.ok ? '<button class="x snd" data-snd>' + "</button>" : "") + "</div>";
  }
  // ---------- звук ----------
  var ICO = {
    s: '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/>', yes: '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', no: '<path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    m: '<path d="M9 17.5V5.5l10-2v12"/><ellipse cx="6.6" cy="17.6" rx="2.6" ry="2.1" fill="currentColor"/><ellipse cx="16.6" cy="15.6" rx="2.6" ry="2.1" fill="currentColor"/>', off: '<path d="M3 3l18 18"/>'
  };
  function ico(h) { return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + h + "</svg>"; }
  function sndBtns() { return SND.ok ? '<div class="snds"><button data-k="m"></button><button data-k="s"></button></div>' : ""; }
  function paintSnd() {
    each("[data-snd]", function (b) { var y = SND.on(); b.innerHTML = ico(ICO.s + (y ? ICO.yes : ICO.no)); b.setAttribute("aria-label", y ? "Выключить звук" : "Включить звук"); });
    each(".snds button", function (b) { var k = b.getAttribute("data-k"), y = SND.on(k); b.innerHTML = ico(k === "m" ? ICO.m + (y ? "" : ICO.off) : ICO.s + (y ? ICO.yes : ICO.no)); b.classList.toggle("off", !y); b.setAttribute("aria-label", (y ? "Выключить " : "Включить ") + (k === "m" ? "музыку" : "звуки")); });
  }
  function voiceOf(c, side) { return c.kid === (side === "l" ? "p" : "d") && (side === "l" ? c.p : c.d)[0] === "duck" ? "kid" : (side === "l" ? c.p : c.d)[0]; }
  function hop(el, cl) { el.classList.remove(cl); void el.offsetWidth; el.classList.add(cl); }
  // нажмёшь на героя, он ответит
  function bindScene(c) {
    var s = $(".scene"); if (!s) return;
    s.addEventListener("click", function (e) { var b = s.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, side = x < 0.42 ? "l" : x > 0.58 ? "r" : ""; if (!side) return; SND.voice(voiceOf(c, side)); hop($(".w" + side), "hop"); });
  }

  function preload(c) { [spr(c.p[0], c.kid === "p"), spr(c.d[0], c.kid === "d"), "p_" + c.pr, "b_" + c.bg, "s_1"].forEach(function (n) { new Image().src = "img/" + n + ".webp"; }); }
  function spr(k, kid, mood) { if (kid && k === "duck") return "c_kid"; return "c_" + k + (mood === "sad" ? "_s" : mood === "joy" && (k === "duck" || k === "drake") ? "_w" : ""); }
  function scene(c, mode) {
    function ch(side) {
      var p = side === "l" ? c.p : c.d, kid = c.kid === (side === "l" ? "p" : "d"), isH = p[0].indexOf("hare") === 0, m = "";
      if (mode === "end") { var w = c.win === "b" || c.win === (side === "l" ? "p" : "d"); m = w ? "joy" : "sad"; }
      return '<span class="w w' + side + " " + m + '"><img class="ch ' + side + (isH === (side === "l") ? " fx" : "") + (kid ? " kid" : "") + '" src="img/' + spr(p[0], kid, m) + '.webp" alt=""></span>';
    }
    return '<div class="scene ' + (mode === "talk" ? "talk-l" : "") + '" style="background-image:url(img/b_' + c.bg + '.webp)">' + ch("l") + ch("r") + '<img class="pr" src="img/p_' + c.pr + '.webp" alt=""></div>';
  }

  // ---------- карьера ----------
  function secStat(s) { var a = C.filter(function (c) { return c.sec === s; }); return { all: a.length, ok: a.filter(function (c) { return S.c[c.id] && S.c[c.id].ok; }).length }; }
  function rank() {
    for (var i = 0; i < 5; i++) if (!RANK[i].s.every(function (s) { var x = secStat(s); return x.ok === x.all; })) return i;
    return S.ex.all === 5 ? 5 : 4;
  }
  function allClean() { return RANK[4].s.concat(1, 2, 3, 4, 5, 6, 7, 8).every(function (s) { var x = secStat(s); return x.ok === x.all; }); }
  // Дела открываются по очереди: решённые, следующее по порядку, и только темы своей должности
  function isOpen(c) {
    if (S.c[c.id]) return true; var r = 0; RANK.forEach(function (x, i) { if (x.s.indexOf(c.sec) >= 0) r = i; });
    return r <= rank() && c === C.filter(function (x) { return !S.c[x.id]; })[0];
  }
  function secOpen(s) { return C.some(function (c) { return c.sec === s && isOpen(c); }); }
  function inQ(id) { for (var i = 0; i < S.q.length; i++) if (S.q[i].id === id) return i; return -1; }
  function next() {
    var due = S.q.filter(function (a) { return a.due <= S.n; })[0]; if (due) return { c: BY[due.id], ap: true };
    var secs = RANK[rank()].s, fresh = C.filter(function (c) { return secs.indexOf(c.sec) >= 0 && !S.c[c.id]; })[0]; if (fresh) return { c: fresh };
    var wait = S.q.filter(function (a) { return secs.indexOf(BY[a.id].sec) >= 0; })[0] || S.q[0]; if (wait) return { c: BY[wait.id], ap: true };
    var bad = C.filter(function (c) { return secs.indexOf(c.sec) >= 0 && !S.c[c.id].ok; })[0]; return bad ? { c: bad, ap: true } : null;
  }
  function coins(r) { return RANK.map(function (x, i) { return '<span class="coin' + (i < r || (i === 5 && r === 5) ? " done" : i === r ? " now" : "") + '">' + rom(i + 1) + "</span>"; }).join(""); }

  // ---------- главная ----------
  function rankLine() {
    var r = rank(), ok = 0, all = 0; RANK[r].s.forEach(function (s) { var x = secStat(s); ok += x.ok; all += x.all; });
    return '<span class="plq">' + RANK[r].n + '</span><span class="to">' + (who ? "<b>Судья " + esc(who) + "</b>" : "") + (r === 5 ? "Вершина карьеры" : ok < all ? "До повышения " + (all - ok) + "\u00a0" + plural(all - ok, "дело", "дела", "дел") : "Остался экзамен") + "</span>";
  }
  function home() {
    view = "home"; cur = ex = null; back(false);
    var r = rank(), nx = next(), done = Object.keys(S.c).length;
    draw('<div class="home grow"><div class="hw"><img class="hero" src="img/b_title.webp" alt="Утка-судья в тоге и лавровом венке">' + sndBtns() + '<button class="help" data-help aria-label="Как играть">?</button></div><div class="pad"><h1>Римский суд</h1></div><button class="car" data-career aria-label="Карьера: ' + RANK[r].n + '"><span class="rank">' + rankLine() + '</span><span class="coins">' + coins(r) + "</span></button>" +
      '<div class="next">' + (nx ? "<p>" + (nx.ap ? "Апелляция" : "Дело " + rom(nx.c.n)) + ", " + SEC[nx.c.sec].toLowerCase() + "</p><h2>" + T(nx.c.t) + "</h2><p>" + (done ? T(versus(nx.c)) : "Выслушай обоих, найди главный факт, выбери норму и вынеси приговор.") + '</p><button class="cta" data-go>Слушать дело</button>'
        : r === 5 ? "<h2>Все дела решены</h2><p>Ты цензор. Любое дело можно пересмотреть в карьере.</p><button class=\"cta\" data-career>Карьера</button>"
          : "<p>Все 72 дела чисты</p><h2>Остался экзамен</h2><p>Сдай билет по всему курсу на пять и станешь цензором.</p><button class=\"cta\" data-exam>К экзамену</button>") + "</div></div>" +
      '<nav class="nav"><button data-ap>Апелляции' + (S.q.length ? '<span class="badge">' + S.q.length + "</span>" : "") + "</button><button data-scr>Свитки</button><button data-exam>Экзамен</button></nav>");
    on("[data-go]", function () { hap("medium"); start(nx.c, nx.ap); }); on("[data-career]", go(career)); on("[data-ap]", go(appeals)); on("[data-scr]", go(scrolls, "paper")); on("[data-exam]", go(exam));
    on("[data-help]", go(help));
    $(".hero").addEventListener("click", function () { SND.voice("duck"); hop(this, "nod"); });
    on(".snds button", function (b) { var k = b.getAttribute("data-k"); SND.set(k, !SND.on(k)); hap("select"); paintSnd(); }); paintSnd();
    if (nx) preload(nx.c);
    tour("home", [
      [".hw", (who ? "Аве, " + who + "!" : "Аве!") + " Утки и зайцы приносят споры в суд, а решаешь их ты. Покажу, что где."],
      [".car", "Твой ранг и карьера, от ученицы до цензора. Нажми сюда, и увидишь все девять тем. Они открываются по очереди."],
      [".nav", "Апелляции: дела, где были ошибки.\nСвитки: термины и цитаты для повторения.\nЭкзамен: билет с оценкой."],
      SND.ok ? [".snds", "Музыка и звуки. Мешают, выключи."] : null,
      [".help", "Забудешь, что где, нажми сюда."],
      ["[data-go]", "Всё, пора в суд. По ходу дела я подскажу.", "Слушать дело", function () { $("[data-go]").click(); }]
    ]);
  }

  // ---------- дело ----------
  function start(c, ap) {
    view = "case"; back(true);
    cur = { c: c, ap: !!ap, l: [1, 1, 1], tw: 0, miss: 0, fo: shuf([0, 1]).concat(shuf([2, 3])), oo: shuf(idx(3)), vo: shuf(idx(3)), bad: [], seq: [] };
    if (c.ord) { cur.so = shuf(idx(c.ord.o.length)); if (cur.so.every(function (x, i) { return x === i; })) cur.so.reverse(); }
    fact(); SND.voice(voiceOf(c, "l"), 0.35); SND.voice(voiceOf(c, "r"), 1.3);
    if (/garden|market|forum/.test(c.bg) && Math.random() < 0.4) SND.play("birds", 2.6);
  }
  function ttl() { return (cur.ap ? "Апелляция " : "Дело ") + rom(cur.c.n) + "<small>" + SEC[cur.c.sec].toLowerCase() + "</small>"; }
  function fact() {
    var c = cur.c, sel = -1, bad = [];
    function col(p, say, role, a) {
      return '<div class="col"><h3>' + T(p[1] || WHO[p[0]][1]) + "<small>" + role + '</small></h3><p class="say">«' + T(say) + '»</p>' + a.map(function (i) { return '<button class="chip" data-i="' + i + '" aria-pressed="false">' + T(c.fa[i]) + "</button>"; }).join("") + "</div>";
    }
    draw(top(ttl(), 1) + scene(c, "talk") + '<div class="ask"><h2>' + T(c.t) + "</h2><p>" + (c.cx ? T(c.cx) + " " : "") + 'Какой факт решает дело?</p></div><div class="cols">' + col(c.p, c.ps, "истец", cur.fo.slice(0, 2)) + col(c.d, c.ds, "ответчик", cur.fo.slice(2)) + '</div><div class="hint" aria-live="polite"></div><div class="grow"></div><div class="foot"><button class="cta" disabled>Положить на весы</button></div>');
    later(1100, function () { var s = $(".scene"); if (s) s.className = "scene talk-r"; }); bindScene(c);
    var cta = $(".cta"), hint = $(".hint");
    on(".chip", function (el, i) { if (bad.indexOf(i) >= 0) return; hap("select"); sel = i; each(".chip", function (x) { var y = x === el; x.classList.toggle("on", y); x.setAttribute("aria-pressed", y); }); cta.disabled = false; });
    cta.addEventListener("click", function () {
      if (sel < 0) return;
      if (sel === c.f) { hap("success"); norm(); SND.play("drop", 0.38); return; }
      hap("error"); cur.l[0] = 0; bad.push(sel);
      var el = $('.chip[data-i="' + sel + '"]'); el.classList.remove("on"); el.classList.add("bad"); el.disabled = true; el.setAttribute("aria-pressed", false); sel = -1; cta.disabled = true; hint.innerHTML = T(c.fh); hint.classList.remove("in"); void hint.offsetWidth; hint.classList.add("in"); show(hint);
    });
    bindBack();
    tour("fact", [
      [".dots", "Каждое дело в три шага: факт, норма, приговор. Точки покажут, где ты."],
      [".cols", "Слева истец, справа ответчик. Прочитай обоих и найди факт, который решает спор. Он один, остальные для отвода глаз."]
    ]);
  }
  function each(q, f) { Array.prototype.forEach.call(app.querySelectorAll(q), f); }
  function show(el) { var r = el.getBoundingClientRect(), f = $(".foot"), lim = window.innerHeight - (f ? f.offsetHeight : 0) - 8; if (r.bottom > lim) window.scrollBy({ top: r.bottom - lim, behavior: still ? "auto" : "smooth" }); }
  function balance(c) { return '<div class="scl"><div class="pic"><img src="img/s_1.webp" alt=""><img class="it" src="img/p_' + c.pr + '.webp" alt=""></div><p>На весах факт<b>' + T(c.fa[c.f]) + "</b></p></div>"; }
  function norm() {
    var c = cur.c; if (c.ord) return order();
    var sel = -1;
    draw(top(ttl(), 2) + balance(c) + '<div class="ask"><h2>Какая норма решает дело?</h2>' + (c.cx ? "<p>" + T(c.cx) + "</p>" : "") + '</div><div class="list" role="group">' + cur.oo.map(function (i) { return normCard(c, i); }).join("") + '</div><div class="grow"></div><div class="foot"><button class="cta" disabled>Применить норму</button></div>');
    var cta = $(".cta");
    on(".card", function (el, i) { if (el.classList.contains("bad")) return; hap("select"); sel = i; each(".card", function (x) { var y = x === el; x.classList.toggle("on", y); x.setAttribute("aria-pressed", y); }); cta.disabled = false; });
    cta.addEventListener("click", function () {
      if (sel < 0) return;
      if (sel === 0) { hap("success"); verdict(); return; }
      hap("error"); cur.l[1] = 0; var el = $('.card[data-i="' + sel + '"]'); el.classList.remove("on"); el.classList.add("bad"); el.setAttribute("aria-pressed", false);
      el.insertAdjacentHTML("beforeend", '<em class="in" role="status">' + T(c.oh[sel - 1]) + "</em>"); sel = -1; cta.disabled = true; show(el);
    });
    bindBack();
    tour("norm", [[".list", "Теперь норма. Под названием латынь, её стоит запоминать. Ошибёшься, подскажу, почему не подходит."]]);
  }
  function normCard(c, i) { var x = c.o[i]; return '<button class="card" data-i="' + i + '" aria-pressed="false"><span class="ttl">' + T(x[0]) + '</span><i lang="la">' + esc(x[1]) + '</i><span class="s">' + T(x[2]) + "</span></button>"; }
  function order() {
    var c = cur.c, seq = [], n = c.ord.o.length;
    draw(top(ttl(), 2) + balance(c) + '<div class="ask"><h2>' + T(c.ord.q) + '</h2></div><div class="list">' + cur.so.map(function (i) { var x = c.ord.o[i], la = /^[a-z ]+$/.test(x[1]); return '<button class="card ord" data-i="' + i + '"><span class="n"></span><span><span class="ttl">' + T(x[0]) + "</span>" + (la ? '<i lang="la">' + esc(x[1]) + "</i>" : '<span class="s">' + T(x[1]) + "</span>") + "</span></button>"; }).join("") + '</div><div class="hint" aria-live="polite">Нажимай по порядку. Нажмёшь ещё раз, номер снимется.</div><div class="grow"></div><div class="foot"><button class="cta" disabled>Готово</button></div>');
    var cta = $(".cta"), hint = $(".hint");
    function paint() { each(".card", function (x) { var p = seq.indexOf(+x.getAttribute("data-i")); x.classList.toggle("on", p >= 0); x.querySelector(".n").textContent = p >= 0 ? p + 1 : ""; }); cta.disabled = seq.length < n; }
    on(".card", function (el, i) { hap("select"); var p = seq.indexOf(i); if (p >= 0) seq.splice(p, 1); else seq.push(i); paint(); });
    cta.addEventListener("click", function () {
      if (seq.every(function (x, i) { return x === i; })) { hap("success"); verdict(); return; }
      hap("error"); cur.l[1] = 0; seq = []; paint(); hint.innerHTML = "Не в том порядке. " + T(c.ord.h); hint.classList.add("in"); show(hint);
    });
    bindBack();
  }
  function verdict() {
    var c = cur.c, sel = -1;
    draw(top(ttl(), 3) + scene(c) + '<p class="recap"><b>Факт.</b> ' + T(c.fa[c.f]) + "<br><b>Норма.</b> " + T(c.ord ? c.term[1] : c.o[0][0]) + (c.cx ? "<br>" + T(c.cx) : "") + '</p><div class="ask"><h2>' + T(c.vq) + '</h2></div><div class="vv">' + cur.vo.map(function (i) { return '<button class="chip" data-i="' + i + '" aria-pressed="false">' + T(c.v[i]) + "</button>"; }).join("") + '</div><div class="grow"></div><div class="foot"><button class="cta" lang="la" disabled>Do, dico, addico!</button></div>');
    var cta = $(".cta");
    on(".chip", function (el, i) { hap("select"); sel = i; each(".chip", function (x) { var y = x === el; x.classList.toggle("on", y); x.setAttribute("aria-pressed", y); }); cta.disabled = false; });
    cta.addEventListener("click", function () {
      if (sel < 0 || cta.disabled) return; cta.disabled = true; if (sel !== 0) cur.l[2] = 0; cur.vsel = sel;
      hap("heavy"); var st = document.getElementById("stamp"); st.classList.add("go");
      setTimeout(function () { st.classList.remove("go"); }, still ? 200 : 900);
      later(520, function () { hap(sel === 0 ? "success" : "error", null); result(); });
    });
    bindScene(c); bindBack();
    tour("verdict", [[".vv", "Последний шаг. Выбери исход и объяви его словами претора: даю, говорю, присуждаю. Тут попытка одна."]]);
  }
  function result() {
    var c = cur.c, n = cur.l[0] + cur.l[1] + cur.l[2], h = cur.vsel !== 0 ? "Приговор другой" : n === 3 ? "Безупречно!" : n === 2 ? "Верно!" : "Приговор верный";
    view = "result";
    draw(top(ttl(), 0) + scene(c, "end") + '<div class="res"><div class="row"><h2>' + h + "</h2>" + laurels(n) + '</div><p class="right">' + T(c.vq + " " + (/\?$/.test(c.vq) ? c.v[0] : c.v[0].charAt(0).toLowerCase() + c.v[0].slice(1) + ".")) + '</p><p class="why">' + T(c.w) + '</p></div><div class="max"><q lang="la">' + esc(c.m[0]) + "</q><p>" + T(c.m[1]) + "</p><small>" + T(c.m[2]) + '</small></div><div id="tw"></div><div class="grow"></div><div class="foot" id="ft"></div>');
    if (cur.vsel) SND.play("bad", 0.25);
    else for (var i = 0; i < n; i++) SND.play("laurel", 0.1 + i * 0.15, [1, 1.1892, 1.4983][i]);
    if (c.win !== "d") SND.voice(voiceOf(c, "l"), 0.75, 0.8); if (c.win !== "p") SND.voice(voiceOf(c, "r"), c.win === "d" ? 0.75 : 1.1, 0.8);
    bindScene(c); twist(0); bindBack();
    tour("result", [
      [".res", "Лавр за каждый шаг без ошибки. Ниже разбор, почему решение именно такое."],
      [".max", "Цитата из источника. Вместе с термином она попадёт в свитки."],
      ["#tw", "И вопросы вдогонку. Ответишь, и дело закрыто. Если где-то были ошибки, оно вернётся апелляцией."]
    ], 1500);
  }
  function twist(i) {
    var c = cur.c, box = $("#tw"), t = c.tw[i];
    if (!t) return finish();
    var ord = shuf([0, 1]), d = document.createElement("div"); d.className = "tw in";
    d.innerHTML = "<h3>" + (i ? "И ещё вопрос" : /^А если/.test(t.q) ? "А если…" : "Вопрос вдогонку") + '</h3><p class="q">' + T(i ? t.q : t.q.replace(/^А если /, "").replace(/^./, function (m) { return m.toUpperCase(); })) + '</p><div class="two">' + ord.map(function (k) { return '<button class="chip" data-k="' + k + '">' + T(t.o[k]) + "</button>"; }).join("") + "</div>";
    box.appendChild(d); if (i) show(d);
    Array.prototype.forEach.call(d.querySelectorAll(".chip"), function (b) {
      b.addEventListener("click", function () {
        if (b.disabled) return; var ok = b.getAttribute("data-k") === "0"; hap(ok ? "success" : "error"); if (!ok) cur.miss++;
        Array.prototype.forEach.call(d.querySelectorAll(".chip"), function (x) { x.disabled = true; if (x.getAttribute("data-k") === "0") x.classList.add("good"); else if (x === b) x.classList.add("bad"); });
        d.insertAdjacentHTML("beforeend", '<p class="x in" role="status"><b>' + (ok ? "Верно. " : "Нет. ") + "</b>" + T(t.x) + "</p>"); later(200, function () { twist(i + 1); if (!c.tw[i + 1]) show(d); });
      });
    });
  }
  function finish() {
    var c = cur.c, n = cur.l[0] + cur.l[1] + cur.l[2], clean = n === 3 && !cur.miss, was = rank(), old = S.c[c.id] || { l: 0, ok: 0, t: 0 }, p = inQ(c.id), ft = $("#ft");
    S.n++; S.c[c.id] = { l: Math.max(old.l, n), ok: old.ok || clean ? 1 : 0, t: old.t + 1 };
    if (p >= 0) S.q.splice(p, 1);
    if (!clean) { S.q.push({ id: c.id, due: S.n + 3 }); }
    save(); var now = rank(), up = now > was, nx = next();
    ft.insertAdjacentHTML("beforebegin", '<p class="note in">' + (clean ? cur.ap ? "Апелляция закрыта, дело чистое." : "Чистое дело. Термин лежит в свитках." : "Были ошибки, поэтому дело скоро вернётся апелляцией.") + "</p>");
    ft.innerHTML = '<button class="cta" data-n>' + (up ? "Тебя вызывают на форум" : !nx ? "На форум" : nx.ap ? "Слушать апелляцию" : "Следующее дело") + "</button>" + (nx && !up ? '<button class="cta2" data-h>На главную</button>' : "");
    on("[data-n]", function () { hap("medium"); if (up) rankUp(now); else if (nx) start(nx.c, nx.ap); else home(); }); on("[data-h]", go(home));
    if (nx) preload(nx.c);
  }
  function rankUp(r) {
    view = "rank"; S.r = r; save(); hap("success", null);
    var k = { 3: 2, 4: 12 }[r] || 0, h = ""; for (var i = 0; i < k; i++) { var left = i % 2 === 0, j = Math.floor(i / 2); h += '<img class="k" src="img/c_kid.webp" alt="" style="' + (left ? "left:" : "right:") + (k === 2 ? 8 : -5 + j * 7.4) + "%;animation-delay:" + (0.2 + i * 0.09) + "s;" + (left ? "" : "scale:-1 1;") + '">'; }
    draw(top("Повышение", 0) + '<div class="big"><img class="j" src="img/c_judge.webp" alt="">' + h + '</div><div class="res"><p class="right">Сенат и народ решили:</p><h2>Теперь ты ' + RANK[r].n.toLowerCase() + '!</h2></div><div class="coins">' + coins(r) + '</div><div class="pad"><p>' + T(RTXT[r]) + "</p>" + (RANK[r].s.length ? '<p class="why">' + (RANK[r].s.length > 1 ? "Открылись темы: " : "Открылась тема: ") + RANK[r].s.map(function (s) { return SEC[s].toLowerCase(); }).join(", ") + ".</p>" : "") + "</div>" + (NOTES[r] ? '<div class="max"><p>' + T(NOTES[r]) + "</p><small>MikleT</small></div>" : "") + '<div class="grow"></div><div class="foot"><button class="cta" data-n>Дальше</button>' + shareBtn() + "</div>");
    SND.play("fan", 0.05); for (i = 0; i < Math.min(k, 5); i++) SND.play(i % 2 ? "kid1" : "kid2", 2.7 + i * 0.17, 0.95 + Math.random() * 0.12, 0.8);
    $(".big").addEventListener("click", function () { SND.voice("duck"); });
    on("[data-n]", go(home)); bindShare("Меня повысили! Теперь я " + RANK[r].n.toLowerCase() + " в «Римском суде» 🏛🦆"); bindBack();
  }

  // ---------- карьера, апелляции, свитки ----------
  function career() {
    view = "career"; back(true); var r = rank();
    draw(top("Карьера", 0) + '<div class="page"><p>Темы открываются по очереди. Реши все дела своей должности без ошибок, и тебя повысят.</p>' + RANK.map(function (x, i) {
      return '<div class="rk"><span class="coin' + (i < r || (i === 5 && r === 5) ? " done" : i === r ? " now" : "") + '">' + rom(i + 1) + "</span><div><h2>" + x.n + "</h2>" + (x.s.length ? x.s.map(function (s) { var a = secStat(s), o = secOpen(s); return '<button class="sec" data-i="' + s + '"' + (o ? "" : " disabled") + "><span>" + SEC[s] + "</span>" + (o ? '<span class="cnt">' + a.ok + " из " + a.all + "</span>" : LOCK) + "</button>"; }).join("") : '<button class="sec" data-ex' + (solvedAll() ? "" : " disabled") + "><span>Экзамен по всему курсу на пять</span>" + (solvedAll() ? '<span class="cnt">' + (S.ex.all ? "лучшая " + S.ex.all : "") + "</span>" : LOCK) + "</button>") + "</div></div>";
    }).join("") + "</div>");
    on(".sec[data-i]", function (e, i) { hap("light"); section(i); }); on("[data-ex]", go(exam)); bindBack();
  }
  var LOCK = '<svg class="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" role="img" aria-label="Закрыто"><path d="M7.5 11V7.5a4.5 4.5 0 0 1 9 0V11"/><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/></svg>';
  function solvedAll() { return C.every(function (c) { return S.c[c.id]; }); }
  function caseRow(c, sub) { var s = S.c[c.id], o = isOpen(c); return '<button class="cs" data-id="' + c.id + '"' + (o ? "" : " disabled") + '><span class="pl"><img src="img/p_' + c.pr + '.webp" alt="" loading="lazy"></span><span><b>' + T(c.t) + "</b><small>" + sub + "</small></span>" + (s ? laurels(s.l) : o ? "" : LOCK) + "</button>"; }
  function bindRows() { Array.prototype.forEach.call(app.querySelectorAll(".cs"), function (b) { b.addEventListener("click", function () { var id = b.getAttribute("data-id"); hap("medium"); start(BY[id], inQ(id) >= 0); }); }); }
  function section(s) {
    view = "section"; back(true);
    draw(top("Карьера", 0) + '<div class="page"><h1>' + SEC[s] + "</h1>" + C.filter(function (c) { return c.sec === s; }).map(function (c) { return caseRow(c, "Дело " + rom(c.n) + (inQ(c.id) >= 0 ? ", ждёт апелляции" : S.c[c.id] ? ", решено" : isOpen(c) ? ", слушается сейчас" : "")); }).join("") + "</div>");
    bindRows(); bindBack();
  }
  function appeals() {
    view = "appeals"; back(true);
    draw(top("Апелляции", 0) + '<div class="page"><h1>Апелляции</h1><p>' + (S.q.length ? "Дела, где были ошибки. Реши без ошибок, и дело закроется." : "Пусто. Если ошибёшься в деле, оно вернётся сюда, чтобы ты его пересмотрела.") + "</p>" + S.q.map(function (a) { return caseRow(BY[a.id], SEC[BY[a.id].sec]); }).join("") + "</div>");
    bindRows(); bindBack();
  }
  var hideRu = false;
  function scrolls() {
    view = "scrolls"; back(true); var got = C.filter(function (c) { return S.c[c.id]; });
    draw(top("Свитки", 0) + '<div class="page"><h1>Свитки</h1><p>' + (got.length ? "Собрано терминов: " + got.length + " из " + C.length + ". Спрячь перевод и проверь себя." : "Здесь будут термины и цитаты из решённых дел. Реши первое, и появится свиток.") + "</p>" + (got.length ? '<button class="tog" aria-pressed="' + hideRu + '"><i></i>Спрятать перевод</button>' : "") +
      Object.keys(SEC).map(function (s) { var a = got.filter(function (c) { return c.sec === +s; }); if (!a.length) return ""; return '<h2 class="sh">' + SEC[s] + "</h2>" + a.map(function (c) { var ru = '<p class="ru">' + T(c.term[1]) + '</p><p class="lat"><span lang="la">' + esc(c.m[0]) + "</span></p><p>" + T(c.m[1]) + "</p><small>" + T(c.m[2]) + "</small>"; return '<div class="ter"><b lang="la">' + esc(c.term[0]) + "</b>" + (hideRu ? '<button class="hid">Показать перевод</button><div hidden>' + ru + "</div>" : ru) + "</div>"; }).join(""); }).join("") + "</div>", false);
    on(".tog", function () { hideRu = !hideRu; hap("select"); scrolls(); }); on(".hid", function (el) { hap("select", "paper"); el.nextSibling.hidden = false; el.remove(); }); bindBack();
  }

  // ---------- инструктаж ----------
  // Судья подсвечивает место на экране и говорит, что это. Каждый обход показывается один раз.
  var gd = document.getElementById("guide"), gAt = null, TOURS = ["home", "fact", "norm", "verdict", "result"];
  function tour(key, steps, wait) {
    if (S.g[key]) return; steps = steps.filter(function (s) { return s && $(s[0]); }); if (!steps.length) return;
    later(wait || 600, function () { guide({ key: key, s: steps, i: 0 }); });
  }
  function guide(g) {
    gAt = g; app.inert = !!g; document.documentElement.classList.toggle("held", !!g);
    if (!g) { gd.innerHTML = ""; gd.className = ""; return; }
    var st = g.s[g.i], el = $(st[0]), last = g.i === g.s.length - 1; if (!el) { S.g[g.key] = 1; save(); guide(null); return; }
    gd.className = "go"; gd.innerHTML = '<div class="hole"></div><div class="bub" tabindex="-1" role="dialog" aria-modal="true" aria-label="Подсказка"><img src="img/c_judge.webp" alt=""><div><p>' + T(st[1]).replace(/\n/g, "<br>") + '</p><div class="gb">' + (g.s.length > 1 ? "<span>" + (g.i + 1) + " из " + g.s.length + "</span>" : "<span></span>") + (last ? "" : '<button class="skip">Пропустить</button>') + '<button class="ok">' + (st[2] || (last ? "Понятно" : "Дальше")) + "</button></div></div></div>";
    // место должно быть видно целиком вместе с подсказкой
    var b = el.getBoundingClientRect(), hb = gd.querySelector(".bub").offsetHeight, H = window.innerHeight;
    if (b.bottom + hb + 24 > H && b.top - hb - 24 < 0 || b.top < 0 || b.bottom > H) window.scrollBy(0, b.top - Math.max(60, H - hb - 36 - b.height));
    place();
    gd.querySelector(".bub").focus({ preventScroll: true });
    function end(f) { S.g[g.key] = 1; save(); guide(null); if (f) f(); }
    gd.querySelector(".ok").addEventListener("click", function (e) { e.stopPropagation(); if (last) { if (!st[3]) hap("select"); end(st[3]); } else { hap("select"); g.i++; guide(g); } });
    var sk = gd.querySelector(".skip"); if (sk) sk.addEventListener("click", function (e) { e.stopPropagation(); hap("light"); TOURS.forEach(function (k) { S.g[k] = 1; }); end(); });
  }
  function place() {
    if (!gAt) return; var el = $(gAt.s[gAt.i][0]); if (!el) return;
    var b = el.getBoundingClientRect(), h = gd.querySelector(".hole"), u = gd.querySelector(".bub"), H = window.innerHeight, W = document.documentElement.clientWidth, p = 5, hb = u.offsetHeight;
    var l = Math.max(3, b.left - p), t = Math.max(3, b.top - p), r = Math.min(W - 3, b.right + p), d = Math.min(H - 3, b.bottom + p);
    h.style.cssText = "left:" + l + "px;top:" + t + "px;width:" + (r - l) + "px;height:" + (d - t) + "px";
    u.style.top = (d + 12 + hb <= H - 8 ? d + 12 : t - 12 - hb >= 8 ? t - 12 - hb : H - hb - 12) + "px";
  }
  window.addEventListener("resize", place); window.addEventListener("scroll", place, { passive: true });

  function help() {
    view = "help"; back(true);
    function row(pic, h, p) { return '<div class="hw2"><span class="pl">' + pic + "</span><div><h2>" + h + "</h2><p>" + T(p) + "</p></div></div>"; }
    function im(n) { return '<img src="img/' + n + '.webp" alt="">'; }
    draw(top("Как играть", 0) + '<div class="page"><h1>Как играть</h1><p>Утки и зайцы приносят споры, а ты решаешь их по римскому праву.</p>' +
      row(im("p_scales"), "Дело в три шага", "Найди факт, который решает спор, выбери норму и вынеси приговор. На первых двух шагах после ошибки будет подсказка, приговор объявляешь один раз.") +
      row('<svg viewBox="0 0 40 40">' + LAUREL + "</svg>", "Лавры", "По одному за каждый шаг без ошибки. После приговора разбор, цитата и вопросы вдогонку.") +
      row(im("p_letter"), "Апелляции", "Дело с ошибкой вернётся через три других. Решишь чисто, и оно закроется.") +
      row(im("c_judge"), "Карьера", "Нажми на свой ранг на главной. Темы и дела открываются по очереди. Реши все дела своей должности без ошибок, и тебя повысят.") +
      row(im("p_scroll"), "Свитки", "Термины и цитаты из решённых дел. Перевод можно спрятать и проверить себя.") +
      row(im("p_tablets"), "Экзамен", "Три дела, девять вопросов, без подсказок. В конце оценка и разбор ошибок.") +
      (SND.ok ? row(im("p_lyre"), "Звук", "На главной музыка и звуки выключаются отдельно, внутри дела одной кнопкой. Нажми на героя, и он ответит.") : "") +
      row(im("p_chest"), "Прогресс", "Хранится только на этом телефоне. Выйти можно когда угодно: решённые дела останутся, а недорешённое начнётся сначала.") +
      '</div><div class="grow"></div><div class="foot"><button class="cta" data-again>Показать на экране</button></div>');
    on("[data-again]", function () { hap("medium"); S.g = {}; save(); home(); }); bindBack();
  }

  // ---------- экзамен ----------
  function pool(all) { return C.filter(function (c) { return !c.ord && (all || S.c[c.id]); }); }
  function exam() {
    view = "exam"; back(true); var n = pool(false).length, all = solvedAll();
    draw(top("Экзамен", 0) + '<div class="page"><h1>Экзамен</h1><p>В билете три дела из разных тем. Подсказок нет, ответ один раз. В конце оценка и разбор ошибок.</p><div class="list" style="padding:0"><button class="card" data-m="got"' + (n < 6 ? " disabled" : "") + '><span class="ttl">По пройденному</span><span class="s">' + (n < 6 ? "Откроется, когда решишь шесть дел" : "Только дела, которые ты уже решала") + (S.ex.got ? ". Лучшая оценка " + S.ex.got : "") + '</span></button><button class="card" data-m="all"' + (all ? "" : " disabled") + '><span class="ttl">По всему курсу</span><span class="s">' + (all ? "Любая из девяти тем" : "Откроется, когда решишь все дела") + (S.ex.all ? ". Лучшая оценка " + S.ex.all : "") + "</span></button></div></div>");
    Array.prototype.forEach.call(app.querySelectorAll("[data-m]"), function (b) { b.addEventListener("click", function () { hap("medium"); run(b.getAttribute("data-m")); }); }); bindBack();
  }
  function run(mode) {
    var p = shuf(pool(mode === "all")), pick = [];
    p.forEach(function (c) { if (pick.length < 3 && !pick.some(function (x) { return x.sec === c.sec; })) pick.push(c); }); p.forEach(function (c) { if (pick.length < 3 && pick.indexOf(c) < 0) pick.push(c); });
    ex = { m: mode, c: pick, i: 0, s: 0, ok: 0, err: [] }; view = "run"; pick.forEach(preload); ask();
  }
  function ask() {
    var c = ex.c[ex.i], t, q, o, sel = -1, head = '<p class="recap"><b>' + T(c.p[1] || WHO[c.p[0]][1]) + ".</b> «" + T(c.ps) + "»<br><b>" + T(c.d[1] || WHO[c.d[0]][1]) + ".</b> «" + T(c.ds) + "»<br><b>Факт.</b> " + T(c.fa[c.f]) + (c.cx ? "<br>" + T(c.cx) : "") + "</p>", body;
    if (ex.s === 0) { q = "Какая норма решает дело?"; body = '<div class="list">' + shuf(idx(3)).map(function (i) { var x = c.o[i]; return '<button class="card" data-i="' + i + '"><span class="ttl">' + T(x[0]) + '</span><i lang="la">' + esc(x[1]) + "</i></button>"; }).join("") + "</div>"; o = c.o.map(function (x) { return x[0]; }); }
    else { if (ex.s === 1) { q = c.vq; o = c.v; } else { t = c.tw[Math.floor(Math.random() * c.tw.length)]; q = t.q; o = t.o; } body = '<div class="vv">' + shuf(idx(o.length)).map(function (i) { return '<button class="chip" data-i="' + i + '">' + T(o[i]) + "</button>"; }).join("") + "</div>"; }
    draw(top("Дело " + (ex.i + 1) + " из 3, вопрос " + (ex.s + 1), 0) + (ex.s === 0 ? scene(c, "talk") : "") + '<div class="ask"><h2>' + T(c.t) + "</h2></div>" + head + '<div class="ask"><h2>' + T(q) + "</h2></div>" + body + '<div class="grow"></div><div class="foot"><button class="cta" disabled>Ответить</button></div>');
    var cta = $(".cta"); if (ex.s === 0) { bindScene(c); SND.voice(voiceOf(c, "l"), 0.35); SND.voice(voiceOf(c, "r"), 1.3); }
    on("[data-i]", function (el, i) { hap("select"); sel = i; each("[data-i]", function (x) { x.classList.toggle("on", x === el); }); cta.disabled = false; });
    cta.addEventListener("click", function () {
      if (sel < 0) return; hap("light"); if (sel === 0) ex.ok++; else ex.err.push({ c: c, q: q, a: o[0], y: o[sel], x: t ? t.x : ex.s === 0 ? c.oh[sel - 1] : c.w });
      if (++ex.s > 2) { ex.s = 0; ex.i++; } if (ex.i > 2) grade(); else ask();
    });
    bindBack();
  }
  function grade() {
    view = "grade"; var was = rank(), g = ex.ok === 9 ? 5 : ex.ok >= 7 ? 4 : ex.ok >= 5 ? 3 : 2; S.ex[ex.m] = Math.max(S.ex[ex.m] || 0, g);
    ex.err.forEach(function (e) { if (S.c[e.c.id] && inQ(e.c.id) < 0) S.q.push({ id: e.c.id, due: S.n + 1 }); });
    save(); var up = allClean() && rank() > was; hap(g > 3 ? "success" : "warning", null);
    draw(top("Экзамен", 0) + '<div class="page"><div class="row"><div class="grade">' + g + '</div><div style="padding-top:16px"><h1>' + { 5: "Optime!", 4: "Bene!", 3: "Satis", 2: "Пересдача" }[g] + "</h1><p>Верных ответов " + ex.ok + " из 9</p></div></div>" + (ex.err.length ? '<h2 class="sh">Ошибки</h2>' + ex.err.map(function (e) { return '<div class="err"><b>' + T(e.c.t) + ".</b> " + T(e.q) + "<br>Твой ответ: " + T(e.y) + ".<br>Верно: " + T(e.a) + ".<br>" + T(e.x) + "</div>"; }).join("") + (ex.err.some(function (e) { return S.c[e.c.id]; }) ? '<p class="err">Решённые дела с ошибками ушли в апелляции.</p>' : "") : "<p>Ни одной ошибки. Папиниан бы снял тогу.</p>") + '</div><div class="grow"></div><div class="foot"><button class="cta" data-n>' + (up ? "Тебя вызывают на форум" : "Ещё билет") + "</button>" + shareBtn() + '<button class="cta2" data-h>На главную</button></div>');
    SND.play(g > 3 ? "fan" : "meh", 0.05);
    var m = ex.m; on("[data-n]", function () { hap("medium"); if (up) rankUp(5); else run(m); }); on("[data-h]", go(home)); bindShare("Экзамен по римскому праву: " + g + "! Верно " + ex.ok + " из 9 🏛🦆"); bindBack();
  }

  // ---------- назад ----------
  function goBack() { hap("light"); if (gAt) { S.g[gAt.key] = 1; save(); guide(null); return; } if (view === "section") career(); else if (view === "run" || view === "grade") exam(); else home(); }
  function go(f, snd) { return function () { hap("light", snd); f(); }; }
  function bindBack() { on("[data-back]", goBack); on("[data-snd]", function () { SND.all(); hap("select"); paintSnd(); }); paintSnd(); }
  function back(v) { try { if (tg && tg.BackButton) tg.BackButton[v ? "show" : "hide"](); } catch (e) { /* старый клиент */ } }

  // ---------- Telegram ----------
  function shareBtn() { return tg && APP_LINK ? '<button class="cta2" data-share>Отправить MikleT</button>' : ""; }
  function bindShare(text) { on("[data-share]", function () { hap("light"); var u = "https://t.me/share/url?url=" + encodeURIComponent(APP_LINK) + "&text=" + encodeURIComponent(text); try { tg.openTelegramLink(u); } catch (e) { window.open(u, "_blank", "noopener"); } }); }
  // отклик на действие: вибрация и звук. snd заменяет обычный звук, null убирает
  var SOUND = { select: "tap", light: "tap", medium: "paper", heavy: "stamp", success: "ok", error: "bad", warning: "meh" };
  function hap(k, snd) { if (snd === undefined) snd = SOUND[k]; if (snd) SND.play(snd); try { if (!tg || !tg.HapticFeedback) return; if (k === "success" || k === "error" || k === "warning") tg.HapticFeedback.notificationOccurred(k); else if (k === "select") tg.HapticFeedback.selectionChanged(); else tg.HapticFeedback.impactOccurred(k || "light"); } catch (e) { /* не страшно */ } }
  function setWho(n) { who = String(n || "").trim().slice(0, 24); var el = view === "home" && $(".rank"); if (el) el.innerHTML = rankLine(); }
  function initTg() {
    var w = window.Telegram && window.Telegram.WebApp; if (!w) return; tg = w;
    try { w.ready(); w.expand(); } catch (e) { /* ok */ }
    try { if (w.isVersionAtLeast("6.1")) { w.setHeaderColor("#a32a1b"); w.setBackgroundColor("#a32a1b"); w.BackButton.onClick(goBack); } if (w.isVersionAtLeast("7.10")) w.setBottomBarColor("#a32a1b"); if (w.isVersionAtLeast("7.7")) w.disableVerticalSwipes(); } catch (e) { /* ok */ }
    try { if (w.isVersionAtLeast("8.0")) { w.onEvent("deactivated", function () { SND.sleep(true); }); w.onEvent("activated", function () { SND.sleep(false); }); } } catch (e) { /* ok */ }
    try { var u = w.initDataUnsafe && w.initDataUnsafe.user; if (u && u.first_name) setWho(u.first_name); } catch (e) { /* ok */ }
  }
  var p = null; try { p = new URLSearchParams(location.hash.slice(1)); } catch (e) { /* ok */ }
  try { var us = p && new URLSearchParams(p.get("tgWebAppData") || "").get("user"); if (us) setWho(JSON.parse(us).first_name); } catch (e) { /* ok */ }
  home();
  if (p && (p.get("tgWebAppData") || p.get("tgWebAppVersion"))) {
    var sc = document.createElement("script"); sc.src = "https://telegram.org/js/telegram-web-app.js"; sc.async = true; sc.onload = initTg; document.head.appendChild(sc);
  }
})();
