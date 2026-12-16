// Çalıştır: node --test tests/*.test.js
// public/embed-image.js: belgeye gömülü görsellerin metin işleri.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const E = require(path.join(__dirname, '..', 'public', 'embed-image.js'));

const URL1 = 'data:image/png;base64,iVBORw0KGgo=';
const URL2 = 'data:image/jpeg;base64,/9j/AAAA';

function apply(text, r) {
    // Değişiklikler özgün metnin konumlarına göre: sondan başa uygula.
    return r.changes.slice().sort((a, b) => b.from - a.from)
        .reduce((t, c) => t.slice(0, c.from) + c.insert + t.slice(c.to), text);
}

test('kimlik tarih ve saatten, varsa sonuna sayı eklenir', () => {
    const d = new Date(2026, 11, 16, 9, 5, 7);
    assert.equal(E.newId('', d), 'img-20261216-090507');
    assert.equal(E.newId('x ![][IMG-20261216-090507]', d), 'img-20261216-090507-2');
    assert.equal(E.newId('[img-20261216-090507] [img-20261216-090507-2]', d), 'img-20261216-090507-3');
});

test('ilk görsel: kendi paragrafında, tanım boş satırla sona', () => {
    const text = '# Başlık\n\nbir metin\n';
    const r = E.insertion(text, 10, 10, 'img-1', URL1);
    const out = apply(text, r);
    assert.equal(out, '# Başlık\n\n![][img-1]\n\nbir metin\n\n[img-1]: ' + URL1 + '\n');
    assert.equal(out.slice(r.cursor - 10, r.cursor), '![][img-1]');
});

test('dolu satırın altındaki boş satıra: araya boş satır girer', () => {
    const text = 'Şöyle:\n\nson\n';
    const out = apply(text, E.insertion(text, 7, 7, 'img-1', URL1));
    assert.equal(out, 'Şöyle:\n\n![][img-1]\n\nson\n\n[img-1]: ' + URL1 + '\n');
    // Snip akışı: satır sonunda Enter, sonra Ctrl+V (sonraki satır boş)
    const typed = 'Buraya:\n\n\nson\n';
    assert.equal(apply(typed, E.insertion(typed, 8, 8, 'img-1', URL1)),
        'Buraya:\n\n![][img-1]\n\nson\n\n[img-1]: ' + URL1 + '\n');
});

test('ikinci görselin tanımı öncekinin altına, arada boş satır yok', () => {
    const text = 'a\n\nb\n\n[img-1]: ' + URL1 + '\n';
    const out = apply(text, E.insertion(text, 1, 1, 'img-2', URL2));
    assert.equal(out, 'a\n\n![][img-2]\n\nb\n\n[img-1]: ' + URL1 + '\n[img-2]: ' + URL2 + '\n');
});

test('belge sonunda imleç: başvuru ile tanım arasında boş satır kalır', () => {
    const def = '\n\n[img-1]: ' + URL1 + '\n';
    assert.equal(apply('metin\n', E.insertion('metin\n', 6, 6, 'img-1', URL1)), 'metin\n\n![][img-1]' + def);
    assert.equal(apply('metin', E.insertion('metin', 5, 5, 'img-1', URL1)), 'metin\n\n![][img-1]' + def);
    assert.equal(apply('metin\n\n\n', E.insertion('metin\n\n\n', 8, 8, 'img-1', URL1)), 'metin\n\n\n![][img-1]' + def);
});

test('boş belge', () => {
    const out = apply('', E.insertion('', 0, 0, 'img-1', URL1));
    assert.equal(out, '![][img-1]\n\n[img-1]: ' + URL1 + '\n');
});

test('satır ortasında: yazı bölünür, seçili metnin yerine geçer', () => {
    const text = 'eski yazı burada\n';
    const out = apply(text, E.insertion(text, 5, 9, 'img-1', URL1));
    assert.equal(out, 'eski\n\n![][img-1]\n\nburada\n\n[img-1]: ' + URL1 + '\n');
});

test('tanım satırı tanınır', () => {
    assert.ok(E.isDataDef('[img-1]: ' + URL1));
    assert.ok(E.isDataDef('  [x]: <' + URL1 + '>'));
    assert.ok(!E.isDataDef('[x]: img/a.png'));
    assert.ok(!E.isDataDef('metin [x]: ' + URL1));
});

test('tür ve boyut', () => {
    assert.deepEqual(E.describe('data:image/png;base64,AAAA'), { type: 'PNG', bytes: 3 });
    assert.deepEqual(E.describe('data:image/jpeg;base64,AAA='), { type: 'JPG', bytes: 2 });
    assert.deepEqual(E.describe('data:image/svg+xml;base64,AA=='), { type: 'SVG', bytes: 1 });
    assert.equal(E.describe('img/a.png'), null);
    assert.equal(E.formatSize(512), '512 B');
    assert.equal(E.formatSize(250 * 1024), '250 KB');
    assert.equal(E.formatSize(3.5 * 1024 * 1024), '3.5 MB');
});

test('arama parçaları gömülü veriyi atlar', () => {
    const text = 'ab ![](' + URL1 + ') cd\n[i]: ' + URL2 + '\nef';
    const parts = E.textRanges(text).map(([a, b]) => text.slice(a, b));
    assert.deepEqual(parts, ['ab ![](', ') cd\n[i]: ', '\nef']);
    assert.deepEqual(E.textRanges('düz metin'), [[0, 9]]);
    assert.deepEqual(E.textRanges(''), []);
});

test('panoda metin varsa görsel alınmaz', () => {
    const file = { type: 'image/png' };
    const item = { kind: 'file', type: 'image/png', getAsFile: () => file };
    const board = (plain) => ({ getData: () => plain, items: [item], files: [] });
    assert.equal(E.clipboardImage(board('')), file);
    assert.equal(E.clipboardImage(board('hücre')), null);
    assert.equal(E.clipboardImage({ getData: () => '', items: [], files: [file] }), file);
    assert.equal(E.clipboardImage({ getData: () => '', items: [{ kind: 'string', type: 'text/html' }], files: [] }), null);
});

test('seçim tanımlara uzansa da tanımlar silinmez', () => {
    const text = 'abc ![][img-1] def\n\n[img-1]: ' + URL1 + '\n';
    const from = text.indexOf(' def');
    const out = apply(text, E.insertion(text, from, text.length, 'img-2', URL2));
    assert.equal(out, 'abc ![][img-1]\n\n![][img-2]\n\n[img-1]: ' + URL1 + '\n[img-2]: ' + URL2 + '\n');
});

test('tablo, alıntı ve liste bölünmez: görsel bloğun altına girer', () => {
    const table = '| a | b |\n|---|---|\n| 1 | 2 |\n\nson\n';
    const at = table.indexOf(' | 2 |');
    assert.equal(apply(table, E.insertion(table, at, at, 'img-1', URL1)),
        '| a | b |\n|---|---|\n| 1 | 2 |\n\n![][img-1]\n\nson\n\n[img-1]: ' + URL1 + '\n');
    const quote = '> alıntı burada devam\n';
    const q = quote.indexOf(' burada');
    assert.equal(apply(quote, E.insertion(quote, q, q, 'img-1', URL1)),
        '> alıntı burada devam\n\n![][img-1]\n\n[img-1]: ' + URL1 + '\n');
    const list = '- bir\n- iki\n\nson\n';
    assert.equal(apply(list, E.insertion(list, 3, 3, 'img-1', URL1)),
        '- bir\n- iki\n\n![][img-1]\n\nson\n\n[img-1]: ' + URL1 + '\n');
});
