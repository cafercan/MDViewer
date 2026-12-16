/**
 * Belgeye gömülü görseller: yapıştırılan ya da bırakılan görsel belgenin içinde
 * saklanır, ayrı dosya gerekmez.
 *
 * Metne kısa bir başvuru yazılır (`![][img-20261216-143201]`), görselin kendisi
 * belgenin sonuna başvuru tanımı olarak eklenir:
 *
 *     [img-20261216-143201]: data:image/png;base64,iVBORw0…
 *
 * Bu düz CommonMark'tır: başka Markdown araçları da görseli gösterir. Tanımlar
 * içerikten bir boş satırla ayrılır (paragrafa yapışan tanım tanım sayılmaz).
 *
 * Hem tarayıcıda (global EmbedImage) hem Node'da (module.exports) kullanılabilir.
 */
(function (root) {
    'use strict';

    /** Gömülebilecek en büyük görsel (bayt). Base64 ile belge ~1,33 katı büyür. */
    var MAX_BYTES = 10 * 1024 * 1024;

    var DATA_RUN = /data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=]*/gi;
    var DEF_LINE = /^ {0,3}\[[^\]\n]+\]:[ \t]*<?data:image\//i;

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    /** Belgede kullanılmayan yeni kimlik: img-YYYYMMDD-HHMMSS[-n]. */
    function newId(text, date) {
        var d = date || new Date();
        var base = 'img-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
            '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
        var lower = String(text).toLowerCase();       // başvuru adları harf duyarsız
        var id = base;
        for (var n = 2; lower.indexOf('[' + id + ']') !== -1; n++) id = base + '-' + n;
        return id;
    }

    function isDataDef(line) { return DEF_LINE.test(line); }

    /** Sondaki boşluklardan önceki son içerik konumu (düzenli ifade kullanmadan: büyük belge). */
    function contentEnd(text, end) {
        var e = end === undefined ? text.length : end;
        while (e > 0) {
            var c = text.charCodeAt(e - 1);
            if (c !== 10 && c !== 13 && c !== 32 && c !== 9) break;
            e--;
        }
        return e;
    }

    /** pos'un satırı [başı, sonu]. */
    function lineAt(text, pos) {
        var s = text.lastIndexOf('\n', pos - 1) + 1;
        var e = text.indexOf('\n', pos);
        return [s, e === -1 ? text.length : e];
    }

    /** Satırın başı: düzenli ifadeler megabaytlık tanım satırını taramasın. */
    function lineHead(text, line) { return text.slice(line[0], Math.min(line[1], line[0] + 200)); }

    function isBlank(text, line) { return !lineHead(text, line).trim(); }

    /**
     * [from, to] aralığındaki ilk gömülü tanım satırından önceki son içerik
     * konumu; aralıkta tanım yoksa -1.
     */
    function firstDefIn(text, from, to) {
        for (var line = lineAt(text, from); ; line = lineAt(text, line[1] + 1)) {
            if (isDataDef(lineHead(text, line))) return contentEnd(text, line[0]);
            if (line[1] + 1 >= to || line[1] >= text.length) return -1;   // sonraki satır seçimde değil
        }
    }

    var QUOTE = /^ {0,3}>/;
    var LIST = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
    var TABLE_RULE = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

    /** Boş satırlarla ayrılan bloğun satırları (gömülü tanımlar hariç). */
    function blockLines(text, pos) {
        var lines = [];
        var first = lineAt(text, pos);
        if (isBlank(text, first)) return lines;
        for (var up = first; up[0] > 0;) {
            var prev = lineAt(text, up[0] - 1);
            if (isBlank(text, prev) || isDataDef(lineHead(text, prev))) break;
            lines.unshift(prev);
            up = prev;
        }
        lines.push(first);
        for (var down = first; down[1] < text.length;) {
            var next = lineAt(text, down[1] + 1);
            if (isBlank(text, next) || isDataDef(lineHead(text, next))) break;
            lines.push(next);
            down = next;
        }
        return lines;
    }

    /** pos tablo, alıntı (bilgi kutusu dahil) ya da liste içinde mi? */
    function inContainer(text, pos) {
        var heads = blockLines(text, pos).map(function (l) { return lineHead(text, l); });
        return heads.some(function (h) {
            return QUOTE.test(h) || LIST.test(h) || (h.indexOf('|') !== -1 && TABLE_RULE.test(h) && h.indexOf('-') !== -1);
        });
    }

    /** pos'un bloğunun son satırının sonu. */
    function blockEnd(text, pos) {
        var lines = blockLines(text, pos);
        return lines.length ? lines[lines.length - 1][1] : pos;
    }

    /** Belgenin sonuna eklenecek tanım metni (ayırıcı boş satır dahil). */
    function tail(text, def) {
        var e = contentEnd(text);
        if (e === 0) return def + '\n';
        var lastLine = text.slice(text.lastIndexOf('\n', e - 1) + 1, e);
        var trailing = text.slice(e).split('\n').length - 1;    // sondaki satır sonu sayısı
        var want = isDataDef(lastLine) ? 1 : 2;                  // tanımlar alt alta; içerikle arada boş satır
        var sep = '';
        for (var i = trailing; i < want; i++) sep += '\n';
        return sep + def + '\n';
    }

    /**
     * Görseli imlece ekleyen değişiklik.
     * @param {string} text     belgenin tamamı
     * @param {number} from     seçim başı
     * @param {number} to       seçim sonu (seçili metnin yerine geçer)
     * @param {string} id       newId() ile
     * @param {string} dataUrl  data:image/…;base64,…
     * @returns {{changes: Array<{from:number,to:number,insert:string}>, cursor:number}}
     */
    function insertion(text, from, to, id, dataUrl) {
        var def = '[' + id + ']: ' + dataUrl;
        // Seçim gömülü tanımlara uzanıyorsa tanımlar silinmez: seçim ilk tanımdan önceki içerikte biter.
        var stop = firstDefIn(text, from, to);
        if (stop !== -1) {
            to = Math.max(from, stop);
            from = Math.min(from, to);
        }
        // Tablo, alıntı ya da liste bölünmez: görsel bloğun altına girer, seçim yerinde kalır.
        if (inContainer(text, from)) from = to = blockEnd(text, to);
        // Görsel kendi paragrafında durur: satırdaki yazı bölünür, komşu satırla arada boş satır kalır.
        var lineStart = text.lastIndexOf('\n', from - 1) + 1;
        var lineEnd = text.indexOf('\n', to);
        if (lineEnd === -1) lineEnd = text.length;
        var before = text.slice(lineStart, from);
        var after = text.slice(to, lineEnd);
        var pre = '';
        var post = '';
        if (before.trim()) {
            from = lineStart + before.replace(/[ \t]+$/, '').length;
            pre = '\n\n';
        } else if (lineStart > 0 && text.slice(text.lastIndexOf('\n', lineStart - 2) + 1, lineStart - 1).trim()) {
            pre = '\n';                                   // önceki satır dolu
        }
        if (after.trim()) {
            to += after.length - after.replace(/^[ \t]+/, '').length;
            post = '\n\n';
        } else if (lineEnd < text.length && text.slice(lineEnd + 1, (text.indexOf('\n', lineEnd + 1) + 1 || text.length + 1) - 1).trim()) {
            post = '\n';                                  // sonraki satır dolu
        }
        var ref = pre + '![][' + id + ']';
        if (to >= contentEnd(text)) {
            // İmleç belgenin sonunda: başvuru ile tanım arasındaki boş satır yeni metne göre kurulur.
            var head = text.slice(0, from) + ref;
            return { changes: [{ from: from, to: text.length, insert: ref + tail(head, def) }], cursor: from + ref.length };
        }
        return {
            changes: [{ from: from, to: to, insert: ref + post }, { from: text.length, to: text.length, insert: tail(text, def) }],
            cursor: from + ref.length
        };
    }

    /** data: adresinin türü ve bayt sayısı. */
    function describe(url) {
        return describeParts(url.slice(0, 64), url.length, url.slice(-2));
    }

    /**
     * describe() adresin tamamını kopyalamadan: baştan bir parça, toplam
     * uzunluk ve son iki karakter yeter (düzenleyici büyük satırı kesmesin).
     */
    function describeParts(head, length, end) {
        var m = /^data:image\/([a-z0-9.+-]+);base64,/i.exec(head);
        if (!m) return null;
        var b64 = length - m[0].length;
        var padding = end.charAt(end.length - 1) === '=' ? (end.charAt(end.length - 2) === '=' ? 2 : 1) : 0;
        var kind = m[1].toLowerCase().replace(/\+xml$/, '');
        return { type: kind === 'jpeg' ? 'JPG' : kind.toUpperCase(), bytes: Math.max(0, Math.floor(b64 * 3 / 4) - padding) };
    }

    function formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
        return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    }

    /**
     * Metnin gömülü görsel verisi dışında kalan parçaları: [[başı, sonu], …].
     * Aramalar base64'ün içinde rastgele eşleşme bulmasın diye.
     */
    function textRanges(text) {
        var out = [];
        var at = 0;
        DATA_RUN.lastIndex = 0;
        for (var m = DATA_RUN.exec(text); m; m = DATA_RUN.exec(text)) {
            if (m.index > at) out.push([at, m.index]);
            at = m.index + m[0].length;
            if (!m[0].length) DATA_RUN.lastIndex++;
        }
        if (at < text.length) out.push([at, text.length]);
        return out;
    }

    /** Panodaki görsel dosyası; metin de varsa (ör. tablo kopyası) metin yeğlenir. */
    function clipboardImage(data) {
        if (!data) return null;
        var plain = data.getData ? data.getData('text/plain') : '';
        if (plain && plain.trim()) return null;
        var items = data.items || [];
        for (var i = 0; i < items.length; i++) {
            if (items[i].kind === 'file' && /^image\//.test(items[i].type)) return items[i].getAsFile();
        }
        var files = data.files || [];
        for (var j = 0; j < files.length; j++) if (/^image\//.test(files[j].type)) return files[j];
        return null;
    }

    /** Görsel dosyasını data: adresine çevirir. */
    function readFile(file) {
        return new Promise(function (resolve, reject) {
            var r = new root.FileReader();
            r.onload = function () { resolve(String(r.result)); };
            r.onerror = function () { reject(r.error); };
            r.readAsDataURL(file);
        });
    }

    var api = {
        MAX_BYTES: MAX_BYTES,
        newId: newId, insertion: insertion, isDataDef: isDataDef,
        describe: describe, describeParts: describeParts, formatSize: formatSize, textRanges: textRanges,
        clipboardImage: clipboardImage, readFile: readFile
    };

    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.EmbedImage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
