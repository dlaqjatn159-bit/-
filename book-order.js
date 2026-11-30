(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['book-order.js']='20261352';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// 책자 순서 넣기 (315번 · 결정 #505 · #506) — 직원 화면 › 원단 › 책자 순서
//  사장님이 책자를 넘기며 쪽마다 칩을 놓인 차례대로 누르면 그 칩의 자리(책자 · 쪽)가 적힘
//  저장은 data.js shelf… 함수가 (리담 번호 저장소 안 bookShelf · 누를 때마다 저장 · 서버로)
// ==============================================================
const bookShelfUi = { book: null, page: 0, table: '', fab: null, onlyLeft: false, books: [], tables: [], fabs: [], colors: [] };
function bsEsc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function bsColorText(c) { return `${c.name}${/^\d+$/.test(c.name) ? '번' : ''}${c.label ? ' ' + c.label : ''}`; }
function bsFill(fid, name) { try { return (typeof fabricColorFill === 'function' && fabricColorFill(fid, name)) || '#e7e5e4'; } catch (e) { return '#e7e5e4'; } }
function bsFabName(fid) { const f = FABRIC_DB.find(x => x.id === fid); return f ? f.name : fid; }
function bsCode(fid, name) { return (typeof redamNo === 'function' && redamNo(fid, name)) || '번호 없음'; }
// 단가표 이름(원단의 book) 목록 — 리담 번호가 붙을 수 있는 원단(실물 샘플 빼고 · 색 있음)이 있는 것만
function bsTables() {
    const out = [];
    FABRIC_DB.forEach(f => { if (!f || f.sampleOnly) return; const t = String(f.book || '').trim(); if (t && !out.includes(t) && getFabricColors(f.id).length) out.push(t); });
    return out;
}
function bsFabrics(table) { return FABRIC_DB.filter(f => f && !f.sampleOnly && String(f.book || '').trim() === table && getFabricColors(f.id).length); }
function bsColors(fid) { return getFabricColors(fid).slice().sort(colorSort); }      // 공장 색 번호 차례
function bsLeftOf(fid) { return bsColors(fid).filter(c => !redamSpotsOf(fid, c.name).length); }

function renderBookShelf() {
    const box = document.getElementById('bookShelfCard');
    if (!box || typeof shelfBooks !== 'function' || !Array.isArray(FABRIC_DB)) return;
    const ui = bookShelfUi;
    ui.books = shelfBooks();
    if (!ui.books.find(b => b.id === ui.book)) { ui.book = ui.books[0] ? ui.books[0].id : null; ui.page = 0; }
    const book = ui.books.find(b => b.id === ui.book) || null;
    const pages = book ? book.pages : [];
    if (ui.page > pages.length - 1) ui.page = Math.max(0, pages.length - 1);
    ui.tables = bsTables();
    if (!ui.tables.includes(ui.table)) ui.table = ui.tables[0] || '';
    ui.fabs = bsFabrics(ui.table);
    if (!ui.fabs.find(f => f.id === ui.fab)) ui.fab = ui.fabs[0] ? ui.fabs[0].id : null;
    const all = ui.fab ? bsColors(ui.fab) : [];
    ui.colors = ui.onlyLeft ? all.filter(c => !redamSpotsOf(ui.fab, c.name).length) : all;
    const left = shelfUnplaced();
    const tableLeft = ui.fabs.reduce((n, f) => n + bsLeftOf(f.id).length, 0);
    const btn = 'border rounded-lg px-3 py-2 text-xs font-bold min-h-[40px]';
    const off = 'bg-white text-slate-600 border-slate-300', on = 'bg-amber-800 text-white border-amber-900';

    const bookBtns = ui.books.map((b, i) => `<button type="button" onclick="bsPickBook(${i})" class="${btn} ${b.id === ui.book ? on : off}">${bsEsc(b.name)}</button>`).join('')
        + `<button type="button" onclick="bsNewBook()" class="${btn} ${off} border-dashed">+ 새 책자</button>`;
    const pageBtns = pages.map((p, i) => `<button type="button" onclick="bsGoPage(${i})" class="border rounded px-2 py-1 text-[11px] font-bold ${i === ui.page ? on : off}">${i + 1}${p.length ? '' : '·'}</button>`).join('');
    const cur = pages[ui.page] || [];
    const placed = cur.map((x, si) => `<li class="flex items-center gap-2 py-1 border-b border-slate-100 text-xs">
            <span class="w-5 text-slate-400 text-right">${si + 1}</span>
            <i class="w-6 h-6 rounded border border-slate-300 flex-shrink-0" style="background:${bsEsc(bsFill(x[0], x[1]))}"></i>
            <b class="font-mono text-amber-900">${bsEsc(bsCode(x[0], x[1]))}</b>
            <span class="text-slate-600 truncate">${bsEsc(bsFabName(x[0]))} ${bsEsc(x[1])}${/^\d+$/.test(x[1]) ? '번' : ''}</span>
            <button type="button" onclick="bsUnplace(${si})" class="ml-auto text-[11px] text-rose-500 font-bold px-2 py-1">빼기</button></li>`).join('');

    const leftCol = !book ? `<p class="text-sm text-slate-500 py-6">[+ 새 책자]를 눌러 첫 책자(가)를 만드세요.</p>` : `
        <div class="flex flex-wrap items-center gap-1.5 mt-3">
            <input type="text" value="${bsEsc(book.name)}" maxlength="10" onchange="bsRename(this.value)" class="w-20 px-2 py-2 border border-slate-300 rounded-lg text-sm font-bold">
            <button type="button" onclick="bsMoveBook(-1)" class="${btn} ${off}">앞으로</button>
            <button type="button" onclick="bsMoveBook(1)" class="${btn} ${off}">뒤로</button>
            <button type="button" onclick="bsRemoveBook()" class="${btn} bg-white text-rose-600 border-rose-200 ml-auto">책자 빼기</button>
        </div>
        <div class="flex items-center gap-2 mt-4">
            <button type="button" onclick="bsStepPage(-1)" class="${btn} ${off}" ${ui.page === 0 ? 'disabled' : ''}>◀ 이전 쪽</button>
            <b class="text-base text-slate-900 min-w-[96px] text-center">${ui.page + 1}쪽 <span class="text-xs text-slate-400">/ ${pages.length}쪽</span></b>
            <button type="button" onclick="bsStepPage(1)" class="${btn} ${off}">다음 쪽 ▶</button>
        </div>
        <div class="flex flex-wrap gap-1 mt-2">${pageBtns}</div>
        <div class="flex flex-wrap gap-1.5 mt-2">
            <button type="button" onclick="bsInsertPage()" class="${btn} ${off}">이 쪽 앞에 빈 쪽 넣기</button>
            ${cur.length || pages.length < 2 ? '' : `<button type="button" onclick="bsRemovePage()" class="${btn} ${off}">빈 쪽 빼기</button>`}
        </div>
        <h4 class="text-xs font-bold text-slate-700 mt-4">${bsEsc(book.name)} ${ui.page + 1}쪽에 놓은 칩 (${cur.length}개 · 놓은 차례)</h4>
        <ul class="mt-1">${placed || '<li class="text-xs text-slate-400 py-2">아직 없음 — 오른쪽에서 칩을 놓인 차례대로 누르세요.</li>'}</ul>`;

    const tableOpts = ui.tables.map((t, i) => `<option value="${i}" ${t === ui.table ? 'selected' : ''}>${bsEsc(t)}</option>`).join('');
    const fabBtns = ui.fabs.map((f, i) => { const l = bsLeftOf(f.id).length, n = bsColors(f.id).length;
        return `<button type="button" onclick="bsPickFab(${i})" class="border rounded-lg px-2.5 py-1.5 text-xs font-bold ${f.id === ui.fab ? on : (l ? off : 'bg-slate-50 text-slate-400 border-slate-200')}">${bsEsc(f.name)}${(typeof isCustomerHidden === 'function' && isCustomerHidden(f)) ? ' (숨김)' : ''} <span class="font-normal">${l ? `남은 ${l}/${n}` : '다 놓음'}</span></button>`; }).join('');
    const chips = ui.colors.map((c, i) => { const sp = redamSpotText(ui.fab, c.name);
        return `<button type="button" onclick="bsTapColor(${i})" class="flex flex-col items-center gap-1 p-1.5 border rounded-xl min-h-[44px] ${sp ? 'opacity-50 border-slate-200' : 'border-slate-300 bg-white'}">
            <i class="w-12 h-12 rounded-lg border border-slate-300" style="background:${bsEsc(bsFill(ui.fab, c.name))}"></i>
            <b class="text-xs text-slate-800">${bsEsc(bsColorText(c))}</b>
            <span class="font-mono text-[10px] text-amber-900">${bsEsc(bsCode(ui.fab, c.name))}</span>
            ${sp ? `<span class="text-[10px] text-slate-500">${bsEsc(sp)}</span>` : ''}</button>`; }).join('');

    box.innerHTML = `
        <h3 class="font-bold text-sm text-slate-900">책자 순서 넣기</h3>
        <p class="text-xs text-slate-500 mt-1">책자를 넘기며, 쪽마다 칩을 놓인 차례대로(왼쪽→오른쪽, 위→아래) 오른쪽에서 누르세요. 누를 때마다 저장돼요. 앱에 없는 칩은 건너뛰면 돼요. 손님 화면 · 견적서에는 자리가 안 나가요.</p>
        <p class="text-xs font-bold text-slate-700 mt-2">아직 책자에 안 든 원단 ${left.fabrics}개 · 색 ${left.colors}개</p>
        <div class="grid gap-4 mt-3" style="grid-template-columns:minmax(260px,2fr) 3fr">
            <div><div class="flex flex-wrap gap-1.5">${bookBtns}</div>${leftCol}</div>
            <div>
                <div class="flex items-center gap-2">
                    <select onchange="bsPickTable(this.value)" class="px-2 py-2 border border-slate-300 rounded-lg text-sm font-bold bg-white">${tableOpts}</select>
                    <span class="text-xs text-slate-500">이 단가표 남은 색 ${tableLeft}개</span>
                </div>
                <div class="flex flex-wrap gap-1.5 mt-2">${fabBtns || '<span class="text-xs text-slate-400">색이 있는 원단이 없어요.</span>'}</div>
                ${ui.fab ? `<div class="flex flex-wrap items-center gap-1.5 mt-3">
                    <button type="button" onclick="bsPlaceAll()" class="${btn} ${off}">이 원단 색 모두 이 쪽에</button>
                    <button type="button" onclick="bsToggleLeft()" class="${btn} ${ui.onlyLeft ? on : off}">안 놓인 것만 보기</button>
                    <span class="text-xs text-slate-500">남은 색 ${bsLeftOf(ui.fab).length}개</span>
                </div>
                <div class="grid gap-1.5 mt-2" style="grid-template-columns:repeat(auto-fill,minmax(84px,1fr))">${chips || '<span class="text-xs text-slate-400">다 놓았어요.</span>'}</div>` : ''}
            </div>
        </div>`;
}
function bsPickBook(i) { const b = bookShelfUi.books[i]; if (b) { bookShelfUi.book = b.id; bookShelfUi.page = 0; } renderBookShelf(); }
function bsNewBook() { bookShelfUi.book = shelfAddBook(); bookShelfUi.page = 0; renderBookShelf(); }
function bsRename(v) { if (!shelfRename(bookShelfUi.book, v)) showToast('이름이 비었거나 같은 이름의 책자가 있어요.', 'info'); renderBookShelf(); }
function bsMoveBook(d) { shelfMoveBook(bookShelfUi.book, d); renderBookShelf(); }
async function bsRemoveBook() {
    const b = bookShelfUi.books.find(x => x.id === bookShelfUi.book); if (!b) return;
    const n = b.pages.reduce((m, p) => m + p.length, 0);
    if (!(await askConfirm(`책자 '${b.name}'를 빼요. 이 책자에 놓은 칩 ${n}개의 자리도 같이 없어져요.`, { danger: true }))) return;
    shelfRemoveBook(b.id); bookShelfUi.book = null; renderBookShelf();
}
function bsGoPage(i) { bookShelfUi.page = i; renderBookShelf(); }
function bsStepPage(d) {
    const b = bookShelfUi.books.find(x => x.id === bookShelfUi.book); if (!b) return;
    const to = bookShelfUi.page + d;
    if (to < 0) return;
    if (to >= b.pages.length) shelfInsertPage(b.id, b.pages.length);      // 마지막 쪽에서 [다음 쪽] = 빈 쪽 하나 더
    bookShelfUi.page = to; renderBookShelf();
}
function bsInsertPage() { if (bookShelfUi.book) shelfInsertPage(bookShelfUi.book, bookShelfUi.page); renderBookShelf(); }
function bsRemovePage() { if (!shelfRemovePage(bookShelfUi.book, bookShelfUi.page)) showToast('칩이 있는 쪽은 뺄 수 없어요.', 'info'); renderBookShelf(); }
function bsUnplace(si) { shelfUnplace(bookShelfUi.book, bookShelfUi.page, si); renderBookShelf(); }
function bsPickTable(i) { bookShelfUi.table = bookShelfUi.tables[Number(i)] || ''; bookShelfUi.fab = null; renderBookShelf(); }
function bsPickFab(i) { const f = bookShelfUi.fabs[i]; if (f) bookShelfUi.fab = f.id; renderBookShelf(); }
function bsToggleLeft() { bookShelfUi.onlyLeft = !bookShelfUi.onlyLeft; renderBookShelf(); }
// 한 원단의 색을 다 놓으면 같은 단가표의 다음 원단(남은 색이 있는 것)으로
function bsNextFabIfDone() {
    const ui = bookShelfUi;
    if (!ui.fab || bsLeftOf(ui.fab).length) return;
    const i = ui.fabs.findIndex(f => f.id === ui.fab);
    const next = ui.fabs.slice(i + 1).concat(ui.fabs.slice(0, i)).find(f => bsLeftOf(f.id).length);
    if (next) { ui.fab = next.id; showToast(`다음 원단: ${next.name}`, 'info'); }
}
async function bsTapColor(i) {
    const ui = bookShelfUi, c = ui.colors[i];
    if (Date.now() < (ui.hold || 0)) return;      // 손가락이 두 번 닿아 판이 바뀐 자리의 다른 칩이 놓이지 않게
    if (!ui.book) { showToast('먼저 왼쪽에서 책자를 고르거나 만드세요.', 'info'); return; }
    if (!c || !ui.fab) return;
    const here = redamSpotsOf(ui.fab, c.name).filter(x => x.book === ui.book);
    if (here.length && !(await askConfirm(`이 칩은 이미 이 책자 ${here.map(x => x.page + '쪽').join(' · ')}에 있어요. 한 번 더 놓을까요?`))) return;
    shelfPlace(ui.book, ui.page, ui.fab, c.name);
    ui.hold = Date.now() + 400;
    bsNextFabIfDone();
    renderBookShelf();
}
async function bsPlaceAll() {
    const ui = bookShelfUi;
    if (!ui.book) { showToast('먼저 왼쪽에서 책자를 고르거나 만드세요.', 'info'); return; }
    const names = bsColors(ui.fab).filter(c => !redamSpotsOf(ui.fab, c.name).some(x => x.book === ui.book)).map(c => c.name);
    if (!names.length) { showToast('이 원단 색은 이미 이 책자에 다 있어요.', 'info'); return; }
    if (!(await askConfirm(`${bsFabName(ui.fab)} 색 ${names.length}개를 이 쪽(${ui.page + 1}쪽)에 공장 번호 차례로 놓을까요?`))) return;
    shelfPlace(ui.book, ui.page, ui.fab, names);
    ui.hold = Date.now() + 400;
    bsNextFabIfDone();
    renderBookShelf();
}
