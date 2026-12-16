// 🧍 마이룸 PixelLab 그림 검사: node tests/pesk-av-pixel.test.cjs
// 마이룸에서 입을 수 있는 모든 옷이 그림(또는 색 입힌 비슷한 그림)과 짝이 있고, 그 그림 파일이 실제로 있는지 본다.
const test = require('node:test'), assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..');

function load() {
  const w = {}; w.window = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'avatar-sprites.js'), 'utf8'), w);
  try { vm.runInContext(fs.readFileSync(path.join(ROOT, 'avatar-extras.js'), 'utf8'), w); } catch (e) { /* 그림 함수(canvas) 없이도 목록은 등록됨 */ }
  const m = { exports: {} };
  new Function('module', 'window', fs.readFileSync(path.join(ROOT, 'shared/pesk-av-pixel.js'), 'utf8'))(m, w);
  return { w, P: m.exports };
}

test('입을 수 있는 옷은 모두 그림과 짝이 있다', () => {
  const { w, P } = load();
  const miss = [];
  for (const c of ['hair', 'top', 'bottom', 'shoes', 'hat', 'weapon'])
    for (const it of w.AV_MANIFEST[c] || []) if (!P.resolve(it.id)) miss.push(it.id);
  assert.deepStrictEqual(miss, []);
});

test('짝으로 쓰는 그림 파일이 모두 있다', () => {
  const { P } = load();
  const dir = path.join(ROOT, 'av-pixel');
  const need = ['_base'].concat(P.DRAWN, Object.values(P.ALIAS).map((a) => a[0]));
  const miss = [...new Set(need)].filter((id) => !fs.existsSync(path.join(dir, id + '.png')));
  assert.deepStrictEqual(miss, []);
});

test('파는 펫은 모두 PixelLab 펫 그림과 짝이 있고 파일이 있다', () => {
  const { w, P } = load();
  const pets = Array.from(w.AV_PETS || [], (i) => i.id);
  assert.ok(pets.length > 0);
  assert.deepStrictEqual(pets.filter((id) => !P.PET[id]), []);
  const miss = [...new Set(Object.values(P.PET).map((x) => x[0]))].filter((sp) => !fs.existsSync(path.join(ROOT, 'av-pixel', 'pet-' + sp + '.png')));
  assert.deepStrictEqual(miss, []);
});
