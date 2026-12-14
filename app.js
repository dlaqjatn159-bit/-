(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['app.js']='20261538';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// app.js — 화면 전환(고객 / 직원), 직원 PIN, 직원 화면(견적 입력)
// ==============================================================

// 오류 알림: 직원 모드에서는 자세한 내용을, 고객 모드에서는 조용히 기록만 합니다.
window.onerror = function(msg, url, lineNo) {
    console.error('[오류]', msg, url, lineNo);
    if (typeof appMode !== 'undefined' && appMode === 'staff') {
        const errorBox = document.createElement('div');
        errorBox.style.cssText = 'position:fixed;top:10px;left:10px;right:10px;background:#b91c1c;color:#fff;padding:12px;border-radius:12px;font-size:12px;z-index:99999;word-break:break-all;';
        errorBox.textContent = `[오류] ${msg} (${url ? url.split('/').pop() : 'script'}:${lineNo})`;
        errorBox.onclick = () => errorBox.remove();
        document.body.appendChild(errorBox);
    }
    return false;
};

// ==============================================================
// 1. 시작 & 화면 전환
// ==============================================================
let appMode = 'customer';   // 'customer'(고객 화면) | 'staff'(직원 화면)

// 파일 버전 확인: GitHub에 올린 파일 중 예전 버전이 섞여 있으면 화면 맨 위에 알려 줍니다.
const REDAM_BUILD = '20261538';
function checkFileVersions() {
    const expected = ['logo.js', 'pricing.js', 'costing.js', 'color-core.js', 'light-core.js', 'data.js', 'fabric-traits.js', 'fabric-db.js', 'recommend.js', 'fabric-photos.js', 'fabric-colors.js', 'color-plan.js', 'redam-no.js', 'room-model.js', 'calculator.js', 'concierge.js', 'intro.js', 'fabric-pick.js', 'color-pick.js', 'space.js', 'direct-pick.js', 'final.js', 'app.js', 'more.js', 'survey.js', 'ticket.js', 'color-dict.js', 'fabrics.js', 'finder.js', 'settings.js', 'book-order.js', 'room-color.js', 'weave-list.js', 'mat3d.js', 'radiosity-a.js', 'light3d.js', 'furn3d.js', 'outside3d.js', 'room3d-light.js', 'room3d-curtain.js', 'room3d-build.js', 'room3d-furniture.js', 'room3d-panel.js', 'room3d-camera.js', 'room3d-input.js', 'room3d.js', 'booking.js', 'contract-send.js', 'contract-flow.js', 'store.js'];      // 409·420·489·499·505번: 입체 방 · 공용 방 모형 · 원단 바로 고르기 · 즉석 반사광 버전 확인 목록
    const reg = window.REDAM_FILES || {};
    const old = expected.filter(f => reg[f] !== REDAM_BUILD);
    if (old.length === 0) return;
    const box = document.createElement('div');
    box.id = 'versionBanner';
    box.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:100000;background:#b91c1c;color:#fff;padding:14px 18px;font-size:15px;font-weight:700;line-height:1.5;text-align:center;';
    box.textContent = `일부 파일이 예전 버전입니다: ${old.join(', ')} — GitHub에 최신 파일을 모두 올렸는지 확인한 뒤 앱을 새로고침해 주세요. (화면을 누르면 닫힙니다)`;
    box.onclick = () => box.remove();
    document.body.appendChild(box);
}

window.onload = function() {
    checkFileVersions();
    loadFabricDb();
    if (typeof archiveOldColors === 'function') { archiveOldColors(); assignRedamNumbers(); fixRollsOnce224(); }      // 223번: 옛 이름 색 보관 · 리담 번호
    loadPrivateStore();
    initDefaultRooms();
    calculateAll();
    document.body.dataset.mode = 'customer';
    switchMainTrack('curation');
    restoreDraftOnLoad();
    initTicketNoteInput();
    initNotionLedgerInputs(); flushNotionLedger(); window.addEventListener('online', flushNotionLedger);      // 201번: 모아 둔 장부 금액 보내기
    if (window.redamRoomSync) { redamRoomSync.flush(); window.addEventListener('online', () => redamRoomSync.flush()); window.addEventListener('offline', () => redamRoomSync.emit()); }      // 490번: 일시 끊김 방 모형 대기열 복귀 재전송
    redamAppResults(); window.addEventListener('redam-store', redamAppResults);      // 330번: 안드로이드 앱이 뒤에서 보낸 결과(앱이 보낼 때마다 'redam-store' 알림)
    if (window.redamPackSync) redamPackSync.init();      // 301번: 원단 목록 동기화 시작
    if (window.redamBooking) window.redamBooking.initSettings();      // 202번: 시공 날짜 잡기 설정 칸 채우기
    setInterval(saveDraftTick, 3000);
    updateOfflineStatus();
    renderUndoButton();
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', updateOfflineStatus);

    if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
    }
    initBackButton();
};

// ---- 뒤로 버튼 ----
// 앱은 한 페이지 안에서 화면만 바꾸므로, 그대로 두면 탭의 뒤로(버튼·가장자리 밀기)가 앱을 통째로 닫음
// → 방문 기록에 "앱 안" 표시(guard)를 몇 개 쌓아 두고, 뒤로가 눌리면(popstate) 표시 하나를 쓰고 앱 안에서 처리함
//   1 떠 있는 것 닫기 → 2 잠금 화면이면 아무것도 안 함 → 3 고객 화면은 ← 와 같게(맨 처음이면 아무 일 없음)
//   → 4 직원 화면은 원단의 다른 탭 → 찾기 탭, 다른 메뉴 → 상담 → 5 상담에서는 "한 번 더 누르면 앱이 닫혀요"(2초 안에 또 누르면 닫힘)
// 크롬은 사람이 화면을 누르지 않은 채 넣은 표시를 뒤로 버튼이 건너뛰게 함(탭에서 뒤로가 안 먹던 이유, 10-15)
// → 표시는 화면을 누를 때(click) 채워 넣고, 뒤로 한 번에 하나씩 씀. 표시가 바닥나도 다음에 누르면 다시 채워짐
const BACK_EXIT_MS = 2000;
const BACK_GUARDS = 10;         // 한 번 누른 뒤 화면을 다시 안 눌러도 앱 안에서 처리되는 뒤로 횟수 (164번: 3이면 연달아 3번에 앱이 닫혀 10으로)
let backExitTimer = 0;
let backLeaving = false;
function backGuardLevel() { const s = history.state; return (s && s.redam === 'guard') ? (s.n || 1) : 0; }
function fillBackGuards() {
    if (backLeaving || backExitTimer) return;
    const s = history.state;
    if (!(s && (s.redam === 'guard' || s.redam === 'base'))) history.replaceState({ redam: 'base' }, '');
    for (let n = backGuardLevel() + 1; n <= BACK_GUARDS; n++) history.pushState({ redam: 'guard', n }, '');
}
function initBackButton() {
    const s = history.state;
    if (!(s && (s.redam === 'guard' || s.redam === 'base'))) history.replaceState({ redam: 'base' }, '');
    window.addEventListener('popstate', () => {
        if (backLeaving) return;
        const level = backGuardLevel();
        const exit = handleBack();
        if (exit) {
            if (backExitTimer) {                          // 2초 안에 또 누름 → 정말로 닫기 (남은 표시를 모두 건너뜀)
                clearTimeout(backExitTimer); backExitTimer = 0;
                backLeaving = true;
                saveDraftTick();
                history.go(-(level + 1));
                return;
            }
            saveDraftTick();
            showToast('한 번 더 누르면 앱이 닫혀요', 'info');
            backExitTimer = setTimeout(() => { backExitTimer = 0; }, BACK_EXIT_MS);
            if (level < 1) history.pushState({ redam: 'guard', n: 1 }, '');      // 마지막 표시였다면 하나는 남겨 둠
            return;
        }
        if (backExitTimer) { clearTimeout(backExitTimer); backExitTimer = 0; }
        if (level < 1) history.pushState({ redam: 'guard', n: 1 }, '');          // 표시가 바닥남: 누르지 않고 넣는 것이라 건너뛰어질 수 있어도 넣어 둠
    });
    // 화면을 누를 때마다 표시를 채움(누른 순간에 넣어야 크롬이 건너뛰지 않음). 2초 기다리는 중에 누르면 닫기를 취소
    document.addEventListener('click', () => {
        if (backExitTimer) { clearTimeout(backExitTimer); backExitTimer = 0; }
        fillBackGuards();
    }, true);
}
// 뒤로 한 번을 앱 안에서 처리. 앱을 닫아도 되는 자리(직원 화면 상담)면 true
function handleBack() {
    const visible = id => { const el = document.getElementById(id); return !!el && !el.classList.contains('hidden') && !el.hidden; };
    // 2. 잠금 화면: 아무것도 안 함 (뒤로로 잠금이 풀리거나 뒤 화면이 보이면 안 됨)
    const pin = document.getElementById('pinModal');
    if (visible('pinModal') && pin.classList.contains('is-lock')) return false;
    // 1. 떠 있는 것 닫기 (위에 있는 것부터)
    const ask = document.getElementById('askDialog');      // 343번: 묻는 창(확인 · 취소, 나가기 · 계속하기)이 떠 있으면 = 취소 · 계속하기와 같음(창 밖을 누른 것과 같음)
    if (ask && ask.__done) { ask.__done(false); return false; }
    if (visible('pinModal')) { RedamAuth.dismiss(); return false; }               // 직원 모드 PIN · 다른 메뉴 열기 PIN 창 = 취소와 같음
    const outcome = document.getElementById('outcomeDialog');
    if (outcome) { outcome.remove(); return false; }      // 343번: 상담 결과 창 = [닫기]와 같음(전에는 뒤로가 이 창을 모르고 뒤 화면을 움직였음)
    if (visible('surveySizeModal')) { closeSurveySizeModal(); return false; }      // 343번: 상담란 치수 입력 창 = [취소]와 같음
    if (visible('finderShow') && closeFinderShowAsk()) return false;               // 보여 주기의 확인 창 = "다시 고를게요"와 같음
    if (visible('finderShow')) { closeFinderShow(); return false; }              // 후보 보여 주기 (닫는 × 와 같음. 이 화면 동안은 잠긴 상태로 셈)
    if (appMode === 'staff' && staffLocked) return false;                          // 잠긴 상태: 아무것도 안 함
    if (window.concierge && window.concierge.isSeeking && window.concierge.isSeeking()) return false;     // "찾는 중" 화면은 끝날 때까지 기다림
    if (window.redamFlow && window.redamFlow.isOpen()) { window.redamFlow.back(); return false; }      // 333번: 계약 흐름 = 한 단계 뒤로(첫 단계면 닫고 견적서로)
    if (document.getElementById('bookPanel') && window.redamBooking) { window.redamBooking.close(); return false; }      // 203번: 시공 날짜 잡기 = ← 견적서와 같음
    if (visible('directPickOverlay') && window.concierge && window.concierge.closeDirectPick) { window.concierge.closeDirectPick(); return false; }      // 499·500번: 입체 방 위에 뜬 원단 바로 고르기 먼저 닫기
    if (window.RedamRoom3D && window.RedamRoom3D.isOpen()) { window.RedamRoom3D.back(); return false; }      // 258번: 입체 방 = 머리의 '뒤로'와 같음(측정에서 누르면 닫힘)
    if (visible('roomColorOverlay')) { RoomColor.leave(); return false; }      // 343번: 사진 · 점이 있으면 먼저 물음 = [닫기]와 같음
    if (visible('roomColorCust')) { RoomColor.cancelCustomer(); return false; }        // 고객 화면 색 재기 = ← 와 같음
    if (visible('spaceMore')) { if (spaceMore && spaceMore.sheet) { spaceMore.sheet = null; renderSpaceMore(); } else spaceMoreLeave(); return false; }     // 중심 화면 › 더 보기 · 343번: 후보를 담았으면 먼저 물음(← 와 같음)
    if (visible('ticketModal')) { closeTicketModal(); return false; }
    if (closeFinderSlots()) return false;
    if (document.querySelector('#finderOut .finder-card.is-open')) { finderOpenCard(null); return false; }
    if (window.concierge && window.concierge.closeTopLayer && window.concierge.closeTopLayer()) return false;
    // 3. 고객 화면: ← 와 똑같이 이전 단계로. 더 돌아갈 곳이 없으면 아무 일도 없음 (고객이 실수로 앱을 닫지 않게)
    if (appMode !== 'staff') {
        if (window.concierge && window.concierge.canGoBack()) window.concierge.prevStep();
        return false;
    }
    // 4. 직원 화면: 원단의 다른 탭 → 찾기 탭, 상담이 아닌 메뉴 → 상담 (찾기만 열린 상태면 PIN 창이 뜸)
    const view = (document.querySelector('.staff-view.on') || {}).id || '';
    if (view === 'view-fabric') {
        const pane = (document.querySelector('.staff-pane.on') || {}).id || '';
        if (pane && pane !== 'fabricTab-find') { showFabricTab('find'); return false; }
    }
    if (view && view !== 'view-survey' && view !== 'view-consult') { showStaffView('survey'); return false; }
    // 5. 상담 화면
    return true;
}

// 두 화면만 존재: 'curation'(고객) / 'express'(직원)
function switchMainTrack(track) {
    currentMainTrack = track;
    const expressSec = document.getElementById('trackExpressSection');
    const curationSec = document.getElementById('trackCurationSection');

    if (expressSec) { expressSec.classList.add('hidden'); expressSec.style.display = 'none'; }
    if (curationSec) { curationSec.classList.add('hidden'); curationSec.style.display = 'none'; }

    if (track === 'express') {
        if (expressSec) { expressSec.classList.remove('hidden'); expressSec.style.display = 'block'; }
        const custVal = (document.getElementById('custName') ? document.getElementById('custName').value : "").trim();
        const expressCust = document.getElementById('expressCustName');
        if (expressCust) expressCust.value = custVal;
        const expressPhone = document.getElementById('expressCustPhone');
        if (expressPhone) expressPhone.value = ((document.getElementById('custPhone') || {}).value || '');
        const expressFee = document.getElementById('expressInstallFee');
        if (expressFee) expressFee.value = globalInstallFee;
        renderSideCust();
        renderRooms();
        renderSurvey();
        renderDbTable();
        updateBookFilterOptions();      // 책자 고르기에 공급처(회사) 이름 (10-17)
        updatePrivateStatus();
        renderHistory();
        warnHistoryFull();
        updateOfflineStatus();
        renderTagEditor();
        renderColorEditor();
        renderUndoButton();
    } else {
        if (curationSec) { curationSec.classList.remove('hidden'); curationSec.style.setProperty('display', 'block', 'important'); }
        if (window.concierge && typeof window.concierge.start === 'function' && !window.__conciergeStarted) {
            window.__conciergeStarted = true;
            window.concierge.start();
        }
    }
    calculateAll();
}

function enterStaffMode() {
    if (window.RedamRoom3D && typeof window.RedamRoom3D.isOpen === 'function' && window.RedamRoom3D.isOpen()) window.RedamRoom3D.close();      // 422번: 입체 방 열린 채 직원 화면 다녀와도 옛 원단이 남지 않게
    appMode = 'staff';
    document.body.dataset.mode = 'staff';
    if (window.concierge) window.concierge.syncToMaster();   // 고객이 구성한 내용을 직원 화면으로 가져옴
    Costing.state.enabled = Costing.hasData();
    setFinderOnly(false);
    showStaffView('survey');
    switchMainTrack('express');
    startIdleWatch();
    if (window.redamPackSync && redamPackSync.onEnterStaff) redamPackSync.onEnterStaff();      // 301번: 미뤄 둔 새 판 넣기
}

function exitStaffMode(toastMsg, goToProposal, opts) {
    stopIdleWatch();
    if (staffLocked) { staffLocked = false; RedamAuth.dismiss(); }      // 잠긴 채로 나갈 때는 잠금 창도 닫음
    setFinderOnly(false);
    appMode = 'customer';
    document.body.dataset.mode = 'customer';
    Costing.state.enabled = false;
    // 원가가 화면에 남지 않도록 정리
    toggleMarginSection(false);
    const outDoc = document.getElementById('outputDoc');
    if (outDoc) outDoc.value = '';
    renderDbTable();
    switchMainTrack('curation');          // 이 안에서 원가 없는 상태로 다시 계산됨
    // 직원 화면에서 바꾼 내용을 고객 화면에도 반영 (402번: skipLoad면 빈 시작 화면 유지, focusRoom이면 그 공간 비교 화면으로)
    if (window.concierge && !(opts && opts.skipLoad)) {
        if (opts && opts.focusRoom && typeof window.concierge.focusSpaceByName === 'function') window.concierge.focusSpaceByName(opts.focusRoom, rooms, globalInstallFee);
        else if (goToProposal) window.concierge.showProposalFromRooms(rooms, globalInstallFee);
        else window.concierge.loadFromMaster(rooms, globalInstallFee);
    }
    if (toastMsg) showToast(toastMsg, 'info');
}

// 직원 화면에서 만든 견적을 고객에게 그대로 보여주기
async function presentToCustomer() {      // 254번
    if (typeof confirmQuoteGaps === 'function' && !(await confirmQuoteGaps('그대로 고객에게 보여 줄까요?'))) return;      // 163번: 손님에게 건네기 전, 직원 화면에서 · 254번 await
    exitStaffMode(null, true);
}

// 직원 화면 메뉴(왼쪽 사이드바 · 좁은 화면은 아래 탭바): 상담 / 서류 / 상담 기록 / 원단 / 설정. 내용은 모두 그려 두고 보이는 묶음만 바꿈
function showStaffView(view) {
    if (view !== 'fabric' && finderGate(() => showStaffView(view))) return;
    toggleMarginSection(false);      // 163번: 메뉴를 옮기면 원가·순이익은 다시 가림
    document.querySelectorAll('.staff-nav button').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.querySelectorAll('.staff-view').forEach(s => s.classList.toggle('on', s.id === 'view-' + view));
    if (view !== 'fabric') hideDbPrices();
    if (view === 'survey') renderSurvey();      // 상담란 (설문) 렌더링 (115번)
    if (view === 'fabric') renderFinder();      // 분류·색상을 고친 뒤 돌아와도 새 값으로 보이게, 열 때마다 다시 그림
    if (view === 'quick') openQuickQuote();      // 493번: 방 모형과 분리된 독립 간편 견적 도구
    if (view === 'test') openFakeGuest();
    if (view === 'colorguide') openColorGuide();
    window.scrollTo(0, 0);
}
// 시험 칸 (89번): 처음 열 때만 fake-guest.js를 불러옴. 열 때마다 새 원단·색 값으로 다시 돌림
function openFakeGuest() {
    if (window.FakeGuest) { window.FakeGuest.open(); return; }
    const s = document.createElement('script');
    s.src = 'fake-guest.js?v=' + REDAM_BUILD;
    s.onload = () => window.FakeGuest && window.FakeGuest.open();
    s.onerror = () => { const o = document.getElementById('fakeGuestOut'); if (o) o.textContent = '시험 파일을 불러오지 못했습니다. 인터넷을 확인하고 다시 열어 주세요.'; };
    document.head.appendChild(s);
}
// 색 기법 칸 (95번): 처음 열 때만 color-guide.js를 불러옴
function openColorGuide() {
    if (window.ColorGuide) { window.ColorGuide.open(); return; }
    const s = document.createElement('script');
    s.src = 'color-guide.js?v=' + REDAM_BUILD;
    s.onload = () => window.ColorGuide && window.ColorGuide.open();
    s.onerror = () => { const o = document.getElementById('cgGrid'); if (o) o.textContent = '색 기법 파일을 불러오지 못했습니다. 인터넷을 확인하고 다시 열어 주세요.'; };
    document.head.appendChild(s);
}
// 간편 견적 칸 (493번 · 결정 #783): 처음 열 때만 quick-quote.js를 불러옴 (방 모형과 완전 분리)
function openQuickQuote() {
    if (window.QuickQuote) { window.QuickQuote.open(); return; }
    const s = document.createElement('script');
    s.src = 'quick-quote.js?v=' + REDAM_BUILD;
    s.onload = () => window.QuickQuote && window.QuickQuote.open();
    s.onerror = () => { const o = document.getElementById('quickQuoteRoot'); if (o) o.textContent = '간편 견적 파일을 불러오지 못했습니다. 인터넷을 확인하고 다시 열어 주세요.'; };
    document.head.appendChild(s);
}
// 원단 메뉴의 탭 6개: 찾기(find) · 색 사전(dict, 직원 전용 색 이름) · 원단 목록(list) · 분류(tag) · 색상(color) · 사진(photo)
function showFabricTab(tab) {
    if (tab !== 'find' && finderGate(() => showFabricTab(tab))) return;
    document.querySelectorAll('.staff-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    document.querySelectorAll('.staff-pane').forEach(p => p.classList.toggle('on', p.id === 'fabricTab-' + tab));
    if (tab !== 'list') hideDbPrices();
    if (tab === 'find') renderFinder();
    if (tab === 'dict') renderColorDict();
    if (tab === 'shelf' && typeof renderBookShelf === 'function') renderBookShelf();      // 315번: 책자 순서 넣기
}
// 사이드바 머리의 "지금 고객 이름"
function renderSideCust() {
    const el = document.getElementById('sideCustName');
    if (!el) return;
    const name = ((document.getElementById('custName') || {}).value || '').trim();
    el.textContent = name ? `${name} 고객님` : '이름 없는 상담';
}

// 전화번호를 입력하는 대로 010-1234-5678 모양으로 맞춤 (숫자만 남기고 하이픈)
function formatPhone(v) {
    const d = String(v || '').replace(/\D/g, '').slice(0, 11);
    if (d.startsWith('02')) {                               // 서울 지역번호
        if (d.length <= 2) return d;
        if (d.length <= 5) return d.slice(0, 2) + '-' + d.slice(2);
        if (d.length <= 9) return d.slice(0, 2) + '-' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
        return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6, 10);
    }
    if (d.length <= 3) return d;
    if (d.length <= 7) return d.slice(0, 3) + '-' + d.slice(3);
    if (d.length <= 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
}

// 상담 결과 (84번): 계약 / 보류 / 안 됨(+이유). 상담 기록과 같이 저장되고 고객 화면·견적서에는 나오지 않음
let quoteValidOverride = null;      // 이 상담만의 유효기간(일). null이면 설정 값 (85번)
let quoteDate = null;      // 견적을 처음 만든 날 'YYYY-MM-DD' — 상담에 저장, 불러와도 안 바뀜 (85번)
let consultOutcome = null;      // { result: 'won'|'hold'|'lost', reasons: [], note: '', at: 시각 } · 244번: 계약이면 agreed(받기로 한 금액) · listAt(그때 견적 합계). 깎은 뒤 남는 돈은 서버가 셈
let consultChoiceMemo = '';      // 402번(#243 · 결정 #666): 고민했던 선택 1줄 메모 (시공 사례 비교 2컷 연결용 · 직원 화면 전용)
let bookingPick = null;      // 시공 날짜 잡기에서 고른 시간 { start, minutes, travel, confirmed } (202번)
let consultId = null;      // 237번: 상담 한 건의 번호(리담 서버가 같은 상담을 알아봄). 새 상담에서 처음 저장할 때 만들고, 불러오면 그 번호 그대로
function ensureConsultId() { if (!consultId) consultId = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); return consultId; }
window.getBookingPick = () => bookingPick;
window.setBookingPick = v => { bookingPick = v || null; saveDraftTick(); };
window.redamAgreedNow = () => {      // 244번: 지금 상담 결과가 '계약'이면 { agreed, listAt, at } — ticket.js 계약 장 · 계약금 줄이 부름
    const o = consultOutcome;      // 333번: 계약 흐름의 '견적만 보내기'(보류 + quote)도 그 금액으로 판을 만듦
    return (o && (o.result === 'won' || (o.result === 'hold' && o.quote)) && Number(o.agreed) > 0) ? { agreed: Math.round(Number(o.agreed)), listAt: Math.round(Number(o.listAt) || 0), at: o.at || Date.now() } : null;
};
const OUTCOME_LABEL = { won: '계약', hold: '보류(생각해 보신다)', lost: '안 됨' };
const OUTCOME_REASONS = ['가격', '다른 업체', '시기 미룸', '색·디자인', '연락 끊김', '기타'];
function outcomeText(o) {
    if (!o || !OUTCOME_LABEL[o.result]) return '';
    const why = o.result === 'lost' ? [].concat(o.reasons || [], o.note ? ['"' + o.note + '"'] : []).join(' · ') : '';
    const amt = ((o.result === 'won' || o.quote) && Number(o.agreed) > 0) ? ' · ' + Number(o.agreed).toLocaleString() + '원' : '';      // 244번: 받기로 한 금액
    return OUTCOME_LABEL[o.result] + amt + (why ? ' — ' + why : '');
}
// 402번(#243 · 결정 #666): 고민했던 선택 1줄 메모 입력 · 둘째 후보 자동 초안 · 진행 중 상담 여부 판정
function setConsultChoiceMemo(val) {
    consultChoiceMemo = String(val == null ? '' : val).slice(0, 140);
    saveDraftTick();
}
function choiceLineLabel(curtains) {
    const cs = Array.isArray(curtains) ? curtains : [];
    const names = cs.map(c => {
        if (typeof ticketBookNameStaff === 'function') return ticketBookNameStaff(c);
        const f = (typeof Pricing !== 'undefined' && typeof FABRIC_DB !== 'undefined') ? Pricing.pickFabric(FABRIC_DB, c.fabricId) : null;
        return f ? (f.name + (c.colorName ? ' ' + c.colorName : '')) : (c.label || '');
    }).filter(Boolean);
    return names.join('+') || '후보';
}
function buildChoiceMemoDraft(roomsList) {
    const list = Array.isArray(roomsList) ? roomsList : [];
    const parts = [];
    list.forEach(r => {
        if (!r || !r.altLine || !Array.isArray(r.altLine.curtains) || !r.altLine.curtains.length) return;
        const curTxt = choiceLineLabel(r.curtains);
        const altTxt = choiceLineLabel(r.altLine.curtains);
        if (!curTxt || !altTxt || curTxt === altTxt) return;
        parts.push(`${r.name || '공간'}: ${curTxt} vs ${altTxt} → ${curTxt} 선택`);
    });
    return parts.join(' / ').slice(0, 140);
}
function hasMeaningfulConsultation() {
    const snap = collectConsultation();
    if (snap.rooms && snap.rooms.length > 0) return true;
    if (snap.name || snap.phone || snap.outcome || (snap.choiceMemo && snap.choiceMemo.trim())) return true;
    if (window.concierge && typeof window.concierge.cartCount === 'function' && window.concierge.cartCount() > 0) return true;
    const ht = snap.houseTaste || {};
    if (ht.pres || ht.tex || ht.sheer) return true;
    if (snap.lightStand || (snap.lineLight && (snap.lineLight.price || snap.lineLight.fee)) || (snap.move && snap.move.count > 0)) return true;
    return false;
}
function openAltCompareInCustomer(roomName) {
    exitStaffMode(null, false, { focusRoom: roomName });
}
// 결과·메모 고르기 창. opts: { title, saveLabel, initial, choiceMemo, autoDrafted, skipLabel, onSave(outcome, choiceMemo), onSkip() } · 244·402번
function openOutcomeDialog(opts) {
    const old = document.getElementById('outcomeDialog'); if (old) old.remove();
    const cur = opts.initial || {};
    let result = OUTCOME_LABEL[cur.result] ? cur.result : null;
    const reasons = new Set(cur.reasons || []);
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const wrap = document.createElement('div');
    wrap.id = 'outcomeDialog'; wrap.className = 'outcome-dialog';
    wrap.innerHTML = `<div class="outcome-card" role="dialog" aria-label="${esc(opts.title || '상담 마무리')}">
        <h3>${esc(opts.title || '상담 마무리')}</h3>
        <p class="outcome-sub">이 기록은 직원 화면에만 남고, 손님 화면·견적서에는 나오지 않습니다.</p>
        <div class="outcome-row" data-grp="result">${Object.keys(OUTCOME_LABEL).map(k => `<button type="button" data-v="${k}">${OUTCOME_LABEL[k]}</button>`).join('')}</div>
        <div class="outcome-won" hidden>
            <p class="outcome-sub">받기로 한 금액 — 견적 합계 그대로면 손대지 않고, 깎아 드렸으면 고쳐 주세요</p>
            <input type="text" class="outcome-note outcome-agreed" inputmode="numeric" autocomplete="off" aria-label="받기로 한 금액">
            <p class="outcome-sub outcome-margin"></p>
        </div>
        <div class="outcome-why" hidden>
            <p class="outcome-sub">안 된 이유 (여러 개 고를 수 있어요)</p>
            <div class="outcome-row" data-grp="reason">${OUTCOME_REASONS.map(r => `<button type="button" data-v="${r}">${r}</button>`).join('')}</div>
            <input type="text" class="outcome-note" maxlength="60" placeholder="기타 — 한 줄로 적기" autocomplete="off">
        </div>
        <div class="outcome-choice-wrap">
            <p class="outcome-choice-label">고민했던 선택 1줄 메모 <small>(선택 · 사례 비교용)</small></p>
            ${opts.autoDrafted ? '<p class="outcome-choice-hint">둘째 후보에서 초안을 채워 두었어요 — 필요하면 다듬어 주세요</p>' : ''}
            <input type="text" class="outcome-note outcome-choice" maxlength="140" placeholder="예: 거실 화이트 쉬폰 vs 아이보리 린넨 → 린넨 선택" autocomplete="off">
        </div>
        <div class="outcome-acts">
            ${opts.skipLabel ? `<button type="button" data-act="skip">${esc(opts.skipLabel)}</button>` : ''}
            <button type="button" data-act="cancel">닫기</button>
            <button type="button" data-act="save" class="primary">${esc(opts.saveLabel || '저장')}</button>
        </div></div>`;
    document.body.appendChild(wrap);
    const note = wrap.querySelector('.outcome-why .outcome-note'); note.value = cur.note || '';      // 244번: 금액 칸도 같은 모양(outcome-note)이라 안 된 이유 쪽으로 좁힘
    const choiceIn = wrap.querySelector('.outcome-choice'); choiceIn.value = String(opts.choiceMemo || '').slice(0, 140);      // 402번: 고민했던 선택 1줄 메모
    // 244번: 계약 — 받기로 한 금액(처음엔 견적 합계, 지난번 값은 그때 견적 합계가 같을 때만) · 남는 돈 미리 보기(직원 화면, 원가 있을 때만)
    const list = Math.round(Number(opts.listTotal) || 0);
    const margin0 = (typeof opts.margin === 'number' && Number.isFinite(opts.margin)) ? Math.round(opts.margin) : null;
    const agreedIn = wrap.querySelector('.outcome-agreed'), marginP = wrap.querySelector('.outcome-margin');
    const agreedNum = () => Number(String(agreedIn.value || '').replace(/[^0-9]/g, '')) || 0;
    const marginAfter = n => margin0 === null ? null : margin0 - Math.round((list - n) / (opts.vat === 'business' ? 1.1 : 1));      // 깎은 만큼(부가세 붙는 견적이면 부가세 뺀 몫) 덜 남음
    const paintAgreed = () => {
        const n = agreedNum();
        agreedIn.value = n ? n.toLocaleString() : '';
        const m = n ? marginAfter(n) : null;
        marginP.textContent = (n && n < list ? `견적 합계보다 ${(list - n).toLocaleString()}원 적게` : '') + (n && n < list && m !== null ? ' · ' : '') + (m === null ? '' : `남는 돈 ${m.toLocaleString()}원`);
    };
    agreedIn.value = String((Number(cur.agreed) > 0 && Math.round(Number(cur.listAt) || 0) === list) ? cur.agreed : (list || ''));
    agreedIn.addEventListener('input', paintAgreed);
    paintAgreed();
    const paint = () => {
        wrap.querySelectorAll('[data-grp="result"] button').forEach(b => b.classList.toggle('on', b.dataset.v === result));
        wrap.querySelectorAll('[data-grp="reason"] button').forEach(b => b.classList.toggle('on', reasons.has(b.dataset.v)));
        wrap.querySelector('.outcome-why').hidden = result !== 'lost';
        wrap.querySelector('.outcome-won').hidden = result !== 'won' || !list;      // 244번: 견적 합계가 없으면 칸 없음
    };
    const close = () => wrap.remove();
    wrap.addEventListener('click', e => {
        if (e.target === wrap) return close();
        const b = e.target.closest('button'); if (!b) return;
        const grp = b.parentElement && b.parentElement.dataset.grp;
        if (grp === 'result') { result = b.dataset.v; paint(); }
        else if (grp === 'reason') { reasons.has(b.dataset.v) ? reasons.delete(b.dataset.v) : reasons.add(b.dataset.v); paint(); }
        else if (b.dataset.act === 'cancel') close();
        else if (b.dataset.act === 'skip') { close(); opts.onSkip && opts.onSkip(); }
        else if (b.dataset.act === 'save') {
            const memo = String(choiceIn.value || '').trim().slice(0, 140);
            if (!result) {
                if (opts.allowMemoOnly) { close(); opts.onSave && opts.onSave(null, memo); return; }
                showToast('결과를 하나 골라 주세요.', 'error'); return;
            }
            const out = { result, reasons: result === 'lost' ? OUTCOME_REASONS.filter(r => reasons.has(r)) : [], note: result === 'lost' ? note.value.trim() : '', at: Date.now() };
            if (result === 'hold' && cur.result === 'hold' && cur.quote) {      // 402번: 견적만 보내기(보류 + 보낸 금액) 기록의 금액 보존
                out.quote = true;
                if (Number(cur.agreed) > 0) out.agreed = cur.agreed;
                if (Number(cur.listAt) > 0) out.listAt = cur.listAt;
            }
            if (result === 'won' && list > 0) {      // 244번: 받기로 한 금액 — 견적 합계보다 많을 수 없음
                const n = agreedNum();
                if (!n || n > list) { showToast(`받기로 한 금액을 견적 합계(${list.toLocaleString()}원) 안에서 넣어 주세요.`, 'error'); return; }
                out.agreed = n; out.listAt = list;
            }
            close(); opts.onSave && opts.onSave(out, memo);
        }
    });
    paint();
}
// 402번(#243 · 결정 #666): 현재 상담을 깨끗이 비움(toStart=true면 고객 시작 화면 0-Start로 복귀)
function resetConsultationToBlank(opts) {
    clearDraft();
    consultOutcome = null; consultChoiceMemo = ''; quoteDate = null; quoteValidOverride = null; bookingPick = null; consultId = null;      // 237·402번: 새 상담은 새 번호 · 메모 초기화
    const qv0 = document.getElementById('quoteValidOverrideInput'); if (qv0) qv0.value = '';
    initDefaultRooms();
    collapsedRooms.clear(); openCurtainDetails.clear();
    clearBudgetSwapsState();      // 400번
    finderTarget = null; finderView = 'grid'; finderPicks = []; resetFinderFilters(true);
    jogakboSeed = newJogakboSeed();      // 새 상담은 새 조각보 (79번)
    globalInstallFee = loadDefaultInstallFee();
    globalVatOption = 'consumer';
    globalLightStand = false;      // 131번
    globalLineLight = { price: 0, fee: 0 }; lineLightInputsSync();      // 146번
    globalMove = { count: 0, unit: null }; moveInputsSync();      // 241번
    const lt0 = document.getElementById('expressLightStand'); if (lt0) lt0.value = '';
    const fee = document.getElementById('expressInstallFee'); if (fee) fee.value = globalInstallFee;
    const vat = document.getElementById('expressVatOption'); if (vat) vat.value = globalVatOption;
    houseTaste = emptyHouseTaste();
    const expressCust = document.getElementById('expressCustName'); if (expressCust) expressCust.value = '';
    const expressPhone = document.getElementById('expressCustPhone'); if (expressPhone) expressPhone.value = '';
    const surveyCust = document.getElementById('surveyCustName'); if (surveyCust) surveyCust.value = '';
    const surveyPhone = document.getElementById('surveyCustPhone'); if (surveyPhone) surveyPhone.value = '';
    const custN = document.getElementById('custName'); if (custN) custN.value = '';
    const custP = document.getElementById('custPhone'); if (custP) custP.value = '';
    renderSideCust();
    renderRooms();
    renderSurvey();
    calculateAll();
    renderHistory();
    if (opts && opts.toStart) {
        if (appMode === 'staff') exitStaffMode(null, false, { skipLoad: true });
        if (window.concierge) window.concierge.resetAll();
    } else {
        if (window.concierge) window.concierge.resetAll();
    }
}
// 402번(#243 · 결정 #666): 상담 마무리 공통 실행 — 서버 저장 · 상담 기록 보관 · 화면 비우고 시작 화면으로 닫음
function finishAndCloseConsultation(opts) {
    const snap = collectConsultation();
    const archived = !!(snap.rooms && snap.rooms.length > 0);
    if (archived) {
        queueNotionLedger(snap);
        archiveConsultation(snap, Date.now());
    }
    resetConsultationToBlank({ toStart: true });
    showToast(archived ? ((opts && opts.toast) || '상담을 마무리하고 기록에 보관했습니다.') : '입력을 정리하고 시작 화면으로 돌아왔습니다.', 'info');
}
window.finishAndCloseConsultation = finishAndCloseConsultation;

// [상담 마무리](402번): 결과 + 고민했던 선택 1줄 메모 저장 → 서버 전송 · 기록 보관 · 시작 화면으로 닫음
function endConsultation() {
    if (!hasMeaningfulConsultation()) { showToast('마무리할 상담이 없습니다.', 'info'); return; }
    const curRooms = collectConsultation().rooms;
    const autoDraft = buildChoiceMemoDraft(curRooms);
    const initialMemo = (consultChoiceMemo && consultChoiceMemo.trim()) ? consultChoiceMemo.trim() : autoDraft;
    openOutcomeDialog({
        title: '상담 마무리', saveLabel: '마무리하고 닫기',
        initial: consultOutcome, choiceMemo: initialMemo, autoDrafted: !(consultChoiceMemo && consultChoiceMemo.trim()) && !!autoDraft,
        listTotal: notionLedgerTotalNow(), margin: notionLedgerMarginNow(), vat: globalVatOption,
        onSave: (out, memo) => {
            consultOutcome = out; consultChoiceMemo = memo;
            finishAndCloseConsultation({ toast: '상담을 마무리하고 기록에 보관했습니다: ' + outcomeText(out) });
            // 334번: 계약은 견적서 끝 [계약하기 →] 흐름이 판을 보내고 동의까지 받음 — 상담 마무리에서 조용히 판 보내기 · 계약 장 열기는 뺌
        }
    });
}

// 새 상담 시작(402번): 빈 화면이면 경고 없이 바로 시작 · 진행 중이면 먼저 마무리 안내
async function startNewConsultation() {
    if (finderGate(startNewConsultation)) return;
    if (!hasMeaningfulConsultation()) {
        resetConsultationToBlank({ toStart: false });
        showToast('새 상담을 시작합니다.');
        return;
    }
    if (!consultOutcome) {
        const curRooms = collectConsultation().rooms;
        const autoDraft = buildChoiceMemoDraft(curRooms);
        const initialMemo = (consultChoiceMemo && consultChoiceMemo.trim()) ? consultChoiceMemo.trim() : autoDraft;
        openOutcomeDialog({
            title: '지금 상담을 먼저 마무리할까요?', saveLabel: '마무리하고 새 상담', skipLabel: '결과 없이 새 상담',
            choiceMemo: initialMemo, autoDrafted: !(consultChoiceMemo && consultChoiceMemo.trim()) && !!autoDraft,
            listTotal: notionLedgerTotalNow(), margin: notionLedgerMarginNow(), vat: globalVatOption,
            onSave: (out, memo) => {
                consultOutcome = out; consultChoiceMemo = memo;
                const snap = collectConsultation();
                queueNotionLedger(snap); archiveConsultation(snap, Date.now());
                resetConsultationToBlank({ toStart: false });
                showToast('이전 상담을 보관하고 새 상담을 시작합니다.');
            },
            onSkip: () => {
                const snap = collectConsultation();
                archiveConsultation(snap, Date.now());
                resetConsultationToBlank({ toStart: false });
                showToast('이전 상담을 보관하고 새 상담을 시작합니다.');
            }
        });
        return;
    }
    if (!(await askConfirm('지금 상담을 상담 기록에 보관하고 새 상담을 시작할까요?'))) return;
    const snap = collectConsultation();
    queueNotionLedger(snap); archiveConsultation(snap, Date.now());
    resetConsultationToBlank({ toStart: false });
    showToast('이전 상담을 보관하고 새 상담을 시작합니다.');
}

// ==============================================================
// 2. 직원 PIN (153번: 두 손가락 1초 · S펜으로 로고 톡 · PC는 마우스로 로고 1초 → PIN 입력)
// ==============================================================
const STAFF_HOLD_MS = 1000;          // PC 마우스로 로고를 누르고 있는 시간 (153번: 2초 → 1초)
const STAFF_TWO_FINGER_MS = 1000;    // 두 손가락을 대고 가만히 있는 시간 (153번)
const RedamAuth = (function() {
    let taps = 0, tapTimer = null;
    let mode = 'verify';        // 'verify' | 'setup' | 'change' | 'unlock'(잠금 화면) | 'gate'(찾기만 열린 상태에서 다른 메뉴로 갈 때)
    let gateNext = null;        // 'gate'에서 PIN이 맞으면 이어서 할 일
    let fails = 0, lockedUntil = 0;

    function el(id) { return document.getElementById(id); }

    async function hashPin(pin, salt) {
        const text = `${salt}:${pin}`;
        if (window.crypto && window.crypto.subtle) {
            const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
            return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
        }
        let h = 5381;                                 // 보안 컨텍스트가 아닐 때의 대체 방식
        for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
        return 'f' + h.toString(16);
    }
    function loadStored() { try { return JSON.parse(RedamStore.get(STORE_KEYS.pin)); } catch (e) { return null; } }

    function openModal(m) {
        mode = m;
        gateNext = null;
        el('pinInput').value = ''; el('pinInput2').value = ''; el('pinError').textContent = '';
        const two = (m === 'setup' || m === 'change');
        el('pinInput2').style.display = two ? 'block' : 'none';
        const lock = (m === 'unlock'), gate = (m === 'gate');
        el('pinTitle').textContent = lock ? '잠겨 있어요' : (gate ? '다른 메뉴 열기' : (m === 'verify' ? '직원 모드' : (m === 'setup' ? '직원 PIN 만들기' : 'PIN 변경')));
        el('pinDesc').textContent = lock ? 'PIN을 넣으면 하던 화면으로 돌아갑니다.' : (gate ? '찾기 화면 밖의 메뉴는 PIN을 넣어야 열립니다.' : (m === 'verify' ? 'PIN을 입력해 주세요.'
            : '숫자 4~8자리를 정하고 한 번 더 입력해 주세요. (분실하면 복구할 수 없으니 꼭 기억해 두세요)'));
        el('pinInput').placeholder = two ? '새 PIN' : '••••';
        el('pinInput2').placeholder = '새 PIN 확인';
        el('pinCancelBtn').textContent = lock ? '고객 화면으로' : (gate ? '찾기 화면으로' : '취소');
        el('pinModal').classList.toggle('is-lock', lock);          // 잠금 화면일 때는 뒤 화면(원가)이 읽히지 않게 더 흐리게
        el('pinModal').classList.remove('hidden');
        // 320번: 앱(탭)에 지문이 있으면 지문 창을 먼저 — PIN 칸은 그대로(지문 창의 [PIN 넣기]로 돌아옴). 만들기 · 바꾸기에는 안 씀
        const fb = el('pinFingerBtn'), canFinger = (m === 'verify' || m === 'unlock' || m === 'gate') && fingerReady();
        if (fb) fb.hidden = !canFinger;
        if (canFinger) fingerAsk(); else setTimeout(() => el('pinInput').focus(), 50);
    }
    function closeModal() { mode = 'verify'; gateNext = null; el('pinModal').classList.add('hidden'); el('pinModal').classList.remove('is-lock'); el('pinInput').value = ''; el('pinInput2').value = ''; }
    // 320번: 지문 (견적앱 탭 껍데기의 window.RedamFinger — 크롬 · 옛 앱에는 없어 지금처럼 PIN만)
    //  껍데기가 안드로이드 지문 창을 띄우고, 맞으면 window.redamFingerDone(번호, 'ok')만 알려 줌. PIN 값은 껍데기로 가지 않음
    let fingerNonce = null;
    function fingerReady() { try { return !!(window.RedamFinger && window.RedamFinger.state() === 'ok' && loadStored()); } catch (e) { return false; } }
    function fingerAsk() {
        fingerNonce = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        let ok = false;
        try { ok = window.RedamFinger.ask(fingerNonce); } catch (e) {}
        if (!ok) { fingerNonce = null; setTimeout(() => el('pinInput').focus(), 50); }
    }
    window.redamFingerDone = function(nonce, how) {
        if (!fingerNonce || nonce !== fingerNonce) return;      // 이 창이 부른 지문 창의 답만 받음
        fingerNonce = null;
        if (el('pinModal').classList.contains('hidden') || !(mode === 'verify' || mode === 'unlock' || mode === 'gate')) return;
        if (how === 'ok') {
            const was = mode, next = gateNext;
            fails = 0; closeModal();
            if (was === 'verify') enterStaffMode();
            else { unlockStaff(); if (was === 'gate' && next) next(); }      // PIN이 맞을 때(submit)와 같은 길
            return;
        }
        if (how === 'lock') el('pinError').textContent = '지문이 잠시 잠겼어요. PIN을 넣어 주세요.';
        setTimeout(() => el('pinInput').focus(), 50);
    };

    return {
        // 153번: 로고(data-staff-hold) 문 — S펜은 톡(눌렀다 떼면 바로), 마우스는 1초 누르고 있기. 손가락은 여기서 안 받음(아래 두 손가락 1초)
        //  처음 누른 펜·마우스(pointerId)만 보고, 그것이 12px 넘게 움직이면 취소 (펜 옆 손바닥이 닿아도 끊기지 않게)
        holdStart: function(ev) {
            if (appMode === 'staff' || (ev.button !== undefined && ev.button > 0)) return;
            if (ev.pointerType === 'touch') return;
            const pen = (ev.pointerType === 'pen');
            const id = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY, self = this;
            clearTimeout(tapTimer);
            const stop = () => { clearTimeout(tapTimer); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', cancel, true); document.removeEventListener('pointermove', move, true); };
            const up = e => { if (e.pointerId !== id) return; stop(); if (pen) self.openFromHold(); };
            const cancel = e => { if (e.pointerId === id) stop(); };
            const move = e => { if (e.pointerId === id && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) stop(); };
            document.addEventListener('pointerup', up, true);
            document.addEventListener('pointercancel', cancel, true);
            document.addEventListener('pointermove', move, true);
            if (!pen) tapTimer = setTimeout(() => { stop(); self.openFromHold(); }, STAFF_HOLD_MS);
        },
        // 누르기·두 손가락으로 PIN 창을 열 때: 창이 열린 뒤 손·펜을 떼도 그 아래 카드가 눌리지 않게 바로 다음 click 한 번은 막음
        openFromHold: function() { taps = Date.now(); this.requestStaff(); },
        swallowClick: function(ev) { if (taps && Date.now() - taps < 1500) { taps = 0; ev.preventDefault(); ev.stopPropagation(); } },
        requestStaff: function() { openModal(loadStored() ? 'verify' : 'setup'); },
        changePin: function() { openModal('change'); },
        requestUnlock: function() { openModal('unlock'); },
        // 찾기만 열린 상태에서 다른 메뉴로 갈 때: PIN이 맞으면 next를 이어서 함. "찾기 화면으로"는 창만 닫음
        requestGate: function(next) { openModal('gate'); gateNext = next || null; },
        finger: function() { if (fingerReady()) fingerAsk(); },      // 320번: PIN 창의 [지문으로 열기]
        dismiss: closeModal,
        // 잠금 화면의 "고객 화면으로"는 창만 닫지 않고 고객 화면으로 나감
        cancel: function() { const wasLock = (mode === 'unlock'); closeModal(); if (wasLock) exitStaffMode(); },
        submit: async function() {
            const pin = el('pinInput').value.trim();
            const err = el('pinError');
            if (mode === 'verify' || mode === 'unlock' || mode === 'gate') {
                if (Date.now() < lockedUntil) { err.textContent = `잠시 후 다시 시도해 주세요. (${Math.ceil((lockedUntil - Date.now()) / 1000)}초)`; return; }
                const st = loadStored();
                if (st && (await hashPin(pin, st.salt)) === st.hash) {
                    const was = mode, next = gateNext;
                    fails = 0; closeModal();
                    if (was === 'verify') enterStaffMode();
                    else { unlockStaff(); if (was === 'gate' && next) next(); }      // 잠금 해제는 화면을 다시 그리지 않음 → 하던 화면 그대로
                } else {
                    fails++;
                    el('pinInput').value = '';
                    if (fails >= 5) { fails = 0; lockedUntil = Date.now() + 60000; err.textContent = '5회 틀렸습니다. 1분 뒤에 다시 시도해 주세요.'; }
                    else err.textContent = 'PIN이 맞지 않습니다.';
                }
            } else {
                const pin2 = el('pinInput2').value.trim();
                if (!/^\d{4,8}$/.test(pin)) { err.textContent = '숫자 4~8자리로 입력해 주세요.'; return; }
                if (pin !== pin2) { err.textContent = '두 번 입력한 PIN이 다릅니다.'; return; }
                const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
                RedamStore.set(STORE_KEYS.pin, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
                const wasSetup = (mode === 'setup');
                closeModal();
                if (wasSetup) enterStaffMode(); else showToast('PIN을 변경했습니다.');
            }
        }
    };
})();
window.RedamAuth = RedamAuth;
// 고객 화면 로고(data-staff-hold)를 펜·마우스로 누르기 시작하면 재기(153번). 길게 눌러도 탭의 글자 고르기·메뉴가 뜨지 않게 (style.css [data-staff-hold])
document.addEventListener('pointerdown', ev => { if (ev.target.closest && ev.target.closest('[data-staff-hold]')) RedamAuth.holdStart(ev); }, true);
document.addEventListener('click', ev => RedamAuth.swallowClick(ev), true);
document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('[data-staff-hold]')) ev.preventDefault(); });

// 153번: 고객 화면 어디서나 두 손가락을 대고 1초 가만히 있으면 PIN 창 (PIN 창이 닫혀 있을 때만)
//  pointer 이벤트는 브라우저가 화면 끌기·확대를 가져가는 순간 끊기므로 touch 이벤트로 잼. passive라 화면 움직임은 막지 않음
//  손가락 정확히 2개(같이 닿거나 두 번째가 0.3초 안), 각자 처음 자리에서 20px 안. 움직이거나, 3개째가 닿거나, 하나라도 떼면 취소
(function() {
    let firstAt = 0, timer = null, starts = null;
    const opt = { passive: true, capture: true };
    const pinOpen = () => { const m = document.getElementById('pinModal'); return !!(m && !m.classList.contains('hidden')); };
    const cancel = () => { clearTimeout(timer); timer = null; starts = null; };
    document.addEventListener('touchstart', e => {
        const n = e.touches.length;
        if (n === 1) { cancel(); firstAt = Date.now(); return; }
        const together = (e.changedTouches.length === 2) || (Date.now() - firstAt <= 300);
        if (n !== 2 || timer || !together || appMode === 'staff' || pinOpen() || (window.RedamRoom3D && window.RedamRoom3D.isOpen())) { cancel(); return; }      // 258번: 입체 방에서는 PIN을 열지 않음
        starts = {};
        for (const t of e.touches) starts[t.identifier] = { x: t.clientX, y: t.clientY };
        timer = setTimeout(() => {
            timer = null; starts = null;
            if (appMode !== 'staff' && !pinOpen()) RedamAuth.openFromHold();
        }, STAFF_TWO_FINGER_MS);
    }, opt);
    document.addEventListener('touchmove', e => {
        if (!starts) return;
        for (const t of e.touches) {
            const s = starts[t.identifier];
            if (!s || Math.hypot(t.clientX - s.x, t.clientY - s.y) > 20) { cancel(); return; }
        }
    }, opt);
    document.addEventListener('touchend', cancel, opt);
    document.addEventListener('touchcancel', cancel, opt);
})();

// 자동 잠금: 일정 시간 손대지 않으면 고객 화면으로 나가지 않고, 하던 화면 위에 잠금 화면(PIN)을 덮음. PIN을 넣으면 그 자리에서 이어서 씀
//  - 잠금 시간은 기기마다 따로 (5분 / 15분 / 30분 / 끄기, 처음 값 15분). 이 브라우저에만 저장하고 비공개 팩에는 넣지 않음
//  - 잠기기 30초 전에 "곧 잠깁니다 · 계속 쓰기" 알림
const LOCK_MIN_KEY = 'redam_lock_min_v1';
const LOCK_MIN_CHOICES = [5, 15, 30, 0];        // 0 = 끄기
const LOCK_WARN_MS = 30 * 1000;
let idleTimer = null, lastActivity = Date.now(), staffLocked = false;
function loadLockMin() {
    try { const v = RedamStore.get(LOCK_MIN_KEY), n = (v === null) ? 15 : parseInt(v, 10); return LOCK_MIN_CHOICES.includes(n) ? n : 15; } catch (e) { return 15; }
}
function setLockMin(n) {
    try { RedamStore.set(LOCK_MIN_KEY, String(n)); } catch (e) {}
    renderLockSetting();
}
function renderLockSetting() {
    const min = loadLockMin();
    document.querySelectorAll('#lockSeg button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.min) === min)));
    const hint = document.getElementById('lockHint');
    if (hint) hint.textContent = staffFinderOnly ? '다른 메뉴는 PIN을 넣어야 열려요' : (min ? `${min}분 동안 손대지 않으면 잠깁니다` : '이 기기는 자동으로 잠기지 않습니다');
    renderTabAppSetting();      // 322번
}
// 322번: 설정 › 상담 모드(이 탭) — 견적앱 탭 껍데기(window.RedamConsult)가 있을 때만. 크롬 · 옛 앱은 칸이 안 보임
function renderTabAppSetting() {
    const set = document.getElementById('tabAppSet'), box = document.getElementById('tabAppBox');
    if (!set || !box) return;
    let st = null;
    try { st = window.RedamConsult ? JSON.parse(window.RedamConsult.state()) : null; } catch (e) { st = null; }
    if (!st || typeof st['켬'] !== 'boolean') { set.hidden = true; return; }
    set.hidden = false;
    const b = Number(st['밝기']) || -1;
    const seg = items => `<div class="lock-seg">${items.map(([t, on, js]) => `<button type="button" aria-pressed="${on ? 'true' : 'false'}" onclick="${js}">${t}</button>`).join('')}</div>`;
    const row = (label, inner) => `<div class="tab-app-row"><span>${label}</span>${inner}</div>`;
    const again = ';renderTabAppSetting()', later = ';setTimeout(renderTabAppSetting, 800)';
    const dnd = st['방해금지'] === '허락 필요'
        ? seg([['허락하러 가기', false, 'RedamConsult.askDnd()']]) + `<small>한 번만 — '리담 견적'을 켜고 돌아오세요</small>`
        : `<span>${st['방해금지'] === '켜짐' ? '지금 켜져 있어요' : '상담 중에 켜져요'}</span>`;
    box.innerHTML = row('상담 모드', seg([['켜기', st['켬'], 'RedamConsult.set(true)' + again], ['끄기', !st['켬'], 'RedamConsult.set(false)' + again]]))
        + row('밝기', seg([['기기대로', b <= 0, 'RedamConsult.bright(-1)' + again], ['보통', b > 0 && b < 0.8, 'RedamConsult.bright(0.7)' + again], ['밝게', b >= 0.8, 'RedamConsult.bright(0.9)' + again]]))
        + row('방해 금지', dnd)
        + row('화면 고정', st['고정']
            ? seg([['고정 풀기', false, 'RedamConsult.unpin()' + later]])
            : seg([['이 화면 고정', false, 'RedamConsult.pin()' + later]]) + '<small>홈 · 뒤로로 앱을 못 나가요. 풀 때는 여기서</small>');
}
// 방해 금지 허락 화면에서 돌아오면 칸을 새로 그림
document.addEventListener('visibilitychange', () => { if (!document.hidden && appMode === 'staff') renderTabAppSetting(); });
function markActivity() { lastActivity = Date.now(); }
function idleTick() {
    if (appMode !== 'staff' || staffLocked) return;
    // 163번: 원가·순이익을 연 채 1분 동안 손대지 않으면 가림(손님에게 화면을 돌려 보여 줄 때). 자동 잠금을 꺼 둔 기기에서도
    const marginBox = document.getElementById('marginCollapsibleContent');
    if (marginBox && !marginBox.classList.contains('hidden') && Date.now() - lastActivity > 60000) toggleMarginSection(false);
    const warn = document.getElementById('lockWarn');
    const limit = loadLockMin() * 60 * 1000, left = limit - (Date.now() - lastActivity);
    if (!limit || left > LOCK_WARN_MS) { if (warn) warn.classList.add('hidden'); return; }
    if (left <= 0) { lockStaff(); return; }
    if (warn) { document.getElementById('lockWarnSec').textContent = Math.ceil(left / 1000); warn.classList.remove('hidden'); }
}
function startIdleWatch() {
    lastActivity = Date.now();
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, markActivity, true));
    clearInterval(idleTimer);
    idleTimer = setInterval(idleTick, 1000);
    renderLockSetting();
}
function stopIdleWatch() {
    clearInterval(idleTimer);
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.removeEventListener(ev, markActivity, true));
    setStaffLockedUi(false);
}
// 잠금 중에는 뒤의 직원 화면을 누르거나 키보드로 고칠 수 없게 함 (화면은 PIN 창이 흐리게 덮음)
function setStaffLockedUi(on) {
    if (on) hideDbPrices();
    const sec = document.getElementById('trackExpressSection'); if (sec) sec.inert = on;
    const warn = document.getElementById('lockWarn'); if (warn) warn.classList.add('hidden');
}
function lockStaff() {
    if (appMode !== 'staff' || staffLocked) return;
    staffLocked = true;
    setStaffLockedUi(true);
    RedamAuth.requestUnlock();
}
function unlockStaff() {
    staffLocked = false;
    setStaffLockedUi(false);
    setFinderOnly(false);
    lastActivity = Date.now();
}
// 찾기만 열린 상태: 후보를 "고객에게 보여주기"로 보여 준 뒤 닫으면 PIN 없이 원단 › 찾기 화면까지만 씀 (고객과 나란히 앉아 볼 때 PIN을 계속 누르지 않게)
//  - 상담·서류·상담 기록·설정, 원단의 다른 탭, 새 상담은 PIN을 한 번 넣어야 열리고, 넣고 나면 평소대로 돌아감
//  - 자동 잠금·"지금 잠그기"·"잠그고 나가기"는 그대로
let staffFinderOnly = false;
function setFinderOnly(on) {
    staffFinderOnly = !!on;
    // 고객과 나란히 보는 상태: 가격 정렬·가격대 거름망은 숨기고, 골라 둔 것도 풀어 줌 (PIN을 넣은 평소 상태에서는 그대로 씀)
    if (staffFinderOnly) { if (finderSel.price) finderSel.price.clear(); if (finderSort === 'price') finderSort = 'light'; }
    if (staffFinderOnly) document.body.dataset.finderOnly = '1'; else delete document.body.dataset.finderOnly;
    renderLockSetting();
}
function finderGate(next) {
    if (appMode !== 'staff' || !staffFinderOnly) return false;
    RedamAuth.requestGate(next);
    return true;
}

// ==============================================================
// 작성 중 상담 자동 저장 / 상담 이력
//  - 3초마다 바뀐 내용만 저장합니다. (원가·계산 결과는 저장하지 않음)
//  - 다시 열었을 때 3시간 이내의 상담이면 자동 복구, 오래됐으면 "상담 이력"으로 옮겨
//    다음 고객에게 보이지 않게 합니다. 이력은 직원 모드(PIN)에서만 볼 수 있습니다.
// ==============================================================
const DRAFT_FRESH_MS = 3 * 60 * 60 * 1000;
const HISTORY_MAX = 500;
let __lastDraftJson = '';
let __historyUnsaved = null;       // 저장에 실패한 이력 목록 (창을 닫기 전까지 기억 → 백업·정리 후 다시 저장)

function collectConsultation() {
    // 직원 화면: 직원 공간 목록 + 고객 화면에서 공간 추가만 하고 아직 상담 전인 공간
    const src = !window.concierge ? rooms : (appMode === 'staff' ? rooms.concat(window.concierge.getPendingRoomsForSave ? window.concierge.getPendingRoomsForSave() : []) : window.concierge.getRoomsForSave());
    return {
        consultId: ensureConsultId(),      // 237번: 리담 서버가 같은 상담을 알아보는 번호
        name: ((document.getElementById('custName') || {}).value || '').trim(),
        phone: ((document.getElementById('custPhone') || {}).value || '').trim(),
        houseTaste: Object.assign({}, houseTaste),      // 우리 집 취향 (115번)
        rooms: src.map(r => ({
            name: r.name, sunlight: r.sunlight, lightLevel: r.lightLevel, floorTone: r.floorTone, wallTone: r.wallTone, mood: r.mood, wantMood: r.wantMood || null, colorStrength: r.colorStrength || null, colorAccent: r.colorAccent || null,
            roomType: r.roomType || null, lightBlock: r.lightBlock || null, privacy: r.privacy || null, sheerFeel: r.sheerFeel || null, blindWant: r.blindWant || null, diagnosed: !!r.diagnosed, pickVia: r.pickVia || null,      // 501번: 바로 고르기 경로 보존
            curtainConfig: roomCurtainConfig(r), ownTaste: !!r.ownTaste, ownPres: r.ownPres || null, ownTex: r.ownTex || null, pointTech: r.pointTech || null, pointOpen: r.pointOpen || null, colorFirst: r.colorFirst || null,      // 구성(커튼 줄에서 읽음)·이 공간만 다르게 (115·395번)
            planComp: r.planComp || null, planPicked: !!r.planPicked, compOk: !!r.compOk,      // 품목을 다 뺀(상담 전) 공간의 정한 구성 — 앱을 다시 열어도 답 한 줄 느낌·지난 구성 회색 그대로 (215번)
            measuredColor: r.measuredColor || null,          // 방 색 재기로 잰 벽·바닥 색 (사진은 저장 안 함)
            altLine: r.altLine ? Object.assign({}, r.altLine, { curtains: (r.altLine.curtains || []).map(c => { const x = Object.assign({}, c); delete x.calc; return x; }) }) : null, lineNo: r.lineNo || 1, pickPending: !!r.pickPending, altBuilding: !!r.altBuilding,      // 167번: 둘째 줄 후보 (안 고른 줄도 기록에)
            techGaps: (typeof colorTechGaps === 'function' && r.measuredColor) ? colorTechGaps(r.measuredColor) : null,      // 후보 0인 색 기법 (96번, 원단 들일 근거 · 화면엔 안 씀)
            pointWant: (typeof pointWantRecord === 'function' && r.measuredColor) ? pointWantRecord(r) : null,      // 포인트 원하는 자리와 실제 얼굴의 비틂 (195번, 구색 신호 · 화면엔 안 씀)
            panes: r.panes || null,      // 216번 (품목의 panes는 아래 curtains 통째 복사에 들어감)
            room3d: r.room3d || null,      // 258번: 입체 방(창 · 박스 · 가구 · 고른 모양) — 금액과 무관
            compareSlots: Array.isArray(r.compareSlots) ? JSON.parse(JSON.stringify(r.compareSlots)) : null,      // 500번: 입체 방 비교 후보(최대 3안)
            boxTops: (typeof normalizeBoxTops === 'function' ? normalizeBoxTops(r.boxTops) : (r.boxTops || null)),      // 401번(#242 · 결정 #665): 커튼박스 높이 3~5곳
            ...(r.boxTopsCleared ? { boxTopsCleared: true } : {}),
            width: r.width || null, height: r.height || null, spaceWidth: r.spaceWidth || null, spaceHeight: r.spaceHeight || null, sizeMode: r.sizeMode || null, colorSrc: r.colorSrc || null, cardParts: r.cardParts || null, linkDir: r.linkDir || null, windowDir: windowDirOf(r.windowDir),      // 중심 화면: 공간 추가 때 정한 크기·색 출처
            curtains: r.curtains.map(c => { const copy = Object.assign({}, c); delete copy.calc; return copy; })
        })),
        installFee: globalInstallFee,
        vat: globalVatOption,
        lightStand: !!globalLightStand,      // 견적서 빛 줄 (131번)
        lineLight: (globalLineLight.price || globalLineLight.fee) ? { price: globalLineLight.price, fee: globalLineLight.fee } : undefined,      // 146번
        move: globalMove.count > 0 ? { count: globalMove.count, unit: moveOf().unit || null } : undefined,      // 241번: 이전설치 창 수 · 창당 단가
        jogakboSeed: window.getJogakboSeed(),      // 조각보 모양 고정 (79번)
        picks: finderPicks.slice(),         // 원단 찾기에서 별표한 후보 색 (상담 기록에서 다시 열면 그대로)
        quoteDate: quoteDate || null, quoteValid: quoteValidOverride,      // 견적 날짜 (85번)
        outcome: consultOutcome || null,     // 상담 결과 (84번)
        choiceMemo: String(consultChoiceMemo || '').trim().slice(0, 140),     // 402번(#243 · 결정 #666): 고민했던 선택 1줄 메모
        quoteTotal: notionLedgerTotalNow(),   // 견적서 합계(빛·시공비·부가세 포함, 화면의 최종 금액) — 장부로 보내기 (201번)
        marginTotal: notionLedgerMarginNow(),   // 남는 돈 = 직원 화면 '예상 순이익'(원가 있을 때만, 없으면 null) — 201번 보완
        bookingPick: bookingPick || null   // 시공 날짜 잡기 (202번)
    };
}

function estimateSnapshotTotal(snap) {
    let sum = 0;
    snap.rooms.forEach(r => r.curtains.forEach(c => {
        sum += Pricing.priceItem(c, Pricing.pickFabric(FABRIC_DB, c.fabricId)).curtainSubtotal;
    }));
    return Pricing.totals(sum, snap.installFee, snap.vat).finalPrice;
}

function saveDraftTick() {
    try {
        const snap = collectConsultation();
        if (snap.rooms.length === 0) {
            if (__lastDraftJson !== '') clearDraft();
            return;
        }
        const json = JSON.stringify(snap);
        if (json === __lastDraftJson) return;
        __lastDraftJson = json;
        RedamStore.set(STORE_KEYS.draft, JSON.stringify(Object.assign({ updatedAt: Date.now() }, snap)));
    } catch (e) { console.warn('자동 저장 실패', e); }
}
function clearDraft() {
    __lastDraftJson = '';
    try { RedamStore.remove(STORE_KEYS.draft); } catch (e) {}
}

function loadHistory() {
    if (__historyUnsaved) return __historyUnsaved.slice();
    try { const h = JSON.parse(RedamStore.get(STORE_KEYS.history)); return Array.isArray(h) ? h : []; } catch (e) { return []; }
}
function saveHistory(list) {
    const kept = list.slice(0, HISTORY_MAX);
    try {
        RedamStore.set(STORE_KEYS.history, JSON.stringify(kept));
        __historyUnsaved = null;
        return true;
    } catch (e) {
        console.warn('이력 저장 실패', e);
        __historyUnsaved = kept;                   // 기기에 못 적은 목록은 화면이 열려 있는 동안만 남음
        warnHistoryFull();
        return false;
    }
}
// 기록 공간(브라우저 저장소)이 가득 차 이력을 못 적었을 때: 직원 화면에서만 알림 (고객 화면에는 띄우지 않음)
const HISTORY_FULL_MSG = '기록 공간이 가득 찼어요. 백업 후 오래된 기록을 정리해 주세요';
function warnHistoryFull() {
    if (__historyUnsaved && appMode === 'staff') showToast(HISTORY_FULL_MSG, 'error');
}
// 비공개 팩(백업)의 상담 기록을 이 기기 기록과 합침 — 덮어쓰지 않음. id가 같으면 더 새 것(updatedAt)만 남기고 최근 순으로 정렬
function mergeHistoryFromPack(incoming) {
    const byId = {};
    const usable = h => h && /^[\w-]+$/.test(h.id) && h.snapshot && Array.isArray(h.snapshot.rooms) && h.snapshot.rooms.every(r => r && Array.isArray(r.curtains));
    loadHistory().concat(incoming.filter(usable)).forEach(h => {
        if (!byId[h.id] || (h.updatedAt || 0) > (byId[h.id].updatedAt || 0)) byId[h.id] = h;
    });
    saveHistory(Object.values(byId).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
    renderHistory();
}
function archiveConsultation(snap, updatedAt) {
    if (!snap || !snap.rooms || snap.rooms.length === 0) return;
    const list = loadHistory();
    list.unshift({ id: 'h' + Date.now() + Math.floor(Math.random() * 1000), updatedAt: updatedAt || Date.now(), name: snap.name || '', total: estimateSnapshotTotal(snap), snapshot: snap });
    saveHistory(list);
}

function applySnapshot(snap) {
    roomIdCounter = 1; curtainIdCounter = 100;
    collapsedRooms.clear(); openCurtainDetails.clear();
    clearBudgetSwapsState();      // 400번
    // 직원 화면 공간 목록에는 커튼이 있는 공간만. 공간 추가만 하고 아직 상담 전인 공간(커튼 없음)은 고객 화면에만 (견적서·발주서에 빈 공간이 나오지 않게)
    const ordered = snap.rooms.map(r => r.curtains.length ? Object.assign({}, r, {
        id: roomIdCounter++,
        curtains: r.curtains.map(c => Object.assign({}, c, { id: curtainIdCounter++ }))
    }) : Object.assign({}, r, { curtains: [] }));
    ordered.forEach(migrateSurveyRoom);      // 394번: 상담 전 공간 포함 옛 pointTech 안전 변환
    rooms = ordered.filter(r => r.curtains.length);
    houseTaste = Object.assign(emptyHouseTaste(), snap.houseTaste || {});      // 우리 집 취향 (115번)
    globalInstallFee = snap.installFee;
    globalVatOption = snap.vat || 'consumer';
    globalLightStand = !!snap.lightStand;      // 131번 (옛 상담은 넣지 않음)
    globalLineLight = { price: Number(snap.lineLight && snap.lineLight.price) || 0, fee: Number(snap.lineLight && snap.lineLight.fee) || 0 };      // 146번
    lineLightInputsSync();
    globalMove = { count: Math.max(0, parseInt(snap.move && snap.move.count, 10) || 0), unit: (snap.move && Number(snap.move.unit) > 0) ? Number(snap.move.unit) : null };      // 241번 (옛 상담은 없음)
    moveInputsSync();
    jogakboSeed = (Number.isInteger(snap.jogakboSeed) && snap.jogakboSeed > 0) ? snap.jogakboSeed : newJogakboSeed();      // 옛 상담은 새 번호 (79번)
    quoteDate = /^\d{4}-\d{2}-\d{2}$/.test(snap.quoteDate || '') ? snap.quoteDate : null;      // 옛 상담은 처음 견적을 만들 때 정함 (85번)
    quoteValidOverride = (Number.isFinite(snap.quoteValid) && snap.quoteValid >= 0) ? Math.min(365, Math.round(snap.quoteValid)) : null;
    const qv1 = document.getElementById('quoteValidOverrideInput'); if (qv1) qv1.value = quoteValidOverride === null ? '' : quoteValidOverride;
    consultOutcome = (snap.outcome && OUTCOME_LABEL[snap.outcome.result]) ? snap.outcome : null;      // 84번
    consultChoiceMemo = (typeof snap.choiceMemo === 'string') ? snap.choiceMemo.trim().slice(0, 140) : '';      // 402번(#243)
    bookingPick = (snap.bookingPick && Number.isFinite(snap.bookingPick.start)) ? snap.bookingPick : null;      // 202번
    consultId = (typeof snap.consultId === 'string' && /^[\w-]{4,60}$/.test(snap.consultId)) ? snap.consultId : null;      // 237번: 옛 상담은 번호 없음 → 다음 저장 때 새로
    finderPicks = Array.isArray(snap.picks) ? snap.picks.filter(k => typeof k === 'string').slice(0, FINDER_PICK_MAX) : [];
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    set('custName', snap.name || ''); set('expressCustName', snap.name || ''); set('surveyCustName', snap.name || '');
    set('custPhone', snap.phone || ''); set('expressCustPhone', snap.phone || ''); set('surveyCustPhone', snap.phone || '');
    set('expressInstallFee', globalInstallFee); set('expressVatOption', globalVatOption); set('expressLightStand', globalLightStand ? '1' : '');
    renderSideCust();
    calculateAll();
    // 고객 화면은 순서 그대로 모든 공간으로 통째로 바꿈 (앞 상담의 상담 전 공간이 남지 않게)
    if (window.concierge) window.concierge.loadFromMaster(ordered, globalInstallFee, { replace: true });
}

function restoreDraftOnLoad() {
    let d = null;
    try { d = JSON.parse(RedamStore.get(STORE_KEYS.draft)); } catch (e) {}
    if (!d || !Array.isArray(d.rooms) || d.rooms.length === 0) return false;
    if (Date.now() - d.updatedAt > DRAFT_FRESH_MS) {
        archiveConsultation(d, d.updatedAt);       // 오래된 상담은 이력으로 옮기고 새로 시작
        clearDraft();
        return false;
    }
    applySnapshot(d);
    if (window.concierge) window.concierge.resume();      // 하던 상담이므로 시작 화면(로고 모션)은 건너뜀
    __lastDraftJson = JSON.stringify(collectConsultation());
    showToast('진행 중이던 상담을 복구했습니다.', 'info');
    return true;
}

function renderHistory() {
    const box = document.getElementById('historyList');
    if (!box) return;
    const list = loadHistory();
    const cnt = document.getElementById('historyCount'); if (cnt) cnt.textContent = list.length;
    const nav = document.getElementById('historyNavCount'); if (nav) nav.textContent = list.length || '';
    const full = document.getElementById('historyFullNotice'); if (full) full.classList.toggle('hidden', !__historyUnsaved);
    if (list.length === 0) { box.innerHTML = '<div class="text-xs text-slate-400 py-3 text-center">저장된 상담이 없습니다.</div>'; return; }
    // 이름·연락처 찾기 (연락처는 하이픈 없이 숫자만 쳐도 찾음)
    const q = ((document.getElementById('historySearch') || {}).value || '').trim().toLowerCase(), qDigits = q.replace(/\D/g, '');
    const shown = !q ? list : list.filter(h => {
        const phone = (h.snapshot && h.snapshot.phone) || '';
        const memo = (h.snapshot && h.snapshot.choiceMemo) || '';
        return (h.name || '').toLowerCase().includes(q) || phone.includes(q) || memo.toLowerCase().includes(q) || (qDigits.length >= 2 && phone.replace(/\D/g, '').includes(qDigits));
    });
    if (shown.length === 0) { box.innerHTML = '<div class="text-xs text-slate-400 py-3 text-center">찾는 상담이 없어요.</div>'; return; }
    const pad = n => String(n).padStart(2, '0');
    box.innerHTML = shown.map(h => {
        const d = new Date(h.updatedAt);
        const when = `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
        const nm = ((h.name || '(이름 없음)') + (h.snapshot && h.snapshot.phone ? ' · ' + h.snapshot.phone : '')).replace(/</g, '&lt;');
        const nRooms = h.snapshot.rooms.length;
        const hasAlt = (h.snapshot.rooms || []).some(r => r && r.altLine);
        const oc = outcomeText(h.snapshot.outcome).replace(/</g, '&lt;');
        const ocTone = h.snapshot.outcome ? ({ won: 'text-emerald-700', hold: 'text-amber-700', lost: 'text-rose-600' }[h.snapshot.outcome.result] || '') : '';
        const memo = String((h.snapshot && h.snapshot.choiceMemo) || '').trim().replace(/</g, '&lt;');
        return `<div class="flex items-center justify-between gap-2 py-2 border-b border-slate-100 text-xs">
            <div class="min-w-0">
                <div class="font-bold text-slate-800 truncate">${nm}${hasAlt ? '<span class="history-alt-badge">비교 후보</span>' : ''}</div>
                <div class="text-[11px] text-slate-400">${when} · 공간 ${nRooms}개 · ${(h.total || 0).toLocaleString()}원</div>
                <div class="text-[11px] font-bold ${ocTone}">${oc || '<span class="text-slate-300">결과 없음</span>'}</div>
                ${memo ? `<div class="history-memo">고민 메모: ${memo}</div>` : ''}
            </div>
            <div class="flex gap-1.5 flex-shrink-0">
                <button onclick="editHistoryOutcome('${h.id}')" class="bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 font-bold px-2.5 py-1.5 rounded-lg whitespace-nowrap">결과·메모</button>
                <button onclick="loadHistoryItem('${h.id}')" class="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold px-2.5 py-1.5 rounded-lg whitespace-nowrap">불러오기</button>
                <button onclick="deleteHistoryItem('${h.id}')" class="text-rose-500 hover:bg-rose-50 font-bold px-2 py-1.5 rounded-lg">삭제</button>
            </div>
        </div>`;
    }).join('');
}

async function loadHistoryItem(id) {      // 253·402번
    const list = loadHistory();
    const item = list.find(h => h.id === id);
    if (!item) return;
    const hasCur = hasMeaningfulConsultation();
    const msg = hasCur ? '이 상담을 불러옵니다. 지금 작성 중인 상담은 이력에 보관됩니다.\n(현재 단가표 기준으로 금액을 다시 계산합니다)' : '이 상담을 불러옵니다.\n(현재 단가표 기준으로 금액을 다시 계산합니다)';
    if (!(await askConfirm(msg))) return;
    if (hasCur) archiveConsultation(collectConsultation(), Date.now());
    saveHistory(loadHistory().filter(h => h.id !== id));       // 불러온 상담은 "진행 중"이 되므로 이력에서 이동
    applySnapshot(item.snapshot);
    finderTarget = null; finderView = 'grid'; resetFinderFilters(true);       // 원단 찾기의 넣을 칸·거름망은 상담 하나 동안만
    renderRooms();
    calculateAll();      // 불러온 뒤 견적란 품목 금액·산출수량·공간 소계를 채움 — renderRooms가 0원·-로 다시 그림 (215번)
    renderHistory();
    warnIfQuoteFabricsMissing();
    showToast('상담을 불러왔습니다. 현재 단가표 기준으로 다시 계산했습니다.', 'info');
}

// 상담 기록의 결과 · 고민 메모 고치기 (계약 직후 메모 추가, 보류 → 계약/안 됨 등, 84·402번)
function editHistoryOutcome(id) {
    const item = loadHistory().find(h => h.id === id);
    if (!item) return;
    const savedMemo = String((item.snapshot && item.snapshot.choiceMemo) || '').trim();
    const autoDraft = buildChoiceMemoDraft(item.snapshot && item.snapshot.rooms);
    const listTotal = (item.snapshot.outcome && Number(item.snapshot.outcome.listAt) > 0) ? item.snapshot.outcome.listAt : (item.snapshot.quoteTotal || item.total);
    openOutcomeDialog({
        title: '상담 결과 · 고민 메모', saveLabel: '저장', allowMemoOnly: true,
        initial: item.snapshot.outcome, choiceMemo: savedMemo || autoDraft, autoDrafted: !savedMemo && !!autoDraft,
        listTotal, margin: item.snapshot.marginTotal, vat: item.snapshot.vat,
        onSave: (out, memo) => {      // 244·402번
            const list = loadHistory(), t = list.find(h => h.id === id);
            if (!t) return;
            t.snapshot.outcome = out; t.snapshot.choiceMemo = memo; t.updatedAt = Date.now();
            saveHistory(list); renderHistory();
            queueNotionLedger(t.snapshot, t.snapshot.quoteTotal || t.total, t.snapshot.consultId || t.id);      // 201번: 옛 기록은 quoteTotal이 없어 기록 합계로 · 237번: 번호 없는 옛 기록은 기록 번호로
            showToast(out ? '상담 결과와 메모를 저장했습니다.' : '고민 메모를 저장했습니다.', 'info');
        }
    });
}

async function deleteHistoryItem(id) {      // 253번
    if (!(await askConfirm('이 상담 기록을 삭제할까요?', { danger: true }))) return;
    { const st = redamAppStore(), all = loadHistory(), it = all.find(h => h.id === id), cid = it && it.snapshot && it.snapshot.consultId;      // 330번: 되살리기로 다시 나타나지 않게(같은 상담 기록이 더 없을 때만)
      if (st && cid && !all.some(h => h.id !== id && h.snapshot && h.snapshot.consultId === cid)) { try { st.copyDrop('consult-' + cid); } catch (e) {} } }
    saveHistory(loadHistory().filter(h => h.id !== id));
    renderHistory();
}

// ---- 리담 서버 잇기 (237번, 옛 '장부로 보내기' 201번): 상담 한 건을 리담 서버로 → 서버가 손님 장부의 같은 연락처 줄에 견적 금액(계약이면 계약 금액도)·남는 돈 ----
// 옛 구글 중계(Apps Script) 대신 리담 서버 문(/app/consult · /app/slots · /app/booking). 함수 이름은 booking.js·ticket.js·index.html이 부르는 그대로 둠
// (243번) 앱 올리기는 리담 서버의 버튼이 함(결정 #266) — 안티그래비티 시공 · 자동 푸시 시험으로 더한 주석
// 서버 주소·기기 열쇠는 코드에 적지 않고 이 기기에만 저장(백업 파일에 안 담음 — STORE_KEYS에 넣지 않음). 열쇠는 상황판 › 견적 앱 › 태블릿 열쇠 만들기에서 복사
// 보내는 것: 상담 통째(이름·연락처·공간·고른 원단·견적서 합계·남는 돈·결과) — 서버 '상담' 표에 쌓임. 원단별 원가는 상담에 없어 안 감. 알림은 직원 화면에서만
const REDAM_SERVER_KEY = 'redam_server_v1', REDAM_SERVER_DEFAULT = 'https://srv.redam.kr';
const REDAM_CONSULT_QUEUE_KEY = 'redam_consult_queue_v1', REDAM_CONSULT_QUEUE_MAX = 20;      // 못 보낸 상담(같은 상담은 마지막 것 하나)
const NOTION_LEDGER_QUEUE_KEY = 'redam_notion_ledger_queue_v1';      // 옛 구글 중계(201번)로 못 보낸 금액 — 처음 열 때 서버 줄로 한 번 옮기고 더 안 씀(옛 주소·비밀 말 칸 redam_notion_ledger_v1은 그대로 둠)
let __notionLedgerBusy = false;
function redamServerRaw() { try { return JSON.parse(RedamStore.get(REDAM_SERVER_KEY)) || {}; } catch (e) { return {}; } }
function notionLedgerRelay() {      // 237번: 리담 서버 { url, key } 또는 null (booking.js도 부름)
    const v = redamServerRaw(), url = String(v.url || REDAM_SERVER_DEFAULT).trim().replace(/\/+$/, ''), key = String(v.key || '').trim();
    return (/^https?:\/\/[^\s/]+/.test(url) && /^rd_[A-Za-z0-9_-]{20,}$/.test(key)) ? { url, key } : null;
}
function redamServerFetch(path, opts) {      // 237번: 서버 문 부르기 — 열쇠는 머리말로(주소창·기록에 안 남게)
    const s = notionLedgerRelay();
    if (!s) return Promise.reject(new Error('setup'));
    const o = Object.assign({ cache: 'no-store' }, opts || {});
    o.headers = Object.assign({ authorization: 'Bearer ' + s.key }, o.body ? { 'content-type': 'application/json' } : {}, o.headers || {});
    return fetch(s.url + path, o);
}
window.redamServerFetch = redamServerFetch;
// ---- 330번(AI 할 일 #158-4 · #158-5): 안드로이드 앱(판 4부터 window.RedamStore)에 맡기기 ----
// 상담 · 계약 판처럼 서버에 꼭 가야 할 것은 앱 자기 방에 담아 두고 앱이 보냄(신호가 없으면 연결될 때, 앱을 닫아도). 상담은 사본도 앱에 남김(이 기기 저장소가 지워져도 되살림).
// 다리가 없으면(크롬 · 옛 앱) 모두 null · 0 → 지금처럼. 앱은 리담 서버(srv.redam.kr)로만 보내므로 서버 주소를 바꾼 기기는 사본만.
function redamAppStore() { try { return window.RedamStore && RedamStore.version() >= '1' ? RedamStore : null; } catch (e) { return null; } }
function redamAppHand(door, body, opts) {      // door = '/app/consult' · '/app/contract' 또는 null(사본만). 돌려줌 { ok, 보낼, 사본 } 또는 null
    const st = redamAppStore();
    if (!st) return null;
    const s = notionLedgerRelay();
    if (door && (!s || s.url !== REDAM_SERVER_DEFAULT)) door = null;
    const meta = Object.assign({}, opts || {});
    if (door) { meta.문 = door; meta.열쇠 = s.key; }
    if (!door && !meta.사본) return null;
    let id = '';
    try { id = st.begin(JSON.stringify(meta)); } catch (e) { id = ''; }
    if (!id) return null;
    const text = JSON.stringify(body), N = 256 * 1024;
    for (let i = 0; i < text.length; ) {
        let e = Math.min(i + N, text.length);
        const c = text.charCodeAt(e - 1);
        if (e < text.length && c >= 0xD800 && c <= 0xDBFF) e--;      // 두 칸 글자(이모지)를 반으로 자르지 않게
        if (!st.text(id, text.slice(i, e))) { st.cancel(id); return null; }
        i = e;
    }
    try { const r = JSON.parse(st.end(id)); return r && r.ok ? r : null; } catch (e) { return null; }
}
window.redamAppHand = redamAppHand;
function redamAppWaiting() {      // 앱이 들고 있는 보낼 것 수
    const st = redamAppStore(); if (!st) return 0;
    try { return JSON.parse(st.jobs()).filter(j => j.상태 === '기다림' || j.상태 === '열쇠').length; } catch (e) { return 0; }
}
// 앱이 다 보낸 것(보냄) · 서버가 안 받은 것(거절)을 읽어 flushNotionLedger와 같은 알림을 띄우고 치움(ack).
// 열쇠가 틀려 멈춘 것(열쇠)은 이 화면의 지금 열쇠를 한 번 앱에 다시 넣어 봄(앱 열쇠는 보낼 것이 없으면 지워지므로) — 그래도 안 되면 설정 확인 알림
let __redamAppKeyTried = false;
function redamAppResults() {
    const st = redamAppStore(); if (!st) return;
    let jobs = []; try { jobs = JSON.parse(st.jobs()); } catch (e) { return; }
    let sent = 0, setupBad = false;
    for (const j of jobs) {
        if (j.상태 === '열쇠') { setupBad = true; continue; }
        if (j.상태 !== '보냄' && j.상태 !== '거절') continue;
        const res = j.답 && typeof j.답 === 'object' ? j.답 : {};
        if (j.문 === '/app/consult' && j.상태 === '보냄') {
            const m = /^상담 · (\d{0,4}) · (견적|없음)$/.exec(j.이름 || ''), last4 = m ? m[1] : '', quoted = !!m && m[2] === '견적';
            if (res.ok) sent++;
            else if (res.reason === 'not_found' && quoted) notionLedgerToast(`장부에서 연락처 끝 ${last4} 손님 줄을 못 찾았어요. 장부에 손님을 먼저 적고 견적서를 다시 저장해 주세요.`, 'error');
            else if (res.reason === 'many' && quoted) notionLedgerToast(`장부에 연락처 끝 ${last4} 줄이 여럿이라 넣지 않았어요. 장부에서 직접 적어 주세요.`, 'error');
            else if (res.reason === 'no_phone' && quoted) notionLedgerToast('연락처가 없어 장부에 금액을 넣지 못했어요.', 'error');
        } else if (j.문 === '/app/consult') notionLedgerToast(`서버가 상담을 받지 않았어요${res.오류 ? ' — ' + res.오류 : ''}.`, 'error');
        else if (j.문 === '/app/contract' && j.이름 === '계약 판 · 동의') {      // 직접 누른 '동의'를 앱이 나중에 보낸 것 — 결과를 알림(조용히 보낸 '계약 판'은 지금처럼 말없이)
            if (j.상태 === '보냄' && res.ok) notionLedgerToast('앱에 담아 둔 계약서를 서버에 보냈어요 — 손님 화면은 [손님 동의 받기]를 다시 눌러 여세요.', 'success');
            else notionLedgerToast(`앱에 담아 둔 계약서를 서버가 받지 않았어요${res.오류 ? ' — ' + res.오류 : ''}. 계약 장에서 다시 보내 주세요.`, 'error');
        }
        try { st.ack(j.id); } catch (e) {}
    }
    if (sent) notionLedgerToast(`장부에 견적 금액을 넣었어요${sent > 1 ? ` (${sent}건)` : ''}.`, 'success');
    if (setupBad) {
        const r = notionLedgerRelay();
        if (!__redamAppKeyTried && r && r.url === REDAM_SERVER_DEFAULT) { __redamAppKeyTried = true; try { st.key(r.key); } catch (e) {} }
        else notionLedgerToast('리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).', 'error');
    }
    renderNotionLedgerStatus();
}
// 앱에 남긴 상담 사본 중 이 기기 기록 · 하던 상담에 없는 것(이름 consult-상담id). 단추 숫자와 되살리기가 같이 씀
function redamAppCopiesToRestore(st) {
    const known = {};
    loadHistory().forEach(h => { const cid = h.snapshot && h.snapshot.consultId; if (cid) known[cid] = true; if (/^c[\w-]{4,60}$/.test(h.id || '')) known[h.id.slice(1)] = true; });
    try { const d = JSON.parse(RedamStore.get(STORE_KEYS.draft)); if (d && d.consultId) known[d.consultId] = true; } catch (e) {}
    let list = []; try { list = JSON.parse(st.copies()); } catch (e) { list = []; }
    return list.filter(c => /^consult-[\w-]{4,60}$/.test(c.이름) && !known[c.이름.slice(8)]);
}
// 사본 → 상담 기록에 더함(설정의 [앱 사본 되살리기]). 기록이 받는 꼴(mergeHistoryFromPack의 usable)과 같은 것만 셈
function redamAppRestore() {
    const st = redamAppStore(); if (!st) return;
    const add = [];
    for (const c of redamAppCopiesToRestore(st)) {
        let bin = '', pos = 0, part;
        while ((part = st.copyChunk(c.이름, pos))) { const b = atob(part); bin += b; pos += b.length; }
        let item = null;
        try { item = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)))); } catch (e) { item = null; }
        const snap = item && item.snapshot, cid = item && item.id;
        if (!snap || !Array.isArray(snap.rooms) || !snap.rooms.length || !snap.rooms.every(r => r && Array.isArray(r.curtains)) || !/^[\w-]{4,60}$/.test(cid || '') || cid !== c.이름.slice(8)) continue;
        let total = 0; try { total = estimateSnapshotTotal(snap); } catch (e) { total = 0; }
        add.push({ id: 'c' + cid, updatedAt: Number(item.at) || Date.now(), name: snap.name || '', total, snapshot: snap });
    }
    if (add.length) mergeHistoryFromPack(add);
    showToast(add.length ? `앱 사본에서 상담 ${add.length}건을 상담 기록에 되살렸어요.` : '되살릴 사본이 없어요 — 이 기기 기록에 이미 다 있어요.', add.length ? 'success' : 'info');
    renderNotionLedgerStatus();
}
// ---- 245번: 폰에서 보낸 사진 · 폰에서 잰 크기 (리담 서버 /app/visit) ----
// 손님 연락처가 번호 전체가 되면 한 번 물어봄 → 이 손님(진행 중인 일 한 건)의 사진 목록 · 실측. 결과는 메모리에만(사진은 기기에 안 남김)
// 열쇠가 없거나 인터넷이 없으면 조용히 없음(지금 화면 그대로). 연락처가 바뀌면 앞 손님 것은 바로 버리고, 읽는 쪽(now)도 번호가 같을 때만 줌
// 쓰는 곳: concierge.js(연락처 칸 · 중심 화면 · 1.5 '폰에서 잰 크기' 칩) · room-color.js(색 재기 '○○에서 보냄 n' 단추). 바뀌면 document에 'redam-visit'
const redamVisit = (() => {
    let cur = null, busy = '', askedAt = 0, timer = 0;
    const thumbs = new Map();      // 사진 id → 작은 그림 blob 주소 (원본은 부른 쪽이 쓰고 바로 버림)
    const phoneNow = () => String(((document.getElementById('custPhone') || {}).value) || '').replace(/\D/g, '');
    const fullPhone = p => p.startsWith('010') ? p.length === 11 : /^0\d{8,10}$/.test(p);
    const tell = () => setTimeout(() => { try { document.dispatchEvent(new CustomEvent('redam-visit')); } catch (e) {} }, 0);      // 다음 틈에(그리는 도중에 또 그리지 않게)
    function drop() { cur = null; thumbs.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }); thumbs.clear(); }
    function shape(phone, r) {
        const own = (r && r.ok && Array.isArray(r.사진)) ? r.사진 : [];
        const today = (r && Array.isArray(r.사진_오늘)) ? r.사진_오늘 : [];
        const photos = (own.length ? own : today).filter(p => p && Number(p.id) > 0).slice(0, 80);      // 서버가 최신부터 줌
        const cnt = {};
        photos.forEach(p => { if (p.기기) cnt[p.기기] = (cnt[p.기기] || 0) + 1; });
        const device = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || '';      // 여러 기기면 가장 많은 것
        const measures = ((r && r.ok && Array.isArray(r.실측)) ? r.실측 : []).filter(m => m && String(m.이름 || '').trim());
        const jobId = (r && r.ok && r.일 && Number(r.일.id) > 0) ? Number(r.일.id) : null;      // 490번: 서버 작업 건 id
        return { phone, jobId, today: !own.length, photos, device, measures };
    }
    function ask() {
        const phone = phoneNow();
        if (cur && cur.phone !== phone) { drop(); tell(); }      // 다른 손님: 앞 손님 것은 바로 버림
        clearTimeout(timer);
        if (!fullPhone(phone) || !notionLedgerRelay() || navigator.onLine === false) return;
        if (busy === phone || (cur && cur.phone === phone && Date.now() - askedAt < 60e3)) return;      // 같은 번호는 1분 안에 다시 안 물음
        timer = setTimeout(async () => {      // 치는 도중엔 기다렸다가
            if (phoneNow() !== phone) return;
            busy = phone; askedAt = Date.now();
            let v = null;
            try {
                const res = await redamServerFetch('/app/visit', { method: 'POST', body: JSON.stringify(Object.assign({ phone }, (window.redamToday && window.redamToday.job(phone)) ? { 일: window.redamToday.job(phone) } : {})) });      // 311번: 오늘 곳에서 고른 손님이면 그 작업 건을 먼저(같은 번호의 다른 건과 헷갈리지 않게)
                if (res.ok) v = shape(phone, await res.json());
            } catch (e) { v = null; }
            busy = '';
            if (!v || phoneNow() !== phone) return;      // 못 물어봄 · 그사이 번호가 바뀜: 있던 것 그대로
            const before = cur ? JSON.stringify(cur) : '';
            if (cur && cur.phone !== phone) drop();
            cur = v;
            if (JSON.stringify(cur) !== before) tell();
        }, 300);
    }
    function now() { return (cur && cur.phone === phoneNow()) ? cur : null; }
    function label() {      // 색 재기 단추 이름: "S25 엣지에서 보냄 3" · "오늘 S25 엣지에서 보냄 3" (기기를 모르면 "보낸 사진 3"). 0장이면 ''
        const c = now();
        if (!c || !c.photos.length) return '';
        return (c.today ? '오늘 ' : '') + (c.device ? c.device + '에서 보냄 ' : '보낸 사진 ') + c.photos.length;
    }
    function image(id, small) {      // 그림 하나 → blob 주소. small: 작은 그림(기억해 둠) / 아니면 원본(부른 쪽이 다 쓰고 URL.revokeObjectURL)
        const c = now(), key = Number(id), p = c && c.photos.find(x => Number(x.id) === key);
        if (!p) return Promise.reject(new Error('none'));
        if (small && thumbs.has(key)) return Promise.resolve(thumbs.get(key));
        return redamServerFetch('/app/file?id=' + key + (small && p.작은 ? '&small=1' : ''))
            .then(r => { if (!r.ok) throw new Error('file ' + r.status); return r.blob(); })
            .then(b => {
                const u = URL.createObjectURL(b);
                if (!small) return u;
                if (cur !== c) { URL.revokeObjectURL(u); throw new Error('stale'); }      // 그사이 손님이 바뀜
                thumbs.set(key, u);
                return u;
            });
    }
    return { ask, now, label, image };
})();
window.redamVisit = redamVisit;

// ---- 490번(결정 #782 · #785): 공용 방 모형(판 2) 서버 연동 + 일시 끊김 보호 ----
// /app/rooms(읽기) · /app/rooms/save(쓰기, 수정 시각 409 충돌 보호).
// 인터넷이 잠시 끊기면 RedamStore 임시 대기열(redam_room_sync_queue_v1)에 보관했다가 online 복귀 시 자동 재전송.
const redamRoomSync = (() => {
    const QKEY = 'redam_room_sync_queue_v1';
    let flushing = false;
    const phoneNow = () => String(((document.getElementById('custPhone') || {}).value) || '').replace(/\D/g, '');
    const jobNow = (p) => {
        const v = window.redamVisit && window.redamVisit.now();
        if (v && v.jobId) return v.jobId;
        return (window.redamToday && p) ? window.redamToday.job(p) : null;
    };
    function loadQueue() {
        try {
            const raw = RedamStore.get(QKEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }
    function saveQueue(arr) {
        try {
            if (!arr.length) RedamStore.remove(QKEY);
            else RedamStore.set(QKEY, JSON.stringify(arr.slice(-30)));
        } catch (e) {}
    }
    function status() {
        return { offline: navigator.onLine === false, pending: loadQueue().length };
    }
    function emit() {
        setTimeout(() => { try { document.dispatchEvent(new CustomEvent('redam-sync-state', { detail: status() })); } catch (e) {} }, 0);
    }
    function enqueue(payload) {
        const q = loadQueue().filter(x => !(x && x.key === payload.key));
        q.push(payload);
        saveQueue(q);
        emit();
    }
    async function fetchRooms(opts) {
        const o = opts || {};
        const phone = o.phone || phoneNow();
        const job = o.jobId || jobNow(phone);
        if ((!phone && !job) || !notionLedgerRelay() || navigator.onLine === false) return { ok: false, reason: 'offline', rooms: [] };
        try {
            const res = await redamServerFetch('/app/rooms', { method: 'POST', body: JSON.stringify({ phone, 일: job }) });
            const j = await res.json();
            if (!res.ok || !j || !j.ok) return { ok: false, reason: (j && j.reason) || 'err', error: j && j.오류, rooms: [] };
            const RM = window.RedamRoomModel;
            const list = (Array.isArray(j.공간) ? j.공간 : []).map((row, idx) => {
                const model = row.방모형
                    ? (RM ? RM.normalizeRoomModel(row.방모형, j.공통) : row.방모형)
                    : (RM ? RM.fromLegacyPhoneMeasure(Object.assign({ 이름: row.이름 }, row.실측 || {}), { id: row.id, 작업건Id: j.일 && j.일.id, 순서: row.순서 || (idx + 1), 고친때: row.고친때 }) : null);
                if (model && model.meta) {
                    model.meta.id = row.id;
                    model.meta.고친때 = row.고친때 || model.meta.고친때;
                }
                return { id: row.id, name: row.이름, order: row.순서 || (idx + 1), updatedAt: row.고친때 || null, model, legacy: row.실측 || null };
            });
            return { ok: true, jobId: j.일 && j.일.id, common: j.공통 || null, rooms: list };
        } catch (e) {
            return { ok: false, reason: 'network', rooms: [] };
        }
    }
    async function sendSave(body) {
        const res = await redamServerFetch('/app/rooms/save', { method: 'POST', body: JSON.stringify(body) });
        let j = null;
        try { j = await res.json(); } catch (e) {}
        if (res.status === 409 || (j && j.reason === 'stale')) {
            return { ok: false, stale: true, error: (j && j.오류) || '다른 기기에서 더 나중에 수정되었습니다.' };
        }
        if (!res.ok || !j || !j.ok) {
            return { ok: false, reason: (j && j.reason) || 'err', error: j && j.오류 };
        }
        return { ok: true, data: j };
    }
    async function saveRooms(opts) {
        const o = opts || {};
        const phone = o.phone || phoneNow();
        const job = o.jobId || jobNow(phone);
        const list = Array.isArray(o.rooms) ? o.rooms : [];
        if (!list.length) return { ok: false, reason: 'empty' };
        const body = {
            phone,
            일: job,
            부분저장: o.partial !== false,
            공간: list.map((m, i) => ({
                id: (m && m.meta && m.meta.id) || null,
                이름: (m && m.meta && m.meta.이름) || '공간',
                순서: (m && m.meta && m.meta.순서) || (i + 1),
                기준고친때: (m && m.meta && m.meta.고친때) || null,
                방모형: m
            }))
        };
        if (o.common !== undefined) body.공통 = o.common;
        const qKey = `${job || phone}:${body.공간.map(x => x.id || x.이름).join(',')}`;
        if (!notionLedgerRelay() || navigator.onLine === false) {
            enqueue({ key: qKey, at: Date.now(), body });
            return { ok: false, queued: true, reason: 'offline' };
        }
        try {
            const r = await sendSave(body);
            if (r.ok || r.stale || r.reason === 'preview' || r.reason === 'bad') {
                const rest = loadQueue().filter(x => x && x.key !== qKey);
                saveQueue(rest);
                emit();
                return r;
            }
            enqueue({ key: qKey, at: Date.now(), body });
            return { ok: false, queued: true, reason: r.reason || 'err' };
        } catch (e) {
            enqueue({ key: qKey, at: Date.now(), body });
            return { ok: false, queued: true, reason: 'network' };
        }
    }
    async function flush() {
        if (flushing || !notionLedgerRelay() || navigator.onLine === false) { emit(); return; }
        const q = loadQueue();
        if (!q.length) { emit(); return; }
        flushing = true;
        const remain = [];
        for (const item of q) {
            try {
                const r = await sendSave(item.body);
                if (!r.ok && !r.stale && r.reason !== 'preview' && r.reason !== 'bad') remain.push(item);
            } catch (e) {
                remain.push(item);
            }
        }
        saveQueue(remain);
        flushing = false;
        emit();
    }
    return { fetchRooms, saveRooms, flush, status, emit };
})();
window.redamRoomSync = redamRoomSync;

// ---- 311번(AI 할 일 #124 · 메모함 #76): 시작 화면 '오늘 예정인 곳' (리담 서버 /app/today · /app/guest) ----
// 목록 줄에는 시간 · 상담/실측 · 단지(없으면 동네)만 — 손님과 같이 보는 화면이라 성함 · 연락처는 고른 뒤 하나만 받음(메모리에만, 기기에 저장 안 함)
// 열쇠가 없거나 인터넷이 없거나 옛 서버(문 없음)면 조용히 없음 — 시작 화면은 지금 그대로. 바뀌면 document에 'redam-today'
const redamToday = (() => {
    let day = 0, list = null, askedAt = 0, picked = null, wanted = 0;      // day: 오늘에서 며칠(-7 ~ 7) · picked: { 일, phone } · wanted: 마지막으로 누른 날(338번)
    const tell = () => setTimeout(() => { try { document.dispatchEvent(new CustomEvent('redam-today')); } catch (e) {} }, 0);
    const ymd = n => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);      // 한국 날짜
    // 338번: ‹ › 가 느리던 것 — 받은 날은 날짜별로 기억해 두고(1분 안이면 다시 안 물음), 보는 날의 앞뒤 날을 미리 받아 둠 → 누르면 바로 바뀜
    const kept = new Map(), asking = new Map();      // 날짜 → { list, at } · 날짜 → 묻는 중(같은 날을 두 번 묻지 않음)
    function fetchDay(n) {      // 그날 목록 | null(못 받음)
        const d = ymd(n);
        if (asking.has(d)) return asking.get(d);
        const p = (async () => {
            let v = null;
            try {
                const res = await redamServerFetch('/app/today?day=' + d);
                if (res.ok) { const r = await res.json(); if (r && r.ok && Array.isArray(r.목록) && r.날 === d) v = r.목록.filter(x => x && Number(x.일) > 0).slice(0, 31); }
            } catch (e) { v = null; }
            asking.delete(d);
            if (v) kept.set(d, { list: v, at: Date.now() });
            return v;
        })();
        asking.set(d, p);
        return p;
    }
    const fresh = n => { const k = kept.get(ymd(n)); return !!k && Date.now() - k.at < 60e3; };
    function ahead(n) { [n - 1, n + 1].forEach(m => { if (m >= -7 && m <= 7 && !fresh(m)) fetchDay(m); }); }      // 338번: 앞뒤 날을 조용히 미리
    async function load(n) {
        const want = Math.max(-7, Math.min(7, Number(n) || 0));
        if (!notionLedgerRelay() || navigator.onLine === false) { kept.clear(); if (list) { list = null; tell(); } return; }
        wanted = want;
        const k = kept.get(ymd(want));
        if (k) { day = want; list = k.list; tell(); }      // 338번: 받아 둔 날은 기다리지 않고 바로(1분이 넘었으면 아래에서 새로 받아 바꿈)
        if (fresh(want)) { ahead(want); return; }
        askedAt = Date.now();
        const v = await fetchDay(want);
        if (wanted !== want) return;      // 그사이 다른 날을 누름 — 그 날이 이김
        if (!v) { if (!k && want === 0 && list) { list = null; tell(); } return; }      // 옛 서버 · 못 물음: 오늘이면 숨김, 넘기던 중이면 있던 날 그대로
        day = want; list = v; tell();
        ahead(want);
    }
    function ensure() { if (!asking.size && Date.now() - askedAt > (list ? 60e3 : 10e3)) load(list ? day : 0); }      // 시작 화면에 올 때마다(받았으면 1분, 못 받았으면 10초 안엔 다시 안 물음 · 처음엔 askedAt 0이라 바로)
    async function pick(id) {
        if (!notionLedgerRelay()) return null;
        try {
            const res = await redamServerFetch('/app/guest', { method: 'POST', body: JSON.stringify({ 일: Number(id) }) });
            if (!res.ok) return null;
            const r = await res.json();
            if (!r || !r.ok) return null;
            picked = { 일: Number(r.일), phone: String(r.연락처 || '').replace(/\D/g, '') };
            return { name: String(r.이름 || ''), phone: String(r.연락처 || '') };
        } catch (e) { return null; }
    }
    function now() { return list ? { day, date: ymd(day), list } : null; }
    function job(phone) { return (picked && picked.phone && picked.phone === String(phone || '').replace(/\D/g, '')) ? picked.일 : null; }      // 고른 손님 번호 그대로일 때만
    function clear() { picked = null; }
    return { load, ensure, now, pick, job, clear };
})();
window.redamToday = redamToday;

// ---- 301번: 견적 앱이 원단 목록을 리담 서버에서 받고, 태블릿에서 고친 것은 서버로 올림 (redamPackSync) ----
const redamPackSync = (() => {
    const STORE_PACK_SYNC_KEY = 'redam_server_pack_v1';
    let busy = false;
    let uploadTimer = null;
    let pendingPackToApply = null;
    let isApplying = false;

    function loadRecord() {
        try {
            const v = JSON.parse(RedamStore.get(STORE_PACK_SYNC_KEY));
            return (v && typeof v === 'object') ? v : { 판: 0, 해시: null, 올린해시: null, 때: null };
        } catch (e) {
            return { 판: 0, 해시: null, 올린해시: null, 때: null };
        }
    }
    function saveRecord(rec) {
        try { RedamStore.set(STORE_PACK_SYNC_KEY, JSON.stringify(rec)); } catch (e) {}
        renderStatus();
    }

    function packCanon(v) {
        if (v === undefined) return 'null';
        if (v === null || typeof v !== 'object') return JSON.stringify(v);
        if (Array.isArray(v)) return '[' + v.map(packCanon).join(',') + ']';
        return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + packCanon(v[k])).join(',') + '}';
    }

    async function packHash(pack) {
        if (!pack || typeof pack !== 'object') return null;
        if (!window.crypto || !window.crypto.subtle) return null;
        try {
            const { savedAt, 판, 해시, history, ...rest } = pack;
            const canon = packCanon(rest);
            const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(canon));
            return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (e) {
            console.warn('packHash 실패', e);
            return null;
        }
    }

    function localPack() {
        if (typeof buildPrivatePackObject === 'function') {
            return buildPrivatePackObject({ forServer: true });
        }
        return null;
    }

    async function dirty() {
        const rec = loadRecord();
        const lp = localPack();
        if (!lp) return false;
        const h = await packHash(lp);
        if (!h) return false;
        return h !== rec.해시;
    }

    function hasRealFabrics() {
        if (!Costing.hasData()) return false;
        if (!Array.isArray(FABRIC_DB) || FABRIC_DB.length === 0) return false;
        if (typeof SAMPLE_FABRICS !== 'undefined' && Array.isArray(SAMPLE_FABRICS)) {
            const sampleIds = new Set(SAMPLE_FABRICS.map(f => f.id));
            if (FABRIC_DB.every(f => sampleIds.has(f.id))) return false;
        }
        return true;
    }

    function renderStatus(customMsg) {
        const stEl = document.getElementById('redamPackStatus');
        const btn = document.getElementById('redamPackFirstBtn');
        const relay = notionLedgerRelay();
        if (!relay) {
            if (stEl) {
                stEl.textContent = '원단 목록: 꺼짐';
                stEl.className = 'text-[11px] font-bold text-slate-400';
            }
            if (btn) btn.classList.add('hidden');
            return;
        }

        const rec = loadRecord();
        if (customMsg) {
            if (stEl) {
                stEl.textContent = `원단 목록: ${customMsg}`;
                stEl.className = 'text-[11px] font-bold text-slate-600';
            }
        } else if (rec.판 > 0) {
            let timeStr = '';
            if (rec.때) {
                try {
                    const d = new Date(rec.때);
                    const mm = String(d.getMonth() + 1).padStart(2, '0');
                    const dd = String(d.getDate()).padStart(2, '0');
                    const hh = String(d.getHours()).padStart(2, '0');
                    const min = String(d.getMinutes()).padStart(2, '0');
                    timeStr = ` · ${mm}-${dd} ${hh}:${min}`;
                } catch (e) {}
            }
            if (stEl) {
                stEl.textContent = `원단 목록: 서버와 맞음 (판 ${rec.판}${timeStr})`;
                stEl.className = 'text-[11px] font-bold text-emerald-700';
            }
        } else {
            if (stEl) {
                stEl.textContent = '원단 목록: 서버에 아직 없음';
                stEl.className = 'text-[11px] font-bold text-amber-700';
            }
        }

        if (btn) {
            if (rec.판 === 0 && hasRealFabrics()) {
                btn.classList.remove('hidden');
            } else {
                btn.classList.add('hidden');
            }
        }
    }

    function isCustomerConsulting() {
        if (appMode !== 'customer') return false;
        const hasRooms = Array.isArray(rooms) && rooms.length > 0;
        let cartHas = !!(window.concierge && window.concierge.cartCount && window.concierge.cartCount() > 0);
        return hasRooms || cartHas;
    }

    async function applyServerPack(pack, resp, opts = {}) {
        if (isCustomerConsulting()) {
            pendingPackToApply = { pack, resp, opts };
            return;
        }
        pendingPackToApply = null;
        isApplying = true;
        try {
            saveUndoSnapshot('서버 원단 목록 받기');
            if (typeof applyPrivatePack === 'function') {
                applyPrivatePack(pack, { serverFirst: true });
            }
            if (Array.isArray(pack.sampleBooks)) {
                try { RedamStore.set('redam_sample_books_v1', JSON.stringify(pack.sampleBooks)); } catch (e) {}
            } else {
                try { RedamStore.remove('redam_sample_books_v1'); } catch (e) {}
            }

            let priceReport = { priced: [], zero: [] };
            if (typeof priceNewFabrics === 'function') {
                priceReport = priceNewFabrics();
            }

            const rec = loadRecord();
            rec.판 = resp.판;
            rec.해시 = resp.해시;
            rec.때 = resp.때 || new Date().toISOString();
            saveRecord(rec);

            if (appMode === 'staff') {
                const nPriced = priceReport.priced.length;
                const nZero = priceReport.zero.length;
                if (nPriced > 0 || nZero > 0) {
                    const zeroNames = nZero > 0 ? ` · 원가가 없어 0원인 원단 ${nZero}개: ${priceReport.zero.join(', ')}` : '';
                    showToast(`새 원단 ${nPriced}개 판매가를 매겼어요${zeroNames}`, 'info');
                }
            }

            if (!opts.noUpload && await dirty()) {
                await upload();
            }
        } finally {
            isApplying = false;
        }
    }

    async function upload() {
        if (!navigator.onLine) return;
        const relay = notionLedgerRelay();
        if (!relay) return;
        const rec = loadRecord();
        if (!rec.판) return; // 처음 올리기는 단추로만
        if (!(await dirty())) {
            renderStatus();
            return;
        }

        const lp = localPack();
        if (!lp) return;
        const curHash = await packHash(lp);
        if (!curHash || curHash === rec.올린해시) return;

        if (busy) return;
        busy = true;
        try {
            const r = await redamServerFetch('/app/pack', {
                method: 'POST',
                body: JSON.stringify({ 기준판: rec.판, 팩: lp })
            });

            if (r.status === 401 || r.status === 403 || r.status === 429) {
                renderStatus('열쇠를 확인해 주세요');
                return;
            }
            if (r.status === 409) {
                // stale
                try {
                    const getRes = await redamServerFetch('/app/pack');
                    if (getRes.ok) {
                        const getJson = await getRes.json();
                        if (getJson && getJson.팩) {
                            const h = await packHash(getJson.팩);
                            if (h === getJson.해시) {
                                rec.올린해시 = curHash;
                                saveRecord(rec);
                                busy = false;
                                await applyServerPack(getJson.팩, getJson);
                                if (appMode === 'staff') {
                                    showToast('서버 판이 많이 바뀌어 서버 것으로 맞췄어요. 이 기기에서 고친 것은 [되돌리기]에 있어요.', 'info');
                                }
                            }
                        }
                    }
                } catch (e) {}
                return;
            }

            let resJson = null;
            try { resJson = await r.json(); } catch (e) {}
            if (!r.ok || !resJson) return;

            if (resJson.ok === false && resJson.reason === 'preview') {
                renderStatus('미리보기 판이라 올리지 않음');
                return;
            }

            if (resJson.판) {
                rec.올린해시 = curHash;
                saveRecord(rec);
                if (resJson.팩) {
                    const h = await packHash(resJson.팩);
                    if (h === resJson.해시) await applyServerPack(resJson.팩, resJson, { noUpload: true });      // 301번: 넣기는 한 곳에서(상담 중이면 미룸 · 다시 올리지 않음)
                } else {
                    rec.판 = resJson.판;
                    rec.해시 = resJson.해시;
                    rec.때 = resJson.때 || new Date().toISOString();
                    saveRecord(rec);
                }

                if (Array.isArray(resJson.충돌) && resJson.충돌.length > 0 && appMode === 'staff') {
                    showToast(`서버와 같은 곳을 둘 다 고쳐 서버 것을 두었어요(${resJson.충돌.length}곳).`, 'info');
                }
            }
        } catch (e) {
            console.warn('pack upload 실패', e);
        } finally {
            busy = false;
        }
    }

    async function ask() {
        if (!navigator.onLine) return;
        const relay = notionLedgerRelay();
        if (!relay) return;
        // 339번(결정 #537): 원단 사진도 서버 목록과 맞춤 — 새 것 · 바뀐 것만 조용히 받음(팩 받기가 먼저 끝나게 3초 뒤, 겹쳐 부르면 한 번만 돎)
        if (typeof syncServerPhotos === 'function') setTimeout(() => syncServerPhotos(), 3000);
        if (busy) return;

        const rec = loadRecord();
        if (rec.판 > 0 && (await dirty())) {
            await upload();
        }

        if (busy) return;
        busy = true;
        try {
            const cur = loadRecord();
            const haveParam = cur.판 ? `?have=${cur.판}` : '';
            const r = await redamServerFetch(`/app/pack${haveParam}`);
            if (r.status === 401 || r.status === 403 || r.status === 429) {
                renderStatus('열쇠를 확인해 주세요');
                return;
            }
            if (!r.ok) return;

            const resJson = await r.json();
            if (!resJson) return;

            if (resJson.없음) {
                renderStatus();
                return;
            }
            if (resJson.같음) {
                renderStatus();
                return;
            }
            if (resJson.팩) {
                const h = await packHash(resJson.팩);
                if (h && h === resJson.해시) {
                    busy = false;
                    await applyServerPack(resJson.팩, resJson);
                }
            }
        } catch (e) {
            console.warn('pack ask 실패', e);
        } finally {
            busy = false;
        }
    }

    async function firstUpload() {
        if (busy) return;
        const relay = notionLedgerRelay();
        if (!relay) {
            showToast('먼저 리담 서버 열쇠를 넣어 주세요.', 'error');
            return;
        }
        if (!hasRealFabrics()) {
            showToast('올릴 원단 데이터가 없습니다.', 'error');
            return;
        }
        const nFab = Array.isArray(FABRIC_DB) ? FABRIC_DB.length : 0;
        let nCol = 0;
        try {
            const cs = colorsStore();
            Object.values(cs).forEach(arr => { if (Array.isArray(arr)) nCol += arr.length; });
        } catch (e) {}

        const ok1 = await askConfirm(
            `이 태블릿의 원단 ${nFab}개 · 색 ${nCol}개 · 원가 · 판매가를 리담 서버에 처음 올립니다.\n` +
            `앞으로는 서버가 원본이 되고, 다른 기기는 서버에서 받습니다.\n\n계속할까요?`
        );
        if (!ok1) return;

        const ok2 = await askConfirm(
            `⚠️ 서버에 원단 목록을 처음 올립니다.\n\n` +
            `이 기기의 내용이 서버 원본이 됩니다. 정말 올릴까요?`,
            { danger: true }
        );
        if (!ok2) return;

        busy = true;
        try {
            const checkRes = await redamServerFetch('/app/pack');
            if (!checkRes.ok) throw new Error('서버 확인 실패');
            const checkJson = await checkRes.json();
            if (!checkJson.없음) {
                showToast('서버에 이미 원단 목록이 있습니다. 서버 목록을 먼저 받습니다.', 'info');
                busy = false;
                await ask();
                return;
            }

            const lp = localPack();
            const r = await redamServerFetch('/app/pack', {
                method: 'POST',
                body: JSON.stringify({ 팩: lp })
            });
            const resJson = await r.json();
            if (resJson && resJson.판) {
                const rec = loadRecord();
                rec.판 = resJson.판;
                rec.해시 = resJson.해시;
                rec.올린해시 = await packHash(lp);
                rec.때 = resJson.때 || new Date().toISOString();
                saveRecord(rec);
                if (resJson.팩 && (await packHash(resJson.팩)) === resJson.해시) await applyServerPack(resJson.팩, resJson, { noUpload: true });      // 301번
                showToast(`서버에 원단 ${nFab}개 · 색 ${nCol}개를 처음 올렸어요.`, 'success');
                busy = false;
                await ask();
            } else {
                throw new Error((resJson && resJson.오류) || '올리기 실패');
            }
        } catch (e) {
            showToast(`처음 올리기 실패: ${e.message}`, 'error');
        } finally {
            busy = false;
        }
    }

    function touched() {
        if (isApplying) return;
        if (loadRecord().판 > 0) renderStatus('올릴 것 있음');
        if (uploadTimer) clearTimeout(uploadTimer);
        uploadTimer = setTimeout(() => {
            uploadTimer = null;
            upload();
        }, 2000);
    }

    function onEnterStaff() {
        if (pendingPackToApply) {
            const p = pendingPackToApply;
            pendingPackToApply = null;
            applyServerPack(p.pack, p.resp, p.opts);
        }
    }

    function hasSynced() {
        const rec = loadRecord();
        return rec.판 > 0;
    }

    function init() {
        renderStatus();
        ask();
        window.addEventListener('online', ask);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') ask();
        });
        setInterval(() => {
            if (document.visibilityState === 'visible') ask();
        }, 10 * 60 * 1000);
    }

    return {
        init,
        ask,
        upload,
        firstUpload,
        touched,
        onEnterStaff,
        hasSynced,
        renderStatus
    };
})();
window.redamPackSync = redamPackSync;

function notionLedgerQueue() { try { const q = JSON.parse(RedamStore.get(REDAM_CONSULT_QUEUE_KEY)); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
function notionLedgerSaveQueue(q) { try { RedamStore.set(REDAM_CONSULT_QUEUE_KEY, JSON.stringify(q.slice(-REDAM_CONSULT_QUEUE_MAX))); } catch (e) {} }
function migrateOldLedgerQueue() {      // 237번: 옛 구글 중계로 못 보내고 남은 금액 → 서버 줄로 한 번
    let old = [];
    try { old = JSON.parse(RedamStore.get(NOTION_LEDGER_QUEUE_KEY)) || []; } catch (e) {}
    if (!Array.isArray(old) || !old.length) return;
    const q = notionLedgerQueue();
    old.forEach(x => {
        const phone = String((x && x.phone) || '').replace(/\D/g, '');
        if (phone.length < 9 || q.some(y => y.id === 'old-' + phone)) return;
        q.push({ id: 'old-' + phone, at: Number(x.at) || Date.now(), snapshot: { name: '', phone, rooms: [], quoteTotal: Number(x.quote) || null, marginTotal: (x.margin === null || x.margin === undefined) ? null : Number(x.margin), outcome: x.won ? { result: 'won' } : null } });
    });
    notionLedgerSaveQueue(q);
    try { RedamStore.remove(NOTION_LEDGER_QUEUE_KEY); } catch (e) {}
}
function notionLedgerToast(msg, kind) { if (appMode === 'staff') showToast(msg, kind || 'info'); }
function notionLedgerTotalNow() {
    const el = document.getElementById('totalGrandPrice');
    const n = Number(((el && el.textContent) || '').replace(/\D/g, ''));
    return n > 0 ? n : null;
}
function notionLedgerMarginNow() {      // 201번 보완: 손해면 음수도 그대로
    const v = window.redamNetProfitNow;
    return (typeof v === 'number' && Number.isFinite(v)) ? Math.round(v) : null;
}
// 견적서를 저장·복사·인쇄한 뒤, 상담 결과를 남긴 뒤 부름. snap이 없으면 지금 상담, total이 없으면 지금 화면의 최종 금액
function queueNotionLedger(snap, total, id) {      // 237번: id = 상담 번호(없으면 그 상담의 consultId)
    // 237번: 열쇠를 넣기 전에도 줄에 모아 둠(최근 20건) — 열쇠를 넣는 순간 보냄(앱이 바뀐 뒤 열쇠 넣기 전 상담이 사라지지 않게)
    const s = Object.assign({}, snap || collectConsultation());
    const quote = Number(total || s.quoteTotal || notionLedgerTotalNow());
    if (quote > 0) s.quoteTotal = Math.round(quote);
    const cid = String(id || s.consultId || '');
    if (!/^[\w-]{4,60}$/.test(cid)) return;
    if (!s.rooms) s.rooms = [];
    const item = { id: cid, at: Date.now(), snapshot: s };
    // 330번: 안드로이드 앱이면 사본을 남기고, 열쇠가 있으면 보내기도 앱에 맡김(맡겼으면 이 화면 줄에서는 뺌)
    const appLast4 = String(s.phone || '').replace(/\D/g, '').slice(-4);
    const appHand = redamAppHand(notionLedgerRelay() ? '/app/consult' : null, item, { 같은것: 'consult:' + cid, 이름: `상담 · ${appLast4} · ${Number(s.quoteTotal) > 0 ? '견적' : '없음'}`, 사본: 'consult-' + cid });
    if (appHand && appHand.보낼) { notionLedgerSaveQueue(notionLedgerQueue().filter(x => x.id !== cid)); renderNotionLedgerStatus(); return; }
    notionLedgerSaveQueue(notionLedgerQueue().filter(x => x.id !== cid).concat([item]));      // 같은 상담은 마지막 것 하나만
    flushNotionLedger();
}
async function flushNotionLedger() {
    const relay = notionLedgerRelay();
    // 330번: 안드로이드 앱이면 이 화면 줄에 모인 상담을 앱으로 옮기고(앱이 연결될 때 보냄), 앱에도 지금 다시 보내 보라고 함
    //   이 화면이 보내는 중(__notionLedgerBusy)이면 옮기지 않음 — 같은 상담이 두 길로 동시에 가지 않게
    if (relay && !__notionLedgerBusy && redamAppStore()) {
        for (const item of notionLedgerQueue()) {
            const last4 = String((item.snapshot && item.snapshot.phone) || '').replace(/\D/g, '').slice(-4);
            const h = redamAppHand('/app/consult', item, { 같은것: 'consult:' + item.id, 이름: `상담 · ${last4} · ${Number(item.snapshot && item.snapshot.quoteTotal) > 0 ? '견적' : '없음'}`, 사본: 'consult-' + item.id });
            if (h && h.보낼) notionLedgerSaveQueue(notionLedgerQueue().filter(x => !(x.id === item.id && x.at === item.at)));
        }
        try { RedamStore.retry(); } catch (e) {}
    }
    if (!relay || __notionLedgerBusy || !notionLedgerQueue().length || navigator.onLine === false) { renderNotionLedgerStatus(); return; }
    __notionLedgerBusy = true;
    let sent = 0, kept = 0, setupBad = false;
    try {
        for (const item of notionLedgerQueue()) {
            let res = null, status = 0;
            try {
                const r = await redamServerFetch('/app/consult', { method: 'POST', body: JSON.stringify(item) });      // 237번
                status = r.status;
                res = await r.json();
            } catch (e) { res = null; }
            if (status === 401 || status === 403 || status === 429) { kept++; setupBad = true; continue; }      // 열쇠·주소 문제: 남겨 두고 설정 확인 알림
            if (!res || status >= 500) { kept++; continue; }                                                   // 인터넷·서버 문제: 남겨 두고 다음에
            notionLedgerSaveQueue(notionLedgerQueue().filter(x => !(x.id === item.id && x.at === item.at)));      // 됨·못 찾음·틀림은 목록에서 뺌
            const last4 = String((item.snapshot && item.snapshot.phone) || '').replace(/\D/g, '').slice(-4);
            const quoted = Number(item.snapshot && item.snapshot.quoteTotal) > 0;
            if (res.ok) sent++;
            else if (res.reason === 'not_found' && quoted) notionLedgerToast(`장부에서 연락처 끝 ${last4} 손님 줄을 못 찾았어요. 장부에 손님을 먼저 적고 견적서를 다시 저장해 주세요.`, 'error');
            else if (res.reason === 'many' && quoted) notionLedgerToast(`장부에 연락처 끝 ${last4} 줄이 여럿이라 넣지 않았어요. 장부에서 직접 적어 주세요.`, 'error');
            else if (res.reason === 'no_phone' && quoted) notionLedgerToast('연락처가 없어 장부에 금액을 넣지 못했어요.', 'error');
        }
    } finally { __notionLedgerBusy = false; }
    if (sent) notionLedgerToast(`장부에 견적 금액을 넣었어요${sent > 1 ? ` (${sent}건)` : ''}.`, 'success');
    if (setupBad) notionLedgerToast('리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).', 'error');
    else if (kept) notionLedgerToast(`서버에 못 보낸 상담 ${kept}건은 모아 두었다가 다음에 저절로 보냅니다.`, 'info');
    renderNotionLedgerStatus();
}
// 설정 칸 (직원 화면 › 설정 › 리담 서버 잇기, 237번 — 칸 id는 옛 이름 그대로)
function saveNotionLedgerRelay() {
    const url = ((document.getElementById('notionLedgerUrlInput') || {}).value || '').trim();
    const key = ((document.getElementById('notionLedgerSecretInput') || {}).value || '').trim();
    try { if (!key && (!url || url === REDAM_SERVER_DEFAULT)) RedamStore.remove(REDAM_SERVER_KEY); else RedamStore.set(REDAM_SERVER_KEY, JSON.stringify({ url: url || REDAM_SERVER_DEFAULT, key })); } catch (e) {}
    renderNotionLedgerStatus();
    { const r = notionLedgerRelay(), st = redamAppStore(); if (r && st && r.url === REDAM_SERVER_DEFAULT) { __redamAppKeyTried = false; try { st.key(r.key); } catch (e) {} } }      // 330번: 열쇠가 틀려 멈춘 것도 다시
    if (notionLedgerRelay()) flushNotionLedger();
    clearTimeout(saveNotionLedgerRelay.t);      // 331번: 칸이 글자마다 저장하므로, 다 넣고 1초 멈추면 한 번만 원단 목록을 받음(전에는 앱을 다시 열 때 · 10분마다만)
    saveNotionLedgerRelay.t = setTimeout(() => { if (notionLedgerRelay() && window.redamPackSync && redamPackSync.ask) redamPackSync.ask(); }, 1000);
}
function initNotionLedgerInputs() {
    migrateOldLedgerQueue();      // 237번
    const v = redamServerRaw();
    const u = document.getElementById('notionLedgerUrlInput'), s = document.getElementById('notionLedgerSecretInput');
    if (u) u.value = v.url || REDAM_SERVER_DEFAULT;
    if (s) s.value = v.key || '';
    renderNotionLedgerStatus();
}
function renderNotionLedgerStatus() {
    const el = document.getElementById('notionLedgerStatus');
    if (!el) return;
    const on = !!notionLedgerRelay(), n = notionLedgerQueue().length + redamAppWaiting(), raw = redamServerRaw();      // 330번: 앱이 든 것도 셈
    el.textContent = on ? ('켜짐' + (n ? ` · 보낼 것 ${n}건 남음` : '')) : ((raw.key ? '꺼짐 — 열쇠는 rd_로 시작하는 긴 글자예요. 상황판 › 견적 앱에서 복사해 붙여 넣어 주세요' : '꺼짐 — 상황판 › 견적 앱 › 태블릿 열쇠 만들기에서 복사해 붙여 넣어 주세요') + (n ? ` · 모아 둔 상담 ${n}건(열쇠를 넣으면 보냄)` : ''));
    el.className = 'text-[11px] font-bold ' + (on ? 'text-emerald-700' : 'text-slate-400');
    const rb = document.getElementById('redamAppRestoreBtn');      // 330번: 이 기기 기록에 없는 앱 사본이 있을 때만(안드로이드 앱에서만 보임)
    if (rb) { const st = redamAppStore(), k = st ? redamAppCopiesToRestore(st).length : 0; rb.classList.toggle('hidden', !k); rb.textContent = `앱 사본 되살리기 (${k})`; }
    if (window.redamPackSync && redamPackSync.renderStatus) redamPackSync.renderStatus();
}

// 오프라인 사용 준비 상태 표시
async function updateOfflineStatus() {
    const el = document.getElementById('offlineStatus');
    if (!el) return;
    try {
        if (!('serviceWorker' in navigator) || !window.caches) { el.textContent = '오프라인: 이 브라우저는 지원하지 않습니다'; return; }
        if (!navigator.serviceWorker.controller) { el.textContent = '오프라인: 준비 중 — 인터넷이 연결된 상태에서 앱을 한 번 더 열어 주세요'; el.style.color = '#b45309'; return; }
        const keys = (await (await caches.open('redam-app-v1')).keys()).map(r => r.url);
        const has = s => keys.some(u => u.includes(s));
        const ready = has('index.html') && has('tailwind.css') && has('font-awesome') && has('fonts.googleapis.com') && keys.some(u => /\.woff2?(\?|$)/.test(u));
        el.textContent = ready ? '오프라인: 사용 준비 완료 ✓' : '오프라인: 저장 중 — 인터넷이 연결된 상태에서 앱을 한 번 더 열어 주세요';
        el.style.color = ready ? '#15803d' : '#b45309';
    } catch (e) { el.textContent = ''; }
}

// 원단 분류 편집·색상 관리·원단 사진은 fabrics.js로 옮김 (130-2)
// 원단 찾기(원단 › 찾기 탭, 후보·고객에게 보여주기·색 지도)는 finder.js로 옮김 (130-2)

// ==============================================================
// 3. 직원 화면: 데이터 관리 표시
// ==============================================================
function updatePrivateStatus() {
    const st = document.getElementById('privStatus');
    if (st) {
        st.textContent = Costing.hasData()
            ? `원가 데이터: 있음 (${Object.keys(Costing.state.costs).length}개 품목)`
            : '원가 데이터: 없음 → 아래 "비공개 팩 불러오기"를 먼저 해 주세요';
        st.style.color = Costing.hasData() ? '' : '#b91c1c';
    }
    const legacyBtn = document.getElementById('legacyPurgeBtn');
    if (legacyBtn) legacyBtn.style.display = hasLegacyData() ? '' : 'none';
}
async function purgeLegacyDataConfirm() {      // 253번
    if (!(await askConfirm('구버전 앱이 남긴 데이터(원가 포함)를 이 기기에서 삭제합니다. 계속할까요?', { danger: true }))) return;
    purgeLegacyData();
    updatePrivateStatus();
    showToast('구버전 데이터를 삭제했습니다.');
}

function toggleMarginSection(forceOpen) {
    const content = document.getElementById('marginCollapsibleContent');
    const statusText = document.getElementById('marginAccordionStatus');
    const badge = document.getElementById('resMarginRateBadge');
    if (!content) return;

    const shouldOpen = forceOpen !== undefined ? forceOpen : content.classList.contains('hidden');
    if (shouldOpen) {
        content.classList.remove('hidden');
        if (statusText) statusText.textContent = '가리기';
        if (badge) badge.classList.remove('hidden');
    } else {
        content.classList.add('hidden');
        if (statusText) statusText.textContent = '보기';
        if (badge) badge.classList.add('hidden');
    }
}

function syncCustomerData() {
    calculateAll();
    const custName = (document.getElementById('custName') ? document.getElementById('custName').value : "").trim();
    const expressCust = document.getElementById('expressCustName');

    if (expressCust && expressCust.value !== custName) expressCust.value = custName;
    renderSideCust();
}

function updateGlobalInstallFee(val) {
    globalInstallFee = parseFloat(val) || 0;
    const expEl = document.getElementById('expressInstallFee');
    if (expEl && expEl.value != globalInstallFee) expEl.value = globalInstallFee;
    calculateAll();
}

function updateGlobalVatOption(val) {
    globalVatOption = val;
    const expEl = document.getElementById('expressVatOption');
    if (expEl && expEl.value !== globalVatOption) expEl.value = globalVatOption;
    calculateAll();
}

// 라인조명(COB) 설치 포함 금액 (146번): 이 상담만. 비우면 견적서에 나오지 않음
function updateGlobalLineLight(k, v) {
    const n = Math.round(Number(v));
    globalLineLight[k] = (Number.isFinite(n) && n > 0) ? n : 0;
    calculateAll();
    if (typeof saveDraftTick === 'function') saveDraftTick();
}
function lineLightInputsSync() {
    const el = document.getElementById('expressLinePrice'); if (el) el.value = globalLineLight.price || '';      // 설치 포함 한 칸
}
// 이전설치 창 수 (241번): 이 상담만. 창당 단가는 설정 값을 처음 넣을 때 상담에 적어 둠(나중에 설정을 바꿔도 이 견적은 그대로). 비우면 견적서에 안 나옴
function updateGlobalMove(v) {
    const n = Math.max(0, Math.min(99, parseInt(v, 10) || 0));
    globalMove = { count: n, unit: n > 0 ? ((globalMove.unit > 0 ? globalMove.unit : moveUnitPrice()) || null) : null };
    calculateAll();
    if (typeof saveDraftTick === 'function') saveDraftTick();
}
function moveInputsSync() {
    const el = document.getElementById('expressMoveCount'); if (el) el.value = globalMove.count || '';
}
// 견적서 빛 줄 켜고 끄기 (131번): 금액은 설정 › 견적서 고정 문구
function updateGlobalLightStand(val) {
    globalLightStand = !!val;
    const el = document.getElementById('expressLightStand');
    if (el && el.value !== (globalLightStand ? '1' : '')) el.value = globalLightStand ? '1' : '';
    calculateAll();
    if (typeof saveDraftTick === 'function') saveDraftTick();
}

// ==============================================================
// 2. ROOM & CURTAIN MANAGEMENT
// ==============================================================
const PRESET_LABEL_MAP = {
    sheer: "속지",
    drape: "겉지",
    blind: "블라인드",
    panel: "패널 커튼",
    "": "품목 미지정"
};

function getNextCurtainLabel(room, presetType) {
    const baseName = PRESET_LABEL_MAP[presetType] || "품목";
    if (!presetType) return "품목 미지정";
    
    const sameItems = room.curtains.filter(c => c.label.startsWith(baseName));
    if (sameItems.length === 0) {
        return baseName;
    }
    return `${baseName} ${sameItems.length + 1}`;
}

function nextRoomName() {
    const used = new Set(rooms.map(r => r.name));
    if (!used.has('거실')) return '거실';
    // 번호는 항상 "가장 큰 번호 + 1" (지운 번호를 다시 쓰지 않아 목록 순서가 뒤섞이지 않음, '방 1, 2, 3')
    let max = 0;
    rooms.forEach(r => {
        const m = /^(?:방|작은방)\s*(\d+)$/.exec(r.name);
        if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return `방 ${max + 1}`;
}

function addRoom() {
    const defFab = FABRIC_DB[0] ? FABRIC_DB[0].id : "DAM_WIDE_01";
    const newRoom = {
        id: roomIdCounter++,
        name: nextRoomName(),
        sunlight: "east",
        lightLevel: "mid",
        floorTone: "warm",
        wallTone: "cool",
        mood: "soft_warm",
        curtains: [
            { id: curtainIdCounter++, label: "속지", presetType: "sheer", width: 200, height: 200, sizeUnset: true, pleat: "2.0", pleatType: "나비주름", bookFilter: "ALL", fabricId: defFab, installType: "rail", floorGap: 0, hwName: "기본 레일", hwPrice: hwPriceOf('rail'), shapeFee: 0, leadBand: false, hotelFit: false, rates: optionRatesNow('rail') }      // 175번: 밑단 기본은 시접 (139번, 손님 화면과 같게)
        ]
    };
    rooms.push(newRoom);
    autoFillSurveyPicks(newRoom.id);
    renderRooms();
    renderSurvey();
    calculateAll();
    showToast(`[${newRoom.name}] 공간이 추가되었습니다.`);
}

async function removeRoom(roomId) {      // 253번
    const room = rooms.find(r => r.id === roomId);
    if (!room || !(await askConfirm(`'${room.name}' 공간을 삭제할까요?`, { danger: true }))) return;
    rooms = rooms.filter(r => r.id !== roomId);
    collapsedRooms.delete(roomId);
    renderRooms();
    renderSurvey();
    calculateAll();
    showToast("공간이 삭제되었습니다.");
}

function toggleHotelFit(roomId, curtainId) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    const c = room.curtains.find(item => item.id === curtainId);
    if (!c) return;

    const fab = FABRIC_DB.find(f => f.id === c.fabricId);
    if (fab && fab.calcType === "hebe") {
        c.hotelFit = false;
        return;
    }

    c.hotelFit = !c.hotelFit;
    renderRooms();
    calculateAll();
}

// 우드 블라인드 옵션 (241번): 리본끈(woodRibbon) · 35mm 슬랫(wood35). 켤 때 지금 설정 단가를 품목에 적어 둠(옛 품목은 rates에 칸이 없어서)
function toggleWoodOption(roomId, curtainId, key) {
    if (key !== 'woodRibbon' && key !== 'wood35' && key !== 'woodRound' && key !== 'oneCord') return;      // 305번 · 414번: 라운드 제작 · 알루미늄 원코드도 같은 길
    const room = rooms.find(r => r.id === roomId);
    const c = room && room.curtains.find(item => item.id === curtainId);
    if (!c) return;
    c[key] = !c[key];
    if (c[key]) {
        const now = optionRatesNow(c.installType || 'none');
        const ks = key === 'oneCord' ? ['oneCordPlain', 'oneCordPunch'] : [key];      // 305번: 원코드는 무지 · 타공 두 값을 함께 적어 둠(나중에 원단을 바꿔도 맞는 값)
        c.rates = Object.assign({}, c.rates || now, ...ks.map(x => ({ [x]: now[x] })));
        c.rates.cost = Object.assign({}, (c.rates && c.rates.cost) || now.cost, ...ks.map(x => ({ [x]: now.cost[x] })));
    }
    renderRooms();
    calculateAll();
    if (typeof saveDraftTick === 'function') saveDraftTick();
}

function addCurtainToRoom(roomId, presetType = "") {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;

    let targetFabId = FABRIC_DB[0] ? FABRIC_DB[0].id : "DAM_WIDE_01";
    let shapeFee = 0;
    let leadBand = false;
    let hotelFit = false;      // 212번: 겉지 줄도 호텔핏·형상기억 끔으로 시작 (손님 화면과 같게)
    let pleat = "2.0";
    let pleatType = "나비주름";
    let installType = "rail";
    let hwName = "기본 레일";
    let hwPrice = hwPriceOf('rail');
    let appliedPreset = presetType;
    let newLabel = getNextCurtainLabel(room, presetType);

    if (presetType === "sheer") {
        const sheerFab = FABRIC_DB.find(f => f.categoryType === "속지");
        if (sheerFab) targetFabId = sheerFab.id;      // 139번: 밑단 기본은 시접 (리드밴드는 고를 때만)
    } else if (presetType === "drape") {
        const drapeFab = FABRIC_DB.find(f => f.categoryType === "겉지");
        if (drapeFab) targetFabId = drapeFab.id;
    } else if (presetType === "blind") {
        const blindFab = FABRIC_DB.find(f => f.categoryType === "블라인드");
        if (blindFab) targetFabId = blindFab.id;
    } else if (presetType === "panel") {
        const panelFab = FABRIC_DB.find(f => f.categoryType === "겉지") || FABRIC_DB[0];
        if (panelFab) targetFabId = panelFab.id;
        pleat = "panel";
        pleatType = "패널";
        installType = "rail_2line";
        hwName = HW_NAMES.rail_2line;
        hwPrice = hwPriceOf('rail_2line');
    }

    const refW = room.curtains[0] ? room.curtains[0].width : 250;
    const refH = room.curtains[0] ? room.curtains[0].height : 230;
    const refOd = (presetType !== 'blind' && presetType !== 'panel') ? (room.curtains.find(x => x.presetType !== 'blind' && x.pleat !== 'panel' && x.pleatType !== '패널' && x.pleatType !== '판넬' && (x.openDir === 'left' || x.openDir === 'right')) || {}).openDir : undefined;      // 396번: 공간 단위 여는 방식 이어받기

    room.curtains.push({
        id: curtainIdCounter++,
        label: newLabel,
        presetType: appliedPreset,
        width: refW,
        height: refH,
        sizeUnset: room.curtains[0] ? !!room.curtains[0].sizeUnset : true,      // 163번: 첫 줄이 안 잰 값이면 이 줄도
        pleat: pleat,
        pleatType: pleatType,
        openDir: refOd,      // 396번
        bookFilter: "ALL",
        fabricId: targetFabId,
        installType: installType,
        floorGap: 0,
        hwName: hwName,
        hwPrice: hwPrice,
        shapeFee: shapeFee,
        leadBand: leadBand,
        hotelFit: hotelFit,
        rates: optionRatesNow(installType),      // 지금 설정의 가공·부자재 단가 (29번, 나중에 단가를 바꿔도 이 품목 금액은 그대로)
        panes: presetType === 'blind' && room.panes ? JSON.parse(JSON.stringify(room.panes)) : undefined      // 216번: 공간 나눔이 있으면 블라인드 줄로
    });

    autoFillSurveyPicks(room.id);
    renderRooms();
    calculateAll();
    showToast(`[${room.name}]에 '${newLabel}' 품목이 추가되었습니다.`);
}

function removeCurtainFromRoom(roomId, curtainId) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    if (room.curtains.length <= 1) {
        showToast("공간 당 최소 1개 품목이 필요합니다.", "info");
        return;
    }
    room.curtains = room.curtains.filter(c => c.id !== curtainId);
    renderRooms();
    calculateAll();
}

function updateRoomName(roomId, name) {
    const room = rooms.find(r => r.id === roomId);
    if (room) {
        room.name = name;
        calculateAll();
        renderSurvey();
        renderSideCust();
    }
}
// 직원 화면 공간 카드의 창 방향 (35번): 고객 화면과 같은 규칙(최대 2개, 반대쪽은 못 고름, 다시 누르면 꺼짐)
function staffWindowDirHtml(room) {
    const cur = windowDirOf(room.windowDir), txt = windowDirText(cur);
    const btns = ['E', 'W', 'S', 'N'].map(d => {
        const on = cur.includes(d), off = !on && (cur.includes(WINDOW_DIR_OPP[d]) || cur.length >= 2);
        return `<button type="button" class="staff-dir-btn${on ? ' on' : ''}"${off ? ' disabled' : ''} onclick="toggleRoomWindowDir(${room.id}, '${d}')">${WINDOW_DIR_WORD[d]}</button>`;
    }).join('');
    return `<div class="rc-summary staff-dir"><span class="rc-sum-lbl">창 방향</span>${btns}<span class="staff-dir-val">${txt ? txt + '쪽' : '모름'}</span></div>`;
}
function toggleRoomWindowDir(roomId, d) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    let cur = windowDirOf(room.windowDir);
    if (cur.includes(d)) cur = cur.filter(x => x !== d);
    else if (!cur.includes(WINDOW_DIR_OPP[d]) && cur.length < 2) cur.push(d);
    room.windowDir = cur;
    renderRooms();
    calculateAll();
}

function updateCurtainData(roomId, curtainId, key, val) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    const c = room.curtains.find(item => item.id === curtainId);
    if (!c) return;

    if ((key === 'fabricId' || key === 'colorName' || key === 'bookFilter') && !c.aiPick) {
        const def = bestForCurtain(room, c);
        if (def) c.aiPick = { fabricId: def.fabricId, colorName: def.colorName || '', dir: def.dir };
    }

    const prevFabricId = c.fabricId;
    const prevVal = c[key];      // 163번
    c[key] = val;
    if ((key === 'pleat' || key === 'width') && c.pok) {      // 370번: 직원이 주름 배수나 가로를 바꾸면 정한 폭 수를 풂(가로를 되돌려도 다시 살아나지 않게) — 가로면 한 줄 알림
        if (key === 'width') showToast(`정한 폭 수(${c.pok}폭)를 풀었어요 — 주름 배수로 다시 셉니다`, 'info');
        delete c.pok; delete c.pokW;
    }
    if ((key === 'pleat' && (val === 'panel' || prevVal === 'panel')) || (key === 'pleatType' && (val === '패널' || val === '판넬' || prevVal === '패널' || prevVal === '판넬'))) {      // 396번: 패널 전환 시 한 장·폭수 정리 및 커튼 바 갱신
        if (val === 'panel' || val === '패널' || val === '판넬') { delete c.openDir; delete c.pok; delete c.pokW; }
        renderRooms();
    }
    if (key === 'width' || key === 'height') {
        delete c.sizeUnset;      // 163번: 손으로 넣은 크기 = 잰 값
        // 163번: 공간 크기를 따라가던 줄(고치기 전 가로·세로가 공간 크기와 같던 줄)을 고치면 공간 크기도 같이 — 견적서·공간 머리에 옛 크기가 남지 않게. 크기가 다른 줄은 그대로(115번)
        const other = key === 'width' ? 'height' : 'width';
        if (room[key] != null && room[key] !== '' && Number(prevVal) === Number(room[key]) && Number(c[other]) === Number(room[other])) room[key] = val;
        // 164번: 견적란 공간 머리 "○ × ○ cm"를 다시 그리지 않아도 바로 맞춤 (머리를 그릴 때와 같은 셈)
        const sizeLbl = document.getElementById('roomSizeLbl-' + room.id);
        if (sizeLbl) sizeLbl.textContent = `${room.width || (room.curtains[0] && room.curtains[0].width) || 340} × ${room.height || (room.curtains[0] && room.curtains[0].height) || 235}`;
    }

    if (key === 'bookFilter') {
        if (val !== 'ALL') {
            const match = FABRIC_DB.find(f => f.book === val && f.id === c.fabricId);
            if (!match) {
                const firstInBook = FABRIC_DB.find(f => f.book === val);
                if (firstInBook) {
                    c.fabricId = firstInBook.id;
                    if (firstInBook.calcType === 'hebe') { c.hotelFit = false; delete c.openDir; delete c.pok; delete c.pokW; }      // 396번
                }
            }
        }
    } else if (key === 'fabricId') {
        const selFab = FABRIC_DB.find(f => f.id === val);
        if (selFab) {
            if (selFab.calcType === 'hebe') {
                c.hotelFit = false; delete c.openDir; delete c.pok; delete c.pokW;      // 396번
            }
            if (c.bookFilter !== 'ALL' && selFab.book !== c.bookFilter) {
                c.bookFilter = selFab.book;
            }
        }
    } else if (key === 'installType') {
        // 기구를 고르면 설정의 자당 단가가 들어감 (29번). rates가 있는 품목은 그 기구의 원가도 같이 바꿔 적음
        const t = HW_TYPES.includes(val) ? val : 'rail';
        c.hwName = HW_NAMES[t];
        c.hwPrice = hwPriceOf(t);
        if (c.rates && c.rates.cost) c.rates.cost.hw = optionCosts().rail[t];
        renderRooms();
    }
    if (c.fabricId !== prevFabricId) {
        delete budgetUndoMap[c.id]; delete c.budgetPrev;      // 400·422번: 수동으로 다른 원단을 고르면 이전 실속 비교·되돌리기 기록 제거
        const selFab = FABRIC_DB.find(f => f.id === c.fabricId);
        const ranked = (selFab && typeof rankColorsFor === 'function') ? rankColorsFor(selFab, roomWithSurveyTaste(room), curtainCategoryOf(c)) : [];
        c.colorName = (ranked[0] && ranked[0].name) || '';
    }
    if (c.fabricId !== prevFabricId || key === 'colorName') {
        delete c.toneStep; delete c.pickDir; delete c.baseFabricId; delete c.baseColorName;      // 직원 화면에서 원단·색을 바꾸면 한 톤·잇는 방향·사다리 기준은 지움 (28·49번)
        c.custPicked = false;      // 직원이 바꾸면 손님 표시는 내림 (116번)
        if (c.aiPick && c.fabricId === c.aiPick.fabricId && (c.colorName || '') === (c.aiPick.colorName || '')) {
            c.staffPicked = false; c.staffPick = null; c.changeReason = null;
        } else {
            c.staffPicked = true; c.staffPick = { fabricId: c.fabricId, colorName: c.colorName || '' };
        }
        renderRooms();
    } else if (key === 'bookFilter') {
        renderRooms();
    }
    const optEl = document.getElementById(`curtainOpt_${c.id}`);
    if (optEl) optEl.textContent = curtainOptionSummary(c);
    calculateAll();
}

// 상담 화면의 공간 카드 접기: 접으면 공간 이름 · 종류 · 소계만 보임 (공간이 많을 때 전체를 한눈에). 화면에서만 쓰는 상태라 저장하지 않음
const collapsedRooms = new Set();
function toggleRoomCollapse(roomId) {
    if (collapsedRooms.has(roomId)) collapsedRooms.delete(roomId); else collapsedRooms.add(roomId);
    renderRooms();
    calculateAll();
}
function setAllRoomsCollapsed(on) {
    collapsedRooms.clear(); openCurtainDetails.clear();
    if (on) rooms.forEach(r => collapsedRooms.add(r.id));
    renderRooms();
    calculateAll();
}
// 커튼 카드의 "세부 옵션"(가공 형태·설치 기구·바닥 간격·부자재 품명·형상기억·리드밴드·호텔핏): 자주 안 바꾸는 칸이라 접어 둠
// 펼쳐 둔 커튼은 화면을 다시 그려도 펼쳐진 채로 두고, 접힌 줄에는 지금 값(설치 기구 + 추가한 옵션)을 짧게 보여 줌
const openCurtainDetails = new Set();
function setCurtainDetailsOpen(curtainId, open) { if (open) openCurtainDetails.add(curtainId); else openCurtainDetails.delete(curtainId); }
// 원단 찾기: 원단 칸에 글자를 치면 책자·이름으로 좁혀진 목록이 나옴 (띄어 쓴 낱말이 모두 들어 있는 원단만. 예: "데미안 몽", "암막")
function fabricSearchLabel(f) { return f ? `${f.book} ${f.name}` : ''; }
function fabricSearchHits(query) {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    return FABRIC_DB.filter(f => { const hay = `${f.book} ${f.name} ${f.id}`.toLowerCase(); return words.every(w => hay.includes(w)); });
}
function renderFabricSearch(input, showAll) {
    const list = input.nextElementSibling;
    if (!list) return;
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const hits = fabricSearchHits(showAll ? '' : input.value);
    list.innerHTML = hits.length ? hits.map(f => {
        const spec = f.calcType === 'hebe' ? '헤베' : (f.calcType === 'width' ? `폭당 ${f.specCm}cm` : `Y당 ${f.specCm}cm`);
        return `<button type="button" data-id="${esc(f.id)}" class="${f.id === input.dataset.fabricId ? 'is-current' : ''}">${esc(f.book)} ${esc(f.name)}<small>${esc(f.categoryType || '')} · ${spec}</small></button>`;
    }).join('') : '<p>찾는 원단이 없어요</p>';
    list.hidden = false;
    if (showAll) { const cur = list.querySelector('.is-current'); if (cur) list.scrollTop = cur.offsetTop - 8; }
}
function pickFabricFromSearch(event, roomId, curtainId) {
    const btn = event.target.closest('button[data-id]');
    if (btn) updateCurtainData(roomId, curtainId, 'fabricId', btn.dataset.id);        // 화면을 다시 그리면서 목록도 닫힘
}
function fabricSearchKey(event, input) {
    if (event.key === 'Enter') { const first = input.nextElementSibling && input.nextElementSibling.querySelector('button[data-id]'); if (first) first.click(); }
    else if (event.key === 'Escape') input.blur();
}
// 칸을 벗어나면 목록을 닫고, 고르지 않았으면 지금 원단 이름으로 되돌림 (목록을 누르는 동안에는 닫히지 않게 잠깐 기다림)
function closeFabricSearch(input) {
    setTimeout(() => {
        if (!input.isConnected || document.activeElement === input) return;
        if (input.nextElementSibling) input.nextElementSibling.hidden = true;
        const fab = Pricing.pickFabric(FABRIC_DB, input.dataset.fabricId);
        input.value = fabricSearchLabel(fab);
    }, 200);
}
const INSTALL_TYPE_LABELS = { rail: '기본 레일', rail_2line: '패널 레일 (2줄)', rail_3line: '패널 레일 (3줄)', rod35: '35파이 봉', rod25: '25파이 봉' };
function curtainOptionSummary(c) {
    return '· ' + [INSTALL_TYPE_LABELS[c.installType] || c.hwName || '', Pricing.shapeOn(c, FABRIC_DB) ? '형상기억' : '', c.leadBand ? '리드밴드' : '', c.hotelFit ? '호텔핏' : ''].filter(Boolean).join(', ');      // 248번
}


// 직원 화면 상담란(설문)은 survey.js로 옮김 (130-2)

// 216번: 직원 견적란 블라인드 여러 장 — 나누기 전: [손잡이 우] [여러 장으로 나누기] / 나눈 뒤: 그림 막대 + 줄(번호 · 가로 · (세로) · 손잡이 · 몇 장 · 빼기) + [+ 줄 더하기] [높이 따로 넣기/높이 같이]
//   손잡이는 눌러서 좌 ↔ 우 (고객 화면과 같게). 숫자 칸은 치는 동안 다시 그리지 않음(막대·금액만)
function staffPaneHtml(room, c) {
    const rows = Pricing.panesOf(c), split = Pricing.paneSplit(c.panes);
    const sameH = rows.every(p => p.h == null);
    const handBtn = (i, p) => `<button type="button" onclick="flipStaffPaneHand(${room.id}, ${c.id}, ${i})" title="눌러서 좌·우 바꾸기" class="staff-btn whitespace-nowrap flex-shrink-0">손잡이 ${p.hand === 'L' ? '좌' : '우'}</button>`;
    const link = (on, label) => `<button type="button" onclick="${on}" class="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline underline-offset-4">${label}</button>`;
    if (!split) return `<div class="staff-panes flex items-center gap-3">${handBtn(0, rows[0])}${link(`staffSplitPanes(${room.id}, ${c.id})`, '여러 장으로 나누기')}</div>`;
    const num = (i, key, val, ph, w) => `<input type="number" value="${val || ''}" placeholder="${ph}" oninput="setStaffPane(${room.id}, ${c.id}, ${i}, '${key}', this.value)" class="${w} h-8 px-2 border rounded-lg text-xs font-bold text-indigo-950 bg-white outline-none min-w-0 box-border${key !== 'qty' && !(Number(val) > 0) ? ' size-out' : ''}">`;
    let h = `<div class="staff-panes space-y-1.5"><div id="staffPaneBar_${c.id}">${paneBarHtml(c)}</div>`;
    rows.forEach((p, i) => {
        h += `<div class="flex items-center gap-1.5"><span class="staff-num sm">${i + 1}</span>`
            + num(i, 'w', p.w == null ? c.width : p.w, '가로', 'w-20')
            + (sameH ? '' : num(i, 'h', p.h == null ? c.height : p.h, '높이', 'w-20'))      // 303번: 결정 #413
            + handBtn(i, p)
            + num(i, 'qty', p.qty, '장', 'w-14') + '<span class="text-[11px] text-slate-500">장</span>'
            + `<button type="button" onclick="removeStaffPane(${room.id}, ${c.id}, ${i})" class="whitespace-nowrap text-[11px] text-rose-500 hover:text-rose-700 font-bold px-1.5">빼기</button></div>`;
    });
    h += `<div class="flex gap-3">${link(`addStaffPane(${room.id}, ${c.id})`, '+ 줄 추가')}${link(`setStaffPaneSameH(${room.id}, ${c.id}, ${!sameH})`, sameH ? '높이 따로' : '높이 같게')}</div></div>`;
    return h;
}
// 블라인드 품목의 나눔을 고치고, 이 공간의 첫 블라인드면 공간 나눔도 같이 (고객 화면 수정하기·공간 화면과 어긋나지 않게)
function staffPaneSave(room, c, rows, redraw) {
    c.panes = rows;
    if (room.curtains.find(x => x.presetType === 'blind') === c) room.panes = rows ? JSON.parse(JSON.stringify(rows)) : null;
    if (redraw) renderRooms();
    else { const bar = document.getElementById('staffPaneBar_' + c.id); if (bar) bar.innerHTML = paneBarHtml(c); }
    calculateAll();
}
function staffPaneFind(roomId, curtainId) {
    const room = rooms.find(r => r.id === roomId), c = room && room.curtains.find(x => x.id === curtainId);
    return c ? { room, c, rows: Pricing.panesOf(c) } : null;
}
function staffSplitPanes(roomId, curtainId) {
    const f = staffPaneFind(roomId, curtainId); if (!f) return;
    staffPaneSave(f.room, f.c, [{ w: 0, h: null, hand: f.rows[0].hand, qty: 1 }, { w: 0, h: null, hand: Pricing.PANE_HAND_DEFAULT, qty: 1 }], true);
}
function addStaffPane(roomId, curtainId) {
    const f = staffPaneFind(roomId, curtainId); if (!f) return;
    const sameH = f.rows.every(p => p.h == null);
    f.rows.push({ w: 0, h: sameH ? null : (Number(f.c.height) || 0), hand: Pricing.PANE_HAND_DEFAULT, qty: 1 });
    staffPaneSave(f.room, f.c, f.rows, true);
}
function removeStaffPane(roomId, curtainId, i) {
    const f = staffPaneFind(roomId, curtainId); if (!f) return;
    f.rows.splice(i, 1);
    staffPaneSave(f.room, f.c, f.rows.length ? f.rows : null, true);      // 마지막 줄까지 빼면 나누기 전으로
}
function setStaffPane(roomId, curtainId, i, key, val) {
    const f = staffPaneFind(roomId, curtainId); if (!f || !f.rows[i]) return;
    f.rows[i][key] = key === 'qty' ? Math.max(1, Math.min(99, parseInt(val, 10) || 1)) : (parseFloat(val) || 0);
    staffPaneSave(f.room, f.c, f.rows, false);
}
function setStaffPaneSameH(roomId, curtainId, on) {
    const f = staffPaneFind(roomId, curtainId); if (!f) return;
    f.rows.forEach(p => { p.h = on ? null : (Number(f.c.height) || 0); });
    staffPaneSave(f.room, f.c, f.rows, true);
}
function flipStaffPaneHand(roomId, curtainId, i) {
    const f = staffPaneFind(roomId, curtainId); if (!f || !f.rows[i]) return;
    f.rows[i].hand = f.rows[i].hand === 'L' ? 'R' : 'L';
    staffPaneSave(f.room, f.c, f.rows, true);
}
// 396번(AI 할 일 #251): 직원 화면 커튼 여는 방식(양쪽 / 한 장 · 왼쪽 / 한 장 · 오른쪽) + 폭수 직접 정하기(보조 설명 없이 지금 커튼 설정 자리에 짧게)
function staffCurtainBarHtml(room, c, curFab) {
    if (!curFab || curFab.calcType === 'hebe' || c.pleat === 'panel' || c.pleatType === '패널' || c.pleatType === '판넬') return '';
    const od = Pricing.openDir(c);
    const hp = Pricing.handPok(c), curPok = hp || Pricing.autoPok(c, curFab);
    const btn = (v, txt) => `<button type="button" onclick="setRoomCurtainOpenDir(${room.id}, '${v}')" class="staff-toggle h-8 px-2.5 border rounded-lg transition${od === v ? ' is-on' : ''}">${txt}</button>`;
    return `<div class="flex flex-wrap items-center justify-between gap-2">`
        + `<div class="inline-flex items-center gap-1" role="group" aria-label="여는 방식">${btn('both', '양쪽')}${btn('left', '한 장 · 왼쪽')}${btn('right', '한 장 · 오른쪽')}</div>`
        + `<div class="inline-flex items-center gap-1" role="group" aria-label="폭수">`
        + `<button type="button" onclick="stepCurtainPok(${room.id}, ${c.id}, -1)"${curPok <= 1 ? ' disabled' : ''} aria-label="한 폭 줄이기" class="staff-toggle h-8 w-8 border rounded-lg transition flex items-center justify-center">−</button>`
        + `<span id="curtainPok_${c.id}" class="min-w-[3.2rem] text-center text-xs font-bold ${hp ? 'text-amber-800' : 'text-indigo-950'}">${curPok}폭</span>`
        + `<button type="button" onclick="stepCurtainPok(${room.id}, ${c.id}, 1)"${curPok >= 30 ? ' disabled' : ''} aria-label="한 폭 늘리기" class="staff-toggle h-8 w-8 border rounded-lg transition flex items-center justify-center">+</button>`
        + `</div></div>`;
}
function setRoomCurtainOpenDir(roomId, dir) {
    const room = rooms.find(r => r.id === roomId); if (!room) return;
    const d = (dir === 'left' || dir === 'right') ? dir : undefined;
    room.curtains.forEach(c => {
        const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
        if ((fab && fab.calcType === 'hebe') || c.presetType === 'blind' || c.pleat === 'panel' || c.pleatType === '패널' || c.pleatType === '판넬') return;
        if (d) c.openDir = d; else delete c.openDir;
    });
    renderRooms();
    calculateAll();
}
function stepCurtainPok(roomId, curtainId, delta) {
    const room = rooms.find(r => r.id === roomId); if (!room) return;
    const c = room.curtains.find(item => item.id === curtainId); if (!c) return;
    const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
    if (!fab || fab.calcType === 'hebe' || c.pleat === 'panel' || c.pleatType === '패널' || c.pleatType === '판넬') return;
    const auto = Pricing.autoPok(c, fab);
    const cur = Pricing.handPok(c) || auto;
    const next = Math.max(1, Math.min(30, cur + delta));
    if (next === auto) { delete c.pok; delete c.pokW; }
    else { c.pok = next; c.pokW = Number(c.width) || 0; }
    renderRooms();
    calculateAll();
}

// 401번(#242 · 결정 #665): 커튼박스 높이 3~5곳 정규화 · 최저값/수평 차이 셈 · 폰 실측 연동 · 직원 화면 표시 (공장 발주서 · 손님 화면 미노출)
function normalizeBoxTops(raw) {
    if (!raw) return null;
    const isObj = !Array.isArray(raw) && typeof raw === 'object';
    const src = Array.isArray(raw) ? raw : (isObj && Array.isArray(raw.tops) ? raw.tops : null);
    if (!src) return null;
    const len = ((isObj && Number(raw.topCount) === 5) || src.length > 3) ? 5 : 3;
    const out = [];
    let hasAny = false;
    for (let i = 0; i < len; i++) {
        const v = src[i];
        if (v === '' || v == null) { out.push(null); continue; }
        const n = Number(v);
        if (Number.isFinite(n) && n >= 1 && n <= 600) {
            out.push(Math.round(n * 10) / 10);
            hasAny = true;
        } else {
            out.push(null);
        }
    }
    return hasAny ? out : null;
}
function boxTopsStats(raw) {
    const arr = normalizeBoxTops(raw);
    if (!arr) return null;
    const labels = arr.length > 3 ? ['좌', '좌중', '중', '우중', '우'] : ['좌', '중', '우'];
    const nums = arr.filter(v => v != null);
    if (!nums.length) return null;
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const diff = Math.round((max - min) * 10) / 10;
    return { arr, labels, count: nums.length, min, max, diff, warn: nums.length >= 2 && diff >= 2, minInt: Math.floor(min) };
}
function phoneBoxTopsForRoom(roomName) {
    const nm = String(roomName || '').trim();
    if (!nm || !window.redamVisit || typeof window.redamVisit.now !== 'function') return null;
    const v = window.redamVisit.now();
    const list = (v && Array.isArray(v.measures)) ? v.measures : [];
    const m = list.find(x => x && String(x.이름 || '').trim() === nm && x.박스 && Array.isArray(x.박스.tops));
    if (!m) return null;
    return normalizeBoxTops({ tops: m.박스.tops, topCount: m.박스.topCount });
}
function roomBoxTopsInfo(room) {
    if (!room) return null;
    const own = normalizeBoxTops(room.boxTops);
    if (own) return { stats: boxTopsStats(own), fromPhone: false };
    if (!room.boxTopsCleared) {
        const ph = phoneBoxTopsForRoom(room.name);
        if (ph) return { stats: boxTopsStats(ph), fromPhone: true };
    }
    return null;
}
function applyRoomBoxMinHeight(roomId) {
    const room = rooms.find(r => r.id === roomId);
    const info = roomBoxTopsInfo(room);
    if (!room || !info || !info.stats || !(info.stats.minInt > 0)) return;
    const minH = info.stats.minInt;
    let changed = 0;
    (room.curtains || []).forEach(c => {
        const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
        const isBlind = (fab && fab.calcType === 'hebe') || c.presetType === 'blind';
        if (isBlind) return;
        c.height = minH;
        if (Number(room.width) > 0) delete c.sizeUnset;
        changed++;
    });
    if (changed > 0) room.height = minH;
    renderRooms();
    calculateAll();
    saveDraftTick();
    showToast(`[${room.name}] 커튼 높이를 발주 기준(최저) ${minH}cm로 맞췄습니다.`, 'info');
}
function staffBoxTopsBarHtml(room) {
    const info = roomBoxTopsInfo(room);
    if (!info || !info.stats) {
        return `<div class="staff-box-bar is-empty"><button type="button" onclick="openSurveySizeModal(${room.id}, true)" class="staff-box-add">+ 커튼박스 높이 3~5곳 기록</button></div>`;
    }
    const st = info.stats;
    const pts = st.arr.map((v, i) => v == null ? '' : `<span class="staff-box-pt${st.count >= 2 && v === st.min ? ' is-min' : ''}">${st.labels[i]} <b>${v}</b></span>`).filter(Boolean).join('');
    const diffHtml = st.count >= 2 ? `<span class="staff-box-badge${st.warn ? ' is-warn' : ''}">수평 차이 ${st.diff}cm${st.warn ? ' 주의' : ''}</span>` : '';
    const srcHtml = info.fromPhone ? '<span class="staff-box-src">폰 실측</span>' : '';
    const needApply = (room.curtains || []).some(c => {
        const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
        const isBlind = (fab && fab.calcType === 'hebe') || c.presetType === 'blind';
        return !isBlind && Number(c.height) !== st.minInt;
    });
    return `<div class="staff-box-bar"><div class="staff-box-main"><span class="staff-box-k">커튼박스(${st.count}곳)</span>${srcHtml}<span class="staff-box-pts">${pts}</span><span class="staff-box-badge is-min">발주 기준 ${st.min}cm</span>${diffHtml}</div><div class="staff-box-acts">${needApply ? `<button type="button" onclick="applyRoomBoxMinHeight(${room.id})" class="staff-box-apply">최저 ${st.minInt}cm 적용</button>` : ''}<button type="button" onclick="openSurveySizeModal(${room.id}, true)" class="staff-box-edit">수정</button></div></div>`;
}
if (typeof document !== 'undefined') {
    document.addEventListener('redam-visit', () => {
        if (typeof appMode === 'undefined' || appMode !== 'staff') return;
        const ae = document.activeElement;
        if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest && ae.closest('#trackExpressSection')) return;
        renderRooms();
        calculateAll();
    });
}

function renderRooms() {
    const container = document.getElementById('roomsContainer');
    if (!container) return;
    container.innerHTML = '';

    if (rooms.length === 0) {
        container.innerHTML = `<div class="bg-white rounded-2xl p-8 border border-dashed border-slate-300 text-center text-sm text-slate-500">
            등록된 공간이 없습니다. <button type="button" onclick="showStaffView('survey')" class="text-amber-800 font-bold underline underline-offset-4">상담란</button>에서 공간을 추가해 시작하세요.
        </div>`;
        if (typeof renderSurvey === 'function') renderSurvey();
        return;
    }

    const escText = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const finderHasBlind = finderEntries().some(e => e.cat === 'blind');      // 블라인드 칸의 "찾기" 버튼은 찾기 화면에 블라인드가 있을 때만 (색 정보가 들어온 블라인드만 나옴)

    if (rooms.length > 1) {
        const allCollapsed = rooms.every(r => collapsedRooms.has(r.id));
        const bar = document.createElement('div');
        bar.className = "flex justify-end";
        bar.innerHTML = `<button type="button" onclick="setAllRoomsCollapsed(${!allCollapsed})" class="text-xs font-bold text-slate-500 hover:text-slate-800 underline underline-offset-4 px-1">${allCollapsed ? '모두 펼치기' : '모두 접기'}</button>`;
        container.appendChild(bar);
    }

    rooms.forEach((room, roomIndex) => {
        const roomCard = document.createElement('div');

        if (collapsedRooms.has(room.id)) {
            // 접힌 공간: 한 줄 전체가 "펼치기" 버튼
            roomCard.className = "staff-room w-full min-w-0";
            roomCard.innerHTML = `
                <button type="button" onclick="toggleRoomCollapse(${room.id})" aria-expanded="false" class="w-full flex items-center gap-2.5 p-3.5 sm:px-5 sm:py-4 text-left rounded-2xl hover:bg-slate-50 transition">
                    <span class="staff-room-name font-serif-kr truncate flex-shrink-0 max-w-[40%]">${escText(room.name)}</span>
                    <span class="text-[11px] sm:text-xs text-slate-500 truncate flex-1 min-w-0">${escText(room.curtains.map(c => c.label).join(' + '))}</span>
                    <span class="staff-amt whitespace-nowrap flex-shrink-0" id="roomSubtotal_${room.id}">0원</span>
                    <span class="whitespace-nowrap flex-shrink-0 text-xs font-bold text-slate-500 flex items-center gap-1">펼치기 <i class="fa-solid fa-chevron-down text-[10px]"></i></span>
                </button>
            `;
            container.appendChild(roomCard);
            return;
        }

        roomCard.className = "staff-room p-3.5 sm:p-5 space-y-3 sm:space-y-4 relative w-full min-w-0";

        let curtainsHtml = "";
        room.curtains.forEach((c, curtainIndex) => {
            let curFab = Pricing.pickFabric(FABRIC_DB, c.fabricId);      // 못 찾으면 첫 원단으로 바꾸지 않고 "원단 없음" (126번)
            const isBlind = curFab && curFab.calcType === "hebe";
            const fabColors = curFab ? getFabricColors(curFab.id) : [];
            const colorSelect = fabColors.length ? `<div class="mt-1.5"><label class="block text-[10px] font-bold ${c.colorName ? 'text-slate-500' : 'text-rose-600'} mb-0.5">색상 번호 ${c.colorName ? '' : '(선택 필요)'}</label><select onchange="updateCurtainData(${room.id}, ${c.id}, 'colorName', this.value)" class="w-full px-2 py-1 border ${c.colorName ? 'border-slate-300' : 'border-rose-400'} rounded-lg text-xs font-semibold text-indigo-950 bg-white outline-none min-w-0"><option value="">(색상 선택)</option>${fabColors.map(cl => `<option value="${cl.name}" ${c.colorName === cl.name ? 'selected' : ''}>${cl.name}${/^\d+$/.test(cl.name) ? '번' : ''}${cl.label ? ' · ' + cl.label : ''}${cl.tone ? ' · ' + TONE_LABELS[cl.tone] : ''}</option>`).join('')}</select></div>` : '';

            let deduction = 3;
            if (c.installType === 'rod35') deduction = 10;
            else if (c.installType === 'rod25') deduction = 9;

            const floorGapVal = parseFloat(c.floorGap) || 0;
            const actualCurtainHeight = isBlind ? c.height : Math.max(0, (c.height || 0) - deduction + floorGapVal);

            curtainsHtml += `
                <div class="staff-curtain space-y-2.5 sm:space-y-3 relative w-full min-w-0">
                    <div class="flex justify-between items-center gap-2">
                        <div class="flex items-center gap-2 flex-1 min-w-0">
                            <span class="staff-num sm">${curtainIndex + 1}</span>
                            <input type="text" value="${c.label}" onchange="updateCurtainData(${room.id}, ${c.id}, 'label', this.value)" class="staff-curtain-name outline-none border rounded px-1 py-0.5 w-full min-w-0">
                        </div>
                        ${room.curtains.length > 1 ? `
                            <button onclick="removeCurtainFromRoom(${room.id},${c.id})" class="whitespace-nowrap flex-shrink-0 text-[11px] text-rose-500 hover:text-rose-700 font-bold px-1.5 py-0.5 rounded hover:bg-rose-50 transition flex items-center gap-1">
                                삭제
                            </button>
                        ` : ''}
                    </div>

                    <div class="grid grid-cols-3 gap-1.5 sm:gap-2 items-end">
                        <div class="min-w-0 flex flex-col justify-end">
                            <label class="block text-[10px] font-bold text-slate-500 mb-1 truncate">실측 가로 (cm)</label>
                            <input type="number" value="${c.width}" oninput="updateCurtainData(${room.id}, ${c.id}, 'width', parseFloat(this.value)||0); sizeInputMark(this)" onchange="sizeWarnToast(this.value, '가로')" class="w-full h-8 px-2 py-1 border rounded-lg text-xs font-bold text-indigo-950 bg-white outline-none focus:ring-1 focus:ring-amber-500 min-w-0 box-border${sizeClass(c, 'width')}">
                        </div>
                        <div class="min-w-0 flex flex-col justify-end">
                            <div class="flex justify-between items-center mb-1 gap-0.5">
                                <label class="block text-[10px] font-bold text-slate-500 truncate">높이(cm)</label>
                                ${!isBlind ? `<span class="staff-chip">제작:${actualCurtainHeight}</span>` : ''}
                            </div>
                            <input type="number" value="${c.height}" oninput="updateCurtainData(${room.id}, ${c.id}, 'height', parseFloat(this.value)||0); sizeInputMark(this)" onchange="sizeWarnToast(this.value, '높이')" class="w-full h-8 px-2 py-1 border rounded-lg text-xs font-bold text-indigo-950 bg-white outline-none focus:ring-1 focus:ring-amber-500 min-w-0 box-border${sizeClass(c, 'height')}">
                        </div>
                        <div class="min-w-0 flex flex-col justify-end">
                            ${isBlind ? `
                                <label class="block text-[10px] font-bold text-amber-800 mb-1 truncate">적용 면적</label>
                                <div class="staff-static w-full px-1.5 border rounded-lg text-center flex items-center justify-center truncate box-border">
                                    최저 2.0헤베
                                </div>
                            ` : `
                                <label class="block text-[10px] font-bold text-slate-500 mb-1 truncate">주름 방식</label>
                                <select onchange="updateCurtainData(${room.id},${c.id}, 'pleat', this.value)" class="w-full h-8 px-1 py-1 border rounded-lg text-xs font-semibold bg-white outline-none min-w-0 box-border">
                                    <option value="2.0" ${c.pleat==="2.0"?"selected":""}>2.0배 나비</option>
                                    <option value="1.5" ${c.pleat==="1.5"?"selected":""}>1.5배 평주름</option>
                                    <option value="2.5" ${c.pleat==="2.5"?"selected":""}>2.5배 나비</option>
                                    <option value="1.0" ${c.pleat==="1.0"?"selected":""}>1.0배 민자</option>
                                    <option value="panel" ${c.pleat==="panel"?"selected":""}>패널 제작</option>
                                </select>
                            `}
                        </div>
                    </div>

                    ${isBlind ? staffPaneHtml(room, c) : staffCurtainBarHtml(room, c, curFab)}
                    ${curtainPickBarHtml(room, c, curFab)}

                    <div class="min-w-0">
                        <div class="flex justify-between items-center mb-0.5">
                            <label class="block text-[10px] font-bold text-slate-500">원단 직접 바꾸기 (단가표·이름 검색)</label>
                            <span class="staff-chip">
                                ${curFab ? (isBlind ? "블라인드" : (curFab.calcType === "width" ? `폭당 ${curFab.specCm}cm` : `Y당 ${curFab.specCm}cm`)) : '<span class="no-fabric">원단 없음 — 다시 골라 주세요</span>'}
                            </span>
                        </div>
                        <div class="flex items-stretch gap-1.5">
                            <div class="fabric-combo flex-1 min-w-0">
                                <input type="text" value="${escText(fabricSearchLabel(curFab))}" data-fabric-id="${curFab ? escText(curFab.id) : ''}" autocomplete="off" placeholder="예: 데미안 몽크, 암막" onfocus="this.select(); renderFabricSearch(this, true)" oninput="renderFabricSearch(this)" onkeydown="fabricSearchKey(event, this)" onblur="closeFabricSearch(this)" class="fab-name-input w-full px-2 rounded-lg bg-white outline-none min-w-0">
                                <div class="fabric-combo-list custom-scrollbar" hidden onmousedown="event.preventDefault()" onclick="pickFabricFromSearch(event, ${room.id}, ${c.id})"></div>
                            </div>
                            ${isBlind && !finderHasBlind ? '' : `<button type="button" onclick="openFabricFinder(${room.id}, ${c.id})" title="색으로 원단 찾기" class="staff-btn whitespace-nowrap flex-shrink-0">찾기</button>`}
                            ${curFab && !curFab.sampleOnly ? `<button type="button" onclick="toggleBudgetSwap(${room.id}, ${c.id})" title="같은 색 실속 원단 1초 교체" class="staff-btn whitespace-nowrap flex-shrink-0${openBudgetSwapIds.has(c.id) ? ' is-active' : ''}">실속 교체</button>` : ''}
                            ${budgetUndoMap[c.id] ? `<button type="button" onclick="undoBudgetSwap(${room.id}, ${c.id})" title="교체 전 원래 원단으로 되돌리기" class="staff-btn budget-undo-btn whitespace-nowrap flex-shrink-0">되돌리기</button>` : ''}
                        </div>
                        ${openBudgetSwapIds.has(c.id) ? budgetSwapBoxHtml(room, c) : ''}
                        ${colorSelect}
                        ${isBlind && blindStripeMm(curFab) ? `<div class="text-[10px] text-slate-400 mt-0.5">줄 폭 참고: 솔리드 ${blindStripeMm(curFab).solid}mm · 쉬어 ${blindStripeMm(curFab).sheer}mm</div>` : ''}
                    </div>
                    ${(isBlind && curFab && curFab.blindKind === 'alu') ? `<div class="grid grid-cols-2 gap-1.5 sm:gap-2"><!-- 305번: 알루미늄 원코드(안 누르면 코드록) --><button type="button" onclick="toggleWoodOption(${room.id}, ${c.id}, 'oneCord')" class="staff-toggle w-full border rounded-lg transition flex items-center justify-center gap-1 ${c.oneCord ? 'is-on' : ''}"><span class="w-3 text-center">${c.oneCord ? '✓' : '+'}</span><span>원코드</span></button></div>` : ''}
                    ${(isBlind && curFab && curFab.blindKind === 'wood') ? `<div class="grid grid-cols-3 gap-1.5 sm:gap-2"><!-- 241번 · 414번: 우드 옵션 -->
                        ${[['woodRibbon', '리본끈'], ['wood35', '35mm 슬랫'], ['woodRound', '라운드 제작']].map(([k, nm]) => `<button type="button" onclick="toggleWoodOption(${room.id}, ${c.id}, '${k}')" class="staff-toggle w-full border rounded-lg transition flex items-center justify-center gap-1 ${c[k] ? 'is-on' : ''}"><span class="w-3 text-center">${c[k] ? '✓' : '+'}</span><span>${nm}</span></button>`).join('')}
                    </div>` : ''}

                    ${isBlind ? '' : `
                    <details class="curtain-more" ${openCurtainDetails.has(c.id) ? 'open' : ''} ontoggle="setCurtainDetailsOpen(${c.id}, this.open)">
                        <summary>세부 옵션 <span id="curtainOpt_${c.id}">${escText(curtainOptionSummary(c))}</span></summary>
                        <div class="space-y-2.5 sm:space-y-3 pt-2.5">
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
                                <div class="min-w-0">
                                    <label class="block text-[10px] font-bold text-indigo-950 mb-0.5 truncate">가공 형태</label>
                                    <select onchange="updateCurtainData(${room.id}, ${c.id}, 'pleatType', this.value)" class="w-full px-2 py-1 border border-amber-200 rounded-lg text-xs font-bold text-indigo-900 bg-white outline-none">
                                        <option value="나비주름" ${c.pleatType==="나비주름"||!c.pleatType?"selected":""}>나비주름</option>
                                        <option value="평주름" ${c.pleatType==="평주름"?"selected":""}>평주름</option>
                                        <option value="민자" ${c.pleatType==="민자"?"selected":""}>민자</option>
                                        <option value="패널" ${c.pleatType==="패널"||c.pleatType==="판넬"||c.pleat==="panel"?"selected":""}>패널 제작</option>
                                    </select>
                                </div>
                                <div class="min-w-0">
                                    <label class="block text-[10px] font-bold text-indigo-950 mb-0.5 truncate">설치 기구</label>
                                    <select onchange="updateCurtainData(${room.id}, ${c.id}, 'installType', this.value)" class="w-full px-2 py-1 border border-amber-200 rounded-lg text-xs font-bold text-indigo-900 bg-white outline-none">
                                        <option value="rail" ${c.installType==='rail'?'selected':''}>기본 레일</option>
                                        <option value="rail_2line" ${c.installType==='rail_2line'?'selected':''}>패널 레일 (2줄)</option>
                                        <option value="rail_3line" ${c.installType==='rail_3line'?'selected':''}>패널 레일 (3줄)</option>
                                        <option value="rod35" ${c.installType==='rod35'?'selected':''}>35파이 봉</option>
                                        <option value="rod25" ${c.installType==='rod25'?'selected':''}>25파이 봉</option>
                                    </select>
                                </div>
                                <div class="min-w-0">
                                    <label class="block text-[10px] font-bold text-indigo-950 mb-0.5 truncate">바닥 간격 (cm)</label>
                                    <input type="number" step="0.5" value="${c.floorGap ?? 0}" oninput="updateCurtainData(${room.id}, ${c.id}, 'floorGap', parseFloat(this.value)||0)" class="w-full px-2 py-1 border border-amber-200 rounded-lg text-xs font-black text-indigo-900 bg-white outline-none">
                                </div>
                            </div>

                            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                                <div class="min-w-0">
                                    <label class="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">부자재 품명</label>
                                    <input type="text" value="${isBlind ? '미사용' : c.hwName}" ${isBlind ? 'disabled' : ''} oninput="updateCurtainData(${room.id}, ${c.id}, 'hwName', this.value)" class="w-full px-1.5 sm:px-2 py-1 border rounded-lg text-xs outline-none min-w-0 bg-white">
                                </div>
                                <div class="min-w-0">
                                    <label class="block text-[10px] font-bold text-slate-500 mb-0.5 truncate">형상기억 가공</label>
                                    <select ${isBlind || Pricing.shapeLocked(c, FABRIC_DB) ? 'disabled' : ''} onchange="updateCurtainData(${room.id}, ${c.id}, 'shapeFee', this.value === 'on' ? ${c.rates ? 1 : 3000} : 0)" class="w-full px-1 py-1 border rounded-lg text-xs font-semibold outline-none min-w-0 bg-white">
                                        <option value="on" ${!isBlind && Pricing.shapeOn(c, FABRIC_DB) ? "selected" : ""}>적용</option>
                                        <option value="off" ${isBlind || !Pricing.shapeOn(c, FABRIC_DB) ? "selected" : ""}>미적용</option>
                                    </select>
                                </div>
                                <div class="min-w-0">
                                    <label class="block text-[10px] font-bold text-amber-800 mb-0.5 truncate">하단 리드밴드</label>
                                    <select ${isBlind ? 'disabled' : ''} onchange="updateCurtainData(${room.id}, ${c.id}, 'leadBand', this.value === 'true')" class="w-full px-1 py-1 border border-amber-300 rounded-lg text-xs font-semibold bg-amber-50/50 outline-none min-w-0">
                                        <option value="false" ${!c.leadBand ? 'selected' : ''}>미적용</option>
                                        <option value="true" ${c.leadBand ? 'selected' : ''}>적용</option>
                                    </select>
                                </div>
                                <div class="min-w-0 col-span-2 sm:col-span-1">
                                    <label class="block text-[10px] font-bold text-amber-800 mb-0.5 truncate">호텔 핏</label>
                                    <button type="button" ${isBlind || !c.hotelFit ? 'disabled' : ''} title="${c.hotelFit ? '' : '리담 핏은 없앴습니다 — 한 폭 더는 폭 수로(373번)'}" onclick="toggleHotelFit(${room.id}, ${c.id})" class="staff-toggle w-full border rounded-lg transition flex items-center justify-center gap-1 ${c.hotelFit ? 'is-on' : ''}">
                                        <span class="w-3 text-center">${c.hotelFit ? '✓' : '+'}</span>
                                        <span>호텔핏</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </details>
                    `}

                    <div class="staff-curtain-foot">
                        <div class="truncate flex-1 min-w-0">
                            산출수량: <strong id="curtainQty_${c.id}">-</strong>
                        </div>
                        <div class="whitespace-nowrap flex-shrink-0 text-right">
                            <span>판매가</span>
                            <strong class="staff-amt ml-1" id="curtainSub_${c.id}">0원</strong>
                        </div>
                    </div>
                </div>
            `;
        });

        const rW = room.width || (room.curtains[0] && room.curtains[0].width) || 340;
        const rH = room.height || (room.curtains[0] && room.curtains[0].height) || 235;
        const cfgSummary = room.curtains.map(c => c.label).join(' + ');

        roomCard.innerHTML = `
            <div class="staff-room-head">
                <div class="flex items-center gap-2 flex-1 min-w-0">
                    <input type="text" value="${room.name}" onchange="updateRoomName(${room.id}, this.value)" class="staff-room-name font-serif-kr outline-none border rounded px-1.5 py-0.5 min-w-0">
                    <span class="text-xs text-stone-500 whitespace-nowrap hidden sm:inline"><span id="roomSizeLbl-${room.id}">${rW} × ${rH}</span> cm${cfgSummary ? ' · ' + escText(cfgSummary) : ''}</span>
                </div>
                <div class="flex items-center gap-1.5 flex-shrink-0">
                    <button onclick="addCurtainToRoom(${room.id})" class="staff-btn whitespace-nowrap flex items-center gap-1">
                        + 커튼 줄 추가
                    </button>
                    <button type="button" onclick="toggleRoomCollapse(${room.id})" aria-expanded="true" class="whitespace-nowrap text-xs text-slate-500 hover:text-slate-800 font-bold px-2 py-1.5 rounded-xl hover:bg-slate-100 transition flex items-center gap-1">
                        접기 <i class="fa-solid fa-chevron-up text-[10px]"></i>
                    </button>
                </div>
            </div>
            ${staffBoxTopsBarHtml(room)}
            <div class="staff-curtains">${curtainsHtml}</div>
            <div class="staff-room-sum">
                <span class="truncate mr-2">${room.name} 소계</span>
                <span class="staff-amt font-serif-kr whitespace-nowrap flex-shrink-0" id="roomSubtotal_${room.id}">0원</span>
            </div>
        `;
        container.appendChild(roomCard);
    });
    refreshBudgetAllBar();      // 400번
    if (typeof renderSurvey === 'function') renderSurvey();
}

// 400번(결정 #658): 견적 단계 같은 색 실속 원단 1초 교체 + 전체 대안 보기 + 즉시 되돌리기 (직원 화면 전용)
const budgetUndoMap = {};
const openBudgetSwapIds = new Set();
let budgetBulkUndo = null;
let budgetAllOpen = false;
function clearBudgetSwapsState() {
    Object.keys(budgetUndoMap).forEach(k => delete budgetUndoMap[k]);
    openBudgetSwapIds.clear();
    budgetBulkUndo = null;
    budgetAllOpen = false;
    refreshBudgetAllBar();
}
function budgetEsc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function budgetSwapBoxHtml(room, c) {
    const res = (typeof findBudgetSwaps === 'function') ? findBudgetSwaps(c) : { ok: false, reason: '대안 탐색을 불러오지 못했어요.', list: [] };
    if (!res.ok) return `<div class="budget-swap-box"><div class="budget-swap-empty">${budgetEsc(res.reason)}</div></div>`;
    if (!res.list.length) return '<div class="budget-swap-box"><div class="budget-swap-empty">이미 실속 원단이거나 같은 색으로 10% 이상 저렴한 대안이 없어요.</div></div>';
    const rows = res.list.map(it => {
        const badges = [];
        if (it.relaxed) badges.push('<span class="budget-badge is-warn">색 약간 다름</span>');
        if (it.funcTag) badges.push(`<span class="budget-badge is-warn">${budgetEsc(it.funcTag)}</span>`);
        if (!it.relaxed && it.funcSame) badges.push('<span class="budget-badge is-ok">같은 색 · 기능 동일</span>');
        const colDisp = it.colorName + (/^\d+$/.test(it.colorName) ? '번' : '') + (it.colorLabel ? ' · ' + it.colorLabel : '');
        const subDisp = [it.fabBook, it.redamCode].filter(Boolean).join(' · ');
        const fidArg = JSON.stringify(it.fabricId).replace(/"/g, '&quot;');
        const colArg = JSON.stringify(it.colorName).replace(/"/g, '&quot;');
        return `<button type="button" class="budget-swap-row" onclick="applyBudgetSwap(${room.id}, ${c.id}, ${fidArg}, ${colArg})">
            <span class="budget-chip-pair" title="왼쪽 지금 색 / 오른쪽 대안 색"><i style="background:${budgetEsc(it.curHex || '#e5e0d8')}"></i><i style="background:${budgetEsc(it.hex || '#e5e0d8')}"></i></span>
            <span class="budget-swap-info">
                <span class="budget-swap-name">${budgetEsc(it.fabName)} <small>${budgetEsc(colDisp)}</small></span>
                <span class="budget-swap-meta">${subDisp ? budgetEsc(subDisp) + ' · ' : ''}ΔE ${it.de} ${badges.join(' ')}</span>
            </span>
            <span class="budget-swap-price"><strong>${it.newPrice.toLocaleString()}원</strong><small>-${it.save.toLocaleString()}원 (-${it.savePct}%)</small></span>
        </button>`;
    }).join('');
    return `<div class="budget-swap-box"><div class="budget-swap-head"><span>같은 색 실속 대안 (누르면 즉시 교체)</span><button type="button" onclick="toggleBudgetSwap(${room.id}, ${c.id})">닫기</button></div>${rows}</div>`;
}
function toggleBudgetSwap(roomId, curtainId) {
    if (openBudgetSwapIds.has(curtainId)) openBudgetSwapIds.delete(curtainId);
    else openBudgetSwapIds.add(curtainId);
    renderRooms();
    calculateAll();
}
function _swapCurtainFabricDirect(room, c, fabricId, colorName) {
    if (!c.aiPick && typeof bestForCurtain === 'function') {
        const def = bestForCurtain(room, c);
        if (def) c.aiPick = { fabricId: def.fabricId, colorName: def.colorName || '', dir: def.dir };
    }
    if (!budgetUndoMap[c.id]) {
        budgetUndoMap[c.id] = {
            fabricId: c.fabricId, colorName: c.colorName || '', bookFilter: c.bookFilter || 'ALL',
            custPicked: !!c.custPicked, staffPicked: !!c.staffPicked,
            staffPick: c.staffPick ? Object.assign({}, c.staffPick) : null,
            changeReason: c.changeReason || null
        };
    }
    if (!c.budgetPrev && (c.fabricId !== fabricId || (c.colorName || '') !== (colorName || ''))) c.budgetPrev = { fabricId: c.fabricId, colorName: c.colorName || '' };      // 422번(결정 #679): 입체 방 이전/바꾼 원단 1초 전환 · 나란히 보기용
    const selFab = FABRIC_DB.find(f => f.id === fabricId);
    c.fabricId = fabricId;
    c.colorName = colorName || '';
    if (selFab) {
        if (selFab.calcType === 'hebe') { c.hotelFit = false; delete c.openDir; delete c.pok; delete c.pokW; }
        if (c.bookFilter && c.bookFilter !== 'ALL' && selFab.book !== c.bookFilter) c.bookFilter = selFab.book;
    }
    delete c.toneStep; delete c.pickDir; delete c.baseFabricId; delete c.baseColorName;
    c.custPicked = false;
    c.staffPicked = true;
    c.staffPick = { fabricId: c.fabricId, colorName: c.colorName };
    c.changeReason = '가격';
}
function _restoreCurtainFromSnap(c, snap) {
    if (!c || !snap) return;
    c.fabricId = snap.fabricId;
    c.colorName = snap.colorName || '';
    c.bookFilter = snap.bookFilter || 'ALL';
    c.custPicked = !!snap.custPicked;
    c.staffPicked = !!snap.staffPicked;
    c.staffPick = snap.staffPick ? Object.assign({}, snap.staffPick) : null;
    c.changeReason = snap.changeReason || null;
    delete c.budgetPrev;      // 422번
}
function applyBudgetSwap(roomId, curtainId, fabricId, colorName) {
    const room = rooms.find(r => r.id === roomId);
    const c = room && room.curtains.find(x => x.id === curtainId);
    if (!room || !c) return;
    const beforeFab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
    const beforePrice = beforeFab ? ((Pricing.priceItem(c, beforeFab) || {}).curtainSubtotal || 0) : 0;
    _swapCurtainFabricDirect(room, c, fabricId, colorName);
    const afterFab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
    const afterPrice = afterFab ? ((Pricing.priceItem(c, afterFab) || {}).curtainSubtotal || 0) : 0;
    const save = Math.max(0, beforePrice - afterPrice);
    openBudgetSwapIds.delete(curtainId);
    renderRooms();
    calculateAll();
    showToast(`${afterFab ? afterFab.name : '실속 원단'}으로 교체했어요${save > 0 ? ` (-${save.toLocaleString()}원)` : ''}. [되돌리기]로 복구할 수 있어요.`);
}
function undoBudgetSwap(roomId, curtainId) {
    const room = rooms.find(r => r.id === roomId);
    const c = room && room.curtains.find(x => x.id === curtainId);
    const snap = budgetUndoMap[curtainId];
    if (!room || !c || !snap) return;
    _restoreCurtainFromSnap(c, snap);
    delete budgetUndoMap[curtainId];
    renderRooms();
    calculateAll();
    showToast('원래 원단으로 되돌렸어요.');
}
function refreshBudgetAllBar() {
    const undoBtn = document.getElementById('budgetAllUndoBtn');
    const panel = document.getElementById('budgetAllPanel');
    if (undoBtn) undoBtn.hidden = !(Array.isArray(budgetBulkUndo) && budgetBulkUndo.length > 0);
    if (!panel) return;
    if (!budgetAllOpen) { panel.hidden = true; panel.innerHTML = ''; return; }
    const hits = [];
    rooms.forEach(r => {
        (r.curtains || []).forEach(c => {
            const res = (typeof findBudgetSwaps === 'function') ? findBudgetSwaps(c, { limit: 1 }) : null;
            if (res && res.ok && res.list.length) {
                const top = res.list[0];
                const curFab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
                hits.push({ room: r, c, curName: curFab ? curFab.name : c.label, top });
            }
        });
    });
    panel.hidden = false;
    if (!hits.length) {
        panel.innerHTML = '<div class="budget-swap-empty">지금 견적은 이미 실속 구성이거나 같은 색으로 10% 이상 저렴한 대안이 없어요.</div>';
        return;
    }
    const totalSave = hits.reduce((s, h) => s + h.top.save, 0);
    const itemsHtml = hits.map((h, i) => {
        const flags = [];
        if (h.top.relaxed) flags.push('<span class="budget-badge is-warn">색 약간 다름</span>');
        if (h.top.funcTag) flags.push(`<span class="budget-badge is-warn">${budgetEsc(h.top.funcTag)}</span>`);
        return `<label class="budget-all-row">
            <input type="checkbox" checked data-bs-idx="${i}" data-bs-room="${h.room.id}" data-bs-curtain="${h.c.id}" data-bs-fab="${budgetEsc(h.top.fabricId)}" data-bs-col="${budgetEsc(h.top.colorName)}" data-bs-save="${h.top.save}" onchange="updateBudgetAllSummary()">
            <span class="budget-chip-pair"><i style="background:${budgetEsc(h.top.curHex || '#e5e0d8')}"></i><i style="background:${budgetEsc(h.top.hex || '#e5e0d8')}"></i></span>
            <span class="budget-all-txt">
                <strong>${budgetEsc(h.room.name)} · ${budgetEsc(h.c.label)}</strong>
                <span>${budgetEsc(h.curName)} → ${budgetEsc(h.top.fabName)} ${flags.join(' ')}</span>
            </span>
            <span class="budget-all-save">-${h.top.save.toLocaleString()}원</span>
        </label>`;
    }).join('');
    panel.innerHTML = `<div class="budget-swap-head">
        <span>총 <strong id="budgetAllSaveAmt">-${totalSave.toLocaleString()}원</strong> 절감 가능 (<span id="budgetAllCount">${hits.length}</span>개)</span>
        <button type="button" onclick="toggleBudgetAllPanel()">닫기</button>
    </div>
    <div class="budget-all-list">${itemsHtml}</div>
    <button type="button" id="budgetAllApplyBtn" onclick="applyBudgetAllSwaps()" class="staff-btn budget-apply-btn w-full mt-2">선택한 ${hits.length}개 1초 교체</button>`;
}
function updateBudgetAllSummary() {
    const panel = document.getElementById('budgetAllPanel');
    if (!panel) return;
    const checks = Array.from(panel.querySelectorAll('input[data-bs-curtain]:checked'));
    const sum = checks.reduce((s, el) => s + (Number(el.dataset.bsSave) || 0), 0);
    const amtEl = document.getElementById('budgetAllSaveAmt');
    const cntEl = document.getElementById('budgetAllCount');
    const btnEl = document.getElementById('budgetAllApplyBtn');
    if (amtEl) amtEl.textContent = '-' + sum.toLocaleString() + '원';
    if (cntEl) cntEl.textContent = String(checks.length);
    if (btnEl) {
        btnEl.disabled = checks.length === 0;
        btnEl.textContent = checks.length ? `선택한 ${checks.length}개 1초 교체` : '교체할 품목을 선택하세요';
    }
}
function toggleBudgetAllPanel() {
    budgetAllOpen = !budgetAllOpen;
    refreshBudgetAllBar();
}
function applyBudgetAllSwaps() {
    const panel = document.getElementById('budgetAllPanel');
    if (!panel) return;
    const checks = Array.from(panel.querySelectorAll('input[data-bs-curtain]:checked'));
    if (!checks.length) return;
    const bulkSnap = [];
    let totalSave = 0;
    checks.forEach(el => {
        const rId = Number(el.dataset.bsRoom), cId = Number(el.dataset.bsCurtain);
        const room = rooms.find(r => r.id === rId);
        const c = room && room.curtains.find(x => x.id === cId);
        if (!room || !c) return;
        bulkSnap.push({
            roomId: rId, curtainId: cId,
            snap: {
                fabricId: c.fabricId, colorName: c.colorName || '', bookFilter: c.bookFilter || 'ALL',
                custPicked: !!c.custPicked, staffPicked: !!c.staffPicked,
                staffPick: c.staffPick ? Object.assign({}, c.staffPick) : null,
                changeReason: c.changeReason || null
            }
        });
        totalSave += Number(el.dataset.bsSave) || 0;
        _swapCurtainFabricDirect(room, c, el.dataset.bsFab, el.dataset.bsCol);
    });
    if (bulkSnap.length) {
        budgetBulkUndo = bulkSnap;
        budgetAllOpen = false;
        renderRooms();
        calculateAll();
        showToast(`${bulkSnap.length}개 품목을 실속 원단으로 교체했어요 (-${totalSave.toLocaleString()}원).`);
    }
}
function undoBudgetAllSwaps() {
    if (!Array.isArray(budgetBulkUndo) || !budgetBulkUndo.length) return;
    budgetBulkUndo.forEach(entry => {
        const room = rooms.find(r => r.id === entry.roomId);
        const c = room && room.curtains.find(x => x.id === entry.curtainId);
        if (c) _restoreCurtainFromSnap(c, entry.snap);
        delete budgetUndoMap[entry.curtainId];
    });
    budgetBulkUndo = null;
    renderRooms();
    calculateAll();
    showToast('전체 원래 원단으로 되돌렸어요.');
}

// 원단 목록 표·견적서 창·설정 칸(안내 문구·유효 기간·배수·판매가 곡선·가공 단가)은 settings.js로 옮김 (130-2)

// 견적서 이미지 그리기·이유 카드·우리 집 색·저장 이미지·인쇄는 ticket.js로 옮김 (130-2)

// 253번: 브라우저 확인창 대신 앱 안의 끼어드는 창 (결정 #317 — 나타남 0.35초 · 닫힘 0.25초)
// askConfirm(글, { danger }) → 확인 true · 취소 false (Promise). showNotice(글) → 확인 단추 하나 (Promise)
// danger: 지우는 창 — '취소'가 진한 단추 · 처음 초점도 '취소'에(253번 보완 11-22). Esc · 창 밖 누르기 = 취소
function askDialog(msg, opts = {}) {
    const old = document.getElementById('askDialog');
    if (old && old.__done) old.__done(false);
    return new Promise(resolve => {
        const wrap = document.createElement('div');
        wrap.id = 'askDialog'; wrap.className = 'outcome-dialog ask-dialog';
        wrap.innerHTML = `<div class="outcome-card" role="alertdialog" aria-modal="true" aria-describedby="askDialogMsg">
            <p class="ask-dialog-msg" id="askDialogMsg"></p>
            <div class="outcome-acts">${opts.notice ? '' : `<button type="button" data-act="no"${opts.danger ? ' class="primary"' : ''}>${opts.no || '취소'}</button>`}<button type="button" data-act="yes"${opts.danger ? '' : ' class="primary"'}>${opts.yes || '확인'}</button></div></div>`;      // 343번: opts.no · opts.yes = 단추 이름(나가기 · 계속하기)
        wrap.querySelector('.ask-dialog-msg').textContent = String(msg);
        let done = false;
        const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(!!opts.notice); } };
        function finish(v) {
            if (done) return;
            done = true; wrap.id = '';
            document.removeEventListener('keydown', onKey, true);
            resolve(v);      // 답은 바로 (닫히는 움직임을 기다리지 않음)
            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (reduce) { wrap.remove(); return; }
            wrap.classList.add('is-closing');
            wrap.addEventListener('animationend', () => wrap.remove(), { once: true });
            setTimeout(() => wrap.remove(), 400);      // 움직임이 끝나지 않아도 창이 남지 않게
        }
        wrap.__done = finish;
        document.addEventListener('keydown', onKey, true);
        wrap.addEventListener('click', e => {
            const b = e.target.closest('button[data-act]');
            if (b) { finish(b.dataset.act === 'yes'); return; }
            if (e.target === wrap) finish(!!opts.notice);
        });
        document.body.appendChild(wrap);
        const first = wrap.querySelector(opts.danger ? '[data-act="no"]' : '[data-act="yes"]') || wrap.querySelector('[data-act="yes"]');
        setTimeout(() => { if (first) first.focus(); }, 0);
    });
}
function askConfirm(msg, opts = {}) { return askDialog(msg, { danger: !!opts.danger }); }
function showNotice(msg) { return askDialog(msg, { notice: true }); }
// 343번(사장님 12-01): 뒤로 · ← 로 나가면 넣은 것이 사라지는 화면 — 넣거나 바꾼 것이 있으면 한 번 묻고, 없으면 지금처럼 바로 나감
//  changed: 넣은 것이 있나 · go: [나가기] · stay: [계속하기](없으면 그 화면에 그대로). 지우는 창 모양(danger) — '계속하기'가 진한 단추 · 처음 초점
//  묻는 동안 탭의 뒤로 · 창 밖 누르기 · Esc = 계속하기(handleBack 맨 위)
function leaveAsk(changed, go, stay) {
    if (!changed) { go(); return; }
    askDialog('지금 넣은 것은 저장되지 않아요.', { danger: true, yes: '나가기', no: '계속하기' }).then(ok => { if (ok) go(); else if (stay) stay(); });
}

function showToast(msg, type = "success") {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    const toastIcon = document.getElementById('toastIcon');

    if (toastMsg) toastMsg.textContent = msg;
    if (toastIcon) {
        if (type === "info") toastIcon.className = "fa-solid fa-circle-info text-amber-600";
        else if (type === "error") toastIcon.className = "fa-solid fa-circle-xmark text-rose-500";
        else toastIcon.className = "fa-solid fa-circle-check text-amber-700";
    }
    if (toast) {
        toast.classList.remove('hidden');
        setTimeout(() => { toast.classList.add('hidden'); }, 2500);
    }
}

// ==============================================================
// V2 -> V1 전역 동기화 정식 엔드포인트 (배열 참조 유지 및 완벽 계산)
// ==============================================================
window.syncFromExternalRooms = function(newRooms, newInstallFee) {
    if (Array.isArray(newRooms)) {
        rooms.length = 0;
        newRooms.forEach((r, idx) => {
            rooms.push({
                id: idx + 1,
                name: r.name,
                sunlight: r.sunlight || "south",
                lightLevel: r.lightLevel || "mid",
                floorTone: r.floorTone || "warm",
                wallTone: r.wallTone || "cool",
                mood: r.mood || "soft_warm",
                wantMood: r.wantMood || null, colorStrength: r.colorStrength || null, colorAccent: r.colorAccent || null,      // 강도·갈래 (98번)
                roomType: r.roomType || null,
                lightBlock: r.lightBlock || null, privacy: r.privacy || null, sheerFeel: r.sheerFeel || null, blindWant: r.blindWant || null, ownTaste: !!r.ownTaste, ownPres: r.ownPres || null, ownTex: r.ownTex || null, pointTech: (typeof normPointTech === 'function' ? normPointTech(r.pointTech) : r.pointTech) || null, pointOpen: r.pointOpen || null, colorFirst: r.colorFirst || null,      // 이 공간만 다르게 (115·394·395번)
                diagnosed: !!r.diagnosed,          // 고객 화면에서 바닥·벽·채광 진단을 거친 공간 (제안서에 진단 요약 표시)
                pickVia: r.pickVia || null,        // 501번: 원단 바로 고르기 경로 보존
                measuredColor: r.measuredColor || null,
                altLine: r.altLine ? JSON.parse(JSON.stringify(r.altLine)) : null, lineNo: r.lineNo || 1, pickPending: !!r.pickPending, altBuilding: !!r.altBuilding,      // 둘째 줄 후보 (169번: 직원 화면을 다녀와도 남게)
                panes: r.panes ? JSON.parse(JSON.stringify(r.panes)) : null,      // 216번
                room3d: r.room3d || null,      // 258번: 입체 방
                compareSlots: Array.isArray(r.compareSlots) ? JSON.parse(JSON.stringify(r.compareSlots)) : null,      // 500번: 입체 방 비교 후보(최대 3안)
                boxTops: (typeof normalizeBoxTops === 'function' ? normalizeBoxTops(r.boxTops) : (r.boxTops || null)),      // 401번(#242)
                ...(r.boxTopsCleared ? { boxTopsCleared: true } : {}),
                width: r.width || null, height: r.height || null, spaceWidth: Number(r.spaceWidth) || null, spaceHeight: Number(r.spaceHeight) || null, sizeMode: r.sizeMode || null, colorSrc: r.colorSrc || null, cardParts: r.cardParts || null, linkDir: r.linkDir || null, windowDir: windowDirOf(r.windowDir),
                curtains: r.curtains.map((c, cIdx) => {
                    const isBlind = c.presetType === "blind";
                    return {
                        id: (idx + 1) * 100 + (cIdx + 1),
                        label: c.label,
                        presetType: isBlind ? "blind" : (c.presetType || "drape"),
                        width: Number(c.width) || 340,
                        height: Number(c.height) || 235,
                        pleat: isBlind ? "1.0" : (c.pleat || "2.0"),
                        pleatType: isBlind ? "민자" : (c.pleatType || "나비주름"),
                        bookFilter: c.bookFilter || "ALL",
                        fabricId: c.fabricId,
                        installType: isBlind ? "none" : (c.installType || "rail"),
                        floorGap: isBlind ? 0 : (c.floorGap || 0),
                        hwName: isBlind ? "블라인드 일체형" : (c.hwName || "기본 레일"),
                        hwPrice: isBlind ? 0 : (c.hwPrice !== undefined ? c.hwPrice : 1000),
                        shapeFee: isBlind ? 0 : (c.shapeFee || 0),
                        leadBand: isBlind ? false : Boolean(c.leadBand),
                        hotelFit: isBlind ? false : Boolean(c.hotelFit),
                        pok: c.pok || undefined, pokW: c.pokW || undefined,      // 370번: 정한 폭 수(빠지면 금액이 바뀜)
                        openDir: isBlind ? undefined : (c.openDir === 'left' || c.openDir === 'right' ? c.openDir : undefined),      // 396번: 한 장 커튼 여는 방식
                        woodRibbon: isBlind && !!c.woodRibbon, wood35: isBlind && !!c.wood35, woodRound: isBlind && !!c.woodRound, oneCord: isBlind && !!c.oneCord,      // 241번 · 305번 · 414번: 라운드 제작 · 알루미늄 원코드
                        colorName: c.colorName || '',
                        pickDir: c.pickDir || null, toneStep: c.toneStep || 0,      // 원단을 고른 이유 카드 (28번)
                        baseFabricId: c.baseFabricId || null, baseColorName: c.baseColorName || null,      // 한 톤 3단계 사다리 기준점 (49번)
                        seatKey: c.seatKey || null,      // 287번: 손님이 고른 색 자리 (직원 화면을 다녀와도 남게)
                        aiPick: c.aiPick || null, staffPick: c.staffPick || null, staffPicked: !!c.staffPicked, changeReason: c.changeReason || null, custPicked: !!c.custPicked, pickVia: c.pickVia || null,      // 세 픽·바꾼 이유·손님이 고른 원단 · 바로 고르기 경로 (116·501번)
                        rates: c.rates ? JSON.parse(JSON.stringify(c.rates)) : undefined,      // 품목을 만들 때의 가공·부자재 단가 (29번, 빠지면 금액이 바뀜)
                        panes: isBlind && c.panes ? JSON.parse(JSON.stringify(c.panes)) : undefined,      // 216번: 블라인드 장마다 가로·세로·손잡이
                        calc: c.calc
                    };
                })
            });
        });
    }

    if (newInstallFee !== undefined) {
        globalInstallFee = parseFloat(newInstallFee) || 0;
        const expEl = document.getElementById('expressInstallFee');
        if (expEl) expEl.value = globalInstallFee;
    }

    renderRooms();
    calculateAll();      // 그린 뒤에 계산해야 품목 칸이 0원으로 안 남음 (215번)
};


// 색 안 잰 원단 목록 (92번): 손님에게 보이는 원단 중 잰 색값(밝기·붉은기·노란기)이 있는 색이 하나도 없는 것 → 손님 추천에서 빠짐
function renderNoLabList() {
    const box = document.getElementById('noLabList');
    if (!box || typeof fabricHasLabColor !== 'function') return;
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const list = (typeof FABRIC_DB !== 'undefined' ? FABRIC_DB : []).filter(f => !(typeof isCustomerHidden === 'function' && isCustomerHidden(f)) && !fabricHasLabColor(f));
    if (!list.length) { box.textContent = '모든 원단에 측정한 색값이 있습니다.'; return; }
    const groups = {};
    list.forEach(f => { const k = f.categoryType || '기타'; (groups[k] = groups[k] || []).push(f); });
    box.innerHTML = `<p class="mb-1">${list.length}개 · 색상 입력표에 밝기·붉은기·노란기를 넣으면 추천에 들어갑니다.</p>`
        + Object.keys(groups).map(k => `<p><b>${esc(k)} ${groups[k].length}</b> — ${groups[k].map(f => esc((f.book ? f.book + ' ' : '') + f.name)).join(', ')}</p>`).join('');
}
