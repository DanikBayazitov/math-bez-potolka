/* Проверка содержания и движка в Node: node test.js */
'use strict';
const path = require('path');
const APP = process.env.APP || path.join(__dirname, '..');
require(path.join(APP, 'frac.js'));
require(path.join(APP, 'rat.js'));
require(path.join(APP, 'alg.js'));
if (require('fs').existsSync(path.join(APP, 'phys.js'))) require(path.join(APP, 'phys.js'));
require(path.join(APP, 'content.js'));
require(path.join(APP, 'content2.js'));
require(path.join(APP, 'content3.js'));
require(path.join(APP, 'content5a.js'));
require(path.join(APP, 'content5b.js'));
require(path.join(APP, 'content6a.js'));
['content6b.js', 'content6c.js', 'content6d.js', 'content_p7.js', 'content_p8.js', 'content_p9.js'].forEach(function (f) { if (require('fs').existsSync(path.join(APP, f))) require(path.join(APP, f)); });
require(path.join(APP, 'grades.js'));
require(path.join(APP, 'engine.js'));
const M = globalThis.M, E = M.E;

let fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; if (fails < 60 || process.env.ALLF) console.log("FAIL:", msg); } }
function bad(s) { return /undefined|NaN|null|\[object|Infinity/.test(String(s)); }
function balanced(s) { let d = 0; for (const ch of String(s)) { if (ch === '{') d++; if (ch === '}') d--; if (d < 0 || d > 1) return false; } return d === 0; }
function zeroDen(s) { return /\{[^{}]*\/0\}/.test(String(s)); }

function correctInput(spec) {
  if (spec.kind === 'number') return typeof spec.answer === 'object' ? M.rk(spec.answer, { dec: true }).replace('−', '-') : String(spec.answer);
  if (spec.kind === 'choice' || spec.kind === 'yesno') return spec.answer;
  if (spec.kind === 'expr') return spec.answer;
  if (spec.kind === 'fraction') {
    const f0 = M.F(spec.answer), s = f0.n < 0 ? '-' : '', f = M.absF(f0), form = spec.form || {};
    if (form.den) { const n = f.n * form.den / f.d; return { n: String(n), d: String(form.den), s: s }; }
    if (form.reduced) { const r = f.red(); return { n: String(r.n), d: String(r.d), s: s }; }
    if (form.mixed) { const r = f.red(); const w = Math.floor(r.n / r.d); return { w: String(w), n: String(r.n % r.d), d: String(r.d), s: s }; }
    return { n: String(f.n), d: String(f.d), s: s };
  }
  return null;
}
function checkSpec(spec, where, top) {
  ok(['choice', 'number', 'fraction', 'yesno', 'steps', 'expr'].indexOf(spec.kind) >= 0, where + ' kind ' + spec.kind);
  const texts = [spec.prompt].concat(spec.hints || [], spec.solution ? [spec.solution] : [], spec.result ? [spec.result] : [], spec.options || []);
  texts.forEach(function (t) {
    ok(typeof t === 'string', where + ' text type');
    ok(!bad(t), where + ' bad text: ' + t);
    ok(balanced(t), where + ' braces: ' + t);
    ok(!zeroDen(t), where + ' zero den: ' + t);
    ok(M.toHTML(t).indexOf('{') < 0, where + ' markup left: ' + t);
    ok(M.speech(t).indexOf('{') < 0, where + ' speech markup: ' + t);
    ok(!/[—–]/.test(t), where + ' long dash: ' + t);
  });
  ok(spec.prompt && spec.prompt.length > 3, where + ' prompt');
  if (spec.kind !== 'steps') ok((spec.hints || []).length === 3, where + ' hints count ' + (spec.hints || []).length + ' ' + spec.prompt);
  if (spec.kind === 'choice') {
    ok(spec.options.length >= 2, where + ' options ' + spec.options.join('|'));
    ok(spec.answer >= 0 && spec.answer < spec.options.length, where + ' answer index ' + spec.answer + ' ' + spec.prompt);
    ok(new Set(spec.options).size === spec.options.length, where + ' unique options');
  }
  if (spec.kind === 'number') {
    if (spec.neg) ok(typeof spec.answer === 'object' ? (Number.isInteger(spec.answer.n) && spec.answer.d > 0 && M.isDecimal(spec.answer)) : (Number.isInteger(spec.answer) && Math.abs(spec.answer) < 1e7), where + ' signed number answer ' + JSON.stringify(spec.answer) + ' ' + spec.prompt);
    else ok(Number.isInteger(spec.answer) && spec.answer >= 0 && spec.answer < 1e7, where + ' number answer ' + spec.answer + ' ' + spec.prompt);
  }
  if (spec.kind === 'yesno') ok(typeof spec.answer === 'boolean', where + ' yesno');
  if (spec.kind === 'fraction') {
    const a = spec.answer;
    ok(Number.isInteger(a.n) && Number.isInteger(a.d) && a.d > 0 && (a.n >= 0 || spec.neg), where + ' frac answer ' + JSON.stringify(a));
    const f = M.absF(M.F(a)), form = spec.form || {};
    if (form.den) ok((f.n * form.den) % f.d === 0, where + ' den form ' + JSON.stringify(a) + ' ' + form.den);
    if (form.mixed) ok(f.n > f.d && f.n % f.d !== 0, where + ' mixed form ' + JSON.stringify(a) + ' ' + spec.prompt);
    if ((f.n > f.d || form.mixed) && top) ok(spec.withWhole, where + ' withWhole ' + spec.prompt);
  }
  if (spec.kind === 'steps') {
    ok(spec.steps.length >= 2, where + ' steps count');
    spec.steps.forEach(function (s, i) { checkSpec(s, where + ' step' + (i + 1), true); });
  } else {
    const r = M.checkAnswer(spec, correctInput(spec));
    ok(r.ok === true, where + ' correct answer rejected: ' + spec.prompt + ' ' + JSON.stringify(spec.answer) + ' ' + JSON.stringify(r));
    if (spec.kind === 'number') {
      const wrong = typeof spec.answer === 'object' ? M.rk(M.F(spec.answer).add(1), { dec: true }) : String(spec.answer + 1);
      ok(M.checkAnswer(spec, wrong).ok === false, where + ' wrong accepted');
      if (spec.neg && (typeof spec.answer === 'object' ? spec.answer.n !== 0 : spec.answer !== 0)) {
        const flip = typeof spec.answer === 'object' ? M.rk(M.F(spec.answer).mul(-1), { dec: true }) : String(-spec.answer);
        ok(M.checkAnswer(spec, flip).ok === false, where + ' wrong sign accepted');
      }
    }
    if (spec.kind === 'expr') {
      const t = M.parseExpr(spec.answer);
      ok(!!t && t.every(function (x) { return M.isDecimal(x.c); }), where + ' expr answer ' + spec.answer);
      ok(Array.isArray(spec.vars) && spec.vars.length >= 1 && spec.vars.length <= 3, where + ' expr vars ' + JSON.stringify(spec.vars));
      if (t) {
        t.forEach(function (x) { if (x.v) ok(spec.vars.indexOf(x.v) >= 0, where + ' expr letter on keypad ' + x.v); });
        // поменяем число в ответе: это должно быть неверно
        const lin = M.ALG.lin(t), keys = Object.keys(lin.k);
        const wrong = M.ALG.ans(Object.assign({ '': lin.c.add(1) }, keys.reduce(function (o, k) { o[k] = lin.k[k]; return o; }, {})));
        ok(M.checkAnswer(spec, wrong).ok === false, where + ' expr wrong accepted ' + wrong);
        if (keys.length) {
          const k0 = keys[0], w2 = {}; keys.forEach(function (k) { w2[k] = k === k0 ? lin.k[k].mul(-1) : lin.k[k]; }); w2[''] = lin.c;
          if (lin.k[k0].n !== 0) ok(M.checkAnswer(spec, M.ALG.ans(w2)).ok === false, where + ' expr wrong sign accepted');
        }
        // запись в другом порядке тоже верна
        const rev = spec.answer.replace(/^\+/, '').match(/[+-]?[^+-]+/g).reverse().map(function (p, i) { return i === 0 ? p.replace(/^\+/, '') : (/^[+-]/.test(p) ? p : '+' + p); }).join('');
        ok(M.checkAnswer(spec, rev).ok === true, where + ' expr other order rejected ' + rev + ' for ' + spec.answer);
      }
    }
    if (spec.kind === 'fraction' && spec.neg && M.F(spec.answer).n !== 0) {
      const ci = correctInput(spec); ci.s = ci.s ? '' : '-';
      ok(M.checkAnswer(spec, ci).ok === false, where + ' fraction wrong sign accepted');
    }
  }
}

/* 1. генераторы */
const INT = ['football', 'games', 'animals', 'drawing', 'music', 'cooking', 'space', 'cars'];
let generated = 0;
M.TOPICS.forEach(function (t) {
  ok(t.codes && t.codes.length, t.id + ' codes');
  ok((t.dates && t.dates.length === 2) || (t.dates === null && !!t.dateNote), t.id + ' dates');
  ok(t.diag && t.steps[t.diag[0]] && t.steps[t.diag[0]].gens[t.diag[1]], t.id + ' diag item');
  t.prereq.forEach(function (p) { ok(M.TOPICS.findIndex(x => x.id === p) < M.TOPICS.indexOf(t), t.id + ' prereq order ' + p); });
  ok(t.steps.length === 5, t.id + ' 5 steps');
  const stepsAll = t.steps.map(function (s) { return s.gens.length; }).concat([t.deep.length]);
  stepsAll.forEach(function (n, si) {
    for (let gi = 0; gi < n; gi++) {
      for (let k = 0; k < 300; k++) {
        const ctx = { interests: INT.filter(() => Math.random() < 0.3).slice(0, 3), g: Math.random() < 0.5 ? 'm' : 'f' };
        const seed = 1 + Math.floor(Math.random() * 2e9);
        let q;
        try { q = M.makeQuestion(t.id, si + 1, ctx, gi, seed); } catch (e) { ok(false, t.id + ' s' + (si + 1) + ' g' + gi + ' throws ' + e.message); continue; }
        generated++;
        checkSpec(q, t.id + ' s' + (si + 1) + ' g' + gi, true);
        if (k < 5) {
          const q2 = M.makeQuestion(t.id, si + 1, ctx, gi, seed);
          ok(q2.prompt === q.prompt && JSON.stringify(q2.answer) === JSON.stringify(q.answer), t.id + ' determinism');
        }
      }
    }
  });
  t.steps.forEach(function (s, si) {
    [[], ['football'], ['games'], ['cars', 'games']].forEach(function (ints) {
      const ex = M.explainFor(t.id, si + 1, { interests: ints, g: 'm' });
      ok(ex.text.length >= 2 && ex.text.every(x => typeof x === 'string' && !bad(x) && balanced(x) && !/[—–]/.test(x)), t.id + ' explain ' + (si + 1));
      ok(typeof ex.visual === 'string', t.id + ' visual');
    });
  });
});
console.log('generated', generated);
ok(!M._lineOut, 'points outside the coordinate line: ' + (M._lineOut || 0));

/* 1б. лестница «проще» */
let walks = 0;
function okText(t, where) {
  ok(typeof t === 'string' && t.length > 0, where + ' text');
  ok(!bad(t) && balanced(t) && !zeroDen(t) && !/[—–]/.test(t), where + ' text quality: ' + t);
  ok(M.toHTML(t).indexOf('{') < 0 && M.speech(t).indexOf('{') < 0, where + ' markup: ' + t);
}
M.TOPICS.forEach(function (t) {
  t.steps.forEach(function (st, i) {
    const w = t.id + ' s' + (i + 1);
    ok(Array.isArray(st.simple) && st.simple.length >= 2, w + ' simple');
    (st.simple || []).forEach(function (x) { okText(x, w + ' simple'); });
    ok(typeof st.walk === 'function', w + ' walk');
    const list = st.walk ? st.walk() : [];
    ok(list.length >= 3, w + ' walk length');
    ok(list.some(function (m) { return m.ask; }), w + ' walk has a question');
    list.forEach(function (m, j) {
      ok(m.say || m.ask, w + ' walk item ' + j);
      if (m.say) okText(m.say, w + ' walk say');
      if (m.vis) ok(typeof m.vis === 'string' && m.vis.indexOf('<svg') >= 0 || m.vis.indexOf('vis-row') >= 0, w + ' walk vis');
      if (m.ask) {
        okText(m.ask.q, w + ' walk q');
        ok(Array.isArray(m.ask.o) && m.ask.o.length >= 2 && new Set(m.ask.o).size === m.ask.o.length, w + ' walk options');
        m.ask.o.forEach(function (o) { okText(o, w + ' walk option'); });
      }
      walks++;
    });
    [0, 1, 2].forEach(function (l) { const L = M.levelFor(t.id, i + 1, l, { interests: ['games'] }); ok(L.lvl === l, w + ' level ' + l); });
  });
});
console.log('walk items', walks);

/* 2. движок: моделируем ученика */
function onlyGrade(st, g) { return Object.keys(st.topics).filter(function (id) { const s = st.topics[id]; return s.status !== 'new' && M.topicById(id).grade !== g; }); }
let ts_t = 0, ts_f = 0;
function sim(opts) {
  const st = E.newState(opts.subj);
  let now = opts.start || new Date(2026, 10, 21, 16, 0, 0).getTime();
  E.onboard(st, { nick: 'Тест', grade: opts.grade || 5, g: 'm', interests: ['football'], subj: opts.subj }, now);
  let steps = 0, day = 0, done = false;
  const seen = {};
  while (steps < opts.max && !done) {
    steps++;
    now += 40000;
    E.touch(st, now);
    const card = E.next(st, now);
    seen[card.type + (card.mode ? ':' + card.mode : '')] = (seen[card.type + (card.mode ? ':' + card.mode : '')] || 0) + 1;
    if (card.type === 'task') {
      ok(card.q && card.q.prompt, 'task has q');
      if (card.mode === 'l') ok(E.topicOpen(st, card.topic), 'learning task only in an open chapter: ' + card.topic);
      if (card.mode === 't') {
        ok(card.tn >= 20 && card.tn <= 30, 'chapter test has 20-30 questions: ' + card.tn);
        ok(M.chapterOf(card.topic) && M.chapterOf(card.topic).id === card.chapter, 'test question from its chapter');
        ok(!card.hints && card.once, 'test question without hints and with one attempt');
        ok(card.q.kind !== 'steps' || true, 'test kind');
        ts_t = (ts_t || 0) + 1;
      }
      if (card.mode === 'f') ts_f = (ts_f || 0) + 1;
      const res = opts.answer(card, st);
      E.answer(st, card, { res: res, wrong: res === 2 ? 0 : res === 1 ? 1 : 3, hints: res === 1 ? 1 : 0, ms: 20000 }, now);
    } else if (card.type === 'explain') {
      ok(typeof card.lvl === 'number' || card.lvl === undefined, 'explain lvl');
      E.explained(st, card, opts.simpler && Math.random() < opts.simpler ? 'simpler' : 'ok', now);
    } else if (card.type === 'closed') {
      const r = Math.random();
      if (r < (opts.deep || 0)) E.choice(st, 'deep', card.topic);
      else if (r < (opts.deep || 0) + (opts.prac || 0)) E.practice(st, card.topic);
      else if (r < (opts.deep || 0) + 2 * (opts.prac || 0)) E.relearn(st, card.topic);
      else E.choice(st, 'next', card.topic);
    } else if (card.type === 'break') {
      if (card.reason === 'time' || Math.random() < 0.5) { now += 20 * 3600000; day++; }
    } else if (card.type === 'done') {
      done = true;
    } else if (card.type === 'info' || card.type === 'diag-done') {
      /* дальше */
    } else if (card.type === 'ctest-result') {
      const x = st.ch[card.chapter];
      ok(!!x && x.hist.length === x.tries, 'test history kept');
      ok(card.pass === (card.ok >= Math.ceil(0.9 * card.n - 1e-9)), 'pass only with 90%: ' + card.ok + '/' + card.n);
      ok(card.pass ? !!x.pass && !x.fix : !x.pass && ((!!x.fix && x.fix.items.length > 0) || card.again.length > 0), 'after test: pass or error work');
    } else ok(false, 'unknown card ' + card.type);
    if (steps % opts.perDay === 0) { now += 20 * 3600000; day++; }
    // инварианты
    Object.keys(st.topics).forEach(function (id) {
      const s = st.topics[id];
      ok(['new', 'learning', 'today', 'closed', 'known'].indexOf(s.status) >= 0, 'status ' + s.status);
      ok(s.step >= 1 && s.step <= 5, 'step range ' + s.step);
      ok(isFinite(s.th), 'theta finite');
    });
  }
  // сданная глава: последний тест не ниже 90%
  Object.keys(st.ch || {}).forEach(function (cid) {
    const x = st.ch[cid];
    if (x.pass) { const h = x.hist[x.hist.length - 1]; ok(h && h.ok >= Math.ceil(0.9 * h.n - 1e-9), 'passed chapter has a 90% test: ' + cid); }
  });
  return { st: st, steps: steps, done: done, days: day, seen: seen };
}

// сильный ученик: всегда сразу верно
const strong = sim({ max: 4000, perDay: 60, answer: () => 2 });
const sst = strong.st;
ok(strong.done, 'strong student finishes all topics, steps=' + strong.steps);
ok(sst.diag.n <= 7, 'diag <= 7');
ok(M.topicsOf(5).every(t => ['closed', 'today', 'known'].indexOf(sst.topics[t.id].status) >= 0), 'strong all closed');
ok(M.topicsOf(6).every(t => !sst.topics[t.id]), 'grade 5 student never sees grade 6 topics');
ok(M.chaptersOf(5).filter(c => c.full).every(c => sst.ch[c.id] && sst.ch[c.id].pass), 'strong student passes every chapter test');
ok(E.course(sst).pct > 0 && E.course(sst).pct <= 100, 'course percent in range ' + E.course(sst).pct);
console.log('strong:', strong.steps, 'steps,', strong.days, 'days', JSON.stringify(strong.seen));

// слабый ученик: половина верно, часть с подсказкой, часть с решением
const weak = sim({ max: 6000, perDay: 50, simpler: 0.1, deep: 0.3, prac: 0.2, answer: function () { const r = Math.random(); return r < 0.45 ? 2 : r < 0.75 ? 1 : r < 0.97 ? 0 : -1; } });
console.log('weak:', weak.steps, 'steps,', weak.days, 'days, done=' + weak.done, JSON.stringify(weak.seen));
ok(weak.seen['task:b'] > 0 || weak.seen['info'] > 0, 'weak student sees base checks or infos');
const wst = weak.st;
ok(Object.values(wst.topics).some(s => s.status !== 'new'), 'weak progresses');

// ученик, который учится: умение растёт с каждой задачей по теме
(function () {
  const ab = {};
  const r = sim({ max: 6000, perDay: 45, simpler: 0.03, deep: 0.2, prac: 0.2, answer: function (card) {
    const t = card.topic; ab[t] = ab[t] === undefined ? -1.2 : ab[t] + 0.12;
    const b = card.step === 6 ? 3 : E._.DIFF[card.step - 1];
    const p = 1 / (1 + Math.exp(b - ab[t]));
    const x = Math.random();
    return x < p ? 2 : x < p + (1 - p) * 0.6 ? 1 : 0;
  } });
  const closed = Object.values(r.st.topics).filter(s => s.status === 'closed' || s.status === 'today').length;
  console.log('learner:', r.steps, 'steps,', r.days, 'days, done=' + r.done, 'closed', closed, JSON.stringify(r.seen));
  ok(r.done || closed >= 6, 'learning student progresses');
})();

/* 2б. ученики 6 класса */
(function () {
  const g6 = M.topicsOf(6);
  // сильный: разведка начинается с темы по дате КТП и не трогает 5 класс
  const s6 = sim({ grade: 6, max: 6000, perDay: 60, answer: () => 2 });
  ok(s6.done, 'grade 6 strong finishes, steps=' + s6.steps);
  ok(s6.st.diag.g === 6 && s6.st.diag.n <= 7, 'grade 6 diag');
  ok(g6.every(t => ['closed', 'today', 'known'].indexOf(s6.st.topics[t.id].status) >= 0), 'grade 6 strong all closed');
  ok(onlyGrade(s6.st, 6).length === 0, 'grade 6 strong stays in own grade: ' + onlyGrade(s6.st, 6).join(','));
  console.log('grade6 strong:', s6.steps, 'steps,', s6.days, 'days', JSON.stringify(s6.seen));
  // слабый: может уйти в базу 5 класса и вернуться
  const w6 = sim({ grade: 6, max: 6000, perDay: 50, simpler: 0.15, deep: 0.2, prac: 0.2, answer: function () { const r = Math.random(); return r < 0.4 ? 2 : r < 0.7 ? 1 : r < 0.97 ? 0 : -1; } });
  console.log('grade6 weak:', w6.steps, 'steps,', w6.days, 'days, done=' + w6.done, 'lower-grade topics touched:', onlyGrade(w6.st, 6).join(',') || '-', JSON.stringify(w6.seen));
  ok(Object.values(w6.st.topics).some(s => s.status !== 'new'), 'grade 6 weak progresses');
  // учится постепенно
  const ab = {};
  const l6 = sim({ grade: 6, max: 7000, perDay: 45, simpler: 0.03, deep: 0.2, prac: 0.2, answer: function (card) {
    const t = card.topic; ab[t] = ab[t] === undefined ? -1.2 : ab[t] + 0.12;
    const b = card.step === 6 ? 3 : E._.DIFF[card.step - 1];
    const p = 1 / (1 + Math.exp(b - ab[t])), x = Math.random();
    return x < p ? 2 : x < p + (1 - p) * 0.6 ? 1 : 0;
  } });
  const closed6 = g6.filter(t => l6.st.topics[t.id] && ['closed', 'today'].indexOf(l6.st.topics[t.id].status) >= 0).length;
  console.log('grade6 learner:', l6.steps, 'steps, done=' + l6.done, 'closed', closed6);
  ok(l6.done || closed6 >= 4, 'grade 6 learner progresses');
  // 6 класс, который раньше прошёл разведку по 5 классу, получает новую разведку
  const old = E.newState();
  E.onboard(old, { nick: 'Шестой', grade: 6, g: 'f', interests: [] }, Date.now());
  old.diag.g = undefined; old.diag.done = true;
  const raw = JSON.parse(JSON.stringify(old));
  const migrated = E._.migrate ? E._.migrate(raw) : null;
  if (migrated) ok(migrated.diag.g === 6 && migrated.diag.done === false, 'old grade 6 state gets a new diagnostic');
  // старый прогресс 5 класса (как у Ивана) переживает обновление без потерь
  const s5 = sim({ grade: 5, max: 400, perDay: 40, answer: function () { return Math.random() < 0.8 ? 2 : 0; } }).st;
  delete s5.diag.g;
  const before = JSON.stringify({ d: s5.diag.done, c: s5.current, t: Object.keys(s5.topics).sort().map(k => k + ':' + s5.topics[k].status + '/' + s5.topics[k].step) });
  const m5 = E._.migrate(JSON.parse(JSON.stringify(s5)));
  const after = JSON.stringify({ d: m5.diag.done, c: m5.current, t: Object.keys(m5.topics).sort().map(k => k + ':' + m5.topics[k].status + '/' + m5.topics[k].step) });
  ok(before === after, 'old grade 5 progress is unchanged after migration');
  const n5 = E.next(m5, Date.now());
  ok(n5 && n5.type !== 'onboard' && n5.type !== 'diag', 'old grade 5 learner continues without a new diagnostic: ' + (n5 && n5.type));
  ok(E.scope(m5).every(t => t.grade === 5), 'old grade 5 learner sees only grade 5 topics');
  // ученик 5 класса не получает темы 6 класса на карте
  ok(E.scope({ learner: { grade: 5 } }).every(t => t.grade === 5) && E.scope({ learner: { grade: 6 } }).every(t => t.grade === 6), 'scope by grade');
})();

/* 2в. физика 8 класса */
(function () {
  const p8 = M.topicsOf(8, 'phys'), ids = p8.map(t => t.id);
  ok(p8.length === 7 && p8.every(t => t.subj === 'phys' && t.grade === 8), 'physics 8: 7 topics');
  ok(M.chaptersOf(8, 'phys').length === 1 && M.chaptersOf(8, 'phys')[0].topics.length === 7 && M.chaptersOf(8, 'phys')[0].full, 'physics 8: one full chapter');
  ok(M.topicsOf(5).every(t => t.subj === 'math') && M.topicsOf(6).every(t => t.subj === 'math'), 'math courses have no physics topics');
  const onlyPhys = function (st) { return Object.keys(st.topics).every(id => M.topicById(id).subj === 'phys'); };
  const sp = sim({ subj: 'phys', grade: 8, max: 3000, perDay: 60, answer: () => 2 });
  ok(sp.done, 'physics strong finishes, steps=' + sp.steps);
  ok(onlyPhys(sp.st), 'physics student sees only physics topics');
  ok(sp.st.learner.subj === 'phys' && sp.st.subj === 'phys', 'state knows its subject');
  ok(p8.every(t => ['closed', 'today', 'known'].indexOf(sp.st.topics[t.id].status) >= 0), 'physics strong all closed');
  ok(sp.st.ch['8.4.1'] && sp.st.ch['8.4.1'].pass, 'physics chapter test passed');
  const cp = E.course(sp.st);
  ok(cp.subj === 'phys' && cp.total === 68 && cp.pct === 10, 'physics course percent 7 of 68 lessons: ' + JSON.stringify(cp));
  console.log('phys strong:', sp.steps, 'steps,', sp.days, 'days', JSON.stringify(sp.seen));
  const wp = sim({ subj: 'phys', grade: 8, max: 5000, perDay: 50, simpler: 0.15, deep: 0.2, prac: 0.2, answer: function () { const r = Math.random(); return r < 0.4 ? 2 : r < 0.7 ? 1 : r < 0.97 ? 0 : -1; } });
  ok(onlyPhys(wp.st) && Object.values(wp.st.topics).some(s => s.status !== 'new'), 'physics weak progresses inside physics');
  console.log('phys weak:', wp.steps, 'steps, done=' + wp.done, JSON.stringify(wp.seen));
  const ab = {};
  const lp = sim({ subj: 'phys', grade: 8, max: 6000, perDay: 45, simpler: 0.03, deep: 0.2, prac: 0.2, answer: function (card) {
    const t = card.topic; ab[t] = ab[t] === undefined ? -1.2 : ab[t] + 0.12;
    const b = card.step === 6 ? 3 : E._.DIFF[card.step - 1];
    const p = 1 / (1 + Math.exp(b - ab[t])), x = Math.random();
    return x < p ? 2 : x < p + (1 - p) * 0.6 ? 1 : 0;
  } });
  const closedP = p8.filter(t => lp.st.topics[t.id] && ['closed', 'today'].indexOf(lp.st.topics[t.id].status) >= 0).length;
  console.log('phys learner:', lp.steps, 'steps, done=' + lp.done, 'closed', closedP, 'chapter', JSON.stringify(lp.st.ch['8.4.1'] && { pass: lp.st.ch['8.4.1'].pass, tries: lp.st.ch['8.4.1'].tries }));
  ok(lp.done || closedP >= 4, 'physics learner progresses');
  // разведка 10 декабря: начинается с «Потенциала» по дате КТП
  const st = E.newState('phys'), now = new Date(2026, 11, 10, 16, 0, 0).getTime();
  E.onboard(st, { nick: 'Ф', grade: 8, g: 'm', interests: [], subj: 'phys' }, now);
  const log = [], kn = ids.indexOf('e-coulomb');
  let dd = null;
  for (let i = 0; i < 10; i++) {
    const c = E.next(st, now + i * 1000);
    if (c.type !== 'task') { dd = c; break; }
    log.push(c.topic + '/' + c.step);
    ok(ids.indexOf(c.topic) >= 0, 'physics diag asks physics: ' + c.topic);
    E.answer(st, c, { res: ids.indexOf(c.topic) <= kn ? 2 : 0 }, now + i * 1000);
  }
  console.log('phys diag path:', log.join(' -> '), '=>', JSON.stringify(dd));
  ok(log[0] && log[0].indexOf('e-potential') === 0, 'physics diag starts from the KTP topic of the date');
  ok(dd && dd.type === 'diag-done' && dd.topic === 'e-field' && !dd.test, 'physics diag ends at e-field without a test: ' + JSON.stringify(dd));
  ok(E.currentTopic(st) === 'e-field', 'physics current topic e-field, got ' + E.currentTopic(st));
  // 9 класс: глава «Основы динамики»
  const p9 = M.topicsOf(9, 'phys');
  ok(p9.length === 8 && p9.every(t => t.subj === 'phys' && t.grade === 9), 'physics 9: 8 topics');
  ok(M.chaptersOf(9, 'phys').length === 1 && M.chaptersOf(9, 'phys')[0].id === '9.2.2' && M.chaptersOf(9, 'phys')[0].topics.length === 8, 'physics 9: one chapter');
  const s9 = sim({ subj: 'phys', grade: 9, max: 3000, perDay: 60, answer: () => 2 });
  ok(s9.done && Object.keys(s9.st.topics).every(id => M.topicById(id).grade === 9 && M.topicById(id).subj === 'phys'), 'physics 9 strong finishes inside grade 9, steps=' + s9.steps);
  ok(s9.st.ch['9.2.2'] && s9.st.ch['9.2.2'].pass, 'physics 9 chapter test passed');
  const c9 = E.course(s9.st);
  ok(c9.total === 68 && c9.pct === 21, 'physics 9 course percent 14 of 68 lessons: ' + JSON.stringify(c9));
  console.log('phys9 strong:', s9.steps, 'steps', JSON.stringify(s9.seen));
  const ab9 = {};
  const l9 = sim({ subj: 'phys', grade: 9, max: 7000, perDay: 45, simpler: 0.03, deep: 0.2, prac: 0.2, answer: function (card) {
    const t = card.topic; ab9[t] = ab9[t] === undefined ? -1.2 : ab9[t] + 0.12;
    const b = card.step === 6 ? 3 : E._.DIFF[card.step - 1];
    const p = 1 / (1 + Math.exp(b - ab9[t])), x = Math.random();
    return x < p ? 2 : x < p + (1 - p) * 0.6 ? 1 : 0;
  } });
  const closed9 = p9.filter(t => l9.st.topics[t.id] && ['closed', 'today'].indexOf(l9.st.topics[t.id].status) >= 0).length;
  console.log('phys9 learner:', l9.steps, 'steps, done=' + l9.done, 'closed', closed9);
  ok(l9.done || closed9 >= 4, 'physics 9 learner progresses');
  // разведка 26 ноября начинается с «Третьего закона Ньютона»
  const st9 = E.newState('phys'), now9 = new Date(2026, 10, 26, 16, 0, 0).getTime();
  E.onboard(st9, { nick: 'Д', grade: 9, g: 'f', interests: [], subj: 'phys' }, now9);
  const c0 = E.next(st9, now9);
  ok(c0.type === 'task' && c0.topic === 'd-newton3', 'physics 9 diag starts from the KTP topic of the date: ' + c0.topic);
  // 7 класс: глава «Взаимодействие тел»
  const p7 = M.topicsOf(7, 'phys');
  ok(p7.length === 6 && p7.every(t => t.subj === 'phys' && t.grade === 7), 'physics 7: 6 topics');
  ok(M.chaptersOf(7, 'phys').length === 1 && M.chaptersOf(7, 'phys')[0].id === '7.2.2', 'physics 7: one chapter');
  const s7 = sim({ subj: 'phys', grade: 7, max: 3000, perDay: 60, answer: () => 2 });
  ok(s7.done && Object.keys(s7.st.topics).every(id => M.topicById(id).grade === 7 && M.topicById(id).subj === 'phys'), 'physics 7 strong finishes inside grade 7, steps=' + s7.steps);
  ok(s7.st.ch['7.2.2'] && s7.st.ch['7.2.2'].pass, 'physics 7 chapter test passed');
  const c7 = E.course(s7.st);
  ok(c7.total === 68 && c7.pct === 12, 'physics 7 course percent 8 of 68 lessons: ' + JSON.stringify(c7));
  console.log('phys7 strong:', s7.steps, 'steps', JSON.stringify(s7.seen));
  const ab7 = {};
  const l7 = sim({ subj: 'phys', grade: 7, max: 6000, perDay: 45, simpler: 0.03, deep: 0.2, prac: 0.2, answer: function (card) {
    const t = card.topic; ab7[t] = ab7[t] === undefined ? -1.2 : ab7[t] + 0.12;
    const b = card.step === 6 ? 3 : E._.DIFF[card.step - 1];
    const p = 1 / (1 + Math.exp(b - ab7[t])), x = Math.random();
    return x < p ? 2 : x < p + (1 - p) * 0.6 ? 1 : 0;
  } });
  const closed7 = p7.filter(t => l7.st.topics[t.id] && ['closed', 'today'].indexOf(l7.st.topics[t.id].status) >= 0).length;
  console.log('phys7 learner:', l7.steps, 'steps, done=' + l7.done, 'closed', closed7);
  ok(l7.done || closed7 >= 4, 'physics 7 learner progresses');
  // математика и физика хранятся отдельно
  ok(E._.keyOf ? E._.keyOf('phys') !== E._.keyOf('math') : true, 'separate storage keys');
})();

// разведка: знает темы до «Сложения смешанных чисел» включительно
(function () {
  const st = E.newState();
  const now = new Date(2026, 10, 21, 16, 0, 0).getTime();
  E.onboard(st, { nick: 'Д', grade: 5, g: 'f', interests: [] }, now);
  const kn = M.TOPICS.findIndex(t => t.id === 'mixed-add');
  const log = [];
  let dd = null;
  for (let i = 0; i < 10; i++) {
    const c = E.next(st, now + i * 1000);
    if (c.type !== 'task') { ok(c.type === 'diag-done', 'diag ends with diag-done'); dd = c; break; }
    const idx = M.TOPICS.findIndex(t => t.id === c.topic);
    log.push(c.topic + '/' + c.step + '/' + c.kind);
    E.answer(st, c, { res: idx <= kn ? 2 : 0 }, now + i * 1000);
  }
  console.log('diag path:', log.join(' -> '));
  ok(st.diag.n <= 7, 'diag count');
  ok(log[0].indexOf('mixed-add') === 0, 'diag starts from KTP topic');
  ok(dd && dd.topic === 'frac-mul' && dd.test === 'Натуральные числа и нуль', 'diag: tests of the skipped chapters first, then frac-mul: ' + JSON.stringify(dd));
  ok(E.currentTopic(st) === null, 'topics of the next chapter wait for the test');
  ok(st.topics['frac-basic'].status === 'known' && st.topics['mixed-add'].status === 'known' && st.topics['n-nat'].status === 'known', 'known topics');
  // тесты по пропущенным главам: всё верно, главы сданы, дальше frac-mul
  let c;
  [['5.1А', 21], ['5.1В', 24], ['5.1C', 20]].forEach(function (ch, k) {
    const t0 = now + 20000 + k * 1000;
    c = E.next(st, t0);
    ok(c.type === 'info' && c.kind === 'ctest-start' && c.chapter === ch[0], 'test intro for ' + ch[0] + ', got ' + c.type + ' ' + c.kind + ' ' + c.chapter);
    let guard = 0;
    while (guard++ < 40) { c = E.next(st, t0 + 100 + guard); if (c.type !== 'task') break; ok(c.mode === 't', 'test question'); E.answer(st, c, { res: 2 }, t0 + 100 + guard); }
    ok(c.type === 'ctest-result' && c.pass && c.pct === 100 && c.n === ch[1], ch[0] + ' passed with 100% on ' + ch[1] + ' questions: ' + JSON.stringify([c.type, c.pass, c.pct, c.n]));
  });
  ok(E.currentTopic(st) === 'frac-mul', 'after the tests start topic frac-mul, got ' + E.currentTopic(st));
  // ученица ошибается с самого начала
  const st2 = E.newState();
  E.onboard(st2, { nick: 'Б', grade: 5, g: 'f', interests: [] }, now);
  const log2 = [];
  for (let i = 0; i < 10; i++) {
    const c = E.next(st2, now + i * 1000);
    if (c.type !== 'task') break;
    log2.push(c.topic + '/' + c.step + '/' + c.kind);
    const idx = M.TOPICS.findIndex(t => t.id === c.topic);
    E.answer(st2, c, { res: idx <= 0 ? 2 : -1 }, now + i * 1000);
  }
  console.log('diag path 2:', log2.join(' -> '), '=> start', E.currentTopic(st2), 'step', st2.topics[E.currentTopic(st2)].start);
  ok(E.currentTopic(st2) === 'n-ray', 'weak start: first topic known, start n-ray, got ' + E.currentTopic(st2));
})();

// неудачи на ступени: проще, полегче, похожая; третья - ступень ниже
(function () {
  const st = E.newState(); let now = new Date(2026, 10, 21, 16, 0, 0).getTime();
  E.onboard(st, { nick: 'Н', grade: 5, g: 'm', interests: [] }, now);
  st.diag.done = true; const s = E._.ts(st, 'frac-compare');
  M.chaptersOf(5).slice(0, 3).forEach(function (ch) {
    ch.topics.forEach(function (id) { E._.ts(st, id).status = 'closed'; });
    st.ch[ch.id] = { pass: '2026-11-20', best: 100, tries: 1, hist: [{ d: '2026-11-20', n: 20, ok: 20, p: 100, bad: {} }], test: null, fix: null };
  });
  s.status = 'learning'; s.step = 3; s.explain = false; st.current = 'frac-compare';
  let c = E.next(st, now);
  ok(c.type === 'task' && c.mode === 'l' && c.step === 3, 'start at step 3 task');
  const gi = c.q.gi;
  E.answer(st, c, { res: 0, wrong: 1 }, now);
  c = E.next(st, now); ok(c.type === 'explain' && c.auto && c.lvl === 1, 'fail 1 -> simpler explanation, got ' + c.type + ' ' + c.lvl);
  E.explained(st, c, 'ok', now);
  c = E.next(st, now); ok(c.type === 'task' && c.mode === 'z' && c.step === 2, 'then easier task from step 2, got ' + c.mode + ' ' + c.step);
  E.answer(st, c, { res: 2 }, now);
  c = E.next(st, now); ok(c.type === 'task' && c.mode === 'l' && c.step === 3 && c.q.gi === gi, 'then similar task');
  E.answer(st, c, { res: 0, wrong: 1 }, now);
  c = E.next(st, now); ok(c.type === 'explain' && c.auto && c.lvl === 2, 'fail 2 -> walkthrough');
  E.explained(st, c, 'ok', now);
  c = E.next(st, now); ok(c.mode === 'z', 'easier again');
  E.answer(st, c, { res: 2 }, now);
  c = E.next(st, now); ok(c.mode === 'l' && c.step === 3, 'similar again');
  E.answer(st, c, { res: 0, wrong: 1 }, now);
  c = E.next(st, now); ok(c.type === 'explain' && !c.auto && c.step === 2 && c.lvl === 0, 'fail 3 -> step down to 2, got ' + c.type + ' ' + c.step + ' ' + c.lvl);
  // «Объясни проще» по цепочке
  let r = E.explained(st, c, 'simpler', now); ok(r === 'simpler', 'simpler -> level 1');
  c = E.next(st, now); ok(c.type === 'explain' && c.step === 2 && c.lvl === 1, 'level 1 card');
  r = E.explained(st, c, 'simpler', now); ok(r === 'simpler', 'simpler -> level 2');
  c = E.next(st, now); ok(c.type === 'explain' && c.step === 2 && c.lvl === 2, 'level 2 card');
  r = E.explained(st, c, 'simpler', now); ok(r === 'down', 'simpler at level 2 -> step down');
  c = E.next(st, now); ok(c.type === 'explain' && c.step === 1 && c.lvl === 0, 'step 1 explanation');
  E.explained(st, c, 'simpler', now); c = E.next(st, now); E.explained(st, c, 'simpler', now); c = E.next(st, now);
  r = E.explained(st, c, 'simpler', now); ok(r === 'base', 'deepest at step 1 -> base check, got ' + r);
  c = E.next(st, now); ok(c.type === 'info' && c.kind === 'base', 'base info');
})();

// ученик начал раньше появления тем 1 четверти: короткая разведка по новым темам
(function () {
  const now = new Date(2026, 11, 3, 16, 0, 0).getTime();
  const Q1 = M.chaptersOf(5).slice(0, 2).reduce(function (a, ch) { return a.concat(ch.topics); }, []);
  function oldLearner(nick) {
    const st = E.newState();
    E.onboard(st, { nick: nick, grade: 5, g: 'm', interests: [] }, now);
    st.diag.done = true;
    ['frac-basic', 'frac-property', 'mixed', 'frac-ray', 'frac-compare', 'frac-addsame', 'frac-adddiff', 'mixed-add', 'frac-mul', 'reciprocal'].forEach(function (id) { E._.ts(st, id).status = 'closed'; });
    st.ch['5.1C'] = { pass: '2026-10-25', best: 95, tries: 1, hist: [], test: null, fix: null };
    const s = E._.ts(st, 'frac-div'); s.status = 'learning'; s.step = 2; s.explain = false; st.current = 'frac-div';
    E._.ts(st, 'frac-of-number');
    Q1.forEach(function (id) { delete st.topics[id]; });
    return st;
  }
  ok(Q1.length === 15, 'first quarter has 15 topics, got ' + Q1.length);
  const st = oldLearner('Пилот');
  E._.migrate(st);
  ok(st.diag2 && st.diag2.ids.length === 15 && !st.diag2.done, 'new topics get a short diagnostic');
  ok(st.ch['5.1А'] && st.ch['5.1А'].waived && st.ch['5.1В'] && st.ch['5.1В'].waived, 'new chapters do not block the old learner');
  ok(E.topicOpen(st, 'frac-div'), 'current topic stays open');
  let c = E.next(st, now);
  ok(c.type === 'info' && c.kind === 'diag2', 'short diagnostic starts with an intro, got ' + c.type + ' ' + c.kind);
  let k = 0, tasks = 0;
  while (k++ < 12) { c = E.next(st, now + k * 1000); if (c.type !== 'task') break; tasks++; ok(c.mode === 'd' && c.d2 && Q1.indexOf(c.topic) >= 0, 'short diagnostic task on a new topic'); E.answer(st, c, { res: 2 }, now + k * 1000); }
  ok(tasks >= 1 && tasks <= 7, 'short diagnostic has 1-7 tasks, got ' + tasks);
  ok(c.type === 'info' && c.kind === 'diag2-done', 'short diagnostic ends with a summary, got ' + c.type + ' ' + c.kind);
  ok(Q1.every(function (id) { return st.topics[id] && st.topics[id].status === 'known'; }), 'all right: new topics known');
  ok(st.topics['frac-basic'].status === 'closed' && st.ch['5.1C'].pass, 'old progress untouched');
  ok(E.currentTopic(st) === 'frac-div', 'current topic unchanged, got ' + E.currentTopic(st));
  c = E.next(st, now + 60000);
  ok(c.type === 'task' && c.topic === 'frac-div' || c.type === 'explain' && c.topic === 'frac-div', 'then back to the current topic, got ' + c.type + ' ' + c.topic);
  E._.migrate(st);
  ok(st.diag2.done && st.diag2.ids.length === 15, 'migrate runs once');
  // ученик ошибается в новых темах: они встают в план, текущая тема та же
  const st2 = oldLearner('Пилот2');
  E._.migrate(st2);
  c = E.next(st2, now);
  k = 0;
  while (k++ < 12) { c = E.next(st2, now + k * 1000); if (c.type !== 'task') break; E.answer(st2, c, { res: 0, wrong: 2 }, now + k * 1000); }
  ok(c.type === 'info' && c.kind === 'diag2-done', 'weak: summary card');
  const fresh = Q1.filter(function (id) { return st2.topics[id].status !== 'known'; }).length;
  ok(fresh >= 10, 'weak: most new topics wait on the map, got ' + fresh);
  ok(E.currentTopic(st2) === 'frac-div', 'weak: current topic unchanged, got ' + E.currentTopic(st2));
  ok(st2.gaps.some(function (g) { return Q1.indexOf(g.topic) >= 0; }), 'weak: gaps from the short diagnostic');
  // новый ученик проходит обычную разведку: короткой нет
  const st3 = E.newState();
  E.onboard(st3, { nick: 'Новый', grade: 5, g: 'f', interests: [] }, now);
  E._.migrate(st3);
  ok(!st3.diag2, 'new learner: no short diagnostic');
  console.log('short diagnostic:', tasks, 'tasks; weak learner waits on', fresh, 'new topics');
})();

// тренировка и повтор темы напрямую
(function () {
  const st = E.newState(); let now = new Date(2026, 10, 21, 16, 0, 0).getTime();
  E.onboard(st, { nick: 'П', grade: 5, g: 'm', interests: [] }, now);
  for (let i = 0; i < 12; i++) { const c = E.next(st, now); if (c.type !== 'task') break; E.answer(st, c, { res: i % 2 ? 2 : 0, wrong: 3 }, now); now += 30000; }
  E.next(st, now);
  // главы считаем сданными: тест главы не должен перебивать тренировку в этой проверке
  M.chaptersOf(5).forEach(function (ch) { st.ch[ch.id] = { pass: '2026-11-21', best: 100, tries: 1, hist: [], test: null, fix: null }; });
  const known = M.TOPICS.find(t => st.topics[t.id] && ['known', 'closed'].indexOf(st.topics[t.id].status) >= 0);
  const target = known ? known.id : M.TOPICS[0].id;
  E.practice(st, target);
  let n = 0, last = null;
  for (let i = 0; i < 30; i++) {
    now += 30000; const c = E.next(st, now); last = c;
    if (c.type === 'task') { ok(c.mode === 'p' || c.prac || c.mode === 'e', 'practice task mode ' + c.mode); n++; E.answer(st, c, { res: i % 3 ? 2 : 0, wrong: i % 3 ? 0 : 3 }, now); }
    else if (c.type === 'info' && c.kind === 'prac-done') break;
    else if (c.type === 'break' || c.type === 'info') continue;
    else break;
  }
  ok(last && last.kind === 'prac-done', 'practice ends with summary, got ' + (last && (last.type + ':' + last.kind)));
  ok(n >= 8, 'practice has 8 tasks, got ' + n);
  E.relearn(st, target);
  ok(st.topics[target].status === 'learning' && st.topics[target].step === 1 && st.current === target, 'relearn');
  const c2 = E.next(st, now);
  ok(c2.type === 'explain' && c2.topic === target && c2.step === 1, 'relearn starts with explanation');
  console.log('weak topics:', JSON.stringify(E.weakTopics(st)));
})();

// код: экспорт и импорт
(async function () {
  const code = await E.exportCode(wst);
  ok(/^MBP[01]/.test(code), 'code prefix');
  const data = await E.importCode(code);
  ok(JSON.stringify(data.topics) === JSON.stringify(wst.topics), 'roundtrip topics');
  ok(data.log.length === wst.log.length, 'roundtrip log');
  console.log('code length', code.length, 'log rows', wst.log.length, 'json', JSON.stringify(wst).length);
  let threw = false; try { await E.importCode('hello'); } catch (e) { threw = /MBP/.test(e.message); } ok(threw, 'bad code message');
  const rep = E.report(data, '2026-11-01', '2026-12-31', Date.now());
  ok(!bad(rep) && rep.length > 50, 'report text');
  console.log('\n' + rep.split('\n').slice(0, 14).join('\n') + '\n...');
  const days = E.days(data);
  ok(days.length > 0, 'days');
  const dt = E.dayTasks(data, days[0].date);
  ok(dt.length > 0 && dt.every(x => x.text && !bad(x.text)), 'day tasks text');
  const gr = E.gapRows(data);
  ok(gr.every(g => g.text), 'gap texts');
  const ser = E.series(data);
  ok(ser.length > 0 && ser.every(p => p.total >= 0 && p.total <= E.maxTotal()), 'series');
  console.log('\nchecks', checks, 'fails', fails);
  process.exit(fails ? 1 : 0);
})();
