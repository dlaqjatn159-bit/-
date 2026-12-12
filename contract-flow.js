(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['contract-flow.js']='20261498';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// 333번(설계요청 문서 #741 · 결정 #528 · AI 할 일 #160): 계약 흐름 한 줄
//  최종 제안 견적서 끝 [계약하기 →] → ① 계약 금액 → ② 견적과 계약 안내 · 동의(새 탭 없이 이 화면에서) → ③ 시공 가능일 → ④ 끝
//  [견적만 보내기] → ① 금액(단추 '보내기') → ④ 끝(손님이 링크에서 동의)
//  ④에서 서버가 문자 한 통(계약 안내 / 동의 링크) · [카톡으로도 보내기]는 같은 링크 복사 · [마치기]로 상담 결과(계약 / 보류)가 남음
//  탭 뒤로가기 = 한 단계 뒤로(app.js handleBack). 동의 전 첫 단계에서 나가면 상담 결과는 열기 전 그대로
//  서버: POST /app/contract(판 · 현장) → { id, 보일것 } · /app/contract/agree { sheetId … } · /app/contract/finish { sheetId, kind } · /app/slots · /app/booking
// ==============================================================
(function () {
    const MONTHS = 3;      // 시공 가능일: 이번 달부터 세 달
    const S = { open: false };
    let PROP = null;      // 457번: 공간 제안 보내기 { id: 계약서 id, run: 보내는 중이면 그 약속 } — 흐름을 닫았다 열어도 이어짐
    const won = n => Number(n || 0).toLocaleString('ko-KR');
    const digits = v => String(v == null ? '' : v).replace(/\D/g, '');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const WK = ['일', '월', '화', '수', '목', '금', '토'];

    function h(tag, attrs, ...kids) {
        const el = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v == null || v === false) continue;
            if (k === 'class') el.className = v;
            else if (k === 'style') el.style.cssText = v;
            else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
            else if (k === 'value') el.value = v;
            else if (k === 'checked') el.checked = !!v;
            else el.setAttribute(k, v === true ? '' : v);
        }
        for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
        return el;
    }
    const phoneNow = () => ((document.getElementById('custPhone') || {}).value || '').trim();
    const nameNow = () => ((document.getElementById('custName') || {}).value || '').trim();
    function ready() { return typeof notionLedgerRelay === 'function' && !!notionLedgerRelay() && typeof window.redamContractBuild === 'function'; }
    function money(n) {
        if (S.kind !== 'deposit') return { dep: null, bal: null };
        const dep = Math.floor(Math.max(0, n - S.moveShare) * 0.5 / 1000) * 1000;      // ticket.js ticketContractOf와 같은 셈(이전설치 몫 빼고 절반, 천 원 아래 버림)
        return { dep, bal: n - dep };
    }
    function dateText(ms, withTime) {
        const d = new Date(ms), hh = d.getHours(), mm = d.getMinutes();
        const day = `${d.getMonth() + 1}월 ${d.getDate()}일 ${WK[d.getDay()]}요일`;
        return withTime ? `${day} ${hh < 12 ? '오전' : '오후'} ${hh % 12 || 12}시${mm ? ` ${mm}분` : ''}` : day;
    }
    const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    // ── 열기 · 닫기 · 뒤로 ──
    function open(mode) {
        if (S.open) return;
        if (!ready()) { showToast('리담 서버를 이은 탭에서만 계약 흐름을 쓸 수 있어요 (설정 › 리담 서버 잇기).', 'error'); return; }
        if (digits(phoneNow()).length < 9) { showToast('손님 연락처를 먼저 넣어 주세요 — 계약서와 문자가 이 번호로 갑니다.', 'error'); return; }
        const list = typeof notionLedgerTotalNow === 'function' ? notionLedgerTotalNow() : 0;
        if (!list) { showToast('견적 합계가 없어 계약 흐름을 열 수 없어요.', 'error'); return; }
        // 받는 길(계약금 · 한 번에) · 이전설치 몫 · 실물 견본 여부는 ticket.js 셈 그대로 — 견적 합계로 잠깐 셈해 보고 원래 결과로 되돌림
        const prev = consultOutcome ? JSON.parse(JSON.stringify(consultOutcome)) : null;
        let d;
        try {
            consultOutcome = { result: 'won', reasons: [], note: '', at: Date.now(), agreed: list, listAt: list };
            d = ticketData();
        } finally { consultOutcome = prev ? JSON.parse(JSON.stringify(prev)) : null; }
        const c = d && d.contract;
        if (!c || !c.ok) { showToast(typeof ticketContractWhy === 'function' ? ticketContractWhy(c) : '계약서를 만들 수 없어요.', 'error'); return; }
        const keep = prev && (prev.result === 'won' || prev.quote) && Math.round(Number(prev.listAt) || 0) === list && Number(prev.agreed) > 0;
        const detRooms = (d.rooms || []).filter(r => r.items && r.items.length).map(r => ({ name: r.name || '공간', total: r.sampleOnly ? null : Math.round(Number(r.total) || 0) }));
        const extraSum = Math.round(Number(d.light && d.light.total || 0) + Number(d.move && d.move.total || 0));
        if ((d.light && d.light.items && d.light.items.length) || (d.move && d.move.items && d.move.items.length)) detRooms.push({ name: '함께 하는 일', total: extraSum });
        const detail = { rooms: detRooms, install: Math.round(Number(d.install) || 0), vatLabel: d.vatLabel || '부가세', vatText: d.vatText || '포함' };      // 419번(결정 #675): 계약금액 상세
        Object.assign(S, {
            open: true, mode: mode === 'quote' ? 'quote' : 'contract', step: 1, list, kind: c.kind, detail, amtDetOpen: false,
            moveShare: d.move ? Math.round(d.move.total * (globalVatOption === 'business' ? 1.1 : 1)) : 0,
            amt: keep ? Math.round(Number(prev.agreed)) : list, prev, sheet: null, shown: null, rooms: [], agreed: null,
            who: 'self', name: '', contractor: nameNow(), proxyOk: false, cancelOk: false, sigStrokes: [], sigData: '', sigLen: 0, busy: false, msg: '',
            month: 0, busyList: null, busyKey: '', calErr: '', pickDay: null, pickTime: null, booked: null, eng: null, fin: null, copied: false,
            prop: null, closing: false      // 457번: 공간 제안 보냄 한 줄 · 마치기 기다림
        });
        S.amt0 = S.amt;      // 343번: 처음 금액 — 첫 단계에서 나갈 때 바꿨는지 봄
        render();
        if (S.mode === 'quote' && typeof window.redamProposalWarm === 'function') setTimeout(() => window.redamProposalWarm(), 300);      // 457번: 금액을 넣는 동안 공간 제안 그림을 미리 그림(계약하기는 서명 뒤 ③에서 — 서명 패드가 끊기지 않게)
    }
    function close(keepOutcome) {
        if (!S.open) return;
        if (!keepOutcome && !S.agreed && !S.fin) {      // 동의 · 보내기 전에 나감 — 상담 결과는 열기 전 그대로
            consultOutcome = S.prev ? JSON.parse(JSON.stringify(S.prev)) : null;
            saveDraftTick(); refreshDeposit();
        }
        S.open = false;
        const el = document.getElementById('contractFlow'); if (el) el.remove();
        if (typeof window.redamFinBookRefresh === 'function') window.redamFinBookRefresh();      // 442번: 견적서 끝 단추를 지금 상담 결과대로(계약됨 · 시공 날짜)
    }
    function back() {
        if (!S.open || S.busy) return;
        if (S.step === 4) return doneKeep();      // 402번(#243 · 결정 #666): 뒤로가기는 제안서로 복귀(실수로 화면 비우지 않게)
        if (S.step === 3) { S.step = 2; S.msg = ''; return render(); }
        if (S.step === 2) { S.step = 1; S.msg = ''; return render(); }
        leaveAsk(S.amt !== S.amt0 || !!S.sheet, () => close(false));      // 343번: 금액을 바꿨거나 한 번 보냈으면(②에 다녀옴) 먼저 물음. 그대로면 지금처럼 바로 닫고 견적서로
    }
    function doneKeep() {      // 402번: [제안서 다시 보기] — 결과·서버 저장만 하고 방금 제안서 화면으로 돌아감
        const o = consultOutcome;
        saveDraftTick(); queueNotionLedger(); refreshDeposit();
        close(true);
        if (o && typeof outcomeText === 'function') showToast('상담 결과를 남겼습니다: ' + outcomeText(o), 'info');
    }
    async function doneClose() {      // 402번(#243 · 결정 #666): [상담 마치고 첫 화면으로] — 서버 저장 · 상담 기록 보관 · 화면 비우고 시작 화면으로
        if (S.closing) return;
        if (PROP && PROP.run) { S.closing = true; render(); await Promise.race([PROP.run, wait(90000)]); S.closing = false; }      // 457번: 공간 제안 그림을 다 보낸 뒤 상담을 비움(먼저 비우면 남은 그림을 못 그림) — 길어도 90초
        const o = consultOutcome;
        saveDraftTick(); refreshDeposit();
        close(true);
        const msg = (o && typeof outcomeText === 'function') ? '상담을 마무리하고 기록에 보관했습니다: ' + outcomeText(o) : '상담을 마무리하고 첫 화면으로 돌아왔습니다.';
        if (typeof window.finishAndCloseConsultation === 'function') window.finishAndCloseConsultation({ toast: msg });
        else { queueNotionLedger(); showToast(msg, 'info'); }
    }
    function refreshDeposit() {      // 최종 제안 화면의 계약금 줄(깎았으면 빠짐)
        const el = document.getElementById('finEdDeposit');
        if (el) { try { const t = ticketData().depositText || ''; el.textContent = t; el.hidden = !t; } catch (e) {} }
    }

    // ── 서버 ──
    async function post(path, body) {
        let r, j = null;
        try { r = await redamServerFetch(path, { method: 'POST', body: JSON.stringify(body) }); j = await r.json().catch(() => null); }
        catch (e) { return { ok: false, 오류: e && e.message === 'setup' ? '리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).' : '서버에 닿지 않아요. 인터넷을 확인한 뒤 다시 눌러 주세요.', 끊김: true }; }
        if (r.status === 401 || r.status === 403) return { ok: false, 오류: '리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).' };
        if (r.status === 404) return { ok: false, 오류: '서버가 아직 이 기능을 몰라요 — 서버를 새 판으로 올려 주세요.' };
        return j || { ok: false, 오류: '서버 답을 읽지 못했어요.' };
    }
    const base = () => ({ consultId: typeof ensureConsultId === 'function' ? ensureConsultId() : null, phone: phoneNow() });
    async function upload() {
        let b;
        try { b = await window.redamContractBuild(); } catch (e) { console.error(e); return { ok: false, 오류: '계약서를 만들지 못했어요.' }; }
        if (b.why) return { ok: false, 오류: b.why };
        S.rooms = b.sheet.방;
        const body = Object.assign(base(), { sheet: b.sheet, pictures: b.pictures, onsite: true });
        for (let i = 0; ; i++) {
            const j = await post('/app/contract', body);
            if (j.ok || j.reason !== 'no_job' || i >= 4) return j;
            await wait(2000);      // 새 손님이면 방금 남긴 상담이 서버 장부에 닿기를 기다림
        }
    }
    // 457번(결정 #750): 공간 제안(글 · 여닫기 그림 · 밤 그림)은 판 · 문자 뒤에 따로 — 보내는 중이면 또 안 보냄, 실패해도 계약 흐름은 그대로
    function propGo() {
        const id = S.sheet;
        if (!id || typeof window.redamProposalSend !== 'function') return;
        if (PROP && PROP.id === id && PROP.run) return;
        const me = PROP = { id, run: null };
        S.prop = '보내는 중';
        if (S.step === 4) render();
        me.run = window.redamProposalSend(id).catch(e => ({ ok: false, 오류: (e && e.message) || '' })).then(j => {
            me.run = null;
            if (S.open && S.sheet === id) { S.prop = j && j.ok ? '보냄' : (j && j.없음 ? null : '못 보냄'); if (S.step === 4 && !S.closing) render(); }
            return j;
        });
    }
    const propSay = () => S.prop === '보내는 중' ? '공간 제안 그림을 보내는 중입니다.'
        : (S.prop === '보냄' ? '공간 제안도 링크에 담았습니다.' : (S.prop === '못 보냄' ? '공간 제안은 보내지 못했습니다 — 링크에는 견적과 금액만 보입니다.' : ''));
    async function finish(kind) {
        const j = await post('/app/contract/finish', Object.assign(base(), { sheetId: S.sheet, kind }));
        S.fin = j; S.copied = false; S.step = 4;
    }

    // ── ① 계약 금액 ──
    async function amountGo() {
        const n = S.amt;
        if (!n || n > S.list) { S.msg = `금액을 견적 합계(${won(S.list)}원) 안에서 넣어 주세요.`; return render(); }
        S.busy = true; S.msg = ''; render();
        const before = consultOutcome ? JSON.parse(JSON.stringify(consultOutcome)) : null;      // 441번(AI 할 일 #302): 누르기 전 상담 결과 — 이미 동의한 판이면 되돌림
        consultOutcome = S.mode === 'contract'
            ? { result: 'won', reasons: [], note: '', at: Date.now(), agreed: n, listAt: S.list }
            : { result: 'hold', quote: true, reasons: [], note: '', at: Date.now(), agreed: n, listAt: S.list };      // 견적만: 보류 + 보낸 금액
        saveDraftTick(); queueNotionLedger(); refreshDeposit();
        const j = await upload();
        if (!j.ok) { S.busy = false; S.msg = j.오류 || '계약서를 보내지 못했어요.'; return render(); }
        if (S.sheet !== j.id) { S.agreed = j.상태 === '동의' ? { name: '', at: null, already: true } : null; S.sigStrokes = []; S.sigData = ''; S.sigLen = 0; }      // 금액을 바꿔 새 판이면 앞의 동의·서명은 초기화(419번)
        S.sheet = j.id; S.shown = j.보일것 || S.shown;
        if (S.mode === 'quote') {
            if (j.상태 === '동의') {      // 441번(AI 할 일 #302): 이미 동의한 판이면 견적만 보내기는 멈추고, 방금 '보류'로 바꾼 상담 결과를 누르기 전으로 되돌림
                consultOutcome = before ? JSON.parse(JSON.stringify(before)) : null;
                saveDraftTick(); queueNotionLedger(); refreshDeposit();
                S.busy = false; S.msg = '이 견적은 이미 동의하셨습니다 — [계약하기 →]로 이어 주세요.'; return render();
            }
            await finish('견적');
            propGo();      // 457번
        } else S.step = 2;
        S.busy = false; render();
    }

    // ── ② 동의 (419번 · 결정 #675: 계약자 본인은 이름 입력 없이 손글씨 서명, 대신 동의는 대리인 성함 + 손글씨 서명) ──
    const agreeReady = () => S.cancelOk && !!S.sigData && (S.who === 'self' || (S.name.trim() && S.contractor.trim() && S.proxyOk));
    async function agreeGo() {
        if (!agreeReady() || S.busy) return;
        S.busy = true; S.msg = ''; render();
        const agreedName = S.who === 'self' ? (nameNow() || '계약자 본인') : S.name.trim();
        const j = await post('/app/contract/agree', Object.assign(base(), {
            sheetId: S.sheet, who: S.who, name: agreedName,
            contractor: S.who === 'proxy' ? S.contractor.trim() : null,
            proxyOk: S.who === 'proxy' && S.proxyOk, cancelOk: S.cancelOk,
            signature: S.sigData
        }));
        S.busy = false;
        if (!j.ok) {
            S.msg = j.오류 || '동의를 남기지 못했어요.';
            if (j.reason === 'stale' || j.reason === 'no_sheet') S.step = 1;      // 판이 바뀌었거나 없음 — 금액부터 다시
            return render();
        }
        S.agreed = { name: agreedName, who: S.who, contractor: S.contractor.trim(), sig: S.sigData, at: Date.now(), already: !!j.이미 };
        await calOpen();
    }

    // ── ③ 시공 가능일 ──
    async function calOpen() {
        propGo();      // 457번: 서명이 끝난 뒤 — 시공 날짜를 고르는 동안 뒤에서 그리고 보냄
        const E = window.redamBookingEngine;
        const st = E ? E.settings() : { travel: 30, lead: 5, leadMin: 2 };
        const pick = typeof window.getBookingPick === 'function' ? window.getBookingPick() : null;
        S.eng = { travel: (pick && Number.isFinite(pick.travel)) ? pick.travel : st.travel, minutes: (pick && Number.isFinite(pick.minutes)) ? pick.minutes : (E ? E.installMinutes() : 90), unlocked: false };
        S.step = 3; S.msg = ''; S.calErr = ''; S.month = 0; S.pickDay = null; S.pickTime = null;
        if (pick && pick.confirmed && pick.start > Date.now()) {      // 이미 잡아 둔 시공일이면 그날 · 그 시간을 고른 채로
            const d = new Date(pick.start), t = new Date();
            S.month = Math.max(0, Math.min(MONTHS - 1, (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth()));
            S.pickDay = ymd(d); S.pickTime = pick.start;
        }
        render();
        await calLoad();
    }
    function monthRange(m) {
        const t = new Date(), first = new Date(t.getFullYear(), t.getMonth() + m, 1), last = new Date(t.getFullYear(), t.getMonth() + m + 1, 0);
        const tomorrow = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
        const from = first < tomorrow ? tomorrow : first;
        return { first, last, from, days: Math.max(1, Math.round((last - from) / 864e5) + 1) };
    }
    async function calLoad(force) {
        const E = window.redamBookingEngine, r = monthRange(S.month), key = S.month + ':' + ymd(r.from);
        if (!E) { S.calErr = '시공 날짜 셈을 불러오지 못했어요.'; return render(); }
        if (!force && S.busyKey === key && S.busyList) return render();
        S.busyList = null; S.calErr = ''; render();
        try { const b = await E.busy(ymd(r.from), r.days + 1); S.busyList = b.busy; S.busyKey = key; }
        catch (e) { S.calErr = '지금은 빈 시간을 확인할 수 없습니다. [나중에]로 넘어가셔도 됩니다.'; }
        render();
    }
    function dayList() {
        const E = window.redamBookingEngine, st = E.settings(), r = monthRange(S.month), t = new Date(), today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
        const out = [];
        for (let n = 1; n <= r.last.getDate(); n++) {
            const d = new Date(r.first.getFullYear(), r.first.getMonth(), n);
            if (d <= today) { out.push({ d, n, status: '', slots: [], past: true }); continue; }
            const x = S.busyList ? E.slots(d, S.busyList, st, S.eng.unlocked, S.eng.travel, S.eng.minutes) : { status: '', slots: [] };
            out.push({ d, n, status: x.status, slots: x.slots, past: false });
        }
        return out;
    }
    async function bookGo() {
        if (!S.pickTime || S.busy) return;
        const E = window.redamBookingEngine, pick = { start: S.pickTime, minutes: S.eng.minutes, travel: S.eng.travel };
        const cur = typeof window.getBookingPick === 'function' ? window.getBookingPick() : null;
        S.busy = true; S.msg = ''; render();
        if (!(cur && cur.confirmed && cur.start === pick.start && cur.minutes === pick.minutes)) {      // 같은 시공일을 이미 확정했으면 다시 안 보냄
            let j;
            try { j = await E.book(pick); } catch (e) { j = { ok: false, reason: 'net' }; }
            if (!j.ok && j.reason === 'has_date') {
                S.busy = false; render();
                const at = Number(j.at) ? dateText(Number(j.at), true) : '';
                if (!(await askConfirm(`장부에 이미 시공일${at ? `(${at})` : ''}이 있습니다. 새 시간으로 바꿀까요?`))) return;
                S.busy = true; render();
                try { j = await E.book(pick, true); } catch (e) { j = { ok: false, reason: 'net' }; }
            }
            if (!j.ok) {
                S.busy = false;
                S.msg = ({ taken: '방금 그 시간에 다른 일정이 들어왔습니다. 다른 시간을 골라 주세요.', time: '이미 지난 시간입니다.', not_found: '장부에서 이 연락처의 손님을 못 찾았어요.', many: '장부에 같은 연락처 손님이 여럿이에요 — 리담 관리에서 정리해 주세요.', phone: '연락처를 먼저 넣어 주세요.', net: '서버에 닿지 않아요. 인터넷을 확인해 주세요.' })[j.reason] || '시공일을 잡지 못했어요 — 서버 설정을 확인해 주세요.';
                if (j.reason === 'taken') { S.pickTime = null; await calLoad(true); }
                return render();
            }
            if (typeof window.setBookingPick === 'function') window.setBookingPick(Object.assign({}, pick, { confirmed: true }));
        }
        S.booked = pick;
        await finish('계약');
        S.busy = false; render();
    }
    async function laterGo() {
        if (S.busy) return;
        S.busy = true; S.booked = null; render();
        await finish('계약');
        S.busy = false; render();
    }
    function cycleTravel() { S.eng.travel = window.redamBookingEngine.nextTravel(S.eng.travel); S.pickTime = null; render(); }      // 결정 #696: 규칙은 booking.js 한 곳
    function cycleInstall() { S.eng.minutes = window.redamBookingEngine.nextInstall(S.eng.minutes); S.pickTime = null; render(); }      // 정리(AI 할 일 #274): 규칙은 booking.js 한 곳
    function toggleLock() { S.eng.unlocked = !S.eng.unlocked; render(); }

    // ── ④ 끝 ──
    async function copyLink() {
        const url = S.fin && S.fin.주소; if (!url) return;
        let ok = false;
        try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(url); ok = true; } } catch (e) {}
        if (!ok) { try { const ta = h('textarea', { style: 'position:fixed;left:-9999px' }); ta.value = url; document.body.append(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) {} }
        S.copied = ok; if (!ok) showToast('복사하지 못했어요: ' + url, 'error');
        render();
    }

    // ── 그리기 ──
    const link = (label, onclick, opts) => h('button', Object.assign({ type: 'button', class: 'cf-link' + (opts && opts.main ? ' is-main' : ''), onclick, disabled: (opts && opts.disabled) || S.busy || null }), label);
    function render() {
        if (!S.open) return;
        // 336번: 머리 로고는 logo.js의 한글 단독 리.담을 글 속 그림(인라인 SVG)으로 — 따로 된 그림 파일(logo-kr.svg)은 앱에 안 올라가 빈 그림이었음
        const krLogo = () => { const t = document.createElement('template'); t.innerHTML = typeof redamLogoKrSVG === 'function' ? redamLogoKrSVG('cf-logo') : '<span class="cf-logo-t">리.담</span>'; return t.content.firstChild; };
        let root = document.getElementById('contractFlow');
        if (!root) { root = h('div', { id: 'contractFlow', class: 'cf', role: 'dialog', 'aria-label': S.mode === 'quote' ? '견적 보내기' : '계약' }); document.body.append(root); }
        const keepScroll = [...root.querySelectorAll('[data-scroll]')].map(x => [x.dataset.scroll, x.scrollTop]);
        const focusId = document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : '';
        const nm = nameNow();
        const head = h('header', { class: 'cf-head' }, krLogo(), h('span', { class: 'cf-head-r' }, nm ? `${nm} 고객님` : ''));
        const bar = h('div', { class: 'cf-bar', 'aria-hidden': 'true' }, [1, 2, 3, 4].map(k => h('span', { class: S.mode === 'quote' ? '' : (k <= S.step ? 'on' : 'off') })));
        const parts = [stepOne, stepTwo, stepThree, stepFour][S.step - 1]();
        root.replaceChildren(head, bar, ...parts);
        root.dataset.step = S.step;
        for (const [k, top] of keepScroll) { const x = root.querySelector(`[data-scroll="${k}"]`); if (x) x.scrollTop = top; }
        if (S.step === 2 && !S.agreed) mountSig();      // 419번: 손글씨 서명 패드 연결 및 기존 획 복원
        if (focusId) { const f = document.getElementById(focusId); if (f) { f.focus(); if (f.setSelectionRange && f.type === 'text') { const L = f.value.length; f.setSelectionRange(L, L); } } }
    }
    const msgLine = () => S.msg ? h('p', { class: 'cf-msg', role: 'alert' }, S.msg) : null;

    function stepOne() {
        const m = money(S.amt);
        const inp = h('input', { id: 'cfAmt', type: 'text', inputmode: 'numeric', autocomplete: 'off', value: S.amt ? won(S.amt) : '', 'aria-label': S.mode === 'quote' ? '견적 금액' : '계약 금액' });
        inp.addEventListener('input', () => { S.amt = Number(digits(inp.value)) || 0; S.msg = ''; render(); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') amountGo(); });
        const rows = S.kind === 'deposit'
            ? [h('div', {}, h('dt', {}, '계약금 · 제작 전'), h('dd', {}, `${won(m.dep)}원`)), h('div', {}, h('dt', {}, '잔금 · 시공하는 날'), h('dd', {}, `${won(m.bal)}원`))]
            : [h('div', {}, h('dt', {}, '받는 날'), h('dd', {}, '시공하는 날 한 번에'))];
        const cut = S.amt > 0 && S.amt < S.list ? S.list - S.amt : 0;
        const det = S.detail || { rooms: [], install: 0, vatLabel: '부가세', vatText: '포함' };
        const detRows = (det.rooms || []).map(r => h('div', {}, h('dt', {}, r.name), h('dd', {}, r.total != null ? `${won(r.total)}원` : '견본 확인 후')));
        detRows.push(h('div', { class: 'is-sep' }, h('dt', {}, '시공비'), h('dd', {}, det.install > 0 ? `${won(det.install)}원` : '포함')));
        detRows.push(h('div', {}, h('dt', {}, det.vatLabel), h('dd', {}, det.vatText)));
        detRows.push(h('div', { class: 'is-sep' }, h('dt', {}, '견적 합계'), h('dd', {}, `${won(S.list)}원`)));
        if (cut > 0) detRows.push(h('div', { class: 'is-cut' }, h('dt', {}, '조정 금액'), h('dd', {}, `−${won(cut)}원`)));
        detRows.push(h('div', { class: 'is-tot' }, h('dt', {}, S.mode === 'quote' ? '최종 견적 금액' : '최종 계약 금액'), h('dd', {}, `${won(S.amt)}원`)));
        const detEl = h('details', { class: 'cf-amt-det', open: S.amtDetOpen ? true : null }, h('summary', {}, '금액 상세 보기', arrow()), h('dl', {}, detRows));
        detEl.addEventListener('toggle', () => { S.amtDetOpen = detEl.open; });      // 419번: 금액 입력 중 펼침 상태 유지
        return [
            h('main', { class: 'cf-main cf-amt' }, h('div', { class: 'cf-amt-box' },
                h('label', { for: 'cfAmt', class: 'cf-amt-ttl' }, S.mode === 'quote' ? '견적 금액' : '계약 금액'),
                h('div', { class: 'cf-amt-in' }, inp, h('span', {}, '원')),
                h('p', { class: 'cf-amt-list' }, cut > 0 ? `견적 합계 ${won(S.list)}원 · 조정 −${won(cut)}원` : `견적 합계 ${won(S.list)}원`),
                h('dl', { class: 'cf-amt-dl' }, rows),
                detEl,
                msgLine())),
            h('footer', { class: 'cf-foot' }, S.busy ? h('span', { class: 'cf-wait' }, '보내는 중…') : null, link(S.mode === 'quote' ? '보내기' : '다음 →', amountGo, { main: true }))
        ];
    }
    function stepTwo() {
        const T = (S.shown && S.shown.문장) || {}, 내용 = (S.shown && S.shown.내용) || {}, m = money(S.amt), small = S.kind !== 'deposit';
        const det = S.detail || { rooms: [], install: 0, vatLabel: '부가세', vatText: '포함' };
        const cut = S.amt > 0 && S.amt < S.list ? S.list - S.amt : 0;
        const billRows = [
            h('div', {}, h('dt', {}, '시공비'), h('dd', {}, det.install > 0 ? `${won(det.install)}원` : '포함')),
            h('div', {}, h('dt', {}, det.vatLabel), h('dd', {}, det.vatText))
        ];
        if (cut > 0) {
            billRows.push(h('div', { class: 'is-sep' }, h('dt', {}, '견적 합계'), h('dd', {}, `${won(S.list)}원`)));
            billRows.push(h('div', { class: 'is-cut' }, h('dt', {}, '조정 금액'), h('dd', {}, `−${won(cut)}원`)));
        }
        billRows.push(h('div', { class: 'is-tot' }, h('dt', {}, '최종 계약 금액'), h('dd', {}, `${won(S.amt)}원`)));
        const rooms = h('section', { class: 'cf-rooms', 'data-scroll': 'rooms' }, h('h1', { class: 'cf-ttl' }, '견적과 계약 안내'),
            S.rooms.map(r => h('div', { class: 'cf-room' },
                h('div', { class: 'cf-room-hd' }, h('span', { class: 'cf-room-nm' }, r.이름), r.합계 != null ? h('span', { class: 'cf-room-sum' }, `${won(r.합계)}원`) : null),
                (r.품목 || []).map(it => {
                    const p = String(it.이름 || '').split(' · '), kind = p.length > 1 ? p[0] : '', nm = p.length > 1 ? p.slice(1).join(' · ') : p[0];
                    const pTxt = it.금액 != null ? `${won(it.금액)}원` : '견본 확인 후';
                    return h('div', { class: 'cf-item' }, h('span', { class: 'cf-sw' + (it.색 ? '' : ' is-none'), style: it.색 ? `background:${it.색}` : null, 'aria-hidden': 'true' }), h('span', { class: 'cf-item-k' }, kind),
                        h('span', { class: 'cf-item-nm' }, h('b', {}, nm), it.크기 ? `　${it.크기}` : '', it.덧 ? h('small', {}, it.덧) : null),
                        h('span', { class: 'cf-item-p' + (it.금액 == null ? ' is-mute' : '') }, pTxt));
                }))),
            h('dl', { class: 'cf-bill' }, billRows));
        const 전체줄 = [['취소방법', '취소하는 방법'], ['교환AS', '교환 · AS'], ['따로비용', '따로 드는 비용'], ['분쟁', '불편한 점이 생기면']].filter(([k]) => 내용[k]).map(([k, t]) => h('div', {}, h('dt', {}, t), h('dd', {}, 내용[k])));
        if (T.화면색) 전체줄.push(h('div', {}, h('dt', {}, '화면의 그림'), h('dd', {}, T.화면색)));
        const side = [
            h('div', { class: 'cf-sum' }, h('span', {}, '계약 금액'), h('b', {}, won(S.amt), h('small', {}, '원'))),
            h('dl', { class: 'cf-terms' },
                small ? h('div', { class: 'cf-row' }, h('dt', {}, '받는 날'), h('dd', {}, T.한번에 || '금액은 시공하는 날 한 번에 받습니다.'))
                    : [h('div', { class: 'cf-row' }, h('dt', {}, '계약금 · 제작 전'), h('dd', {}, `${won(m.dep)}원`)), h('div', { class: 'cf-row' }, h('dt', {}, '잔금 · 시공하는 날'), h('dd', {}, `${won(m.bal)}원`))],
                T.시공약속 ? h('div', { class: 'cf-term is-first' }, h('dt', {}, '시공'), h('dd', {}, T.시공약속)) : null,
                h('div', { class: 'cf-term' + (T.시공약속 ? '' : ' is-first') }, h('dt', {}, '취소와 환불'), h('dd', {}, `${T.제작안내 || ''} ${small ? (T.취소작은 || '') : (T.취소 || '')}`.trim()))),
            전체줄.length ? h('details', { class: 'cf-all' }, h('summary', {}, '계약 내용 전체', arrow()), h('dl', {}, 전체줄)) : null
        ];
        if (S.agreed) {
            const a = S.agreed;
            side.push(h('div', { class: 'cf-agreed' },
                h('p', {}, a.already && !a.name ? '이 계약서는 이미 동의하셨습니다.' : `${a.who === 'proxy' ? `${a.name} 님 동의 (${a.contractor} 님 대신)` : `${a.name} 님 동의`}${a.at ? ' · ' + new Date(a.at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }) : ''}`),
                a.sig ? h('img', { class: 'cf-agreed-sig', src: a.sig, alt: '서명' }) : null));
        } else {
            const nm = nameNow();
            const pick = h('div', { class: 'cf-pick', role: 'radiogroup', 'aria-label': '동의하시는 분' },
                [['self', '계약자 본인'], ['proxy', '대신 동의']].map(([k, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': S.who === k ? 'true' : 'false', class: S.who === k ? 'on' : '', onclick: () => { S.who = k; if (k === 'proxy' && !S.contractor) S.contractor = nameNow(); render(); } }, t)));
            const form = [];
            if (S.who === 'self') {
                form.push(h('div', { class: 'cf-who is-self' }, pick, h('span', { class: 'cf-self-nm' }, nm ? `${nm} 님` : '계약자 본인')));
            } else {
                const nameIn = h('input', { id: 'cfName', type: 'text', placeholder: '성함을 적어 주세요', 'aria-label': '대신 동의하시는 분 성함', autocomplete: 'off', maxlength: '20', value: S.name, class: 'cf-line-in' });
                nameIn.addEventListener('input', () => { S.name = nameIn.value; syncAgree(); });
                const cIn = h('input', { id: 'cfContractor', type: 'text', placeholder: '계약자 성함', 'aria-label': '계약자 성함', autocomplete: 'off', maxlength: '20', value: S.contractor, class: 'cf-line-in' });
                cIn.addEventListener('input', () => { S.contractor = cIn.value; syncAgree(); });
                const pOk = h('input', { type: 'checkbox', checked: S.proxyOk }); pOk.addEventListener('change', () => { S.proxyOk = pOk.checked; syncAgree(); });
                form.push(pick,
                    h('div', { class: 'cf-proxy-row' },
                        h('label', { class: 'cf-proxy-f' }, h('span', {}, '대신 동의하시는 분'), nameIn),
                        h('label', { class: 'cf-proxy-f' }, h('span', {}, '계약자'), cIn)),
                    h('label', { class: 'cf-ck' }, pOk, h('span', {}, T.대신확인 || '계약자의 부탁을 받아 대신 동의합니다.')));
            }
            const clearBtn = h('button', { id: 'cfSigClear', type: 'button', class: 'cf-sig-clear', disabled: !S.sigStrokes.length || null, onclick: () => { S.sigStrokes = []; S.sigData = ''; S.sigLen = 0; mountSig(); syncAgree(); } }, '다시 쓰기');
            const sigWrap = h('div', { class: 'cf-sig' },
                h('div', { class: 'cf-sig-top' }, h('span', {}, '서명'), clearBtn),
                h('div', { class: 'cf-sig-box' },
                    h('canvas', { id: 'cfSigCanvas', class: 'cf-sig-cv', 'aria-label': '손글씨 서명 칸' }),
                    h('span', { id: 'cfSigHint', class: 'cf-sig-hint', hidden: S.sigStrokes.length > 0 || null }, '여기에 서명해 주세요')));
            form.push(sigWrap);
            const cOk = h('input', { type: 'checkbox', checked: S.cancelOk }); cOk.addEventListener('change', () => { S.cancelOk = cOk.checked; syncAgree(); });
            form.push(h('label', { class: 'cf-ck' }, cOk, h('span', {}, T.취소확인 || '제작에 들어간 뒤에는 취소·환불이 어렵다는 것을 확인했습니다.')));
            side.push(h('div', { class: 'cf-form' }, form));
        }
        side.push(msgLine());
        const btn = S.agreed ? link('다음 →', calOpen, { main: true }) : link('동의합니다', agreeGo, { main: true, disabled: !agreeReady() });
        btn.id = 'cfAgreeBtn';
        return [
            h('main', { class: 'cf-main cf-split' }, rooms, h('aside', { class: 'cf-side', 'data-scroll': 'side' }, side)),
            h('footer', { class: 'cf-foot is-split' }, S.busy ? h('span', { class: 'cf-wait' }, '남기는 중…') : null, btn)
        ];
    }
    function mountSig() {      // 419번(결정 #675): 카드사식 3초 손글씨 서명 패드(터치·펜·마우스 공용, 획 기억·PNG 추출)
        const cv = document.getElementById('cfSigCanvas'); if (!cv) return;
        const hint = document.getElementById('cfSigHint'), clr = document.getElementById('cfSigClear');
        const rect = cv.getBoundingClientRect();
        const W = Math.max(240, Math.round(rect.width || 420)), H = Math.max(96, Math.round(rect.height || 112));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        const ctx = cv.getContext('2d');
        const drawAll = (withGuide) => {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, W, H);
            if (withGuide) {
                ctx.save(); ctx.strokeStyle = 'rgba(43,34,26,0.12)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
                ctx.beginPath(); ctx.moveTo(16, Math.round(H * 0.78)); ctx.lineTo(W - 16, Math.round(H * 0.78)); ctx.stroke(); ctx.restore();
            }
            ctx.strokeStyle = '#2B221A'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            for (const st of S.sigStrokes) {
                if (!st.length) continue;
                ctx.beginPath();
                ctx.moveTo(st[0][0] * W, st[0][1] * H);
                if (st.length === 1) { ctx.lineTo(st[0][0] * W + 0.5, st[0][1] * H + 0.5); }
                else {
                    for (let i = 1; i < st.length; i++) {
                        const x0 = st[i - 1][0] * W, y0 = st[i - 1][1] * H, x1 = st[i][0] * W, y1 = st[i][1] * H;
                        ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
                    }
                    const last = st[st.length - 1]; ctx.lineTo(last[0] * W, last[1] * H);
                }
                ctx.stroke();
            }
        };
        const exportSig = () => {
            const ex = document.createElement('canvas'); ex.width = 420; ex.height = 120;
            const g = ex.getContext('2d');
            g.strokeStyle = '#2B221A'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
            for (const st of S.sigStrokes) {
                if (!st.length) continue;
                g.beginPath(); g.moveTo(st[0][0] * 420, st[0][1] * 120);
                for (let i = 1; i < st.length; i++) {
                    const x0 = st[i - 1][0] * 420, y0 = st[i - 1][1] * 120, x1 = st[i][0] * 420, y1 = st[i][1] * 120;
                    g.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
                }
                const last = st[st.length - 1]; g.lineTo(last[0] * 420, last[1] * 120); g.stroke();
            }
            return ex.toDataURL('image/png');
        };
        const syncSigUi = () => {
            if (hint) hint.hidden = S.sigStrokes.length > 0;
            if (clr) clr.disabled = !S.sigStrokes.length;
        };
        drawAll(true); syncSigUi();
        let activeId = null, cur = null, prevPt = null;
        const ptOf = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))), Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)))]; };
        cv.onpointerdown = e => {
            if (S.busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
            e.preventDefault(); activeId = e.pointerId;
            try { cv.setPointerCapture(e.pointerId); } catch (er) {}
            const p = ptOf(e); cur = [p]; prevPt = p; S.sigStrokes.push(cur);
            cv.parentElement && cv.parentElement.classList.add('is-drawing');
            drawAll(true); syncSigUi();
        };
        cv.onpointermove = e => {
            if (activeId !== e.pointerId || !cur) return;
            e.preventDefault();
            const p = ptOf(e), dx = (p[0] - prevPt[0]) * W, dy = (p[1] - prevPt[1]) * H, d = Math.hypot(dx, dy);
            if (d < 1.2) return;
            S.sigLen += d; cur.push(p); prevPt = p; drawAll(true);
        };
        const end = e => {
            if (activeId !== e.pointerId) return;
            activeId = null; cur = null; prevPt = null;
            cv.parentElement && cv.parentElement.classList.remove('is-drawing');
            S.sigData = S.sigLen >= 18 ? exportSig() : '';
            syncSigUi(); syncAgree();
        };
        cv.onpointerup = end; cv.onpointercancel = end;
    }
    function syncAgree() { const b = document.getElementById('cfAgreeBtn'); if (b && !S.agreed) b.disabled = !agreeReady() || S.busy; }
    function arrow() {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('viewBox', '0 0 14 14'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.2'); s.setAttribute('aria-hidden', 'true');
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M3 5l4 4 4-4'); s.append(p); return s;
    }
    function stepThree() {
        const E = window.redamBookingEngine, st = E ? E.settings() : { lead: 5, leadMin: 2 }, r = monthRange(S.month);
        const left = h('section', { class: 'cf-cal' });
        left.append(h('h1', { class: 'cf-cal-ttl' }, '시공 가능일'));
        left.append(h('div', { class: 'cf-cal-nav' }, h('span', { class: 'cf-cal-month' }, `${r.first.getFullYear()}년 ${r.first.getMonth() + 1}월`),
            h('div', {}, navBtn('이전 달', 'M10 3L5 8l5 5', S.month <= 0, () => { S.month--; S.pickDay = null; S.pickTime = null; calLoad(); }),
                navBtn('다음 달', 'M6 3l5 5-5 5', S.month >= MONTHS - 1, () => { S.month++; S.pickDay = null; S.pickTime = null; calLoad(); }))));
        const grid = h('div', { class: 'cf-grid' }, WK.map((w, i) => h('span', { class: 'cf-wk' + (i === 0 ? ' is-sun' : i === 6 ? ' is-sat' : '') }, w)));
        const days = E && S.busyList ? dayList() : null;
        const lead = r.first.getDay();
        for (let i = 0; i < lead; i++) grid.append(h('span', { class: 'cf-day is-blank', 'aria-hidden': 'true' }));
        const last = r.last.getDate();
        for (let n = 1; n <= last; n++) {
            const x = days ? days[n - 1] : null, dt = new Date(r.first.getFullYear(), r.first.getMonth(), n), key = ymd(dt), wd = dt.getDay();
            const can = x && !x.past && x.status === '가능', on = S.pickDay === key && can;
            grid.append(h('button', { type: 'button', class: 'cf-day' + (on ? ' on' : '') + (can ? '' : ' is-off') + (wd === 0 ? ' is-sun' : wd === 6 ? ' is-sat' : ''), disabled: !can || null, 'aria-pressed': on ? 'true' : 'false',
                onclick: () => { S.pickDay = key; S.pickTime = null; S.msg = ''; render(); } }, h('span', { class: 'cf-day-n' }, n), h('span', { class: 'cf-day-s' }, x ? x.status : '')));
        }
        for (let k = 1; (lead + last + k - 1) % 7; k++) {      // 다음 달 첫날들은 흐리게(누를 수 없음)
            const wd = (lead + last + k - 1) % 7;
            grid.append(h('span', { class: 'cf-day is-ghost' + (wd === 0 ? ' is-sun' : wd === 6 ? ' is-sat' : ''), 'aria-hidden': 'true' }, h('span', { class: 'cf-day-n' }, k)));
        }
        left.append(grid);
        if (!S.busyList && !S.calErr) left.append(h('p', { class: 'cf-cal-note' }, '빈 시간을 확인하고 있습니다.'));
        if (S.calErr) left.append(h('p', { class: 'cf-cal-note' }, S.calErr));

        const leadDays = S.eng.unlocked ? st.leadMin : st.lead;
        const staff = h('div', { class: 'cf-staff' }, h('button', { type: 'button', onclick: cycleTravel }, `이동 ${S.eng.travel}분`), h('span', {}, '·'),
            h('button', { type: 'button', onclick: cycleInstall }, `시공 ${S.eng.minutes}분`), h('span', {}, '·'),
            h('button', { type: 'button', onclick: toggleLock }, `평일 ${leadDays}일 뒤부터`));
        const side = h('aside', { class: 'cf-side cf-times', 'data-scroll': 'times' }, staff);
        const dayX = days && S.pickDay ? days.find(x => ymd(x.d) === S.pickDay) : null;
        side.append(h('h2', { class: 'cf-day-ttl' }, dayX ? dateText(dayX.d.getTime()) : '날짜를 골라 주세요'));
        if (dayX && dayX.status === '가능') {
            const chip = t => { const d = new Date(t), on = S.pickTime === t; return h('button', { type: 'button', class: 'cf-time' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => { S.pickTime = t; S.msg = ''; render(); } }, `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`); };
            const am = dayX.slots.filter(t => new Date(t).getHours() < 12), pm = dayX.slots.filter(t => new Date(t).getHours() >= 12);
            if (am.length) side.append(h('span', { class: 'cf-ampm' }, '오전'), h('div', { class: 'cf-time-grid' }, am.map(chip)));
            if (pm.length) side.append(h('span', { class: 'cf-ampm' }, '오후'), h('div', { class: 'cf-time-grid' }, pm.map(chip)));
        }
        const ml = msgLine(); if (ml) side.append(ml);
        return [
            h('main', { class: 'cf-main cf-split is-cal' }, left, side),
            h('footer', { class: 'cf-foot is-split is-cal' }, S.busy ? h('span', { class: 'cf-wait' }, '보내는 중…') : null, link('나중에', laterGo), link('시공일 확정', bookGo, { main: true, disabled: !S.pickTime }))
        ];
    }
    function navBtn(label, d, off, onclick) {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.4'); s.setAttribute('aria-hidden', 'true');
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p);
        return h('button', { type: 'button', class: 'cf-nav', 'aria-label': label, disabled: off || null, onclick }, s);
    }
    function stepFour() {
        const f = S.fin || {}, quote = S.mode === 'quote', m = money(S.amt), what = quote ? '견적을' : '계약 내용을';
        let title, note;
        const ph = typeof formatPhone === 'function' ? formatPhone(phoneNow()) : phoneNow();
        if (f.ok && f.문자) {
            title = f.언제 === '아침' ? `${what} ${new Date().getHours() < 12 ? '오늘' : '내일'} 아침 문자로 보내 드립니다.` : `${what} 문자로 보내 드렸습니다.`;      // 밤(20시 뒤 · 9시 전)에는 서버가 아침에 보냄
            note = `${ph} · ${quote ? '보시고 동의해 주시면 제작에 들어갑니다.' : '같은 내용을 언제든 다시 보실 수 있습니다.'}`;
        } else if (f.ok) {
            title = f.주소 ? (quote ? '견적 링크를 만들었습니다.' : '계약 내용 링크를 만들었습니다.') : (quote ? '견적을 저장했습니다.' : '계약 내용을 저장했습니다.');      // 407번: 링크 주소가 없을 때 없는 버튼 안내 방지
            note = f.주소
                ? `문자는 보내지 못했습니다${f.까닭 ? ` — ${f.까닭}` : ''}. 아래 '카톡으로도 보내기'로 보내 주세요.`
                : `문자는 보내지 못했습니다${f.까닭 ? ` — ${f.까닭}` : ''}. 리담 관리에서 확인 후 카톡이나 문자로 보내 주세요.`;
        } else {
            title = quote ? '견적을 보내지 못했습니다.' : '거의 다 됐습니다.';
            note = `${f.오류 || '서버에 닿지 않아요.'} 리담 관리에서 이어서 보내 주세요.`;
        }
        const rows = [[quote ? '견적 금액' : '계약 금액', `${won(S.amt)}원`]];
        const got = !quote && f.받은 ? f.받은 : null, gotN = got && Number(got.금액) > 0 ? Number(got.금액) : 0;      // 451번(AI 할 일 #317 1번): 계약금을 이미 받은 손님 — 서버(/app/contract/finish)가 받은 돈을 줌
        if (gotN) { rows.push([S.amt > gotN ? '받은 계약금' : '받은 금액', `${won(gotN)}원`]); if (S.amt > gotN) rows.push(['남은 잔금 · 시공하는 날', `${won(S.amt - gotN)}원`]); }
        else if (S.kind === 'deposit') rows.push(['계약금 · 제작 전', got ? `${won(m.dep)}원 · 입금 확인` : `${won(m.dep)}원`]);
        else rows.push(['받는 날', '시공하는 날 한 번에']);
        if (!quote && S.kind === 'deposit' && !got) rows.push(['계약금 보내실 곳', f.계좌 ? `${[f.계좌.은행, f.계좌.번호].filter(Boolean).join(' ')} · ${f.계좌.예금주 || '리담'}` : '리담이 따로 알려 드립니다']);
        if (!quote) rows.push(['시공 날짜', S.booked ? dateText(S.booked.start, true) : '정해지면 문자로 알려 드립니다']);
        return [
            h('main', { class: 'cf-main cf-done' }, h('div', { class: 'cf-done-box' }, h('h1', { class: 'cf-done-ttl' }, title),
                h('dl', { class: 'cf-done-dl' }, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
                h('p', { class: 'cf-done-note' }, note),
                propSay() ? h('p', { class: 'cf-done-prop' }, propSay()) : null)),      // 457번
            h('footer', { class: 'cf-foot' }, S.prop === '못 보냄' ? link('공간 제안 다시 보내기', propGo) : null,      // 457번
                f.주소 ? link(S.copied ? '링크를 복사했습니다' : '카톡으로도 보내기', copyLink) : null, link('제안서 다시 보기', doneKeep),
                link(S.closing ? '공간 제안을 마저 보내는 중…' : '상담 마치고 첫 화면으로', doneClose, { main: true, disabled: S.closing }))
        ];
    }

    window.redamFlow = { open, close: () => close(false), back, isOpen: () => !!S.open, ready };
})();
