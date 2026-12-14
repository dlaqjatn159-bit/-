(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['ticket.js']='20261535';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// ticket.js — 최종 제안·견적서 이미지 (130-2에서 app.js에서 떼어 냄)
//  견적서·원단 이름·이유 카드·우리 집 색·조각보 표지·쇼룸 시트·저장·카톡 글·인쇄
//  견적서 설정 칸(안내 문구·유효 기간·배수·판매가 곡선)은 app.js에 그대로 있음
// ==============================================================

// ==============================================================
// 견적서 이미지 — 화면 캡처 대신 직접 그립니다 (글자 잘림 방지, 외부 라이브러리 불필요)
// ==============================================================
// ---- 제안서에 들어가는 "왜 이렇게 골랐는지" ----
// 품목별 추천 이유 (사장님이 분류한 원단 + 진단을 거친 공간만. 아니면 빈칸)
function ticketItemReason(r, c) {
    if (!r || !r.diagnosed || !c || !c.fabricId) return '';
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return '실물 샘플을 보시고 색과 질감을 최종 확정합니다.';      // 395번
    const f = FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return '';
    const cat = c.presetType === 'blind' ? '블라인드' : (c.presetType === 'sheer' ? '속지' : '겉지');
    const col = c.colorName ? fabricColorOf(f.id, c.colorName) : null;
    const view = (col && col.tone) ? Object.assign({}, f, { tone: col.tone, manual: Object.assign({}, f.manual, { tone: !col.toneAuto || !!(f.manual && f.manual.tone) }) }) : f;      // 302번: 저절로 매긴 톤으로는 이유를 말하지 않음
    try { return recommendReason(view, r, cat) || ''; } catch (e) { return ''; }
}
// "원단을 고른 이유" 카드 셋째 줄: 손님이 답한 조건(바깥 시선·빛 가림·강한 햇빛)을 이 원단이 지켜 주는 점 하나. 없으면 빈칸(그 줄만 생략)
function ticketKeepWord(r, c) {
    if (!r || !r.diagnosed || !c || !c.fabricId) return '';
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return '실물 샘플을 보시고 색과 질감을 최종 확정합니다.';      // 395번
    const f = FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return '';
    const cat = c.presetType === 'blind' ? '블라인드' : (c.presetType === 'sheer' ? '속지' : '겉지');
    const col = c.colorName ? fabricColorOf(f.id, c.colorName) : null;
    const view = (col && col.tone) ? Object.assign({}, f, { tone: col.tone, manual: Object.assign({}, f.manual, { tone: !col.toneAuto || !!(f.manual && f.manual.tone) }) }) : f;      // 302번: 저절로 매긴 톤으로는 이유를 말하지 않음
    try { return recommendReason(view, r, cat, 1, true) || ''; } catch (e) { return ''; }
}
// 원단 이름 다듬기: 괄호(폭·암막률·단가 등)·가격·앞의 책자 이름을 뺌. 다 빠지면 원래 이름 (130-1번에서 두 벌을 하나로)
function ticketCleanName(f) {
    let n = String(f.name || '').replace(/\([^)]*\)/g, ' ').replace(/[0-9,]+\s*원/g, ' ').replace(/\s+/g, ' ').trim();
    const book = String(f.book || '').trim();
    if (book && n.startsWith(book + ' ')) n = n.slice(book.length).trim();
    return n || String(f.name || '원단');
}
// 고객에게 보여 줄 원단 이름: 괄호(폭·암막률·단가 등)·가격·앞의 책자 이름을 빼고, 색 표시(예: 3번 (그레이지))는 붙임
function ticketFabricName(c, calc) {
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return sf.name;
    const f = FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return (calc && calc.fabName) || c.label || '원단';
    return ticketCleanName(f) + colorSuffix(c.colorName, f.id);
}// 견적서 원단 칸 이름 (75번, 10-25 사장님): 책자에 적힌 원단 이름 + 색 번호만. 예) 블랑 1번
//  책자·공급처 이름, 괄호(폭·단가), 색 이름 괄호는 뺌. 색이 하나뿐인 원단(POA1 등)은 번호 없이 이름만
// 279번 (결정 #434): 손님 화면 원단 이름 = 리담 번호 하나("C014-2"). 번호가 아직 없으면 종류 말("커튼" · "콤비 블라인드"). 책자 이름은 손님에게 안 보임
//  빌려 쓰는 곳: space.js 307줄(공간 목록 원단 칸, 손님 화면) · ticketPlainName의 마지막 대비
function ticketBookName(c) {
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return sf.name;
    const f = FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return c.name || '원단';
    const no = (typeof redamNo === 'function') ? redamNo(c.fabricId, c.colorName) : '';
    return no || ticketEstKind(c);
}
// 279번: 옛 ticketBookName 그대로(책자 이름 + 색 번호) — 사장님 화면만. survey.js 526줄(상담란 '다른 후보')이 이것으로 옮겨야 사장님 화면이 지금과 같음(280번 쪽 한 줄)
function ticketBookNameStaff(c) {
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return sf.name;
    const f = FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return c.name || '원단';
    let n = ticketCleanName(f);
    // 132번: 영문 줄임말 + 번호만인 이름(포아 "POA19")은 책자 이름 + 번호로 — "디올 23번"과 같은 모양 ("포아 19번")
    const code = /^[A-Za-z]+\s*(\d+)$/.exec(n), book = String(f.book || '').trim();
    if (code && book && /[가-힣]/.test(book)) return `${book} ${code[1]}번`;
    const bk = typeof blindKind === 'function' ? blindKind(f) : null;      // 173번: 콤비·롤 원단은 이름 앞에 종류 — 이름이 같은 롤 린넨·콤비 린넨이 견적서·공간 화면에서 구분되게
    if ((bk === 'combi' || bk === 'roll') && !/콤비|롤/.test(n)) n = (bk === 'combi' ? '콤비 ' : '롤 ') + n;
    const k = normalizeColorName(c.colorName);
    if (!k) return n;
    if (!/^\d+$/.test(k)) return `${n} ${k}`;
    return getFabricColors(f.id).length < 2 ? n : `${n} ${k}번`;
}

// 350번(결정 #554): 손님 화면에서 원단을 부르는 이름 — 큰 글 = 색 이름(색 사전, custColorName), 작은 글 = 리담 코드("C014-2", 없으면 종류 말 "커튼" · "콤비 블라인드")
//  원단 · 책자 이름 · 책자 색 번호("3번")는 쓰지 않음. 색 이름이 없으면 큰 글이 코드. 한 줄로 쓸 때(full)는 "로즈 베이지 · C014-2"
//  빌려 쓰는 곳: space.js shortFabName(입체 방 오른쪽 칸 · 원단 바꿀 때 알림) · fabric-pick.js 원단 카드 · finder.js finderShowName(더 보기 · 나란히 보기)
function custFabParts(fabricId, colorName, presetType) {
    const f = FABRIC_DB.find(x => x.id === fabricId);
    const pt = presetType || ((f && f.categoryType === '블라인드') ? 'blind' : '');
    const code = ticketBookName({ fabricId, colorName, presetType: pt });
    const color = custColorName(fabricId, colorName);
    return color ? { big: color, small: code, full: `${color} · ${code}` } : { big: code, small: '', full: code };
}
// 손님이 가져가는 글(견적서·이유 카드·우리 집 색)의 원단 표기 (61번): 책자·원단 이름·색 번호 대신 "색 이름 · 재질"
//  예: 그레이지 · 결 있는 질감 · 생활암막 / 아이보리 · 콤비 블라인드 · 암막. 원단 이름은 직원 화면과 고객 화면 최종 제안에만
const PLAIN_TEXTURE_WORDS = { smooth: '매끈한 질감', natural: '짜임이 보이는 질감', cozy: '도톰한 질감' };      // 318번: 질감 답 이름(매끈한 · 짜임이 보이는 · 도톰한)과 같게, 아래 이유 줄 '만지면 포근합니다'와 겹치지 않게
const PLAIN_BLIND_WORDS = { combi: '콤비 블라인드', roll: '롤스크린', print: '프린트 블라인드', wood: '우드 블라인드' };      // 241번: 우드
const PLAIN_BLIND_SHORT = { combi: '콤비', roll: '롤스크린', print: '프린트', wood: '우드' };      // 318번(결정 #514): 종류 칸 옆 짧은 이름 — '블라인드'를 한 번만. 롤스크린은 안 겹쳐 그대로
// 318번(결정 #514): 바로 옆에 종류 칸(속커튼 · 겉커튼 · 블라인드)이 있는 견적서 자리(그림 · 최종 제안 표)의 이름 — 색 + 세부 종류만
//  "오프 화이트" · "초콜릿 우드" · "베이지 콤비". 색도 세부 종류도 없으면 지금 이름(ticketEstName). 카톡 글도 이 이름(318번 보완)
function ticketEstShort(c, calc) {
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) {      // "우드 블라인드 (샘플 보고 결정)" → "우드 (샘플 보고 결정)" · "블라인드 (샘플 보고 결정)" → "샘플 보고 결정"
        const s = String(sf.name || '').replace(/ ?블라인드/, '').trim().replace(/^\((.*)\)$/, '$1');
        return s || sf.name;
    }
    const color = custColorName(c.fabricId, c.colorName);
    let sub = '';
    if (c.presetType === 'blind') {
        const f = FABRIC_DB.find(x => x.id === c.fabricId);
        sub = PLAIN_BLIND_SHORT[blindKind(f)] || '';
    }
    const out = [color, sub].filter(Boolean).join(' ');
    return out || ticketEstName(c, calc);
}
// 견적서 품목 이름 (208번, 11-09 사장님): 색·종류 먼저 — "베이지 콤비 블라인드" · "아이보리 커튼". 책자 이름·번호는 ticketEstSub로 뒤에 작게
//  색 이름은 손님 화면과 같은 custColorName(182번). 색 이름이 없으면(실물 견본 등) 지금처럼 책자 이름 + 번호(147번)
// 223번: 색 이름이 없으면 책자 이름 대신 종류 낱말만("커튼" · "콤비 블라인드"). 실물 상담 품목은 그 이름
function ticketEstName(c, calc) {
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return sf.name;
    const color = custColorName(c.fabricId, c.colorName);
    return color ? `${color} ${ticketEstKind(c)}` : ticketEstKind(c);
}
// 208번: 이름 뒤 종류 낱말 — 블라인드는 콤비 블라인드 · 롤스크린 · 프린트 블라인드(없으면 블라인드), 겉지·속지는 왼쪽 종류 칸에 있으니 "커튼"
// 216번: 견적서 크기 글 (사장님 11-11: 장별 크기 + 손잡이). 블라인드 한 장 "450 × 240cm · 손잡이 우",
//   여러 장 "3장 · 100×240 좌 · 230×240 우 · 100×240 우" (같은 줄 여러 장은 "120×200 우 6장"). " · "에서 줄이 끊김. 커튼은 그대로
function ticketSizeText(c, calc, r) {
    const W = Number(c.width), H = Number(c.height);
    if (!(W > 0 && H > 0)) return '';
    // 736번(결정 #736): 손님 견적서의 커튼 크기는 '커튼이 걸릴 공간'(박스 가로 × 바닥~박스). 실측으로 박스를 잰 공간은 커튼 높이가 박스 − 1(결정 #679)이라 박스 높이를 그대로 보임.
    //   손으로 넣은 높이 · 창에 맞춘 높이는 그대로. 공장 주문 높이는 발주서(calculator.js)에만
    const SH = Number(r && r.spaceHeight) || 0;
    if (c.presetType !== 'blind' && !(calc && calc.calcType === 'hebe')) return `${W} × ${SH > 0 && H === SH - 1 ? SH : H}cm`;
    const HAND = { L: '좌', R: '우' };
    const rows = Pricing.panesOf(c).map(p => ({ w: p.w == null ? W : p.w, h: p.h == null ? H : p.h, hand: p.hand, qty: p.qty })).filter(p => p.w > 0 && p.h > 0);
    const n = rows.reduce((s, p) => s + p.qty, 0);
    if (n <= 1) { const p = rows[0] || { w: W, h: H, hand: Pricing.PANE_HAND_DEFAULT }; return `${p.w} × ${p.h}cm · 손잡이 ${HAND[p.hand]}`; }
    return [`${n}장`].concat(rows.map(p => `${p.w}×${p.h} ${HAND[p.hand]}${p.qty > 1 ? ` ${p.qty}장` : ''}`)).join(' · ');
}

function ticketEstKind(c) {
    if (c.presetType !== 'blind') return '커튼';
    const f = FABRIC_DB.find(x => x.id === c.fabricId) || (typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null);
    return PLAIN_BLIND_WORDS[blindKind(f)] || '블라인드';
}
// 208번: 이름 아래 작은 줄 맨 앞에 붙는 책자 이름·번호("블랑 1번"). 이름이 이미 책자 이름이면 빈칸(되풀이 막기)
// 223번 (11-12 사장님): 작은 줄은 책자 이름·번호 대신 리담 번호("C014-2"). 손님에게 책자 이름·책자 색 번호는 건네지 않음. 번호가 아직 없으면 빈칸
function ticketEstSub(c) {
    if (typeof sampleBlindFabric === 'function' && sampleBlindFabric(c.fabricId)) return '';
    return (typeof redamNo === 'function') ? redamNo(c.fabricId, c.colorName) : '';
}
function ticketPlainName(c, calc) {
    const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;
    if (sf) return sf.name;
    const f = FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return ticketBookName(c);      // 279번: 책자 이름 대신
    // 색 이름: 직원이 붙인 색 이름 → 색 값으로 지은 이름 → 톤
    let color = proNameOf(c.colorName ? whyFabricColor(f.id, c.colorName) : null);      // 색 이름은 색 사전 하나 (88번)
    if (!color && c.colorName) color = colorLabelOf(f.id, c.colorName);
    if (!color) {
        const lab = whyFabricColor(f.id, c.colorName);
        const nm = (lab && typeof lab.L === 'number' && window.RoomColor && RoomColor.colorName) ? RoomColor.colorName('wall', lab) : null;
        color = (nm && nm.name) || '';
    }
    if (!color) {
        const col = c.colorName ? fabricColorOf(f.id, c.colorName) : null;
        const tone = (col && col.tone) || f.tone;
        color = TONE_LABELS[tone] ? `${TONE_LABELS[tone]} 톤` : '';
    }
    const parts = [];
    if (c.presetType === 'blind' || f.categoryType === '블라인드') {
        const k = blindKind(f), bl = blindLight(f);
        parts.push(PLAIN_BLIND_WORDS[k] || '블라인드');
        if (bl === 'full') parts.push('암막'); else if (bl === 'see') parts.push('투시');
    } else {
        const mat = materialOf(f);
        if (mat === 'linen' || mat === 'linenlook') parts.push(MATERIAL_LABELS[mat]);      // 94번: 소재 이름 그대로
        else if (PLAIN_TEXTURE_WORDS[f.texture]) parts.push(PLAIN_TEXTURE_WORDS[f.texture]);
        if (c.presetType === 'sheer' || f.categoryType === '속지') {
            if (DENSITY_LABELS[f.density]) parts.push(DENSITY_LABELS[f.density]);
        } else {
            const bo = blackoutLevel(f);
            if (bo) parts.push(({ mid: '반쯤 가림', life: '생활 암막', full: '완전 암막' })[bo] || BLACKOUT_LABELS[bo]);      // 288번: 원단 고르기 화면과 같은 말(color-pick.js DRAPE_BLOCK) — '보통 암막'은 안 씀
        }
    }
    const out = [color, ...parts].filter(Boolean).join(' · ');
    return out || ticketBookName(c);      // 279번: 책자 이름 대신 리담 번호
}
// 원단 색과 벽·바닥 색의 관계 (61번): 같은 색 계열에 밝기만 다르면 톤온톤, 색 계열은 달라도 밝기·선명함이 비슷하면 톤인톤
//  잰 벽 → 잰 바닥 순으로 먼저 맞는 것 하나. 못 재었거나 둘 다 아니면 빈칸
function ticketToneWord(r, c) {
    const fab = c && c.fabricId ? whyFabricColor(c.fabricId, c.colorName) : null;
    if (!fab || typeof fab.L !== 'number') return '';
    const mc = (r && r.measuredColor) || {};
    for (const [k, word] of [['wall', '벽'], ['floor', '바닥']]) {
        const w = whyLabOf(mc[k]);
        if (!w) continue;
        const dL = Math.abs(fab.L - w.L), dC = Math.abs(fab.C - w.C);
        let dh = Math.abs(Math.atan2(fab.b, fab.a) - Math.atan2(w.b, w.a)) * 180 / Math.PI; if (dh > 180) dh = 360 - dh;
        const same = (fab.C < 6 && w.C < 6) || (fab.C >= 6 && w.C >= 6 && dh <= 30);
        if (same) return dL >= 8 ? `${word}과 같은 계열의 다른 밝기` : `${word}과 비슷한 색`;      // 394번
        if (fab.C >= 6 && w.C >= 6 && dL < 10 && dC < 10) return `${word}과 비슷한 밝기의 다른 색`;
    }
    return '';
}
// 품목 종류 (속지 / 겉지 / 블라인드)
function ticketKindLabel(c) {
    return c.presetType === 'blind' ? '블라인드' : (c.presetType === 'sheer' ? '속지' : (c.presetType === 'drape' ? '겉지' : '커튼'));
}
// 279번: 손님 화면 글자만 '속커튼'·'겉커튼' — it.kind 값('속지'·'겉지')은 비교·저장에 쓰이니 그대로 두고, 그릴 때만 이 함수로 바꿔 보임
function ticketKindSay(k) {
    return k === '속지' ? '속커튼' : (k === '겉지' ? '겉커튼' : (k || ''));
}
// 사진이 없을 때 원단 칸을 채우는 색: 고른 색(없으면 원단)의 톤으로 짐작. 제안서·견적서·첫 화면 공간 칸이 함께 씀
const FABRIC_TONE_FILL = { warm: '#dcc3a4', cool: '#b9c4cb', neutral: '#d3cdc3', deep: '#7a695c' };
function fabricToneFill(fabricId, colorName) {
    const f = Pricing.pickFabric(FABRIC_DB, fabricId);
    if (!f) return '#d9cdbb';
    const col = colorName ? fabricColorOf(f.id, colorName) : null;
    if (f.blindKind === 'wood' && !(col && col.tone)) return '#efe8dd';      // 241번: 우드는 짐작한 톤 색을 칠하지 않음(실물 책자로 고름) — 잰 색이 생기면 그 색
    return FABRIC_TONE_FILL[(col && col.tone) || f.tone] || '#d9cdbb';
}
// 견적서 원단 칸(사진이 없을 때)의 색 (35번): 잰 색(색상코드)이 있으면 그 색, 없으면 톤 대표색 (고객 화면 concierge colorFillOf와 같은 순서)
//  톤 대표색은 4가지뿐이라 그레이·로즈 그레이·그레이지가 같은 색으로 보이던 것
function fabricColorFill(fabricId, colorName) {
    const col = (fabricId && colorName) ? fabricColorOf(fabricId, colorName) : null;
    return (col && /^#[0-9a-f]{6}$/i.test(col.hex || '')) ? col.hex : fabricToneFill(fabricId, colorName);
}

// 견적서 이미지에 넣을 원단 사진을 미리 불러옴 (없으면 사진 없이 그림)
function loadImage(url, timeoutMs) {
    return new Promise(resolve => {
        const img = new Image();
        let done = false;
        const finish = ok => { if (done) return; done = true; resolve(ok ? img : null); };
        img.onload = () => finish(img.naturalWidth > 0);
        img.onerror = () => finish(false);
        setTimeout(() => finish(false), timeoutMs || 3000);
        img.src = url;
    });
}
async function loadTicketPhotos(data) {
    await DevicePhotos.ready;      // 기기에 넣은 사진(34번)부터 쓰도록
    const jobs = [];
    data.rooms.forEach(room => room.items.forEach(it => {
        if (!it.fabricId || data.photos[it.photoKey] !== undefined) return;
        data.photos[it.photoKey] = null;
        jobs.push((async () => {
            for (const u of fabricPhotoUrls(it.fabricId, it.colorName)) {
                const img = await loadImage(u, 3000);
                if (img) { data.photos[it.photoKey] = img; return; }
            }
        })());
    }));
    await Promise.all(jobs);
    return data;
}
// 269번(결정 #419): 공간의 색과 빛 — 손님이 걸어 본 그 방 그림(final.js roomStillUrl, 화면 최종 제안과 같은 한 장)을 data.stills[공간 이름]에
//  그림은 한 장씩 차례로 그려져서 기다리는 시간은 8초 + 공간마다 3초. 그림이 없으면(고객 화면 공간이 아님 · 원단이 다름 · 입체 방을 못 그림) 그 공간은 창가 그림 그대로
async function loadTicketStills(data, opts) {
    data.stills = {};
    data.nightStills = null;
    if (opts && opts.noCard) return data;      // 397번: 견적서만 만들 때는 입체 방 그림 건너뜀
    const roomLate = new Promise(r => setTimeout(() => r(null), 8000 + 3000 * data.rooms.length));
    if (typeof window.roomStillUrl === 'function') {
        await Promise.all(data.rooms.map(async room => {
            const want = room.items.filter(it => it.fabricId).map(it => it.photoKey);      // 견적서 품목의 '원단__색'
            const url = await Promise.race([window.roomStillUrl(room.name, want).catch(() => null), roomLate]);
            const img = url ? await loadImage(url, 3000) : null;
            if (img) data.stills[room.name] = img;
        }));
    }
    // 397번(결정 #647 · 검토 보완): 다공간 콜드 캐시에서도 굶주리지 않도록 밤 그림 2장에 독립 12초 예산 부여, 2장 모두 성공 시에만 반영
    if (typeof window.roomNightStillUrls === 'function' && typeof houseNightOf === 'function') {
        const N = houseNightOf(data, opts);
        if (N && N.room) {
            const mainRm = (data.rooms || []).find(rm => rm.name === N.room);
            const want = mainRm ? mainRm.items.filter(it => it.fabricId).map(it => it.photoKey) : null;
            const nightLate = new Promise(r => setTimeout(() => r(null), 12000));
            const res = await Promise.race([window.roomNightStillUrls(N.room, N.k, want).catch(() => null), nightLate]);
            if (res && res.ceil && res.cove) {
                const [ceil, cove] = await Promise.all([loadImage(res.ceil, 3000), loadImage(res.cove, 3000)]);
                if (ceil && cove) data.nightStills = { room: N.room, k: N.k, ceil, cove };
            }
        }
    }
    return data;
}

// 해당 품목에만 붙는 안내 (87번): 소폭 이음 제작 커튼이 있으면 이음선 안내, 완전 암막 겉지가 있으면 빛샘 안내 — 각 한 번씩
const SEAM_NOTE = '원단 폭이 좁은 제품은 폭을 이어 제작하므로 커튼에 세로 이음선이 생깁니다. 제작 방식상 자연스러운 부분이며, 주름 사이에 가려져 눈에 크게 띄지 않습니다.';      // 395번
const LIGHT_LEAK_NOTE = '완전 암막 원단도 커튼 옆과 위로는 빛이 새어 들어올 수 있습니다. 원단 자체의 문제가 아니라 커튼을 다는 방식 때문에 생깁니다.';
const HOTEL_FIT_NOTE = '리담 핏은 원단을 한 폭 더 넣어 주름을 깊고 풍성하게 만드는 리담의 마감입니다.';      // 136번 · 230번: 호텔핏 → 리담 핏(11-10 결정)
// 방문·실측 후 남은 진행 안내 3단계 (395번 · 결정 #647)
const NEXT_STEP_NOTE = [
    '1. 궁금한 점이나 공간별 구성(속커튼·겉커튼·옵션) 조정이 필요하시면 카톡으로 말씀해 주세요.',
    '2. 실측이 완료되어 확정해 주시면 추가 방문 없이 바로 맞춤 제작에 들어갑니다.',
    '3. 약속하신 날 방문해 시공해 드립니다.'
].join('\n');
// 리담의 약속 (159번, 11-08 사장님 결정 → 230번, 11-13 계약금 결정): 견적서 그림·최종 제안 견적·카톡 글이 ticketData()에서 같이 받음. 글을 바꾸려면 번호를 새로
const PROMISE_LINE = {
    sample: '실물 샘플을 함께 보고 나서 주문합니다.',
    deposit: '계약금 50%를 받은 뒤 제작에 들어갑니다.',
    cancel: '제작에 들어가기 전에는 계약금을 모두 돌려 드립니다. 제작에 들어간 뒤에는 취소하셔도 계약금은 돌려 드리지 않습니다.',      // 318·395번: 띄어쓰기 통일
    cancelSmall: '제작에 들어가기 전에는 취소할 수 있습니다. 제작에 들어간 뒤에는 취소하기 어렵습니다.',      // 318번(결정 #516 ③): 계약금 없는 작은 주문
    once: '금액은 시공하는 날 한 번에 받습니다.',
    days: '제작은 영업일 기준 2~5일 정도 걸립니다.',
    fix: '실측이 잘못됐거나 시공·제작에 하자가 있으면 리담이 다시 만들어 달아 드립니다.',      // 284번(결정 #438): 견적서는 계약 문서라 같은 뜻을 자세히
    fixInstall: '시공이나 제작에 하자가 있으면 리담이 다시 시공해 드립니다.'      // 230번 보완: 제작 없는 일(이전설치·수선)의 하자 줄 · 284번: 결정 #438 문장 그대로
};
// 230번: 받는 길 셋 — 'deposit' 품목이 있고 합계가 작은 주문 기준 이상(기준이 비면 늘) · 'small' 품목이 있고 기준 아래 · 'none' 품목이 없음(이전설치·수선처럼 시공비만)
//  실물 견본 품목이 섞이면(hasSample) 합계가 그 품목을 뺀 금액이라 늘 'deposit', 금액 줄은 안 그림. 계약금 = 합계 절반을 천 원 아래 버림, 잔금 = 합계 − 계약금
// 241번(결정 #261): moveShare = 합계 안의 이전설치 몫 — 계약금 · 작은 주문 기준은 제작 몫(합계 − 이전설치)으로, 잔금은 합계에서
function ticketPayPlan(roomList, totalText, hasSample, moveShare) {
    const made = (roomList || []).some(r => (r.curtains || []).length > 0);
    const all = Number(String(totalText || '').replace(/[^0-9]/g, '')) || 0;
    const ms = Math.max(0, Math.round(Number(moveShare) || 0));
    const total = Math.max(0, all - ms);
    const limit = typeof loadSmallOrderLimit === 'function' ? loadSmallOrderLimit() : 0;
    const P = PROMISE_LINE;
    if (!made) return { kind: 'none', promise: [P.once, P.fixInstall], depositText: '' };
    if (!hasSample && limit > 0 && total < limit) return { kind: 'small', promise: [P.sample, P.once, P.cancelSmall, P.days, P.fix], depositText: '' };      // 318번
    const deposit = Math.floor(total * 0.5 / 1000) * 1000;
    const depositText = (!hasSample && total > 0) ? `계약금(${ms > 0 ? '제작 몫 ' : ''}50%) ${deposit.toLocaleString()}원 · 시공 뒤 잔금 ${(all - deposit).toLocaleString()}원` : '';      // 241번: 이전설치 몫은 잔금에
    return { kind: 'deposit', promise: [P.sample, P.deposit, P.cancel, P.days, P.fix], depositText };
}
// 244번(결정 #264): 계약 금액 · 계약금 · 잔금 셈 — 333번부터 계약 흐름(contract-flow.js)과 계약서 판(contract-send.js)이 씀. 334번: 계약 장 그림 · 카톡 글은 뺌
function ticketContractOf(d, plan, hasSample, moveShare) {
    const a = typeof window.redamAgreedNow === 'function' ? window.redamAgreedNow() : null;      // app.js: 상담 결과 '계약'의 { agreed, listAt, at } 또는 null
    if (!a) return { ok: false, why: 'none', cut: false };
    const list = Number(String(d.total || '').replace(/[^0-9]/g, '')) || 0;
    const cut = a.agreed < list;
    if (a.listAt !== list) return { ok: false, why: 'stale', cut };      // 계약을 남긴 뒤 견적이 바뀜 → 받기로 한 금액을 다시 확인
    if (hasSample) return { ok: false, why: 'sample', cut };      // 실물 견본 품목 금액이 아직 없음
    const total = a.agreed, base = { ok: true, cut, kind: plan.kind, total, at: a.at };
    if (plan.kind !== 'deposit') return base;      // 작은 주문 · 시공비만: 시공하는 날 한 번에
    const deposit = Math.floor(Math.max(0, total - Math.max(0, Math.round(Number(moveShare) || 0))) * 0.5 / 1000) * 1000;      // 결정 #261: 이전설치 몫 빼고 절반, 천 원 아래 버림
    return Object.assign(base, { deposit, balance: total - deposit });
}
function ticketContractWhy(c) {      // 직원 화면에 보이는 '계약 장을 못 만드는 까닭' — 만들 수 있으면 ''
    c = c || ticketData().contract;
    if (c && c.ok) return '';
    return ({
        none: '상담 결과를 "계약"으로 남기면 계약 장이 생깁니다 (상담 마무리).',
        stale: '계약을 남긴 뒤 견적이 바뀌었어요. 상담 마무리에서 받기로 한 금액을 다시 확인해 주세요.',
        sample: '실물 견본 품목 금액이 아직 없어요. 견본을 고르고 금액을 넣은 뒤 계약 장을 만들 수 있습니다.'
    })[c && c.why] || '계약 장을 만들 수 없어요.';
}
function autoQuoteNotes(roomList) {
    let seam = false, leak = false, hotel = false;
    (roomList || []).forEach(r => (r.curtains || []).forEach(c => {
        const k = c.calc || {};
        const panel = c.pleat === 'panel' || c.pleatType === '패널' || c.pleatType === '판넬';
        if (k.calcType && k.calcType !== 'width' && k.calcType !== 'hebe' && !panel && k.isSeamless === false && Number(c.width) > 0) seam = true;
        const f = c.fabricId ? FABRIC_DB.find(x => x.id === c.fabricId) : null;
        if (f && f.categoryType === '겉지' && blackoutLevel(f) === 'full') leak = true;
        if (c.hotelFit) hotel = true;
    }));
    return [seam ? SEAM_NOTE : '', leak ? LIGHT_LEAK_NOTE : '', hotel ? HOTEL_FIT_NOTE : ''].filter(Boolean);
}
function ticketData() {
    calculateAll();
    const d = ticketDataBase();
    d.light = ticketLightOf(d);      // 131번: 견적서 빛 묶음 (넣지 않으면 null)
    d.move = ticketMoveOf();      // 241번: 견적서 이전설치 묶음 (넣지 않으면 null)
    // 161번: 실물 견본 품목(우드·색 못 잰 블라인드 등, 금액 0)이 있으면 합계가 그 품목을 뺀 금액임을 밝힘 — 저장 그림·최종 제안 화면·카톡 글이 같이 씀 · 커튼 견본은 종류 이름(속지·겉지)으로(211번)
    const sampleNames = [...new Set(d.rooms.flatMap(r => r.items).map(i => sampleBlindFabric(i.fabricId)).filter(Boolean).map(s => s.blindKind ? s.name.replace(/ \((실물 상담|샘플 보고 결정)\)/, '') : ticketKindSay(s.categoryType)))];
    d.totalLabel = sampleNames.length ? '합계 금액 (시공비 포함 · 실물 샘플 품목 제외)' : '합계 금액 (시공비 포함)';
    const moveShare = d.move ? Math.round(d.move.total * (globalVatOption === 'business' ? 1.1 : 1)) : 0;      // 241번: 이전설치 몫(부가세 포함)은 계약금에서 뺌
    const plan = ticketPayPlan(rooms, d.total, sampleNames.length > 0, moveShare);      // 230번: 견적에 맞는 약속 줄 + 계약금·잔금 한 줄
    d.promise = plan.promise.join('\n');
    d.nextStep = plan.kind !== 'none' ? NEXT_STEP_NOTE : '';      // 395번(결정 #647): 방문 후 남은 진행 안내 3단계
    d.depositText = plan.depositText;
    // 244번(결정 #264): 받기로 한 금액이 합계보다 적으면(깎아 드린 날) 견적서 · 최종 제안 · 카톡 글의 계약금 · 잔금 줄을 뺌(약속 문장은 그대로). 계약 장 숫자는 d.contract
    d.contract = ticketContractOf(d, plan, sampleNames.length > 0, moveShare);
    if (d.contract.cut) d.depositText = '';
    if (sampleNames.length) {
        const nm = sampleNames.join('·');
        d.note = [d.note, `${nm}${houseJosa(nm, '은', '는')} 상담 때 실물 샘플로 고른 뒤 금액을 알려 드립니다.`].filter(Boolean).join('\n');
    }
    return d;
}
function ticketDataBase() {
    const custName = (document.getElementById('custName').value || '').trim();
    if (!quoteDate) { quoteDate = localYmd(new Date()); if (typeof saveDraftTick === 'function') saveDraftTick(); }      // 처음 만든 날로 고정 (85번)
    const [qy, qm, qd] = quoteDate.split('-').map(Number), d = new Date(qy, qm - 1, qd);
    const validDays = quoteValidOverride === null ? loadQuoteValidDays() : quoteValidOverride, until = new Date(qy, qm - 1, qd + validDays);
    return {
        validText: validDays > 0 ? `${until.getMonth() + 1}월 ${until.getDate()}일까지 유효` : '',
        recipient: custName ? `${custName} 고객님` : '고객님',      // 318번: '귀하'는 공문서 말투 //      // 고객 이름·날짜는 견적서 머리글에만 (74번)
        date: localYmd(d).replace(/-/g, '.'),      // 2026.10.31 (날짜 글자는 localYmd 한 곳, 130-1번)
        rooms: rooms.map(r => {
            const items = r.curtains.map(c => {
                const calc = c.calc || {};
                const opts = [];
                const oneTxt = Pricing.onePanelText ? Pricing.onePanelText(c, calc, Pricing.pickFabric(FABRIC_DB, c.fabricId)) : '';
                if (oneTxt) opts.push(oneTxt);      // 396번: 한 장이면 '1장 · ○폭 · 왼쪽/오른쪽으로 모음', 양쪽은 지금처럼
                const curOn = c.presetType !== 'blind' && c.presetType !== 'panel';      // 451번(AI 할 일 #317 3번 · #316 2번): 커튼 줄은 모두 같은 모양 — 폭 수 · 주름
                if (curOn && !oneTxt && calc.numWidths > 0 && calc.calcType !== 'hebe') opts.push(`${calc.numWidths}폭`);
                if (curOn) opts.push(c.pleatType === '평주름' ? '일반 주름' : '나비 주름');      // 370번: 고른 주름(나비가 기본이라 일반만 적음)
                if (Pricing.shapeOn(c, FABRIC_DB)) opts.push('형상기억 포함');      // 158번 · 248번
                if (c.leadBand) opts.push('리드밴드');
                if (c.hotelFit) opts.push('리담 핏(기본보다 한 폭 더)');      // 158번 · 230번: 리담 핏
                if (typeof woodOptList === 'function') opts.push(...woodOptList(c));      // 241번: 리본끈 · 35mm 슬랫
                const sampleOnly = !!(typeof sampleBlindFabric === 'function' && sampleBlindFabric(c.fabricId));
                return {
                    label: c.label, kind: ticketKindLabel(c), meta: opts.join(' · '),      // 원단 이름 옆 작은 글자: 추가한 옵션만 (책자 이름은 넣지 않음)
                    name: ticketPlainName(c, calc), tone: ticketToneWord(r, c),      // 이유 장·우리 집 색: 색 이름 · 재질 + 벽·바닥과 톤 관계 (61번)
                    bookName: ticketEstName(c, calc), bookShort: ticketEstShort(c, calc), bookSub: ticketEstSub(c),      // 318번: bookShort = 종류 칸 옆 짧은 이름(견적서 그림 · 최종 제안 표), bookName = 짧은 이름이 없을 때 //      // 견적서(그림·최종 제안 표·카톡 글): 큰 이름 = 색·종류 "베이지 콤비 블라인드", 작은 줄 = 리담 번호 "C014-2" (208번 · 223번)
                    fill: fabricColorFill(c.fabricId, c.colorName), opts, price: calc.curtainSubtotal || 0, sampleOnly: sampleOnly || !!calc.noFabric, sampleBlind: sampleOnly,      // 원단 없는 품목은 금액을 숨김 (126번) · 176번: sampleBlind = 실물 견본 품목(금액 칸에 "견본 확인 후")
                    reason: ticketItemReason(r, c), fabricId: c.fabricId || '', colorName: c.colorName || '',
                    size: ticketSizeText(c, calc, r),      // 제작 크기 (넓이 × 높이) · 216번: 블라인드는 장·손잡이까지 · 736번: 커튼은 공간 크기(공간 r을 넘김)
                    photoKey: (c.fabricId || '') + '__' + (c.colorName || ''),
                    kindKey: c.presetType || '', colorDesc: custColorName(c.fabricId, c.colorName),      // 182번
                    keep: ticketKeepWord(r, c),      // 원단을 고른 이유 카드용
                    pickDir: c.pickDir || null, toneStep: Number(c.toneStep) || 0, seatKey: c.seatKey || null, pickVia: c.pickVia || null      // 칸마다의 잇는 방향 · 한 톤 바꿈 · 바로 고르기 경로 (28·395·501번)
                };
            });
            // 카드용 손님 답: 빛 양은 기본값이 들어 있으니 상담을 거친(diagnosed) 공간만 씀
            const ans = { privacy: r.privacy || null, block: r.lightBlock || null, light: r.diagnosed ? (r.lightLevel || null) : null };
            // 잰 벽·바닥 색 (32번): 이유 카드 공간 줄 아래 "■ 벽 라이트 베이지 #D8CEBF · ■ 바닥 허니 오크 #B38A5E". 잰 공간만
            const mc = r.measuredColor || {}, nameOf = window.RoomColor && window.RoomColor.colorName;
            const colors = ['wall', 'floor'].filter(k => mc[k] && /^#[0-9a-f]{6}$/i.test(mc[k].hex || '') && nameOf)
                .map(k => ({ k: k === 'wall' ? '벽' : '바닥', hex: mc[k].hex.toUpperCase(), name: (k === 'wall' ? proNameOf(mc[k]) : '') || (nameOf(k, mc[k]) || {}).name || '' }));
            // 잇는 색은 넣지 않음 (사장님 10-16: 최종 제안에서는 고른 원단 자체가 잇는 색)
            // 속지만 + 바깥 시선이 신경 쓰이는 공간(33번) 또는 질문 없이 바로 고른 속커튼 단독 공간(501번): 이유 카드 공간 아래 밤 안내 한 줄
            const isDirectRoom = !r.diagnosed && (r.pickVia === 'direct' || (r.curtains || []).some(c => c && c.pickVia === 'direct'));
            const night = ((r.privacy === 'high' || r.privacy === 'some') || isDirectRoom) && r.curtains.length > 0 && r.curtains.every(c => c.presetType === 'sheer');
            const sampleOnly = items.length > 0 && items.every(i => i.sampleOnly);
            // raw: 이유 문장(35번)이 쓰는 공간 값(잰 색 Lab·창 방향·공간 종류·속지 느낌) · opp: 같은 이름 공간과 방향이 반대인 맞은편 창
            return { name: r.name, total: items.reduce((a, i) => a + i.price, 0), sampleOnly, items, summary: '', diagnosed: !!r.diagnosed, pickVia: r.pickVia || null, ans, linkDir: r.linkDir || null, colors, night,
                raw: r, opp: oppositeRoomOf(r, rooms) };      // 공간 설명 줄은 뺌 (제안서가 길어져서)
        }),
        install: globalInstallFee,
        total: document.getElementById('totalGrandPrice').textContent,
        // 132번: 부가세 줄 — 일반 판매가는 "포함", 세금계산서는 더한 10% 금액 (직원 화면에서 고른 대로, 11-01 사장님)
        vatText: globalVatOption === 'business' ? `${(document.getElementById('resGrandVat') || {}).textContent || '0'}원` : '포함',
        vatLabel: globalVatOption === 'business' ? '부가세 (10%)' : '부가세',
        note: [loadTicketNote(), ...autoQuoteNotes(rooms)].filter(Boolean).join('\n'),      // 직원이 적은 안내 + 해당 품목 안내 (87번)
        pay: loadTicketText('pay'), custom: loadTicketText('custom'), supplier: loadTicketText('supplier'),
        promise: '', depositText: '',      // 159번: 리담의 약속 (한 줄에 하나) · 230번: ticketData()가 견적에 맞게 채움
        photos: {}
    };
}

// 견적서 디자인 = 문서 한 장: Re.dam · "견적서" 제목 · 받는 분 · 날짜 → 품목 표(품목 / 크기 / 금액, 공간별 묶음) → 시공비 → 합계 → 안내 문구
// 고객 화면 "최종 제안"이 이 이미지를 종이 한 장처럼 그대로 보여 줌. 톤은 고객 화면과 같음(명조 글자, 굵은 선·가는 선, 각진 원단 칸. 둥근 카드·알약 태그 없음)
// slim: 앞장에 "원단을 고른 이유" 카드가 있으면 품목마다 한 줄(종류 · 이름 · 옵션 · 크기 · 금액). 추천 이유는 카드에 있으니 뺌
function drawTicket(ctx, data, W, slim) {
    const SERIF = '"Noto Serif KR","Nanum Myeongjo",Batang,serif';
    const SANS = 'Pretendard,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
    const DARK = '#2a2723', MUTED = '#66615b', SOFT = '#66615b', LINE = '#dfdbd4';
    const PAD = TICKET_PAD, CX = PAD, CW = W - PAD * 2, RX = W - PAD;
    const HEAD_Y = TICKET_HEAD_Y;                   // 표 머리(굵은 선) 높이
    const START_Y = HEAD_Y + 56;                    // 첫 공간이 시작되는 높이 (표 머리 아래)
    const SW_W = slim ? 36 : 56, SW_H = slim ? 46 : 70;      // 원단 칸 (세로로 긴 네모)
    const KIND_W = 100;                             // slim: 종류 이름표 칸 폭 ("블라인드" 넉 자가 이름과 겹치지 않게, 80번)
    const NAME_Y = slim ? 40 : 74, NAME_LH = slim ? 34 : 38, NAME_PX = PAPER_F3;      // 원단 이름 글줄 (품목 윗선에서 첫 줄까지 · 줄 간격 · 글자 크기 — 앞장들과 위계 통일, 39번)
    const SIZE_R = RX - 190, SIZE_W = 170;          // "크기" 칸: 오른쪽 끝 위치와 폭 (그 오른쪽 190은 "금액" 칸)
    const setFont = (weight, size, family) => { ctx.font = `${weight} ${size}px ${family}`; };
    const canSpace = 'letterSpacing' in ctx;
    const spacing = v => { if (canSpace) ctx.letterSpacing = v; };
    const hline = (x1, x2, y, color, lw) => { ctx.strokeStyle = color; ctx.lineWidth = lw || 2; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
    const wrap = (text, maxW) => {
        const lines = []; let cur = '';
        for (const word of String(text).split(' ')) {
            const test = cur ? cur + ' ' + word : word;
            if (ctx.measureText(test).width <= maxW) { cur = test; continue; }
            if (cur) lines.push(cur);
            cur = '';
            if (ctx.measureText(word).width <= maxW) { cur = word; continue; }
            let chunk = '';
            for (const ch of word) { if (ctx.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; } else chunk += ch; }
            cur = chunk;
        }
        if (cur) lines.push(cur);
        return lines;
    };
    const text = (str, x, y, align, color) => { ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(str, x, y); };
    // 글자 사이를 띄운 작은 이름표. 오른쪽 맞춤이면 마지막 글자 뒤 간격만큼 밀려 보이므로 그만큼 당겨 줌
    const label = (str, x, y, align, gap) => {
        spacing(gap + 'px');
        text(str, x + ((align === 'right' && canSpace) ? gap : 0), y, align, SOFT);
        spacing('0px');
    };
    const won = n => `${n.toLocaleString()}원`;

    // 머리글 + 표 머리 (페이지마다 같은 모양 — 볼드 없이 400 명조로 단정하게, 39번)
    function hdr() {
        // 로고: 336번(결정 #531 · #535) 견적서 장은 약속하는 자리라 한글 단독 리.담(점만 흙빛), 아래 끝을 옛 영문 로고 밑선(112)에 맞춤
        //  ('원단을 고른 이유' 장 drawWhy는 느끼는 자리라 영문 Re.dam 그대로)
        if (typeof drawRedamLogoKr === 'function') drawRedamLogoKr(ctx, CX, 112, PAPER_F1 * 0.7, DARK, '#d6a466', 'left');
        else drawRedamLogo(ctx, CX, 112, PAPER_F1, DARK, '#d6a466', 'left');
        setFont(400, PAPER_F2, SERIF);
        if (canSpace) { spacing('5px'); text('견적서', RX + 5, 108, 'right', DARK); spacing('0px'); }
        else text('견적서', RX, 108, 'right', DARK);
        setFont(400, PAPER_F3, SERIF); text(data.recipient, CX, 154, 'left', MUTED);
        setFont(400, PAPER_F4, SANS); label(data.date + (data.validText ? '  ·  ' + data.validText : ''), RX, 154, 'right', 2);
        hline(CX, RX, HEAD_Y, DARK, 1);
        setFont(400, PAPER_F4, SANS);
        label('품목', CX, HEAD_Y + 36, 'left', 3);
        label('금액', RX, HEAD_Y + 36, 'right', 3);
    }

    // 공간 한 묶음의 크기를 미리 계산
    function layoutRoom(room) {
        const px = CX, iw = CW;
        const tx = px + SW_W + (slim ? 20 : 24);
        const nx = slim ? tx + KIND_W : tx;              // 원단 이름이 시작되는 곳 (slim이면 종류 이름표 오른쪽)
        const tw = RX - 150 - nx;      // 원단 이름·옵션·추천 이유가 쓸 수 있는 폭. 크기 칸을 빼고 금액 칸(150)만 남김 — 크기는 이름 아래 작은 줄 (75번)
        const blocks = room.items.map(it => {
            const photo = (data.photos && data.photos[it.photoKey]) || null;
            setFont(400, NAME_PX, SERIF);
            const lines = wrap(it.bookShort || it.bookName || it.name || '', tw);      // 318번: 종류 이름표가 옆에 있어 짧은 이름 //      // 책자 원단 이름 + 색 번호, 예) 블랑 1번 (75번)
            const lastW = ctx.measureText(lines[lines.length - 1] || '').width;
            setFont(400, PAPER_F4, SANS);
            // 옵션은 이름 옆에 작게. 자리가 모자라면 다음 줄로
            const metaInline = false, sub = [it.bookSub, it.size, it.meta].filter(Boolean).join(' · ');      // 208번: 책자 이름·번호가 작은 줄 맨 앞
            const metaLines = sub ? wrap(sub.split(' · ').map(p => p.replace(/ /g, ' ')).join(' · '), tw) : [];      // 215번: 옵션 한 덩이("호텔핏(기본보다 한 폭 더)")는 한 줄에 — 끊김은 " · " 자리에서만
            const rlines = (it.reason && !slim) ? wrap(it.reason, tw) : [];
            const nameEnd = NAME_Y + (lines.length - 1) * NAME_LH;
            const textEnd = nameEnd + metaLines.length * 32 + rlines.length * 32;
            const h = slim ? Math.max(textEnd + 18, 10 + SW_H + 10) : Math.max(textEnd + 24, 12 + SW_H + 14);
            return { it, photo, lines, lastW, metaInline, metaLines, rlines, h };
        });
        const headH = slim ? 62 : 72;
        const cardH = headH + blocks.reduce((a, b) => a + b.h, 0) + 10;
        return { room, px, iw, tx, nx, blocks, headH, cardH };
    }
    // 공간 한 묶음을 y 위치에 그림: 위 가는 선 → 공간 이름·소계 → 품목(원단 칸 · 종류 · 이름·옵션 · 크기 · 금액)
    function drawRoom(L, y) {
        const { room, px, iw, tx, nx, blocks, headH } = L;
        hline(px, px + iw, y, LINE, 0.6);
        setFont(400, PAPER_F2, SERIF); text(room.name, px, y + (slim ? 46 : 50), 'left', DARK);
        if (!room.sampleOnly && room.items.filter(i => !i.sampleOnly).length !== 1) { setFont(400, PAPER_F3, SERIF); text(won(room.total), px + iw, y + (slim ? 46 : 50), 'right', DARK); }      // 454번(12-12 사장님): 금액이 붙은 품목이 하나뿐인 공간은 소계를 안 그림 — 그 품목 금액과 같은 숫자가 되풀이됨
        let by = y + headH;
        blocks.forEach(b => {
            // 원단 칸: 사진이 있으면 가운데를 잘라 넣고, 없으면 톤 색으로 채움
            const swY = by + (slim ? 10 : 12);
            if (b.it.sampleBlind) paperHatch(ctx, px, swY, SW_W, SW_H);      // 211번: 실물 견본은 빗금
            else { ctx.fillStyle = b.it.fill || '#d9cdbb'; ctx.fillRect(px, swY, SW_W, SW_H); }
            if (b.photo) {
                const sw = b.photo.naturalWidth, sh = b.photo.naturalHeight;
                const k = Math.max(SW_W / sw, SW_H / sh), cw = SW_W / k, ch = SW_H / k;
                ctx.drawImage(b.photo, (sw - cw) / 2, (sh - ch) / 2, cw, ch, px, swY, SW_W, SW_H);
            }
            setFont(400, PAPER_F4, SANS); label(ticketKindSay(b.it.kind), tx, slim ? by + NAME_Y : by + 36, 'left', 3);
            setFont(400, NAME_PX, SERIF);
            b.lines.forEach((ln, li) => text(ln, nx, by + NAME_Y + li * NAME_LH, 'left', DARK));
            let ty = by + NAME_Y + (b.lines.length - 1) * NAME_LH;
            if (!b.it.sampleOnly) { setFont(400, PAPER_F3, SERIF); text(won(b.it.price), px + iw, by + NAME_Y, 'right', DARK); }
            else if (b.it.sampleBlind) { setFont(400, PAPER_F4, SANS); text('샘플 확인 후', px + iw, by + NAME_Y, 'right', MUTED); }      // 176번
            setFont(400, PAPER_F4, SANS);
            if (b.metaInline) text(b.it.meta, nx + b.lastW + 14, ty, 'left', MUTED);
            b.metaLines.forEach(ln => { ty += 32; text(ln, nx, ty, 'left', MUTED); });
            b.rlines.forEach(ln => { ty += 32; text(ln, nx, ty, 'left', SOFT); });
            by += b.h;
        });
    }
    // 맨 아래 구역: 시공비 → 합계 금액 → 안내 줄들(왼쪽 작은 이름표 + 오른쪽 글: 안내 / 결제 조건 / 맞춤 제작 안내) → 가는 선 → 공급자 정보
    // 결제 조건·맞춤 제작 안내·공급자 정보는 직원 화면에서 적은 글(여러 줄). 비어 있으면 그 줄은 그리지 않음
    const INFO_X = CX + 190, INFO_W = RX - INFO_X, INFO_LH = 32, INFO_GAP = 14;
    const paras = (str, maxW) => {
        const out = [];
        String(str || '').split(/\r?\n/).forEach(p => { const t = p.trim(); if (t) wrap(t, maxW).forEach(l => out.push(l)); });
        return out;
    };
    function layoutFooter() {
        setFont(400, PAPER_F4, SANS);
        const rows = [
            { label: '리담의 약속', lines: paras(data.promise, INFO_W) },      // 159번: 합계 바로 아래 첫 줄
            { label: '남은 진행 안내', lines: paras(data.nextStep, INFO_W) },      // 395번(결정 #647)
            { label: '안내', lines: paras(data.note, INFO_W) },
            { label: '결제 조건', lines: paras(data.pay, INFO_W) },
            { label: '맞춤 제작 안내', lines: paras(data.custom, INFO_W) }
        ].filter(r => r.lines.length);
        const sup = paras(data.supplier, INFO_W);
        const rowH = n => n * INFO_LH + INFO_GAP;
        const h = (data.install > 0 ? 76 : 0) + (data.vatText ? (data.install > 0 ? 52 : 76) : 0) + 96 + 54 + (/실물 (견본|샘플)/.test(data.totalLabel || '') ? 40 : 0) + (data.depositText ? 56 : 0) + rows.reduce((a, r) => a + rowH(r.lines.length), 0)      // 230번: 계약금 줄
            + (sup.length ? 30 + rowH(sup.length) : 0) + 56;
        return { rows, sup, h };
    }
    function drawFooter(F, y) {
        if (data.install > 0) {
            hline(CX, RX, y, LINE, 0.6);
            setFont(400, PAPER_F3, SANS); text('시공비', CX, y + 48, 'left', MUTED);
            setFont(400, PAPER_F3, SERIF); text(won(data.install), RX, y + 48, 'right', DARK);
            y += 76;
        }
        if (data.vatText) {      // 132번: 부가세 줄 (포함 / 10% 금액)
            const first = !(data.install > 0);
            if (first) hline(CX, RX, y, LINE, 0.6);
            const by = y + (first ? 48 : 24);
            setFont(400, PAPER_F3, SANS); text(data.vatLabel || '부가세', CX, by, 'left', MUTED);
            setFont(400, PAPER_F3, SERIF); text(data.vatText, RX, by, 'right', DARK);
            y += first ? 76 : 52;
        }
        hline(CX, RX, y, DARK, 1);
        const longLbl = /실물 (견본|샘플)/.test(data.totalLabel || '');      // 176번: 긴 이름표(실물 견본 품목 제외)는 합계 숫자 위 줄로 — 숫자에 깔리지 않게
        if (longLbl) { setFont(400, PAPER_F4, SANS); label(data.totalLabel, CX, y + 44, 'left', 3); y += 40; }
        y += 96;
        if (!longLbl) { setFont(400, PAPER_F4, SANS); label(data.totalLabel || '합계 금액 (시공비 포함)', CX, y - 6, 'left', 3); }      // 161번
        setFont(400, PAPER_F3, SERIF);
        const wonW = ctx.measureText('원').width;
        text('원', RX, y, 'right', DARK);
        setFont(400, PAPER_F1, SERIF); text(data.total, RX - wonW - 8, y, 'right', DARK);      // 합계 숫자도 볼드 없이 400 명조로 단정하게 (39번)
        y += 54;
        if (data.depositText) { setFont(400, PAPER_F4, SANS); text(data.depositText, RX, y, 'right', MUTED); y += 56; }      // 230번: 합계 바로 아래 오른쪽 작은 줄
        const infoRow = (name, lines, color) => {
            setFont(400, PAPER_F4, SANS); label(name, CX, y, 'left', 3);
            setFont(400, PAPER_F4, SANS);
            lines.forEach((ln, i) => text(ln, INFO_X, y + i * INFO_LH, 'left', color));
            y += lines.length * INFO_LH + INFO_GAP;
        };
        F.rows.forEach(r => infoRow(r.label, r.lines, MUTED));
        if (F.sup.length) {
            hline(CX, RX, y - 18, LINE, 0.6);
            y += 30;
            infoRow('공급자', F.sup, MUTED);
        }
    }
    function pageLabel(i, n, H) {
        if (n < 2) return;
        setFont(400, PAPER_F4, SANS); text(`${i + 1} / ${n}`, W / 2, H - 30, 'center', SOFT);
    }
    return { START_Y, hdr, layoutRoom, drawRoom, layoutFooter, drawFooter, pageLabel };
}

// 견적서는 A4 세로 비율의 "고정 크기" 페이지(1080 x 1527)로 만듭니다.
//  1) 내용이 한 장에 들어가면 그대로,
//  2) 조금 넘치면 글자·간격을 살짝 줄여서(최대 80%까지) 한 장에 맞추고,
//  3) 그래도 안 들어가면 방 카드 단위로 다음 장에 이어 그립니다 (최종 금액은 맨 마지막 장 아래쪽).
const TICKET_W = 1080;
const TICKET_PAGE_H = Math.round(TICKET_W * 1.414);
const TICKET_PAD = 64, TICKET_HEAD_Y = 188;      // 종이 안쪽 여백(인쇄 여백 10mm와 겹치지 않게 줄임)·머리글 굵은 선 높이. 카드와 견적서가 같이 씀
// 화면용 종이 (75번, 10-25 사장님: A4 인쇄는 나중에 따로): 폭 1080 그림에 1.4배로 그려 글자는 80·44·34·30(정보 화면 사다리 40·22·17·15의 2배, 135번)만,
//  장 높이는 내용만큼(쪽 나눔 없음). 탭에서 폭 540으로 보이면 40·22·17·15
const PAPER_K = 1.4, PAPER_W = Math.round(TICKET_W / PAPER_K);
const PAPER_F1 = 80 / PAPER_K, PAPER_F2 = 44 / PAPER_K, PAPER_F3 = 34 / PAPER_K, PAPER_F4 = 30 / PAPER_K;      // 로고·합계 / 장 제목·공간 이름 / 본문 / 작게 — 135번: 화면 사다리 40·22·17·15의 2배
const TICKET_SCALES = [1, 0.95, 0.9, 0.85, 0.8];
function planTicket(data, s, slim) {
    const W = PAPER_W, PAGE_H = 1e6, GAP = slim ? 16 : 34, BOTTOM = 80;      // 쪽 나눔 없음: 장 높이는 내용만큼 (75번)
    const probe = document.createElement('canvas').getContext('2d');
    const T = drawTicket(probe, data, W, slim);
    const layouts = data.rooms.map(r => T.layoutRoom(r)).concat(data.light ? [T.layoutRoom(data.light)] : []).concat(data.move ? [T.layoutRoom(data.move)] : []);      // 131번: 빛 묶음은 맨 뒤 · 241번: 이전설치는 그 뒤
    const F = T.layoutFooter();
    const pages = [];
    let cur = { items: [], y: T.START_Y };
    layouts.forEach(L => {
        if (cur.items.length && cur.y + L.cardH > PAGE_H - BOTTOM) { pages.push(cur); cur = { items: [], y: T.START_Y }; }
        cur.items.push({ L, y: cur.y });
        cur.y += L.cardH + GAP;
    });
    pages.push(cur);
    // 마지막 장에 합계가 안 들어가면 마지막 방을 새 장으로 옮김
    let last = pages[pages.length - 1];
    if (last.y + F.h > PAGE_H && last.items.length > 1) {
        const mv = last.items.pop();
        last.y = mv.y;
        pages.push({ items: [{ L: mv.L, y: T.START_Y }], y: T.START_Y + mv.L.cardH + GAP });
        last = pages[pages.length - 1];
    }
    const fitsOnePage = pages.length === 1 && last.y + F.h <= PAGE_H;
    // 145번: 견적서 기본 공간 = 공간 3개(각 겉지·속지 두 줄)만큼. 품목이 적어도 합계는 이 높이 아래에
    const fakeIt = k => ({ kind: k, kindKey: k === '속지' ? 'sheer' : 'drape', bookName: '베이지 커튼', bookSub: 'C014-2', size: '2,400 × 2,300', price: 0 });      // 208번: 진짜 품목과 같은 모양
    const fakeH = T.layoutRoom({ name: '공간', total: 0, items: [fakeIt('겉지'), fakeIt('속지')] }).cardH;
    const minY = T.START_Y + 3 * (fakeH + GAP);
    return { s, W, PAGE_H, BOTTOM, F, pages, fitsOnePage, minY };
}
// ==============================================================
// 〈원단을 고른 이유〉 카드 (작업목록 24번 → 35번): 제안서 맨 앞장. 가격 없음. 견적서와 한 쌍(머리글·글꼴·선·쪽 표시 같음)
//  공간마다 [공간 이름 · 손님 말(+창 방향) · 벽·바닥 잰 색 · 공간 문장(색 잇기)] → 원단마다 [색 칩 + 코드 · 원단 이름 · 이유 1~3문장 · 회색 안내].
//  손님이 상담에서 실제로 답한 공간(diagnosed)만. 앞 공간과 같은 원단·같은 답이면 "○○과 같은 이유로 골랐습니다." + 새로 생긴 재료만
//  문장은 정해 둔 한 줄이 아니라 재료(손님 말 F · 공간 S · 색 C · 창 방향 D · 맞은편 창 O · 재질 T · 속지/겉지 짝 P · 그대로 K)를 계산해 섞음
//  기준: Claude outputs/기준문서/11_이유_문장표.md (숫자 기준은 모두 처음 값)
// ==============================================================
const WHY_SAY = {      // 손님 말 인용 (156번): 고객 화면 답 버튼 글자 그대로 (concierge.js 2-Base-Block · 2-Base-Privacy). 햇빛 양·속지 느낌은 인용하지 않음
    block: { light: '들어와도 괜찮아요', soft: '적당히 가려 주세요', dark: '완전히 어둡게요' },
    privacy: { open: '괜찮아요', some: '조금 신경 쓰여요', high: '많이 신경 쓰여요' }
};
const WHY_SAY_TOPIC = { privacy: '바깥 시선은', block: '빛은' };      // 무엇에 대한 답인지는 따옴표 밖에 (156번)
const whyQuote = (k, ans) => '“' + WHY_SAY[k][ans[k]] + '”';
function whyJosa(name) {      // "거실과" / "안방과" / "방 2와" 처럼 받침에 따라
    const ch = String(name).slice(-1), code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28 ? '과' : '와';
    return '013678'.includes(ch) ? '과' : '와';
}
// ---- 색 값 (Lab): 색 기운(fam)은 room-color.js colorName과 같은 각도 구분, 채도 C ≥ 4일 때만 "기운 있음" ----
const WHY_FAM_WORD = { pink: '따뜻한 분홍', red: '따뜻한 붉은', yellow: '따뜻한', olive: '차분한 초록', mint: '시원한 청록', blue: '시원한 푸른', lavender: '차분한 보랏' };      // 395번
const WHY_WARM_FAM = ['pink', 'red', 'yellow'];
function whyLabOf(c) {
    if (!c || typeof c.L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return null;
    const C = Math.hypot(c.a, c.b);
    let h = Math.atan2(c.b, c.a) * 180 / Math.PI; if (h < 0) h += 360;
    const fam = C < 4 ? null : (h < 30 || h >= 330) ? 'pink' : h < 62 ? 'red' : h < 110 ? 'yellow' : h < 150 ? 'olive' : h < 215 ? 'mint' : h < 290 ? 'blue' : 'lavender';
    return { L: c.L, a: c.a, b: c.b, C, fam, hex: c.hex || null };
}
// 395번: 색 거리 계산을 CIEDE2000으로 통일 — 정리 2단계(AI 할 일 #274): 색 핵심(color-core.js)이 늘 먼저 불려 단순 거리로 넘어가던 길을 없앰
const whyDE = (p, q) => RedamColor.de2000(p, q);
// 원단 색: 색상 입력표에서 잰 색(색상코드·밝기·붉은기·노란기)만. 코드만 있으면 코드에서 Lab을 셈. 없으면 null (칩·색 문장 없음)
function whyFabricColor(fabricId, colorName) {
    const col = (fabricId && colorName) ? fabricColorOf(fabricId, colorName) : null;
    if (!col) return null;
    const hex = /^#[0-9a-f]{6}$/i.test(col.hex || '') ? col.hex.toUpperCase() : null;
    let L = typeof col.light === 'number' ? col.light : null, a = typeof col.a === 'number' ? col.a : null, b = typeof col.b === 'number' ? col.b : null;
    if ((L == null || a == null || b == null) && hex && window.RoomColor && RoomColor.rgbToLab) {
        const n = parseInt(hex.slice(1), 16), lab = RoomColor.rgbToLab((n >> 16) & 255, (n >> 8) & 255, n & 255);
        if (L == null) L = lab.L;
        if (a == null || b == null) { a = lab.a; b = lab.b; }
    }
    const lab = whyLabOf({ L, a, b, hex });
    return lab || (hex ? { hex } : null);
}
// 공간 한 곳의 재료 (손님 답 · 잰 벽·바닥·가구 · 창 방향 · 맞은편 창 · 포인트 기준, 395번 확장)
function whyRoomCtx(room, roomIdx) {
    const raw = room.raw || {}, mc = raw.measuredColor || {};
    const dir = windowDirOf(raw.windowDir);
    const wall = whyLabOf(mc.wall), floor = whyLabOf(mc.floor);
    const bridge = whyLabOf(mc.bridge) || (wall && floor && typeof seatBridge === 'function' ? whyLabOf(seatBridge(mc)) : null);      // 501번: 직접 고른 공간도 벽·바닥 사이 기준 자동 계산
    const fur = (Array.isArray(mc.furniture) ? mc.furniture : [])
        .filter(fu => fu && fu.stay !== false && typeof fu.L === 'number' && typeof fu.a === 'number' && typeof fu.b === 'number')
        .map(fu => Object.assign({}, fu, { lab: whyLabOf(fu), label: fu.n || fu.label || fu.name || '가구', colName: proNameOf(fu) }));
    const hasSheer = (room.items || []).some(it => it && (it.kindKey === 'sheer' || it.kind === '속지' || it.kind === '속커튼'));
    const isDirect = !room.diagnosed && (room.pickVia === 'direct' || (room.items || []).some(it => it && it.pickVia === 'direct'));
    return {
        room, raw, mc, roomIdx: roomIdx || 0, diagnosed: !!room.diagnosed, isDirect, ans: room.ans, dir, dirText: windowDirText(dir),
        E: dir.includes('E'), W: dir.includes('W'), S: dir.includes('S'), N: dir.includes('N'),
        wall, floor, bridge, fur, hasSheer,
        floorName: floor ? matNameOf('floor', mc.floor) : '', wallName: wall ? matNameOf('wall', mc.wall) : '', floorWood: matWoodLike('floor', mc.floor),      // 벽은 색 사전 이름 (88번), 재료에 따라 나무 이름 (113번)
        bedroom: /^(방|안방|작은방|아이방)/.test(String(raw.roomType || raw.name || '')),      // 151번: 작은방 더함
        living: raw.roomType === '거실' || raw.roomType === 'living' || /거실/.test(String(raw.name || room.name || '')),      // 395번
        light: room.ans.light, privacy: room.ans.privacy, block: room.ans.block, feel: raw.sheerFeel || null,
        pres: (raw.ownTaste !== false && raw.ownPres) ? raw.ownPres : (((typeof houseTaste === 'object' && houseTaste) || {}).pres || null),      // 183·395번(ownTaste=false 누수 차단)
        pointTech: (typeof normPointTech === 'function' ? normPointTech(raw.pointTech) : raw.pointTech) || null,
        pointOpen: raw.pointOpen === 'open' ? 'open' : (raw.pointOpen === 'closed' ? 'closed' : null),
        opp: room.opp || ''
    };
}
function whyPointAxisOf(it, kind, lab, R) {      // 395번: 새 포인트 4축(deep · muted · temp · vivid) 판정
    if (R.pres !== 'point' || (kind !== 'drape' && kind !== 'blind')) return null;
    const rawSk = it && it.seatKey ? (typeof normPointTech === 'function' ? normPointTech(it.seatKey) : it.seatKey) : null;
    if (rawSk && ['deep', 'muted', 'temp', 'vivid'].includes(rawSk)) return rawSk;
    if (R.pointTech && ['deep', 'muted', 'temp', 'vivid'].includes(R.pointTech)) return R.pointTech;
    if (lab && R.mc && R.mc.wall && R.mc.floor && typeof pointAxisMatches === 'function') {
        const ax = pointAxisMatches(R.mc, Object.assign({ isBlind: kind === 'blind' }, lab), R.raw);
        return ['deep', 'muted', 'temp', 'vivid'].find(k => ax[k]) || null;
    }
    return null;
}
function whyFurLinkOf(lab, R) {      // 395번: 유지 가구 색 연결 판정 (CIEDE2000 ≤ 18 또는 같은 유채 계열 Δh ≤ 40°)
    if (!lab || !R || !R.fur || !R.fur.length) return null;
    const cC = lab.C, cH = (Math.atan2(lab.b, lab.a) * 180 / Math.PI + 360) % 360;
    let best = null, bd = Infinity;
    R.fur.forEach(fu => {
        if (!fu.lab) return;
        const de = whyDE(fu.lab, lab);
        const fC = fu.lab.C, fH = (Math.atan2(fu.lab.b, fu.lab.a) * 180 / Math.PI + 360) % 360;
        const dh0 = Math.abs(cH - fH) % 360, dh = dh0 > 180 ? 360 - dh0 : dh0;
        if ((de <= 18 || (cC >= 6 && fC >= 6 && dh <= 40)) && de < bd) { bd = de; best = fu; }
    });
    return best;
}
function whyDirectColorRole(kind, lab, R) {      // 501번(결정 #791 3-1): 질문 없이 바로 고른 원단의 벽·바닥 색 관계 자동 판정
    const out = { link: null, pointAxis: null, directTone: null };
    if (!R || !R.isDirect || !lab) return out;
    if (R.wall && R.floor && typeof colorFirstSeat === 'function') {
        const seat = colorFirstSeat(R.mc, lab, R.raw);
        if (seat && seat.feel === 'point' && ['deep', 'muted', 'temp', 'vivid'].includes(seat.tech) && kind !== 'sheer') {
            out.pointAxis = seat.tech;
            return out;
        }
        if (seat && seat.feel === 'weight' && kind !== 'sheer') {
            out.directTone = 'weight';
            return out;
        }
        if (seat && seat.feel === 'none' && kind !== 'sheer') {
            out.directTone = 'contrast';
            return out;
        }
        const cand = [];
        if (R.wall && whyDE(lab, R.wall) < 8) cand.push(['wall', whyDE(lab, R.wall)]);
        if (R.bridge && whyDE(lab, R.bridge) < 8) cand.push(['bridge', whyDE(lab, R.bridge)]);
        if (R.floor && (whyDE(lab, R.floor) < 10 || (lab.fam && lab.fam === R.floor.fam))) cand.push(['floor', whyDE(lab, R.floor)]);
        cand.sort((a, b) => a[1] - b[1]);
        if (cand.length) { out.link = cand[0][0]; return out; }
        const dL = lab.L - R.wall.L;
        if (dL >= 6) out.directTone = 'bright';
        else if (dL <= -6) out.directTone = 'calm_dark';
        return out;
    }
    if (R.wall && whyDE(lab, R.wall) < 8) out.link = 'wall';
    else if (R.floor && (whyDE(lab, R.floor) < 10 || (lab.fam && lab.fam === R.floor.fam))) out.link = 'floor';
    return out;
}
function whyItemFacts(it, R) {
    const f = Pricing.pickFabric(FABRIC_DB, it.fabricId) || {};
    const kind = it.kindKey === 'sheer' ? 'sheer' : (it.kindKey === 'blind' ? 'blind' : 'drape');
    const col = whyFabricColor(it.fabricId, it.colorName);
    const lab = col && typeof col.L === 'number' ? col : null;
    const baseLink = it.pickDir || R.room.linkDir || null;
    const basePoint = whyPointAxisOf(it, kind, lab, R);
    const dr = (R.isDirect && !baseLink && !basePoint) ? whyDirectColorRole(kind, lab, R) : { link: null, pointAxis: null, directTone: null };
    return { it, f, kind, hex: col && col.hex, lab, link: baseLink || dr.link,
             pointAxis: basePoint || dr.pointAxis, directTone: dr.directTone || null, furLink: whyFurLinkOf(lab, R),
             tex: (f.texture && TEXTURE_LABELS[f.texture]) ? f.texture : null, mat: typeof materialOf === 'function' ? materialOf(f) : null };
}
// ③ 고른 것 (83·395번): 원단별 기능 조각
const WHY_F_FRAG = { F1: '낮에도 밖에서 안이 비치지 않는', F2: '바깥이 형태만 흐릿하게 비치는', F3: '바깥 풍경이 또렷하게 보이는 얇은', F8: '짜임이 촘촘해 안이 잘 비치지 않는', F9: '강한 햇빛에도 밖에서 안이 잘 보이지 않는',
    F4: '빛을 거의 막아 주는', F5: '눈부심만 부드럽게 줄여 주는', F6: '햇빛을 적당히 걸러 주는', F7: '햇빛이 자연스럽게 들어오는' };
// 색 사전 이름 (88번): 벽·원단 색 이름은 제안서 어디서나 색 사전(PRO_COLOR_NAMES) 하나. 바닥은 나무 이름
function proNameOf(c) {
    const p = (c && typeof c.L === 'number' && typeof c.a === 'number' && typeof c.b === 'number') ? proColorName(c.L, c.a, c.b) : null;
    return p ? p.ko : '';
}
// 182번: 손님 화면 원단 색 이름은 어디서나 하나 — 잰 색이 있으면 색 사전 이름(88번), 없으면 사장님이 붙인 색 이름. 원단 카드·공간 화면·제안서가 같이 씀
function custColorName(fabricId, colorName) {
    if (!fabricId || !colorName) return '';
    return proNameOf(whyFabricColor(fabricId, colorName)) || (typeof colorLabelOf === 'function' ? colorLabelOf(fabricId, colorName) : '') || '';
}
// 잰 벽·바닥의 이름 (113번): 나무 이름은 나무 재료일 때만(바닥: 원목·마루·장판 / 벽: 무늬목·목재). 타일·석재·카펫 바닥, 그 밖의 벽은 색 사전 이름
function matWoodLike(part, c) { const k = c && c.mat && c.mat.k; return part === 'floor' ? !(k === 'tile' || k === 'carpet') : k === 'wood'; }
function matNameOf(part, c) {
    const wood = (window.RoomColor && RoomColor.colorName && (RoomColor.colorName(part, c) || {}).name) || '';
    return matWoodLike(part, c) ? wood : (proNameOf(c) || wood);
}
// 두 색의 사전 이름 관계: 'same'(같은 이름) · 'up'(other가 한 톤 밝음) · 'down'(한 톤 짙음) · ''(말할 수 없음). 같은 계열·같은 기운 줄에서 밝기 한 칸 차이만 "한 톤"
function proToneRel(base, other) {
    const p = proColorName(base.L, base.a, base.b), q = proColorName(other.L, other.a, other.b);
    if (!p || !q) return '';
    if (p.ko === q.ko) return 'same';
    if (p.fam !== q.fam || p.a !== q.a || p.b !== q.b) return '';
    const line = PRO_COLOR_NAMES.filter(n => n[5] === p.fam && n[3] === p.a && n[4] === p.b).sort((x, y) => x[2] - y[2]);
    const i = line.findIndex(n => n[0] === p.ko), j = line.findIndex(n => n[0] === q.ko);
    return Math.abs(i - j) === 1 ? (j > i ? 'up' : 'down') : '';
}
const whyRo = name => { const code = String(name).slice(-1).charCodeAt(0), t = code >= 0xAC00 && code <= 0xD7A3 ? (code - 0xAC00) % 28 : 1; return (t === 0 || t === 8) ? '로' : '으로'; };
// ③ 색 잇기·포인트 방향 말 (395번): 불필요한 ' 색' 중복 제거 + 새 포인트 4축(SP1~SP4) 반영 (noRo=true면 조사 없이 관형구로)
function whyColorRel(F, R, noRo) {
    const fn = proNameOf(F.lab), wn = R.wallName;
    if (!fn) return '';
    const fc = fn;      // 395번: '오프 화이트 색 벽 · 오트밀 색으로' 중복 제거
    if (F.pointAxis) {
        const sp = {
            deep: `공간에 깊이감을 주는 짙은 ${fc}`,
            muted: `튀지 않고 차분한 색감의 ${fc}`,
            temp: `공간의 분위기를 바꿔 주는 ${fc}`,
            vivid: `시선이 모이는 또렷한 ${fc}`
        }[F.pointAxis];
        if (sp) return noRo ? sp : sp + whyRo(fc);
    }
    const wp = wn ? wn + ' 벽' : '벽', fp = R.floorName ? R.floorName + ' 바닥' : '바닥';
    let t;
    if (F.directTone === 'weight') t = `${wp}보다 짙어 공간이 차분해지는 ${fc}`;
    else if (F.directTone === 'contrast') t = `벽·바닥과 대비가 살아나는 ${fc}`;
    else if (F.directTone === 'bright') t = `${wp}보다 환한 ${fc}`;
    else if (F.directTone === 'calm_dark') t = `${wp}보다 차분하게 짙은 ${fc}`;
    else if (F.link === 'wall') {
        const rel = R.wall ? (whyDE(F.lab, R.wall) < 3 ? 'same' : proToneRel(R.wall, F.lab)) : '';
        t = rel === 'same' ? `벽과 비슷한 ${fc}` : rel === 'up' ? `${wp}보다 한 톤 밝은 ${fc}` : rel === 'down' ? `${wp}보다 한 톤 짙은 ${fc}` : `${wp}에 맞춘 ${fc}`;
    } else if (F.link === 'bridge') t = `${wp}과 ${fp} 사이의 ${fc}`;
    else t = `${fp}에 맞춘 ${fc}`;
    return noRo ? t : t + whyRo(fc);
}
// S. 색 잇기 또는 포인트 방향이 실제로 맞는 원단만 (S0: 맞지 않으면 조각 없음, 지어내지 않음)
function whyLinkFits(F, R) {
    const c = F.lab, dir = F.link;
    if (!c || (F.kind === 'blind' && !R.isDirect)) return false;
    if (F.pointAxis || F.directTone) return true;      // 395·501번: 포인트 4축 SP1~SP4 · 직접 고른 공간 색 관계
    if (dir === 'wall') return !!R.wall && whyDE(c, R.wall) < 8;
    if (dir === 'bridge') return !!R.bridge && whyDE(c, R.bridge) < 8;
    if (dir === 'floor') return !!R.floor && (whyDE(c, R.floor) < 10 || (!!c.fam && c.fam === R.floor.fam));
    return false;
}
// 원단 한 개의 재료를 순서대로: F(③ 칸 조각) → C(최대 2) → D → O3/T(M2 포함) → P(겉지만). 작은 안내(O1·O2·PO1·G1·L1·M1·F4·A1·C5·F10)는 따로 (36·83·395번)
function whyItemCands(F, R, facts) {
    const list = [], c = F.lab, f = F.f, kind = F.kind, add = (g, id, a, b) => list.push({ g, id, t: [a, b || null] });
    // F. 손님 말 ↔ 기능 (하나만) — ③ 칸 요약 조각 · 501번: 질문 없이 바로 고른 공간은 원단 성질 사실 그대로 채움
    if (kind === 'sheer') {
        const d = DENSITY_LABELS[f.density] ? f.density : null;
        if (R.isDirect) {
            if (d === 'day') add('F', 'F1', WHY_F_FRAG.F1);
            else if (d === 'heavy') add('F', 'F8', WHY_F_FRAG.F8);
            else if (d === 'medium') add('F', 'F2', WHY_F_FRAG.F2);
            else if (d === 'light') add('F', 'F3', WHY_F_FRAG.F3);
        } else {
            if (R.light === 'high' && d === 'day') add('F', 'F9', WHY_F_FRAG.F9);
            else if (R.light === 'low' && (R.privacy === 'high' || R.privacy === 'some') && d === 'heavy') add('F', 'F8', WHY_F_FRAG.F8);
            else if (R.privacy === 'high' && (d === 'day' || d === 'heavy')) add('F', 'F1', WHY_F_FRAG.F1);
            else if (R.privacy === 'some' && (d === 'medium' || d === 'day')) add('F', 'F2', WHY_F_FRAG.F2);
            else if (R.privacy === 'open' && d === 'light') add('F', 'F3', WHY_F_FRAG.F3);
        }
    } else if (kind === 'drape') {
        const b = blackoutLevel(f);
        if (R.isDirect) {
            if (b === 'full') add('F', 'F4', WHY_F_FRAG.F4);
            else if (b === 'life') add('F', 'F5', WHY_F_FRAG.F5);
            else if (b === 'mid') add('F', 'F6', WHY_F_FRAG.F6);
            else if (b === 'none') add('F', 'F7', WHY_F_FRAG.F7);
        } else {
            if (R.block === 'dark' && b === 'full') add('F', 'F4', WHY_F_FRAG.F4);
            else if (R.block === 'soft' && b === 'life') add('F', 'F5', WHY_F_FRAG.F5);
            else if (R.block === 'soft' && (b === 'none' || b === 'mid')) add('F', 'F6', WHY_F_FRAG.F6);
            else if (R.block === 'light' && (b === 'none' || b === 'mid')) add('F', 'F7', WHY_F_FRAG.F7);
        }
    } else if (F.it.keep) {
        // 블라인드: 지금까지의 한 줄(빛 가림 답과 맞는 점)을 "~습니다"로 — 원단 줄에 씀 (83번)
        const k = String(F.it.keep).replace(/[.!?]$/, '');
        add('B', 'FB:' + k, /(다|요)$/.test(k) ? k + '.' : k + '입니다.');
    } else if (R.isDirect && kind === 'blind') {
        // 501번: 질문 없이 바로 고른 블라인드 — 종류 · 암막/투시 사실 문장
        const bk = typeof blindKind === 'function' ? blindKind(f) : null;
        const bl = typeof blindLight === 'function' ? blindLight(f) : null;
        const bSay = bk === 'combi' ? (bl === 'full' ? '두 겹 원단을 조절해 빛과 시선을 맞출 수 있는 암막 콤비 블라인드입니다.' : '두 겹 원단을 조절해 빛과 시선을 원하는 만큼 맞출 수 있는 콤비 블라인드입니다.')
            : bk === 'roll' ? (bl === 'full' ? '창에 깔끔하게 떨어지며 햇빛을 거의 막아 주는 암막 롤스크린입니다.' : (bl === 'see' ? '바깥 풍경은 보이면서 눈부신 햇빛만 걸러 주는 투시형 롤스크린입니다.' : '창에 군더더기 없이 깔끔하게 떨어지는 롤스크린입니다.'))
            : bk === 'wood' ? '자연스러운 나무 질감으로 공간 분위기를 잡아 주는 우드 블라인드입니다.'
            : bk === 'alu' ? '슬림한 날개로 창가가 깔끔해 보이고 습기 관리가 편한 알루미늄 블라인드입니다.'
            : bk === 'print' ? '원하는 무늬로 창가 분위기를 살려 주는 프린트 블라인드입니다.'
            : (bl === 'full' ? '햇빛을 거의 막아 주는 암막 블라인드입니다.' : '');
        if (bSay) add('B', 'FB:direct_' + (bk || 'blind') + '_' + (bl || ''), bSay);
    }
    if (kind === 'blind') {      // 298·395·501번: 블라인드 색 한 장 이유 · 직접 고른 공간 벽/바닥 색 조화 · 가구 연결
        const cpk = window.conciergeCore && window.conciergeCore.colorPick;
        const wl = cpk && cpk.whyLineFor && R.room && R.room.raw ? cpk.whyLineFor(R.room.raw, '블라인드', F.it.fabricId, F.it.colorName) : '';
        if (wl) add('C', 'BW:' + wl, wl);
        else if (R.isDirect && c) {
            if (F.pointAxis) {
                const bt = (R.mc && typeof houseTypeOf === 'function') ? houseTypeOf(R.mc, R.raw).baseTemp : null;
                if (F.pointAxis === 'deep') add('C', 'CP1', '밝은 벽 옆에 짙은 색으로 중심을 잡아, 공간이 차분하고 깊이 있어 보입니다.');
                else if (F.pointAxis === 'muted') add('C', 'CP2', '회색기가 살짝 섞인 차분한 색감이라, 큰 창에 달아도 튀지 않고 오래 편하게 보입니다.');
                else if (F.pointAxis === 'temp') add('C', 'CP3', bt === 'cool' ? '바탕과 다른 온도의 색감이라, 창가 하나로 공간 분위기가 따뜻하게 달라집니다.' : '바탕과 다른 온도의 색감이라, 창가 하나로 공간 분위기가 산뜻하게 달라집니다.');
                else if (F.pointAxis === 'vivid') add('C', 'CP4', '벽·바닥과 뚜렷하게 구분되는 색이라, 공간에 들어서면 창가에 먼저 시선이 갑니다.');
            } else if (R.wall) {
                const deW = whyDE(c, R.wall), dL = c.L - R.wall.L;
                if (deW < 6) add('C', 'C1', '벽과 비슷한 밝기와 색이라, 블라인드를 내려도 벽과 자연스럽게 이어집니다.');
                else if (dL >= 6) add('C', 'C2', '벽보다 밝은 톤이라, 블라인드를 내려도 창 쪽이 답답하지 않고 환해 보입니다.');
                else if (dL <= -6) add('C', 'C4', '벽보다 한 톤 짙은 색이라, 창 쪽이 차분하게 정돈되어 보입니다.');
            }
            if (R.floor && !F.pointAxis) {
                if (c.fam && c.fam === R.floor.fam) add('C', 'C6', `바닥${R.floorName ? ' ' + R.floorName + whyJosa(R.floorName) : '과'} 같은 ${WHY_FAM_WORD[c.fam]} 색 기운이 있어 자연스럽게 어울립니다.`);
                else if (c.C < 3 && R.floor.C >= 6) add('C', 'C7', `색 기운이 거의 없는 차분한 톤이라, ${R.floorWood === false ? '바닥' : '바닥 나무'}색과 부딪히지 않고 잘 어울립니다.`);
            }
        }
        if (F.furLink) {
            const fn = F.furLink.label, fd = (F.furLink.colName ? F.furLink.colName + ' ' : '') + fn;
            add('C', 'CF1', `함께 놓인 ${fd}${whyJosa(fn)} 비슷한 계열이라, 블라인드만 따로 보이지 않고 자연스럽게 어우러집니다.`, `${fn}${whyJosa(fn)} 색 기운이 이어져 공간이 한결 정돈되어 보입니다.`);
        }
        return list;
    }
    // C. 원단 색 ↔ 벽·바닥·가구 (395번: 포인트 4축 CP1~CP4 · 가구 연결 CF1 · ΔE00 < 3 불감대 반영)
    if (!F.it.toneStep && c) {
        if (kind === 'sheer' && c.L >= 88) {
            add('C', 'C8', '밝은 흰색이라, 닫아 두면 햇빛을 받아 커튼 전체가 환하게 보입니다.', '흰빛이 밝아, 닫아 두어도 낮에 창 쪽이 어둡지 않습니다.');
        } else if (F.pointAxis) {
            const bt = (R.mc && typeof houseTypeOf === 'function') ? houseTypeOf(R.mc, R.raw).baseTemp : null;
            if (F.pointAxis === 'deep') add('C', 'CP1', '밝은 벽 옆에 짙은 색으로 중심을 잡아, 공간이 차분하고 깊이 있어 보입니다.', '벽보다 짙은 중성 색감이라, 튀지 않으면서 창가에 중심이 잡힙니다.');
            else if (F.pointAxis === 'muted') add('C', 'CP2', '회색기가 살짝 섞인 차분한 색감이라, 큰 창에 걸어도 튀지 않고 오래 편하게 보입니다.', '채도가 한 톤 차분하게 눌린 색감이라, 넓은 창에서도 부담 없이 오래 보기 좋습니다.');
            else if (F.pointAxis === 'temp') add('C', 'CP3', bt === 'cool' ? '바탕과 다른 온도의 색감이라, 커튼 하나로 공간 분위기가 따뜻하게 달라집니다.' : '바탕과 다른 온도의 색감이라, 커튼 하나로 공간 분위기가 산뜻하게 달라집니다.', bt === 'cool' ? '차분한 바탕에 따뜻한 색감을 더해, 커튼 하나로 공간이 한결 포근해집니다.' : '따뜻한 바탕에 시원한 색감을 더해, 커튼 하나로 공간이 한결 산뜻해집니다.');
            else if (F.pointAxis === 'vivid') add('C', 'CP4', '벽·바닥과 뚜렷하게 구분되는 색이라, 공간에 들어서면 창가에 먼저 시선이 갑니다.', '선명한 색감으로 창가에 포인트를 주어, 공간의 인상이 또렷해집니다.');
        } else if (R.wall) {
            const deW = whyDE(c, R.wall), dL = c.L - R.wall.L;
            if (deW < 3 || deW < 6) add('C', 'C1', '벽과 비슷한 밝기와 색이라, 커튼을 닫아도 벽과 자연스럽게 이어져 공간이 넓어 보입니다.', '벽과 색 차이가 적어, 커튼을 닫아도 창 쪽이 답답하지 않습니다.');
            else if (dL > 15) add('C', 'C3', '벽보다 훨씬 밝은 색이라, 닫아 두어도 창 쪽이 환하게 살아납니다.', '밝은 색이 창가를 환하게 밝혀, 공간이 한결 트여 보입니다.');
            else if (dL >= 6) add('C', 'C2', '벽보다 한 톤 밝은 색이라, 창 쪽이 한결 환해 보입니다.', '벽보다 밝은 톤이라, 커튼을 닫아도 공간이 답답하지 않고 산뜻합니다.');
            else if (dL < -15 && R.pres !== 'calm' && !(kind === 'sheer' && !R.pres)) add('C', 'C5', '벽보다 짙은 색이라, 창가에 먼저 시선이 갑니다.', '벽보다 짙은 색이라, 창가가 벽과 또렷하게 구분되어 보입니다.');      // 183번 · 결정 #471
            else if (dL <= -6) add('C', 'C4', '벽보다 한 톤 짙은 색이라, 창 쪽이 차분하게 정돈되어 보입니다.', '벽보다 조금 어두운 톤이라, 공간 전체가 안정감 있게 보입니다.');
        }
        if (F.furLink && kind === 'drape') {      // 395번: 가구 색 연결(CF1)
            const fn = F.furLink.label, fd = (F.furLink.colName ? F.furLink.colName + ' ' : '') + fn;
            add('C', 'CF1', `함께 놓인 ${fd}${whyJosa(fn)} 비슷한 계열이라, 커튼만 따로 보이지 않고 자연스럽게 어우러집니다.`, `${fn}${whyJosa(fn)} 색 기운이 이어져 공간이 한결 정돈되어 보입니다.`);
        }
        if (R.floor && !F.pointAxis) {
            if (c.fam && c.fam === R.floor.fam) add('C', 'C6', `바닥${R.floorName ? ' ' + R.floorName + whyJosa(R.floorName) : '과'} 같은 ${WHY_FAM_WORD[c.fam]} 색 기운이 있어 자연스럽게 어울립니다.`, `${R.floorWood === false ? '바닥' : '바닥 나무'}색과 같은 계열이라 공간이 어색하지 않게 이어집니다.`);
            else if (c.C < 3 && R.floor.C >= 6) add('C', 'C7', `색 기운이 거의 없는 차분한 톤이라, ${R.floorWood === false ? '바닥' : '바닥 나무'}색과 부딪히지 않고 잘 어울립니다.`, '한쪽으로 치우치지 않은 색이라, 바닥과 함께 두어도 깔끔합니다.');
        }
    }
    // D. 창 방향이 만드는 결과 (방위 이름은 ② 칸에만). 하나만. D7~D9는 북쪽만 든 창에서만 (83번) · D0(180·395번)은 북쪽이 든 창 모두
    const lifeFull = kind === 'drape' && ['life', 'full'].includes(blackoutLevel(f));
    const warm = !!(c && c.fam && WHY_WARM_FAM.includes(c.fam));
    const nOnly = R.N && !R.E && !R.W;
    const D = [
        [R.N && kind === 'drape' && typeof isCoolGray === 'function' && isCoolGray(c), 'D0', '북쪽 창은 푸른빛이 돌아, 낮에는 이 색이 조금 더 차갑고 짙게 보일 수 있습니다. 창가 자연광에서 실물 샘플을 함께 확인해 두시면 좋습니다.'],      // 180·395번: 미래형 시제 오류 수정
        [R.E && R.bedroom && lifeFull, 'D1', '이른 아침 햇빛을 막아, 눈부심 때문에 일찍 잠이 깨는 일을 줄여 줍니다.'],
        [R.W && lifeFull, 'D5', '낮게 드는 오후 햇빛의 눈부심과 열기가 줄어듭니다.'],
        [R.E && kind === 'sheer', 'D2', '아침에는 속커튼만 닫아도 공간이 밝습니다.'],
        [R.S && !R.E && !R.W && kind === 'sheer', 'D6', '한낮의 강한 햇빛도 속커튼을 닫아 두면 눈부심 없이 부드럽게 들어옵니다.'],
        [R.W && warm && c.C >= 6, 'D3', '오후 햇빛이 노란빛을 띠어, 이 색이 조금 더 따뜻하게 보입니다.'],
        [R.W && c && c.C < 4, 'D4', '색 기운이 적은 톤이라, 오후의 노란 햇빛 아래에서도 색이 크게 달라 보이지 않습니다.'],
        [nOnly && warm, 'D7', '차갑게 도는 북쪽 빛 아래에서도, 따뜻한 색 기운이 있어 공간이 포근해 보입니다.'],
        [nOnly && c && c.C < 4 && c.L >= 75, 'D8', '하루 내내 밝기가 비슷해, 이 색이 시간마다 크게 달라 보이지 않습니다.'],
        [nOnly && kind === 'sheer' && c && c.L >= 85, 'D9', '해가 적게 드는 창이라, 들어오는 빛을 덜 가립니다.']
    ].find(x => x[0]);
    if (D) add('D', D[1], D[2]);
    // O3 · T. 재질 (395번: M2 린넨룩 장점을 작은 안내에서 이곳으로 승격)
    const feelMatch = kind === 'sheer' && ((R.feel === 'textured' && F.tex === 'natural') || (R.feel === 'cozy' && F.tex === 'cozy') || (R.feel === 'linen' && F.mat === 'linen'));      // 191번: 린넨
    if (F.tex === 'natural' && R.opp) add('T', 'O3', '반대쪽 창에서 든 빛이 커튼 앞면을 비춰, 낮에도 짜임이 잘 보입니다.');
    if (feelMatch) add('T', 'T4', `말씀하신 ${R.feel === 'cozy' ? '도톰하고 포근한' : (R.feel === 'linen' ? '린넨 특유의 자연스러운' : '짜임이 보이는')} 질감에 맞춘 원단입니다.`);
    if (F.tex === 'natural' && !R.opp && (R.E || R.W || R.light === 'high')) add('T', 'T1', '짜임이 있는 원단이라, 비스듬히 드는 햇빛에 질감이 잘 보입니다.');
    else if (F.tex === 'cozy') add('T', 'T2', '도톰하고 부드러운 질감이라, 걸어 두었을 때 공간이 포근해 보입니다.');
    else if (F.tex === 'smooth' && kind === 'sheer' && R.feel === 'smooth') add('T', 'T3', '매끈해서 주름이 곧고 깔끔하게 떨어집니다.');
    else if (R.isDirect && F.tex === 'natural') add('T', 'T1d', '짜임이 살아 있는 원단이라 창가에 자연스러운 질감이 드러납니다.');      // 501번: 직접 고른 원단 질감 사실
    else if (R.isDirect && F.tex === 'smooth') add('T', 'T3d', '표면이 매끈해 주름이 곧고 깔끔하게 떨어집니다.');
    if (R.isDirect && F.mat === 'linen') add('T', 'T5d', '천연 린넨 원단이라 특유의 자연스러운 질감이 살아납니다.');
    if (F.mat === 'linenlook') add('T', 'M2', '린넨 느낌을 낸 원단이라, 자연스러운 질감은 살리면서 구김이 적고 관리가 쉽습니다.', '린넨 특유의 분위기는 살리면서 구김이 적어 일상 관리가 편합니다.');      // 395번: M2 버그 수정(장점은 원단 줄로)
    // 501번: 벽·바닥 색과 방향을 아직 모르는 직접 고른 원단도 성질 사실 1문장은 남김(빈 카드 방지)
    if (R.isDirect && !list.some(x => x.g !== 'F')) {
        if (kind === 'drape') {
            const b = blackoutLevel(f);
            const fd = b === 'full' ? '빛을 거의 막아 주는 완전 암막 원단입니다.'
                : b === 'life' ? '눈부심만 부드럽게 줄여 주는 생활 암막 원단입니다.'
                : b === 'mid' ? '햇빛을 적당히 걸러 주는 원단입니다.'
                : b === 'none' ? '햇빛이 자연스럽게 들어오는 원단입니다.' : '';
            if (fd) add('T', 'FD:' + b, fd);
        } else if (kind === 'sheer') {
            const d = f.density;
            const fs = d === 'day' ? '낮에도 밖에서 안이 비치지 않는 속커튼입니다.'
                : d === 'heavy' ? '짜임이 촘촘해 안이 잘 비치지 않는 속커튼입니다.'
                : d === 'medium' ? '바깥이 형태만 흐릿하게 비치는 속커튼입니다.'
                : d === 'light' ? '바깥 풍경이 또렷하게 보이는 얇은 속커튼입니다.' : '';
            if (fs) add('T', 'FS:' + d, fs);
        }
    }
    // P. 속지 ↔ 겉지 짝 (겉지 줄에만 · 395번: P2 일반/닫아 두는 포인트/열어 두는 포인트 3분기)
    const sh = kind === 'drape' && c && facts.find(x => x.kind === 'sheer' && x.lab);
    if (sh) {
        const s = sh.lab, cd = F.it.colorDesc ? F.it.colorDesc + ' ' : '';
        if (s.fam && s.fam === c.fam && c.L <= s.L - 10) add('P', 'P1', '속커튼과 같은 계열의 한 톤 짙은 색이라, 함께 닫아도 자연스럽게 이어집니다.');
        else if (s.C < 3 && s.L >= 88 && (c.C >= 4 || F.pointAxis)) {
            if (F.pointAxis && R.pointOpen === 'open') add('P', 'P2', `평소에는 양옆으로 열어 두고 밝은 속커튼과 함께 포인트로 쓰시다가, 필요할 때만 ${cd}겉커튼을 닫아 쓰실 수 있습니다.`);
            else if (F.pointAxis) add('P', 'P2', `낮에는 밝은 속커튼으로 넓게 쓰고, 밤에만 ${cd}겉커튼을 닫아 공간 분위기를 바꿀 수 있습니다.`);
            else add('P', 'P2', `낮에는 밝은 속커튼으로 넓고 환하게 쓰고, 밤에는 ${cd}겉커튼으로 아늑하게 쓰실 수 있습니다.`);
        }
        else if (whyDE(s, c) < 5) add('P', 'P3', '속커튼과 색이 거의 같아, 겹쳐 닫아도 깔끔합니다.');
    }
    return list;
}
// 작은 안내 (36·83·395번 · 결정 #646 · #649): 기본 1줄, 포인트 원단만 최대 2줄 허용. M2 린넨룩 버그 제거
function whyItemNote(F, R, cands) {
    const notes = [], isPoint = !!(F.pointAxis && (F.kind === 'drape' || F.kind === 'blind')), maxN = isPoint ? 2 : 1;
    const push = txt => { if (txt && notes.length < maxN && !notes.includes(txt)) notes.push(txt); };
    if (R.opp) {
        if (F.kind === 'sheer' && (R.privacy === 'some' || R.privacy === 'high')) push('반대쪽 창으로 빛이 들어 실내가 바깥보다 밝은 낮에는, 밖에서 안이 조금 비쳐 보일 수 있습니다. 신경 쓰이시면 겉커튼을 살짝 닫아 두시면 됩니다.');
        if (F.kind === 'drape' && R.block === 'dark') push('반대쪽 창에서도 빛이 들어오므로, 그쪽 창까지 함께 가려야 실내가 완전히 어두워집니다.');
    }
    if (F.kind === 'sheer' && R.room && R.room.night) return notes.join('\n');      // 속지 단독 밤 안내가 있는 공간은 중복 방지
    const ids = (cands || []).map(x => x.id);
    const cMax = (typeof POINT_CFG !== 'undefined' && POINT_CFG.vividCMax) || 38;
    const hasHighChroma = isPoint && F.kind === 'drape' && R.pointOpen === 'open' && F.lab && F.lab.C > cMax;
    if (hasHighChroma) push('양옆으로 열어 두는 기준이라, 커튼을 다 닫아 두시면 색이 꽤 또렷하게 보일 수 있습니다.');      // 395번(결정 #646)
    const isSoloLivingDark = F.kind === 'drape' && R.living && !R.hasSheer && F.lab && (F.lab.L < 42 || isPoint);
    if (isSoloLivingDark && !hasHighChroma) {
        push((isPoint && R.pointOpen === 'open')
            ? '양옆으로 열어 두는 기준이라 평소엔 부담이 적지만, 밝은 속커튼을 함께 두시면 닫았을 때도 공간이 한결 편합니다.'
            : '거실 큰 창에 짙거나 또렷한 겉커튼만 단독으로 달면 다 닫았을 때 공간이 좁아 보일 수 있습니다. 밝은 속커튼을 함께 두시면 낮에는 넓고 환하게 쓰실 수 있습니다.');      // 395번(G1)
    }
    if ((F.kind === 'drape' || F.kind === 'blind') && F.lab && F.lab.b < -2) {
        push('저녁 노란 조명 아래에서는 푸른 기운이 줄어들고 색이 조금 어둡거나 차분하게 보일 수 있어, 집 조명 아래에서 실물을 함께 확인하시는 것이 좋습니다.');      // 395번(L1)
    }
    if (F.mat === 'linen') push('천연 린넨 특성상 자연스러운 구김이 생기고, 물세탁 시 조금 줄어들 수 있습니다.');      // M1
    if (ids.includes('F4')) push('완전 암막 원단이라도 커튼 옆과 위 틈으로 빛이 조금 새어 들어올 수 있습니다.');      // F4
    if (isPoint && !F.furLink && ['muted', 'temp', 'vivid'].includes(F.pointAxis)) {
        push('쿠션이나 러그처럼 집 안 한두 곳에 비슷한 색을 함께 두시면, 창가만 따로 보이지 않고 공간이 자연스럽게 어우러집니다.');      // 395번(A1)
    }
    if (ids.includes('C5') && !(F.it.toneStep < 0) && !isSoloLivingDark && !hasHighChroma) {
        push('다 닫으면 공간이 조금 답답해 보일 수 있어, 한 톤 밝은 색도 같이 보실 수 있습니다.');      // 결정 #471
    }
    if (F.kind === 'drape' && ['none', 'mid', 'life'].includes(blackoutLevel(F.f))) {
        push('강한 햇빛이 뒤에서 비치면 원단 색이 평소보다 조금 옅고 밝게 보일 수 있습니다.');      // F10
    }
    return notes.join('\n');
}
// ① 들은 말 (83번, 문장표 2장): 실제로 원단 고르는 데 쓰인 답만, 최대 2개 · 501번: 질문 없이 바로 고른 공간은 지어내지 않고 비움
function whyHeardOf(R, all) {
    if (!R || !R.diagnosed) return '';
    const ids = all.map(x => x.id);
    const has = list => list.some(id => ids.includes(id));
    const q = [];
    if (has(['F1', 'F2', 'F3', 'F8']) && WHY_SAY.privacy[R.privacy]) q.push(WHY_SAY_TOPIC.privacy + ' “' + WHY_SAY.privacy[R.privacy] + '”');
    if ((has(['F4', 'F5', 'F6', 'F7']) || ids.some(id => String(id).startsWith('FB:'))) && WHY_SAY.block[R.block]) q.push(WHY_SAY_TOPIC.block + ' “' + WHY_SAY.block[R.block] + '”');
    const pick = q.slice(0, 2);
    return pick.length ? pick.join(', ') + '라고 말씀하셨습니다.' : '';
}
// ③ 고른 것 문장 (83·395번 · 결정 #647): 공간 전체 방향 한 문장으로 중복 덜어 내기, 세부 이유는 원단 카드에 집중
function whyChoseOf(facts, candsList, R, heard) {
    const verb = (R.roomIdx % 2 === 1) ? '맞췄습니다.' : '골랐습니다.';
    const shIdx = facts.findIndex(F => F.kind === 'sheer');
    const drIdx = facts.findIndex(F => F.kind === 'drape');
    const fragOf = idx => { const f = idx >= 0 && candsList[idx] ? candsList[idx].find(x => x.g === 'F') : null; return f ? f.t[0] : ''; };
    const relOf = (idx, noRo) => (idx >= 0 && whyLinkFits(facts[idx], R)) ? whyColorRel(facts[idx], R, noRo) : '';
    const out = [];
    if (shIdx >= 0 && drIdx >= 0) {
        const shF = fragOf(shIdx), drF = fragOf(drIdx), drRelPlain = relOf(drIdx, true), drRel = relOf(drIdx, false);
        const isOpenPt = !!(facts[drIdx].pointAxis && R.pointOpen === 'open');
        if (isOpenPt && drRel) {
            const left = shF ? `${shF} 속커튼에` : '밝은 속커튼에';
            out.push(`${left}, 평소 열어 두고 쓰는 겉커튼은 ${drRel} ${verb}`);
        } else {
            const left = shF ? `${shF} 속커튼과` : '밝은 속커튼과';
            const right = drRelPlain ? `${drRelPlain} 겉커튼으로 공간 전체를 ${verb}`
                : drF ? `${drF} 겉커튼으로 공간 전체를 ${verb}` : '';
            if (right) out.push(`${left}, ${right}`);
            else if (shF) out.push(`속커튼은 ${shF} 원단으로 ${verb}`);
        }
    } else if (drIdx >= 0) {
        const drF = fragOf(drIdx), drRel = relOf(drIdx, false);
        const drHead = (facts[drIdx].pointAxis && R.pointOpen === 'open') ? '평소 열어 두고 쓰는 겉커튼은' : '겉커튼은';
        if (drRel && drF) out.push(`${drHead} ${drRel}, ${drF} 원단으로 ${verb}`);
        else if (drRel) out.push(`${drHead} ${drRel} ${verb}`);
        else if (drF) out.push(`${drHead} ${drF} 원단으로 ${verb}`);
    } else if (shIdx >= 0) {
        const shF = fragOf(shIdx), shRel = relOf(shIdx, false);
        if (shRel && shF) out.push(`속커튼은 ${shRel}, ${shF} 원단으로 ${verb}`);
        else if (shRel) out.push(`속커튼은 ${shRel} ${verb}`);
        else if (shF) out.push(`속커튼은 ${shF} 원단으로 ${verb}`);
    } else if (R.isDirect) {
        const blIdx = facts.findIndex(F => F.kind === 'blind');
        if (blIdx >= 0) {
            const blRel = relOf(blIdx, true);
            const bf = facts[blIdx].f;
            const bk = typeof blindKind === 'function' ? blindKind(bf) : null;
            const bl = typeof blindLight === 'function' ? blindLight(bf) : null;
            const bkNm = ({ combi: '콤비 블라인드', roll: '롤스크린', wood: '우드 블라인드', alu: '알루미늄 블라인드', print: '프린트 블라인드' })[bk] || '블라인드';
            const blHead = bl === 'full' ? `암막 ${bkNm}` : (bl === 'see' ? `투시형 ${bkNm}` : bkNm);
            if (blRel) out.push(`블라인드는 ${blRel} ${blHead}${whyRo(blHead)} ${verb}`);
            else out.push(`창가에 맞춰 ${blHead}${whyRo(blHead)} ${verb}`);
        }
    }
    // K (한 톤 바꿈): 둘째 문장
    const kf = facts.find(F => F.kind !== 'blind' && F.it.toneStep);
    if (kf) {
        const up = kf.it.toneStep > 0, kk = kf.kind === 'sheer' ? '속커튼' : '겉커튼';
        const tail = up ? '한 톤 밝은 색으로 골라, 창 쪽이 더 환해 보이게 맞췄습니다.' : '한 톤 짙은 색으로 골라, 공간이 더 차분해 보이게 맞췄습니다.';
        out.push(out.length ? '그중 ' + tail : `${kk}은 ${tail}`);
    }
    return out;
}
// 카드에 들어갈 공간·원단 묶음 (비어 있으면 카드 없음) — 공간마다 ① heard · ③ chose, 원단마다 ④ lines·note (② 본 것은 houseDiagnosis)
//  같은 재료(C·D·T·P)는 제안서 안에서 한 번만: 두 번째는 "나" 말, 세 번째부터는 건너뜀
function whySetsOf(data) {
    const out = [], used = {}, shown = [];
    const roomHasWhy = r => !!(r && (r.diagnosed || r.pickVia === 'direct' || (r.items || []).some(it => it && it.pickVia === 'direct')));      // 501번(결정 #791 3-1): 질문 없이 바로 고른 공간도 이유 자동 생성
    const nFab = data.rooms.reduce((a, r) => a + (roomHasWhy(r) ? r.items.filter(i => i.fabricId).length : 0), 0);
    const MAX = nFab >= 6 ? 1 : 2;      // 원단 줄은 원단마다 2문장까지, 원단이 6개 이상이면 1문장 (83번) · D0은 한도와 따로(219번)
    const say = c => {
        const n = used[c.id] || 0, t = c.t[n] || null;
        if (t) used[c.id] = n + 1;
        return t;
    };
    let prevRoom = null;
    let roomSeq = 0;
    data.rooms.forEach(room => {
        if (!roomHasWhy(room)) return;
        const items = room.items.filter(it => it.fabricId);
        if (!items.length) return;
        const R = whyRoomCtx(room, roomSeq++), facts = items.map(it => whyItemFacts(it, R));
        const candsList = facts.map(F => whyItemCands(F, R, facts));
        const keys = facts.map(F => [R.isDirect ? 'D' : 'Q', F.it.fabricId, F.it.colorName, F.it.kindKey, R.privacy, R.block, R.light, R.feel, F.link, F.it.toneStep, R.pres || '', F.pointAxis || '', R.pointOpen || ''].join('|'));
        // 같은 이유: 바로 앞 공간과 원단·답·색 잇기가 모두 같으면 ①은 비우고 ③은 한 문장, ④는 새로 생긴 재료만(예: 방향이 달라 생긴 D)
        const same = prevRoom && prevRoom.chose && prevRoom.keys.length === keys.length && keys.every(k => prevRoom.keys.includes(k)) ? prevRoom : null;
        const sets = facts.map((F, fi) => {
            const it = F.it, cands = candsList[fi];
            const prevIds = same ? (same.ids[keys[fi]] || []) : [];
            const pool = cands.filter(x => x.g !== 'F' && !prevIds.includes(x.id));
            // 재료마다 하나씩 먼저(C → D → O3/T → P), 자리가 남으면 C·T의 두 번째. 고른 뒤에는 원래 순서대로 놓음
            const picked = [], per = {};
            [1, 2].forEach(pass => pool.forEach((x, i) => {
                if ((x.id !== 'D0' && picked.filter(p => p.id !== 'D0').length >= MAX) || picked.some(p => p.i === i)) return;      // 219번: D0(북쪽 창 + 찬 회색, 180번)은 문장 수 한도와 따로 붙임
                if ((per[x.g] || 0) >= (pass === 1 ? 1 : (x.g === 'C' || x.g === 'T' ? 2 : 1))) return;
                const t = x.g === 'B' ? x.t[0] : say(x);
                if (t) { picked.push({ i, t, id: x.id }); per[x.g] = (per[x.g] || 0) + 1; }
            }));
            const lines = picked.sort((a, b) => a.i - b.i).map(p => p.t);
            return { it, hex: F.hex, lines, note: whyItemNote(F, R, cands), shownIds: picked.map(p => p.id) };
        });
        // ① 들은 말은 실제로 쓰인 재료로만: ③ 칸의 F 조각 + 원단 줄에 실린 T4·블라인드 한 줄
        const usedIds = [].concat(...candsList.map(cs => cs.filter(x => x.g === 'F')), ...sets.map(st => st.shownIds.map(id => ({ id }))));
        const heard = same ? '' : whyHeardOf(R, usedIds);
        const chose = same ? [`${same.name}${whyJosa(same.name)} 같은 이유로 골랐습니다.`] : whyChoseOf(facts, candsList, R, heard);
        const ids = {};
        keys.forEach((k, i) => { ids[k] = candsList[i].map(x => x.id); });
        prevRoom = { name: room.name, keys, ids, chose: chose.length > 0 };      // 앞 공간에 고른 이유가 있을 때만 "같은 이유"
        // 벽·바닥이 앞 공간과 같은 코드면 ② 칸에 "벽과 바닥은 ○○과 같습니다." (S4)
        const colors = room.colors || [], code = k => (colors.find(c => c.k === k) || {}).hex || '';
        const sameC = (code('벽') && code('바닥')) ? shown.find(p => p.wall === code('벽') && p.floor === code('바닥')) : null;
        if (code('벽') && code('바닥') && !sameC) shown.push({ room: room.name, wall: code('벽'), floor: code('바닥') });
        out.push({ name: room.name, sets, colors, sameAs: sameC ? sameC.room : '', dirText: R.dirText, heard, chose, space: chose, night: !!room.night, ans: room.ans });
    });
    return { rooms: out };
}
// compact: 원단이 4개 이상이면 글자를 한 단계 작게 (출력 2장에 맞추려고, 제미나이 출력 화면 제안 10-15). 문장 수는 줄이지 않음 (35번)
function drawWhy(ctx, data, W, compact, title) {
    const SERIF = '"Noto Serif KR","Nanum Myeongjo",Batang,serif';
    const SANS = 'Pretendard,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
    const MONO = 'ui-monospace,Menlo,Consolas,monospace';
    const DARK = '#2a2723', MUTED = '#66615b', SOFT = '#66615b', LINE = '#dfdbd4';
    const PAD = TICKET_PAD, CX = PAD, RX = W - PAD, CW = RX - CX, HEAD_Y = TICKET_HEAD_Y, START_Y = HEAD_Y;      // 첫 공간의 윗선이 머리글 굵은 선과 겹침
    const COL_GAP = 36;
    const Q_SIZE = PAPER_F3, Q_LH = compact ? 36 : 40;              // 손님 말 (400 명조 — 우리 집 색 총평과 같은 크기·굵기, 39번)
    const B_SIZE = PAPER_F4, B_LH = compact ? 29 : 31;              // 이유 (고딕, 볼드 없음)
    const C_SIZE = PAPER_F4, C_LH = compact ? 30 : 32, C_SW = 20;      // 잰 벽·바닥 색 줄 (32번) · 원단 색 칩도 같은 크기 (35번)
    const N_SIZE = PAPER_F4, N_LH = compact ? 28 : 30;              // 회색 안내 (밤 안내 33번 · 맞은편 창 35번)
    const T_SIZE = PAPER_F3, T_LH = compact ? 34 : 36;      // 원단 이름 (본문 32 명조, 75번)
    const setFont = (weight, size, family) => { ctx.font = `${weight} ${size}px ${family}`; };
    const canSpace = 'letterSpacing' in ctx;
    const spacing = v => { if (canSpace) ctx.letterSpacing = v; };
    const hline = (x1, x2, y, color, lw) => { ctx.strokeStyle = color; ctx.lineWidth = lw || 2; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
    const text = (str, x, y, align, color) => { ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(str, x, y); };
    const label = (str, x, y, align, gap) => { spacing(gap + 'px'); text(str, x + ((align === 'right' && canSpace) ? gap : 0), y, align, SOFT); spacing('0px'); };
    const wrap = (str, maxW, firstW) => {      // firstW: 첫 줄만 폭이 다를 때 (칩 옆)
        const lines = []; let cur = '';
        const lim = () => (lines.length === 0 && firstW != null) ? firstW : maxW;
        for (const word of String(str).split(' ')) {
            const test = cur ? cur + ' ' + word : word;
            if (ctx.measureText(test).width <= lim()) { cur = test; continue; }
            if (cur) lines.push(cur);
            cur = '';
            if (ctx.measureText(word).width <= lim()) { cur = word; continue; }
            let chunk = '';
            for (const ch of word) { if (ctx.measureText(chunk + ch).width > lim()) { lines.push(chunk); chunk = ch; } else chunk += ch; }
            cur = chunk;
        }
        if (cur) lines.push(cur);
        return lines;
    };
    // 머리글: 견적서(drawTicket hdr)와 같은 자리·같은 모양. 오른쪽 제목만 "원단을 고른 이유" (우리 집 색 쪽은 title로 바꿔 씀, 37번)
    //  74번: 고객 이름·날짜 줄은 뺌 — 견적서 쪽에만 있음(견적서만 따로 보내도 그 쪽에 다 있게)
    function hdr() {
        drawRedamLogo(ctx, CX, 112, PAPER_F1, DARK, '#d6a466', 'left');   // 150번: 새 글씨 로고
        setFont(400, PAPER_F2, SERIF);
        if (canSpace) { spacing('5px'); text(title || '공간 제안', RX + 5, 108, 'right', DARK); spacing('0px'); }
        else text(title || '공간 제안', RX, 108, 'right', DARK);
        hline(CX, RX, HEAD_Y, DARK, 1);
    }
    // 원단 한 묶음: [■ 색 칩 + 코드] 속지 · 원단 이름 색 이름 → 이유 1~3문장 → 회색 안내. 볼드 없이 색 농도(DARK / MUTED / SOFT)로 위계 (39번)
    function layoutSet(set, colW) {
        const ops = []; let cy = 26;
        const name = set.it.name;      // 이미 색 이름이 앞에 있어 색 설명을 따로 붙이지 않음 (61번)
        let chipW = 0;
        if (set.hex) {      // 칩은 잰 색(색상코드)만. 없으면 칩·코드 없이 이름만
            setFont(400, C_SIZE, SANS);
            chipW = C_SW + 12;      // 281번: 색 코드 글자는 손님 종이에 쓰지 않음(결정 #436) — 칩 자리만
            ops.push({ chip: set.hex, y: cy });
        }
        setFont(400, T_SIZE, SERIF);
        const titleText = (set.it.kind === '블라인드' && name.includes('블라인드')) ? name : `${ticketKindSay(set.it.kind)} · ${name}`;
        const hl = wrap(titleText, colW, colW - chipW);
        hl.forEach((ln, i) => { ops.push({ t: ln, f: [400, T_SIZE, SERIF], c: DARK, y: cy, x: i === 0 ? chipW : 0 }); if (i < hl.length - 1) cy += T_LH; });
        cy += T_LH + 4;
        if (set.lines.length) {
            setFont(400, B_SIZE, SANS);
            wrap(set.lines.join(' '), colW).forEach(ln => { ops.push({ t: ln, f: [400, B_SIZE, SANS], c: MUTED, y: cy }); cy += B_LH; });
        }
        if (set.note) {
            setFont(400, N_SIZE, SANS);
            cy += 4;
            String(set.note).split('\n').filter(Boolean).forEach(part => {
                wrap(part, colW).forEach(ln => { ops.push({ t: ln, f: [400, N_SIZE, SANS], c: SOFT, y: cy - 4 }); cy += N_LH; });
            });
        }
        return { set, ops, h: Math.max(C_SW + 8, cy - B_LH + 8) };
    }
    // 공간 한 묶음: 가는 윗선(첫 공간은 머리글 선과 겹침) · 왼쪽 공간 이름(400 명조 24px, 우리 집 색과 같은 왼쪽 기둥 폭) · 오른쪽(QX)에 손님 말·벽/바닥·원단·이유를 가지런히 정렬 (39번)
    const R_SIZE = PAPER_F2;
    function layoutRoom(R) {
        const quotes = R.heard ? [R.heard.replace(/라고 말씀하셨습니다\.$/, '')] : [];      // 156번: 최종 제안 ① 들은 말과 같은 인용. 창 방향은 따옴표에 넣지 않음
        setFont(400, R_SIZE, SERIF);
        const nameW = Math.max(148, Math.ceil(ctx.measureText(R.name).width) + 28);
        const QX = CX + nameW, QW = RX - QX;
        // 손님 말은 따옴표 하나가 줄 중간에서 끊기지 않게 통째로 놓음 (한 줄보다 길 때만 쪼갬)
        setFont(400, Q_SIZE, SERIF);
        const qLines = []; let cur = '';
        quotes.forEach(q => {
            const test = cur ? cur + '  ' + q : q;
            if (ctx.measureText(test).width <= QW) { cur = test; return; }
            if (cur) qLines.push(cur);
            if (ctx.measureText(q).width <= QW) cur = q;
            else { const w = wrap(q, QW); cur = w.pop(); qLines.push(...w); }
        });
        if (cur) qLines.push(cur);
        let saidInline = false;
        if (qLines.length) {
            const lastW = ctx.measureText(qLines[qLines.length - 1]).width;
            setFont(400, PAPER_F4, SANS);
            saidInline = lastW + 2 + ctx.measureText('라고 말씀하셨습니다.').width <= QW;
        }
        const qn = qLines.length + (qLines.length && !saidInline ? 1 : 0);
        let base = qn ? 44 + (qn - 1) * Q_LH : 0;      // 지금까지 쓴 마지막 줄의 글자 아랫선 (공간 윗선 기준)
        // 잰 벽·바닥 색 한 줄 (32번) + 창 방향: 들어가는 만큼 한 줄에, 넘치면 다음 줄. 앞 공간과 같은 색이면 한 줄 글로 (S4)
        setFont(400, C_SIZE, SANS);
        const parts = R.sameAs ? [] : (R.colors || []).slice();
        if (R.dirText) parts.push({ k: '창', name: R.dirText + '쪽', hex: '' });      // 156번: 벽·바닥을 못 잰 공간에서도 "창 남쪽"
        const cRows = []; let cRowW = 0;
        parts.forEach(c => {
            const w = (c.hex ? C_SW + 10 : 0) + ctx.measureText(`${c.k} ${c.name}`).width + 20;      // 대략 폭 (그릴 때 글꼴별로 다시 잼)
            if (cRows.length && cRowW + w <= QW) { cRows[cRows.length - 1].push(c); cRowW += w + 28; }
            else { cRows.push([c]); cRowW = w + 28; }
        });
        const cY = base + 42;
        if (cRows.length) base = cY + (cRows.length - 1) * C_LH;
        const sameY = R.sameAs ? base + 42 : 0;
        if (R.sameAs) base = sameY;
        // 공간 문장 (S, 공간에 한 번)
        setFont(400, B_SIZE, SANS);
        const sLines = R.space.length ? wrap(R.space.join(' '), QW) : [];
        const sY = base + (base ? 38 : 44);
        if (sLines.length) base = sY + (sLines.length - 1) * B_LH;
        const headH = Math.max(44, base) + 20;
        const two = false;      // 폭이 좁아 원단은 한 줄에 하나 (75번)
        const colW = two ? (QW - COL_GAP) / 2 : QW;
        const sets = R.sets.map(s => layoutSet(s, colW));
        const rows = two ? [Math.max(sets[0].h, sets[1].h)] : sets.map(s => s.h);
        const bodyH = rows.reduce((a, b) => a + b, 0) + (rows.length - 1) * 22;
        // 속지만 밤 안내 (33번): 원단 아래 차분한 작은 회색 글
        let nLines = [];
        if (R.night && typeof SHEER_NIGHT_NOTE === 'string') { setFont(400, N_SIZE, SANS); nLines = wrap(SHEER_NIGHT_NOTE, QW); }
        const noteH = nLines.length ? 18 + nLines.length * N_LH : 0;
        return { R, nameW, QX, QW, qLines, saidInline, headH, two, colW, sets, rows, cRows, cY, sameY, sLines, sY, nLines, bodyH, h: headH + bodyH + noteH + 28 };
    }
    function chip(hex, x, base) {
        ctx.fillStyle = hex; ctx.fillRect(x, base - C_SW + 3, C_SW, C_SW);
        ctx.strokeStyle = 'rgba(42,39,35,0.18)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, base - C_SW + 3.5, C_SW - 1, C_SW - 1);
    }
    // "■ 벽 라이트 베이지 #D8CEBF" 한 칸: 색 조각 · 벽/바닥(작게, SOFT) · 이름(400, DARK) · 코드(작게, SOFT). 볼드 없이 색 농도로 구분 (39번)
    function drawColorPart(c, x, base) {
        if (c.hex) { chip(c.hex, x, base); x += C_SW + 10; }
        setFont(400, C_SIZE, SANS); text(c.k, x, base, 'left', SOFT); x += ctx.measureText(c.k).width + 8;
        if (c.name) { setFont(400, C_SIZE, SANS); text(c.name, x, base, 'left', DARK); x += ctx.measureText(c.name).width + 8; }
        // 281번: 색 코드 글자는 손님 종이에 쓰지 않음(결정 #436) — 색 칸(위 chip)만 남김
        return x + 28;
    }
    function drawRoom(L, y) {
        if (y > START_Y) hline(CX, RX, y, LINE, 0.6);      // 첫 공간 윗선은 머리글 선을 그대로 쓰고, 다음 공간부터는 1·3쪽과 같은 가는 베이지 실선 (39·76번)
        setFont(400, R_SIZE, SERIF); text(L.R.name, CX, y + 44, 'left', DARK);
        setFont(400, Q_SIZE, SERIF);
        L.qLines.forEach((ln, i) => text(ln, L.QX, y + 44 + i * Q_LH, 'left', DARK));
        if (L.qLines.length) {
            const lastY = y + 44 + (L.qLines.length - 1) * Q_LH;
            const lastW = ctx.measureText(L.qLines[L.qLines.length - 1]).width;
            setFont(400, PAPER_F4, SANS);
            if (L.saidInline) text('라고 말씀하셨습니다.', L.QX + lastW + 2, lastY, 'left', SOFT);
            else text('라고 말씀하셨습니다.', L.QX, lastY + Q_LH, 'left', SOFT);
        }
        L.cRows.forEach((row, i) => { let x = L.QX; row.forEach(c => { x = drawColorPart(c, x, y + L.cY + i * C_LH); }); });
        if (L.R.sameAs) { setFont(400, C_SIZE, SANS); text(`벽과 바닥은 ${L.R.sameAs}${whyJosa(L.R.sameAs)} 같습니다.`, L.QX, y + L.sameY, 'left', MUTED); }
        if (L.sLines.length) { setFont(400, B_SIZE, SANS); L.sLines.forEach((ln, i) => text(ln, L.QX, y + L.sY + i * B_LH, 'left', DARK)); }
        const top = y + L.headH;
        L.sets.forEach((b, i) => {
            const sx = L.QX + (L.two ? i * (L.colW + COL_GAP) : 0);
            const sy = top + (L.two ? 0 : L.rows.slice(0, i).reduce((a, h) => a + h + 22, 0));
            b.ops.forEach(o => {
                if (o.chip) {
                    chip(o.chip, sx, sy + o.y);
                    // 281번: 색 코드 글자는 쓰지 않음(결정 #436) — 색 칸만
                    return;
                }
                setFont(o.f[0], o.f[1], o.f[2]); text(o.t, sx + (o.x || 0), sy + o.y, 'left', o.c);
            });
        });
        if (L.nLines.length) {
            setFont(400, N_SIZE, SANS);
            L.nLines.forEach((ln, i) => text(ln, L.QX, top + L.bodyH + 18 + (i + 1) * N_LH - 8, 'left', SOFT));
        }
    }
    function pageLabel(i, n, H) { if (n < 2) return; setFont(400, PAPER_F4, SANS); text(`${i + 1} / ${n}`, W / 2, H - 30, 'center', SOFT); }
    return { START_Y, hdr, layoutRoom, drawRoom, pageLabel };
}
// 카드 쪽(들) 만들기: 머리글·글자 크기가 1·2·3쪽 모두 같게 유지되도록 축소 배율(TICKET_SCALES)은 쓰지 않고, 한 쪽에 안 들어가면 compact → 다음 쪽으로 나눔 (39번)
function buildWhyCanvases(data, opts, totalAfter, before) {      // before: 앞에 있는 쪽 수 (우리 집 색, 37번)
    const info = whySetsOf(data);
    if (!info.rooms.length) return [];
    const plan = compact => {
        const W = PAPER_W, PAGE_H = 1e6, BOTTOM = 90;      // 쪽 나눔 없음 (75번)
        const T = drawWhy(document.createElement('canvas').getContext('2d'), data, W, compact);
        const pages = []; let cur = { items: [], y: T.START_Y };
        info.rooms.forEach(R => {
            const L = T.layoutRoom(R);
            if (cur.items.length && cur.y + L.h > PAGE_H - BOTTOM) { pages.push(cur); cur = { items: [], y: T.START_Y }; }
            cur.items.push({ L, y: cur.y }); cur.y += L.h;
        });
        pages.push(cur);
        return { compact, W, PAGE_H, pages };
    };
    let p = plan(false);
    if (p.pages.length > 1) { const q = plan(true); if (q.pages.length < p.pages.length) p = q; }
    const pr = opts.pixelRatio || 1, n = p.pages.length;
    return p.pages.map((pg, pi) => {
        const H = Math.ceil(pg.y + 90);
        const canvas = document.createElement('canvas');
        canvas.width = TICKET_W * pr; canvas.height = Math.round(H * PAPER_K * pr);
        const ctx = canvas.getContext('2d');
        ctx.scale(PAPER_K * pr, PAPER_K * pr);
        ctx.fillStyle = '#fdfcfa'; ctx.fillRect(0, 0, p.W, H);
        ctx.textBaseline = 'alphabetic';
        const t = drawWhy(ctx, data, p.W, p.compact);
        t.hdr();
        pg.items.forEach(it => t.drawRoom(it.L, it.y));
        t.pageLabel(pi + (before || 0), totalAfter(n), H);
        return canvas;
    });
}

// ==============================================================
// 〈우리 집 색〉 쪽 (작업목록 37번): 최종 제안 맨 앞. 공간끼리 어떻게 어울리는지 = 색 지도 + 총평 2~3문장 + 공간별 색 줄
//  이유 카드(이 공간에 왜 이 원단인지)와 역할을 나눔 — 이유 카드 문장은 여기 다시 쓰지 않음. 금액·직원용 색 사전 이름 없음
//  원단을 담은 공간이 2곳 이상이고 그 원단 중 색 값(L·a·b)이 있는 것이 있을 때만. 시안: Claude outputs/시안/우리집색_시안.html
// ==============================================================
// 총평 숫자 (임시값 — 몇 집 써 보고 사장님이 정함). 색 차이는 Lab 거리(ΔE76)
const HOUSE_UNIFY = 14;          // 공간마다 대표 원단끼리 가장 먼 차이가 이 안이면 "집 전체를 ○○ 계열로"
const HOUSE_SHEER_SAME = 6;      // 속지끼리 가장 먼 차이가 이 안이면 "속지는 비슷한 밝기로"
const HOUSE_FUR_NEAR = 12;       // 가구와 그 공간 벽·바닥 색 차이가 이 안이면 "벽·바닥과 비슷한 색이라" (65번)
const HOUSE_KIND_ORDER = { 겉지: 0, 속지: 1, 블라인드: 2 };
// 받침에 따라 은/는 · 이/가 · 과/와 (숫자로 끝나면 읽는 소리로: 1·3·6·7·8·0은 받침 있음)
function houseJosa(w, withB, noB) {
    const ch = String(w).slice(-1), code = ch.charCodeAt(0);
    const has = (code >= 0xAC00 && code <= 0xD7A3) ? (code - 0xAC00) % 28 > 0 : '013678'.includes(ch);
    return has ? withB : noB;
}
// 공간마다 [이름 · 잰 벽·바닥 · 가구 · 원단들(색 값)] — 원단을 담은 공간만
function houseSpacesOf(data) {
    const nameOf = (k, c) => (window.RoomColor && RoomColor.colorName && (RoomColor.colorName(k, c) || {}).name) || '';
    const okLab = c => c && typeof c.L === 'number' && typeof c.a === 'number' && typeof c.b === 'number';
    const okHex = h => /^#[0-9a-f]{6}$/i.test(h || '');
    return data.rooms.map(room => {
        const items = room.items.filter(it => it.fabricId);
        if (!items.length) return null;
        const mc = (room.raw && room.raw.measuredColor) || {};
        const part = k => (okLab(mc[k]) && okHex(mc[k].hex)) ? { L: mc[k].L, a: mc[k].a, b: mc[k].b, hex: mc[k].hex.toUpperCase(), name: matNameOf(k, mc[k]) } : null;
        // 가구 (66번): 종류 이름은 새 이름으로(예전 수납장·식탁도), 그대로 두는 가구를 앞에 (이불·러그는 뒤로, 같은 쪽끼리는 찍은 순서)
        const RC = window.RoomColor || {};
        const fur = (Array.isArray(mc.furniture) ? mc.furniture : []).filter(f => okLab(f) && okHex(f.hex))
            .map(f => ({ n: RC.furLabel ? RC.furLabel(f.n) : f.n, L: f.L, a: f.a, b: f.b, hex: f.hex.toUpperCase(), name: RC.furName ? RC.furName(f) : '', stay: RC.furStays ? RC.furStays(f.n) : true }))
            .sort((x, y) => (y.stay ? 1 : 0) - (x.stay ? 1 : 0));
        const fabs = items.map(it => {
            const col = whyFabricColor(it.fabricId, it.colorName);
            const lab = col && typeof col.L === 'number' ? { L: col.L, a: col.a, b: col.b } : null;
            return { k: it.kind, fabricId: it.fabricId, colorName: it.colorName, nm: it.tone ? `${it.name} · ${it.tone}` : it.name, hex: it.sampleBlind ? null : ((col && col.hex) || it.fill), lab: it.sampleBlind ? null : lab,      // 61번 · 211번: 실물 견본은 색 없음(띠 칸 비움)
                cn: String(it.name || '').split(' · ')[0] };      // 132번: 색 지도 이름표의 색 이름 (색 사전 이름, "색 이름 · 재질"의 앞)
        });
        return { name: room.name, wall: part('wall'), floor: part('floor'), fur, fabs, raw: room.raw || {} };
    }).filter(Boolean);
}
function houseShows(data, opts) {
    if (opts && opts.noCard) return false;
    const sp = houseSpacesOf(data);
    return sp.length >= 1 && sp.some(s => s.fabs.some(f => f.lab));      // 80번: 공간 1곳이어도 (작은 집도 같은 구성, 10-25 사장님)
}
// 공간의 대표 원단: 겉지 → 속지 → 블라인드 (색 값이 있는 것 중)
function houseRep(s) {
    return s.fabs.filter(f => f.lab).sort((x, y) => (HOUSE_KIND_ORDER[x.k] ?? 3) - (HOUSE_KIND_ORDER[y.k] ?? 3))[0] || null;
}
// 1번 공간별 창가 색 띠 (43번 모양, 세로 화면·가로 그림이 같이 씀, 65번)
//  { mid: [{ k, hex, f }] 가운데 창 줄(벽·원단, f = 폭 비율), baseR = 커튼 아래 벽 높이 비율(0이면 바닥까지), wHex, fHex }
function houseStripOf(s, raw) {
    raw = raw || {};
    const wHex = s.wall && s.wall.hex ? s.wall.hex : '#f2eee8';
    const fHex = s.floor && s.floor.hex ? s.floor.hex : '#e5ddcf';
    const fabs = s.fabs || [];
    // 부분 치수가 있어서 벽이 남는 경우에만 벽 연결 및 비율 계산 (43번)
    const sW = Number(raw.spaceWidth) || 0, cW = Number(raw.width) || 0;
    const sH = Number(raw.spaceHeight) || 0, cH = Number(raw.height) || 0;
    const isPartMode = raw.sizeMode === 'part' || raw.sizeMode === 'partial';
    const hasPartialW = (sW > 0 && cW > 0 && sW > cW);
    const hasPartialH = (sH > 0 && cH > 0 && sH > cH);
    let curt = 8.8, side = 0.6, baseR = 0;      // 전체 모드: 커튼이 88%, 양옆 벽 6%씩, 바닥까지 닿음
    if (isPartMode || hasPartialW || hasPartialH) {
        if (hasPartialW) { curt = 10 * Math.max(0.18, Math.min(0.85, cW / sW)); side = (10 - curt) / 2; }
        else if (isPartMode) { curt = 6.0; side = 2.0; }
        if (hasPartialH) baseR = Math.max(0.12, Math.min(0.55, (sH - cH) / sH));      // 높이가 다를 때만 하단 벽
    }
    const mid = [], add = (k, hex, f) => mid.push({ k, hex: hex || '#dfdbd4', f });
    if (fabs.length === 2 && fabs.some(f => f.k === '속지') && fabs.some(f => f.k === '겉지')) {
        const drape = fabs.find(f => f.k === '겉지'), sheer = fabs.find(f => f.k === '속지');
        add('벽', wHex, side); add('겉지', drape.hex, curt * 0.25); add('속지', sheer.hex, curt * 0.5); add('겉지', drape.hex, curt * 0.25); add('벽', wHex, side);
    } else if (fabs.length) {
        add('벽', wHex, side); fabs.forEach(f => add(f.k, f.hex, curt / fabs.length)); add('벽', wHex, side);
    } else {
        add('벽', wHex, 4.0);
        if (s.fur && s.fur[0]) add(s.fur[0].n || '가구', s.fur[0].hex, 1.2);
    }
    return { mid, baseR, wHex, fHex };
}
// ② 본 것 (65번 → 83번 문장표 3장): 창 방향의 빛(방위 이름 없이) + 벽·바닥 색(+가구). 최대 2문장
//  sameAs: 벽·바닥이 앞 공간과 같으면 "벽과 바닥은 ○○과 같습니다." (S4)
const HOUSE_DIR_SAY = {
    S: '하루 내내 밝은 창입니다.', E: '아침 해가 먼저 드는 창입니다.', W: '오후 햇빛이 길게 드는 창입니다.',
    N: '해가 직접 들지 않아 하루 내내 빛이 일정한 창입니다.',
    SE: '아침부터 한낮까지 해가 드는 창입니다.', SW: '한낮부터 오후까지 해가 길게 드는 창입니다.',
    NE: '아침에 잠시 해가 들고, 이후에는 빛이 차분하게 유지되는 창입니다.', NW: '오후 늦게야 해가 드는 창입니다.'
};
function houseColorWord(c) {
    const nm = c.name || '';
    if (!nm) return '';
    if (/^(라이트|딥|다크) |화이트|차콜|네이비/.test(nm)) return nm;      // 이름에 이미 밝기가 들어 있으면 그대로
    return (c.L >= 75 ? '밝은 ' : (c.L >= 55 ? '중간 톤 ' : '어두운 ')) + nm;
}
function houseDiagnosis(s, raw, sameAs) {
    const out = [];
    const dirs = (typeof windowDirOf === 'function') ? windowDirOf(raw && raw.windowDir).slice().sort((a, b) => 'SNEW'.indexOf(a) - 'SNEW'.indexOf(b)) : [];
    const say = HOUSE_DIR_SAY[dirs.join('')];
    if (say) out.push(say);
    const wall = s.wall && s.wall.name, floor = s.floor && s.floor.name;
    const fl = s.fur || [], word = f => `${f.name ? f.name + ' ' : ''}${f.n}`, last = fl[fl.length - 1];
    const fur = !fl.length ? '' : fl.length === 1 ? word(fl[0])
        : fl.slice(0, -1).map(word).join(', ') + houseJosa(fl[fl.length - 2].n, '과', '와') + ' ' + word(last);
    const furTail = fur ? `${fur}${houseJosa(last.n, '이', '가')} 함께 놓여 있습니다.` : '';
    const base = sameAs ? `벽과 바닥은 ${sameAs}${houseJosa(sameAs, '과', '와')} 같` : (wall && floor ? `벽은 ${wall}, 바닥은 ${floor}` : (wall ? `벽은 ${wall}` : (floor ? `바닥은 ${floor}` : '')));
    if (base) out.push(furTail ? `${base}${sameAs ? '고' : '이고'}, ${furTail}` : `${base}${sameAs ? '습니다.' : '입니다.'}`);
    else if (furTail) out.push(furTail);
    return out;
}
// 분위기 말 (118번): 커튼 느낌(pres) × 겉지 결(tex). 겉지가 없으면 커튼 느낌만. 답이 없으면 빈 말
const HOUSE_MOOD_WORD = {
    calm:   { smooth: '넓고 차분한', fluffy: '넓고 포근한', texture: '넓고 자연스러운', '': '넓고 편안한' },
    weight: { smooth: '단정하고 차분한', fluffy: '아늑하고 차분한', texture: '차분하고 자연스러운', '': '차분하고 안정감 있는' },      // 394·395번
    point:  { smooth: '깔끔하게 포인트가 살아나는', fluffy: '따뜻하게 포인트가 살아나는', texture: '자연스럽게 포인트가 살아나는', '': '포인트가 살아나는' }
};
function houseMoodWord(pres, tex, hasDrape) {
    const row = HOUSE_MOOD_WORD[pres];
    if (!row) return '';
    return row[hasDrape && row[tex] ? tex : ''];
}
// 288번: 분위기 말의 질감은 그 공간에 실제 들어간 겉커튼 원단의 질감(매끈 · 짜임 · 보송)을 먼저 씀 — 손님 답(보송한)과 다른 원단이 들어갔을 때 말이 어긋나지 않게. 원단 질감을 모르면 답 그대로
const HOUSE_TEX_OF_FABRIC = { smooth: 'smooth', natural: 'texture', cozy: 'fluffy' };
function houseTexOf(s, answered) {
    const d = (s.fabs || []).find(f => f.k === '겉지' && f.fabricId);
    const fab = d ? (Pricing.pickFabric(FABRIC_DB, d.fabricId) || {}) : {};
    return HOUSE_TEX_OF_FABRIC[fab.texture] || answered || '';
}
// 분위기 문장 (118·123·395번): 집 취향으로 한 문장 + "이 공간만 다르게"로 말이 달라진 공간은 같은 말끼리 묶어 한 문장씩
function houseMoodLines(sp) {
    const ht = (typeof houseTaste === 'object' && houseTaste) || {};
    const drapeOf = s => s.fabs.some(f => f.k === '겉지');
    const houseWord = houseMoodWord(ht.pres, ht.tex, sp.some(drapeOf));
    // 160·395번: 포인트 공간인데 포인트 색이 안 들어간 공간 — 사실대로 자연스럽게 전달
    const held = sp.map(s => ({ s, h: typeof pointHeldOf === 'function' ? pointHeldOf(s.raw, s.fabs) : null })).filter(x => x.h);
    const miss = held.filter(x => !x.h.held);
    const missNames = new Set(miss.map(x => x.s.name));
    const missLines = [];
    [true, false].forEach(empty => {
        const names = miss.filter(x => !!x.h.empty === empty).map(x => x.s.name);
        if (!names.length) return;
        const who = sp.length === 1 ? '이번에는' : names.join('·') + houseJosa(names.join('·'), '은', '는');
        missLines.push(empty ? `${sp.length === 1 ? '' : who + ' '}지금 준비된 원단 중 공간 색과 잘 맞는 또렷한 색이 없어, ${sp.length === 1 ? '이번에는 ' : ''}오래 편한 차분한 색으로 골랐습니다.`
            : `${who} 큰 창에 무리하게 튀는 색보다 오래 편한 방향이 나아, 차분한 색으로 맞췄습니다.`);
    });
    const out = [];
    const houseMissed = ht.pres === 'point' && held.length > 0 && miss.length === held.length;      // 포인트 공간이 모두 포인트 색 없이 끝남
    if (houseWord && !houseMissed) out.push(`${houseWord} 공간이 되도록, 측정한 색과 빛을 기준으로 원단을 골랐습니다.`);
    const groups = [];
    sp.forEach(s => {
        const r = s.raw || {};
        if (!r.ownTaste || missNames.has(s.name)) return;
        if (!s.fabs.some(f => f.k !== '속지')) return;      // 197번: 속지만 공간은 느낌을 묻지 않음 — 분위기 묶음에서 뺌
        const w = houseMoodWord(r.ownPres || ht.pres, houseTexOf(s, r.ownTex || ht.tex), drapeOf(s));      // 288번: 질감 말은 답이 아니라 실제 들어간 겉커튼 원단으로
        if (!w || w === houseWord) return;
        const g = groups.find(x => x.w === w);
        if (g) g.names.push(s.name); else groups.push({ w, names: [s.name] });
    });
    // 123번: 취향을 공간마다 물으면 집 취향 말이 없음 → 모든 공간이 같은 말이면 집 한 문장, 다르면 공간끼리 묶어 한 문장씩
    const tasteN = sp.filter(s => s.fabs.some(f => f.k !== '속지')).length;      // 197번: 속지만 공간은 셈에서 뺌
    if (!houseWord && groups.length === 1 && groups[0].names.length === tasteN) {
        out.push(`${groups[0].w} 공간이 되도록, 측정한 색과 빛을 기준으로 원단을 골랐습니다.`);
        return out.concat(missLines);
    }
    groups.forEach(g => {
        const names = g.names.join('·');
        out.push(`${names}${houseJosa(names, '은', '는')} ${g.w} 분위기로 ${houseWord ? '따로 ' : ''}맞췄습니다.`);
    });
    return out.concat(missLines);
}
// 총평 (37-4·395번): ① 흐름(한 문장) → ② 속지(속지 공간 2곳 이상일 때) → ③ 가구(커튼 색 연결 우선 → 가장 짙은·밝은 가구 → 결론 포함) · 최대 3문장
function houseBrief(sp) {
    const out = [], S = sp.filter(houseRep), reps = S.map(s => houseRep(s).lab);
    const maxDist = list => { let m = 0; list.forEach((p, i) => list.forEach((q, j) => { if (j > i) m = Math.max(m, whyDE(p, q)); })); return m; };
    const avg = (list, k) => list.reduce((t, c) => t + c[k], 0) / list.length;
    // ① 흐름 (비교할 공간이 2곳 이상일 때)
    if (S.length >= 2) {
        const maxD = maxDist(reps);
        if (maxD <= HOUSE_UNIFY) {
            const L = avg(reps, 'L'), b = avg(reps, 'b');
            const fam = (L >= 80 ? '밝은 ' : (L >= 60 ? '부드러운 ' : '깊은 ')) + (b >= 12 ? '베이지' : (b >= 5 ? '아이보리·그레이지' : '그레이'));
            out.push(`집 전체를 ${fam} 계열로 맞춰, 공간을 옮겨 다녀도 색이 자연스럽게 이어집니다.`);
        } else {
            let point = null;
            if (S.length >= 3) S.forEach((s, i) => {
                const rest = reps.filter((_, j) => j !== i);
                if (!point && maxDist(rest) <= HOUSE_UNIFY && Math.min(...rest.map(q => whyDE(reps[i], q))) > HOUSE_UNIFY) point = { s, i, rest };
            });
            if (point) {
                const o = reps[point.i], dL = o.L - avg(point.rest, 'L'), db = o.b - avg(point.rest, 'b');
                const dir = Math.abs(dL) >= Math.abs(db) * 1.2 ? (dL > 0 ? '한 톤 밝게' : '한 톤 짙게') : (db > 0 ? '조금 따뜻하게' : '조금 차분하게');
                const names = S.filter((_, j) => j !== point.i).map(s => s.name).join('·');
                out.push(`${names}${houseJosa(names, '은', '는')} 같은 계열로 잇고, ${point.s.name}만 ${dir} 두어 분위기를 바꿨습니다.`); // 41·83·395번
            } else if (S.length === 2) {
                out.push(`${S[0].name}${houseJosa(S[0].name, '과', '와')} ${S[1].name}${houseJosa(S[1].name, '은', '는')} 해가 드는 방향과 벽·바닥 색이 서로 달라, 각 공간에 맞게 따로 골랐습니다.`); // 41·83·395번
            } else {
                out.push('공간마다 해가 드는 방향과 벽·바닥 색이 달라, 각각에 어울리는 색으로 골랐습니다.'); // 41·83·395번
            }
        }
    }
    // ② 속지
    const withSheer = sp.filter(s => s.fabs.some(f => f.k === '속지' && f.lab));
    const sh = withSheer.map(s => s.fabs.find(f => f.k === '속지' && f.lab));
    if (sh.length >= 2) {
        if (sh.every(f => f.fabricId === sh[0].fabricId && f.colorName === sh[0].colorName)) {
            const who = withSheer.length === sp.length ? '모든 공간을' : withSheer.map(s => s.name).join('·') + ' 모두';
            out.push(`속커튼은 ${who} 같은 색으로 맞춰, 집 밖에서 봐도 창이 깔끔하게 정돈돼 보입니다.`);
        } else if (maxDist(sh.map(f => f.lab)) <= HOUSE_SHEER_SAME) {
            out.push('속커튼은 비슷한 밝기로 맞춰, 집 밖에서 봐도 창이 고르게 보입니다.');
        }
    }
    // ③ 가구 (395번: 커튼 색 연결 우선, 없으면 가장 짙은·밝은 가구와 커튼 균형 결론까지)
    const furs = [];
    sp.forEach(s => s.fur.forEach(f => furs.push({ s, f })));
    if (furs.length) {
        const linked = furs.find(({ s, f }) => {
            const rep = (s.fabs || []).find(x => (x.k === '겉지' || x.k === '블라인드') && x.lab);
            if (!rep) return false;
            const de = whyDE(f, rep.lab), fC = Math.hypot(f.a, f.b), rC = Math.hypot(rep.lab.a, rep.lab.b);
            const dh0 = Math.abs((Math.atan2(f.b, f.a) - Math.atan2(rep.lab.b, rep.lab.a)) * 180 / Math.PI) % 360;
            return de <= 18 || (fC >= 6 && rC >= 6 && (dh0 > 180 ? 360 - dh0 : dh0) <= 40);
        });
        if (linked) {
            const { s: fs, f } = linked, nm = f.name ? f.name + ' ' : '';
            const rep = (fs.fabs || []).find(x => (x.k === '겉지' || x.k === '블라인드') && x.lab);
            const itemObj = (rep && rep.k === '블라인드') ? '블라인드를' : '커튼을';
            out.push(`${fs.name}의 ${nm}${f.n}${houseJosa(f.n, '과', '와')} 비슷한 색 기운으로 ${itemObj} 이어, 공간이 자연스럽게 어우러집니다.`);
        } else {
            const othersOf = f => {
                const o = [];
                sp.forEach(s => { if (s.wall) o.push(s.wall); if (s.floor) o.push(s.floor); s.fur.forEach(x => { if (x !== f) o.push(x); }); });
                return o;
            };
            const darkest = furs.find(({ f }) => { const o = othersOf(f); return o.length && o.every(x => f.L < x.L); });
            const lightest = darkest ? null : furs.find(({ f }) => { const o = othersOf(f); return o.length && o.every(x => f.L > x.L); });
            const { s: fs, f } = darkest || lightest || furs[0];
            const nm = f.name ? f.name + ' ' : '', ga = houseJosa(f.n, '이', '가');
            const base = [fs.wall, fs.floor].filter(Boolean);
            if (darkest) out.push(`${fs.name}의 ${nm}${f.n}${ga} 가장 짙은 색이라, 커튼이 과하게 부딪히지 않도록 균형을 맞췄습니다.`);
            else if (lightest) out.push(`${fs.name}의 ${nm}${f.n}${ga} 가장 밝은 색이라, 커튼도 전체 밝기 흐름에 맞춰 골랐습니다.`);
            else if (base.length && Math.min(...base.map(o => whyDE(f, o))) <= HOUSE_FUR_NEAR) out.push(`${fs.name}의 ${f.n}${houseJosa(f.n, '은', '는')} 벽·바닥과 비슷한 색이라, 공간이 한 톤으로 이어집니다.`);
            else out.push(`${fs.name}의 ${nm}${f.n}${houseJosa(f.n, '은', '는')} 벽·바닥 색 사이에서 또렷하게 중심을 잡아 줍니다.`);
        }
    }
    return houseMoodLines(sp).concat(out.slice(0, 3));      // 118번
}
// 색 지도 (132번, 시안 131_최종제안_흐름_시안_v2 2장): '분석 화면의 말'을 '도록의 말'로
//  점·범례 대신 실제 색 조각 — 원단은 세로로 긴 조각(28×40), 벽·바닥은 네모(28×28). 모양이 범례를 대신해 범례는 없음. 가구는 넣지 않음
//  격자는 가운데 십자 두 줄만 초세선, 축 말은 네 끝에 15px. 공간마다 벽 → 바닥을 잇는 선 하나(두 번째 공간부터 점선)
//  이름표는 명조 17 이름 + 고딕 15 색 이름(muted), 조각·다른 이름표와 겹치지 않는 자리로. 900×520 좌표, ctx는 미리 옮기고 늘려 둠
const HOUSE_MAP_W = 900, HOUSE_MAP_H = 520;
const HOUSE_LINE_NEAR = 7;       // 원단이 벽–바닥 선에서 이 안(밝기·따뜻함 칸 거리)이면 "선 가까이"
const HOUSE_MAP_LEAD = '선은 공간마다 벽 색과 바닥 색을 이어, 두 색의 관계를 보여 줍니다. 커튼이 선 가까이 있으면 벽과 바닥을 자연스럽게 잇고, 선에서 멀어질수록 공간이 차분하고 깊어지거나 창가가 포인트가 됩니다.';      // 148·394번
//  o.sel (141번): 고른 공간 번호 — 그 공간만 조각·선이 진하고 이름표(품목 + 색 이름), 나머지는 흐리게(18%) 자리만. 누를 자리 [{x1,y1,x2,y2,room}]를 돌려줌
//  o: { W, H, nf, cf } — 저장 이미지는 지도를 줄이지 않고 종이 글자(75번 F4)로 그림. 없으면 화면 크기(900×520 · 17 · 15)
function drawHouseMap(ctx, sp, bg, o) {
    o = o || {};
    const W = o.W || HOUSE_MAP_W, H = o.H || HOUSE_MAP_H, P = { l: 112, r: 112, t: 58, b: 58 };
    const SERIF = '"Noto Serif KR","Nanum Myeongjo",Batang,serif';
    const SANS = 'Pretendard,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
    const INK = '#2a2723', MUTED = '#66615b', PAPER = bg || '#fdfcfa';
    const NF = o.nf || 17, CF = o.cf || 15, AF = o.cf || 15;
    // 표시할 조각: 벽·바닥(같은 색이면 공간을 넘어 하나) · 원단(같은 원단·같은 색이면 하나, "거실·안방 속지")
    const marks = [], seen = {};
    sp.forEach((s, si) => {
        [['벽', s.wall], ['바닥', s.floor]].forEach(([k, c]) => {
            if (!c) return;
            const key = k + c.hex;
            if (seen[key]) { seen[key].who.push(s.name); seen[key].rooms.push(si); return; }
            marks.push(seen[key] = { t: 's', c, k, cn: c.name || '', who: [s.name], rooms: [si] });
        });
        s.fabs.forEach(f => {
            if (!f.lab) return;
            const key = 'f' + f.k + f.fabricId + '|' + f.colorName;
            if (seen[key]) { if (!seen[key].who.includes(s.name)) { seen[key].who.push(s.name); seen[key].rooms.push(si); } return; }
            marks.push(seen[key] = { t: 'c', c: Object.assign({ hex: f.hex }, f.lab), k: f.k, cn: f.cn || '', who: [s.name], rooms: [si] });
        });
    });
    // 190번: 4막 "왜 이 셋인가요" — o.seats(그 공간 겉지의 세 자리)를 원단 조각처럼 그리고 이름표는 색 이름. 최종 제안은 o.seats가 없어 그대로
    (o.seats || []).forEach((x, i) => marks.push({ t: 'c', c: { hex: x.hex, L: x.L, a: x.a, b: x.b }, k: x.name, cn: '', who: [], rooms: [0], seat: i }));
    if (!marks.length) return [];
    const SEL = typeof o.sel === 'number' ? o.sel : null;      // 141번
    const act = m => SEL === null || m.rooms.includes(SEL);
    // 190번: 흐린 점(o.dots)도 눈금에 넣음 — 세 자리와 벽·바닥만으로 잡으면 작은 차이가 크게 벌어져 보임
    const Ls = marks.map(m => m.c.L).concat((o.dots || []).map(d => d.L)), bs = marks.map(m => m.c.b).concat((o.dots || []).map(d => d.b));
    let Lmin = Math.min(...Ls) - 3, Lmax = Math.max(...Ls) + 3, bmin = Math.min(...bs) - 3, bmax = Math.max(...bs) + 3;
    // 색이 몇 개 안 되거나 서로 가까우면 조금 벌어진 것도 크게 보이므로 눈금 폭을 조금은 남김
    if (Lmax - Lmin < 24) { const m = (Lmax + Lmin) / 2; Lmin = m - 12; Lmax = m + 12; }
    if (bmax - bmin < 14) { const m = (bmax + bmin) / 2; bmin = m - 7; bmax = m + 7; }
    const X = b => P.l + (b - bmin) / (bmax - bmin) * (W - P.l - P.r), Y = L => P.t + (Lmax - L) / (Lmax - Lmin) * (H - P.t - P.b);
    const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    // 가운데 십자 두 줄 (초세선) + 네 끝의 축 말
    ctx.strokeStyle = 'rgba(42,39,35,0.18)'; ctx.lineWidth = 0.5; ctx.setLineDash([]);
    line(P.l - 20, H / 2, W - P.r + 20, H / 2); line(W / 2, P.t - 22, W / 2, H - P.b + 22);
    ctx.font = `400 ${AF}px ${SANS}`; ctx.fillStyle = MUTED;
    ctx.textAlign = 'center'; ctx.fillText('밝은 색', W / 2, AF); ctx.fillText('짙은 색', W / 2, H - 4);
    ctx.textAlign = 'left'; ctx.fillText('차가운 색', 0, H / 2 + 5);
    ctx.textAlign = 'right'; ctx.fillText('따뜻한 색', W, H / 2 + 5);
    const aw = s => ctx.measureText(s).width;
    const axisBoxes = [
        { x1: W / 2 - aw('밝은 색') / 2, y1: 0, x2: W / 2 + aw('밝은 색') / 2, y2: AF + 4 },
        { x1: W / 2 - aw('짙은 색') / 2, y1: H - 4 - AF, x2: W / 2 + aw('짙은 색') / 2, y2: H },
        { x1: 0, y1: H / 2 - AF + 2, x2: aw('차가운 색'), y2: H / 2 + 8 },
        { x1: W - aw('따뜻한 색'), y1: H / 2 - AF + 2, x2: W, y2: H / 2 + 8 }
    ];
    // 자리 + 겹친 조각 밀기
    const pts = marks.map(m => ({ m, x: X(m.c.b), y: Y(m.c.L), hw: 14, hh: m.t === 'c' ? 20 : 14 }));
    for (let k = 0; k < 80; k++) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], c = pts[j], dx = c.x - a.x, dy = c.y - a.y;
        const ox = a.hw + c.hw + 8 - Math.abs(dx), oy = a.hh + c.hh + 8 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) { const s = (dx >= 0 ? 1 : -1) * ox / 2; a.x -= s; c.x += s; }
        else { const s = (dy >= 0 ? 1 : -1) * oy / 2; a.y -= s; c.y += s; }
    }
    pts.forEach(p => { p.x = Math.max(P.l - 24, Math.min(W - P.r + 24, p.x)); p.y = Math.max(P.t, Math.min(H - P.b, p.y)); });
    // 공간마다 벽 → 바닥을 잇는 선 (첫 공간은 실선, 다음 공간부터 점선)
    ctx.strokeStyle = '#b7a48d'; ctx.lineWidth = 1;
    let nLine = 0;
    sp.forEach((s, si) => {
        const w = pts.find(p => p.m.t === 's' && p.m.k === '벽' && p.m.rooms.includes(si));
        const f = pts.find(p => p.m.t === 's' && p.m.k === '바닥' && p.m.rooms.includes(si));
        if (!w || !f) return;
        const on = SEL === null || SEL === si;      // 141번: 고른 공간 선은 조금 짙고 굵게, 나머지는 흐리게
        ctx.setLineDash(SEL === null && nLine ? [4, 4] : []);
        ctx.globalAlpha = on ? 1 : 0.18;
        ctx.strokeStyle = SEL !== null && on ? '#8c7a66' : '#b7a48d'; ctx.lineWidth = SEL !== null && on ? 1.5 : 1;
        line(w.x, w.y, f.x, f.y);
        ctx.globalAlpha = 1;
        nLine++;
    });
    ctx.setLineDash([]);
    // 190번: o.dots(나머지 원단 색)는 흐린 점, 조각보다 아래
    (o.dots || []).forEach(d => {
        if (d.L < Lmin || d.L > Lmax || d.b < bmin || d.b > bmax) return;
        ctx.globalAlpha = 0.35; ctx.fillStyle = d.hex;
        ctx.beginPath(); ctx.arc(X(d.b), Y(d.L), 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // 색 조각 (벽·바닥 네모 먼저, 원단 긴 조각은 위에)
    const chip = p => {
        const w = p.hw * 2, h = p.hh * 2, x = p.x - p.hw, y = p.y - p.hh;
        ctx.fillStyle = p.m.c.hex; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(42,39,35,0.22)'; ctx.lineWidth = 0.5; ctx.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
    };
    ctx.globalAlpha = 0.18; pts.filter(p => !act(p.m)).forEach(chip); ctx.globalAlpha = 1;      // 141번: 흐린 공간 먼저, 고른 공간은 위에
    pts.filter(p => act(p.m) && p.m.t !== 'c').forEach(chip);
    pts.filter(p => act(p.m) && p.m.t === 'c').forEach(chip);
    // 이름표: 오른쪽 → 왼쪽 → 위 → 아래 → 비스듬히 중 조각·다른 이름표와 안 겹치는 자리 (원단 이름표 먼저)
    const boxes = pts.map(p => ({ x1: p.x - p.hw, y1: p.y - p.hh, x2: p.x + p.hw, y2: p.y + p.hh })).concat(axisBoxes);
    const over = q => boxes.reduce((a, o) => a + Math.max(0, Math.min(q.x2 + 6, o.x2) - Math.max(q.x1 - 6, o.x1)) * Math.max(0, Math.min(q.y2 + 4, o.y2) - Math.max(q.y1 - 4, o.y1)), 0)
        + ((q.x1 < 2 || q.x2 > W - 2 || q.y1 < 0 || q.y2 > H) ? 1e6 : 0);
    const put = p => {
        const name = SEL !== null ? ticketKindSay(p.m.k) : (p.m.t === 's' && p.m.who.length === sp.length && sp.length > 1) ? ticketKindSay(p.m.k) : p.m.who.join('·') + ' ' + ticketKindSay(p.m.k);
        ctx.font = `400 ${NF}px ${SERIF}`; const wN = ctx.measureText(name).width;
        ctx.font = `400 ${CF}px ${SANS}`; const wC = p.m.cn ? ctx.measureText(p.m.cn).width + 6 : 0;
        const tw = wN + wC, g = 10, mid = p.y + NF * 0.35;
        const cands = [
            [p.x + p.hw + g, mid, 'left'], [p.x - p.hw - g, mid, 'right'],
            [p.x, p.y - p.hh - 8, 'center'], [p.x, p.y + p.hh + 6 + NF, 'center'],
            [p.x + p.hw + g, p.y - p.hh + 4, 'left'], [p.x + p.hw + g, p.y + p.hh + 8, 'left'],
            [p.x - p.hw - g, p.y - p.hh + 4, 'right'], [p.x - p.hw - g, p.y + p.hh + 8, 'right']
        ];
        let pick = null, best = null, bestQ = null;
        for (const cd of cands) {
            const x1 = cd[2] === 'left' ? cd[0] : (cd[2] === 'right' ? cd[0] - tw : cd[0] - tw / 2);
            const q = { x1, y1: cd[1] - NF, x2: x1 + tw, y2: cd[1] + 4 };
            const v = over(q);
            if (best === null || v < best) { best = v; pick = cd; bestQ = q; }
            if (v === 0) break;
        }
        boxes.push(bestQ);
        ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = PAPER;
        ctx.font = `400 ${NF}px ${SERIF}`; ctx.strokeText(name, bestQ.x1, pick[1]); ctx.fillStyle = INK; ctx.fillText(name, bestQ.x1, pick[1]);
        if (p.m.cn) { ctx.font = `400 ${CF}px ${SANS}`; ctx.strokeText(p.m.cn, bestQ.x1 + wN + 6, pick[1]); ctx.fillStyle = MUTED; ctx.fillText(p.m.cn, bestQ.x1 + wN + 6, pick[1]); }
    };
    pts.filter(p => act(p.m) && p.m.t === 'c').forEach(put);
    pts.filter(p => act(p.m) && p.m.t !== 'c').forEach(put);
    return pts.map(p => ({ x1: p.x - p.hw - 4, y1: p.y - p.hh - 4, x2: p.x + p.hw + 4, y2: p.y + p.hh + 4, room: p.m.rooms.includes(SEL) ? SEL : p.m.rooms[0], seat: p.m.seat }));      // 190번: seat = 세 자리 조각이면 자리 번호
}
// 공간의 색과 빛 공간별 문장 (132번 → 194번): 품목마다 한 줄 [{ k, text }]. 4막 이유 한 줄(color-pick.js whyLineFor)을 먼저, 못 찾으면 벽–바닥 선 계산 문장(예전 말, 주어 없이)
//  벽·바닥을 둘 다 잰 공간만. [{ name, parts: [{ k, text }], text }]
function houseRoomLines(sp) {
    const out = [];
    const cp = window.conciergeCore && window.conciergeCore.colorPick;
    sp.forEach(s => {
        const w = s.wall, fl = s.floor, fabs = s.fabs.filter(f => f.lab).slice().sort((x, y) => ({ 속지: 0, 겉지: 1 }[x.k] ?? 2) - ({ 속지: 0, 겉지: 1 }[y.k] ?? 2));
        if (!w || !fl || !fabs.length) return;
        const vx = fl.b - w.b, vy = fl.L - w.L, vv = (vx * vx + vy * vy) || 1;
        const pos = fabs.map(f => {
            const t = Math.max(0, Math.min(1, ((f.lab.b - w.b) * vx + (f.lab.L - w.L) * vy) / vv));
            const dL = f.lab.L - (w.L + vy * t), db = f.lab.b - (w.b + vx * t);
            return { f, t, d: Math.hypot(dL, db), dL, db };
        });
        const sayOf = x => {
            const { f, t, d, dL, db } = x;
            if (d <= HOUSE_LINE_NEAR) {
                if (t <= 0.25) return '벽과 아주 가까운 색이라, 닫아 두면 창 쪽이 벽과 하나로 보입니다.';
                if (t >= 0.75) return '바닥 가까운 색이라, 닫아 두면 창 쪽이 바닥과 이어져 보입니다.';
                return '벽과 바닥 사이의 색이라, 닫아도 공간이 하나로 이어져 보입니다.';
            }
            if (Math.abs(dL) >= Math.abs(db)) {
                if (dL < 0 && typeof pointVivid === 'function' && pointVivid(f.lab)) return '짙고 또렷한 색이라, 창가에 포인트가 됩니다.';      // 183번: 와인처럼 또렷한 짙은 색은 무게가 아니라 포인트 (차콜과 같은 말이 되지 않게)
                if (dL < 0) return f.lab.L < fl.L ? '바닥보다 짙은 색이라, 창가가 깊이감 있게 중심을 잡아 줍니다.' : '벽·바닥보다 짙은 색이라, 공간이 차분하고 안정감 있어 보입니다.';      // 394·395번
                return f.lab.L > w.L ? '벽보다 밝은 색이라, 닫아 두면 창 쪽이 환하게 보입니다.' : '벽·바닥보다 밝은 색이라, 창 쪽이 한결 환해 보입니다.';
            }
            if (typeof pointVivid === 'function' && !pointVivid(f.lab)) return `벽과 바닥보다 ${db > 0 ? '따뜻한' : '차가운'} 쪽이지만 색이 옅어, 공간이 ${db > 0 ? '포근해' : '차분해'} 보입니다.`;      // 160번: 회색을 포인트라 하지 않음
            return `벽과 바닥보다 ${db > 0 ? '따뜻한' : '차가운'} 색이라, 창가에 포인트가 됩니다.`;
        };
        const parts = pos.map(x => {
            const wLine = cp && cp.whyLineFor ? cp.whyLineFor(s.raw, x.f.k, x.f.fabricId, x.f.colorName) : '';
            return { k: x.f.k, text: wLine || sayOf(x), fabricId: x.f.fabricId, colorName: x.f.colorName };      // 345번: 어느 원단의 줄인지도 같이(화면 '공간 제안'이 이유가 빈 원단에 이 줄을 넣음)
        }).filter(p => p.text);
        if (!parts.length) return;
        out.push({ name: s.name, parts, text: parts.map(p => p.text).join(' ') });
    });
    return out;
}
// 공간의 색과 빛 장 (132번 → 141번 B-4 결정): 저장 이미지·인쇄·카톡 이미지는 사분면 지도 대신 무드보드
//  235번(11-12 사장님 A형): 공간마다 이름(F3 명조, 그림 가운데 높이) | 창가 그림(띠 자리, 화면과 같은 비율) | 그림 아래 문장(F4, 옅게) → 집 전체 총평
//  칸 이름 줄은 없음(그림이 대신 말함). 예전 띠(194번)의 HOUSE_MB_COLS · houseMoodParts는 남겨 두었지만 이제 안 씀
//  화면(지도, 한 공간씩 진하게)과 순서만 같고 모양은 다름 — 80번 원칙의 의도한 예외(141번)
const HOUSE_MB_COLS = [['벽', 34], ['속지', 22], ['겉지', 22], ['바닥', 22]];
const HOUSE_MEASURED_NOTE = '벽과 바닥의 색은 상담 자리에서 정밀하게 측정한 값이며, 실제 커튼은 조명과 햇빛 아래 실물 샘플을 함께 보고 최종 확인합니다.';      // 194·395번
function houseMoodParts(s) {
    const okHex = h => /^#[0-9a-f]{6}$/i.test(h || '');
    const fab = k => { const f = s.fabs.find(x => x.k === k && okHex(x.hex)); return f ? f.hex : null; };
    const wall = s.wall ? s.wall.hex : null, floor = s.floor ? s.floor.hex : null;
    const hasCurtain = s.fabs.some(x => x.k === '속지' || x.k === '겉지');
    if (!hasCurtain && s.fabs.some(x => x.k === '블라인드')) return { odd: true, parts: [[wall, 34, '벽'], [fab('블라인드'), 44, '블라인드'], [floor, 22, '바닥']] };
    return { odd: false, parts: [[wall, 34, '벽'], [fab('속지'), 22, '속지'], [fab('겉지'), 22, '겉지'], [floor, 22, '바닥']] };
}
// 235번: 공간의 색과 빛 — 띠 대신 창가 그림 (11-12 사장님 A형: 띠 자리에 넓은 그림, 글은 아래). 시안: 시안/공간의색과빛_창가그림_시안.html 의 A
//  정면 그림 한 장: 벽이 바탕 · 아래 바닥 띠 · 가운데 창(유리) → 속지가 창을 덮어 비침 → 겉지 두 폭을 양옆으로 걷어 둠. 블라인드만인 공간은 창 안에 블라인드
//  그림은 houseScene 하나(도형 목록)로 정하고, 화면은 houseSceneSvg(final.js), 종이는 drawHouseScene(planHouse)가 같은 도형을 그림 → 화면·종이 같은 모양
//  색: 벽·바닥 = 잰 색(못 잰 곳은 무채색 #EFECE6 · #D8D2C8 — 색을 지어내지 않음), 원단 = 고른 원단 색. 커튼이 있는 공간은 블라인드를 그리지 않음(예전 띠와 같음)
const HOUSE_SCENE_W = 960, HOUSE_SCENE_H = 150;      // 그림 비율 (화면은 이 비율로 폭에 맞추고, 종이도 같은 비율)
function houseSceneColors(s) {
    const okHex = h => /^#[0-9a-f]{6}$/i.test(h || '');
    const fab = k => s.fabs.find(x => x.k === k && okHex(x.hex));
    const hasCurtain = s.fabs.some(x => x.k === '속지' || x.k === '겉지');
    const sh = fab('속지'), dr = fab('겉지'), bl = hasCurtain ? null : fab('블라인드');
    const f = bl && typeof FABRIC_DB !== 'undefined' ? FABRIC_DB.find(x => x.id === bl.fabricId) : null;
    return {
        wall: s.wall ? s.wall.hex : '#EFECE6', floor: s.floor ? s.floor.hex : '#D8D2C8',
        sheer: sh ? sh.hex : null, drape: dr ? dr.hex : null,
        blind: bl ? bl.hex : null, blindKind: f && typeof blindKind === 'function' ? blindKind(f) : null
    };
}
// 도형 목록 [{ x, y, w, h, fill, op, line }] — fill: '#hex' 또는 { v(세로면 true), stops: [[0~1, '#hex'], …] } · line: 테두리 굵기(속은 비움) · op: 투명도
function houseScene(c, W, H) {
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const hx = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const mix = (h, to, t) => { const a = rgb(h), b = rgb(to); return hx(a.map((v, i) => v + (b[i] - v) * t)); };
    const shade = (h, t) => t >= 0 ? mix(h, '#ffffff', t) : mix(h, '#000000', -t);
    const folds = (col, n, amp) => {      // 주름 결: 가로 방향으로 밝게·어둡게 번갈아
        const stops = [];
        for (let i = 0; i <= n * 8; i++) { const p = i / (n * 8), v = Math.sin(p * n * Math.PI * 2); stops.push([p, shade(col, v > 0 ? v * amp * 0.8 : v * amp)]); }
        return { v: false, stops };
    };
    const floorH = Math.round(H * 0.17), fy = H - floorH, railY = Math.round(H * 0.09);
    const winW = Math.round(W * (W / H > 3 ? 0.30 : 0.46)), wx1 = Math.round((W - winW) / 2), wx2 = wx1 + winW;
    const wy1 = Math.round(H * 0.15), wy2 = fy - Math.round(H * 0.12), hemY = fy - 3;      // 커튼은 바닥 바로 위까지
    const out = [
        { x: 0, y: 0, w: W, h: fy, fill: { v: true, stops: [[0, shade(c.wall, -0.03)], [1, c.wall]] } },      // 벽
        { x: 0, y: fy, w: W, h: floorH, fill: { v: true, stops: [[0, shade(c.floor, 0.06)], [1, shade(c.floor, -0.10)]] } },      // 바닥
        { x: 0, y: fy - 4, w: W, h: 4, fill: shade(c.wall, -0.07) },      // 걸레받이
        { x: wx1, y: wy1, w: winW, h: wy2 - wy1, fill: { v: true, stops: [[0, '#d6e2e8'], [1, '#eef2f2']] } },      // 유리
        { x: wx1 + winW / 2 - 1, y: wy1, w: 2, h: wy2 - wy1, fill: shade(c.wall, -0.10) },      // 창 가운데 살
        { x: wx1 - 3, y: wy1 - 3, w: winW + 6, h: wy2 - wy1 + 6, fill: shade(c.wall, -0.14), line: 3 }      // 창틀
    ];
    if (c.blind) {
        const by2 = wy1 + Math.round((wy2 - wy1) * 0.72), n = Math.max(6, Math.round((by2 - wy1) / 7)), bh = (by2 - wy1) / n;
        out.push({ x: wx1 - 4, y: wy1 - 5, w: winW + 8, h: 6, fill: shade(c.blind, -0.12) });      // 위 레일
        if (c.blindKind === 'combi') {      // 콤비: 솔리드 · 쉬어 줄 번갈아
            for (let i = 0; i < n; i++) out.push({ x: wx1, y: wy1 + bh * i, w: winW, h: bh + 0.3, fill: c.blind, op: i % 2 ? 0.55 : 1 });
        } else {      // 롤 등: 한 면 · 우드·알루미늄은 날개 선
            out.push({ x: wx1, y: wy1, w: winW, h: by2 - wy1, fill: c.blind });
            if (c.blindKind === 'wood' || c.blindKind === 'alu') for (let i = 1; i < n; i++) out.push({ x: wx1, y: wy1 + bh * i, w: winW, h: 1, fill: shade(c.blind, -0.14) });
        }
        out.push({ x: wx1, y: by2, w: winW, h: 3, fill: shade(c.blind, -0.18) });      // 아래 바
    } else if (c.sheer || c.drape) {
        const s1 = wx1 - Math.round(winW * 0.20), s2 = wx2 + Math.round(winW * 0.20);
        out.push({ x: s1 - 4, y: railY - 2, w: s2 - s1 + 8, h: 3, fill: shade(c.wall, -0.32), op: 0.6 });      // 레일
        if (c.sheer) out.push({ x: s1, y: railY, w: s2 - s1, h: hemY - railY, fill: folds(c.sheer, Math.round(winW / 11), 0.05), op: 0.86 });      // 속지: 창을 덮어 비침
        if (c.drape) {      // 겉지: 두 폭을 양옆으로 걷어 둠
            const pw = Math.round(winW * 0.24), fd = folds(c.drape, 4, 0.10);
            out.push({ x: s1 - 2, y: railY, w: pw, h: hemY - railY, fill: fd }, { x: s2 + 2 - pw, y: railY, w: pw, h: hemY - railY, fill: fd });
        }
    }
    return out;
}
let houseSceneUid = 0;      // 화면에 그림이 여럿이어도 색 번짐(그라데이션) 이름이 겹치지 않게
function houseSceneSvg(s, W0, H0) {      // 화면(final.js): 비율 960:150 그대로 — 칸(.jg-mb-pic)이 같은 비율이라 잘리지 않음 · 345번: 크기를 주면 그 비율로(공간 한 장의 16:9 칸 = 960 × 540)
    const W = W0 || HOUSE_SCENE_W, H = H0 || HOUSE_SCENE_H, id = 'hs' + (houseSceneUid++), n = v => +Number(v).toFixed(2);
    let defs = '', body = '';
    houseScene(houseSceneColors(s), W, H).forEach((p, i) => {
        let fill = p.fill;
        if (typeof fill !== 'string') {
            defs += `<linearGradient id="${id}g${i}" x1="0" y1="0" x2="${fill.v ? 0 : 1}" y2="${fill.v ? 1 : 0}">` + fill.stops.map(st => `<stop offset="${(st[0] * 100).toFixed(2)}%" stop-color="${st[1]}"/>`).join('') + '</linearGradient>';
            fill = `url(#${id}g${i})`;
        }
        const op = p.op != null ? ` opacity="${p.op}"` : '';
        body += p.line ? `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(p.w)}" height="${n(p.h)}" fill="none" stroke="${fill}" stroke-width="${p.line}"${op}/>`
            : `<rect x="${n(p.x)}" y="${n(p.y)}" width="${n(p.w)}" height="${n(p.h)}" fill="${fill}"${op}/>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${defs ? '<defs>' + defs + '</defs>' : ''}${body}</svg>`;
}
function drawHouseScene(c, s, X, Y, W, H) {      // 종이(planHouse): 같은 도형을 캔버스에
    c.save();
    c.beginPath(); c.rect(X, Y, W, H); c.clip();
    houseScene(houseSceneColors(s), W, H).forEach(p => {
        let fill = p.fill;
        if (typeof fill !== 'string') {
            const g = fill.v ? c.createLinearGradient(0, Y + p.y, 0, Y + p.y + p.h) : c.createLinearGradient(X + p.x, 0, X + p.x + p.w, 0);
            fill.stops.forEach(st => g.addColorStop(st[0], st[1]));
            fill = g;
        }
        c.globalAlpha = p.op != null ? p.op : 1;
        if (p.line) { c.strokeStyle = fill; c.lineWidth = p.line; c.strokeRect(X + p.x, Y + p.y, p.w, p.h); }
        else { c.fillStyle = fill; c.fillRect(X + p.x, Y + p.y, p.w, p.h); }
    });
    c.restore();
}
function planHouse(data) {
    const sp = houseSpacesOf(data), brief = houseBrief(sp), roomLines = houseRoomLines(sp);
    const DARK = '#2a2723', MUTED = '#66615b', LINE = '#dfdbd4';
    const W = PAPER_W, CX = TICKET_PAD, RX = W - TICKET_PAD, CW = RX - CX;
    const fName = `400 ${PAPER_F3}px ${PAPER_SERIF}`, fBody = `400 ${PAPER_F4}px ${PAPER_SANS}`, fBrief = `400 ${PAPER_F4}px ${PAPER_SERIF}`, fKey = `400 ${Math.round(PAPER_F4 * 0.85)}px ${PAPER_SANS}`;
    const LH4 = 34, NAME_W = 150, COL_G = 36, SX = CX + NAME_W + COL_G, SW = RX - SX, SH = 72, GAP = 3;
    const meas = document.createElement('canvas').getContext('2d');
    const wrap = (str, maxW, font) => {
        meas.font = font;
        const lines = []; let cur = '';
        for (const word of String(str).split(' ')) {
            const test = cur ? cur + ' ' + word : word;
            if (meas.measureText(test).width <= maxW || !cur) { cur = test; continue; }
            lines.push(cur); cur = word;
        }
        if (cur) lines.push(cur);
        return lines;
    };
    const cells = parts => {      // 띠 칸 자리 [{x, w, hex, k}]
        const tot = parts.reduce((a, p) => a + p[1], 0), free = SW - GAP * (parts.length - 1);
        let x = SX;
        return parts.map(p => { const w = free * p[1] / tot, o = { x, w, hex: p[0], k: p[2] }; x += w + GAP; return o; });
    };
    let y = TICKET_HEAD_Y + 34;      // 235번: 칸 이름 줄 없음(그림이 대신 말함)
    const KEY_W = 92;      // 194번: 이름표 폭 (SX: key는 fKey·MUTED, SX + KEY_W: 글은 fBody·MUTED) · 235번: 64 → 92 ('블라인드' 네 글자가 글과 겹쳐서)
    const PH = Math.round(SW * HOUSE_SCENE_H / HOUSE_SCENE_W);      // 235번: 창가 그림 높이 (화면과 같은 비율)
    const STW = Math.min(SW, 650), STH = Math.round(STW * 350 / 520);      // 269번: 그 방 그림(520 × 350)의 크기
    const rows = sp.map(s => {
        const ln = roomLines.find(r => r.name === s.name);
        const o = { s, stripY: y, still: (data.stills && data.stills[s.name]) || null };      // 269번: 그 방 그림(있으면 창가 그림 대신)
        const ph = o.still ? STH : PH;
        o.nameY = o.still ? y + Math.round(PAPER_F3 * 0.85) + 4 : y + Math.round(PH / 2 + PAPER_F3 * 0.35);      // 이름은 그림 가운데 높이 (화면 A형과 같음) · 269번: 방 그림이면 위로 맞춤(화면과 같음)
        let ty = y + ph;
        if (o.odd) { o.keyY = ty + 8 + PAPER_F4 * 0.85; ty = o.keyY; }
        const lines = [];
        if (ln && ln.parts) {
            ln.parts.forEach(p => {
                const sub = wrap(p.text, SW - KEY_W, fBody);
                sub.forEach((t, i) => lines.push({ key: i === 0 ? ticketKindSay(p.k || '') : '', t }));
            });
        }
        o.lines = lines;
        o.textY = ty + 14 + PAPER_F4;
        const end = o.lines.length ? o.textY + (o.lines.length - 1) * LH4 : ty;
        y = Math.max(end, o.nameY) + 40;
        return o;
    });
    const bLines = brief.length ? wrap(brief.join(' '), CW, fBrief) : [];
    const briefLineY = y, bY = y + 26 + PAPER_F4;
    if (bLines.length) y = bY + (bLines.length - 1) * LH4 + 10;
    const hasMeasured = sp.some(s => s.wall && s.floor);      // 194번(E): 벽·바닥을 둘 다 잰 공간이 하나라도 있을 때만
    const noteLines = hasMeasured ? wrap(HOUSE_MEASURED_NOTE, CW, fKey) : [];      // 395번: 긴 측정 안내 줄바꿈
    const noteY = hasMeasured ? (bLines.length ? y + 34 : briefLineY + 26 + Math.round(PAPER_F4 * 0.85)) : 0;
    if (noteLines.length) y = noteY + (noteLines.length - 1) * LH4 + 10;
    const pages = [{ rows: [], y: y + 10 }];
    const draw = (c, pi, label) => {
        const t = drawWhy(c, data, W, false, '공간의 색과 빛');      // 65번
        t.hdr();
        c.textAlign = 'left';
        rows.forEach(o => {
            c.font = fName; c.fillStyle = DARK; c.fillText(o.s.name, CX, o.nameY);
            if (o.still) c.drawImage(o.still, SX, o.stripY, STW, STH);      // 269번: 그 방 그림
            else drawHouseScene(c, o.s, SX, o.stripY, SW, PH);      // 235번: 띠 대신 창가 그림
            o.lines.forEach((ln, i) => {
                const py = o.textY + i * LH4;
                if (ln.key) { c.font = fKey; c.fillStyle = MUTED; c.fillText(ln.key, SX, py); }
                c.font = fBody; c.fillStyle = MUTED; c.fillText(ln.t, SX + KEY_W, py);
            });
        });
        if (bLines.length) {
            c.strokeStyle = LINE; c.lineWidth = 0.6; c.beginPath(); c.moveTo(CX, briefLineY); c.lineTo(RX, briefLineY); c.stroke();
            c.font = fBrief; c.fillStyle = DARK; c.textAlign = 'left';
            bLines.forEach((ln, i) => c.fillText(ln, CX, bY + i * LH4));
        }
        if (noteLines.length) {
            c.font = fKey; c.fillStyle = MUTED; c.textAlign = 'left';
            noteLines.forEach((ln, i) => c.fillText(ln, CX, noteY + i * LH4));
        }
        label();
    };
    return { fits: true, pages, draw };
}
// 우리 집 색 쪽(들): { count, draw(opts, before, total) → canvas[] }. 생기지 않으면 count 0
function buildHouseCanvases(data, opts) {
    if (!houseShows(data, opts)) return { count: 0, draw: () => [] };
    const plan = planHouse(data);
    return {
        count: plan.pages.length,
        draw(o, total, before) {      // before: 앞에 있는 쪽 수 (표지, 80번)
            const pr = (o && o.pixelRatio) || 1;
            return plan.pages.map((pg, pi) => {
                const H = Math.ceil(pg.y + 90);
                const canvas = document.createElement('canvas');
                canvas.width = TICKET_W * pr; canvas.height = Math.round(H * PAPER_K * pr);
                const ctx = canvas.getContext('2d');
                ctx.scale(PAPER_K * pr, PAPER_K * pr);
                ctx.fillStyle = '#fdfcfa'; ctx.fillRect(0, 0, PAPER_W, H);
                ctx.textBaseline = 'alphabetic';
                plan.draw(ctx, pi, () => {
                    if (total < 2) return;
                    ctx.font = `400 ${PAPER_F4}px Pretendard,"Noto Sans KR","Malgun Gothic",sans-serif`; ctx.fillStyle = '#66615b'; ctx.textAlign = 'center';
                    ctx.fillText(`${pi + 1 + (before || 0)} / ${total}`, PAPER_W / 2, H - 30);
                });
                return canvas;
            });
        }
    };
}

// ==============================================================
// 80번: 저장 이미지를 화면 최종 제안(76~79번 도록)과 같은 순서·모양으로
//  조각보 표지 → 공간의 색과 빛 → 공간별 쇼룸 시트 → 견적서(+ 마무리 시)
//  조각보 나눔·쇼룸 시트 내용은 화면과 같은 함수(concierge.jogakbo · showroomRows)를 씀
// ==============================================================
const PAPER_HL = 1 / PAPER_K;      // 화면 0.5px 초세선 = 저장 이미지(폭 1080 → 탭 폭 540)에서 1칸
const PAPER_SERIF = '"Noto Serif KR","Nanum Myeongjo",Batang,serif';
const PAPER_SANS = 'Pretendard,"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
function paperCanvas(H, pr) {
    const canvas = document.createElement('canvas');
    canvas.width = TICKET_W * pr; canvas.height = Math.round(H * PAPER_K * pr);
    const ctx = canvas.getContext('2d');
    ctx.scale(PAPER_K * pr, PAPER_K * pr);
    ctx.fillStyle = '#fdfcfa'; ctx.fillRect(0, 0, PAPER_W, H);
    ctx.textBaseline = 'alphabetic';
    return { canvas, ctx };
}
// 211번: 실물 견본(아직 안 고른 원단) 칸 — 화면 HATCH와 같은 빗금(종이색 바탕 + 6px 폭 옅은 줄, 135°)
function paperHatch(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#fdfcfa'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#efe7da'; ctx.lineWidth = 6;
    for (let d = -h; d < w + h; d += 12 * Math.SQRT2) { ctx.beginPath(); ctx.moveTo(x + d, y); ctx.lineTo(x + d - h, y + h); ctx.stroke(); }
    ctx.restore();
}
// 원단 칸: 사진이 있으면 가운데를 잘라 채우고, 없으면 원단 색. 테두리는 초세선
function paperSwatch(ctx, it, photos, x, y, w, h) {
    if (it && it.sampleBlind) paperHatch(ctx, x, y, w, h);      // 211번
    else { ctx.fillStyle = (it && it.fill) || '#d9cdbb'; ctx.fillRect(x, y, w, h); }
    const ph = it && photos && photos[it.photoKey];
    if (ph) {
        const sw = ph.naturalWidth, sh = ph.naturalHeight, k = Math.max(w / sw, h / sh), cw = w / k, ch = h / k;
        ctx.drawImage(ph, (sw - cw) / 2, (sh - ch) / 2, cw, ch, x, y, w, h);
    }
    ctx.strokeStyle = 'rgba(42,39,35,0.14)'; ctx.lineWidth = PAPER_HL; ctx.strokeRect(x + PAPER_HL / 2, y + PAPER_HL / 2, w - PAPER_HL, h - PAPER_HL);
}
// 142번(B-5) 표지 그림 아래 한 줄('공간의 색으로 그린 그림입니다')은 457번(결정 #750)에서 뺌 — 화면 · 저장 이미지 둘 다
// [표지] Re.dam 로고 + 16:10 조각보 (화면 .jg-canvas와 같은 나눔, 조각 사이 틈)
function buildCoverCanvas(data, pr) {
    const C = window.concierge;
    if (!C || typeof C.jogakbo !== 'function') return null;
    const jg = C.jogakbo(data);      // 134번: 무작위 칸 + 비율대로 칠한 색 (화면과 같은 칸)
    // 132번 → 142번(B-5) → 457번(결정 #750): 조각보 → "빛을, / 다시 담습니다"(명조) + 오른쪽 아래 로고. 소개 문구 · 그림 아래 설명 줄은 뺌
    const CX = TICKET_PAD, RX = PAPER_W - TICKET_PAD, CW = RX - CX, TOP = TICKET_PAD, CH = Math.round(CW * 10 / 16), GAP = 4;
    const L1 = TOP + CH + 56 + PAPER_F2, L2 = L1 + Math.round(PAPER_F2 * 1.4);      // 457번: 설명 줄 자리(28 + 글자 높이)를 빼고 그림 밑 56에서 시작
    const H = L2 + TICKET_PAD;
    const { canvas, ctx } = paperCanvas(H, pr);
    ctx.textAlign = 'left'; ctx.fillStyle = '#2a2723';
    ctx.font = `400 ${PAPER_F2}px ${PAPER_SERIF}`;
    ctx.fillText('빛을,', CX, L1); ctx.fillText('다시 담습니다', CX, L2);
    paperLogo(ctx, RX, L2, PAPER_F3, '#2a2723', '#d6a466');
    const cells = jg ? jg.cells : [{ x: 0, y: 0, w: 16, h: 10, hex: '#efe9df' }];
    cells.forEach(c => {
        const x = CX + c.x / 16 * CW + GAP / 2, y = TOP + c.y / 10 * CH + GAP / 2, w = c.w / 16 * CW - GAP, h = c.h / 10 * CH - GAP;
        ctx.fillStyle = c.hex; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(42,39,35,0.14)'; ctx.lineWidth = PAPER_HL; ctx.strokeRect(x + PAPER_HL / 2, y + PAPER_HL / 2, w - PAPER_HL, h - PAPER_HL);
    });
    return canvas;
}
// [쇼룸 시트] 공간마다: 공간 이름 + 빛의 방향·창의 크기·구성 방식 → 창가 색 띠 → 진단 문장 → 겹침 스와치(겉지 뒤·속지 앞) + 원단별 이유 → 밤 안내
//  종이 폭이 좁아 화면의 좁은 화면 배치(이름·정보 위, 내용 아래)로 그림. 글자는 화면 사다리(PAPER_F2·F3·F4)
function buildShowroomCanvas(data, pr, pageNo, total) {
    const C = window.concierge;
    if (!C || typeof C.showroomRows !== 'function') return null;
    const rows = C.showroomRows(data);
    if (!rows.length) return null;
    const W = PAPER_W, CX = TICKET_PAD, RX = W - TICKET_PAD, CW = RX - CX;
    const DARK = '#2a2723', MUTED = '#66615b', SOFT = MUTED;      // 132번: 연한 회색(#9C8F82, 대비 3.1:1) 대신 ink·muted 둘만
    const F4 = PAPER_F4, F3 = PAPER_F3, F2 = PAPER_F2, LH4 = 30, LH3 = 32;
    const STRIP_H = 44, FLOOR_H = 10;
    const BW = 92, BH = 116, OFF = 46;      // 스와치 한 장 · 겹칠 때 앞장이 비켜 앉는 거리 (화면 104×132 / 156×148 비율)
    const meas = document.createElement('canvas').getContext('2d');
    const wrap = (str, maxW, font) => {
        meas.font = font;
        const lines = []; let cur = '';
        for (const word of String(str).split(' ')) {
            const test = cur ? cur + ' ' + word : word;
            if (meas.measureText(test).width <= maxW || !cur) { cur = test; continue; }
            lines.push(cur); cur = word;
        }
        if (cur) lines.push(cur);
        return lines;
    };
    const fSans = `400 ${F4}px ${PAPER_SANS}`, fTitle = `400 ${F3}px ${PAPER_SERIF}`, fName = `400 ${F2}px ${PAPER_SERIF}`;
    // 미리 자리 재기
    const plans = rows.map(r => {
        const meta = r.metaLine ? [r.metaLine] : [];      // 83번: 이름표 없이 값만 한 줄
        let y = 44 + F2;                        // 공간 이름 글줄
        const nameY = y;
        const metaY = meta.length ? (y += 36) : 0;
        const stripY = (y += 12);      // 142번(B-5): 창가 색 띠 뺌 — 들은 말부터 바로
        // 네 칸 단락 ①②③ (83번): 단락마다 새 줄, 단락 사이 조금 띄움
        // 132번: 들은 말은 명조로 가장 먼저 읽히게(화면 22 → F3), 본 것은 muted, 고른 것은 ink
        const cLines = [];
        const parts = r.paraParts || (r.paras || (r.commentTxt ? [r.commentTxt] : [])).map(t => ({ k: 'seen', t }));
        parts.forEach((p, pi) => {
            const heard = p.k === 'heard', font = heard ? fTitle : fSans;
            wrap(p.t, CW, font).forEach((ln, li) => cLines.push({ ln, font, color: p.k === 'seen' ? MUTED : DARK, lh: heard ? 44 : LH4, size: heard ? F3 : F4, gap: pi > 0 && li === 0 }));
        });
        let cy = y + 10;
        cLines.forEach(c => { cy += (c.gap ? 14 : 0) + (c === cLines[0] ? 6 + c.size : c.lh); c.y = cy; });
        const cY = cLines.length ? cLines[0].y : y;
        if (cLines.length) y = cLines[cLines.length - 1].y;
        const layered = !!r.back;
        const swW = layered ? BW + OFF : BW, swH = layered ? BH + 16 : BH;
        const DX = CX + swW + 28, DW = RX - DX;
        const pairY = y + 40;
        let dy = 0;
        const blocks = r.sets.map(s => {
            const hideKind = s.it.kind === '블라인드' && String(s.it.name).includes('블라인드');
            const b = { s, kind: hideKind ? '' : ticketKindSay(s.it.kind), y0: dy };
            dy += F4;                                                     // 종류 · 색 코드 줄
            b.tLines = wrap(s.it.name, DW, fTitle); b.tY = dy + 10 + F3; dy = b.tY + (b.tLines.length - 1) * LH3;
            b.dLines = (s.lines && s.lines.length) ? wrap(s.lines.join(' '), DW, fSans) : [];
            if (b.dLines.length) { b.dY = dy + 12 + F4; dy = b.dY + (b.dLines.length - 1) * LH4; }
            b.nLines = s.note ? String(s.note).split('\n').filter(Boolean).reduce((acc, ln) => acc.concat(wrap(ln, DW, fSans)), []) : [];      // 395번(결정 #649)
            if (b.nLines.length) { b.nY = dy + 10 + F4; dy = b.nY + (b.nLines.length - 1) * LH4; }
            dy += 26;
            return b;
        });
        const descH = Math.max(0, dy - 26);
        const descOff = (!layered && descH < swH) ? (swH - descH) / 2 : 0;      // 한 장이면 설명을 스와치 가운데 높이에 (화면 is-single)
        if (r.sets.length) y = pairY + Math.max(swH, descH);
        const nightLines = r.night ? wrap(SHEER_NIGHT_NOTE, CW, fSans) : [];
        const nightY = y + 22 + F4;
        if (nightLines.length) y = nightY + (nightLines.length - 1) * LH4;
        return { r, meta, nameY, metaY, stripY, cLines, cY, layered, swW, swH, DX, pairY, blocks, descOff, nightLines, nightY, h: y + 52 };
    });
    const START = TICKET_HEAD_Y;
    const H = Math.ceil(START + plans.reduce((a, p) => a + p.h, 0) + 70);
    const { canvas, ctx } = paperCanvas(H, pr);
    const t = drawWhy(ctx, data, W, false, '공간 제안');
    t.hdr();
    const text = (s, x, y, color, font, align) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y); };
    const hline = (y, color) => { ctx.strokeStyle = color; ctx.lineWidth = PAPER_HL; ctx.beginPath(); ctx.moveTo(CX, y); ctx.lineTo(RX, y); ctx.stroke(); };
    let top = START;
    plans.forEach((P, i) => {
        const { r } = P;
        if (i > 0) hline(top, '#d5cbbd');
        text(r.name, CX, top + P.nameY, DARK, fName);
        // 공간 정보: 이름표(흐린 글) + 값, 한 줄에 이어 씀
        if (P.meta.length) text(P.meta[0], CX, top + P.metaY, MUTED, fSans);
        P.cLines.forEach(c => text(c.ln, CX, top + c.y, c.color, c.font));
        // 스와치: 겹치면 겉지(뒤, 왼쪽 위) → 속지(앞, 오른쪽 아래, 옅은 그림자) (78번)
        if (r.sets.length) {
            const py = top + P.pairY;
            if (P.layered) {
                paperSwatch(ctx, r.back.it, data.photos, CX, py, BW, BH);
                ctx.save();
                ctx.shadowColor = 'rgba(42,39,35,0.10)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = -4; ctx.shadowOffsetY = -4;
                ctx.fillStyle = '#fdfcfa'; ctx.fillRect(CX + OFF, py + 16, BW, BH);
                ctx.restore();
                paperSwatch(ctx, r.front.it, data.photos, CX + OFF, py + 16, BW, BH);
            } else {
                paperSwatch(ctx, r.sets[0].it, data.photos, CX, py, BW, BH);
            }
            const by = py + P.descOff;
            P.blocks.forEach(b => {
                const y0 = by + b.y0;
                let kx = P.DX;
                if (b.kind) text(b.kind, kx, y0 + F4, MUTED, fSans);      // 132번: 색 코드(#EBE8E1 등)는 뺌
                b.tLines.forEach((ln, k) => text(ln, P.DX, by + b.tY + k * LH3, DARK, fTitle));      // tY·dY·nY는 설명 묶음 맨 위 기준
                b.dLines.forEach((ln, k) => text(ln, P.DX, by + b.dY + k * LH4, MUTED, fSans));
                b.nLines.forEach((ln, k) => text(ln, P.DX, by + b.nY + k * LH4, SOFT, fSans));
            });
        }
        P.nightLines.forEach((ln, k) => text(ln, CX, top + P.nightY + k * LH4, SOFT, fSans));
        top += P.h;
    });
    t.pageLabel(pageNo, total, H);
    return canvas;
}
// [공간 제안 — 공간마다 한 장] 346번(결정 #540): 화면 최종 제안(345번)과 같은 구성 · 같은 글. 종이는 폭이 좁아 화면의 좁은 화면 배치(한 칸)로 그림
//  머리글 → 집 전체 총평 → 공간마다 [방 그림(16:9) → 본 것 한 줄 → 이름 · 메타 → 들은 말 → 고른 것 → 원단 줄(견본 색 · 종류 · 이름 · 이유 · 안내) → 밤 안내] → 잰 값 한 줄
//  글은 화면과 같은 함수(final.js showroomRowsOf의 paraParts · fabs)에서 — 여기서 문장을 고르거나 만들지 않음. 방 그림은 loadTicketStills가 실어 둔 data.stills(없으면 창가 그림)
//  예전 두 장(planHouse '공간의 색과 빛' · buildShowroomCanvas)은 남겨 둠 — 고객 화면 파일이 없을 때(buildWhyCanvases 길)와 되돌릴 때 씀
// 397번(결정 #647): 공간 제안 저장 이미지를 공간마다 1장씩 분리(카톡 묶음에서 옆으로 넘겨 보기)
//  첫 공간 장에 집 전체 총평(brief), 마지막 공간 장에 정밀 측정 안내(HOUSE_MEASURED_NOTE)를 붙임
function buildOneRoomCanvases(data, pr, before, total, rowsIn) {
    const C = window.concierge;
    const rows = Array.isArray(rowsIn) ? rowsIn : (C && typeof C.showroomRows === 'function' ? C.showroomRows(data) : []);
    if (!rows.length) return [];
    const W = PAPER_W, CX = TICKET_PAD, RX = W - TICKET_PAD, CW = RX - CX;
    const DARK = '#2a2723', MUTED = '#66615b', LINE = '#dfdbd4';
    const F4 = PAPER_F4, F3 = PAPER_F3, F2 = PAPER_F2, LH4 = 34, LH3 = 40;
    const PICH = Math.round(CW * 9 / 16), CHW = 44, CHH = 56, DX = CX + CHW + 20, DW = RX - DX;
    const fSans = `400 ${F4}px ${PAPER_SANS}`, fBody = `400 ${F3}px ${PAPER_SERIF}`, fName = `400 ${F2}px ${PAPER_SERIF}`;
    const meas = document.createElement('canvas').getContext('2d');
    const wrap = (str, maxW, font) => {
        meas.font = font;
        const lines = []; let cur = '';
        for (const word of String(str).split(' ')) {
            const test = cur ? cur + ' ' + word : word;
            if (meas.measureText(test).width <= maxW || !cur) { cur = test; continue; }
            lines.push(cur); cur = word;
        }
        if (cur) lines.push(cur);
        return lines;
    };
    const fabsOf = r => r.fabs || (r.sets || []).map(s => ({ it: s.it, lines: s.lines || [], note: s.note || '' }));
    const sp = (typeof houseShows === 'function' && houseShows(data)) ? houseSpacesOf(data) : [];
    const brief = sp.length ? houseBrief(sp) : [];
    const hasMeasured = sp.some(s => s.wall && s.floor);
    const bLinesAll = brief.length ? wrap(brief.join(' '), CW, fBody) : [];
    const noteLinesAll = hasMeasured ? wrap(HOUSE_MEASURED_NOTE, CW, fSans) : [];

    return rows.map((r, ri) => {
        const isFirst = ri === 0, isLast = ri === rows.length - 1;
        const bLines = isFirst ? bLinesAll : [];
        const noteLines = isLast ? noteLinesAll : [];
        let y = TICKET_HEAD_Y;
        const bY = y + 30 + F3;
        if (bLines.length) y = bY + (bLines.length - 1) * LH3 + 34;
        const P = { r, top: y, texts: [] };
        const put = (lines, font, color, lh, gap, size) => lines.forEach((ln, i) => { y += i === 0 ? gap + size : lh; P.texts.push({ ln, x: CX, y, font, color }); });
        const para = k => ((r.paraParts || []).find(p => p.k === k) || {}).t || '';
        const seen = para('seen'), heard = para('heard'), chose = para('chose');
        y += 36; P.picY = y; y += PICH;
        if (seen) put(wrap(seen, CW, fSans), fSans, MUTED, LH4, 12, F4);      // 그림 아래 한 줄 = 본 것
        put([r.name], fName, DARK, 0, 30, F2);
        if (r.metaLine) put(wrap(r.metaLine, CW, fSans), fSans, MUTED, LH4, 10, F4);
        if (heard) put(wrap(heard, CW, fBody), fBody, DARK, LH3, 26, F3);
        if (chose) put(wrap(chose, CW, fSans), fSans, DARK, LH4, 18, F4);
        P.fabs = fabsOf(r).map(f => {
            y += 28;
            const b = { it: f.it, y0: y, texts: [] };
            const hideKind = f.it.kind === '블라인드' && String(f.it.name).includes('블라인드');
            let ty = y;
            const tput = (lines, font, color, lh, gap, size) => lines.forEach((ln, i) => { ty += i === 0 ? gap + size : lh; b.texts.push({ ln, x: DX, y: ty, font, color }); });
            if (!hideKind) tput([ticketKindSay(f.it.kind)], fSans, MUTED, 0, 0, F4);
            tput(wrap(f.it.name, DW, fBody), fBody, DARK, 34, hideKind ? 0 : 6, F3);
            if (f.lines.length) tput(wrap(f.lines.join(' '), DW, fSans), fSans, DARK, LH4, 10, F4);
            if (f.note) String(f.note).split('\n').filter(Boolean).forEach(ln => tput(wrap(ln, DW, fSans), fSans, MUTED, LH4, 8, F4));      // 395번(결정 #649)
            y = Math.max(ty + 6, y + 3 + CHH);
            return b;
        });
        if (r.night) put(wrap(SHEER_NIGHT_NOTE, CW, fSans), fSans, MUTED, LH4, 22, F4);
        y += 38;
        const noteLineY = y, noteY = y + 24 + F4;
        if (noteLines.length) y = noteY + (noteLines.length - 1) * LH4 + 6;
        const H = Math.ceil(y + 84);
        const { canvas, ctx } = paperCanvas(H, pr);
        const t = drawWhy(ctx, data, W, false, '공간 제안');
        t.hdr();
        const text = (s, x, yy, color, font) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText(s, x, yy); };
        const hline = yy => { ctx.strokeStyle = LINE; ctx.lineWidth = PAPER_HL; ctx.beginPath(); ctx.moveTo(CX, yy); ctx.lineTo(RX, yy); ctx.stroke(); };
        bLines.forEach((ln, i) => text(ln, CX, bY + i * LH3, DARK, fBody));
        if (bLines.length) hline(P.top);
        const still = data.stills && data.stills[P.r.name];
        if (still) {
            const sw = still.naturalWidth || still.width, sh = still.naturalHeight || still.height, k = Math.max(CW / sw, PICH / sh), cw = CW / k, ch = PICH / k;
            ctx.drawImage(still, (sw - cw) / 2, (sh - ch) / 2, cw, ch, CX, P.picY, CW, PICH);
        } else drawHouseScene(ctx, P.r.space || { name: P.r.name, wall: null, floor: null, fabs: [] }, CX, P.picY, CW, PICH);
        P.texts.forEach(x => text(x.ln, x.x, x.y, x.color, x.font));
        P.fabs.forEach(b => {
            paperSwatch(ctx, b.it, data.photos, CX, b.y0 + 3, CHW, CHH);
            b.texts.forEach(x => text(x.ln, x.x, x.y, x.color, x.font));
        });
        if (noteLines.length) { hline(noteLineY); noteLines.forEach((ln, i) => text(ln, CX, noteY + i * LH4, MUTED, fSans)); }
        t.pageLabel(before + ri, total, H);
        canvas._tag = r.name || ('공간' + (ri + 1));
        return canvas;
    });
}
// 로고 "Re.dam"을 오른쪽 끝(rx)에 맞춰 그림: 점만 따로 색 (78번 → 150번 새 글씨 로고)
function paperLogo(ctx, rx, y, size, ink, dot) {
    drawRedamLogo(ctx, rx, y, size, ink, dot, 'right');
}
// ==============================================================
// 〈이 집의 밤〉 (131번, 시안 131_최종제안_흐름_시안_v2.html 5장): 견적서 다음, 맺음 앞. 조명을 사지 않는 손님에게도 나감
//  ① 권하는 색온도 하나(조명연계_정리.md "조명 결정 규칙": 면적 큰 벽·바닥의 따뜻함 → 2700·3000·4000K, 북향 창은 따뜻한 쪽)
//  ② 표지 조각보를 "지금의 방등 아래" / "권하는 빛 아래" 두 장으로 다시 칠함(방 그림 없음)
//  ③ 시간 순서 글 세 칸(해 질 무렵 · 저녁 · 잠들기 전) ④ 제품 카드(구매하실 때 / 맡기실 때)
//  문장은 가족 집 시험 전 임시(11-01 사장님) — 시험 뒤 바꿀 때는 NIGHT_SAY·NIGHT_LAMP만 고침. 화면(final.js)과 저장 이미지가 같이 씀
// ==============================================================
const NIGHT_WARM_B = 8, NIGHT_COOL_B = 3;      // 벽 60% · 바닥 40%로 섞은 따뜻함(Lab b*)이 8 이상이면 따뜻한 바탕, 3 아래면 차가운 바탕 (처음 값)
const NIGHT_SAY = {
    dusk: {
        north: '커튼은 열어 둡니다. 해가 직접 들지 않는 창이라, 해 질 무렵부터 간접조명을 켜 두시면 실내가 갑자기 어두워지지 않고 자연스럽게 이어집니다.',
        floor: f => `커튼을 열어 두면, ${f} 바닥에 드는 오후 빛으로 공간이 한결 따뜻해 보입니다.`,
        wall: w => `커튼은 열어 둡니다. 해가 지면서 ${w} 벽에 드는 빛이 서서히 줄어, 공간이 차분해 보입니다.`,
        plain: '커튼은 열어 둡니다. 남은 햇빛에 공간의 색이 잘 보입니다.'
    },
    evening: {
        drape: '천장 메인등을 끄고 스탠드나 라인조명만 켜 두시면, 커튼 주름의 입체감과 원단 색감이 한결 살아납니다.',      // 147·395번
        sheer: '천장 메인등을 끄고 스탠드나 라인조명만 켜 두시면, 빛이 속커튼에 퍼져 창 쪽이 은은하게 밝아집니다.',
        blind: '천장 메인등을 끄고 스탠드나 라인조명만 켜 두시면, 낮게 퍼진 빛에 공간이 아늑해 보입니다.'
    },
    sleep: {
        double: '겉커튼까지 닫습니다. 속커튼만 닫아 두면 밖에서 안의 그림자가 비칩니다. 조명은 그대로 켜 두셔도 됩니다.',
        sheer: '속커튼만 있는 창은 밤에 안의 그림자가 비칠 수 있습니다. 잠들기 전에는 창 가까운 조명을 꺼 두시면 좋습니다.',
        drape: '겉커튼을 닫습니다. 조명은 그대로 켜 두셔도 됩니다.',
        blind: '블라인드를 내립니다. 조명은 그대로 켜 두셔도 됩니다.'
    }
};
// 136·395번: 제품 이름(브랜드) 대신 종류로만 적음. 색온도·연색성은 손님이 읽을 수 있게 풀이를 함께
const NIGHT_LAMP = { name: '상향식 플로어스탠드', socket: '일반 전구 소켓(E26)', cri: '연색성 90 이상',
    buy: '"상향식 플로어스탠드"로 찾으시고, 전구는 위 색온도와 연색성에 맞춰 고르시면 됩니다.', entrust: '시공하는 날, 위 색온도와 연색성에 맞는 전구를 끼운 스탠드를 가져와 커튼 옆에 놓아 드립니다. 비용은 견적서에 적혀 있습니다.',      // 148번 · 318번: 안 2 — 둘 중 한 줄만 보임
    line: '커튼박스 안이나 천장 가장자리에 숨겨 달아, 끊김 없는 빛으로 커튼 전체를 고르게 비춥니다. 길이를 실측해 따로 견적을 드립니다.',      // 146번
    kSay: '빛의 색을 숫자로 나타낸 것입니다. 낮을수록 노랗고 따뜻하게, 높을수록 희고 푸르게 보입니다.',
    criSay: '조명 아래에서 색이 낮 햇빛과 얼마나 비슷하게 보이는지 나타내는 수치입니다. 90 이상이면 밤에도 커튼과 벽 색이 낮과 크게 달라 보이지 않습니다.' };      // 148·395번
// 빛 아래 색 (그림용 어림): 지금의 방등 = 흔한 주광색 LED(푸르고 납작하게) · 권하는 빛 = 입체 방과 같은 그 색온도의 빛 색
const NIGHT_LAMP_SHOW = false;      // 443번(12-11 사장님): 밤 쪽 아래 조명 안내(스탠드 · 라인조명 · 색온도 · 연색성 · 직접 사실 때)를 일단 숨김 — true로 바꾸면 그대로 다시 보임. 견적서 빛 묶음은 그대로
const NIGHT_CEIL = { tint: [0.93, 0.96, 1], sat: 0.75, gain: 0.9 };
function nightKelvinRgb(K) { return window.RedamLight.kelvinRgb(K); }      // 색온도 → 빛 색 (0~1) — 빛 핵심(light-core.js)의 입체 방 표와 같은 색(결정 대기 #80, 12-09)
function nightLitHex(hex, o) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const y = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
    return '#' + rgb.map((v, i) => {
        const x = (y + (v - y) * o.sat) * o.tint[i] * o.gain;
        return Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0');
    }).join('');
}
function nightLampOpt(K) {
    const t = nightKelvinRgb(K), mx = Math.max(...t);      // 입체 방 간접등과 같은 빛 색 그대로(옛 흑체식 절반 섞기는 걷음 — 결정 대기 #80)
    return { tint: t.map(v => v / mx), sat: 1, gain: 0.96 };
}
// 이 집의 대표 창: 창이 가장 큰 공간 (원단을 담은 공간 중)
function nightMainOf(sp) {
    const areaOf = s => ((s.raw && s.raw.curtains) || []).reduce((a, c) => Math.max(a, (Number(c.width) || 0) * (Number(c.height) || 0)), 0);
    return sp.slice().sort((x, y) => areaOf(y) - areaOf(x))[0] || null;
}
// 권하는 색온도: { k, tone: 'warm'|'neutral'|'cool'|'' }
function nightKelvinOf(sp, main) {
    let w = 0, n = 0;
    sp.forEach(s => { if (s.wall) { w += s.wall.b * 0.6; n += 0.6; } if (s.floor) { w += s.floor.b * 0.4; n += 0.4; } });
    if (!n) sp.forEach(s => s.fabs.forEach(f => { if (f.lab) { w += f.lab.b; n += 1; } }));      // 잰 벽·바닥이 없으면 원단 색으로
    if (!n) return { k: 3000, tone: '' };
    const b = w / n, tone = b >= NIGHT_WARM_B ? 'warm' : (b < NIGHT_COOL_B ? 'cool' : 'neutral');
    const dirs = (main && typeof windowDirOf === 'function') ? windowDirOf(main.raw && main.raw.windowDir) : [];
    const north = dirs.includes('N') && !dirs.includes('S');
    return { k: tone === 'cool' ? 4000 : (tone === 'warm' && north ? 2700 : 3000), tone };
}
function houseNightOf(data, opts) {
    if (opts && opts.noCard) return null;
    const C = window.concierge;
    const sp = houseSpacesOf(data);
    if (!sp.length || !C || typeof C.jogakbo !== 'function') return null;
    const jg = C.jogakbo(data);
    if (!jg || !jg.cells || !jg.cells.length) return null;
    const main = nightMainOf(sp), { k, tone } = nightKelvinOf(sp, main);
    const kinds = main.fabs.map(f => ({ '속커튼': '속지', '겉커튼': '겉지' })[f.k] || f.k);      // 279번: 새 말이 값으로 들어와도 아래 비교가 맞게
    const comp = kinds.includes('겉지') && kinds.includes('속지') ? 'double' : (kinds.includes('겉지') ? 'drape' : (kinds.includes('속지') ? 'sheer' : 'blind'));
    const dirs = typeof windowDirOf === 'function' ? windowDirOf(main.raw && main.raw.windowDir) : [];
    const S = NIGHT_SAY;
    const dusk = (dirs.includes('N') && !dirs.includes('S')) ? S.dusk.north
        : (main.floor && main.floor.name && main.floor.b >= NIGHT_WARM_B) ? S.dusk.floor(main.floor.name)
        : (main.wall && main.wall.name) ? S.dusk.wall(main.wall.name) : S.dusk.plain;
    const lamp = nightLampOpt(k);
    return {
        k, tone, room: main.name,
        before: jg.cells.map(c => Object.assign({}, c, { hex: nightLitHex(c.hex, NIGHT_CEIL) })),
        after: jg.cells.map(c => Object.assign({}, c, { hex: nightLitHex(c.hex, lamp) })),
        caps: ['하얀 천장등 아래에서', `${k}K 간접조명 아래에서`],      // 146·395번
        times: [
            { t: '해 질 무렵', p: dusk },
            { t: '저녁', p: S.evening[comp === 'double' ? 'drape' : comp] },
            { t: '잠들기 전', p: S.sleep[comp] }
        ],
        lamp: !NIGHT_LAMP_SHOW ? null : { title: NIGHT_LAMP.name, spec: [NIGHT_LAMP.socket, `${k}K`, NIGHT_LAMP.cri], kTxt: `${k}K`,
            rows: [['색온도', NIGHT_LAMP.kSay], ['연색성', NIGHT_LAMP.criSay],      // 318번(결정 #513 안 2): 견적서에 스탠드 금액 줄이 실제로 들어갔을 때(standOn)만 '리담이 준비', 아니면 '직접 사실 때' 한 줄
                (typeof lightStandOf === 'function' && lightStandOf().standOn) ? ['리담이 준비', NIGHT_LAMP.entrust] : ['직접 사실 때', NIGHT_LAMP.buy]],
            alt: { title: '라인조명(COB)', spec: [`${k}K`, NIGHT_LAMP.cri], kTxt: `${k}K`, say: NIGHT_LAMP.line } }      // 146번: 스탠드 옆 한 자리      // 136번: 화면·저장 이미지·카톡 글이 같은 줄
    };
}
// 견적서 빛 묶음 (131번): 공간 묶음과 같은 모양 { name, total, items } — 직원 화면에서 "견적서에 넣기"를 고르고 설정에 금액이 있을 때만
function ticketLightOf(data) {
    const L = (typeof lightStandOf === 'function') ? lightStandOf() : null;
    if (!L || !L.on) return null;
    const sp = houseSpacesOf(data), { k } = nightKelvinOf(sp, nightMainOf(sp));
    const items = [
        { kind: '스탠드', name: NIGHT_LAMP.name, bookName: NIGHT_LAMP.name, meta: `${k}K 전구 포함`, size: '', price: L.price, fill: '#f3cf9c' },      // 136번: 브랜드 이름 안 씀
        { kind: '', name: '구매·설치 대행', bookName: '구매·설치 대행', meta: '', size: '', price: L.fee, fill: '#efece6' },
        { kind: '라인조명', name: '라인조명(COB)', bookName: '라인조명(COB)', meta: `${k}K · 설치 포함`, size: '', price: L.linePrice + L.lineFee, fill: '#f3cf9c' }      // 146번: 한 줄로
    ].filter(it => it.price > 0).map(it => Object.assign({ sampleOnly: false, photoKey: '', fabricId: '', colorName: '', opts: [] }, it));
    return { name: '빛', total: L.total, sampleOnly: false, items, k, isLight: true };
}
// 견적서 이전설치 묶음 (241번): 빛 묶음과 같은 모양 { name, total, items } — 창 수와 창당 단가가 있을 때만. isLight = 원단 칸 대신 fill 색(final.js)
function ticketMoveOf() {
    const M = (typeof moveOf === 'function') ? moveOf() : null;
    if (!M || !M.on) return null;
    const items = [{ kind: '', name: '기존 커튼·블라인드 이전설치', bookName: '기존 커튼·블라인드 이전설치', meta: `창당 ${M.unit.toLocaleString()}원`, size: `${M.count}창`, price: M.total, fill: '#efe8dd' }]
        .map(it => Object.assign({ sampleOnly: false, photoKey: '', fabricId: '', colorName: '', opts: [] }, it));
    return { name: '이전설치', total: M.total, sampleOnly: false, items, isLight: true, isMove: true };
}
// [밤에는 이렇게 보입니다] 397번(결정 #647): 밝은 종이 톤(#fdfcfa) + 대표 공간 입체 방 밤 그림 2장(못 그리면 조각보 fallback) + 견적서 바로 앞
function buildNightCanvas(data, pr, N, pageNo, total) {
    if (!N) return null;
    const W = PAPER_W, CX = TICKET_PAD, RX = W - TICKET_PAD, CW = RX - CX;
    const INK = '#2a2723', MUTE = '#66615b', KC = '#8f591e', WARM = '#c7853a', LINE = '#dfdbd4';      // 397번 검토 보완: KC 대비 5.66:1 (WCAG AA 충족)
    const F2 = PAPER_F2, F3 = PAPER_F3, F4 = PAPER_F4;
    const fT = `400 ${F2}px ${PAPER_SERIF}`, fP = `400 ${F3}px ${PAPER_SERIF}`, fS = `400 ${F4}px ${PAPER_SANS}`;
    const meas = document.createElement('canvas').getContext('2d');
    const wrap = (str, maxW, font) => {
        meas.font = font;
        const lines = []; let cur = '';
        for (const word of String(str).split(' ')) {
            const test = cur ? cur + ' ' + word : word;
            if (meas.measureText(test).width <= maxW || !cur) { cur = test; continue; }
            lines.push(cur); cur = word;
        }
        if (cur) lines.push(cur);
        return lines;
    };
    const GAP = 20, QW = (CW - GAP) / 2, QH = Math.round(QW * 10 / 16), LHP = Math.round(F3 * 1.75), LHS = Math.round(F4 * 1.65);
    let y = TICKET_HEAD_Y;
    const subY = (y += 30 + F4);
    const qY = (y += 22);
    y += QH;
    const capY = (y += 14 + F4);
    const times = N.times.map(t => ({ t: t.t, lines: wrap(t.p, CW, fP) }));
    y += 28;
    times.forEach(t => { t.lineY = y; t.tY = y + 26 + F2; t.pY = t.tY + 12 + F3; y = t.pY + (t.lines.length - 1) * LHP + 28; });
    const baseY = y + 6;
    const IS = PAPER_F3 / 17, IW = Math.round(58 * IS);
    const titleLines = N.lamp ? wrap(N.lamp.title, CW - IW, fP) : [];
    const cardY = baseY + 30 + F3;
    const specY = cardY + (titleLines.length - 1) * LHP + 12 + F4;
    const DLX = CX + 150, rows = (N.lamp ? N.lamp.rows : []).map(r => [r[0], wrap(r[1], RX - DLX, fS)]);
    const A = N.lamp && N.lamp.alt, aTop = Math.max(specY + 28, baseY + 30 + 64 * IS + 20);
    const aTitleY = aTop + F3, aSpecY = aTitleY + 12 + F4;
    const aSay = A ? wrap(A.say, CW - IW, fS) : [];
    const aEnd = A ? Math.max(aSpecY + 10 + aSay.length * LHS, aTop + 64 * IS) : specY;
    let ry = A ? aEnd + 28 + F4 : Math.max(specY + 28 + F4, baseY + 30 + 64 * IS + 24 + F4);
    rows.forEach(r => { r.y = ry; ry += r[1].length * LHS + 8; });
    const H = Math.ceil((N.lamp ? ry - 8 : y - 28) + 84);
    const { canvas, ctx } = paperCanvas(H, pr);
    const t = drawWhy(ctx, data, W, false, '밤에는 이렇게 보입니다');
    t.hdr();
    const text = (s, x, yy, color, font, align) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(s, x, yy); };
    const hline = yy => { ctx.strokeStyle = LINE; ctx.lineWidth = PAPER_HL; ctx.beginPath(); ctx.moveTo(CX, yy); ctx.lineTo(RX, yy); ctx.stroke(); };
    // 대표 공간 · 추천 색온도 한 줄 (긴 공간명은 말줄임 처리해 우측 잘림 방지)
    ctx.font = fS; ctx.textAlign = 'left';
    const sufTxt = ' 기준 · 추천 조명 색온도 ', kTxt = `${N.k}K`;
    const maxRoomW = Math.max(60, CW - ctx.measureText(sufTxt + kTxt).width);
    let roomLbl = String(N.room || '');
    if (ctx.measureText(roomLbl).width > maxRoomW) {
        while (roomLbl.length > 1 && ctx.measureText(roomLbl + '…').width > maxRoomW) roomLbl = roomLbl.slice(0, -1);
        roomLbl += '…';
    }
    const preTxt = roomLbl + sufTxt;
    ctx.fillStyle = MUTE; ctx.fillText(preTxt, CX, subY);
    ctx.fillStyle = KC; ctx.fillText(kTxt, CX + ctx.measureText(preTxt).width, subY);
    // 대표 공간 입체 방 밤 그림 2장 (2장 모두 성공 시 3D, 아니면 양쪽 모두 조각보 fallback으로 통일)
    const ns = (data.nightStills && data.nightStills.room === N.room && data.nightStills.ceil && data.nightStills.cove) ? data.nightStills : null;
    [[ns && ns.ceil, N.before], [ns && ns.cove, N.after]].forEach(([img, cells], i) => {
        const x0 = CX + i * (QW + GAP);
        if (img) {
            const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height, k = Math.max(QW / sw, QH / sh), cw = QW / k, ch = QH / k;
            ctx.drawImage(img, (sw - cw) / 2, (sh - ch) / 2, cw, ch, x0, qY, QW, QH);
            ctx.strokeStyle = 'rgba(42,39,35,0.14)'; ctx.lineWidth = PAPER_HL;
            ctx.strokeRect(x0 + PAPER_HL / 2, qY + PAPER_HL / 2, QW - PAPER_HL, QH - PAPER_HL);
        } else {
            const G = 3;
            cells.forEach(c => { ctx.fillStyle = c.hex; ctx.fillRect(x0 + c.x / 16 * QW + G / 2, qY + c.y / 10 * QH + G / 2, c.w / 16 * QW - G, c.h / 10 * QH - G); });
        }
        text(N.caps[i], x0, capY, MUTE, fS);
    });
    times.forEach((tm, i) => {
        if (i > 0) hline(tm.lineY);
        text(tm.t, CX, tm.tY, INK, fT);
        tm.lines.forEach((ln, k) => text(ln, CX, tm.pY + k * LHP, INK, fP));
    });
    if (N.lamp) {      // 443번: 조명 안내 숨김일 때는 아래 선 · 카드 · 설명을 안 그림
    hline(baseY);
    ctx.save(); ctx.translate(CX, baseY + 30); ctx.scale(IS, IS); ctx.lineWidth = 1.2; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(12, 10); ctx.lineTo(32, 10); ctx.lineTo(27, 18); ctx.lineTo(17, 18); ctx.closePath();
    ctx.moveTo(22, 18); ctx.lineTo(22, 60); ctx.moveTo(15, 60); ctx.lineTo(29, 60); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.strokeStyle = WARM; ctx.beginPath(); ctx.moveTo(14, 6); ctx.lineTo(22, 1); ctx.lineTo(30, 6); ctx.stroke();
    ctx.restore();
    titleLines.forEach((ln, k) => text(ln, CX + IW, cardY + k * LHP, INK, fP));
    ctx.font = fS; ctx.textAlign = 'left';
    let sx = CX + IW;
    N.lamp.spec.forEach((part, k) => {
        const seg = k ? ' · ' : '';
        if (seg) { ctx.fillStyle = MUTE; ctx.fillText(seg, sx, specY); sx += ctx.measureText(seg).width; }
        ctx.fillStyle = part === N.lamp.kTxt ? KC : MUTE; ctx.fillText(part, sx, specY); sx += ctx.measureText(part).width;
    });
    if (A) {
        ctx.save(); ctx.translate(CX, aTop); ctx.scale(IS, IS); ctx.lineWidth = 1.2; ctx.strokeStyle = INK;
        ctx.strokeRect(4, 6, 36, 8);
        ctx.strokeStyle = WARM; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(7, 17); ctx.lineTo(37, 17); ctx.stroke();
        ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.beginPath(); [[10, 6], [22, 22], [34, 38]].forEach(([x0, x1]) => { ctx.moveTo(x0, 21); ctx.lineTo(x1, 58); }); ctx.stroke();
        ctx.restore();
        text(A.title, CX + IW, aTitleY, INK, fP);
        ctx.font = fS; ctx.textAlign = 'left';
        let ax = CX + IW;
        A.spec.forEach((part, k) => {
            const seg = k ? ' · ' : '';
            if (seg) { ctx.fillStyle = MUTE; ctx.fillText(seg, ax, aSpecY); ax += ctx.measureText(seg).width; }
            ctx.fillStyle = part === A.kTxt ? KC : MUTE; ctx.fillText(part, ax, aSpecY); ax += ctx.measureText(part).width;
        });
        aSay.forEach((ln, k) => text(ln, CX + IW, aSpecY + 10 + (k + 1) * LHS, MUTE, fS));
    }
    rows.forEach(r => {
        text(r[0], CX, r.y, MUTE, fS);
        r[1].forEach((ln, k) => text(ln, DLX, r.y + k * LHS, INK, fS));
    });
    }      // 443번: if (N.lamp) 끝
    if (typeof pageNo === 'number' && typeof total === 'number') t.pageLabel(pageNo, total, H);
    canvas._tag = '밤조명';
    return canvas;
}
// [맺음] 132번: 견적서 아래 마무리 시를 떼어 맨 끝 어두운 장 한 장으로 (02 로고 규칙의 어두운 바탕: #2a2723 · 글씨 #EFE6DA · 점 #d6a466)
//  금액이 마지막 인상이 되지 않게, 표지의 한 줄을 끝에서 다시 씀
function buildClosingCanvas(pr) {
    const CX = TICKET_PAD, RX = PAPER_W - TICKET_PAD;
    const L1 = 130, L2 = L1 + Math.round(PAPER_F2 * 1.45), H = L2 + 90;
    const { canvas, ctx } = paperCanvas(H, pr);
    ctx.fillStyle = '#2a2723'; ctx.fillRect(0, 0, PAPER_W, H);
    ctx.textAlign = 'left'; ctx.fillStyle = '#efe6da';
    ctx.font = `400 ${PAPER_F2}px ${PAPER_SERIF}`;
    ctx.fillText('빛을,', CX, L1); ctx.fillText('다시 담습니다', CX, L2);
    paperLogo(ctx, RX, L2, PAPER_F2, '#efe6da', '#d6a466');
    return canvas;
}

function buildTicketCanvases(opts, preparedData) {
    opts = opts || {};
    const data = preparedData || ticketData();
    const pr = opts.pixelRatio || 1;      // 화면에 띄울 때는 더 선명하게(저장·인쇄는 1 = 1080px)
    // 80번: 화면 도록과 같은 순서 — 조각보 표지 → 공간 제안(공간마다 한 장, 346번 — 전에는 공간의 색과 빛 → 공간별 쇼룸 시트 두 장) → 견적서. 쪽 표시는 전체로 셈(표지에는 안 적음)
    const hasShowroom = !opts.noCard && !!(window.concierge && typeof window.concierge.showroomRows === 'function') && data.rooms.some(r => r.items && r.items.length);
    const slim = hasShowroom || (!opts.noCard && whySetsOf(data).rooms.length > 0);      // 앞장에 원단 이유가 있으면 견적서는 품목당 한 줄
    // 1·2·3쪽의 머리글·글자 크기가 흔들리지 않도록 모든 쪽을 같은 배율(1 = 1080px)로 그림 (39번)
    const plan = planTicket(data, PAPER_K, slim);
    const { s, W, BOTTOM, F, pages } = plan;
    const cover = opts.noCard ? null : buildCoverCanvas(data, pr);
    if (cover) cover._tag = '표지';
    const cn = cover ? 1 : 0;
    const house = hasShowroom ? { count: 0, draw: () => [] } : buildHouseCanvases(data, opts), hn = house.count;
    const nightData = houseNightOf(data, opts);      // 397번(결정 #647): 밤 제안은 견적서 바로 앞 · 어두운 맺음 장 제거
    const nn = nightData ? 1 : 0;
    const srRows = (!opts.noCard && hasShowroom) ? (window.concierge.showroomRows(data) || []) : [];
    const total = n => cn + hn + n + nn + pages.length;
    const whyPages = opts.noCard ? [] : (hasShowroom
        ? buildOneRoomCanvases(data, pr, cn + hn, total(srRows.length), srRows)      // 397번(결정 #647): 공간마다 1장씩 분리
        : buildWhyCanvases(data, opts, total, cn + hn));
    const housePages = house.draw(opts, total(whyPages.length), cn);
    const nightAt = nn ? cn + hn + whyPages.length : -1;
    const night = nightData ? buildNightCanvas(data, pr, nightData, nightAt, total(whyPages.length)) : null;
    const off = cn + hn + whyPages.length + (night ? 1 : 0);

    const ticketPages = pages.map((p, pi) => {
        const isLast = pi === pages.length - 1;
        const Hc = Math.ceil(p.y + (isLast ? F.h : BOTTOM));
        const H = isLast ? Math.max(Hc, Math.ceil(plan.minY + F.h)) : Hc;
        const canvas = document.createElement('canvas');
        canvas.width = TICKET_W * pr; canvas.height = Math.round(H * s * pr);
        const ctx = canvas.getContext('2d');
        ctx.scale(s * pr, s * pr);
        ctx.fillStyle = '#fdfcfa'; ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = 'alphabetic';
        const t = drawTicket(ctx, data, W, slim);
        t.hdr();
        p.items.forEach(it => t.drawRoom(it.L, it.y));
        if (isLast) {
            t.drawFooter(F, Math.max(p.y, H - F.h));
        }
        t.pageLabel(pi + off, off + pages.length, H);
        canvas._tag = pages.length > 1 ? ('견적서_' + (pi + 1)) : '견적서';
        return canvas;
    });
    const all = (cover ? [cover] : []).concat(housePages, whyPages, night ? [night] : [], ticketPages);
    all.cardCount = off;      // 견적서 앞 쪽 수 (표지 + 공간별 장들 + 밤 장)
    all.nightAt = night ? (cn + hn + whyPages.length) : -1;      // 397번: 밤 장은 견적서 바로 앞
    all.houseCount = cn + hn;
    return all;
}

// 글꼴·원단 사진을 준비한 뒤 견적서 이미지(여러 장일 수 있음)를 만듦
async function makeTicketBlobs(opts) {
    opts = opts || {};
    try {
        if (document.fonts && document.fonts.load) {
            await Promise.all([
                document.fonts.load('700 38px "Noto Serif KR"'),
                document.fonts.load('600 28px "Noto Serif KR"'),
                document.fonts.load('400 30px "Noto Serif KR"'),
                document.fonts.load('600 22px Pretendard'),
                document.fonts.load('700 28px Pretendard'),
                document.fonts.load('500 24px Pretendard'),
                document.fonts.load('400 24px Pretendard')
            ]);
        }
    } catch (e) {}
    const data = await loadTicketPhotos(ticketData());
    await loadTicketStills(data, opts);      // 269·397번: 공간 그림 + 대표 공간 밤 그림 2장
    const canvases = buildTicketCanvases(opts, data);      // 334·397번
    if (!canvases.length) throw new Error('견적서를 만들 수 없음');
    if (opts.canvasOnly) return { canvases, blobs: [], type: null, cardCount: canvases.cardCount || 0, houseCount: canvases.houseCount || 0, nightAt: canvases.nightAt };      // 화면에 띄우기만 할 때 (고객 화면 최종 제안)
    const type = opts.type || 'image/png';
    const blobs = await Promise.all(canvases.map(c => new Promise(res => c.toBlob(res, type, 0.95))));
    return { canvases, blobs, type, cardCount: canvases.cardCount || 0, houseCount: canvases.houseCount || 0, nightAt: canvases.nightAt };
}
// 파일 이름. asciiOnly는 휴대폰 공유 창이 한글 이름을 못 읽는 경우를 피하기 위한 영문 이름
function ticketFileNames(count, ext, asciiOnly, contract) {      // 244번: contract면 계약 장 이름
    const custName = (document.getElementById('custName').value || "").trim();
    const base = asciiOnly ? (contract ? 'redam_contract' : 'redam_quote') : `${custName ? custName + '_' : ''}${contract ? '계약안내' : '맞춤견적서'}`;
    return Array.from({ length: count }, (_, i) => `${base}${count > 1 ? '_' + (i + 1) : ''}.${ext}`);
}
function saveBlobAsFile(blob, name) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(blob);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);      // 397번: 여러 장 순차 저장 시 껍데기 비동기 읽기 여유 확보
}

// 여러 쪽(우리 집 색 → 이유 카드 → 견적서)을 세로로 이어 붙여 긴 한 장으로 (68번)
//  탭 브라우저가 두 번째 내려받기부터 막아 첫 장만 저장되던 일을 막음. 장 사이는 앱 바탕색
//  탭 그림판 크기 한계(세로 약 16,000px · 넓이 약 1,600만 칸)를 넘으면 전체를 조금 줄여서 맞춤
const TICKET_JOIN_GAP = 24, TICKET_JOIN_MAX_H = 14800;
function joinTicketCanvases(canvases) {
    if (canvases.length === 1) return canvases[0];
    const W = Math.max(...canvases.map(c => c.width));
    const fullH = canvases.reduce((h, c) => h + c.height, 0) + TICKET_JOIN_GAP * (canvases.length - 1);
    const k = Math.min(1, TICKET_JOIN_MAX_H / fullH);
    const out = document.createElement('canvas');
    out.width = Math.round(W * k); out.height = Math.round(fullH * k);
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#f7f5f1'; ctx.fillRect(0, 0, out.width, out.height);      // 고객 화면 바탕색 (종이 #fdfcfa보다 조금 어두워 장이 나뉘어 보임)
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    let y = 0;
    canvases.forEach(c => {
        ctx.drawImage(c, Math.round((W - c.width) / 2 * k), Math.round(y * k), Math.round(c.width * k), Math.round(c.height * k));
        y += c.height + TICKET_JOIN_GAP;
    });
    return out;
}

// 견적서 저장: 예전 "카톡용"과 "고화질" 저장을 하나로 합침.
// 선명한 JPG로 갤러리에 저장 → 카카오톡에서 사진으로 보내면 됨 (탭에서 공유 창이 끝없이 로딩돼 "공유" 대신 "저장")
// 321번: 견적서 그림을 견적앱 탭 껍데기(window.RedamShare)로 조각내 넘기고 카카오톡을 엶. 껍데기가 없거나 실패하면 false(그러면 저장만 한 것)
async function sendTicketToKakao(blob) {
    const S = window.RedamShare;
    if (!S || !blob) return false;
    let id = '';
    try {
        id = S.begin(blob.type || 'image/jpeg');
        if (!id) return false;
        const N = 768 * 1024;
        for (let pos = 0; pos < blob.size; pos += N) {
            const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { const s = String(fr.result); res(s.slice(s.indexOf(',') + 1)); }; fr.onerror = rej; fr.readAsDataURL(blob.slice(pos, pos + N)); });
            if (!S.chunk(id, b64)) return false;
        }
        return !!S.send(id, 'kakao');
    } catch (e) {
        console.error(e);
        try { if (id) S.drop(id); } catch (e2) {}
        return false;
    }
}
let __saveBusy = false;
async function saveTicketImage() {      // 334번: 늘 전체 제안(계약 장 뺌)
    if (typeof blockIfNoFabric === 'function' && blockIfNoFabric()) return;      // 126번
    if (typeof confirmQuoteGaps === 'function' && !(await confirmQuoteGaps('그대로 견적서를 저장할까요?'))) return;      // 163번: 직원 화면에서만 묻기 · 254번 await
    if (__saveBusy) return;          // 연타해도 여러 번 저장되지 않게
    __saveBusy = true;
    showToast("견적서 만드는 중...", "info");
    try {
        const { canvases } = await makeTicketBlobs({ canvasOnly: true });
        const blobs = await Promise.all(canvases.map(c => new Promise(res => c.toBlob(res, 'image/jpeg', 0.95))));
        if (!blobs.length || blobs.some(b => !b)) throw new Error('견적서 그림을 만들지 못함');
        if (blobs.length === 1) {
            saveBlobAsFile(blobs[0], ticketFileNames(1, 'jpg', false)[0]);
            if (window.RedamShare && await sendTicketToKakao(blobs[0])) showToast("저장했습니다. 카카오톡에서 보낼 대화방을 골라 주세요.", "success");
            else showToast("저장했습니다. 카카오톡 → 사진(갤러리)에서 골라 보내 주세요.", "success");
        } else {
            // 397번(결정 #647): 표지 · 공간별 · 밤 조명 · 견적서를 장별로 나눠 저장 (카톡 묶음에서 옆으로 넘겨 보기 · RedamApp 껍데기 MediaStore 순차 저장 260ms 간격)
            const custName = ((document.getElementById('custName') || {}).value || '').trim().replace(/[\\/:*?"<>|\s]+/g, '_');
            const base = `${custName ? custName + '_' : ''}맞춤견적서`;
            for (let i = 0; i < blobs.length; i++) {
                const rawTag = String(canvases[i]._tag || '').trim().replace(/[\\/:*?"<>|\s]+/g, '_');
                const num = String(i + 1).padStart(2, '0');
                const fname = `${base}_${num}${rawTag ? '_' + rawTag : ''}.jpg`;
                saveBlobAsFile(blobs[i], fname);
                if (i < blobs.length - 1) await new Promise(r => setTimeout(r, 260));
            }
            showToast(`${blobs.length}장으로 나눠 저장했습니다. 카카오톡 → 사진(갤러리)에서 순서대로 골라 묶어 보내 주세요.`, "success");
        }
        if (typeof queueNotionLedger === 'function') queueNotionLedger();      // 201번
    } catch (err) {
        console.error(err);
        showToast("견적서 저장 중 오류가 발생했습니다.", "error");
    } finally {
        __saveBusy = false;
    }
}

// 카톡 글 복사 (62번 → 143번): 견적서 위주로 짧게. 원단을 고른 이유·이 집의 밤·맞춤 제작·공급자는 PDF·이미지로 따로 보내므로 뺌
//  순서: 제목 → 공간별 품목 → 빛 → 시공비·부가세·합계 → 리담의 약속·결제 조건·안내. 견적서 원단 이름은 "블랑 1번" (75번)
function ticketKakaoText(data) {
    data = data || ticketData();
    const out = [], won = n => `${Number(n || 0).toLocaleString()}원`;
    const custName = (document.getElementById('custName').value || '').trim();
    out.push(`[리담 Re.dam] ${custName ? custName + ' 고객님 ' : ''}맞춤 제안 · 견적서 · ${data.date}${data.validText ? ' (' + data.validText + ')' : ''}`);      // 395번(결정 #649)
    data.rooms.forEach(room => {
        if (!room.items.length) return;
        out.push('', `■ ${room.name}${room.sampleOnly ? '' : ' ' + won(room.total)}`);
        room.items.forEach(it => {
            out.push(`· ${ticketKindSay(it.kind)} · ${it.bookShort || it.bookName || it.name}${it.bookSub ? ` (${it.bookSub})` : ''}`);      // 208번 · 223번: 리담 번호는 괄호로 뒤에
            const sub = [it.size, it.meta, it.sampleOnly ? (it.sampleBlind ? '샘플 확인 후' : '') : won(it.price)].filter(Boolean).join(' · ');      // 176번
            if (sub) out.push(`  ${sub}`);
        });
    });
    if (data.light) {      // 131번
        out.push('', `■ 빛 ${won(data.light.total)}`);
        data.light.items.forEach(it => out.push(`· ${[it.kind, it.name].filter(Boolean).join(' · ')}`, `  ${[it.size, it.meta, won(it.price)].filter(Boolean).join(' · ')}`));
    }
    if (data.move) {      // 241번
        out.push('', `■ 이전설치 ${won(data.move.total)}`);
        data.move.items.forEach(it => out.push(`· ${it.name}`, `  ${[it.size, it.meta, won(it.price)].filter(Boolean).join(' · ')}`));
    }
    out.push('');
    if (data.install > 0) out.push(`시공비 ${won(data.install)}`);
    if (data.vatText) out.push(`${data.vatLabel || '부가세'} ${data.vatText}`);      // 132번
    out.push(`${data.totalLabel || '합계 금액 (시공비 포함)'} ${data.total}원`);      // 161번
    if (data.depositText) out.push(data.depositText);      // 230번
    [['리담의 약속', data.promise], ['결제 조건', data.pay], ['안내', data.note]].forEach(([k, v]) => {      // 159번
        const t = String(v || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        if (t.length) out.push('', `[${k}]`, ...t);
    });
    out.push('', '공간별 원단 추천 이유와 아쉬운 점, 밤 조명 아래 색 변화는 함께 보내 드리는 제안서 이미지에 정리해 두었습니다.', '궁금하신 점이나 원단 변경이 필요하시면 편하게 말씀해 주세요.');      // 144·395번(결정 #649)
    return out.join('\n');
}
async function copyTicketText() {      // 334번: 늘 견적 카톡 글(계약 장 글 뺌)
    let txt = '';
    if (typeof blockIfNoFabric === 'function' && blockIfNoFabric()) return;      // 126번
    try { txt = ticketKakaoText(); } catch (err) { console.error(err); showToast("글을 만들지 못했습니다.", "error"); return; }
    // 숨은 글상자로 먼저 복사 (누른 순간에 바로 해야 됨 — 기다린 뒤엔 막히는 창이 있음). 안 되면 클립보드로
    let ok = false;
    const ta = document.createElement('textarea');
    ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed; left:-9999px; top:0;';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (!ok) { try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(txt); ok = true; } } catch (e) {} }
    // 163번: 직원 화면에서는 복사한 뒤 빈칸·크기 문제를 알림(창을 먼저 띄우면 복사가 막힐 수 있어 뒤에). 공급자는 카톡 글에 없어 빼고 봄
    const gaps = (ok && typeof quoteGaps === 'function' && typeof appMode !== 'undefined' && appMode === 'staff') ? quoteGaps(false) : [];
    showToast(ok ? (gaps.length ? `카톡 글을 복사했어요. 다만 ${gaps.join(' · ')}.` : "카톡 글을 복사했어요. 카카오톡 대화창에 붙여 넣어 주세요.") : "복사하지 못했습니다.", (ok && !gaps.length) ? "success" : "error");
    if (ok && typeof queueNotionLedger === 'function') queueNotionLedger();      // 201번
}

async function preparePrintSheet(opts) {
    const { canvases } = await makeTicketBlobs(opts);
    const sheet = document.getElementById('printSheet');
    sheet.innerHTML = '';
    for (const canvas of canvases) {
        const page = document.createElement('div');
        page.className = 'print-page';
        const img = document.createElement('img');
        img.alt = '견적서';
        img.src = canvas.toDataURL('image/png');
        page.appendChild(img);
        sheet.appendChild(page);
        if (img.decode) { try { await img.decode(); } catch (e) {} }
    }
}

// 인쇄 중에는 견적서 이미지(#printSheet)만 남기고 나머지 화면을 숨깁니다.
// (고객 화면은 "항상 표시"로 고정돼 있어서 스타일시트만으로는 숨겨지지 않기 때문에 직접 숨기고, 끝나면 되돌립니다.)
let __printHidden = [];
function isolatePrintSheet() {
    restorePrintIsolation(false);
    Array.from(document.body.children).forEach(el => {
        if (el.id === 'printSheet' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
        __printHidden.push({ el, value: el.style.getPropertyValue('display'), priority: el.style.getPropertyPriority('display') });
        el.style.setProperty('display', 'none', 'important');
    });
    const sheet = document.getElementById('printSheet');
    if (sheet) {
        sheet.style.setProperty('display', 'block', 'important');
        sheet.style.setProperty('background', '#ffffff', 'important');
        // 화면에서만 보이는 "돌아가기" 버튼 (인쇄물에는 나오지 않음). 인쇄 창이 닫혔는데도 화면이 안 돌아올 때를 대비
        const back = document.createElement('button');
        back.id = 'printBackBtn';
        back.type = 'button';
        back.textContent = '← 돌아가기';
        back.onclick = () => restorePrintIsolation(true);
        sheet.appendChild(back);
    }
    // 인쇄 미리보기가 만들어지는 동안에는 화면을 되돌리지 않습니다 (되돌리면 뒤로가기 버튼·반투명 배경이 인쇄물에 섞임).
    // 인쇄 창이 닫힌 뒤(afterprint)에만 되돌립니다.
    window.addEventListener('afterprint', () => restorePrintIsolation(true), { once: true });
}
function restorePrintIsolation(clearSheet) {
    __printHidden.forEach(({ el, value, priority }) => {
        if (value) el.style.setProperty('display', value, priority); else el.style.removeProperty('display');
    });
    __printHidden = [];
    const sheet = document.getElementById('printSheet');
    if (sheet) {
        sheet.style.removeProperty('display');
        sheet.style.removeProperty('background');
        const back = document.getElementById('printBackBtn');
        if (back) back.remove();
        if (clearSheet) sheet.innerHTML = '';
    }
}

// 견적서 인쇄 / PDF 저장: 저장되는 이미지와 똑같은 모양을 한 장으로 출력
// (10-15) 앱 화면을 숨겼다 되돌리는 방식은 탭에서 ← ⌂ 버튼이 비치고 전체가 반투명하게 나왔음
//  → 이제 견적서 이미지만 든 "빈 인쇄 전용 창(iframe)"을 만들어 그것만 인쇄함. 앱 화면은 건드리지 않아 섞일 수 없음.
//  (iframe이 안 되는 기기에서만 예전 방식으로 인쇄)
let __printFrame = null;
function removePrintFrame() {
    if (__printFrame) { try { __printFrame.remove(); } catch (e) {} __printFrame = null; }
}
async function printTicket() {      // 334번: 늘 전체 제안(계약 장 뺌)
    if (typeof blockIfNoFabric === 'function' && blockIfNoFabric()) return;      // 126번
    if (typeof confirmQuoteGaps === 'function' && !(await confirmQuoteGaps('그대로 인쇄할까요?'))) return;      // 163번: 직원 화면에서만 묻기 · 254번 await
    let canvases;
    try { ({ canvases } = await makeTicketBlobs({})); }
    catch (err) { console.error(err); showToast("견적서 인쇄 준비 중 오류가 발생했습니다.", "error"); return; }
    if (typeof queueNotionLedger === 'function') queueNotionLedger();      // 201번
    const prevTitle = document.title;
    const custName = (document.getElementById('custName').value || '').trim();
    const title = `${custName ? custName + '_' : ''}맞춤견적서`;      // PDF 기본 파일명
    let done = false;
    const finish = () => { if (done) return; done = true; document.title = prevTitle; };      // 인쇄 창이 아직 인쇄물을 만드는 중일 수 있어 창(iframe)은 바로 지우지 않음
    try {
        removePrintFrame();
        const fr = document.createElement('iframe');
        fr.setAttribute('aria-hidden', 'true');
        fr.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
        document.body.appendChild(fr);
        __printFrame = fr;
        const doc = fr.contentDocument;
        const pages = canvases.map(c => `<div class="pg"><img alt="견적서" src="${c.toDataURL('image/png')}"></div>`).join('');
        doc.open();
        doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title><style>
            @page { size: A4 portrait; margin: 10mm; }
            html, body { margin: 0; padding: 0; background: #ffffff; }
            .pg { text-align: center; break-after: page; page-break-after: always; }
            .pg:last-child { break-after: auto; page-break-after: auto; }
            .pg img { display: inline-block; max-width: 100%; max-height: 270mm; width: auto; height: auto; object-fit: contain; }
        </style></head><body>${pages}</body></html>`);
        doc.close();
        await Promise.all(Array.from(doc.images).map(img => img.decode ? img.decode().catch(() => {}) : Promise.resolve()));
        document.title = title;
        fr.contentWindow.addEventListener('afterprint', finish, { once: true });
        window.addEventListener('afterprint', finish, { once: true });
        setTimeout(finish, 120000);      // 어떤 이유로 afterprint가 안 와도 2분 뒤 제목 되돌림
        setTimeout(removePrintFrame, 600000);      // 인쇄 전용 창은 10분 뒤(또는 다음 인쇄 때) 정리
        fr.contentWindow.focus();
        fr.contentWindow.print();
        return;
    } catch (err) {
        console.error('iframe 인쇄 실패, 예전 방식으로 인쇄합니다', err);
        removePrintFrame();
    }
    // 예전 방식 (비상용)
    await preparePrintSheet({});
    document.title = title;
    window.addEventListener('afterprint', () => { document.title = prevTitle; }, { once: true });
    isolatePrintSheet();
    setTimeout(() => window.print(), 120);
}
