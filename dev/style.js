/* Проверка стиля текстов заданий и объяснений.
   Запуск из корня репозитория:
     node dev/style.js            все темы
     node dev/style.js phys 7     физика 7 класса
     node dev/style.js math 6     математика 6 класса
     node dev/style.js a-expr     одна тема по id (можно несколько)
   Ищет: запятые (кроме десятичных), длинное и среднее тире, «не только», слова сложных предложений
   (чем, который, если, когда, потому), двойные пробелы.
   Запятая в перечислении - это нормально. Каждую находку проверь глазами. */
const fs = require('fs'), path = require('path');
const ROOT = process.env.APP || path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(f => f !== 'ui.js');
files.forEach(f => require(path.join(ROOT, f)));
const M = globalThis.M;

const args = process.argv.slice(2);
let topics = M.TOPICS;
if (args[0] === 'math' || args[0] === 'phys') {
  topics = topics.filter(t => (t.subj || 'math') === args[0] && (!args[1] || String(t.grade) === args[1]));
} else if (args.length) {
  topics = args.map(id => M.topicById(id));
}

const texts = new Map();
function add(t, where) { if (typeof t === 'string' && !texts.has(t)) texts.set(t, where); }
const INT = ['football', 'games', 'animals', 'drawing', 'music', 'cooking', 'space', 'cars'];
topics.forEach(t => {
  const id = t.id;
  add(t.title, id + ' title');
  t.steps.forEach((s, si) => {
    add(s.title, id + ' title' + (si + 1));
    (s.text || []).forEach(x => add(x, id + ' text' + (si + 1)));
    (s.simple || []).forEach(x => add(x, id + ' simple' + (si + 1)));
    (s.walk ? s.walk() : []).forEach(m => { add(m.say, id + ' walk' + (si + 1)); if (m.ask) { add(m.ask.q, id + ' walk' + (si + 1)); m.ask.o.forEach(o => add(o, id + ' walk' + (si + 1))); } });
  });
  for (let step = 1; step <= 6; step++) {
    const gens = step === 6 ? t.deep : t.steps[step - 1].gens;
    for (let g = 0; g < gens.length; g++) for (let i = 0; i < 40; i++) {
      const q = M.makeQuestion(id, step, { interests: [INT[i % 8]] }, g, 1000 + i * 7919 + g);
      [q].concat(q.steps || []).forEach(s => {
        const w = id + ' s' + step + 'g' + g;
        add(s.prompt, w); add(s.solution, w + ' solution');
        (s.hints || []).forEach(h => add(h, w + ' hint'));
        (s.options || []).forEach(o => add(o, w + ' option'));
      });
    }
  }
});

const found = [];
for (const [t, w] of texts) {
  if (/,/.test(t.replace(/\d,\d/g, 'D'))) found.push(['ЗАПЯТАЯ', w, t]);
  if (/[—–]/.test(t)) found.push(['ТИРЕ', w, t]);
  if (/не только/i.test(t)) found.push(['НЕ ТОЛЬКО', w, t]);
  if (/(^|[^а-яё])(чем|если|когда|потому)(?![а-яё])|(^|[^а-яё])котор/i.test(t)) found.push(['СЛОЖНОЕ', w, t]);
  if (/\S\s\s\S/.test(t)) found.push(['ПРОБЕЛЫ', w, t]);
}
// одинаковые шаблоны с разными числами показываем один раз
const seen = new Set();
found.forEach(f => {
  const key = f[0] + f[2].replace(/−?\d+(,\d+)?/g, 'N');
  if (!seen.has(key)) { seen.add(key); console.log(f[0] + ' | ' + f[1] + ' | ' + f[2]); }
});
console.log('Тем: ' + topics.length + '. Текстов: ' + texts.size + '. Находок: ' + seen.size + '.');
process.exitCode = found.some(f => f[0] === 'ТИРЕ' || f[0] === 'НЕ ТОЛЬКО') ? 1 : 0;
