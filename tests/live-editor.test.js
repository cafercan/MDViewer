const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const pub = path.join(__dirname, '..', 'public');
const ctx = vm.createContext({ console, setTimeout, clearTimeout });
// Paket ve düzenleyici sayfa olmadan yüklenebilmeli
['vendor/codemirror/codemirror.min.js', 'live-editor.js'].forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(pub, f), 'utf8'), ctx, { filename: f });
});
const cells = (line) => Array.from(ctx.LiveEditor._cellRanges(line), ([a, b]) => line.slice(a, b).trim());

test('tablo satırı hücrelere bölünür', () => {
    assert.deepStrictEqual(cells('| a | **b** |'), ['a', '**b**']);
    assert.deepStrictEqual(cells('a | b'), ['a', 'b']);
});

test('kaçışlı dikey çizgi hücreyi bölmez', () => {
    assert.deepStrictEqual(cells('| b \\| c | 2 |'), ['b \\| c', '2']);
});

test('boş hücre yerini korur', () => {
    assert.deepStrictEqual(cells('| | x |'), ['', 'x']);
});

// --- gömülü görseller ----------------------------------------------------------------
vm.runInContext(fs.readFileSync(path.join(pub, 'embed-image.js'), 'utf8'), ctx, { filename: 'embed-image.js' });
const CM = ctx.CM;
const URL = 'data:image/png;base64,iVBORw0KGgoAAAA=';
const DOC = '# Not\n\nşema ![][img-1] burada\n\n[img-1]: ' + URL + '\n[img-2]: ' + URL + '\n';
const state = (text) => CM.EditorState.create({ doc: text, extensions: ctx.LiveEditor._extensions() });
const type = (st, at, insert) => st.update({ changes: { from: at, insert }, userEvent: 'input.type' }).state.doc.toString();

test('gömülü görsel tanımları kart olur, kullanılmayan işaretlenir', () => {
    const st = state(DOC);
    const f = ctx.LiveEditor._blocks(st);
    const defs = f.list.filter((b) => b.kind === 'imgdef');
    assert.deepStrictEqual([...defs.map((b) => b.id)], ['img-1', 'img-2']);
    assert.ok(defs.every((b) => b.open === false));
    const widgets = [];
    f.deco.between(0, st.doc.length, (a, b, d) => { widgets.push([d.spec.widget.id, d.spec.widget.used]); });
    assert.deepStrictEqual(widgets, [['img-1', true], ['img-2', false]]);
    assert.strictEqual(f.defs.get('img-1').data, true);
});

test('tanım satırına ve önündeki boş satıra yazılamaz', () => {
    const st = state(DOC);
    const def = DOC.indexOf('[img-1]:');
    assert.strictEqual(type(st, def + 3, 'x'), DOC);            // tanımın içi
    assert.strictEqual(type(st, def, 'x'), DOC);                // satır başı
    assert.strictEqual(type(st, def - 1, 'x'), DOC);            // önündeki boş satır
    assert.strictEqual(type(st, DOC.indexOf('\n[img-2]'), 'x'), DOC);   // tanım sonu
    // İçeriğin sonuna ve belgenin en sonuna yazılır
    assert.strictEqual(type(st, def - 2, '!'), DOC.slice(0, def - 2) + '!' + DOC.slice(def - 2));
    // Tanımların altına yazılan metin araya boş satır alır (başlık sanılmasın)
    assert.strictEqual(type(st, DOC.length, 'son'), DOC + '\nson');
});

test('geri alma ve görsel ekleme korumaya takılmaz', () => {
    const st = state(DOC);
    const def = DOC.indexOf('[img-1]:');
    const undo = st.update({ changes: { from: def - 1, to: DOC.length }, userEvent: 'undo' });
    assert.strictEqual(undo.state.doc.toString(), DOC.slice(0, def - 1));
    const r = ctx.EmbedImage.insertion(DOC, 7, 7, 'img-3', URL);
    const added = st.update({ changes: r.changes, filter: false }).state;
    assert.ok(added.doc.toString().endsWith('[img-3]: ' + URL + '\n'));
    assert.strictEqual(ctx.LiveEditor._blocks(added).list.filter((b) => b.kind === 'imgdef').length, 3);
});

test('belge tanımla bitiyorsa en sona yazılmaz', () => {
    const text = 'a\n\n[img-1]: ' + URL;
    assert.strictEqual(type(state(text), text.length, 'x'), text);
});

const imgdefs = (st) => ctx.LiveEditor._blocks(st).list.filter((b) => b.kind === 'imgdef');

test('son tanımın altına yazılan metin tanıma katılmaz', () => {
    const text = 'a\n\n[img-1]: ' + URL + '\n';
    const st = state(text);
    const end = imgdefs(st)[0].to;
    const out = st.update({ changes: { from: text.length, insert: '(not)' }, selection: { anchor: text.length + 5 }, userEvent: 'input.type' });
    assert.strictEqual(out.state.doc.toString(), text + '\n(not)');
    assert.strictEqual(out.state.selection.main.head, out.state.doc.length);
    assert.strictEqual(imgdefs(out.state)[0].to, end);
});

test('girintili tanım: blok satır başından, önündeki boş satır korunur', () => {
    const text = 'a\n\n  [img-1]: ' + URL + '\n';
    const st = state(text);
    assert.strictEqual(imgdefs(st)[0].from, 3);
    assert.strictEqual(type(st, 2, 'x'), text);
});

test('belge tanımla başlıyorsa başa yazılmaz', () => {
    const text = '[img-1]: ' + URL + '\n';
    assert.strictEqual(type(state(text), 0, 'x'), text);
    assert.strictEqual(type(state('\n' + text), 0, 'x'), '\n' + text);
});
