(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['redam-no.js']='20261467';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// redam-no.js — 리담 번호 · 책자 — 번호 매기기 · 견본 자리 · 책자 · 다시 매기기 · 서버와 합치기 · 옛 색 보관 · 롤 한 번 고치기
//  정리 4단계(12-09): data.js에서 줄을 그대로 옮겨 옴(내용은 안 바뀜). 자료 · 상담 상태(FABRIC_DB · rooms …)는 data.js.
// ==============================================================
// ==============================================================
// 리담 번호 (223번, 11-12 사장님): 원단 갈래 한 글자 + 원단 세 자리 + 색 번호. 예) C014-2
//  한 번 붙으면 안 바뀜(책자가 바뀌어도 · 단종돼도 · 지워도), 쓴 번호는 다시 안 씀. 같은 원단 묶음은 번호 하나
//  번호 저장소는 원단·색과 따로 — 팩 불러오기·되돌리기가 덮어쓰지 않음(팩과는 합치기만)
// ==============================================================
// 갈래 표: 새 갈래는 맨 아래에 한 줄. 한 번 쓴 글자는 바꾸거나 다시 쓰지 않음 (B는 11-12 첫 결정에만 있고 안 씀)
const REDAM_NO_KINDS = [
    { k: 'C', name: '겉지', test: f => !redamIsBlind(f) && f.categoryType === '겉지' },
    { k: 'S', name: '속지', test: f => !redamIsBlind(f) && f.categoryType === '속지' },
    { k: 'K', name: '콤비', test: f => blindKind(f) === 'combi' },
    { k: 'R', name: '롤', test: f => blindKind(f) === 'roll' },
    { k: 'W', name: '우드', test: f => blindKind(f) === 'wood' },
    { k: 'A', name: '알루미늄', test: f => blindKind(f) === 'alu' },
    { k: 'P', name: '프린트', test: f => blindKind(f) === 'print' }
];
const REDAM_NO_KEY = 'redam_numbers_v1';
const REDAM_COLOR_ARCHIVE_KEY = 'redam_colors_archive_v1';
// 옛 이름으로 남은 색 (원단 줄이 없음, 11-12 사장님: 지우지 말고 보관으로)
const REDAM_OLD_COLOR_KEYS = ['보브_보브', '울피치A', '울피치B', '보브_암막1', '보브_암막2', '보브_암막3', '보브_암막4', '보브_암막5', '보브_암막6', '보브_암막7', '보브_암막8', '보브_암막9', '보브_암막10', '보브_암막11'];
let __redamNo = null;
let __redamNoHold = false;      // 팩을 불러오는 동안은 번호를 매기지 않음 (색과 원단이 따로 바뀌는 사이)
let __shelfIdx = null;          // 315번: 책자 자리 찾기 색인 (리담 번호 저장소를 저장할 때마다 비움)
// 225번: 린넨룩 블라인드 — 블라인드는 이름·영문 이름에 린넨/LINEN이 있으면 (지금 콤비 린넨 · 롤 린넨 · 롤 린넨 암막, 모두 폴리 린넨룩)
function blindLinenLook(f) { return redamIsBlind(f) && /린넨|linen/i.test(String((f && f.name) || '') + ' ' + String((f && f.engName) || '')); }
function redamIsBlind(f) { return !!f && (f.categoryType === '블라인드' || f.calcType === 'hebe' || !!blindKind(f)); }
function redamKindOf(f) { const r = f ? REDAM_NO_KINDS.find(x => x.test(f)) : null; return r ? r.k : null; }
function redamNoClean(s) {
    s = (s && typeof s === 'object') ? s : {};
    const obj = v => (v && typeof v === 'object') ? v : {};
    return { v: 1, next: obj(s.next), fab: obj(s.fab), nums: obj(s.nums), books: obj(s.books), nextBook: Number(s.nextBook) || 0, pages: obj(s.pages), bookShelf: obj(s.bookShelf), gen: Number(s.gen) || 0, renum: (s.renum && typeof s.renum === 'object') ? s.renum : null };      // 315번: bookShelf = 책자 자리 · 316번: gen = 다시 매긴 판, renum = 다시 매긴 기록(옛 번호 · 대응표)
}
function redamNoStore() {
    if (__redamNo) return __redamNo;
    let s = null;
    try { s = JSON.parse(RedamStore.get(REDAM_NO_KEY) || 'null'); } catch (e) { s = null; }
    __redamNo = redamNoClean(s);
    return __redamNo;
}
function saveRedamNoStore() {
    __shelfIdx = null;      // 315번: 책자 자리 색인을 다시 만들게
    try { RedamStore.set(REDAM_NO_KEY, JSON.stringify(redamNoStore())); } catch (e) { console.warn('리담 번호 저장 실패', e); }
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}
function redamBookLabel(i) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; return i < 26 ? A[i] : A[Math.floor(i / 26) - 1] + A[i % 26]; }
function redamColorKey(name) { return normalizeColorName(name); }
// 번호 매기기: 색이 하나라도 있는 원단(숨김 포함, 실물 샘플 빼고). 이미 있는 번호는 절대 안 건드림. 매긴 개수를 돌려줌
function assignRedamNumbers() {
    if (__redamNoHold || typeof FABRIC_DB === 'undefined' || !Array.isArray(FABRIC_DB)) return 0;
    const s = redamNoStore();
    let changed = 0, repOf = {};
    try { repOf = fabricTwinReps() || {}; } catch (e) { repOf = {}; }
    const isRep = f => !repOf[f.id] || repOf[f.id] === f.id;
    const order = FABRIC_DB.filter(f => f && !f.sampleOnly);
    order.sort((a, b) => (isRep(a) ? 0 : 1) - (isRep(b) ? 0 : 1));      // 묶음의 대표 먼저 (나머지는 대표 번호를 따름)
    order.forEach(f => {
        if (s.fab[f.id] || !getFabricColors(f.id).length) return;
        const rep = repOf[f.id];
        if (rep && rep !== f.id && s.fab[rep]) { s.fab[f.id] = s.fab[rep]; changed++; return; }
        const k = redamKindOf(f);
        if (!k) return;      // 갈래를 모르는 원단은 번호 없음 (직원 화면에 '갈래 모름')
        const n = Math.max(1, Number(s.next[k]) || 1);
        const no = k + String(n).padStart(3, '0');
        s.next[k] = n + 1; s.fab[f.id] = no;
        if (!s.nums[no]) s.nums[no] = { cols: {}, nextCol: 1 };
        changed++;
    });
    // 색 번호: 처음엔 밝은 색부터, 그 뒤 새 색은 다음 번호 (책자 색 번호는 안 씀)
    Object.keys(s.fab).forEach(id => {
        const no = s.fab[id];
        const rec = s.nums[no] || (s.nums[no] = { cols: {}, nextCol: 1 });
        rec.cols = rec.cols || {};
        const fresh = getFabricColors(id).filter(c => c && redamColorKey(c.name) && rec.cols[redamColorKey(c.name)] == null);
        if (!fresh.length) return;
        const L = c => (typeof c.light === 'number' ? c.light : -1);
        fresh.sort((a, b) => (L(b) - L(a)) || colorSort(a, b));
        fresh.forEach(c => {
            const n = Math.max(1, Number(rec.nextCol) || 1);
            rec.cols[redamColorKey(c.name)] = n; rec.nextCol = n + 1; changed++;
        });
    });
    // 견본 책자 이름 A·B·C…: 번호 붙은 원단의 책자가 처음 나온 순서
    FABRIC_DB.forEach(f => {
        if (!f || !s.fab[f.id]) return;
        const b = String(f.book || '').trim();
        if (!b || s.books[b]) return;
        s.books[b] = redamBookLabel(s.nextBook); s.nextBook++; changed++;
    });
    if (changed) saveRedamNoStore();
    return changed;
}
// 원단·색의 리담 번호. 색 번호가 없으면 원단 번호만(C014), 번호가 없으면 ''
function redamNo(fabricId, colorName) {
    if (!fabricId) return '';
    const s = redamNoStore(), no = s.fab[fabricId];
    if (!no) return '';
    const rec = s.nums[no], k = redamColorKey(colorName);
    const n = (k && rec && rec.cols) ? rec.cols[k] : null;
    return n ? `${no}-${n}` : no;
}
// 견본 자리 (직원 화면만, 312번 · 결정 #446): 실제 견본 묶음의 자리 글자 + 쪽. 예) "A · 12쪽"
//  묶음 · 자리 글자는 리담 서버 '견본 묶음' 표에서 저절로(팩 sampleBooks → redam_sample_books_v1). 글자가 아직 없으면 묶음 이름("삼보 블라인드 · 12쪽")
//  묶음 찾기: 원단 sampleBook(따로 적은 묶음) → 그 책자 이름을 가진 묶음(appBooks) → 이름이 같은 묶음 → 없으면 책자 이름 그대로 (서버 #넣기 묶음찾기와 같은 차례)
//  쪽: 이 원단 제 색의 page(책자 입력 '쪽'에서 옴, 빌려 온 색은 안 씀) → 없으면 옛 손 값(redamNo.pages — 지우지 않고 읽기만) → 없으면 쪽 없이
//  옛 '앱이 붙인 책자 글자'(redamNo.books)는 더 안 보여 줌(값은 그대로 둠 — 저장 꼴 안 바뀜)
function redamSampleBooks() {
    try { const v = JSON.parse(RedamStore.get('redam_sample_books_v1') || 'null'); return Array.isArray(v) ? v.filter(b => b && typeof b.name === 'string') : []; } catch (e) { return []; }
}
function redamSampleSpot(fabricId, colorName) {
    const f = (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB.find(x => x.id === fabricId) : null;
    if (!f) return null;
    const list = redamSampleBooks(), book = String(f.book || '').trim(), own = String(f.sampleBook || '').trim();
    const b = (own && list.find(x => x.name === own)) || (book && (list.find(x => Array.isArray(x.appBooks) && x.appBooks.includes(book)) || list.find(x => x.name === book))) || null;
    const name = b ? b.name.trim() : book;
    const place = (b && typeof b.place === 'string') ? b.place.trim() : '';
    if (!name && !place) return null;
    const mine = colorsStore()[fabricId] || [];
    const pg = c => (c && c.page != null) ? String(c.page).trim() : '';
    let page = '';
    if (colorName != null && String(colorName) !== '') {
        const k = normalizeColorName(colorName);
        page = pg(mine.find(c => c && normalizeColorName(c.name) === k));
    } else {
        const ps = [...new Set(mine.map(pg).filter(Boolean))];
        const ns = ps.map(Number);
        page = ps.length === 1 ? ps[0] : (ps.length > 1 && ns.every(Number.isFinite) ? `${Math.min(...ns)}~${Math.max(...ns)}` : '');
    }
    if (!page) page = String(redamNoStore().pages[fabricId] || '');
    return { place, name, page, text: (place || name) + (page ? ' · ' + page + '쪽' : '') };
}
function redamSamplePlace(fabricId, colorName) { const s = redamSampleSpot(fabricId, colorName); return s ? s.text : ''; }
// 직원 화면 견본 자리 칸(회색 둥근 칸 — 리담 번호 굵은 갈색 글자와 떨어뜨려 보임). 없으면 ''
function redamSampleChipHtml(fabricId, colorName) {
    const s = redamSampleSpot(fabricId, colorName);
    if (!s) return '';
    const e = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return `<span class="sample-spot${s.place ? '' : ' is-name'}" title="견본 자리">견본 <b>${e(s.text)}</b></span>`;
}
function setRedamPage(fabricId, val) {
    const s = redamNoStore(), v = String(val || '').replace(/[^0-9~\-]/g, '').slice(0, 9);
    if (v) s.pages[fabricId] = v; else delete s.pages[fabricId];
    saveRedamNoStore();
}
// ==============================================================
// 책자 (315번 · 결정 #505 · #506): 손에 드는 견본 묶음 = 책자(가 · 나 · 다). 견본 자리 = 책자 + 쪽, 색(칩)마다
//  redamNo.bookShelf = { 책자id: { name: '가', order: 1, pages: [ [ [원단id, 색이름], … ], … ], at: '고친 때', gone: true면 뺀 책자 } }
//  pages[0]이 1쪽. 한 쪽 안은 놓인 차례(왼쪽→오른쪽, 위→아래). 합칠 때는 책자마다 at이 나중인 것이 이김
//  직원 화면만 씀 — 손님 화면 · 견적서 · 카톡에는 자리를 내보내지 않음
// ==============================================================
const SHELF_NAMES = '가나다라마바사아자차카타파하';
function shelfRaw() { return redamNoStore().bookShelf; }
function shelfPagesOf(b) { if (!Array.isArray(b.pages) || !b.pages.length) b.pages = [[]]; b.pages.forEach((p, i) => { if (!Array.isArray(p)) b.pages[i] = []; }); return b.pages; }
// 살아 있는 책자를 차례대로 (복사본 — 고칠 때는 아래 shelf… 함수로)
function shelfBooks() {
    const sh = shelfRaw();
    return Object.keys(sh).filter(id => sh[id] && typeof sh[id] === 'object' && !sh[id].gone)
        .map(id => ({ id, name: String(sh[id].name || '?'), order: Number(sh[id].order) || 0, pages: Array.isArray(sh[id].pages) && sh[id].pages.length ? sh[id].pages.map(p => Array.isArray(p) ? p : []) : [[]] }))
        .sort((a, b) => (a.order - b.order) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
function shelfSave(...bs) { const t = new Date().toISOString(); bs.forEach(b => { if (b) b.at = t; }); saveRedamNoStore(); }
// 칩 열쇠: 원단의 리담 번호(같은 원단 묶음은 번호가 같아 한 칩으로 셈) + 색 열쇠
function shelfKey(fid, color) { const no = redamNoStore().fab[fid]; return (no || ('#' + fid)) + '|' + redamColorKey(color); }
function shelfIndex() {
    if (__shelfIdx) return __shelfIdx;
    const idx = {};
    shelfBooks().forEach((b, bi) => b.pages.forEach((pg, pi) => pg.forEach((x, si) => {
        if (!Array.isArray(x) || !x[0] || !redamColorKey(x[1])) return;
        const k = shelfKey(x[0], x[1]);
        (idx[k] = idx[k] || []).push({ book: b.id, name: b.name, bi, page: pi + 1, slot: si + 1 });
    })));
    __shelfIdx = idx;
    return idx;
}
function redamSpotsOf(fid, color) { return (fid && color) ? (shelfIndex()[shelfKey(fid, color)] || []) : []; }
// 자리 글자 (직원 화면만): 색이 있으면 "다 12쪽"(자리 둘이면 "가 3쪽 · 다 12쪽"), 색이 없으면 원단 전체 "다 12~13쪽"
function redamSpotText(fid, color) {
    if (!fid) return '';
    if (color) return redamSpotsOf(fid, color).map(x => `${x.name} ${x.page}쪽`).filter((t, i, a) => a.indexOf(t) === i).join(' · ');
    const by = {}, keys = [];
    getFabricColors(fid).forEach(c => redamSpotsOf(fid, c.name).forEach(x => {
        const r = by[x.book];
        if (!r) { by[x.book] = { name: x.name, bi: x.bi, min: x.page, max: x.page }; keys.push(x.book); }
        else { r.min = Math.min(r.min, x.page); r.max = Math.max(r.max, x.page); }
    }));
    return keys.sort((a, b) => by[a].bi - by[b].bi).map(k => { const r = by[k]; return `${r.name} ${r.min}${r.max > r.min ? '~' + r.max : ''}쪽`; }).join(' · ');
}
// 422번(결정 #679): 손님 화면에 작고 연하게 표시할 책자 정리 코드(예: '가 12쪽') — 자리 글자가 등록된 책자만 반환, 공장명·실제 책자 이름·원단명은 절대 반환하지 않음
function redamShelfCode(fid, color) {
    if (!fid) return '';
    const sh = redamSpotText(fid, color);
    if (sh) return sh;
    const sp = redamSampleSpot(fid, color);
    if (sp && sp.place) return sp.place + (sp.page ? ' ' + sp.page + '쪽' : '');
    return '';
}
// 아직 어느 책자에도 안 든 것: 원단(색이 하나도 안 놓임) · 색. 리담 번호가 있는 원단만, 같은 원단 묶음은 하나로
function shelfUnplaced() {
    const s = redamNoStore(), idx = shelfIndex(), fabPlaced = {}, seen = new Set();
    let colors = 0;
    (Array.isArray(FABRIC_DB) ? FABRIC_DB : []).forEach(f => {
        const no = (f && !f.sampleOnly) ? s.fab[f.id] : null;
        if (!no) return;
        if (!(no in fabPlaced)) fabPlaced[no] = false;
        getFabricColors(f.id).forEach(c => {
            const k = shelfKey(f.id, c.name);
            if (idx[k]) { fabPlaced[no] = true; return; }
            if (!seen.has(k)) { seen.add(k); colors++; }
        });
    });
    return { fabrics: Object.values(fabPlaced).filter(v => !v).length, colors };
}
function shelfAddBook() {
    const sh = shelfRaw(), live = shelfBooks(), used = new Set(live.map(b => b.name));
    let name = '';
    for (let r = 1; !name; r++) for (const ch of SHELF_NAMES) { const nm = r === 1 ? ch : ch + r; if (!used.has(nm)) { name = nm; break; } }
    const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);      // 기기 둘이 같은 때 만들어도 안 겹치게
    sh[id] = { name, order: live.reduce((m, b) => Math.max(m, b.order), 0) + 1, pages: [[]] };
    shelfSave(sh[id]);
    return id;
}
function shelfRename(id, name) {
    const b = shelfRaw()[id], v = String(name || '').trim().slice(0, 10);
    if (!b || !v || shelfBooks().some(x => x.id !== id && x.name === v)) return false;
    b.name = v; shelfSave(b);
    return true;
}
function shelfMoveBook(id, dir) {
    const list = shelfBooks(), i = list.findIndex(b => b.id === id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const sh = shelfRaw(), changed = [];
    list.forEach((b, k) => { if (sh[b.id].order !== k + 1) { sh[b.id].order = k + 1; changed.push(sh[b.id]); } });
    shelfSave(...changed);
}
function shelfRemoveBook(id) { const b = shelfRaw()[id]; if (b) { b.gone = true; shelfSave(b); } }
function shelfInsertPage(id, at) {
    const b = shelfRaw()[id]; if (!b) return;
    const p = shelfPagesOf(b); p.splice(Math.max(0, Math.min(p.length, at)), 0, []); shelfSave(b);
}
function shelfRemovePage(id, pi) {
    const b = shelfRaw()[id]; if (!b) return false;
    const p = shelfPagesOf(b);
    if (p.length < 2 || !p[pi] || p[pi].length) return false;      // 빈 쪽만 뺌 (마지막 한 쪽은 남김)
    p.splice(pi, 1); shelfSave(b);
    return true;
}
// 칩 놓기: 그 책자 그 쪽 끝에 (쪽이 모자라면 빈 쪽을 채워 늘림). colors = 색 이름 하나 또는 여럿
function shelfPlace(id, pi, fid, colors, at) {      // 348번: at = 끼워 넣을 자리(그 쪽 안 · 0부터). 없거나 끝을 넘으면 끝에
    const b = shelfRaw()[id]; if (!b || !fid) return 0;
    const p = shelfPagesOf(b);
    while (p.length <= pi) p.push([]);
    let n = 0;
    const ins = (Number.isInteger(at) && at >= 0 && at < p[pi].length) ? at : null;
    (Array.isArray(colors) ? colors : [colors]).forEach(c => { const k = normalizeColorName(c); if (!k) return; if (ins == null) p[pi].push([fid, k]); else p[pi].splice(ins + n, 0, [fid, k]); n++; });
    if (n) shelfSave(b);
    return n;
}
function shelfUnplace(id, pi, si) {
    const b = shelfRaw()[id]; if (!b) return;
    const p = shelfPagesOf(b);
    if (p[pi] && p[pi][si]) { p[pi].splice(si, 1); shelfSave(b); }
}
// 348번: 칩을 한 칸 앞(-1) · 뒤(1)로, 쪽을 한 칸 앞 · 뒤로, 쪽 묶음을 통째로 다시 놓기(화면의 [방금 것 되돌리기] · [이 쪽 칩 모두 빼기]가 씀)
function shelfMoveChip(id, pi, si, dir) {
    const b = shelfRaw()[id]; if (!b) return false;
    const pg = shelfPagesOf(b)[pi], j = si + (dir < 0 ? -1 : 1);
    if (!pg || !pg[si] || j < 0 || j >= pg.length) return false;
    const t = pg[si]; pg[si] = pg[j]; pg[j] = t;
    shelfSave(b);
    return true;
}
function shelfMovePage(id, pi, dir) {
    const b = shelfRaw()[id]; if (!b) return false;
    const p = shelfPagesOf(b), j = pi + (dir < 0 ? -1 : 1);
    if (!p[pi] || j < 0 || j >= p.length) return false;
    const t = p[pi]; p[pi] = p[j]; p[j] = t;
    shelfSave(b);
    return true;
}
function shelfSetPages(id, pages) {
    const b = shelfRaw()[id];
    if (!b || b.gone || !Array.isArray(pages)) return false;
    b.pages = pages.map(p => (Array.isArray(p) ? p : []).filter(x => Array.isArray(x) && x[0]).map(x => [x[0], x[1]]));
    if (!b.pages.length) b.pages = [[]];
    shelfSave(b);
    return true;
}
// 합치기 (팩 · 서버): 책자마다 고친 때(at)가 나중인 것. 같으면 theirsWins대로
function shelfMerge(mine, theirs, theirsWins) {
    const out = Object.assign({}, mine);
    Object.keys(theirs || {}).forEach(id => {
        const b = theirs[id], a = out[id];
        if (!b || typeof b !== 'object') return;
        if (!a || typeof a !== 'object') { out[id] = b; return; }
        const ta = Date.parse(a.at) || 0, tb = Date.parse(b.at) || 0;
        if (tb > ta || (tb === ta && theirsWins)) out[id] = b;
    });
    return out;
}
// ==============================================================
// 리담 코드 한 번 다시 매기기 (316번 · 결정 #506): 책자 차례 → 쪽 → 쪽 안 차례로 원단 세 자리 · 색 번호를 처음부터 다시
//  종류 글자는 그대로. 책자에 안 든 원단 · 색은 놓인 것 다음에 옛 번호 차례로. 같은 원단 묶음은 번호 하나 그대로
//  한 번 하면 잠김(renum이 있고 되돌리지 않았으면). 되돌리기는 renum.old로. gen(판)을 올려 다른 기기 · 서버도 통째로 따라오게
// ==============================================================
function redamRenumLocked() { const r = redamNoStore().renum; return !!(r && !r.undoneAt); }
// 미리 셈 (저장소는 안 바꿈): 새 fab · nums · next와 옛→새 표(map = 원단 번호, colMap = 색까지 코드)
function redamRenumberPlan() {
    const s = redamNoStore(), pad = n => String(n).padStart(3, '0');
    const seen = new Set(), order = [], colOrder = {};
    shelfBooks().forEach(b => b.pages.forEach(pg => pg.forEach(x => {
        if (!Array.isArray(x)) return;
        const no = s.fab[x[0]], k = redamColorKey(x[1]);
        if (!no || !k || !(s.nums[no] && s.nums[no].cols && s.nums[no].cols[k] != null)) return;      // 놓은 뒤 지우거나 이름이 바뀐 색은 건너뜀 (살아 있는 색은 바로 앞 assignRedamNumbers로 다 옛 번호가 있음)
        if (!seen.has(no)) { seen.add(no); order.push(no); }
        const co = colOrder[no] || (colOrder[no] = []);
        if (!co.includes(k)) co.push(k);
    })));
    const all = new Set([...Object.keys(s.nums), ...Object.values(s.fab)].filter(no => /^[A-Z]\d{3,}$/.test(no)));
    const rest = [...all].filter(no => !seen.has(no)).sort((a, b) => (a.charAt(0) < b.charAt(0) ? -1 : a.charAt(0) > b.charAt(0) ? 1 : 0) || (parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10)));
    const map = {}, colMap = {}, cnt = {}, nums = {};
    let changed = 0;
    [...order, ...rest].forEach(no => {
        const k = no.charAt(0);
        cnt[k] = (cnt[k] || 0) + 1;
        const nn = k + pad(cnt[k]);
        map[no] = nn;
        if (no !== nn) changed++;
        const rec = s.nums[no] || {}, old = rec.cols || {};
        const placed = colOrder[no] || [];
        const others = Object.keys(old).filter(c => !placed.includes(c)).sort((a, b) => (Number(old[a]) || 0) - (Number(old[b]) || 0));
        const cols = {};
        [...placed, ...others].forEach((c, i) => {
            cols[c] = i + 1;
            if (old[c] != null) { const o = `${no}-${old[c]}`, n = `${nn}-${i + 1}`; colMap[o] = n; if (o !== n) changed++; }
        });
        nums[nn] = { cols, nextCol: Math.max(Number(rec.nextCol) || 1, Object.keys(cols).length + 1) };
    });
    const fab = {};
    Object.keys(s.fab).forEach(id => { fab[id] = map[s.fab[id]] || s.fab[id]; });
    const next = Object.assign({}, s.next);
    Object.keys(cnt).forEach(k => { next[k] = Math.max(Number(next[k]) || 1, cnt[k] + 1); });      // 다음 번호는 줄이지 않음
    return { fab, nums, next, map, colMap, changed, placedFabrics: order.length, left: shelfUnplaced() };
}
function redamRenumberRun(plan) {
    if (!plan || redamRenumLocked()) return false;      // 두 번 돌지 않게
    const s = redamNoStore();
    const old = JSON.parse(JSON.stringify({ fab: s.fab, nums: s.nums, next: s.next }));
    s.gen = (Number(s.gen) || 0) + 1;
    s.renum = { gen: s.gen, at: new Date().toISOString(), old, map: plan.map, colMap: plan.colMap };
    s.fab = plan.fab; s.nums = plan.nums; s.next = plan.next;
    saveRedamNoStore();
    return true;
}
function redamRenumberUndo() {
    const s = redamNoStore(), r = s.renum;
    if (!r || r.undoneAt || !r.old) return false;
    s.fab = r.old.fab || {}; s.nums = r.old.nums || {}; s.next = r.old.next || {};
    s.gen = (Number(s.gen) || 0) + 1; r.undoneAt = new Date().toISOString();
    saveRedamNoStore();
    assignRedamNumbers();      // 다시 매긴 뒤 새로 든 원단 · 색은 옛 짜임의 다음 번호로
    return true;
}
// 합칠 때: 판(gen)이 다르면 원단 · 색 번호(fab · nums · next · renum)는 판이 높은 쪽 것을 통째로, 책자는 책자마다 나중 것.
//  판이 같은데 다시 매긴 때가 다르면(두 기기가 따로 매김) 먼저 매긴 쪽. 그 밖엔 false(늘 하던 합치기)
function redamGenMerge(s, q) {
    const gs = Number(s.gen) || 0, gq = Number(q.gen) || 0;
    const rs = s.renum && s.renum.at, rq = q.renum && q.renum.at;
    let theirs;
    if (gq !== gs) theirs = gq > gs;
    else if (rs && rq && rs !== rq) theirs = rq < rs;
    else return false;
    if (theirs) { s.fab = q.fab; s.nums = q.nums; s.next = q.next; s.gen = gq; s.renum = q.renum; }
    s.bookShelf = shelfMerge(s.bookShelf, q.bookShelf, theirs);
    return true;
}
// 팩의 번호와 합치기: 이 기기에 있는 번호는 안 바꾸고, 없는 것만 더함. 다음 번호는 큰 쪽(쓴 번호를 다시 안 쓰게)
function mergeRedamNoFromPack(p) {
    if (!p || typeof p !== 'object') return;
    const s = redamNoStore(), q = redamNoClean(p);
    if (redamGenMerge(s, q)) { saveRedamNoStore(); return; }      // 316번: 다시 매긴 판이 다르면 번호는 판이 높은 쪽 통째로 (옛 백업 팩이 옛 코드를 되살리지 않게)
    Object.keys(q.fab).forEach(id => { if (!s.fab[id]) s.fab[id] = q.fab[id]; });
    Object.keys(q.nums).forEach(no => {
        const a = s.nums[no] || (s.nums[no] = { cols: {}, nextCol: 1 }), b = q.nums[no] || {};
        a.cols = a.cols || {};
        Object.keys(b.cols || {}).forEach(c => { if (a.cols[c] == null) a.cols[c] = b.cols[c]; });
        a.nextCol = Math.max(Number(a.nextCol) || 1, Number(b.nextCol) || 1, ...Object.values(a.cols).map(n => Number(n) + 1));
    });
    Object.keys(q.next).forEach(k => { s.next[k] = Math.max(Number(s.next[k]) || 1, Number(q.next[k]) || 1); });
    Object.keys(s.nums).forEach(no => { const k = no.charAt(0), n = parseInt(no.slice(1), 10); if (n >= (Number(s.next[k]) || 1)) s.next[k] = n + 1; });
    Object.keys(q.books).forEach(b => { if (!s.books[b]) s.books[b] = q.books[b]; });
    s.nextBook = Math.max(s.nextBook, q.nextBook, Object.keys(s.books).length);
    Object.keys(q.pages).forEach(id => { if (!s.pages[id]) s.pages[id] = q.pages[id]; });
    s.bookShelf = shelfMerge(s.bookShelf, q.bookShelf, false);      // 315번: 책자마다 나중 것 (같으면 이 기기 것)
    saveRedamNoStore();
}
// 301번: 서버 것을 먼저로 합치기 (serverFirst: true)
function mergeRedamNoServerFirst(p) {
    if (!p || typeof p !== 'object') return;
    const s = redamNoStore(), q = redamNoClean(p);
    if (redamGenMerge(s, q)) { saveRedamNoStore(); return; }      // 316번: 다시 매긴 판이 다르면 번호는 판이 높은 쪽 통째로
    // 1) 원단 번호
    const serverUsedNos = new Set(Object.values(q.fab));
    const newFab = Object.assign({}, q.fab);
    Object.keys(s.fab).forEach(id => {
        if (newFab[id]) return;
        const localNo = s.fab[id];
        if (!serverUsedNos.has(localNo)) {
            newFab[id] = localNo;
        }
    });
    s.fab = newFab;
    // 2) 색 번호
    Object.keys(q.nums).forEach(no => {
        const b = q.nums[no] || {};
        const a = s.nums[no] || { cols: {}, nextCol: 1 };
        const combinedCols = Object.assign({}, b.cols || {});
        Object.keys(a.cols || {}).forEach(c => {
            if (combinedCols[c] == null && !Object.values(combinedCols).includes(a.cols[c])) combinedCols[c] = a.cols[c];
        });
        const maxNext = Math.max(Number(b.nextCol) || 1, Number(a.nextCol) || 1, ...Object.values(combinedCols).map(n => Number(n) + 1));
        s.nums[no] = { cols: combinedCols, nextCol: maxNext };
    });
    Object.keys(s.nums).forEach(no => {
        if (!q.nums[no]) {
            const a = s.nums[no];
            const maxNext = Math.max(Number(a.nextCol) || 1, ...Object.values(a.cols || {}).map(n => Number(n) + 1));
            a.nextCol = maxNext;
        }
    });
    // 3) 다음 번호는 큰 쪽
    Object.keys(q.next).forEach(k => { s.next[k] = Math.max(Number(s.next[k]) || 1, Number(q.next[k]) || 1); });
    Object.keys(s.nums).forEach(no => { const k = no.charAt(0), n = parseInt(no.slice(1), 10); if (n >= (Number(s.next[k]) || 1)) s.next[k] = n + 1; });
    // 4) 책자 글자 · 쪽
    const combinedBooks = Object.assign({}, q.books);
    const serverUsedLabels = new Set(Object.values(q.books));
    Object.keys(s.books).forEach(b => {
        if (!combinedBooks[b] && !serverUsedLabels.has(s.books[b])) combinedBooks[b] = s.books[b];
    });
    s.books = combinedBooks;
    s.nextBook = Math.max(s.nextBook, q.nextBook, Object.keys(s.books).length);
    const combinedPages = Object.assign({}, q.pages);
    Object.keys(s.pages).forEach(id => {
        if (!combinedPages[id]) combinedPages[id] = s.pages[id];
    });
    s.pages = combinedPages;
    s.bookShelf = shelfMerge(s.bookShelf, q.bookShelf, true);      // 315번: 책자마다 나중 것 (같으면 서버 것)
    saveRedamNoStore();
}
// 옛 색 보관 (11-12): 원단 줄이 없는 옛 이름 색을 색 저장소에서 보관 칸으로 옮김. 진짜 원단 목록이 들어와 있을 때만(보브가 있을 때)
function redamColorsArchive() {
    try { return JSON.parse(RedamStore.get(REDAM_COLOR_ARCHIVE_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function archiveOldColors(extra) {
    const arc = redamColorsArchive();
    if (extra && typeof extra === 'object') Object.keys(extra).forEach(k => { if (!arc[k]) arc[k] = extra[k]; });
    const store = colorsStore();
    let moved = 0;
    if (Array.isArray(FABRIC_DB) && FABRIC_DB.some(f => f.id === '데미안_보브')) {
        REDAM_OLD_COLOR_KEYS.forEach(k => {
            if (!store[k] || FABRIC_DB.some(f => f.id === k)) return;
            if (!arc[k]) arc[k] = store[k];
            delete store[k]; moved++;
        });
    }
    try { RedamStore.set(REDAM_COLOR_ARCHIVE_KEY, JSON.stringify(arc)); } catch (e) {}
    if (moved) { __redamNoHold = true; try { saveColorsStore(); } finally { __redamNoHold = false; } }
    return moved;
}
// 224번 (11-12 사장님): 롤스크린 한 번 고치기 — 단종(KX2510 · 콤비 블랙라벨)만 숨기고 나머지 롤은 손님 추천에 보임,
//  롤 린넨에 복사돼 들어온 콤비 린넨 색(UC-…)은 '옛 색 보관'으로. 한 번 고친 기기는 다시 안 고침(나중에 사장님이 다시 숨긴 건 그대로)
const ONCE_224_KEY = 'redam_once_224';
const DISCONTINUED_IDS = ['롤스크린_KX2510_암막', '콤비_블랙라벨'];      // 공장에서 더 안 만듦 (11-12 사장님)
function fixRollsOnce224() {
    try { if (RedamStore.get(ONCE_224_KEY)) return false; } catch (e) { return false; }
    if (!Array.isArray(FABRIC_DB) || !FABRIC_DB.some(f => f.id === '롤스크린_크라토스_폼_암막')) return false;      // 진짜 원단 목록이 들어온 뒤에만
    FABRIC_DB.filter(f => blindKind(f) === 'roll' || DISCONTINUED_IDS.includes(f.id)).forEach(f => {
        const off = DISCONTINUED_IDS.includes(f.id);
        if (off && !isCustomerHidden(f)) setFabricTag(f.id, 'hide', 'yes');
        if (!off && isCustomerHidden(f)) setFabricTag(f.id, 'hide', f.fabricOnly ? 'no' : '');
    });
    const store = colorsStore(), roll = store['롤스크린_린넨'], combi = store['콤비_린넨'];
    if (Array.isArray(roll) && Array.isArray(combi)) {
        const copied = roll.filter(c => /^UC-/.test(String(c.name)) && combi.some(d => d.name === c.name && d.hex === c.hex));
        if (copied.length) {
            const arc = redamColorsArchive();
            arc['롤스크린_린넨 (콤비 린넨 색, 224번)'] = copied;
            try { RedamStore.set(REDAM_COLOR_ARCHIVE_KEY, JSON.stringify(arc)); } catch (e) {}
            store['롤스크린_린넨'] = roll.filter(c => !copied.includes(c));
            saveColorsStore();
        }
    }
    try { RedamStore.set(ONCE_224_KEY, new Date().toISOString()); } catch (e) {}
    return true;
}
