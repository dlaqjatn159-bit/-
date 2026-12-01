(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['book-order.js']='20261374';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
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
            <button type="button" onclick="bsLabelToggle()" class="${btn} ${bookShelfUi.label ? on : off}">라벨 인쇄</button>
            <button type="button" onclick="bsRemoveBook()" class="${btn} bg-white text-rose-600 border-rose-200 ml-auto">책자 빼기</button>
        </div>
        ${bookShelfUi.label ? bsLabelPanel(book) : ''}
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
        ${bsRenumBar()}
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

// ---- 리담 코드 한 번 다시 매기기 (316번 · 결정 #506) ----
function bsRenumBar() {
    const r = redamNoStore().renum, btn = 'border rounded-lg px-3 py-2 text-xs font-bold min-h-[40px]';
    if (r && !r.undoneAt) return `<div class="flex flex-wrap items-center gap-2 mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs">
        <b class="text-amber-900">리담 코드는 ${bsEsc(r.at ? localYmd(new Date(r.at)).slice(5) : '')}에 책자 차례로 다시 매겼어요 (잠김 — 새 색은 그 원단 끝 번호)</b>
        <button type="button" onclick="bsRenumTable()" class="${btn} bg-white border-amber-300 text-amber-900">옛 · 새 코드 표</button>
        <button type="button" onclick="bsRenumUndo()" class="${btn} bg-white border-rose-200 text-rose-600">되돌리기</button></div>`;
    return `<div class="flex flex-wrap items-center gap-2 mt-2 text-xs">
        <button type="button" onclick="bsRenumber()" class="${btn} bg-white border-amber-400 text-amber-900">리담 코드 다시 매기기 (한 번만)</button>
        <span class="text-slate-500">모든 책자를 다 넣은 뒤에 누르세요. 누르기 전에 폰 · PC · 태블릿을 한 번씩 열어 새 버전으로 만들어 두세요. 책자 · 쪽 차례로 코드를 다시 붙이고 잠가요.${r && r.undoneAt ? ' (전에 한 번 되돌렸어요)' : ''}</span></div>`;
}
// 서버에 이 기기와 같은 판이 올라갔는지 (서버 팩의 gen · 다시 매긴 때)
async function bsServerSame() {
    try {
        const r = await redamServerFetch('/app/pack');
        const j = r.ok ? await r.json() : null;
        const q = j && j.팩 && j.팩.redamNo, s = redamNoStore();
        if (!q) return false;
        const at = x => (x && x.renum && x.renum.at) || '';
        return (Number(q.gen) || 0) === (Number(s.gen) || 0) && at(q) === at(s);
    } catch (e) { return false; }
}
async function bsRenumSync() {
    try { await redamPackSync.upload(); await redamPackSync.ask(); } catch (e) {}
    const s = redamNoStore();
    if (await bsServerSame()) return true;
    if (s.renum) { s.renum.retry = (Number(s.renum.retry) || 0) + 1; saveRedamNoStore(); }      // 내용을 조금 바꿔 다음 올리기가 꼭 다시 가게
    return false;
}
async function bsRenumber() {
    if (redamRenumLocked()) { renderBookShelf(); return; }
    if (!navigator.onLine || !window.redamPackSync || !redamPackSync.hasSynced()) { showToast('인터넷 · 서버에 이어진 상태에서만 할 수 있어요.', 'error'); return; }
    showToast('서버와 먼저 맞추는 중…', 'info');
    try { await redamPackSync.ask(); } catch (e) {}
    if (redamRenumLocked()) { showToast('다른 기기에서 이미 다시 매겼어요.', 'info'); renderBookShelf(); return; }
    assignRedamNumbers();      // 번호 없는 색이 남지 않게 먼저
    const p = redamRenumberPlan();
    const msg = `리담 코드를 책자 · 쪽 차례로 한 번 다시 매겨요.\n\n바뀌는 코드 ${p.changed}개 · 책자에 놓인 원단 ${p.placedFabrics}개\n아직 책자에 안 든 원단 ${p.left.fabrics}개 · 색 ${p.left.colors}개는 놓인 것 다음 번호로 가요.\n\n한 번 하면 잠겨요(되돌리기는 있어요). 라벨은 다시 매긴 뒤에 뽑으세요.`;
    if (!(await askConfirm(msg, { danger: true }))) return;
    if (redamRenumLocked()) { showToast('다른 기기에서 이미 다시 매겼어요.', 'info'); renderBookShelf(); return; }
    assignRedamNumbers();      // 확인 창이 떠 있는 사이 서버에서 받은 것까지 넣어 다시 셈
    const p2 = redamRenumberPlan();
    if (!redamRenumberRun(p2)) { showToast('이미 다시 매겼어요.', 'info'); renderBookShelf(); return; }
    renderBookShelf();
    const ok = await bsRenumSync();
    showToast(ok ? `다시 매겼어요 — 바뀐 코드 ${p2.changed}개. 서버에도 올렸어요.` : `다시 매겼어요 — 바뀐 코드 ${p2.changed}개. 서버에는 아직 안 올라갔어요(인터넷이 되면 저절로 올라가요).`, ok ? 'success' : 'info');
    renderBookShelf();
}
async function bsRenumUndo() {
    if (!(await askConfirm('다시 매기기 전 코드로 되돌려요. 다시 매긴 뒤 붙인 라벨은 코드가 맞지 않게 돼요. 되돌릴까요?', { danger: true }))) return;
    if (redamRenumberUndo()) { await bsRenumSync(); showToast('옛 코드로 되돌렸어요. 다시 매기기 단추가 다시 보여요.', 'success'); }
    renderBookShelf();
}
// 옛 · 새 코드 표 (새 창 · 인쇄 가능). 직원만 — 손님에게 보내지 않음
function bsRenumTable() {
    const r = redamNoStore().renum;
    if (!r || !r.old || !r.colMap) return;
    const seen = new Set(), rows = [];
    FABRIC_DB.forEach(f => {
        const o = r.old.fab && r.old.fab[f.id];
        if (!o) return;
        const cols = (r.old.nums && r.old.nums[o] && r.old.nums[o].cols) || {};
        getFabricColors(f.id).forEach(c => {
            const n = cols[redamColorKey(c.name)];
            const oc = n != null ? `${o}-${n}` : o;
            if (seen.has(oc)) return;
            seen.add(oc);
            rows.push([oc, r.colMap[oc] || r.map[o] || '', f.book || '', f.name || '', c.name]);
        });
    });
    rows.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    const w = window.open('', '_blank');
    if (!w) { showToast('새 창이 막혔어요. 팝업을 허용해 주세요.', 'error'); return; }
    const tr = rows.map(x => `<tr class="${x[0] === x[1] ? 'same' : ''}"><td>${bsEsc(x[0])}</td><td><b>${bsEsc(x[1])}</b></td><td>${bsEsc(x[2])}</td><td>${bsEsc(x[3])}</td><td>${bsEsc(x[4])}</td></tr>`).join('');
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>리담 코드 옛 · 새 대응표</title>
        <style>body{font:13px sans-serif;margin:16px;color:#222}h1{font-size:16px}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:3px 8px;text-align:left}tr.same td{color:#999}@media print{button{display:none}}</style></head>
        <body><h1>리담 코드 옛 · 새 대응표 — ${bsEsc(String(r.at || '').slice(0, 10))} 다시 매김 (직원용)</h1><p>회색 줄은 코드가 그대로인 것. <button onclick="print()">인쇄</button></p>
        <table><tr><th>옛 코드</th><th>새 코드</th><th>단가표</th><th>원단</th><th>색</th></tr>${tr}</table></body></html>`);
    w.document.close();
}

// ---- 책자 라벨 인쇄 (317번 · 결정 #506): 칩 코드를 쪽 차례로 A4 라벨지 칸에. 라벨에는 코드만 (손님도 칩을 봄) ----
//  332번 · 결정 #517: 라벨지는 폼텍 LQ-3676 하나(40 × 14mm · 가로 4 × 세로 19 = 76칸, 폼텍 워드 서식 3676.doc 값) — 칩 · 책등 같은 크기
//  워드 서식 값이라 실제 종이와 1mm 안팎 다를 수 있음 — 일반 종이에 뽑아 대 보고 여백 칸으로 맞춤(저장 안 함)
//  색은 책등 라벨에만(커튼 · 블라인드 두 색 띠), 칩 라벨은 검정 — 책등은 [책등 라벨만 모두]로 한 장에 모아 컬러로, 칩 라벨은 책자마다 흑백으로
const BS_LABEL_SIZES = {
    lq3676: { name: '폼텍 LQ-3676 · 76칸 · 40×14mm', cols: 4, rows: 19, w: 40, h: 14, top: 14, left: 17.5, gx: 5, fs: 6 }
};
const BS_SPINE_COLORS = { 커튼: '#8a4a22', 블라인드: '#3d5a6c' };      // 332번: 책등 색 띠 두 가지(사장님이 화면 확인 [느낌]으로 봄)
bookShelfUi.labelOpt = { size: 'lq3676', from: 1, to: 0, spine: false, heads: true, lines: true, top: null, left: null, gx: null };
// 332번: 책자가 커튼인지 블라인드인지 — 든 칩의 원단으로 셈(블라인드 칩이 더 많으면 블라인드, 아니면 커튼). 종류 표시는 두 가지만(결정 #517)
function bsBookKind(book) {
    let blind = 0, curtain = 0;
    (book.pages || []).forEach(p => (p || []).forEach(x => { const f = FABRIC_DB.find(y => y.id === x[0]); if (!f) return; if (typeof redamIsBlind === 'function' && redamIsBlind(f)) blind++; else curtain++; }));
    return blind > curtain ? '블라인드' : '커튼';
}
function bsLabelToggle() { bookShelfUi.label = !bookShelfUi.label; renderBookShelf(); }
function bsLabelSet(k, v) {
    const o = bookShelfUi.labelOpt;
    if (k === 'size') { o.size = BS_LABEL_SIZES[v] ? v : 'lq3676'; o.top = null; o.left = null; o.gx = null; }
    else if (k === 'spine' || k === 'heads' || k === 'lines') o[k] = !!v;
    else { const n = parseFloat(v); o[k] = isFinite(n) ? n : null; }
    renderBookShelf();
}
function bsLabelPanel(book) {
    const o = bookShelfUi.labelOpt, S = BS_LABEL_SIZES[o.size];
    const n = book.pages.length, top = o.top != null ? o.top : S.top, left = o.left != null ? o.left : S.left, gx = o.gx != null ? o.gx : S.gx;
    const notYet = typeof redamRenumLocked === 'function' && !redamRenumLocked();
    const ck = (k, t) => `<label class="inline-flex items-center gap-1"><input type="checkbox" ${o[k] ? 'checked' : ''} onchange="bsLabelSet('${k}', this.checked)">${t}</label>`;
    const mm = k => k === 'top' || k === 'left' || k === 'gx';
    const num = (k, v, w) => `<input type="number" value="${v}" step="${mm(k) ? '0.1' : '1'}" min="${mm(k) ? '0' : '1'}" onchange="bsLabelSet('${k}', this.value)" class="${w} px-1.5 py-1 border border-slate-300 rounded text-xs">`;
    return `<div class="mt-3 p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700 space-y-2">
        ${notYet ? '<p class="font-bold text-amber-800">아직 리담 코드를 다시 매기지 않았어요 — 다시 매기면 코드가 바뀌니, 매긴 뒤에 뽑으세요.</p>' : ''}
        <div class="flex flex-wrap items-center gap-2"><b>라벨지</b>
            <select onchange="bsLabelSet('size', this.value)" class="px-2 py-1 border border-slate-300 rounded bg-white">${Object.keys(BS_LABEL_SIZES).map(k => `<option value="${k}" ${k === o.size ? 'selected' : ''}>${BS_LABEL_SIZES[k].name}</option>`).join('')}</select>
            ${num('from', Math.max(1, Math.min(n, o.from || 1)), 'w-14')}쪽부터 ${num('to', o.to ? Math.min(n, o.to) : n, 'w-14')}쪽까지</div>
        <div class="flex flex-wrap items-center gap-3">${ck('spine', '이 책자 책등 라벨도 (첫 칸)')}${ck('heads', '쪽 머리 칸')}${ck('lines', '칸 선 (일반 종이 시험용)')}<span class="text-slate-500">책등 종류: ${bsBookKind(book)} (든 칩으로 정함)</span></div>
        <div class="flex flex-wrap items-center gap-2">여백 위 ${num('top', top, 'w-16')}mm · 왼쪽 ${num('left', left, 'w-16')}mm · 칸 사이 ${num('gx', gx, 'w-16')}mm</div>
        <div class="flex flex-wrap items-center gap-2"><button type="button" onclick="bsLabelPrint()" class="border rounded-lg px-3 py-2 font-bold bg-amber-800 text-white border-amber-900">인쇄 창 열기</button>
            <button type="button" onclick="bsSpinePrintAll()" class="border rounded-lg px-3 py-2 font-bold bg-white border-slate-300">책등 라벨만 모두 (컬러 한 장)</button>
            <button type="button" onclick="bsLabelToggle()" class="border rounded-lg px-3 py-2 font-bold bg-white border-slate-300">닫기</button>
            <span class="text-slate-500">먼저 일반 종이에 뽑아 라벨지에 대 보세요. 어긋나면 여백을 고쳐요.</span></div></div>`;
}
// 칸 목록: 책자 등 큰 글자 → (쪽마다) 쪽 머리 칸 → 칩 코드들 (놓인 차례). 색까지 코드가 없는 칩(번호 없음 · C014만)은 빼고 셈
function bsLabelCells(book, o) {
    const n = book.pages.length;
    const from = Math.max(1, Math.min(n, Math.floor(o.from) || 1)), to = Math.max(from, Math.min(n, Math.floor(o.to) || n));
    const cells = [];
    let skipped = 0;
    if (o.spine) cells.push({ t: 'spine', a: book.name, k: bsBookKind(book) });
    for (let p = from; p <= to; p++) {
        const codes = [];
        (book.pages[p - 1] || []).forEach(x => { const code = bsCode(x[0], x[1]); if (/-\d+$/.test(code)) codes.push(code); else skipped++; });
        if (!codes.length) continue;
        if (o.heads) cells.push({ t: 'head', a: `${book.name} ${p}쪽`, b: `${codes.length}개 · 붙이지 않는 칸` });
        codes.forEach(code => cells.push({ t: 'chip', a: code }));
    }
    cells.skipped = skipped;
    return cells;
}
function bsLabelPrint() {
    const ui = bookShelfUi, o = ui.labelOpt;
    const book = shelfBooks().find(b => b.id === ui.book);
    if (!book) return;
    const cells = bsLabelCells(book, o);
    if (!cells.some(c => c.t === 'chip')) { showToast('그 쪽들에 놓인 칩이 없어요.', 'info'); return; }
    bsLabelOpen(`${book.name} 책자 라벨`, cells, `칩 ${cells.filter(c => c.t === 'chip').length}개${cells.skipped ? ` · 코드가 없는 칩 ${cells.skipped}개는 뺐어요` : ''}`);
}
// 332번: 모든 책자의 책등 라벨만 한 장에 — 컬러는 이 한 장만 뽑으면 됨
function bsSpinePrintAll() {
    const books = shelfBooks();
    if (!books.length) { showToast('책자가 없어요.', 'info'); return; }
    bsLabelOpen('책등 라벨 (모든 책자)', books.map(b => ({ t: 'spine', a: b.name, k: bsBookKind(b) })), `책자 ${books.length}개 · 이 장은 컬러로 뽑으세요`);
}
// 인쇄 창: 칸 목록(cells)을 라벨지 칸에 차례로. 책등 칸 = 왼쪽 색 띠 · 큰 글자 · 세로 줄 · Re.dam · 커튼/블라인드 (가로로 읽게, 결정 #517)
function bsLabelOpen(title, cells, note) {
    const o = bookShelfUi.labelOpt, S = BS_LABEL_SIZES[o.size] || BS_LABEL_SIZES.lq3676;
    const per = S.cols * S.rows, sheets = [];
    for (let i = 0; i < cells.length; i += per) sheets.push(cells.slice(i, i + per));
    const top = o.top != null ? o.top : S.top, left = o.left != null ? o.left : S.left, gx = o.gx != null ? o.gx : S.gx;
    const logo = typeof redamLogoSVG === 'function' ? redamLogoSVG() : '<b>Re.dam</b>';
    const spineFs = name => Math.min(10, 16 / Math.max(1, String(name).length)).toFixed(1);      // '가'는 10mm, '가2'처럼 긴 이름은 작게
    const cell = c => c.t === 'chip' ? `<div class="c chip"><b>${bsEsc(c.a)}</b></div>`
        : c.t === 'spine' ? `<div class="c spine"><i style="background:${BS_SPINE_COLORS[c.k] || BS_SPINE_COLORS['커튼']}"></i><b style="font-size:${spineFs(c.a)}mm">${bsEsc(c.a)}</b><s></s><span class="tx">${logo}<em>${bsEsc(c.k || '커튼')}</em></span></div>`
        : `<div class="c head"><b>${bsEsc(c.a)}</b><span>${bsEsc(c.b)}</span></div>`;
    const w = window.open('', '_blank');
    if (!w) { showToast('새 창이 막혔어요. 팝업을 허용해 주세요.', 'error'); return; }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${bsEsc(title)}</title><style>
        @page { size: A4; margin: 0; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: sans-serif; color: #111; }
        .sheet { width: 210mm; height: 296.5mm; padding: ${top}mm 0 0 ${left}mm; display: grid; grid-template-columns: repeat(${S.cols}, ${S.w}mm); column-gap: ${gx}mm; grid-auto-rows: ${S.h}mm; align-content: start; page-break-after: always; break-after: page; overflow: hidden; }
        .sheet:last-child { page-break-after: auto; break-after: auto; }
        .c { display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; }
        .lines .c { outline: 0.1mm solid #bbb; outline-offset: -0.05mm; }
        .chip b { font: 700 ${S.fs}mm/1 ui-monospace, Menlo, Consolas, monospace; letter-spacing: 0.02em; }
        .spine { flex-direction: row; justify-content: flex-start; gap: 2mm; padding-right: 2mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .spine i { align-self: stretch; width: 3mm; flex: none; }
        .spine b { font-family: sans-serif; font-weight: 800; line-height: 1; min-width: 9mm; text-align: center; flex: none; }
        .spine s { width: 0.3mm; height: 9mm; background: #111; flex: none; }
        .spine .tx { display: flex; flex-direction: column; align-items: flex-start; gap: 1.4mm; }
        .spine .tx svg { display: block; height: 3mm; width: auto; }
        .spine .logo-dot { fill: #8a4a22; }
        .spine em { font: 700 3mm/1 sans-serif; font-style: normal; }
        .head { color: #666; border: 0.3mm dashed #999; font-size: 2.8mm; gap: 0.6mm; }
        .head b { font-size: 3.6mm; color: #333; }
        .bar { font: 13px sans-serif; padding: 10px 14px; background: #fff; border-bottom: 1px solid #ddd; position: sticky; top: 0; }
        @media screen { body { background: #e5e5e5; } .sheet { background: #fff; margin: 10px auto; box-shadow: 0 1px 4px rgba(0,0,0,.2); } }
        @media print { .bar { display: none; } }
    </style></head><body class="${o.lines ? 'lines' : ''}">
        <div class="bar"><b>${bsEsc(title)}</b> · ${bsEsc(S.name)} · ${sheets.length}장 · ${bsEsc(note)} — 인쇄 창에서 <b>배율 100% · 여백 없음</b>으로 뽑으세요. <button onclick="print()">인쇄</button></div>
        ${sheets.map(s => `<div class="sheet">${s.map(cell).join('')}</div>`).join('')}
    </body></html>`);
    w.document.close();
}
