(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['book-order.js']='20261464';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// 책자 순서 넣기 (315번 · 결정 #505 · #506) — 직원 화면 › 원단 › 책자 순서
//  사장님이 책자를 넘기며 쪽마다 칩을 놓인 차례대로 누르면 그 칩의 자리(책자 · 쪽)가 적힘
//  저장은 data.js shelf… 함수가 (리담 번호 저장소 안 bookShelf · 누를 때마다 저장 · 서버로)
// ==============================================================
const bookShelfUi = { book: null, page: 0, table: '', fab: null, onlyLeft: false, books: [], tables: [], fabs: [], colors: [], q: '', at: null, atKey: '', undo: [], seen: {}, overview: false };      // 348번: q = 찾는 글자 · at = 끼워 넣을 자리(null이면 끝) · undo = 되돌리기 쌓임 · seen = 책자마다 이 화면이 마지막으로 본 '고친 때' · overview = 한눈에 보기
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
// ---- 348번: 원단 찾기 · 오른쪽(원단 고르기) 칸 · 책자 한눈에 보기 ----
const BS_BTN = 'border rounded-lg px-3 py-2 text-xs font-bold min-h-[40px] disabled:opacity-40';
const BS_OFF = 'bg-white text-slate-600 border-slate-300', BS_ON = 'bg-amber-800 text-white border-amber-900';
function bsNorm(v) { return String(v == null ? '' : v).toLowerCase().replace(/\s+/g, ''); }
// 지금 책자에 아직 안 놓인 색 (다음 원단으로 넘어갈지는 이것으로 — 다른 책자에 이미 있는 원단을 둘째 책자에 넣을 때도 맞게)
function bsLeftHere(fid) { const bk = bookShelfUi.book; return bsColors(fid).filter(c => !redamSpotsOf(fid, c.name).some(x => x.book === bk)); }
// 오른쪽 상태: 찾는 글자가 있으면 모든 단가표에서(이름 · 영어 이름 · 단가표 · 리담 코드), 없으면 고른 단가표에서
function bsPickState() {
    const ui = bookShelfUi, q = bsNorm(ui.q);
    ui.tables = bsTables();
    if (!ui.tables.includes(ui.table)) ui.table = ui.tables[0] || '';
    if (q) {
        const nos = redamNoStore().fab, qc = q.replace(/-\d+$/, '');      // 라벨의 칩 코드(c014-2)를 쳐도 그 원단(c014)이 나오게
        ui.fabs = FABRIC_DB.filter(f => f && !f.sampleOnly && String(f.book || '').trim() && getFabricColors(f.id).length && ([f.name, f.engName, f.book].some(t => bsNorm(t).includes(q)) || (!!qc && bsNorm(nos[f.id]).includes(qc))));
    } else ui.fabs = bsFabrics(ui.table);
    if (!ui.fabs.find(f => f.id === ui.fab)) ui.fab = ui.fabs[0] ? ui.fabs[0].id : null;
    const all = ui.fab ? bsColors(ui.fab) : [];
    ui.colors = ui.onlyLeft ? all.filter(c => !redamSpotsOf(ui.fab, c.name).length) : all;
}
// 오른쪽 칸(원단 단추 · 통째로 놓기 · 색 칩). 찾기 칸에 글자를 칠 때는 이 칸만 다시 그림 — 찾기 칸까지 다시 만들면 한글 조합이 끊김
function bsPickHtml() {
    const ui = bookShelfUi, q = bsNorm(ui.q);
    const fabLeft = ui.fabs.reduce((n, f) => n + bsLeftOf(f.id).length, 0);
    const fabBtns = ui.fabs.map((f, i) => { const l = bsLeftOf(f.id).length, n = bsColors(f.id).length;
        return `<button type="button" onclick="bsPickFab(${i})" class="border rounded-lg px-2.5 py-1.5 text-xs font-bold ${f.id === ui.fab ? BS_ON : (l ? BS_OFF : 'bg-slate-50 text-slate-400 border-slate-200')}">${bsEsc(f.name)}${(typeof isCustomerHidden === 'function' && isCustomerHidden(f)) ? ' (숨김)' : ''}${q ? ` <span class="font-normal opacity-70">${bsEsc(f.book)}</span>` : ''} <span class="font-normal">${l ? `남은 ${l}/${n}` : '다 놓음'}</span></button>`; }).join('');
    const chips = ui.colors.map((c, i) => { const sp = redamSpotText(ui.fab, c.name);
        return `<button type="button" onclick="bsTapColor(${i})" class="flex flex-col items-center gap-1 p-1.5 border rounded-xl min-h-[44px] ${sp ? 'opacity-50 border-slate-200' : 'border-slate-300 bg-white'}">
            <i class="w-12 h-12 rounded-lg border border-slate-300" style="background:${bsEsc(bsFill(ui.fab, c.name))}"></i>
            <b class="text-xs text-slate-800">${bsEsc(bsColorText(c))}</b>
            <span class="font-mono text-[10px] text-amber-900">${bsEsc(bsCode(ui.fab, c.name))}</span>
            ${sp ? `<span class="text-[10px] text-slate-500">${bsEsc(sp)}</span>` : ''}</button>`; }).join('');
    const here = ui.fab ? bsLeftHere(ui.fab).length : 0, fname = ui.fab ? String(bsFabName(ui.fab)) : '';
    const short = bsEsc(fname.length > 12 ? fname.slice(0, 12) + '…' : fname);
    const acts = !here ? '<span class="text-xs font-bold text-slate-500">이 원단 색은 이 책자에 다 놓았어요</span>'
        : ui.at != null ? `<button type="button" onclick="bsPlaceAll(false)" class="${BS_BTN} ${BS_ON}">${short} ${here}색 여기에 끼워 넣기</button>`
        : `<button type="button" onclick="bsPlaceAll(true)" class="${BS_BTN} ${BS_ON}">${short} ${here}색 놓고 다음 쪽 ▶</button>
            <button type="button" onclick="bsPlaceAll(false)" class="${BS_BTN} ${BS_OFF}">이 쪽에만 놓기</button>`;
    return `<p class="text-xs text-slate-500 mt-2">${q ? `모든 단가표에서 찾은 원단 ${ui.fabs.length}개 · 남은 색 ${fabLeft}개` : `이 단가표 남은 색 ${fabLeft}개`}</p>
        <div class="flex flex-wrap gap-1.5 mt-2">${fabBtns || `<span class="text-xs text-slate-400">${q ? '맞는 원단이 없어요. 글자를 줄여서 찾아보세요.' : '색이 있는 원단이 없어요.'}</span>`}</div>
        ${ui.fab ? `${ui.at != null ? `<p class="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 mt-3">지금은 ${ui.at ? `${ui.at}번째 칩 뒤에` : '맨 앞에'} 끼워 넣는 중이에요<button type="button" onclick="bsSetAt(-1)" class="border border-amber-300 bg-white rounded px-2 py-1 text-[11px] font-bold">끝에 놓기</button></p>` : ''}
        <div class="flex flex-wrap items-center gap-1.5 mt-3">
            ${acts}
            <button type="button" onclick="bsToggleLeft()" class="${BS_BTN} ${ui.onlyLeft ? BS_ON : BS_OFF}">안 놓인 것만 보기</button>
            <span class="text-xs text-slate-500">남은 색 ${bsLeftOf(ui.fab).length}개</span>
        </div>
        <p class="text-[11px] text-slate-500 mt-1">아래 색 차례(공장 번호 차례)가 실물과 같으면 [… 놓고 다음 쪽 ▶], 다르면 칩을 실물 차례대로 하나씩 누르세요.</p>
        <div class="grid gap-1.5 mt-2" style="grid-template-columns:repeat(auto-fill,minmax(84px,1fr))">${chips || '<span class="text-xs text-slate-400">다 놓았어요.</span>'}</div>` : ''}`;
}
// 책자 한눈에 보기: 쪽마다 든 원단과 색 수. 실물 책자를 넘기며 대조하고, 줄을 누르면 그 쪽으로
function bsOverviewHtml(book) {
    const rows = book.pages.map((pg, pi) => {
        const by = [];
        pg.forEach(x => { const last = by[by.length - 1]; if (last && last.fid === x[0]) last.n++; else by.push({ fid: x[0], n: 1 }); });
        const txt = by.length ? by.map(r => `${bsEsc(bsFabName(r.fid))} ${r.n}`).join(' · ') : '<span class="text-slate-400">빈 쪽</span>';
        return `<button type="button" onclick="bsGoPage(${pi})" style="break-inside:avoid" class="block w-full text-left px-2 py-1.5 border-b border-slate-100 text-xs ${pi === bookShelfUi.page ? 'bg-amber-50 font-bold' : ''}"><b class="inline-block w-10 text-slate-500">${pi + 1}쪽</b>${txt}</button>`;
    }).join('');
    const chipN = book.pages.reduce((m, p) => m + p.length, 0);
    return `<div class="mt-4 pt-3 border-t border-slate-200">
        <h4 class="text-xs font-bold text-slate-700">${bsEsc(book.name)} 책자 한눈에 보기 — ${book.pages.length}쪽 · 칩 ${chipN}개 <span class="font-normal text-slate-500">(실물 책자를 넘기며 대조하세요. 줄을 누르면 그 쪽으로 가요)</span></h4>
        <div class="mt-1" style="columns:3 220px;column-gap:16px">${rows}</div></div>`;
}

function renderBookShelf() {
    const box = document.getElementById('bookShelfCard');
    if (!box || typeof shelfBooks !== 'function' || !Array.isArray(FABRIC_DB)) return;
    const ui = bookShelfUi;
    ui.books = shelfBooks();
    if (!ui.books.find(b => b.id === ui.book)) { ui.book = ui.books[0] ? ui.books[0].id : null; ui.page = 0; }
    const book = ui.books.find(b => b.id === ui.book) || null;
    const pages = book ? book.pages : [];
    if (ui.page > pages.length - 1) ui.page = Math.max(0, pages.length - 1);
    bsPickState();      // 348번: 오른쪽(단가표 · 찾기 · 원단 · 색) 상태
    const atKey = ui.book + '|' + ui.page;
    if (ui.atKey !== atKey) { ui.atKey = atKey; ui.at = null; }      // 348번: 책자 · 쪽이 바뀌면 끼워 넣을 자리는 끝으로
    const left = shelfUnplaced();
    // 348번: '남은 색' 셈 · 원단 단추 · 색 칩은 bsPickHtml()이 그림
    const btn = 'border rounded-lg px-3 py-2 text-xs font-bold min-h-[40px] disabled:opacity-40';
    const off = 'bg-white text-slate-600 border-slate-300', on = 'bg-amber-800 text-white border-amber-900';

    const bookBtns = ui.books.map((b, i) => `<button type="button" onclick="bsPickBook(${i})" class="${btn} ${b.id === ui.book ? on : off}">${bsEsc(b.name)}</button>`).join('')
        + `<button type="button" onclick="bsNewBook()" class="${btn} ${off} border-dashed">+ 새 책자</button>`;
    const pageBtns = pages.map((p, i) => `<button type="button" onclick="bsGoPage(${i})" class="border rounded px-2 py-1 text-[11px] font-bold ${i === ui.page ? on : off}">${i + 1}${p.length ? '' : '·'}</button>`).join('');
    const cur = pages[ui.page] || [];
    if (ui.at != null && (ui.at < 0 || ui.at >= cur.length)) ui.at = null;      // 348번: 끼워 넣을 자리가 끝이면 '끝에 놓기'와 같음
    const atMark = `<li class="flex items-center gap-2 py-1.5 px-2 my-0.5 rounded bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900">▶ 다음 칩은 여기에 끼워 넣어요<button type="button" onclick="bsSetAt(-1)" class="ml-auto border border-amber-300 bg-white rounded px-2 py-1 text-[11px] font-bold">끝에 놓기</button></li>`;
    const mv = 'border border-slate-200 rounded bg-white text-slate-600 text-[11px] font-bold min-w-[36px] min-h-[36px] disabled:opacity-40';
    const placed = cur.map((x, si) => `${ui.at === si ? atMark : ''}<li onclick="bsSetAt(${si + 1})" class="flex items-center gap-2 py-1 border-b border-slate-100 text-xs cursor-pointer">
            <span class="w-5 text-slate-400 text-right">${si + 1}</span>
            <i class="w-6 h-6 rounded border border-slate-300 flex-shrink-0" style="background:${bsEsc(bsFill(x[0], x[1]))}"></i>
            <b class="font-mono text-amber-900 whitespace-nowrap flex-shrink-0">${bsEsc(bsCode(x[0], x[1]))}</b>
            <span class="text-slate-600 truncate">${bsEsc(bsFabName(x[0]))} ${bsEsc(x[1])}${/^\d+$/.test(x[1]) ? '번' : ''}</span>
            <span class="ml-auto flex items-center gap-1 flex-shrink-0"><button type="button" onclick="event.stopPropagation(); bsMoveChip(${si}, -1)" class="${mv}" ${si === 0 ? 'disabled' : ''} aria-label="한 칸 앞으로">▲</button><button type="button" onclick="event.stopPropagation(); bsMoveChip(${si}, 1)" class="${mv}" ${si === cur.length - 1 ? 'disabled' : ''} aria-label="한 칸 뒤로">▼</button><button type="button" onclick="event.stopPropagation(); bsUnplace(${si})" class="text-[11px] text-rose-500 font-bold px-2 min-h-[36px]">빼기</button></span></li>`).join('');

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
            ${pages.length > 1 ? `<button type="button" onclick="bsMovePage(-1)" class="${btn} ${off}" ${ui.page === 0 ? 'disabled' : ''}>이 쪽을 앞으로</button><button type="button" onclick="bsMovePage(1)" class="${btn} ${off}" ${ui.page >= pages.length - 1 ? 'disabled' : ''}>이 쪽을 뒤로</button>` : ''}
            ${cur.length ? `<button type="button" onclick="bsClearPage()" class="${btn} bg-white text-rose-600 border-rose-200">이 쪽 칩 모두 빼기</button>` : ''}
        </div>
        <div class="flex flex-wrap gap-1.5 mt-2">
            <button type="button" onclick="bsUndo()" class="${btn} ${off}" ${ui.undo.length ? '' : 'disabled'}>방금 것 되돌리기${ui.undo.length ? ` (${ui.undo.length})` : ''}</button>
            <button type="button" onclick="bsToggleOverview()" class="${btn} ${ui.overview ? on : off}">책자 한눈에 보기</button>
        </div>
        <h4 class="text-xs font-bold text-slate-700 mt-4">${bsEsc(book.name)} ${ui.page + 1}쪽에 놓은 칩 (${cur.length}개 · 놓은 차례)</h4>
        ${cur.length ? '<p class="text-[11px] text-slate-500">줄을 누르면 다음 칩이 그 줄 뒤에 끼워져요. ▲ ▼는 한 칸씩 옮겨요. <button type="button" onclick="bsSetAt(0)" class="underline font-bold text-slate-600 px-1 py-1">맨 앞에 끼우기</button></p>' : ''}
        <ul class="mt-1">${placed || '<li class="text-xs text-slate-400 py-2">아직 없음 — 오른쪽에서 원단을 고르고 [… 놓고 다음 쪽 ▶]을 누르거나, 칩을 놓인 차례대로 누르세요.</li>'}</ul>`;

    const tableOpts = ui.tables.map((t, i) => `<option value="${i}" ${t === ui.table ? 'selected' : ''}>${bsEsc(t)}</option>`).join('');

    box.innerHTML = `
        <h3 class="font-bold text-sm text-slate-900">책자 순서 넣기</h3>
        <p class="text-xs text-slate-500 mt-1">책자를 넘기며 쪽마다 오른쪽에서 원단을 고르세요. 화면의 색 차례가 실물과 같으면 [… 놓고 다음 쪽 ▶], 다르면 칩을 실물 차례대로(왼쪽→오른쪽, 위→아래) 하나씩 누르세요. 슬랫 · 낱장 묶음처럼 쪽이 없는 책자는 원단 하나를 한 쪽으로 넣으세요. 누를 때마다 저장돼요. 앱에 없는 칩은 건너뛰면 돼요. 손님 화면 · 견적서에는 자리가 안 나가요.</p>
        <p class="text-xs font-bold text-slate-700 mt-2">아직 책자에 안 든 원단 ${left.fabrics}개 · 색 ${left.colors}개</p>
        ${bsRenumBar()}
        <div class="grid gap-4 mt-3" style="grid-template-columns:minmax(260px,2fr) 3fr">
            <div><div class="flex flex-wrap gap-1.5">${bookBtns}</div>${leftCol}</div>
            <div>
                <div class="flex flex-wrap items-center gap-2">
                    <select id="bsTableSel" onchange="bsPickTable(this.value)" ${bsNorm(ui.q) ? 'disabled' : ''} class="px-2 py-2 border border-slate-300 rounded-lg text-sm font-bold bg-white">${tableOpts}</select>
                    <input type="search" id="bsSearchBox" value="${bsEsc(ui.q)}" oninput="bsSearch(this.value)" placeholder="원단 이름 · 리담 코드로 찾기 (모든 단가표)" autocomplete="off" class="flex-1 min-w-[180px] px-3 py-2 border border-slate-300 rounded-lg text-sm">
                </div>
                <div id="bsPickArea">${bsPickHtml()}</div>
            </div>
        </div>
        ${ui.overview && book ? bsOverviewHtml(book) : ''}`;
    if (book) ui.seen[book.id] = (shelfRaw()[book.id] || {}).at;      // 348번: 이 화면이 마지막으로 본 '고친 때' — 되돌리기 전에 다른 기기가 고쳤는지 봄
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
function bsInsertPage() { if (bookShelfUi.book) { bsSnap(); shelfInsertPage(bookShelfUi.book, bookShelfUi.page); } renderBookShelf(); }
function bsRemovePage() { if (!shelfRemovePage(bookShelfUi.book, bookShelfUi.page)) showToast('칩이 있는 쪽은 뺄 수 없어요.', 'info'); renderBookShelf(); }
function bsUnplace(si) { const ui = bookShelfUi; bsSnap(); shelfUnplace(ui.book, ui.page, si); if (ui.at != null && si < ui.at) ui.at--; renderBookShelf(); }
function bsPickTable(i) { bookShelfUi.table = bookShelfUi.tables[Number(i)] || ''; bookShelfUi.fab = null; renderBookShelf(); }
function bsPickFab(i) { const f = bookShelfUi.fabs[i]; if (f) { bookShelfUi.fab = f.id; if (bsNorm(bookShelfUi.q)) bookShelfUi.table = String(f.book || '').trim(); } renderBookShelf(); }      // 348번: 찾아서 고른 원단이면 단가표도 그쪽으로
function bsToggleLeft() { bookShelfUi.onlyLeft = !bookShelfUi.onlyLeft; renderBookShelf(); }
// 한 원단의 색을 다 놓으면 같은 단가표의 다음 원단(남은 색이 있는 것)으로
function bsNextFabIfDone(quiet) {      // 348번: quiet면 알림 없이 다음 원단만 돌려줌(부른 쪽이 알림 하나로 묶음)
    const ui = bookShelfUi;
    if (!ui.fab || bsLeftHere(ui.fab).length) return null;      // 348번: '지금 책자에' 이 원단 색을 다 놓았을 때만 넘어감
    if (bsNorm(ui.q)) { const f = FABRIC_DB.find(x => x.id === ui.fab); ui.q = ''; if (f) ui.table = String(f.book || '').trim(); ui.fabs = bsFabrics(ui.table); }      // 348번: 찾아서 놓았으면 찾기를 지우고 그 단가표의 다음 원단으로
    const i = ui.fabs.findIndex(f => f.id === ui.fab);
    const next = i < 0 ? null : (ui.fabs.slice(i + 1).find(f => bsLeftOf(f.id).length) || null);      // 348번: 뒤쪽 원단만 — 묻지 않고 놓으니, 앞에서 건너뛴 원단으로 저절로 돌아가지 않게
    if (next) { ui.fab = next.id; if (!quiet) showToast(`다음 원단: ${next.name}`, 'info'); }
    return next;
}
async function bsTapColor(i) {
    const ui = bookShelfUi, c = ui.colors[i];
    if (Date.now() < (ui.hold || 0)) return;      // 손가락이 두 번 닿아 판이 바뀐 자리의 다른 칩이 놓이지 않게
    if (!ui.book) { showToast('먼저 왼쪽에서 책자를 고르거나 만드세요.', 'info'); return; }
    if (!c || !ui.fab) return;
    const here = redamSpotsOf(ui.fab, c.name).filter(x => x.book === ui.book);
    if (here.length && !(await askConfirm(`이 칩은 이미 이 책자 ${here.map(x => x.page + '쪽').join(' · ')}에 있어요. 한 번 더 놓을까요?`))) return;
    bsSnap();
    shelfPlace(ui.book, ui.page, ui.fab, c.name, ui.at);      // 348번: 끼워 넣을 자리가 있으면 거기에
    if (ui.at != null) ui.at++;
    ui.hold = Date.now() + 400;
    bsNextFabIfDone();
    renderBookShelf();
}
async function bsPlaceAll(next) {      // 348번: 묻지 않고 놓음([방금 것 되돌리기]가 있음). next면 놓은 뒤 다음 쪽으로(마지막 쪽이면 빈 쪽을 하나 만듦)
    const ui = bookShelfUi;
    if (Date.now() < (ui.hold || 0)) return;      // 두 번 닿아 다음 원단까지 놓이지 않게
    if (!ui.book) { showToast('먼저 왼쪽에서 책자를 고르거나 만드세요.', 'info'); return; }
    const names = bsColors(ui.fab).filter(c => !redamSpotsOf(ui.fab, c.name).some(x => x.book === ui.book)).map(c => c.name);
    if (!names.length) { showToast('이 원단 색은 이미 이 책자에 다 있어요.', 'info'); return; }
    let put = names;
    const fresh = names.filter(nm => !redamSpotsOf(ui.fab, nm).length);      // 어느 책자에도 아직 없는 색
    if (fresh.length && fresh.length < names.length) {      // 한 원단의 색이 두 책자에 나뉘어 있을 때만 한 번 물음(다른 책자 것이 또 놓이지 않게)
        ui.hold = Date.now() + 600000;
        const all = await askDialog(`${bsFabName(ui.fab)} 색 ${names.length}개 가운데 ${names.length - fresh.length}개는 이미 다른 책자에 놓여 있어요.`, { yes: `${names.length}개 모두 놓기`, no: `안 놓인 ${fresh.length}개만` });
        ui.hold = 0;
        if (!all) put = fresh;
    }
    bsSnap();
    const fabName = bsFabName(ui.fab), pageNo = ui.page + 1, at = ui.at;
    const n = shelfPlace(ui.book, ui.page, ui.fab, put, at);
    ui.at = null;      // 통째로 끼워 넣은 뒤에는 끝으로 — 다음 원단이 가운데에 섞이지 않게
    if (next && at == null) { const b = shelfBooks().find(x => x.id === ui.book); if (b && ui.page + 1 >= b.pages.length) shelfInsertPage(b.id, b.pages.length); ui.page++; }
    ui.hold = Date.now() + 600;
    const nx = bsNextFabIfDone(true);
    showToast(`${fabName} 색 ${n}개 → ${pageNo}쪽${at != null ? (at ? ` ${at}번째 칩 뒤에 끼워 넣음` : ' 맨 앞에 끼워 넣음') : ''}${nx ? ` · 다음 원단: ${nx.name}` : ''}`, 'success');
    renderBookShelf();
}

// ---- 348번: 원단 찾기 · 되돌리기 · 끼워 넣기 · 차례 바꾸기 · 쪽 옮기기 ----
// 찾기 칸에 칠 때: 오른쪽 칸(bsPickArea)만 다시 그림. 이름이 딱 맞는 원단(없으면 첫째)을 고름. 찾기를 다 지우면 고른 원단의 단가표로 돌아감
function bsSearch(v) {
    const ui = bookShelfUi, was = bsNorm(ui.q), now = bsNorm(v);
    ui.q = String(v || '');
    if (was === now) return;      // 한글 조합이 끝나며 같은 글자로 한 번 더 불릴 때는 다시 그리지 않음(누르던 단추가 바뀌지 않게)
    if (was && !now && ui.fab) { const f = FABRIC_DB.find(x => x.id === ui.fab); if (f && String(f.book || '').trim()) ui.table = String(f.book).trim(); }
    bsPickState();
    if (now) { const hit = ui.fabs.find(f => bsNorm(f.name) === now) || ui.fabs[0]; if (hit && hit.id !== ui.fab) { ui.fab = hit.id; bsPickState(); } }
    const box = document.getElementById('bsPickArea'), sel = document.getElementById('bsTableSel');
    if (box) box.innerHTML = bsPickHtml();
    if (sel) { sel.value = String(ui.tables.indexOf(ui.table)); sel.disabled = !!now; }
}
// 되돌리기: 책자의 쪽 묶음과 그때 화면(쪽 · 끼워 넣을 자리 · 고른 원단 · 찾는 글자)을 고치기 바로 전 모습으로 쌓아 둠(이 화면을 열어 둔 동안 · 30번까지)
function bsSnap() {
    const ui = bookShelfUi, b = shelfRaw()[ui.book];
    if (!b) return;
    ui.undo.push({ book: ui.book, page: ui.page, at: ui.at, fab: ui.fab, table: ui.table, q: ui.q, pages: JSON.parse(JSON.stringify(shelfPagesOf(b))) });
    if (ui.undo.length > 30) ui.undo.shift();
}
function bsUndo() {
    const ui = bookShelfUi;
    if (Date.now() < (ui.hold || 0)) return;      // 두 번 닿아 두 단계가 사라지지 않게
    const u = ui.undo.pop();
    if (!u) { showToast('되돌릴 것이 없어요.', 'info'); return; }
    const b = shelfRaw()[u.book];
    if (!b || b.gone || (ui.seen[u.book] && b.at !== ui.seen[u.book])) {      // 그 사이 다른 기기에서 고친 책자면 옛 모습으로 덮지 않음
        ui.undo = [];
        showToast('그 사이 이 책자가 다른 곳에서 바뀌어 되돌리기를 비웠어요. 지금 모습 그대로예요.', 'info');
        renderBookShelf(); return;
    }
    shelfSetPages(u.book, u.pages);
    ui.book = u.book; ui.page = u.page; ui.fab = u.fab; ui.table = u.table; ui.q = u.q;
    ui.atKey = u.book + '|' + u.page; ui.at = u.at;
    ui.hold = Date.now() + 400;
    showToast('한 단계 되돌렸어요.', 'info');
    renderBookShelf();
}
function bsSetAt(n) { bookShelfUi.at = n < 0 ? null : n; renderBookShelf(); }
function bsMoveChip(si, dir) {
    const ui = bookShelfUi;
    if (Date.now() < (ui.hold || 0)) return;      // 두 번 닿아 제자리로 돌아오지 않게
    bsSnap();
    if (shelfMoveChip(ui.book, ui.page, si, dir)) ui.hold = Date.now() + 250; else ui.undo.pop();
    renderBookShelf();
}
function bsMovePage(dir) {
    const ui = bookShelfUi;
    if (Date.now() < (ui.hold || 0)) return;
    bsSnap();
    if (shelfMovePage(ui.book, ui.page, dir)) { ui.page += dir < 0 ? -1 : 1; ui.hold = Date.now() + 250; } else ui.undo.pop();
    renderBookShelf();
}
async function bsClearPage() {
    const ui = bookShelfUi, b = shelfBooks().find(x => x.id === ui.book);
    const n = b && b.pages[ui.page] ? b.pages[ui.page].length : 0;
    if (!n) return;
    if (!(await askConfirm(`${b.name} ${ui.page + 1}쪽에 놓은 칩 ${n}개를 모두 빼요. ([방금 것 되돌리기]로 돌릴 수 있어요)`, { danger: true }))) return;
    bsSnap();
    shelfSetPages(b.id, b.pages.map((p, i) => i === ui.page ? [] : p));
    ui.at = null;
    renderBookShelf();
}
function bsToggleOverview() { bookShelfUi.overview = !bookShelfUi.overview; renderBookShelf(); }

// ---- 리담 코드 한 번 다시 매기기 (316번 · 결정 #506) ----
function bsRenumBar() {
    const r = redamNoStore().renum, btn = 'border rounded-lg px-3 py-2 text-xs font-bold min-h-[40px]';
    if (r && !r.undoneAt) return `<div class="flex flex-wrap items-center gap-2 mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs">
        <b class="text-amber-900">리담 코드는 ${bsEsc(r.at ? localYmd(new Date(r.at)).slice(5) : '')}에 책자 차례로 다시 매겼어요 (잠김 — 새 색은 그 원단 끝 번호)</b>
        <button type="button" onclick="bsRenumTable()" class="${btn} bg-white border-amber-300 text-amber-900">옛 · 새 코드 표</button>
        <button type="button" onclick="bsRenumUndo()" class="${btn} bg-white border-rose-200 text-rose-600">되돌리기</button></div>`;
    return `<div class="flex flex-wrap items-center gap-2 mt-2 text-xs">
        <button type="button" onclick="bsRenumber()" class="${btn} bg-white border-amber-400 text-amber-900">리담 코드 다시 매기기 (한 번만)</button>
        <button type="button" onclick="bsRenumPreview()" class="${btn} bg-white border-slate-300 text-slate-700">새 코드 미리 보기</button>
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
    const tr = rows.map(x => `<tr class="${x[0] === x[1] ? 'same' : ''}"><td>${bsEsc(x[0])}</td><td><b>${bsEsc(x[1])}</b></td><td>${bsEsc(x[2])}</td><td>${bsEsc(x[3])}</td><td>${bsEsc(x[4])}</td></tr>`).join('');
    bsOpenPrintPage(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>리담 코드 옛 · 새 대응표</title>
        <style>body{font:13px sans-serif;margin:16px;color:#222}h1{font-size:16px}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:3px 8px;text-align:left}tr.same td{color:#999}@media print{button{display:none}}</style></head>
        <body><h1>리담 코드 옛 · 새 대응표 — ${bsEsc(String(r.at || '').slice(0, 10))} 다시 매김 (직원용)</h1><p>회색 줄은 코드가 그대로인 것. <button onclick="print()">인쇄</button></p>
        <table><tr><th>옛 코드</th><th>새 코드</th><th>단가표</th><th>원단</th><th>색</th></tr>${tr}</table></body></html>`);
}

// 348번: 다시 매기기 전에 새 코드를 미리 봄 — 저장소는 안 바꾸고 새 창 표만. 직원만
//  책자에 놓인 줄은 책자 → 쪽 → 놓인 차례(실물을 넘기며 대조), 안 든 줄은 그 뒤에 새 코드 차례. 놓였는데 아직 색 번호가 없는 칩도 줄로 보임
function bsRenumPreview() {
    if (redamRenumLocked()) { renderBookShelf(); return; }
    const p = redamRenumberPlan(), seen = new Set(), rows = [];
    FABRIC_DB.forEach(f => {
        if (!f || f.sampleOnly) return;
        getFabricColors(f.id).forEach(c => {
            const oc = redamNo(f.id, c.name), has = /-\d+$/.test(oc), sp = redamSpotsOf(f.id, c.name)[0] || null;
            if (!has && !sp) return;
            const k = has ? oc : f.id + '|' + c.name;
            if (seen.has(k)) return;
            seen.add(k);
            rows.push({ nw: has ? (p.colMap[oc] || '') : '(누를 때 붙어요)', old: has ? oc : '번호 없음', spot: redamSpotText(f.id, c.name), sp, book: f.book || '', name: f.name || '', color: c.name });
        });
    });
    const key = code => { const m = /^([A-Z])(\d+)-(\d+)$/.exec(code); return m ? [m[1], Number(m[2]), Number(m[3])] : ['~', 0, 0]; };
    rows.sort((a, b) => {
        if (a.sp && b.sp) return (a.sp.bi - b.sp.bi) || (a.sp.page - b.sp.page) || (a.sp.slot - b.sp.slot);
        if (a.sp || b.sp) return a.sp ? -1 : 1;
        const x = key(a.nw), y = key(b.nw);
        return (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0) || (x[1] - y[1]) || (x[2] - y[2]);
    });
    const tr = rows.map(r => `<tr class="${r.sp ? '' : 'out'}"><td><b>${bsEsc(r.nw)}</b></td><td>${bsEsc(r.old)}</td><td>${bsEsc(r.spot || '책자에 아직 없음')}</td><td>${bsEsc(r.book)}</td><td>${bsEsc(r.name)}</td><td>${bsEsc(r.color)}</td></tr>`).join('');
    bsOpenPrintPage(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>리담 새 코드 미리 보기</title>
        <style>body{font:13px sans-serif;margin:16px;color:#222}h1{font-size:16px}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:3px 8px;text-align:left}tr.out td{color:#999}@media print{button{display:none}}</style></head>
        <body><h1>리담 새 코드 미리 보기 — 아직 바뀐 것은 없어요 (직원용)</h1>
        <p>지금 [리담 코드 다시 매기기]를 누르면 이렇게 돼요: 바뀌는 코드 ${p.changed}개 · 책자에 놓인 원단 ${p.placedFabrics}개 · 아직 책자에 안 든 원단 ${p.left.fabrics}개 · 색 ${p.left.colors}개. 위쪽은 책자에 놓인 차례 그대로예요 — 책자를 넘기며 맞는지 보세요. 회색 줄은 책자에 안 든 것(놓인 것 다음 번호). <button onclick="print()">인쇄</button></p>
        <table><tr><th>새 코드</th><th>지금 코드</th><th>책자 자리</th><th>단가표</th><th>원단</th><th>색</th></tr>${tr}</table></body></html>`);
}

// 356번: 인쇄용 장(라벨 · 새 코드 미리 보기 · 옛·새 대응표)을 띄움.
//  PC · 폰 크롬: 예전처럼 새 창. 탭 앱(껍데기 앱 — window.__redamApp가 있음): 새 창은 사진 보기 덧창이라 단추 · 인쇄가 안 됨
//  → 본 화면 위에 덮어 띄우고(그림자 칸이라 앱 글꼴 · 칸과 안 섞임), [인쇄]는 본 화면 인쇄 = 안드로이드 인쇄 창(프린터 · PDF로 저장)
function bsOpenPrintPage(html) {
    if (!window.__redamApp) {
        const w = window.open('', '_blank');
        if (!w) { showToast('새 창이 막혔어요. 팝업을 허용해 주세요.', 'error'); return; }
        w.document.write(html);
        w.document.close();
        return;
    }
    bsInPageClose();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    let css = Array.from(doc.querySelectorAll('style')).map(s => s.textContent).join('\n');
    const page = (css.match(/@page\s*\{[^}]*\}/) || [''])[0];      // 라벨은 '@page { size: A4; margin: 0; }' — 그림자 칸 안에선 안 먹어서 본 문서로 올림
    css = css.replace(/@page\s*\{[^}]*\}/g, '').replace(/\bbody\b/g, '.bsp-body');
    const host = document.createElement('div');
    host.id = 'bsPrintHost';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>:host { all: initial; display: block; position: fixed; inset: 0; z-index: 2147483000; overflow: auto; background: #fff; }
        .bsp-body { font-family: sans-serif; color: #111; min-height: 100%; }
        .bsp-close { position: fixed; top: 8px; right: 12px; z-index: 2; font: 700 15px sans-serif; padding: 10px 18px; border: 1px solid #999; border-radius: 8px; background: #fff; }
        @media print { :host { position: static; overflow: visible; background: #fff; } .bsp-close { display: none; } }
        ${css}</style><div class="bsp-body ${doc.body.className || ''}">${doc.body.innerHTML}</div><button type="button" class="bsp-close" onclick="bsInPageClose()">닫기</button>`;
    const pc = document.createElement('style');
    pc.id = 'bsPrintCss';
    pc.textContent = `${page}
        @media print { html, body { overflow: visible !important; height: auto !important; min-height: 0 !important; background: #fff !important; }
            body > *:not(#bsPrintHost) { display: none !important; }
            html body > #bsPrintHost { display: block !important; } }`;      // style.css 인쇄 규칙(견적서 #printSheet만 남김)을 이 장이 이김
    document.head.appendChild(pc);
    document.body.appendChild(host);
    // 앱 화면 중 글자 속 'display: … !important'로 켜 둔 것(예: 시작 화면 칸)은 위 인쇄 규칙을 이겨서 라벨을 덮음 → 열려 있는 동안 직접 숨기고 닫을 때 되돌림(ticket.js isolatePrintSheet와 같은 방식)
    bsInPageClose.hidden = [];
    Array.from(document.body.children).forEach(el => {
        if (el === host || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
        bsInPageClose.hidden.push([el, el.style.getPropertyValue('display'), el.style.getPropertyPriority('display')]);
        el.style.setProperty('display', 'none', 'important');
    });
    bsInPageClose.title = document.title;
    document.title = doc.title || document.title;      // 안드로이드 인쇄 창의 PDF 파일 이름
}
function bsInPageClose() {
    const h = document.getElementById('bsPrintHost'), c = document.getElementById('bsPrintCss');
    if (h) h.remove();
    if (c) c.remove();
    (bsInPageClose.hidden || []).forEach(([el, v, p]) => { if (v) el.style.setProperty('display', v, p); else el.style.removeProperty('display'); });
    bsInPageClose.hidden = null;
    if (bsInPageClose.title) { document.title = bsInPageClose.title; bsInPageClose.title = null; }
}
// ---- 책자 라벨 인쇄 (317번 · 결정 #506): 칩 코드를 쪽 차례로 A4 라벨지 칸에. 라벨에는 코드만 (손님도 칩을 봄) ----
//  332번 · 결정 #517: 라벨지는 폼텍 LQ-3676 하나(40 × 14mm · 가로 4 × 세로 19 = 76칸, 폼텍 워드 서식 3676.doc 값) — 칩 · 책등 같은 크기
//  워드 서식 값이라 실제 종이와 1mm 안팎 다를 수 있음 — 일반 종이에 뽑아 대 보고 여백 칸으로 맞춤(저장 안 함)
//  색은 책등 라벨에만(커튼 · 블라인드 두 색 띠), 칩 라벨은 검정 — 책등은 [책등 라벨만 모두]로 한 장에 모아 컬러로, 칩 라벨은 책자마다 흑백으로
const BS_LABEL_SIZES = {
    lq3676: { name: '폼텍 LQ-3676 · 76칸 · 40×14mm', cols: 4, rows: 19, w: 40, h: 14, top: 14, left: 17.5, gx: 5, fs: 6 }
};
const BS_SPINE_COLORS = { 커튼: '#2a2723', 블라인드: '#3d5a6c' };      // 332번: 책등 색 띠 두 가지(사장님이 화면 확인 [느낌]으로 봄)
bookShelfUi.labelOpt = { size: 'lq3676', from: 1, to: 0, spine: false, lines: true, top: null, left: null, gx: null };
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
    else if (k === 'spine' || k === 'lines') o[k] = !!v;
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
        <div class="flex flex-wrap items-center gap-3">${ck('spine', '이 책자 책등 라벨도 (첫 칸)')}${ck('lines', '칸 선 (일반 종이 시험용)')}<span class="text-slate-500">책등 종류: ${bsBookKind(book)} (든 칩으로 정함)</span></div>
        <div class="flex flex-wrap items-center gap-2">여백 위 ${num('top', top, 'w-16')}mm · 왼쪽 ${num('left', left, 'w-16')}mm · 칸 사이 ${num('gx', gx, 'w-16')}mm</div>
        <div class="flex flex-wrap items-center gap-2"><button type="button" onclick="bsLabelPrint()" class="border rounded-lg px-3 py-2 font-bold bg-amber-800 text-white border-amber-900">인쇄 창 열기</button>
            <button type="button" onclick="bsChipPrintAll()" class="border rounded-lg px-3 py-2 font-bold bg-white border-slate-300">모든 책자 칩 라벨 한꺼번에</button>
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
// 357번: 모든 책자의 칩 라벨을 책자 차례 → 쪽 → 놓인 차례로 이어서 한 번에(책자마다 뽑으면 장마다 남던 칸이 덜 남게). 책등 칸 없이 코드만
function bsChipPrintAll() {
    const books = shelfBooks(), cells = [];
    let skipped = 0;
    books.forEach(b => (b.pages || []).forEach(pg => (pg || []).forEach(x => { const code = bsCode(x[0], x[1]); if (/-\d+$/.test(code)) cells.push({ t: 'chip', a: code }); else skipped++; })));
    if (!cells.length) { showToast('책자에 놓인 칩이 없어요.', 'info'); return; }
    bsLabelOpen('모든 책자 칩 라벨', cells, `책자 ${books.length}개 · 칩 ${cells.length}개${skipped ? ` · 코드가 없는 칩 ${skipped}개는 뺐어요` : ''}`);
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
    bsOpenPrintPage(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${bsEsc(title)}</title><style>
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
        .spine .logo-dot { fill: #d6a466; }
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
}
