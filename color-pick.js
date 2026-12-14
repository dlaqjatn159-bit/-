(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['color-pick.js']='20261536';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// color-pick.js — 4막 커튼 원단 고르기 새 화면 (189번): 속지 "빛 한 장" · 겉지 "색 한 장" → 열림(왼쪽 밝은 띠 + 사진) → 고름(띠가 오른쪽으로 건너가며 어두워짐)
//  자리·원단은 data.js 세 자리 엔진(seatSheer · seatDrape, 188번). 블라인드와 벽·바닥 색을 못 잰 겉지는 옛 화면(고르고 있습니다 → 원단 카드) 그대로
//  concierge.js가 부르는 것: wants(칸) · html() · after() · back() · finishHtml(공간) — "3.5-Bridge"·"6-Finish" 화면과 뒤로 가기에서. fabric-pick.js 다음에 읽힘
//  근거: Claude outputs/노트상세 189_시안_정할것_1108_Claude.md, 시안 원단고르기_189_새화면_시안.html

(function() {
    const cz = window.conciergeCore;      // concierge.js와 잇는 다리 (130-4)
    const { state, getLiveDb, roomHasLab } = cz;

    // ---- 손님 화면 낱말 (189번) ----
    const SHEER_NAME = DENSITY_LABELS;      // 정리 2단계: 원단 성질 핵심(fabric-traits.js)의 같은 표
    const SHEER_DENSITY = DENSITY_LABELS;      // 원단 사실 한 줄 (정리 2단계: fabric-traits.js)
    const SHEER_GRAIN = { linen: '린넨', natural: '짜임이 보이는 질감', smooth: '매끈한 질감' };
    const DRAPE_TEX = TEXTURE_SAY;      // 정리 2단계: fabric-traits.js (fabric-pick.js diffTexWord도 같은 표)
    const DRAPE_BLOCK = BLACKOUT_SAY;      // 정리 2단계: fabric-traits.js (fabric-pick.js diffLightWord도 같은 표)
    // 이유 한 줄 (189번, 11-08 사장님 확인: 시안의 추천안)
    const WHY = {
        sheer: {
            light: '바깥 풍경이 또렷이 비쳐, 낮에 창이 가장 환합니다.',
            medium: '바깥이 형태만 흐릿하게 보입니다.',
            day: '낮에는 밖에서 안이 보이지 않고, 빛은 들어옵니다.',
            heavy: '속커튼 가운데 가장 도톰해, 저녁에 불을 켜도 안이 흐릿하게만 보입니다.'
        },
        calm: {      // 넓어 보이게요 · 일상 무채색 구제(neutral, 394번)
            light: '벽에 가까운 밝은 색이라, 창 쪽이 트여 보입니다.',
            lightWhite: '벽과 같은 흰빛이라, 창 쪽이 트여 보입니다.',      // 흰 벽 집: 벽 밝기 90 이상이고 이 색이 85 이상일 때만 (5-9-2)
            mid: '벽과 바닥 사이 색이라, 가장 자연스럽게 어울립니다.',
            deep: '바닥에 가까운 한 톤 짙은 색이라, 창가가 아늑해 보입니다.',
            neutral: '색 기운이 적은 차분한 톤이라, 공간과 무난하게 어우러집니다.'
        },
        weight: {      // 차분하게요 (394번: 폐기어 제거)
            warm: '벽·바닥보다 짙고 따뜻한 색이라, 창가가 차분하고 포근해 보입니다.',
            house: '벽·바닥과 같은 계열의 짙은 색이라, 공간이 차분하고 안정감 있어 보입니다.',
            cool: '벽·바닥보다 짙고 시원한 색이라, 창가가 단정하고 차분해 보입니다.'
        },
        point: {      // 새 포인트 4축 단일 표 (394번 · 문서 #921)
            deep: '밝은 벽 옆에 짙은 색으로 중심을 잡아, 공간이 차분하고 깊이 있어 보입니다.',
            muted: '회색기가 살짝 섞인 차분한 색감이라, 큰 창에 걸어도 튀지 않고 오래 편하게 보입니다.',
            temp: '바탕과 다른 온도의 색감이라, 커튼 하나로 공간 분위기가 산뜻하게 달라집니다.',
            tempCool: '따뜻한 바탕에 시원한 색감을 더해, 커튼 하나로 공간 분위기가 산뜻하게 달라집니다.',
            tempWarm: '차분한 바탕에 따뜻한 색감을 더해, 커튼 하나로 공간 분위기가 한결 포근하게 달라집니다.',
            vivid: '벽·바닥과 뚜렷하게 구분되는 색이라, 창가에 먼저 시선이 갑니다.'
        }
    };
    const HONEST_SCENE = '창밖은 예시 사진입니다.';
    const PHOTO_MISSING = '원단 사진이 아직 없어, 측정한 색으로 보여 드립니다.';
    // "왜 이 셋인가요" 지도의 글 (190번). 둘째 문장의 뒤는 최종 제안 "공간의 색과 빛"(ticket.js HOUSE_MAP_LEAD)과 같은 말
    const MAP_SAY = {
        calm: w => `${w} 모두 선 가까이 있고, 밝기만 다릅니다.`,
        weight: w => `${w} 모두 선보다 짙은 쪽에 있고, 따뜻한 정도만 다릅니다.`,
        point: w => `${w} 모두 선에서 떨어진 색이라, 창가에 포인트가 됩니다.`      // 318번
    };
    const MAP_LEAD = '그림의 선은 이 공간의 벽 색과 바닥 색을 잇습니다. 커튼 색이 선에 가까우면 벽과 바닥이 자연스럽게 이어지고, 선에서 멀어질수록 공간이 차분하고 깊어지거나 창가가 포인트가 됩니다.';      // 394번
    const SCENE_PHOTO = 'photos/scene/window_apt.jpg';      // 속지 빛 한 장 바탕 (예시 창밖 사진 · 256번: 맞은편 아파트 동, 결정 #361)
    const SHEER_BLUR = { light: 2, medium: 7, day: 20, heavy: 40 };          // 창밖이 흐려지는 정도(px) · 256번: 또렷 → 창 줄 형태 → 덩어리 → 안 보임
    const SHEER_VEIL = { light: 0.22, medium: 0.48, day: 0.78, heavy: 0.97 };  // 원단 색이 덮는 정도 · 256번: 중지는 창밖이 안 보이게
    const SWIPE_PX = 80;      // 사진을 이만큼 밀면 다음 원단
    const PUSH_MS = 1100;     // 속지 → 겉지 전환(띠가 되밀기)
    const ARROW = '<svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true"><path d="M0 7h32m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.25"></path></svg>';

    // ---- 작은 도구 ----
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function hexL(hex) {      // 밝기(Lab L)만
        const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return 50;
        const n = parseInt(m[1], 16), lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const y = 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255);
        return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
    }
    const inkOn = hex => hexL(hex) > 58 ? 'var(--ink)' : 'var(--on-band)';      // 색 면 위 글자: 밝으면 먹색, 어두우면 밝은 글자
    const deepOf = hex => (window.RoomColor && RoomColor.doneBandHex && RoomColor.doneBandHex(hex)) || '#2e2924';      // 정해진 띠 (187번)
    const fabOf = id => getLiveDb().find(f => f.id === id) || {};
    // 335번(결정 #435 · AI 할 일 #145): 손님 화면 원단 이름 = 리담 번호 하나("C014-2") — 견적서 · 공간 목록(279번 ticketBookName)과 같은 이름.
    //  번호가 아직 없으면 종류 말("커튼" · "콤비 블라인드"), 견본 블라인드는 그 이름. 책자 원단 이름("넥스 4" · "POA8")은 손님에게 안 보임
    function fabName(id, color) {
        const f = fabOf(id);
        if (typeof ticketBookName === 'function') return ticketBookName({ fabricId: id, colorName: color, presetType: f.categoryType === '블라인드' ? 'blind' : '' });
        return (typeof redamNo === 'function' && redamNo(id, color)) || (f.categoryType === '블라인드' ? '블라인드' : '커튼');
    }
    function shelfCode(id, color) { return typeof redamShelfCode === 'function' ? redamShelfCode(id, color) : ''; }      // 422번(결정 #679): 책자 정리 코드(자리 글자 + 쪽)
    // 278번: 책자 이름은 손님 화면 어디에도 보이지 않음(결정 #435) — 원단 이름 위 "○○ 책자" 줄(옛 bookLine)을 지움
    // 290번(결정 #469): 고른 원단을 부르는 색 이름은 그 원단 색의 색 사전 이름(ticket.js custColorName — 최종 제안 '공간 제안'과 같은 이름). 스며들게 · 무게감 겉커튼만, 못 찾으면 자리 이름 그대로
    function pickedColorName(r, x, id, color) {
        const own = ((r.kind === 'drape' || r.kind === 'blind') && !r.tech && typeof custColorName === 'function')      // 298번: 블라인드도
            ? custColorName(id, color) : '';
        return own || seatName(r, x);
    }
    function colorHex(id, color) {
        const c = (typeof getFabricColors === 'function' ? getFabricColors(id) : []).find(x => x.name === color);
        return (c && c.hex) || '';
    }
    // 같은 원단 한 톤 짙은 색 (색채학 3-8-2): 밝기 4~13 아래 · 색 기운(a·b) 차이 6 안 · 기운이 가장 같고 밝기는 7쯤 아래
    function darkerPair(id, color) {
        const cols = (typeof getFabricColors === 'function' ? getFabricColors(id) : []).filter(c => typeof c.light === 'number' && typeof c.a === 'number' && typeof c.b === 'number');
        const me = cols.find(c => c.name === color); if (!me) return null;
        const dab = c => Math.hypot(c.a - me.a, c.b - me.b);
        return cols.filter(c => c.light < me.light - 3 && c.light > me.light - 14 && dab(c) <= 6)
            .sort((x, y) => (dab(x) + 0.3 * Math.abs(me.light - x.light - 7)) - (dab(y) + 0.3 * Math.abs(me.light - y.light - 7)))[0] || null;
    }

    // ---- 지금 칸과 엔진 결과 ----
    const cur = () => state.pendingItemQueue[state.currentItemIndex] || {};
    function presOf(ed) {      // 느낌: 이 공간만 다르게 고른 값 → 집 값
        if (ed && ed.ownTaste && ed.ownPres) return ed.ownPres;
        const ht = (typeof getHouseTaste === 'function') ? getHouseTaste() : {};
        return (ht && ht.pres) || null;
    }
    function result(item) {
        const ed = state.editingRoom;
        if (!ed || !item) return null;
        const room = cz.roomWithTaste ? cz.roomWithTaste(ed) : ed;
        const pinned = cfPinned(ed, room, item);      // 228번: 색으로 고른 겹은 그 색 한 자리만(고른 원단 먼저 + 그 색 가까운 같은 겹 원단)
        if (pinned) return pinned;
        try {
            if (item.presetType === 'sheer') {
                const r = typeof seatSheer === 'function' ? seatSheer(room) : null;
                return r && r.cards && r.cards.length ? { kind: 'sheer', list: r.cards, at: r.at || 0 } : null;
            }
            if (item.presetType === 'drape' || item.presetType === 'blind') {      // 298번(AI 할 일 #127): 블라인드도 겉지와 같은 색 한 장 — 고른 종류(콤비 · 롤)의 원단으로. 우드 · 알루미늄은 원단이 목록에 없을 때만 그 앞에서 실물 견본(concierge.js) · 304번: 원단이 있으면 느낌을 물어 여기로(결정 #499)
                const kind = item.presetType, cat = kind === 'blind' ? '블라인드' : '겉지';
                if (!roomHasLab(ed)) return null;
                if (presOf(ed) === 'point' && typeof seatDrapeTechs === 'function') {      // 220번: 포인트는 방식 묶음. 방식이 둘 이상이면 맨 끝에 '맡길게요' 묶음(모든 방식의 원단, 방식 차례)
                    const t = seatDrapeTechs(room, cat);
                    if (!t) return null;
                    const list = t.seats.slice();
                    if (list.length > 1) {
                        const seen = new Set(), fabrics = [];
                        list.forEach(y => y.fabrics.forEach(f => { const k = f.id + '__' + f.color; if (!seen.has(k)) { seen.add(k); fabrics.push(f); } }));
                        list.push({ key: 'all', all: true, name: '', hex: list[0].hex, L: list[0].L, a: list[0].a, b: list[0].b, tech: null, n: fabrics.length, fabrics });
                    }
                    return { kind, list, at: 0, house: t.house, baseTemp: t.baseTemp || null, feel: 'point', tech: true };
                }
                const r = typeof seatDrape === 'function' ? seatDrape(room, presOf(ed), cat) : null;
                return r && r.seats && r.seats.length ? { kind, list: r.seats, at: r.at || 0, house: r.house, feel: r.feel } : null;
            }
        } catch (e) { return null; }
        return null;
    }
    // 이 칸을 새 화면으로 고르는지 (속지는 늘, 겉지 · 블라인드(298번)는 벽·바닥 색과 느낌이 있을 때. 원단이 모자란 블라인드는 옛 화면 · 304번: 우드 · 알루미늄도 원단이 있으면 새 화면)
    function wants(item) { return !!result(item || cur()); }

    // ---- 화면 상태 (공간·칸마다) ----
    function cp() {
        const key = (state.editingRoomId || '') + '_' + state.currentItemIndex;
        if (!state.cp || state.cp.key !== key) {
            const r = result(cur()), it = cur(), ed0 = state.editingRoom;
            const needOpenAsk = !!(r && !r.pinned && r.kind === 'drape' && r.feel === 'point' && r.tech && !it.fabricId && !(ed0 && (ed0.pointOpen === 'open' || ed0.pointOpen === 'closed')));      // 395번(결정 #645): 포인트 겉커튼 1회 선택
            const s = { key, view: (r && r.pinned) ? 'open' : (needOpenAsk ? 'openAsk' : ((r && r.tech && r.list.some(y => y.all)) ? 'ask' : 'sheet')), seat: r ? r.at : 0, fab: 0, alt: null, anim: false, chip: 0 };      // 220·228·395번
            // 이미 고른 원단이 있으면(뒤로 와서·다시 상담) 그 자리·그 원단을 고른 모습으로
            // 167번 둘째 줄: 첫 줄 원단이 들어 있는 자리를 첫 장으로
            const pin = it.fabricId ? { fabricId: it.fabricId, colorName: it.colorName }
                : (state.editingRoom && state.editingRoom.altPins && state.editingRoom.altPins[it.presetType]) || null;
            if (r && pin) {
                const rawSk = it.fabricId ? it.seatKey : null;
                const matchSk = rawSk && r.feel === 'point' && typeof normPointTech === 'function' ? (normPointTech(rawSk) || rawSk) : rawSk;      // 394번: 옛 포인트 seatKey 호환
                const keyAt = matchSk ? r.list.findIndex(x => x.key === matchSk) : -1;      // 287·394번
                const order = r.list.map((x, i) => i); if (keyAt > 0) { order.splice(keyAt, 1); order.unshift(keyAt); }
                const find = same => order.some(i => {
                    const x = r.list[i];
                    const j = x.fabrics.findIndex(f => f.id === pin.fabricId && (!same || !pin.colorName || f.color === pin.colorName));
                    if (j < 0) return false;
                    s.seat = i; s.fab = j;
                    if (!same && pin.colorName && x.fabrics[j].color !== pin.colorName) s.alt = { name: pin.colorName, hex: colorHex(pin.fabricId, pin.colorName) };      // "한 톤 짙게"로 고른 색
                    if (it.fabricId) s.view = 'picked';
                    return true;
                });
                if (!find(true)) find(false);
            }
            state.cp = s;
        }
        return state.cp;
    }
    function seatNow() { const r = result(cur()), s = cp(); return r ? r.list[Math.min(s.seat, r.list.length - 1)] : null; }
    function fabNow() {
        const seat = seatNow(), s = cp(); if (!seat) return null;
        const base = seat.fabrics[Math.min(s.fab, seat.fabrics.length - 1)];
        return s.alt ? Object.assign({}, base, { color: s.alt.name, hex: s.alt.hex || colorHex(base.id, s.alt.name) }) : base;
    }
    function seatName(r, x) { return x.key === 'chosen' ? x.name : (r.kind === 'sheer' ? SHEER_NAME[x.key] : x.name); }      // 228번: 색으로 고른 자리는 색 이름
    function whyOf(r, x, room) {      // room (194번): 최종 제안에서 부를 때 그 공간. 없으면 지금 고르는 공간
        if (x && x.why) return x.why;      // 228번: 색으로 고른 자리는 고를 때 본 한 줄
        if (r.kind === 'sheer') return WHY.sheer[x.key] || '';
        if (r.feel === 'calm') {
            const rm = room || state.editingRoom, mc = rm && rm.measuredColor;
            if (x.key === 'light' && mc && mc.wall && mc.wall.L >= 90 && x.L >= 85) return WHY.calm.lightWhite;
            return WHY.calm[x.key] || '';
        }
        if (r.feel === 'weight') return WHY.weight[x.key] || '';
        const rawKey = (x && (x.tech || x.key)) || '';
        const tk = (typeof normPointTech === 'function' ? normPointTech(rawKey) : rawKey) || rawKey;
        if (tk === 'temp') {
            const line = r.baseTemp === 'warm' ? WHY.point.tempCool : (r.baseTemp === 'cool' ? WHY.point.tempWarm : WHY.point.temp);
            return r.kind === 'blind' ? line.replace(/커튼 하나로/g, '블라인드 하나로') : line;      // 395번(결정 #644)
        }
        return WHY.point[tk] || '';
    }
    // 394·395번: 포인트 선택 시 조건부 실무 안내 1줄 (열어 두는 고채도 고지 → 가구 색 연결 → 거실 단독 이중 커튼 권장 → 찬 계열 저녁 노란 조명 확인 → 소품 연결 제안)
    function pointGuideOf(ed, c, tech, kind) {
        if (!ed || !c || typeof c.L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return '';
        const tk = (typeof normPointTech === 'function' ? normPointTech(tech) : tech) || tech || '';
        const mc = ed.measuredColor || {};
        const cC = Math.hypot(c.a, c.b), cH = (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360;
        const cMax = (typeof POINT_CFG !== 'undefined' && POINT_CFG.vividCMax) || 38;
        if (kind === 'drape' && ed.pointOpen === 'open' && cC > cMax) {      // 395번(결정 #646): 열어 두는 기준 고채도 선택 시 1줄 자동 표시
            return '양옆으로 열어 두는 기준이라, 커튼을 다 닫아 두시면 색이 꽤 또렷하게 보일 수 있습니다.';
        }
        const furs = (mc.furniture || []).filter(fu => fu && fu.stay !== false && typeof fu.L === 'number' && typeof fu.a === 'number' && typeof fu.b === 'number');
        const linkFur = furs.find(fu => {
            const de = RedamColor.de2000(fu, c);
            if (de <= 18) return true;
            const fC = Math.hypot(fu.a, fu.b), fH = (Math.atan2(fu.b, fu.a) * 180 / Math.PI + 360) % 360;
            const dh = Math.abs(cH - fH) % 360;
            return cC >= 6 && fC >= 6 && (dh > 180 ? 360 - dh : dh) <= 40;
        });
        if (linkFur) {
            const fn = linkFur.label || linkFur.n || linkFur.name || '가구';
            const ch = fn.charCodeAt(fn.length - 1);
            const josa = (ch >= 0xAC00 && ch <= 0xD7A3 && (ch - 0xAC00) % 28 !== 0) ? '과' : '와';
            const itemW = kind === 'blind' ? '블라인드만' : '커튼만';      // 395번(결정 #644)
            return `함께 놓인 ${fn}${josa} 비슷한 색 기운이라, ${itemW} 따로 보이지 않고 자연스럽게 어우러집니다.`;
        }
        const isLiving = ed.roomType === '거실' || ed.roomType === 'living' || /거실/.test(ed.name || '');
        const cartRoom = (state.roomsCart || []).find(rm => rm && rm.id === state.editingRoomId);
        const hasSheer = ed.planComp === 'double' || (cartRoom && cartRoom.planComp === 'double')
            || (ed.items || []).some(i => i && i.presetType === 'sheer')
            || (ed.existingCurtains || []).some(x => x && x.presetType === 'sheer')
            || (ed.curtains || []).some(x => x && x.presetType === 'sheer')
            || (state.pendingItemQueue || []).some(i => i && i.presetType === 'sheer');
        if (kind === 'drape' && isLiving && !hasSheer && (tk === 'vivid' || c.L < 42)) {
            return ed.pointOpen === 'open'
                ? '양옆으로 열어 두는 기준이라 평소엔 부담이 적지만, 밝은 속커튼을 함께 두시면 닫았을 때도 공간이 한결 편합니다.'
                : '거실 큰 창은 밝은 속커튼과 함께 두시면 낮에는 답답하지 않고 밤에만 포인트가 살아납니다.';
        }
        if (c.b < -2) {
            return '저녁 노란 불빛 아래에서는 색이 조금 달라 보일 수 있어, 집 조명 아래에서 실물을 함께 확인합니다.';
        }
        if (tk === 'muted' || tk === 'temp' || tk === 'vivid') {
            return '쿠션이나 러그 한두 곳에 비슷한 색을 두시면 창가만 따로 보이지 않고 자연스럽습니다.';
        }
        return '';
    }
    const door = (txt, on, extra) => `<button type="button" class="cp-door" onclick="${on}"${extra || ''}>${esc(txt)}${ARROW}</button>`;
    const doorTxtOf = x => { const f0 = x.fabrics[0] || {}, n = x.fabrics.length; return n === 1 ? fabName(f0.id, f0.color) : `원단 ${n}가지 보기`; };      // 문 글자: 원단이 하나면 그 원단 이름 (256번: 한 곳으로 모음)

    // ---- 그리기 ----
    function html() {
        const r = result(cur()); if (!r) return '';
        const s = cp();
        if (s.view === 'openAsk') return openAskHtml();      // 395번(결정 #645): 열어 두는/닫아 두는 포인트 1회 선택
        if (s.view === 'ask') return askHtml(r);      // 220번
        if (s.view === 'open') return openHtml(r);
        if (s.view === 'picked') return pickedHtml(r);
        if (s.view === 'map') return mapHtml(r);      // 190번
        return sheetHtml(r);
    }
    // 395번(결정 #645): 포인트 겉커튼 1회 선택 — 주로 열어 두고 쓰는지 / 자주 닫아 두는지
    function openAskHtml() {
        const po = state.editingRoom && state.editingRoom.pointOpen;
        return cz.askStage('포인트 겉커튼은 평소 어떻게 쓰시나요?', '주로 열어 두는지, 자주 닫아 두는지에 맞춰 색 추천과 안내를 달리해 드립니다.', [
            { label: '주로 열어 두고 써요', on: "window.concierge.cpPointOpen('open')", was: po === 'open' },
            { label: '자주 닫아 둬요', on: "window.concierge.cpPointOpen('closed')", was: po === 'closed' }
        ]);
    }
    // 220번: 포인트 방식 질문 — 블라인드와 같은 질문·같은 틀(concierge.js askStage). 방식 이름은 손님 화면에도 그대로(11-11 결정)
    function askHtml(r) {
        const s = cp(), picked = !!cur().fabricId;
        return cz.askStage('포인트는 어떤 색으로 할까요?', '', r.list.map((y, i) => y.all
            ? { label: '맡길게요', quiet: true, on: `window.concierge.cpTech(${i})`, was: picked && i === s.seat }
            : { label: esc(y.name), extra: (c3 => c3.length ? '<span class="ask-swatch" aria-hidden="true">' + c3.map(c => `<i style="background:${c.hex}"></i>`).join('') + '</span>' : '')(chipsOf(y).slice(0, 3)), on: `window.concierge.cpTech(${i})`, was: picked && i === s.seat }));      // 306번: 그 방식으로 고를 수 있는 색 셋까지(보기만)
    }
    // 220번: 방식 설명 한 장의 색 칩 — 그 방식의 커튼 원단 묶음에서(서로 색 차 8 이상, 다섯까지). i = 그 색 원단의 차례
    function chipsOf(x) {
        const out = [];
        ((x && x.fabrics) || []).forEach((f, i) => {
            if (out.length >= 5 || !f.hex) return;
            if (out.some(p => RedamColor.de2000(p, f) < 8)) return;
            out.push({ hex: f.hex, L: f.L, a: f.a, b: f.b, i });
        });
        return out;
    }
    // 448번(12-11 사장님 '질문 결과를 바꾸기가 어렵네'): 결과 한 장 왼쪽 위에 이 칸에 닿는 답만 한 줄씩 — 다른 답을 누르면 그 답을 이 공간에 적고 결과를 바로 다시 계산(질문을 다시 거치지 않음)
    //  고른 원단이 있는 칸은 이 화면이 아니라 '고른 모습'이라 안 보임 · 색으로 고른 공간(r.pinned)도 안 보임 · 이미 고른 다른 칸의 원단은 그대로
    const RETRY = {
        pres: ['느낌', [['calm', '넓어 보이게'], ['weight', '차분하게'], ['point', '포인트 있게']]],
        tex: ['겉커튼 결', [['smooth', '매끈한'], ['texture', '짜임이 보이는'], ['fluffy', '도톰한']]],
        lightBlock: ['빛', [['light', '들어와도 괜찮게'], ['soft', '적당히 가림'], ['dark', '완전히 어둡게']]],
        privacy: ['바깥 시선', [['open', '괜찮음'], ['some', '조금 가림'], ['high', '많이 가림']]],
        sheer: ['속커튼 결', [['smooth', '매끈한'], ['textured', '짜임이 보이는'], ['linen', '린넨']]]
    };
    const RETRY_KEYS = { drape: ['pres', 'tex', 'lightBlock'], blind: ['pres', 'lightBlock'], sheer: ['privacy', 'sheer'] };
    function retryNow(ed, key) {      // 지금 이 공간에 걸린 답(공간 값이 먼저, 없으면 집 값 — survey.js roomWithSurveyTaste와 같은 차례)
        if (key === 'pres') return presOf(ed);
        const ht = (typeof getHouseTaste === 'function' ? getHouseTaste() : null) || {};
        if (key === 'tex') return (ed.ownTaste && ed.ownTex) || ht.tex || null;
        if (key === 'sheer') return ed.sheerFeel || ({ smooth: 'smooth', texture: 'textured', thick: 'cozy', linen: 'linen', unknown: 'any' })[ht.sheer] || null;
        return ed[key] || null;
    }
    function retryHtml(r) {
        const ed = state.editingRoom, keys = r && !r.pinned && RETRY_KEYS[r.kind];
        if (!ed || !keys) return '';
        const rows = keys.map(k => `<div class="cp-retry-row"><span class="k">${RETRY[k][0]}</span>${RETRY[k][1].map(o => `<button type="button" class="${retryNow(ed, k) === o[0] ? 'is-on' : ''}" onclick="concierge.cpRetry('${k}', '${o[0]}')">${o[1]}</button>`).join('')}</div>`).join('');
        return `<div class="cp-retry${r.kind === 'sheer' ? ' on-paper' : ''}"><span class="cp-retry-ttl">답 바꿔 보기</span>${rows}<button type="button" class="cp-direct-link" onclick="concierge.openDirectPickFromFlow()">샘플북 코드로 바로 찾기 →</button></div>`;      // 499번: 추천 도중 바로 찾기로 전환
    }
    // 한 장: 속지 = 창밖이 비침만큼 흐려지고 원단 색이 덮음 / 겉지 = 화면 전체가 그 색(포인트만 벽·바닥 테두리)
    function sheetHtml(r) {
        const s = cp(), x = r.list[Math.min(s.seat, r.list.length - 1)];
        if (r.tech) {      // 220번: 포인트 방식 설명 한 장 — 벽 바탕 · 커튼 색 면 · 바닥 띠 + 색 칩(누르면 면 색이 바뀜) → "이 방식으로" → 바로 원단 사진
            const chips = chipsOf(x), k = Math.max(0, Math.min(s.chip || 0, chips.length - 1)), face = (chips[k] && chips[k].hex) || x.hex || '#efece6', ink = inkOn(face);
            const chipRow = chips.length > 1 ? `<div class="pt-chips">${chips.map((c, i) => `<button type="button" class="pt-chip${i === k ? ' is-on' : ''}" aria-label="색 ${i + 1}" style="background:${c.hex}" onclick="concierge.cpChip(${i})"></button>`).join('')}</div><span class="pt-cap">고를 수 있는 색</span>` : '';
            const other = r.list.some(y => y.all) ? `<button type="button" class="cp-map-link" onclick="concierge.cpAsk()">다른 색 보기</button>` : '';
            const mcT = state.editingRoom.measuredColor || {};
            const tip = pointGuideOf(state.editingRoom, chips[k] || x, x.key, r.kind);      // 394번
            const tipHtml = tip ? `<span class="pt-cap">${esc(tip)}</span>` : '';
            let desc = (typeof POINT_TECH_DESC !== 'undefined' && POINT_TECH_DESC[x.key]) || '';
            if (r.kind === 'blind') desc = desc.replace(/커튼 하나로/g, '블라인드 하나로');      // 395번(결정 #644)
            return `<div class="cp-stage cp-sheet cp-framed" style="background:${(mcT.wall && mcT.wall.hex) || '#eee9e0'};color:${ink}">
            <i class="cp-frame-in" style="background:${face}"></i><i class="cp-frame-floor" style="background:${(mcT.floor && mcT.floor.hex) || '#b98a5e'}"></i>
            <div class="cp-say"><h1 class="cp-hero">${esc(x.name)}</h1><p class="cp-why">${esc(desc)}</p>${tipHtml}${chipRow}${other}</div>${retryHtml(r)}
            <div class="cp-door-at">${door('이 색으로 할게요', 'concierge.cpOpen()')}</div></div>`;
        }
        const names = r.list.length > 1 ? `<div class="cp-names">${r.list.map((y, i) =>
            `<button type="button" class="${i === s.seat ? 'is-on' : ''}" onclick="concierge.cpSeat(${i})">${esc(seatName(r, y))}</button>`).join('')}</div>` : '';      // 한 장뿐이면 이름 줄 없음
        const doorTxt = doorTxtOf(x);      // 원단이 하나면 그 원단 이름
        // 190번: 겉지 자리가 둘 이상이면 이유 한 줄 아래 작은 글 "왜 이 셋인가요"(두 장이면 "왜 이 둘인가요") → 지도. 한 장·속지는 없음
        const mapLink = r.kind === 'drape' && r.list.length > 1 ? `<button type="button" class="cp-map-link" onclick="concierge.cpMap()">${r.list.length === 2 ? '왜 이 둘인가요' : '왜 이 셋인가요'}</button>` : '';
        const say = `<div class="cp-say"><h1 class="cp-hero">${esc(seatName(r, x))}</h1><p class="cp-why">${esc(whyOf(r, x))}</p>${mapLink}</div>`;      // 222번: 209번 "딱 맞는 ○○ 원단은 아직 없습니다" 한 줄 없앰(11-12 사장님)
        if (r.kind === 'sheer') {      // 256번: 창 하나에 속지 폭을 나란히(C안, 결정 #361) — 같은 창밖이 폭마다 다르게 비침 · 고른 폭이 넓어짐 · 글자는 아래 종이 띠 · 큰 이름은 폭 이름과 겹쳐 뺌
            const at = Math.min(s.seat, r.list.length - 1);
            const panes = r.list.map((y, i) => { const tint = (y.fabrics[0] || {}).hex || '#efece6';      // 덮는 색 = 그 폭의 첫 원단 색
                return `<div class="cp-pane${i === at ? ' is-on' : ''}" data-i="${i}" onclick="concierge.cpSeat(${i})"><img class="cp-scene" src="${SCENE_PHOTO}" alt="" style="filter:blur(${SHEER_BLUR[y.key] || 10}px)"><i class="cp-veil" style="background:${tint};opacity:${SHEER_VEIL[y.key] || 0.6}"></i></div>`; }).join('');
            const tabs = r.list.map((y, i) => `<button type="button" class="${i === at ? 'is-on' : ''}" data-i="${i}" onclick="concierge.cpSeat(${i})">${esc(seatName(r, y))}</button>`).join('');
            return `<div class="cp-stage cp-sheet" style="background:var(--paper);color:var(--ink)">
                <div class="cp-win">${panes}</div>
                <div class="cp-band"><div class="cp-win-names">${tabs}</div>
                    <div class="cp-say"><p class="cp-why">${esc(whyOf(r, x))}</p></div><div class="cp-door-at">${door(doorTxt, 'concierge.cpOpen()')}</div>
                    <span class="cp-honest">${HONEST_SCENE}</span></div>${retryHtml(r)}</div>`;
        }
        const col = inkOn(x.hex);
        if (r.feel !== 'point') return `<div class="cp-stage cp-sheet" style="background:${x.hex};color:${col}">${names}${say}${retryHtml(r)}<div class="cp-door-at">${door(doorTxt, 'concierge.cpOpen()')}</div></div>`;
        const mc = state.editingRoom.measuredColor || {};
        return `<div class="cp-stage cp-sheet cp-framed" style="background:${(mc.wall && mc.wall.hex) || '#eee9e0'};color:${col}">
            <i class="cp-frame-in" style="background:${x.hex}"></i><i class="cp-frame-floor" style="background:${(mc.floor && mc.floor.hex) || '#b98a5e'}"></i>
            ${names}${say}${retryHtml(r)}<div class="cp-door-at">${door(doorTxt, 'concierge.cpOpen()')}</div></div>`;
    }
    // "왜 이 셋인가요" (190번): 종이 위에 최종 제안 "공간의 색과 빛"과 같은 지도(ticket.js drawHouseMap) — 이 공간의 벽·바닥과 선, 세 자리 조각만 진하게, 나머지 원단 색은 흐린 점
    //  조각을 누르면 그 색 한 장으로, ← 는 보던 색 한 장으로
    function mapHtml(r) {
        const word = r.list.length === 2 ? '두 색' : '세 색';
        return `<div class="cp-stage cp-map" style="background:var(--paper-sheet);color:var(--ink)">
            <button type="button" class="cp-map-close" onclick="concierge.cpMapClose()">닫기</button>
            <canvas class="cp-map-cv" width="1800" height="1040" aria-label="벽과 바닥, ${word}의 자리"></canvas>
            <div class="cp-map-say"><p class="cp-map-ttl">${esc((MAP_SAY[r.feel] || MAP_SAY.calm)(word))}</p><p class="cp-map-lead">${esc(MAP_LEAD)}</p></div></div>`;
    }
    function drawMap(stage, r) {
        const cv = stage.querySelector('.cp-map-cv'), ed = state.editingRoom;
        if (!cv || !r || !ed || typeof drawHouseMap !== 'function') return;
        const mc = ed.measuredColor || {};
        const part = k => (mc[k] && typeof mc[k].L === 'number' && mc[k].hex) ? { L: mc[k].L, a: mc[k].a, b: mc[k].b, hex: String(mc[k].hex).toUpperCase(), name: typeof matNameOf === 'function' ? matNameOf(k, mc[k]) : '' } : null;
        const sp = [{ name: ed.name || '', wall: part('wall'), floor: part('floor'), fur: [], fabs: [] }];
        const seats = r.list.map(x => ({ hex: x.hex, L: x.L, a: x.a, b: x.b, name: x.name }));
        const taken = new Set(r.list.map(x => String(x.hex).toUpperCase()));
        const room = cz.roomWithTaste ? cz.roomWithTaste(ed) : ed;
        const dots = (typeof seatPoolColors === 'function' ? seatPoolColors('겉지', room) : [])      // 세 자리를 고른 것과 같은 원단(빛 가림으로 거른 뒤)
            .filter(c => c.hex && !taken.has(String(c.hex).toUpperCase())).map(c => ({ hex: c.hex, L: c.L, b: c.b }));
        const ctx = cv.getContext('2d');
        const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper-sheet').trim() || '#f7f5f1';      // 지도 종이 = 손님 화면 종이(디자인 토큰 정리 A, 232번)
        ctx.save(); ctx.scale(2, 2); ctx.fillStyle = paper; ctx.fillRect(0, 0, 900, 520);
        const hits = (drawHouseMap(ctx, sp, paper, { sel: 0, seats, dots }) || []).filter(q => typeof q.seat === 'number');
        ctx.restore();
        cv.addEventListener('click', e => {      // 세 자리 조각(둘레 16 넉넉히)을 누르면 그 색 한 장으로 (지도 좌표 900×520)
            const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) * 900 / b.width, y = (e.clientY - b.top) * 520 / b.height;
            const hit = hits.find(q => x >= q.x1 - 16 && x <= q.x2 + 16 && y >= q.y1 - 16 && y <= q.y2 + 16);
            if (!hit) return;
            const s = cp(); s.seat = hit.seat; s.fab = 0; s.alt = null; s.view = 'sheet'; rerender();
        });
    }
    // 열림: 왼쪽 360px 밝은 띠(그 원단의 잰 색) + 사진. 사진은 손으로 밀거나 ‹ › 로 바꿈
    function openHtml(r) {
        const s = cp(), x = r.list[Math.min(s.seat, r.list.length - 1)], f = fabNow(), fab = fabOf(f.id), band = f.hex || '#efece6';
        const facts = factsOf(r, f, fab);      // 298번
        const pair = (r.kind === 'drape' || r.kind === 'blind') && !s.alt ? darkerPair(f.id, f.color) : null;      // 298번: 블라인드도
        const base = s.alt ? x.fabrics[Math.min(s.fab, x.fabrics.length - 1)] : null;
        const groups = groupsOf(r, x), many = x.fabrics.length > 1;
        return `<div class="cp-stage cp-open" style="--cp-ink:${inkOn(band)}">      <!-- 276번: ‹ › · 이 원단으로 글자색 = 원단 밝기(밝으면 먹색 · 짙으면 밝은 글자, 결정 #425) -->
            <div class="cp-photo" style="background:${band}"><img class="cp-img" data-id="${esc(f.id)}" data-color="${esc(f.color)}" alt=""><span class="cp-missing" hidden style="color:${inkOn(band)}">${PHOTO_MISSING}</span></div>
            <div class="cp-swipe"></div>
            ${many ? `<button type="button" class="cp-arrow is-prev" aria-label="앞 원단" onclick="concierge.cpStep(-1)">‹</button><button type="button" class="cp-arrow is-next" aria-label="다음 원단" onclick="concierge.cpStep(1)">›</button>` : ''}
            <div class="cp-door-at cp-on-photo">${door('이 원단으로', 'concierge.cpPick()')}</div>
            <div class="cp-strip cp-paper">      <!-- 452번(결정 #739 · #740): 왼쪽 띠 = 원단 목록(종이 바탕). 색 이름 · 코드 · 책자 자리 · 사실은 줄 안에, 아래 칸엔 특징 · 한 톤 짙게만 -->
                ${listHtml(r, x, groups)}
                <div class="cp-fabric cp-more">${[
                    (typeof fabricTraitOf === 'function' && fabricTraitOf(f.id)) ? `<span class="cp-fact">${esc(fabricTraitOf(f.id))}</span>` : '',
                    r.feel === 'point' ? (tip => tip ? `<span class="cp-book">${esc(tip)}</span>` : '')(pointGuideOf(state.editingRoom, f, f.tech || x.tech || x.key, r.kind)) : '',
                    pair ? `<button type="button" class="cp-pair" onclick="concierge.cpAlt('${esc(pair.name)}')"><i class="cp-thumb" data-id="${esc(f.id)}" data-color="${esc(pair.name)}" style="background-color:${pair.hex || band}"></i><span>한 톤 짙게 · ${esc(fabName(f.id, pair.name))}</span></button>` : '',
                    base ? `<button type="button" class="cp-pair" onclick="concierge.cpAlt('')"><i class="cp-thumb" data-id="${esc(base.id)}" data-color="${esc(base.color)}" style="background-color:${base.hex || band}"></i><span>← ${esc(fabName(base.id, base.color))}</span></button>` : '',
                    '<button type="button" class="cp-direct-link" onclick="concierge.openDirectPickFromFlow()">샘플북 코드로 바로 찾기 →</button>'      // 499번: 열림 화면에서도 바로 찾기로 전환
                ].join('')}</div>
            </div></div>`;
    }
    // 452번(결정 #739 · #740): 열림 왼쪽 원단 목록 — 줄마다 잰 색 칩 · 색 이름(색 사전, custColorName) / 리담 코드 · 책자 자리 · 사실
    //  목록을 왼쪽으로 밀면 같은 줄의 책자 자리 · 사실 대신 잰 색 값 L a b(숫자 그대로 — 원단 고르기에만, 최종 제안 · 견적서 · 계약 링크엔 없음)
    //  --p: 0 = 원단 정보, 1 = L a b. s.lab에 기억해 원단 · 자리를 바꿔도 그대로. 줄 차례는 ‹ › 와 같은 groupsOf 차례, 묶음 사이는 틈(is-gap)
    function labNum(v) { return (typeof v === 'number' && isFinite(v)) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) : '–'; }
    function listHtml(r, x, groups) {
        const s = cp();
        let n = 0;
        const rows = groups.map((gr, gi) => gr.map((i, k) => {
            const y = x.fabrics[i], on = i === s.fab && !s.alt, code = fabName(y.id, y.color);
            const cn = typeof custColorName === 'function' ? custColorName(y.id, y.color) : '';
            const tail = [shelfCode(y.id, y.color)].concat(factsOf(r, y, fabOf(y.id))).filter(Boolean).join(' · ');
            const chip = y.hex || ((window.RoomColor && RoomColor.labToHex && typeof y.L === 'number') ? RoomColor.labToHex(y.L, y.a, y.b) : '');      // 칩은 잰 색만(지어낸 색 없음)
            return `<button type="button" class="cp-frow${on ? ' is-on' : ''}${gi && !k ? ' is-gap' : ''}" style="--i:${n++}" aria-pressed="${on}" aria-label="${esc(cn ? cn + ' ' + code : code)}" onclick="concierge.cpFab(${i})">`
                + `<i class="cp-fchip"${chip ? ` style="background:${chip}"` : ''}></i>`
                + `<span class="cp-ftext"><span class="cp-fname">${esc(cn || code)}</span><span class="cp-fsub">${cn ? esc(code) : ''}<span class="cp-ftail">${tail ? (cn ? '\u00a0· ' : '') + esc(tail) : ''}</span></span></span>`
                + `<span class="cp-flab"><span>${labNum(y.L)}</span><span>${labNum(y.a)}</span><span>${labNum(y.b)}</span></span></button>`;
        }).join('')).join('');
        return `<div class="cp-flist" style="--p:${s.lab ? 1 : 0}"><div class="cp-fhead" aria-hidden="true"><span class="cp-flab"><span>L</span><span>a</span><span>b</span></span></div>${rows}</div>`;
    }
    // 고름: 사진은 왼쪽, 띠는 오른쪽으로 건너가며 같은 기운 그대로 어두워짐(Lab 밝기 24)
    function pickedHtml(r) {
        const s = cp(), x = r.list[Math.min(s.seat, r.list.length - 1)], f = fabNow(), fab = fabOf(f.id), band = f.hex || '#efece6';
        const facts = factsOf(r, f, fab);      // 298번
        const moving = s.anim;      // 방금 "이 원단으로"를 누름 → 열림 자리에서 시작해 건너감
        return `<div class="cp-stage cp-picked${moving ? ' is-start' : ''}">
            <div class="cp-photo" style="background:${band}"><img class="cp-img" data-id="${esc(f.id)}" data-color="${esc(f.color)}" alt=""></div>
            <div class="cp-strip cp-dark" style="background:${moving ? 'var(--paper)' : deepOf(band)};color:${moving ? 'var(--ink)' : 'var(--on-band)'}" data-deep="${deepOf(band)}">      <!-- 452번: 건너가기 시작 = 열림 목록과 같은 종이 바탕 → 오른쪽으로 가며 어두워짐 -->
                <div class="cp-list">${r.list.filter(y => !y.all).map(y => { const on = y === x || (!!x.all && y.key === f.tech); return `<span class="${on ? 'is-on' : ''}">${on ? '<i></i>' : ''}${esc(seatName(r, y))}</span>`; }).join('')}</div>
                <div class="cp-fabric">
                    <span class="cp-book">${esc((x.all && typeof POINT_TECH_TERM !== 'undefined' && POINT_TECH_TERM[f.tech]) || pickedColorName(r, x, f.id, f.color))}</span>
                    <span class="cp-name">${esc(fabName(f.id, f.color))}</span>
                    ${(sh => sh ? `<span class="cp-shelf">${esc(sh)}</span>` : '')(shelfCode(f.id, f.color))}
                    <span class="cp-fact">${esc(facts.filter(Boolean).join(' · '))}</span>
                    <span><button type="button" class="cp-link" onclick="concierge.cpOther()">다른 원단 보기</button></span>
                </div>
                <div class="cp-next">${door('다음', 'concierge.cpNext()')}</div>
            </div></div>`;
    }
    // 작은 사진 묶음(묶음 사이는 간격): 속지는 결마다, 포인트는 기법(색)마다, 나머지는 빛 가림 맞음 → 괜찮음 → 뒤.
    //  묶음은 처음 나온 차례, 묶음 안은 엔진 차례. 사진 밀기(‹ ›)도 이 차례를 따름
    function groupsOf(r, x) {
        const gk = y => r.kind === 'sheer' ? (y.grain || '') : (r.feel === 'point' ? (y.tech || '') : (y.fit || ''));
        const groups = [], at = {};
        x.fabrics.forEach((y, i) => { const k = gk(y); if (!(k in at)) { at[k] = groups.length; groups.push([]); } groups[at[k]].push(i); });
        return groups;
    }
    function blackoutKey(f) { return (typeof blackoutLevel === 'function' ? blackoutLevel(f) : f.blackout) || ''; }
    function factsOf(r, f, fab) {      // 원단 사실 한 줄 — 298번: 블라인드는 종류(콤비 · 롤 · 프린트)와 암막 · 투시만, 질감 말 없음(결정 #395 · #466)
        if (r.kind === 'sheer') return [SHEER_GRAIN[f.grain], SHEER_DENSITY[fab.density]];
        if (r.kind === 'blind') {
            const k = typeof blindKind === 'function' ? blindKind(fab) : null, l = typeof blindLight === 'function' ? blindLight(fab) : null;
            return [k ? BLIND_KIND_LABELS[k] : '', (l === 'full' || l === 'see') ? BLIND_LIGHT_LABELS[l] : ''];
        }
        return [DRAPE_TEX[fab.texture], DRAPE_BLOCK[blackoutKey(fab)]];
    }

    // ---- 그린 뒤 (concierge.js render 끝에서 부름) ----
    function after() {
        const btn = document.getElementById('v2FloatingPrevBtn');
        const stage = document.querySelector('.cp-stage');
        if (btn) { btn.classList.toggle('is-cp', !!stage); btn.classList.toggle('is-win', !!(stage && stage.querySelector('.cp-win'))); btn.style.color = ''; }      // 256번: 속지 폭(창밖 사진) 위에서는 ← 에 종이 바탕
        if (!stage || stage.classList.contains('cf-stage')) return;      // 228번: 색으로 고르기 두 장면은 cfAfter가 맡음
        const s = cp(), r = result(cur());
        // 뒤로(왼쪽 위 한 곳): 색 면 위에서는 그 면의 글자색. 열림에서는 "← 그 장 이름"(누르면 한 장으로)
        if (btn) {
            if (s.view === 'open') { btn.style.color = getComputedStyle(stage.querySelector('.cp-strip')).color; if (r) btn.textContent = '← ' + (seatName(r, r.list[Math.min(s.seat, r.list.length - 1)]) || '포인트'); }      // 220번: 맡길게요 묶음은 이름이 없음
            else if (s.view === 'picked') btn.style.color = '#fff';
            else if (s.view === 'map') { btn.style.color = 'var(--ink)'; if (r) btn.textContent = '← ' + seatName(r, r.list[Math.min(s.seat, r.list.length - 1)]); }      // 190번: 지도에서 ← 는 보던 색 한 장으로
            else if (stage.classList.contains('cp-framed')) { const mcB = (state.editingRoom && state.editingRoom.measuredColor) || {}; btn.style.color = inkOn((mcB.wall && mcB.wall.hex) || '#eee9e0'); }      // 221번: 포인트 한 장은 ← 가 벽 띠 위에 있음 → 벽 색에 맞춘 글자색
            else btn.style.color = getComputedStyle(stage).color;
        }
        if (s.view === 'map') drawMap(stage, r);      // 190번
        // 사진: 원단 사진(기기에 넣은 보정 사진 → 앱 photos/) 주소를 찾아 넣음. 없으면 잰 색 + 한 줄
        stage.querySelectorAll('.cp-img').forEach(img => {
            cz.findPhoto(img.dataset.id, img.dataset.color).then(url => {
                if (!img.isConnected) return;
                if (url) { img.src = url; img.classList.add('is-in'); }
                else { const m = img.parentNode.querySelector('.cp-missing'); if (m) m.hidden = false; }
            });
        });
        stage.querySelectorAll('.cp-thumb[data-id]').forEach(el => {
            cz.findPhoto(el.dataset.id, el.dataset.color).then(url => { if (url && el.isConnected) el.style.backgroundImage = `url("${url}")`; });
        });
        // 한 장에서는 다음 화면(열림) 사진을 미리 받아 둠
        if (s.view === 'sheet' && r) { const x = r.list[Math.min(s.seat, r.list.length - 1)]; x.fabrics.slice(0, 6).forEach(f => cz.findPhoto(f.id, f.color)); }
        // 열림: 손으로 밀기
        const sw = stage.querySelector('.cp-swipe');
        if (sw) {
            let x0 = null, id = null;
            sw.addEventListener('pointerdown', e => { x0 = e.clientX; id = e.pointerId; try { sw.setPointerCapture(id); } catch (er) {} });
            sw.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > SWIPE_PX) step(dx < 0 ? 1 : -1); });
            sw.addEventListener('pointercancel', () => { x0 = null; });
        }
        // 452번(결정 #740): 원단 목록을 옆으로 밀면 원단 정보 ↔ L a b. 가로로 먼저 8px 움직일 때만(세로면 그냥 스크롤),
        //  손가락을 1:1로 따라가고(160px = 한 번), 놓으면 빨리 튕긴 쪽 또는 절반을 넘은 쪽으로. 밀고 난 바로 뒤의 누름은 줄 고르기로 치지 않음
        const fl = stage.querySelector('.cp-flist');
        if (fl) {
            const onRow = fl.querySelector('.cp-frow.is-on'); if (onRow) onRow.scrollIntoView({ block: 'nearest' });
            const setP = p => fl.style.setProperty('--p', p.toFixed(3));
            let g = null;
            fl.addEventListener('pointerdown', e => { const p0 = s.lab ? 1 : 0; g = { x: e.clientX, y: e.clientY, p0, p: p0, on: false, t: performance.now(), lx: e.clientX, vx: 0, id: e.pointerId }; });
            fl.addEventListener('pointermove', e => {
                if (!g) return;
                const dx = e.clientX - g.x, dy = e.clientY - g.y;
                if (!g.on) {
                    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
                    if (Math.abs(dy) >= Math.abs(dx)) { g = null; return; }
                    g.on = true; fl.classList.add('is-drag'); try { fl.setPointerCapture(g.id); } catch (er) {}
                }
                const now = performance.now(); g.vx = (e.clientX - g.lx) / Math.max(1, now - g.t); g.t = now; g.lx = e.clientX;
                g.p = Math.max(0, Math.min(1, g.p0 - dx / 160)); setP(g.p);
            });
            const end = () => {
                if (!g) return;
                const was = g.on, vx = g.vx, p = g.p; g = null;
                if (!was) return;
                fl.classList.remove('is-drag'); void fl.offsetWidth;      // 따라가기를 끈 것이 먼저 들어가야 남은 거리가 움직임으로 보임
                s.lab = Math.abs(vx) > 0.35 ? vx < 0 : p > 0.5; setP(s.lab ? 1 : 0);
                fl.dataset.dragged = '1'; setTimeout(() => { delete fl.dataset.dragged; }, 60);
            };
            fl.addEventListener('pointerup', end); fl.addEventListener('pointercancel', end);
            fl.addEventListener('click', e => { if (fl.dataset.dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
        }
        // 고름: 다음 그림에서 건너감
        if (s.view === 'picked' && s.anim) {
            s.anim = false;
            const strip = stage.querySelector('.cp-strip');
            requestAnimationFrame(() => requestAnimationFrame(() => {
                stage.classList.remove('is-start');
                if (strip) { strip.style.background = strip.dataset.deep; strip.style.color = 'var(--on-band)'; }
            }));
        }
    }

    // ---- 누르기 ----
    function rerender() { cz.render(); }
    // 347번: 열림에서 원단만 바꿀 때(작은 사진 · ‹ › · 사진 밀기 · 한 톤 짙게)는 화면을 다시 그리지 않고 그 자리에서 바꿈
    //  — 누를 때마다 화면 전체가 새로 나타나고 사진이 비었다 채워지며 깜빡이던 것(256번 속지 폭과 같은 방식). 틀이 다르면 false → 예전처럼 다시 그림
    function swapOpen() {
        const stage = document.querySelector('.cp-stage.cp-open'), r = result(cur()), s = cp();
        if (!stage || !r || s.view !== 'open') return false;
        const box = document.createElement('div'); box.innerHTML = openHtml(r);
        const fresh = box.firstElementChild;
        const strip = stage.querySelector('.cp-strip'), photo = stage.querySelector('.cp-photo'), fabric = stage.querySelector('.cp-fabric');
        const nStrip = fresh.querySelector('.cp-strip'), nPhoto = fresh.querySelector('.cp-photo'), nu = fresh.querySelector('.cp-img'), nFabric = fresh.querySelector('.cp-fabric');
        const thumbs = stage.querySelectorAll('.cp-flist .cp-frow'), nThumbs = fresh.querySelectorAll('.cp-flist .cp-frow');      // 452번: 작은 사진 대신 목록 줄
        if (!strip || !photo || !fabric || thumbs.length !== nThumbs.length) return false;
        const ink = fresh.style.getPropertyValue('--cp-ink');      // 452번: 띠는 종이 바탕 그대로 — 원단 밝기를 따르는 글자색은 사진 위(‹ › · 이 원단으로 · 사진 없음 한 줄)만
        stage.style.setProperty('--cp-ink', ink);      // ‹ › · 이 원단으로 글자색(276번)
        photo.style.background = nPhoto.style.background;
        fabric.innerHTML = nFabric.innerHTML;      // 특징 · 한 톤 짙게(452번)
        thumbs.forEach((el, i) => { const on = nThumbs[i].classList.contains('is-on'); el.classList.toggle('is-on', on); el.setAttribute('aria-pressed', on); });
        const onRow = stage.querySelector('.cp-flist .cp-frow.is-on'); if (onRow) onRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });      // 452번: ‹ › · 사진 밀기로 넘겨도 고른 줄이 목록 안에 보이게
        fabric.querySelectorAll('.cp-thumb[data-id]').forEach(el => {
            cz.findPhoto(el.dataset.id, el.dataset.color).then(url => { if (url && el.isConnected) el.style.backgroundImage = `url("${url}")`; });
        });
        // 사진: 새 사진을 앞 사진 위에 얹어 나타나게 하고, 다 나타난 뒤 앞 사진을 뺌 → 사이에 빈 바탕이 안 보임
        //  아직 안 나타난 사진(받는 중)은 바로 뺌 — 늦게 온 답이 지금 원단의 안내 글을 건드리지 않게
        const miss = photo.querySelector('.cp-missing');
        photo.querySelectorAll('.cp-img:not(.is-in)').forEach(e => e.remove());
        photo.insertBefore(nu, miss);
        cz.findPhoto(nu.dataset.id, nu.dataset.color).then(url => {
            if (!nu.isConnected) return;
            const before = [];
            for (let e = nu.previousElementSibling; e && e.classList.contains('cp-img'); e = e.previousElementSibling) before.push(e);
            if (url) { nu.src = url; void nu.offsetWidth; nu.classList.add('is-in'); }
            else before.forEach(e => e.classList.remove('is-in'));
            const last = !(nu.nextElementSibling && nu.nextElementSibling.classList.contains('cp-img'));      // 그사이 또 바꿨으면 안내 글은 그쪽이 맡음
            if (miss && last) { miss.hidden = !!url; miss.style.color = ink; }
            setTimeout(() => before.forEach(e => e.remove()), 400);      // 사진이 나타나는 0.25초(--m-pick)가 지난 뒤
        });
        return true;
    }
    function step(d) {
        const r = result(cur()), seat = seatNow(), s = cp(); if (!r || !seat || seat.fabrics.length < 2) return;
        const order = [].concat(...groupsOf(r, seat)), k = order.indexOf(s.fab);
        s.fab = order[(k + d + order.length) % order.length]; s.alt = null; swapOpen() || rerender();      // 347번
    }
    // 뒤로 가기: 열림 → 한 장. 그 밖은 앱의 뒤로 가기 그대로 (concierge.js prevStep 맨 앞에서 부름)
    function back() {
        if (state.step !== '3.5-Bridge') return false;
        const s = cp(), r0 = result(cur());
        if (s.view === 'ask' && r0 && r0.kind === 'drape' && r0.feel === 'point' && r0.tech) {      // 395번: 포인트 4축 → 열림/닫힘 질문
            s.view = 'openAsk'; rerender(); return true;
        }
        if (!document.querySelector('.cp-stage')) return false;
        if (s.view === 'open' || s.view === 'map') {      // 190번: 지도에서도 ← 는 한 장으로 · 220번: 맡길게요 묶음의 열림은 방식 질문으로
            const x0 = r0 && r0.list[Math.min(s.seat, r0.list.length - 1)];
            s.view = (x0 && x0.all) ? 'ask' : 'sheet'; s.alt = null; rerender(); return true;
        }
        if (s.view === 'sheet') {      // 220·395번: 방식 설명 한 장 → 방식 질문(1축뿐인 포인트 겉커튼이면 열림/닫힘 질문)
            if (r0 && r0.tech && r0.list.some(y => y.all)) { s.view = 'ask'; rerender(); return true; }
            if (r0 && r0.kind === 'drape' && r0.feel === 'point' && r0.tech) { s.view = 'openAsk'; rerender(); return true; }
        }
        return false;
    }
    // 다음: 칸에 적고 다음 칸으로(옛 pickQueueFabric 그대로). 속지 → 겉지는 띠가 그대로 왼쪽으로 밀고 나가며 겉지 색 한 장을 데려옴(D안)
    function next() {
        const f = fabNow(), it = cur(); if (!f) return;
        const nextItem = state.pendingItemQueue[state.currentItemIndex + 1];
        const push = it.presetType === 'sheer' && nextItem && nextItem.presetType === 'drape' && wants(nextItem)
            && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
        const old = push ? document.querySelector('.cp-stage') : null;
        const ghost = old ? old.cloneNode(true) : null;
        state.cp = null;
        window.concierge.pickQueueFabric(f.id, f.color);
        if (!ghost) return;
        const fresh = document.querySelector('.cp-stage'), view = document.getElementById('v2Viewport');
        if (!fresh || !view) return;
        const wrap = fresh.closest('.stage-transition'); if (wrap) wrap.style.animation = 'none';
        ghost.classList.add('cp-ghost'); ghost.setAttribute('aria-hidden', 'true');
        view.appendChild(ghost);
        const ease = getComputedStyle(document.documentElement).getPropertyValue('--page-transition-ease').trim() || 'ease';
        const a = ghost.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], { duration: PUSH_MS, easing: ease, fill: 'forwards' });
        fresh.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], { duration: PUSH_MS, easing: ease });
        a.onfinish = () => ghost.remove();
        setTimeout(() => { if (ghost.isConnected) ghost.remove(); }, PUSH_MS + 300);
    }
    Object.assign(window.concierge, {
        cpSeat: i => {
            const s = cp(); s.seat = i; s.fab = 0; s.alt = null;
            const stage = document.querySelector('.cp-stage'), win = stage && stage.querySelector('.cp-win'), r = result(cur()), x = r && r.list[i];
            if (!win || !x) { rerender(); return; }
            // 256번: 속지 폭은 화면을 다시 그리지 않고 그 자리에서 바꿈 — 고른 폭이 0.25초 동안 넓어지게
            stage.querySelectorAll('.cp-pane, .cp-win-names button').forEach(el => el.classList.toggle('is-on', Number(el.dataset.i) === i));
            stage.querySelector('.cp-why').textContent = whyOf(r, x);
            stage.querySelector('.cp-door-at').innerHTML = door(doorTxtOf(x), 'concierge.cpOpen()');
            x.fabrics.slice(0, 6).forEach(f => cz.findPhoto(f.id, f.color));      // 다음 화면(열림) 사진을 미리 받아 둠 — after()와 같음
        },
        cpOpen: () => { const s = cp(); s.view = 'open'; s.alt = null; rerender(); },
        cpMap: () => { const s = cp(); s.view = 'map'; rerender(); },      // 190번: 왜 이 셋인가요
        cpRetry: (key, val) => {      // 448번: 답 하나를 바꾸고 이 칸 결과를 다시 계산 — 공간(roomsCart)에도 같이 적어 공간 화면 · 최종 제안 · 입체 방이 새 답을 따름(fixDone과 같은 칸)
            const ed = state.editingRoom; if (!ed || !RETRY[key]) return;
            const t = state.roomsCart.find(r => r.id === state.editingRoomId);
            const put = (k, v) => { ed[k] = v; if (t) t[k] = v; };
            if (key === 'pres' || key === 'tex') { put('ownTaste', true); put(key === 'pres' ? 'ownPres' : 'ownTex', val); if (key === 'pres' && val !== 'point') put('pointOpen', null); }      // 395번 정리와 같음
            else if (key === 'sheer') put('sheerFeel', val);
            else put(key, val);
            state.cp = null; rerender();      // 화면 상태를 비워 새 결과의 첫 장부터(포인트로 바꾸면 '평소 어떻게 쓰시나요'부터)
        },
        cpMapClose: () => { const s = cp(); if (s.view === 'map') { s.view = 'sheet'; rerender(); } },      // 407번: 왜 이 셋인가요 지도 닫기
        cpFab: i => { const s = cp(); s.fab = i; s.alt = null; swapOpen() || rerender(); },      // 347번
        cpStep: d => step(d),
        cpAlt: name => { const s = cp(), f = seatNow() && seatNow().fabrics[s.fab]; s.alt = name && f ? { name, hex: colorHex(f.id, name) } : null; swapOpen() || rerender(); },      // 347번
        cpPick: () => {      // 이 원단으로: 칸에 바로 적고(다음을 누르기 전에 뒤로 가도 남게) 띠가 건너감
            const s = cp(), f = fabNow(), it = cur(); if (!f) return;
            it.fabricId = f.id; it.colorName = f.color;
            const st = seatNow(); it.seatKey = st ? (st.all ? (f.tech || null) : st.key) : null;      // 287번: 손님이 고른 자리 — 같은 원단이 두 자리에 들어 있어도 입체 방 · 최종 제안이 이 자리의 이름 · 이유를 따름(포인트 '맡길게요' 묶음은 그 원단의 방식)
            s.view = 'picked'; s.anim = true; rerender();
        },
        cpOther: () => { const s = cp(); s.view = 'open'; rerender(); },
        // 220번: 포인트 방식 — 방식 고르기(맡길게요 묶음은 바로 열림) · 방식 질문으로 · 색 칩(면 색과 열림 첫 원단을 그 색으로)
        cpPointOpen: val => {      // 395번(결정 #645): 열어 두는/닫아 두는 포인트 선택 저장 후 4축 질문으로
            const v = val === 'open' ? 'open' : 'closed';
            if (state.editingRoom) state.editingRoom.pointOpen = v;
            const t = (state.roomsCart || []).find(rm => rm && rm.id === state.editingRoomId);
            if (t) t.pointOpen = v;
            const r = result(cur()), s = cp();
            s.seat = r ? r.at : 0; s.fab = 0; s.chip = 0; s.alt = null;
            s.view = (r && r.tech && r.list.some(y => y.all)) ? 'ask' : 'sheet';
            rerender();
        },
        cpTech: i => { const r = result(cur()), s = cp(), y = r && r.list[i]; if (!y) return; s.seat = i; s.fab = 0; s.chip = 0; s.alt = null; s.view = y.all ? 'open' : 'sheet'; rerender(); },
        cpAsk: () => { const s = cp(); s.view = 'ask'; s.alt = null; rerender(); },
        cpChip: i => { const s = cp(), c = chipsOf(seatNow())[i]; if (!c) return; s.chip = i; s.fab = c.i; s.alt = null; rerender(); },
        cpNext: () => next()
    });

    // ---- 228번: 색으로 고르기 — 장면 2 색 고르기(3.2-Color-Pick) · 장면 3 이 색으로 할 수 있는 구성(3.3-Color-Comps) ----
    //  엔진은 data.js colorFirstChips · colorFirstSeat · colorFirstNear. 입구는 concierge.js 구성 사진 화면 질문 줄 오른쪽 글자(cfCan, 233번)
    //  관계 한 줄은 위 WHY 표를 빌림(whyOf). 어느 자리에도 안 드는 색만 아래 두 문장 (11-13 ③ 초안 — 사장님 아침 확인)
    const CF_NONE = {      // 394번: 해결책을 함께 주는 전문가 안내 문구
        strong: '벽·바닥과 대비가 큰 색이라, 창가에 가장 먼저 시선이 갑니다.',
        other: '벽·바닥과 분위기가 꽤 다른 색입니다. 쿠션이나 러그 한두 곳과 색을 이어 주시면 자연스럽게 어우러집니다.'
    };
    function cfWhy(seat, room) {      // seat: { feel, key, tech, house, baseTemp, L, kind? } (색 칸의 seat 또는 공간의 colorFirst)
        if (!seat) return '';
        if (seat.feel === 'none') return CF_NONE[seat.key] || CF_NONE.other;
        const bt = seat.baseTemp || (room && room.measuredColor && typeof houseTypeOf === 'function' ? houseTypeOf(room.measuredColor, room).baseTemp : null);
        return whyOf({ kind: seat.kind === 'blind' ? 'blind' : 'drape', feel: seat.feel, house: seat.house, baseTemp: bt }, { key: seat.key, tech: seat.tech, L: seat.L }, room);      // 395번(결정 #644)
    }
    function cfData() {
        const ed = state.editingRoom;
        if (!ed || typeof colorFirstChips !== 'function') return null;
        try { return colorFirstChips(cz.roomWithTaste ? cz.roomWithTaste(ed) : ed); } catch (e) { return null; }
    }
    function cfState(d) {      // 공간마다 짚은 칸 기억
        const key = String(state.editingRoomId || '');
        if (!state.cf || state.cf.key !== key) state.cf = { key, at: d ? d.at : 0 };
        if (d) state.cf.at = Math.max(0, Math.min(state.cf.at, d.chips.length - 1));
        return state.cf;
    }
    // 233번: 입구(구성 사진 화면 질문 줄 오른쪽 글자)를 그릴지 — 색 칸이 하나라도 나오면 true. 예전 다섯째 칸 색 줄무늬(cfBand)는 뺌
    function cfCan() { return !!cfData(); }
    function cfHtml() {
        const d = cfData(); if (!d) return '';
        const ed = state.editingRoom, s = cfState(d), x = d.chips[s.at], ink = inkOn(x.hex);
        const say = `<h1 class="cp-hero">${esc(x.name)}</h1><p class="cp-why">${esc(cfWhy(x.seat ? Object.assign({ L: x.L }, x.seat) : null, ed))}</p>`;
        if (state.step === '3.3-Color-Comps') {      // 장면 3: 구성 카드(오른쪽 위) — 구성 사진 · 구성 이름 · 원단 이름
            const cards = x.comps.map((c, i) => `<button type="button" class="cf-comp" onclick="concierge.cfComp(${i})">
                <i class="cf-comp-ph" style="background:${(cz.compCardBg && cz.compCardBg(c.comp)) || c.hex || ''}"></i>
                <span class="cf-comp-name">${esc((cz.COMP_NAMES && cz.COMP_NAMES[c.comp]) || '')}</span><span class="cf-comp-fab">${esc(fabName(c.id, c.color))}</span></button>`).join('');
            return `<div class="cp-stage cp-sheet cf-stage" style="background:${x.hex};color:${ink}"><div class="cf-comps">${cards}</div><div class="cp-say">${say}</div></div>`;
        }
        // 장면 2: 색 칩 — 앞 묶음 · (줄 바꿈) · 뒷 묶음. 칸 차례 = d.chips 차례
        const chip = (c, i) => `<button type="button" class="pt-chip${i === s.at ? ' is-on' : ''}" aria-label="${esc(c.name)}" style="background:${c.hex}" onclick="concierge.cfChip(${i})"></button>`;
        const nf = d.chips.filter(c => c.front).length;
        const chips = d.chips.map((c, i) => (i === nf && nf > 0 ? '<i class="cf-gap"></i>' : '') + chip(c, i)).join('');
        return `<div class="cp-stage cp-sheet cf-stage" style="background:${x.hex};color:${ink}">
            <div class="cp-say">${say}<div class="pt-chips cf-chips">${chips}</div></div>
            <div class="cp-door-at">${door('이 색으로', 'concierge.cfGo()')}</div></div>`;
    }
    function cfAfter() {      // 뒤로(왼쪽 위 한 곳) 글자색 = 색 면 위 글자색
        const stage = document.querySelector('.cf-stage'), btn = document.getElementById('v2FloatingPrevBtn');
        if (!stage || !btn) return;
        btn.classList.add('is-cp');
        btn.style.color = getComputedStyle(stage).color;
    }
    // 원단 화면: 색으로 고른 겹(겉지·속지)은 "그 색" 한 자리만 — 블라인드는 옛 화면이 altPins로 첫 장에 꽂음(concierge.js startFabric)
    function cfPinned(ed, room, item) {
        const cf = ed && ed.colorFirst, kind = item && item.presetType;
        if (!cf || !cf.fabricId || cf.kind !== kind || (kind !== 'drape' && kind !== 'sheer' && kind !== 'blind') || typeof colorFirstNear !== 'function') return null;      // 298번: 블라인드도
        if (kind !== 'sheer' && !roomHasLab(ed)) return null;
        const fabrics = colorFirstNear(room, kind, cf);
        if (!fabrics.length) return null;
        const seat = { key: 'chosen', tech: cf.tech || null, name: cf.name || '', hex: fabrics[0].hex || cf.hex, L: cf.L, a: cf.a, b: cf.b, why: cfWhy(cf, ed), n: fabrics.length, fabrics };      // 394번: tech 보존
        return { kind, list: [seat], at: 0, house: cf.house || null, feel: kind !== 'sheer' ? (cf.feel === 'none' ? 'point' : cf.feel) : null, pinned: true };
    }
    // 카드 누름: 공간에 구성·색으로 고름을 적고, 고른 원단이 정한 답(느낌·결·종류)을 채워 질문을 건너뛰고 길잡이를 이어감
    function cfPickComp(i) {
        const ed = state.editingRoom, d = cfData(); if (!ed || !d) return;
        const x = d.chips[cfState(d).at], c = x && x.comps[i]; if (!c) return;
        const t = state.roomsCart.find(r => r.id === state.editingRoomId); if (!t) return;
        const f = getLiveDb().find(z => z.id === c.id) || {};
        const isWood = c.kind === 'blind' && typeof blindKind === 'function' && blindKind(f) === 'wood';
        const seat = colorFirstSeat(ed.measuredColor, Object.assign({}, c, { isWood }), ed) || { feel: 'none', key: 'other', tech: null, house: null, baseTemp: null };
        t.planComp = c.comp; t.planPicked = true; t.compOk = true; t.pointTech = null; t.pointOpen = null;      // 395번
        t.colorFirst = { name: x.name, hex: x.hex, comp: c.comp, kind: c.kind, fabricId: c.id, colorName: c.color, L: c.L, a: c.a, b: c.b, feel: seat.feel, key: seat.key, tech: seat.tech || null, house: seat.house || null, baseTemp: seat.baseTemp || null };
        if (c.kind === 'drape' || c.kind === 'blind') { t.ownTaste = true; t.ownPres = seat.feel === 'none' ? 'point' : seat.feel; }
        if (c.kind === 'drape') t.ownTex = { smooth: 'smooth', natural: 'texture', cozy: 'fluffy' }[f.texture] || null;      // 결을 모르는 원단은 비워 둠(길잡이는 colorFirst로 결 질문을 건너뜀)
        if (c.kind === 'blind') t.blindWant = (typeof blindKind === 'function' && blindKind(f)) || 'any';
        if (c.kind === 'sheer') t.sheerFeel = { linen: 'linen', smooth: 'smooth', natural: 'textured' }[typeof sheerGrain === 'function' ? sheerGrain(f) : ''] || 'any';
        window.concierge.flowNext();
    }
    Object.assign(window.concierge, {
        cfOpen: () => { const d = cfData(); if (!d) return; cfState(d); cz.goToStep('3.2-Color-Pick'); },
        cfChip: i => { const d = cfData(); if (!d || !d.chips[i]) return; cfState(d).at = i; rerender(); },
        cfGo: () => { const d = cfData(); if (!d) return; cfState(d); cz.goToStep('3.3-Color-Comps'); },
        cfComp: i => cfPickComp(i)
    });

    // ---- 마무리 (6-Finish, A안 띠가 남음): 오른쪽 어두운 띠에 이 공간에서 정한 속지·겉지 + "○○ 마치기 →" ----
    //  커튼 원단을 하나라도 색과 함께 골랐을 때만. 아니면 '' (옛 마무리 화면)
    function finishHtml(room) {
        const picked = (room && room.items || []).filter(i => (i.presetType === 'sheer' || i.presetType === 'drape' || i.presetType === 'blind') && i.fabricId && colorHex(i.fabricId, i.colorName));      // 273번: 블라인드도 띠 · 방 그림
        if (!picked.length) return '';
        const lead = picked.find(i => i.presetType === 'drape') || picked[0];
        const rows = picked.map(i => { const sh = shelfCode(i.fabricId, i.colorName); return `<div class="cp-fin-row"><i style="background:${colorHex(i.fabricId, i.colorName)}"></i><span>${esc(fabName(i.fabricId, i.colorName))}${sh ? `<em class="cp-shelf-in">${esc(sh)}</em>` : ''}</span></div>`; }).join('');
        // 260번: 띠가 넓어지며 칩 · 크기 아래에 이 공간의 멈춘 그림(입체 방 엔진이 그림) — 누르면 손님용 입체 방. 그릴 수 없으면 concierge.js가 좁은 띠로 되돌림
        const w = Number(room.width) || 0, h = Number(room.height) || 0, pic = !!(window.RedamRoom3D && window.RedamRoom3D.still && w && h);
        const info = w && h ? `<p class="cp-fin-info">가로 ${w} × 높이 ${h}</p>` : '';      // 303번: 결정 #413
        const card = pic ? `<button type="button" class="cp-fin-room is-wait" id="finRoom" onclick="window.concierge.finRoomOpen()"><span class="cp-fin-pic"><img alt="" hidden></span><span class="cp-fin-in">누르면 이 공간 안으로 들어갑니다${ARROW}</span></button>` : '';
        return `<div class="cp-strip cp-dark cp-fin-band${pic ? ' cp-fin-wide' : ''}" style="background:${deepOf(colorHex(lead.fabricId, lead.colorName))};color:var(--on-band)">
            <div class="cp-fin-top"><div class="cp-fin-chips">${rows}</div>${info}</div>${card}<div class="cp-next">${door(room.name + ' 마치기', 'window.concierge.commitRoomCart()')}</div></div>`;
    }

    // 260번: 입체 방 손님용 후보 — 고를 때 본 자리(겉지 세 자리 · 속지 네 폭)마다 원단 하나. 고른 원단이 든 자리는 고른 원단, 나머지는 그 자리의 첫 원단
    //  돌려주는 것 { list: [{ name, hex, density, why, fabricId, colorName }], at: 고른 원단의 자리 } · 자리를 못 찾으면 고른 원단 하나만
    function candsOf(item) {
        try {
            if (!item || !item.fabricId) return null;
            const r = result(item); if (!r) return null;
            const one = (x, id, color) => ({ name: pickedColorName(r, x, id, color) + ' · ' + fabName(id, color), shelf: shelfCode(id, color), hex: colorHex(id, color), density: fabOf(id).density || null, blackout: typeof blackoutLevel === 'function' ? blackoutLevel(fabOf(id)) : null, why: whyOf(r, x), fabricId: id, colorName: color, seatKey: x.key });      // 287·422번: seatKey · 책자 정리 코드
            const seats = r.list.filter(x => !x.all), list = [];
            const holds = x => x.fabrics.some(f => f.id === item.fabricId);
            const normSk = item.seatKey && r.feel === 'point' && typeof normPointTech === 'function' ? (normPointTech(item.seatKey) || item.seatKey) : item.seatKey;      // 394번
            let at = normSk ? seats.findIndex(x => x.key === normSk && holds(x)) : -1;      // 287·394번
            if (at < 0) at = seats.findIndex(x => x.fabrics.some(f => f.id === item.fabricId && (!item.colorName || f.color === item.colorName)));
            if (at < 0) at = seats.findIndex(holds);      // "한 톤 짙게"로 고른 색 — 같은 원단이 든 자리
            const used = new Set([item.fabricId + '__' + (item.colorName || '')]);      // 287번: 다른 자리 칸에 고른 원단 · 이미 선 원단이 또 서지 않게
            seats.forEach((x, i) => {
                if (i === at) { list.push(one(x, item.fabricId, item.colorName)); return; }
                const f = x.fabrics.find(y => !used.has(y.id + '__' + y.color)) || x.fabrics[0];
                used.add(f.id + '__' + f.color); list.push(one(x, f.id, f.color));
            });
            if (at < 0) return { list: [{ name: fabName(item.fabricId, item.colorName), shelf: shelfCode(item.fabricId, item.colorName), hex: colorHex(item.fabricId, item.colorName), density: fabOf(item.fabricId).density || null, why: '', fabricId: item.fabricId, colorName: item.colorName }], at: 0 };
            return { list, at };
        } catch (e) { return null; }
    }
    // 최종 제안 "공간의 색과 빛" 문장 (194번): 4막에서 손님이 본 이유 한 줄과 같은 말
    //  room = 저장된 공간(raw), kind = '속지'·'겉지', fabricId·colorName = 고른 원단. 자리를 못 찾으면 '' (ticket.js가 예전 문장으로)
    function whyLineFor(room, kind, fabricId, colorName) {
        try {
            if (!room || !fabricId) return '';
            kind = ({ '속커튼': '속지', '겉커튼': '겉지' })[kind] || kind;      // 278번: ticket.js가 품목 글자를 '속커튼 · 겉커튼'으로 넘겨도(279번) 아래 '속지' · '겉지' 비교가 그대로 맞게
            const cfw = room.colorFirst;      // 228번: 색으로 고른 겉지는 고를 때 본 한 줄 그대로
            if ((kind === '겉지' || kind === '블라인드') && cfw && cfw.kind === (kind === '블라인드' ? 'blind' : 'drape') && cfw.fabricId === fabricId && (!colorName || cfw.colorName === colorName)) return cfWhy(cfw, room);
            if (kind === '속지') { const d = fabOf(fabricId).density; return (d && WHY.sheer[d]) || ''; }      // 빛 한 장의 장 = 원단 비침(density)
            if (kind !== '겉지' && kind !== '블라인드') return '';      // 298번: 블라인드도 4막에서 본 한 줄
            const rm = cz.roomWithTaste ? cz.roomWithTaste(room) : room;
            const pres = presOf(room);      // 220번: 포인트는 방식 묶음에서 찾음(문장은 그 방식의 지금 문장 그대로)
            const r = (pres === 'point' && typeof seatDrapeTechs === 'function') ? seatDrapeTechs(rm, kind) : (typeof seatDrape === 'function' ? seatDrape(rm, pres, kind) : null);
            if (!r || !r.seats || !r.seats.length) return '';
            // 고른 원단이 들어 있는 자리: 같은 색 먼저, 없으면 그 자리 색의 "한 톤 짙게" 짝(darkerPair)으로 고른 색일 때만
            //  213번: 예전엔 같은 원단이면 아무 색이나 그 자리 말을 빌려 써서, 직원 화면에서 색을 바꾸면 바꾸기 전 색의 이유가 붙었음 → 짝이 아니면 '' (ticket.js 계산 문장으로)
            const mine = (room.curtains || []).find(c => c.presetType === (kind === '블라인드' ? 'blind' : 'drape') && c.fabricId === fabricId && (!colorName || c.colorName === colorName));      // 287번: 담을 때 같이 적어 둔 고른 자리(concierge.js commitRoomCart)
            const normSk = mine && mine.seatKey ? (pres === 'point' && typeof normPointTech === 'function' ? (normPointTech(mine.seatKey) || mine.seatKey) : mine.seatKey) : null;
            const keyed = normSk ? r.seats.find(x => x.key === normSk && x.fabrics.some(f => f.id === fabricId && (!colorName || f.color === colorName || (darkerPair(f.id, f.color) || {}).name === colorName))) : null;
            const same = r.seats.find(x => x.fabrics.some(f => f.id === fabricId && (!colorName || f.color === colorName)));
            const twin = !same && colorName ? r.seats.find(x => x.fabrics.some(f => f.id === fabricId && (darkerPair(f.id, f.color) || {}).name === colorName)) : null;
            const seat = keyed || same || twin;
            return seat ? whyOf({ kind: kind === '블라인드' ? 'blind' : 'drape', feel: r.feel, house: r.house, baseTemp: r.baseTemp || null }, seat, room) : '';      // 395번
        } catch (e) { return ''; }
    }
    cz.colorPick = { wants, html, after, back, finishHtml, whyLineFor, cfHtml, cfAfter, cfCan, candsOf };      // 260번: candsOf      // concierge.js가 부름 · whyLineFor는 ticket.js(194번) · cf…는 228번 색으로 고르기
})();
