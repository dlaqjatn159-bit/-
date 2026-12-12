(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['contract-send.js']='20261509';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// 319번(결정 #519 · #520 · AI 할 일 #152): 계약서 판 → 리담 서버(/app/contract) — 손님 동의 화면(서버 /c/열쇠)이 이 판으로 그려짐
//  판 = { v:1, 날, 방:[{ 이름, 사진:null, 그림:그림들 차례|null, 품목:[{ 이름, 번호, 크기, 색, 덧 }] }], 금액:{ 갈래:'deposit'|'small', 합계, 계약금, 잔금 }, 시공:null }
//  금액은 ticketData().contract 그대로(계약 장과 같은 숫자). 공간 그림은 final.js roomStillUrl(입체 방의 멈춘 한 장, jpeg)
(function () {
    const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
    function itemOf(i) {
        const nm = i.bookShort ? (i.kind ? i.kind + ' · ' + i.bookShort : i.bookShort) : (i.bookName || i.name || '');
        return { 이름: clip(nm, 40), 번호: clip(i.bookSub, 20), 크기: clip(i.size, 60), 색: /^#[0-9a-f]{6}$/i.test(i.fill || '') ? i.fill : null,
            덧: clip([i.meta, i.sampleBlind ? '견본 확인 후' : ''].filter(Boolean).join(' · '), 60),
            금액: i.sampleOnly ? null : Math.round(Number(i.price) || 0) };      // 419번(결정 #675): 품목별 금액
    }
    async function build() {
        const d = ticketData(), c = d.contract;
        if (!c || !c.ok) return { why: typeof ticketContractWhy === 'function' ? ticketContractWhy(c) : '계약 장을 만들 수 없어요.' };
        const pictures = [], 방 = [];
        for (const r of d.rooms.filter(r => r.items.length).slice(0, 11)) {
            let pic = null;
            try { pic = typeof window.roomStillUrl === 'function' ? await window.roomStillUrl(r.name) : null; } catch (e) { pic = null; }
            let 그림 = null;
            if (typeof pic === 'string' && /^data:image\/jpeg;base64,/.test(pic) && pic.length < 2.6e6) { 그림 = pictures.length; pictures.push(pic); }
            방.push({ 이름: clip(r.name, 20) || '공간', 사진: null, 그림, 합계: r.sampleOnly ? null : Math.round(Number(r.total) || 0), 품목: r.items.slice(0, 12).map(itemOf) });
        }
        const extra = [].concat(d.light && d.light.items || [], d.move && d.move.items || []);      // 빛 · 이전설치는 '함께 하는 일' 한 칸
        const extraSum = Math.round(Number(d.light && d.light.total || 0) + Number(d.move && d.move.total || 0));
        if (extra.length) 방.push({ 이름: '함께 하는 일', 사진: null, 그림: null, 합계: extraSum, 품목: extra.slice(0, 12).map(itemOf) });
        const listN = Number(String(d.total || '').replace(/\D/g, '')) || c.total;
        const itemSum = Math.round(d.rooms.reduce((s, r) => s + (r.sampleOnly ? 0 : Number(r.total || 0)), 0) + extraSum);
        const 상세 = { 품목합계: itemSum, 시공비: Math.round(Number(d.install) || 0), 부가세라벨: clip(d.vatLabel || '부가세', 20), 부가세: clip(d.vatText || '포함', 24), 견적합계: listN, 조정: Math.max(0, listN - c.total) };      // 419번(결정 #675): 금액 상세
        const 금액 = c.kind === 'deposit' ? { 갈래: 'deposit', 합계: c.total, 계약금: c.deposit, 잔금: c.balance, 상세 } : { 갈래: 'small', 합계: c.total, 상세 };
        return { sheet: { v: 1, 날: localYmd(new Date()), 방, 금액, 시공: null }, pictures };
    }
    // onsite = 태블릿에서 바로 열 때(서버가 현장 주소를 줌). quiet = 알림 없이(실패도 조용히, 설정 · 시험만 · 서버 없음)
    async function send(opts) {
        opts = opts || {};
        const say = (m, t) => { if (!opts.quiet && typeof showToast === 'function') showToast(m, t || 'error'); };
        const phone = ((document.getElementById('custPhone') || {}).value || '').trim();
        if (!phone) { say('손님 연락처가 없어 계약서를 보낼 수 없어요.'); return null; }
        let b;
        try { b = await build(); } catch (e) { console.error(e); say('계약서를 만들지 못했어요.'); return null; }
        if (b.why) { say(b.why); return null; }
        const body = { consultId: typeof ensureConsultId === 'function' ? ensureConsultId() : null, phone, sheet: b.sheet, pictures: b.pictures, onsite: !!opts.onsite };
        // 330번: 안드로이드 앱이면 서버에 닿지 않을 때 앱에 맡김(신호가 없어도 연결되면 감). 조용히 보내기는 말없이, '동의'는 담아 둔 것을 알리고 앱이 보낸 뒤 결과를 알림(redamAppResults)
        const hand = () => window.redamAppHand ? window.redamAppHand('/app/contract', body, { 같은것: 'contract:' + (body.consultId || phone.replace(/\D/g, '')), 이름: opts.quiet ? '계약 판' : '계약 판 · 동의' }) : null;
        let r, j = null;
        try {
            r = await redamServerFetch('/app/contract', { method: 'POST', body: JSON.stringify(body) });
            j = await r.json().catch(() => null);
        } catch (e) {
            if (!(e && e.message === 'setup')) { const h = hand(); if (h && h.보낼) { if (opts.quiet) return { ok: true, 맡김: true }; say('서버에 닿지 않아 계약서를 앱에 담아 두었어요. 연결되면 저절로 보내요 — 손님 화면은 연결된 뒤 다시 눌러 주세요.', 'info'); return null; } }
            say(e && e.message === 'setup' ? '리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).' : '서버에 닿지 않아요. 인터넷을 확인해 주세요.'); return null;
        }
        if (r.status === 404) { say('서버가 아직 계약서를 못 받아요.'); return null; }
        if (r.status === 401 || r.status === 403) { say('리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).'); return null; }
        if (!j || !j.ok) { say((j && j.오류) || '계약서를 보내지 못했어요.'); return null; }
        return j;
    }
    // 457번(결정 #750 · AI 할 일 #327 ④): 손님 링크 '공간 제안' — 계약서 판이 서버에 닿은 뒤 따로 보냄(그림이 많아도 동의 링크 · 문자는 먼저 나감)
    //  POST /app/contract/proposal { consultId, phone, sheetId, 제안, 그림들 } → { ok } — 꼴은 작업/457번.md '서버가 받을 자료'
    //  돌려줌 { ok, 맡김? } | { ok:false, 오류, 없음?(서버가 아직 이 문을 모름 — 끝 화면에 아무것도 안 띄움) }
    async function sendProposal(sheetId) {
        if (!sheetId || typeof window.redamProposalPack !== 'function') return { ok: false, 오류: '공간 제안을 만들 수 없어요.' };
        const phone = ((document.getElementById('custPhone') || {}).value || '').trim();
        const cid = typeof ensureConsultId === 'function' ? ensureConsultId() : null;
        let pk = null;
        try { pk = await window.redamProposalPack(); } catch (e) { console.error(e); pk = null; }
        if (!pk) return { ok: false, 오류: '공간 제안을 만들지 못했어요.' };
        if (typeof consultId !== 'undefined' && consultId !== cid) return { ok: false, 오류: '그 사이 상담이 바뀌어 공간 제안을 보내지 않았어요.' };      // 그리는 사이 새 상담으로 넘어감
        const body = { consultId: cid, phone, sheetId, 제안: pk.제안, 그림들: pk.그림들 };
        for (let i = 0; i < 2; i++) {
            if (i) await new Promise(res => setTimeout(res, 3000));
            let r, j = null;
            try { r = await redamServerFetch('/app/contract/proposal', { method: 'POST', body: JSON.stringify(body) }); j = await r.json().catch(() => null); }
            catch (e) { if (e && e.message === 'setup') return { ok: false, 오류: '리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).' }; continue; }
            if (r.status === 404) return { ok: false, 없음: true, 오류: '서버가 아직 공간 제안을 못 받아요.' };
            if (r.status === 401 || r.status === 403) return { ok: false, 오류: '리담 서버 열쇠를 확인해 주세요 (설정 › 리담 서버 잇기).' };
            if (j && j.ok) return j;
            if (r.status < 500) return { ok: false, 오류: (j && j.오류) || '공간 제안을 보내지 못했어요.' };
        }
        const h = window.redamAppHand ? window.redamAppHand('/app/contract/proposal', body, { 같은것: 'proposal:' + sheetId, 이름: '공간 제안' }) : null;      // 330번과 같은 길: 서버에 닿지 않으면 안드로이드 앱에 맡김
        if (h && h.보낼) return { ok: true, 맡김: true };
        return { ok: false, 오류: '서버에 닿지 않아 공간 제안을 보내지 못했어요.' };
    }
    window.redamProposalSend = sendProposal;
    window.redamContractSend = send;
    window.redamContractBuild = build;      // 333번: 계약 흐름(contract-flow.js)이 판을 만들어 직접 보냄(판 id · 보일것을 받으려고)
})();
