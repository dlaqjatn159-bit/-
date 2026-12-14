(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['space.js']='20261521';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// space.js — 고객 화면 중심 화면(1-Space): 왼쪽 기둥·공간 칸 그리기·한 톤 밝게/진하게·원단 바꾸기·알림·수정하기 화면 (130-4④에서 concierge.js에서 떼어 냄). concierge.js·fabric-pick.js 다음에 읽힘

(function() {
    const cz = window.conciergeCore;      // concierge.js와 잇는 다리 (130-4)
    const { state, getLiveDb, calculateV1ItemPrice, syncToV1MasterRooms, askedRoom, planHas, takeLine, putLine, swapLine, COMP_NAMES, flowPeek, fabricFillStyle, HATCH, hexCode, roomPart, roomSize, roomComp, kindOf, houseColor, furCount, furLabelOf, dirPickerHtml, msrBoxHtml, paneBlockHtml, render, colorFillOf, splitNameColor } = cz;

    const kindSay = c => ({ '속지': '속커튼', '겉지': '겉커튼' })[kindOf(c)] || kindOf(c);      // 278번: 손님 화면 글자만 속커튼 · 겉커튼(kindOf가 돌려주는 글은 그대로 두고 여기서 바꿔 보임)
    // ---- 중심 화면 끝 모습: 한 톤 밝게 / 진하게 · 더 보기에서 바꾸기 (20번 4단계) ----
    // 원단 찾기와 같은 목록(data.js finderEntries: 원단의 색 하나 = 한 장)을 씀. 화면을 그릴 때 한 번만 만듦
    let spaceEntries = null;
    function entryOf(fabricId, color) {
        if (!spaceEntries || !spaceEntries.length) {
            spaceEntries = (typeof finderEntries === 'function') ? finderEntries() : [];
        }
        return (typeof finderFind === 'function') ? finderFind(spaceEntries, fabricId, color) : ((spaceEntries || []).find(e => e.key === fabricId + '__' + (color || '')) || null);      // 같은 원단 묶음도 찾음 (58번)
    }
    // 기준 원단 정보 얻기 (49번, 1안): 품목에 baseFabricId가 있으면 그것, 없으면 지금 원단이 기준(0단계)
    function getToneBase(c) {
        if (!c) return { fabricId: '', colorName: '' };
        return {
            fabricId: c.baseFabricId || c.fabricId,
            colorName: (c.baseColorName !== undefined && c.baseColorName !== null) ? c.baseColorName : (c.colorName || '')
        };
    }
    // 3단계 사다리 (49번, 1안): [ -1단계(진하게) ↔ 0단계(원래 원단) ↔ +1단계(밝게) ]
    // 기준 원단(0단계)을 중심으로 대칭 사다리를 구성하여, 밝게/진하게를 번갈아 눌러도 100% 원래 원단으로 복귀
    function toneNeighbors(c) {
        const base = getToneBase(c);
        const baseEntry = entryOf(base.fabricId, base.colorName);
        if (!baseEntry || baseEntry.L == null || baseEntry.b == null) return { lighter: null, darker: null };

        // 기준 원단과 같은 종류(겉지·속지), 노란기 차이가 작고(9 미만)
        const pool = spaceEntries.filter(x => x.cat === baseEntry.cat && x.key !== baseEntry.key && x.hex && x.L != null && x.b != null && Math.abs(x.b - baseEntry.b) < 9);
        // 같은 원단의 색을 먼저 (결·값이 그대로). 같은 원단에 없을 때만 다른 원단에서
        const pick = (list, gap) => {
            const same = list.filter(x => (x.group || x.fabricId) === (baseEntry.group || baseEntry.fabricId));
            return (same.length ? same : list).sort((p, q) => gap(p) - gap(q))[0] || null;
        };

        const lighterOfBase = pick(pool.filter(x => x.L > baseEntry.L + 1.5), x => (x.L - baseEntry.L) + Math.abs(x.b - baseEntry.b) * 0.3);
        const darkerOfBase = pick(pool.filter(x => x.L < baseEntry.L - 1.5), x => (baseEntry.L - x.L) + Math.abs(x.b - baseEntry.b) * 0.3);

        const step = Number(c.toneStep) || 0;
        if (step > 0) {
            // 현재 +1단계(한 톤 밝은 상태): 더 밝게는 비활성화(끝), 진하게를 누르면 기준 원단(0단계)으로 100% 직접 복귀
            return { lighter: null, darker: baseEntry };
        } else if (step < 0) {
            // 현재 -1단계(한 톤 진한 상태): 밝게를 누르면 기준 원단(0단계)으로 100% 직접 복귀, 더 진하게는 비활성화(끝)
            return { lighter: baseEntry, darker: null };
        } else {
            // 현재 0단계(원래 원단): 밝게는 lighterOfBase(+1), 진하게는 darkerOfBase(-1)
            return { lighter: lighterOfBase, darker: darkerOfBase };
        }
    }
    // 고객에게 보여 줄 "원단 이름 + 색 이름" (예: 오솔로 아이보리)
    function shortFabName(fabricId, color) {      // 350번(결정 #554): 손님 화면 원단 이름 = "색 이름 · 리담 코드"(ticket.js custFabParts). 원단 · 책자 이름 · 책자 색 번호는 안 씀
        const f = getLiveDb().find(x => x.id === fabricId);
        if (!f || typeof custFabParts !== 'function') return '';
        return custFabParts(fabricId, color).full;
    }
    // 공간의 원단 한 칸을 다른 색(다른 원단일 수도)으로 바꿈. 금액은 다시 셈, 옵션은 그대로. 알림에 "되돌리기"
    // why: 원단을 고른 이유 카드용 칸 표시 (28번) — { toneStep: 한 톤 밝게 +1·진하게 −1을 더한 값, pickDir: 더 보기에서 고른 잇는 방향 }
    //  없는 값은 지움 (다른 방법으로 바꾸면 둘 다 지워짐). 되돌리기는 바꾸기 전 값으로
    function swapCurtain(roomId, idx, fabricId, color, silent, why) {
        const r = state.roomsCart.find(x => x.id === roomId), c = r && r.curtains[idx];
        if (!c) return;
        const prev = {
            fabricId: c.fabricId,
            colorName: c.colorName || '',
            toneStep: c.toneStep || 0,
            pickDir: c.pickDir || null,
            baseFabricId: c.baseFabricId || null,
            baseColorName: c.baseColorName || null
        };
        const w = why || {};
        const isTone = (w.toneStep !== undefined && w.toneStep !== null);
        const nextBaseFab = isTone ? (c.baseFabricId || prev.fabricId) : fabricId;
        const nextBaseColor = isTone ? ((c.baseColorName !== undefined && c.baseColorName !== null) ? c.baseColorName : prev.colorName) : (color || '');

        c.fabricId = fabricId;
        c.colorName = color || '';
        if (isTone) {
            if (w.toneStep === 0) {
                delete c.toneStep;
            } else {
                c.toneStep = w.toneStep;
            }
            c.baseFabricId = nextBaseFab;
            c.baseColorName = nextBaseColor;
        } else {
            delete c.toneStep;
            delete c.baseFabricId;
            delete c.baseColorName;
        }
        if (w.pickDir) c.pickDir = w.pickDir; else delete c.pickDir;
        c.custPicked = true;      // 손님이 고객 화면에서 바꾼 원단 → 직원 화면 자동 채움이 덮지 않음 (116번)
        c.calc = calculateV1ItemPrice(c);
        r.subtotal = r.curtains.reduce((s, x) => s + ((x.calc && x.calc.curtainSubtotal) || 0), 0);
        syncToV1MasterRooms();
        state.justFilledRoomId = r.id; state.justFilledIdx = idx;
        if (state.step === "1-Space") render();
        if (silent) return;
        const name = shortFabName(fabricId, color);
        spaceToast(`${r.name} ${kindSay(c)}: ${typeof finderJosa === 'function' ? finderJosa(name, '으로', '로') : name + '(으)로'} 바꿨습니다`,
            () => swapCurtain(roomId, idx, prev.fabricId, prev.colorName, true, { toneStep: prev.toneStep, pickDir: prev.pickDir, baseFabricId: prev.baseFabricId, baseColorName: prev.baseColorName }));
    }
    // 고객 화면 알림 (아래 가운데, 짙은 갈색). 되돌리기가 있으면 3.5초, 없으면 1.8초
    let spaceToastTimer = 0;
    function spaceToast(msg, undo) {
        let t = document.getElementById('spaceToast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'spaceToast'; t.className = 'space-toast'; t.setAttribute('role', 'status');
            t.innerHTML = '<span></span><button type="button">되돌리기</button>';
            document.body.appendChild(t);
        }
        t.querySelector('span').textContent = msg;
        const b = t.querySelector('button');
        b.hidden = !undo;
        b.onclick = () => { t.classList.remove('on'); if (undo) undo(); };
        t.classList.add('on');
        clearTimeout(spaceToastTimer);
        spaceToastTimer = setTimeout(() => t.classList.remove('on'), undo ? 3500 : 1800);
    }
    // 165번: 되돌리기 — 빼기 전 품목 목록으로. 중심 화면·수정하기에 있을 때만 (다른 화면으로 넘어갔으면 아무것도 안 함)
    function restoreCurtains(roomId, before) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !Array.isArray(before) || (state.step !== "1-Space" && state.step !== "1-Space-Edit")) return;
        r.curtains = before.slice();
        r.isConfigured = r.curtains.length > 0;
        if (r.isConfigured) r.compOk = true;
        r.subtotal = r.curtains.reduce((s, x) => s + ((x.calc && x.calc.curtainSubtotal) || 0), 0);
        syncToV1MasterRooms();
        render();
    }
    // 165번: 중심 화면 품목 [빼기] — 묻지 않고 바로 빼고 알림에 되돌리기.
    //  마지막 하나를 빼면 상담 전 공간으로: 빛·시선·느낌 답은 그대로, "이어서 상담하기"가 구성 화면부터 (지난 구성은 회색으로)
    function dropCurtain(roomId, idx) {
        const r = state.roomsCart.find(x => x.id === roomId), c = r && r.isConfigured && r.curtains[idx];
        if (!c) return;
        if (r.altLine && r.curtains.length === 1) { dropLine(roomId, r.lineNo || 1); return; }      // 167번: 두 줄인 공간에서 마지막 품목 = 그 줄 빼기
        const before = r.curtains.slice();
        r.curtains = r.curtains.filter((x, i) => i !== idx);
        const bw = r.blindWant;      // 298번: 블라인드를 빼면 고른 종류도 비움 — 다시 넣을 때 종류(콤비 · 롤 · 우드 · 알루미늄)부터 다시 물음. 되돌리기면 다시 채움
        if (c.presetType === 'blind') r.blindWant = null;
        if (!r.curtains.length) {
            r.isConfigured = false;
            r.planComp = roomComp({ curtains: before });
            r.planPicked = true;
            r.compOk = false;
        }
        r.subtotal = r.curtains.reduce((s, x) => s + ((x.calc && x.calc.curtainSubtotal) || 0), 0);
        state.activeSpaceId = r.id;
        syncToV1MasterRooms();
        render();
        spaceToast(`${r.name} ${typeof finderJosa === 'function' ? finderJosa(kindSay(c), '을', '를') : kindSay(c) + '을(를)'} 뺐습니다`, () => { restoreCurtains(roomId, before); if (bw && r.isConfigured) r.blindWant = bw; });
    }
    // 167번: 줄 이름 — 구성 이름 (만드는 중이면 빈 글)
    function lineName(o) { return (o && COMP_NAMES[roomComp(o)]) || ''; }
    // 167번: 줄 되돌리기 — 빼기 전 모양으로. 중심 화면에 있을 때만
    function restoreLines(roomId, snap) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !snap || state.step !== "1-Space") return;
        putLine(r, snap.line);
        r.altLine = snap.alt; r.altBuilding = snap.b; r.pickPending = snap.p;
        syncToV1MasterRooms();
        render();
    }
    // 167번: 줄 [빼기] — 묻지 않고 빼고 알림에 되돌리기. 남은 줄이 그 공간의 한 줄이 됨
    function dropLine(roomId, lineNo) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !r.altLine) return;
        const snap = { line: takeLine(r), alt: JSON.parse(JSON.stringify(r.altLine)), b: !!r.altBuilding, p: !!r.pickPending };
        const isCur = lineNo === (r.lineNo || 1);
        const gone = isCur ? snap.line : snap.alt;
        if (isCur) putLine(r, r.altLine);
        r.altLine = null; r.altBuilding = false; r.pickPending = false; r.lineNo = 1;
        state.activeSpaceId = r.id;
        syncToV1MasterRooms();
        render();
        const nm = lineName(gone);
        spaceToast(`${r.name}: ${nm ? "'" + nm + "' " : ''}후보를 뺐습니다`, () => restoreLines(roomId, snap));
    }
    // 167번: 줄을 누르면 고른 줄 (다른 줄은 흐리게, 지우지 않음). 만드는 중엔 못 고름
    function selectLine(roomId, lineNo) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !r.altLine || r.altBuilding) return;
        if (lineNo === (r.lineNo || 1) && !r.pickPending) return;      // 168번: 고른 줄의 칩을 다시 누름 → 아무 일 없음
        if (lineNo !== (r.lineNo || 1)) swapLine(r);
        r.pickPending = false;
        state.justFilledRoomId = r.id;      // 색 칸이 차오르는 움직임으로 바뀐 것을 보여 줌
        syncToV1MasterRooms();
        render();
    }
    // 166번: 손님이 누른 답을 명사형으로 (창 방향·크기는 머리 줄에 있음, "잘 모르겠어요"는 뺌). 낱말마다 누르면 그 질문으로
    const ANSWER_SAY = {
        lightBlock: { light: '빛 들어와도 괜찮음', soft: '빛 적당히 가림', dark: '빛 완전히 가림' },
        privacy: { open: '시선 괜찮음', some: '시선 조금 가림', high: '시선 많이 가림' },
        pres: { calm: '넓어 보이게', weight: '차분하게', point: '포인트 있게' },
        sheer: { smooth: '매끈한 속커튼', textured: '짜임이 보이는 속커튼', cozy: '도톰한 속커튼', linen: '린넨 속커튼' },      // 191번: 린넨 (cozy는 옛 상담)
        tex: { smooth: '매끈한 겉커튼', texture: '짜임이 보이는 겉커튼', fluffy: '도톰한 겉커튼' }
    };
    function answerSay(r, keys) {      // 170번: keys를 주면 그 칸만 (두 줄 공간은 이름 아래 빛·시선, 줄마다 느낌·결)
        const has = k => r.isConfigured ? (r.curtains || []).some(c => c.presetType === k) : planHas(r, k);
        return [
            ['lightBlock', r.lightBlock],
            ['privacy', r.privacy],
            ['pres', (has('drape') || has('blind')) && r.ownTaste ? r.ownPres : null],      // 197번: 속지만 공간은 느낌 낱말을 안 보임(옛 상담 값은 저장에 그대로)
            ['sheer', has('sheer') ? r.sheerFeel : null],
            ['tex', has('drape') && r.ownTaste ? r.ownTex : null]
        ].filter(([k, v]) => v && ANSWER_SAY[k][v] && (!keys || keys.includes(k))).map(([k, v]) => ({ key: k, text: ANSWER_SAY[k][v] }));
    }
    // ---- 246번: 중심 화면 왼쪽 창가 장면 (결정 #282 B '빛 하나') — 작은 조각보 자리. 지금 고른 공간 하나를 그림 ----
    //  조각 자리는 시안 해보기_창가장면_1116_시안.html PIECES 그대로([왼, 위, 폭, 높이] %). 방은 살짝 가라앉히고 창 하나에만 빛
    //  못 잰 벽·바닥은 빗금(아직 모름), 가구 색이 없으면 소파 없음. 원단을 고르기 전 = 맨 창(봉·레일만) → 고르면 속지가 닫히고 겉지가 펼쳐지고 블라인드가 내려옴
    //  같은 공간에서 모습이 바뀌면 지난 모습에서 움직여 감(자리 0.95초 · 색 0.7초), 공간을 바꾸면 움직임 없이 바로
    const SCENE_KEYS = ['wall', 'glow', 'glass', 'sill', 'floor', 'patch', 'blind', 'sheer', 'drapeL', 'drapeR', 'rod', 'head', 'sofaBack', 'sofaSeat', 'shade'];
    const SCENE_STRIPES = 'repeating-linear-gradient(180deg, rgba(255,255,255,0) 0 5px, rgba(255,255,255,0.42) 5px 9px)';      // 블라인드 줄(솔리드 · 쉬어)
    let sceneMemo = null;      // { roomId, look } — 지난번에 그린 모습 (같은 공간이면 여기서부터 움직임)
    function sceneShade(hex, dl) {      // 밝기만 dl만큼 (Lab L)
        const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''), RC = window.RoomColor;
        if (!m || !RC || !RC.rgbToLab || !RC.labToHex) return hex;
        const l = RC.rgbToLab(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16));
        return RC.labToHex(l.L + dl, l.a, l.b);
    }
    function sceneLook(r) {
        const wallP = roomPart(r, 'wall'), floorP = roomPart(r, 'floor');
        const wall = wallP && wallP.hex, floor = floorP && floorP.hex;
        const furs = (r.measuredColor && Array.isArray(r.measuredColor.furniture)) ? r.measuredColor.furniture.filter(f => f && f.stay !== false && (f.hex || typeof f.L === 'number')) : [];
        const fur = furs.length ? (furs[0].hex || (window.RoomColor ? RoomColor.labToHex(furs[0].L, furs[0].a, furs[0].b) : null)) : null;
        const items = r.isConfigured ? (r.curtains || []) : [];
        const has = k => r.isConfigured ? items.some(c => c.presetType === k) : planHas(r, k);      // 고르기 전엔 정한 구성으로 봉·레일만
        const itemOf = k => items.find(c => c.presetType === k) || null;
        const fillOf = c => (!c || !c.fabricId || (typeof sampleBlindFabric === 'function' && sampleBlindFabric(c.fabricId))) ? null : colorFillOf(c.fabricId, c.colorName);
        const fab = c => { const f = fillOf(c); return f ? { c: f } : { img: HATCH }; };      // 색을 모르면 빗금
        const sheer = itemOf('sheer'), drape = itemOf('drape'), blind = itemOf('blind');
        const filtered = !!(sheer || blind);      // 창을 덮는 속지·블라인드가 있으면 빛이 걸러짐
        const P = (rect, o) => Object.assign({ r: rect, o: 1, c: '', img: '', sh: '' }, o || {});
        const rodC = wall ? sceneShade(wall, -28) : '#9a9087';
        const blindFill = blind ? fillOf(blind) : null;
        return {
            wall: P([0, 0, 100, 75], wall ? { c: wall } : { img: HATCH }),
            glow: P([8, -14, 96, 104], { img: `radial-gradient(ellipse 46% 48% at 50% 48%, rgba(255,252,243,${filtered ? 0.4 : 0.55}) 0%, rgba(255,252,243,0) 100%)` }),
            glass: P([37, 11, 38, 56], { c: '#FFFDF7', img: 'radial-gradient(ellipse 70% 60% at 50% 42%, #FFFFFF 0%, #FFFCF4 45%, #F3EEE4 100%)', sh: `0 0 70px 30px rgba(255,251,240,${filtered ? 0.45 : 0.7})` }),
            sill: P([35, 66.4, 42, 1.4], { c: wall ? sceneShade(wall, 3) : '#f3efe8' }),
            floor: P([0, 75, 100, 25], floor ? { c: floor } : { img: HATCH }),
            patch: P([30, 75, 58, 25], { img: `linear-gradient(180deg, rgba(255,250,236,${filtered ? 0.32 : 0.5}) 0%, rgba(255,250,236,0) 100%)` }),
            blind: P([37, 11, 38, blind ? 40 : 0], blind ? (blindFill ? { c: blindFill, img: SCENE_STRIPES } : { img: HATCH }) : { o: 0 }),
            sheer: P(sheer ? (drape ? [38, 9, 36, 66] : [30, 7, 52, 69]) : (has('drape') ? [38, 9, 0, 66] : [30, 7, 0, 69]), sheer ? Object.assign(fab(sheer), { o: 0.78 }) : { o: 0 }),
            drapeL: P(drape ? [30, 7, 10, 69] : [30, 7, 0, 69], drape ? fab(drape) : { o: 0 }),
            drapeR: P(drape ? [72, 7, 10, 69] : [82, 7, 0, 69], drape ? fab(drape) : { o: 0 }),
            rod: P([28, 6, 56, 0.9], { c: rodC, o: (has('sheer') || has('drape')) ? 1 : 0 }),
            head: P([36, 9.6, 40, 1.8], { c: blindFill ? sceneShade(blindFill, -12) : rodC, o: has('blind') ? 1 : 0 }),
            sofaBack: P([-4, 63, 33, 11], fur ? { c: sceneShade(fur, -4) } : { o: 0 }),
            sofaSeat: P([-4, 70, 35, 11], fur ? { c: fur } : { o: 0 }),
            shade: P([0, 0, 100, 100], { img: 'radial-gradient(ellipse 75% 85% at 56% 42%, rgba(60,44,30,0) 0%, rgba(60,44,30,0) 45%, rgba(60,44,30,0.10) 75%, rgba(60,44,30,0.22) 100%)' })
        };
    }
    function sceneStyle(p) {
        return `left:${p.r[0]}%;top:${p.r[1]}%;width:${p.r[2]}%;height:${p.r[3]}%;opacity:${p.o};background-color:${p.c || 'transparent'};`
            + (p.img ? `background-image:${p.img};` : '') + (p.sh ? `box-shadow:${p.sh};` : '');      // 빈 background-image면 CSS의 주름 무늬가 보임
    }
    function sceneSettle(look) {      // 지난 모습으로 그린 뒤 지금 모습으로 바꿈 → CSS 움직임
        const box = document.getElementById('dosScene');
        if (!box) return;
        void box.offsetWidth;      // 지난 모습을 한 번 계산시킨 뒤에 바꿔야 움직임이 생김
        box.querySelectorAll('[data-k]').forEach(el => { const p = look[el.dataset.k]; if (p) el.setAttribute('style', sceneStyle(p)); });
    }
    function sceneHtml(r) {
        if (!r) return '';
        const now = sceneLook(r);
        const same = !!(sceneMemo && sceneMemo.roomId === r.id);      // 공간을 바꾸면 움직임 없이 바로
        const from = same ? sceneMemo.look : now;
        sceneMemo = { roomId: r.id, look: now };
        if (same && JSON.stringify(from) !== JSON.stringify(now)) requestAnimationFrame(() => sceneSettle(now));      // 화면을 다 넣은 뒤(render의 innerHTML 다음)
        return '<div class="dos-scene" id="dosScene" aria-hidden="true">'
            + SCENE_KEYS.map(k => `<i class="dsc-p dsc-${k}" data-k="${k}" style="${sceneStyle(from[k])}"></i>`).join('') + '</div>';
    }

    // ---- 491번(결정 #784 · 6판 1안-A 고정 초점 휠): 왼쪽 세로 축(368px) + 오른쪽 71% 순수 대각 위 3D 방 모형 ----
    const sp6Esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    function sp6HexMix(hex, targetHex, t) {
        const clean = h => (/^#?[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).replace('#', '') : 'e8e4dc');
        const p = h => { const s = clean(h); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; };
        const a = p(hex), b = p(targetHex);
        return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
    }
    function sp6RoomMeta(r) {
        const dirTxt = windowDirText(windowDirOf(r.windowDir));
        const compKey = roomComp(r) || r.planComp;
        const compTxt = COMP_NAMES[compKey] || '';
        const size = roomSize(r);
        const blind = (r.curtains || []).find(c => c.presetType === 'blind');
        let dimTxt = size ? `${size.w} × ${size.h}cm` : '';
        if (blind && Array.isArray(blind.panes) && blind.panes.length > 1) {
            const ws = blind.panes.map(p => p.w).filter(Boolean);
            if (ws.length > 1) dimTxt = `${ws.join(' · ')} × ${size ? size.h : blind.height}cm`;
        }
        return [dirTxt ? dirTxt + '향' : '', compTxt, dimTxt].filter(Boolean).join(' · ');
    }
    function sp6DotsHtml(r) {
        if (r.isConfigured && r.curtains && r.curtains.length) {
            return r.curtains.map(c => `<i style="background:${colorFillOf(c.fabricId, c.colorName)}"></i>`).join('');
        }
        return `<i class="is-empty" style="background:${HATCH}"></i>`;
    }
    function sp6SwZoneHtml(r) {
        const esc = sp6Esc;
        let h = '';
        if (r.isConfigured && r.curtains && r.curtains.length) {
            r.curtains.forEach((c, i) => {
                const baseFabName = (typeof ticketBookName === 'function') ? ticketBookName(c) : ((c.calc && c.calc.fabName) || c.label || '원단');
                const colLbl = (c.fabricId && c.colorName && typeof custColorName === 'function') ? custColorName(c.fabricId, c.colorName) : '';
                const showCol = colLbl && !baseFabName.endsWith(colLbl);
                const subParts = [kindSay(c)];
                if (c.pleatType && c.presetType !== 'blind') subParts.push(c.pleatType);
                if (window.Pricing.shapeOn(c, FABRIC_DB)) subParts.push('형상기억');
                if (c.leadBand) subParts.push('리드밴드');
                if (c.hotelFit) subParts.push('리담 핏');
                const swStyle = fabricFillStyle(c.fabricId, c.colorName);
                const clickFn = c.presetType === 'blind'
                    ? `window.concierge.openRoom3D(${r.id})`
                    : `openSpaceMore(${r.id}, ${i})`;
                h += `<div class="sp6-sw-row">`
                    + `<button type="button" class="sp6-sw-btn" onclick="${clickFn}">`
                    + `<span class="sp6-sw-chip" style="${swStyle}"></span>`
                    + `<span class="sp6-sw-tx"><span class="sp6-sw-nm">${esc(baseFabName)}${showCol ? ' ' + esc(colLbl) : ''}</span>`
                    + `<span class="sp6-sw-sub">${esc(subParts.join(' · '))}</span></span>`
                    + `</button>`
                    + `<button type="button" class="sp6-sw-drop" onclick="window.concierge.dropCurtain(${r.id}, ${i})" aria-label="${esc(kindSay(c))} 빼기">빼기</button>`
                    + `</div>`;
            });
        } else {
            const dim = roomSize(r);
            h += `<button type="button" class="sp6-sw-btn" onclick="window.concierge.flowNext()">`
                + `<span class="sp6-sw-chip is-empty" style="background:${HATCH}"></span>`
                + `<span class="sp6-sw-tx"><span class="sp6-sw-nm">원단 고르기</span>`
                + `<span class="sp6-sw-sub">${dim ? esc(`${dim.w} × ${dim.h}cm`) : '크기 · 원단 살펴보기'}</span></span>`
                + `</button>`;
        }
        // 둘째 후보 바꿔 보기(167번)
        if (r.altLine && !r.altBuilding) {
            const altNo = r.altLine.lineNo || (r.lineNo === 1 ? 2 : 1);
            const altC = (r.altLine.curtains || [])[0];
            const altHex = altC ? colorFillOf(altC.fabricId, altC.colorName) : '#e5dfd6';
            const altLbl = lineName(r.altLine) || '다른 후보';
            h += `<button type="button" class="sp6-alt-btn" onclick="window.concierge.selectLine(${r.id}, ${altNo})">`
                + `<span class="sp6-alt-l"><i style="background:${altHex}"></i><span>${esc(altLbl)}</span></span>`
                + `<span class="sp6-alt-r">바꿔 보기</span>`
                + `</button>`;
        }
        // 블라인드 손잡이 전환(216번)
        const ci = (r.curtains || []).findIndex(c => c.presetType === 'blind');
        if (ci >= 0) {
            const cb = r.curtains[ci], W = Number(cb.width) || 0;
            const HAND = { L: '좌', R: '우' };
            const pcs = Pricing.panesOf(cb);
            if (pcs.length) {
                h += `<div class="sp6-hand-row">`;
                pcs.forEach((p, pi) => {
                    const pw = p.w == null ? W : p.w;
                    h += `<button type="button" class="sp6-hand-btn num" onclick="window.concierge.flipPaneHand(${r.id}, ${ci}, ${pi})">`
                        + `<span>손잡이</span><strong>${pw} ${HAND[p.hand] || '우'}</strong>`
                        + `</button>`;
                });
                h += `</div>`;
            }
        }
        return h;
    }

    // 491번(결정 #784): 대각 위 3D 투시 방 모형 캔버스(거실 1:1.25 · 깔끔한 벽·바닥 단면, 뒤트임 금지)
    function drawDiagRoom3D(canvas, r) {
        if (!canvas || !r) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        const cw = rect.width, ch = rect.height;
        ctx.clearRect(0, 0, cw, ch);

        const rm = r.roomModel || null;
        const sz = (rm && rm.건축 && rm.건축.크기) || null;
        const isLiving = (r.roomType === '거실' || /거실/.test(r.name || ''));
        const W = ((sz && sz.가로) || Number(r.spaceWidth) || Number(r.width) || (isLiving ? 400 : 320)) / 100;
        const D = ((sz && sz.깊이) || (isLiving ? Math.round(W * 125) : Math.round(W * 105))) / 100;
        const H = ((sz && sz.천장고) || Number(r.spaceHeight) || Number(r.height) || 235) / 100;
        const T = 0.14;

        const isLong = D / W > 1.1;
        const az = isLong ? 0.58 : 0.64, el = isLong ? 0.45 : 0.48;
        const target = [W * 0.48, H * 0.40, D * (isLong ? 0.45 : 0.48)];
        const dist = Math.hypot(W, D * 0.96, H * 0.9) * 1.58;
        const eye = [target[0] + dist * Math.cos(el) * Math.sin(az), target[1] + dist * Math.sin(el), target[2] + dist * Math.cos(el) * Math.cos(az)];
        const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
        const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const fwd = norm(sub(target, eye)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
        const f = (Math.min(cw, ch) * 0.86) / (2 * Math.tan(0.55 / 2));
        const cx = cw * 0.49, cy = ch * 0.48;
        const proj = (x, y, z) => {
            const p = sub([x, y, z], eye);
            const s = f / Math.max(0.2, dot(p, fwd));
            return [cx + dot(p, right) * s, cy - dot(p, up) * s];
        };
        const poly = (pts, fill, stroke, lw) => {
            const s = pts.map(([x, y, z]) => proj(x, y, z));
            ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]);
            for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1]);
            ctx.closePath();
            if (fill) { ctx.fillStyle = fill; ctx.fill(); }
            if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 0.8; ctx.stroke(); }
        };
        const seg3 = (a, b, stroke, lw) => {
            const p0 = proj(a[0], a[1], a[2]), p1 = proj(b[0], b[1], b[2]);
            ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
            ctx.strokeStyle = stroke; ctx.lineWidth = lw || 0.8; ctx.stroke();
        };

        const wallP = roomPart(r, 'wall'), floorP = roomPart(r, 'floor'), sashP = roomPart(r, 'sash');
        const wallHex = (wallP && wallP.hex) || '#ebe7df';
        const wallSideHex = sp6HexMix(wallHex, '#2a2723', 0.05);
        const floorHex = (floorP && floorP.hex) || '#ccb69b';
        const sashHex = (sashP && sashP.hex) || '#f6f4ef';
        const inkLine = 'rgba(42, 39, 35, 0.24)', fineLine = 'rgba(42, 39, 35, 0.10)';

        // 바닥 그림자 + 깔끔한 벽·바닥 단면(결정 #784: 뒤트임 없음)
        poly([[-T, -T, D], [W, -T, D], [W, 0, D], [-T, 0, D]], '#ddd7cd', inkLine, 0.75);
        poly([[W, -T, -T], [W, -T, D], [W, 0, D], [W, 0, -T]], '#d2cbc0', inkLine, 0.75);
        poly([[-T, 0, D], [0, 0, D], [0, H, D], [-T, H, D]], '#e2dcd3', inkLine, 0.75);
        poly([[-T, H, -T], [0, H, -T], [0, H, D], [-T, H, D]], '#f2eee7', inkLine, 0.75);
        poly([[W, 0, -T], [W, 0, 0], [W, H, 0], [W, H, -T]], '#d5cec3', inkLine, 0.75);
        poly([[-T, H, -T], [W, H, -T], [W, H, 0], [-T, H, 0]], '#f2eee7', inkLine, 0.75);

        // 바닥 + 마루 결 + 왼쪽 구석 그늘
        poly([[0, 0, 0], [W, 0, 0], [W, 0, D], [0, 0, D]], floorHex, inkLine, 0.8);
        const plankN = Math.max(4, Math.round(D / 0.36));
        for (let i = 1; i < plankN; i++) seg3([0, 0, (D * i) / plankN], [W, 0, (D * i) / plankN], 'rgba(42, 39, 35, 0.06)', 0.7);
        const dirs = windowDirOf(r.windowDir);
        const isNorth = dirs.length === 1 && dirs[0] === 'N';
        const w0 = (rm && rm.건축 && rm.건축.창 && rm.건축.창[0]) || null;
        const winW = Math.min(W * 0.88, ((w0 && w0.가로) ? w0.가로 / 100 : W * 0.76));
        const winX0 = Math.max(0.08, (W - winW) / 2), winX1 = Math.min(W - 0.08, winX0 + winW);
        const winY0 = (w0 && w0.바닥높이 > 0) ? Math.min(H * 0.5, w0.바닥높이 / 100) : (isLiving ? 0.14 : 0.25);
        const winY1 = Math.min(H - 0.12, (w0 && w0.높이) ? (winY0 + w0.높이 / 100) : (H - 0.16));

        if (!isNorth) {
            const sd = isLiving ? D * 0.68 : D * 0.52;
            const sg0 = proj((winX0 + winX1) / 2, 0, 0.05), sg1 = proj((winX0 + winX1) / 2 - 0.25, 0, sd);
            const sg = ctx.createLinearGradient(sg0[0], sg0[1], sg1[0], sg1[1]);
            sg.addColorStop(0, 'rgba(255, 250, 238, 0.56)'); sg.addColorStop(0.75, 'rgba(255, 248, 232, 0.20)'); sg.addColorStop(1, 'rgba(255, 248, 232, 0)');
            poly([[winX0, 0.002, 0.04], [winX1, 0.002, 0.04], [Math.min(W - 0.05, winX1 - 0.2), 0.002, sd], [Math.max(0.05, winX0 - 0.2), 0.002, sd]], sg);
        }

        // 옆 벽 · 앞 벽 + 창문 샷시
        poly([[0, 0, 0], [0, 0, D], [0, H, D], [0, H, 0]], wallSideHex, inkLine, 0.8);
        poly([[0, 0, 0], [winX0, 0, 0], [winX0, H, 0], [0, H, 0]], wallHex);
        poly([[winX1, 0, 0], [W, 0, 0], [W, H, 0], [winX1, H, 0]], wallHex);
        poly([[winX0, 0, 0], [winX1, 0, 0], [winX1, winY0, 0], [winX0, winY0, 0]], wallHex);
        poly([[winX0, winY1, 0], [winX1, winY1, 0], [winX1, H, 0], [winX0, H, 0]], wallHex);
        seg3([0, 0, 0], [0, H, 0], inkLine, 0.9);
        seg3([0, H, 0], [W, H, 0], inkLine, 0.8);

        const wz = -0.14;
        const skyT = proj((winX0 + winX1) / 2, winY1, wz), skyB = proj((winX0 + winX1) / 2, winY0, wz);
        const skyG = ctx.createLinearGradient(skyT[0], skyT[1], skyB[0], skyB[1]);
        skyG.addColorStop(0, isNorth ? '#d4e0e8' : '#c6dbe8'); skyG.addColorStop(0.65, '#e2ebf0'); skyG.addColorStop(1, '#f0ece4');
        poly([[winX0, winY0, wz], [winX1, winY0, wz], [winX1, winY1, wz], [winX0, winY1, wz]], skyG);
        poly([[winX0, winY0, -0.02], [winX1, winY0, -0.02], [winX1, winY1, -0.02], [winX0, winY1, -0.02]], null, sashHex, 3.0);
        poly([[winX0, winY0, 0], [winX1, winY0, 0], [winX1, winY1, 0], [winX0, winY1, 0]], null, inkLine, 0.9);
        const paneN = isLiving ? 3 : 2;
        for (let p = 1; p < paneN; p++) seg3([winX0 + ((winX1 - winX0) * p) / paneN, winY0, -0.02], [winX0 + ((winX1 - winX0) * p) / paneN, winY1, -0.02], sashHex, 2.4);

        // 커튼 · 속지 · 블라인드
        const curtains = r.curtains || [];
        const drape = curtains.find(c => c.presetType === 'drape' || c.presetType === 'panel');
        const sheer = curtains.find(c => c.presetType === 'sheer');
        const blind = curtains.find(c => c.presetType === 'blind');
        const z0 = (rm && rm.설치 && rm.설치[0]) || null;
        const leftClear = (z0 && z0.커튼범위 && z0.커튼범위.왼쪽비움 > 0) ? z0.커튼범위.왼쪽비움 / 100 : 0;
        const rightClear = (z0 && z0.커튼범위 && z0.커튼범위.오른쪽비움 > 0) ? z0.커튼범위.오른쪽비움 / 100 : 0;
        const cX0 = Math.max(0.04, leftClear + 0.04), cX1 = Math.min(W - 0.04, W - rightClear - 0.04);
        const drawPleated = (xA, xB, yB, yT, zBase, amp, folds, baseHex, alpha) => {
            ctx.save(); ctx.globalAlpha = alpha;
            const steps = folds * 2, dx = (xB - xA) / steps;
            for (let i = 0; i < steps; i++) {
                const xa = xA + i * dx, xb = xA + (i + 1) * dx;
                const za = zBase + (i % 2 === 0 ? -amp : amp), zb = zBase + (i % 2 === 0 ? amp : -amp);
                const shade = i % 2 === 0 ? sp6HexMix(baseHex, '#ffffff', 0.14) : sp6HexMix(baseHex, '#2a2723', 0.11);
                poly([[xa, yB, za], [xb, yB, zb], [xb, yT, zb], [xa, yT, za]], shade, 'rgba(42,39,35,0.05)', 0.4);
            }
            ctx.restore();
        };
        if (blind) {
            const bHex = colorFillOf(blind.fabricId, blind.colorName);
            const pcs = Pricing.panesOf(blind);
            const totW = pcs.reduce((s, p) => s + (p.w || blind.width || 100) * (p.qty || 1), 0) || 1;
            let acc = winX0;
            pcs.forEach(p => {
                for (let q = 0; q < (p.qty || 1); q++) {
                    const segW = ((p.w || blind.width || 100) / totW) * (winX1 - winX0);
                    const bx0 = acc + 0.01, bx1 = Math.min(winX1, acc + segW) - 0.01;
                    acc += segW;
                    poly([[bx0, winY0, 0.06], [bx1, winY0, 0.06], [bx1, winY1, 0.06], [bx0, winY1, 0.06]], bHex, 'rgba(42,39,35,0.22)', 0.75);
                    for (let y = winY0 + 0.06; y < winY1 - 0.08; y += 0.15) {
                        seg3([bx0 + 0.01, y, 0.064], [bx1 - 0.01, y, 0.064], 'rgba(255,255,255,0.34)', 1.2);
                    }
                }
            });
        } else {
            if (sheer) drawPleated(cX0, cX1, 0.02, H - 0.02, 0.065, 0.018, 16, colorFillOf(sheer.fabricId, sheer.colorName), 0.70);
            if (drape) {
                const dHex = colorFillOf(drape.fabricId, drape.colorName);
                const lw = (cX1 - cX0) * (sheer ? 0.24 : 0.42);
                if (drape.openDir === 'left') {
                    drawPleated(cX0, Math.min(cX1, cX0 + lw * 1.4), 0.02, H - 0.02, 0.12, 0.026, 7, dHex, 1);
                } else if (drape.openDir === 'right') {
                    drawPleated(Math.max(cX0, cX1 - lw * 1.4), cX1, 0.02, H - 0.02, 0.12, 0.026, 7, dHex, 1);
                } else {
                    drawPleated(cX0, cX0 + lw, 0.02, H - 0.02, 0.12, 0.026, 5, dHex, 1);
                    drawPleated(cX1 - lw, cX1, 0.02, H - 0.02, 0.12, 0.026, 5, dHex, 1);
                }
            }
        }
        // 커튼박스
        poly([[0, H - 0.12, 0.15], [W, H - 0.12, 0.15], [W, H, 0.15], [0, H, 0.15]], '#edeae3', inkLine, 0.75);
        poly([[0, H, 0], [W, H, 0], [W, H, 0.15], [0, H, 0.15]], '#f3f0ea', fineLine, 0.6);
    }

    function sp6FillSideSlot(el, r) {
        if (!el) return;
        const btn = el.querySelector('.sp6-slot-btn');
        if (!r) {
            el.setAttribute('aria-hidden', 'true');
            if (btn) { btn.hidden = true; btn.removeAttribute('data-room-id'); }
            return;
        }
        el.removeAttribute('aria-hidden');
        if (btn) {
            btn.hidden = false;
            btn.dataset.roomId = String(r.id);
            const nm = btn.querySelector('.sp6-slot-nm');
            const dots = btn.querySelector('.sp6-dots');
            if (nm) nm.textContent = r.name || '';
            if (dots) dots.innerHTML = sp6DotsHtml(r);
        }
    }

    function sp6SyncOffline() {
        const el = document.getElementById('sp6Offline');
        if (!el) return;
        const st = (window.redamRoomSync && window.redamRoomSync.status) ? window.redamRoomSync.status() : { offline: navigator.onLine === false, pending: 0 };
        el.hidden = !(st.offline || st.pending > 0);
    }

    // 491번(결정 #784 필수 조건): 방 전환 시 왼쪽 글 DOM을 재생성하지 않고 바뀐 값만 제자리 갱신(깜빡임 0)
    function updateSpaceFocus(roomId, slideDir) {
        const layout = document.getElementById('sp6Layout');
        if (!layout) return false;
        const list = state.roomsCart;
        const idx = list.findIndex(r => r.id === roomId);
        if (idx < 0) return false;
        const cur = list[idx];
        sp6FillSideSlot(document.getElementById('sp6SlotPrev'), idx > 0 ? list[idx - 1] : null);
        sp6FillSideSlot(document.getElementById('sp6SlotNext1'), idx + 1 < list.length ? list[idx + 1] : null);
        sp6FillSideSlot(document.getElementById('sp6SlotNext2'), idx + 2 < list.length ? list[idx + 2] : null);

        const nmEl = document.getElementById('sp6FocusName');
        const metaEl = document.getElementById('sp6FocusMeta');
        if (nmEl) nmEl.textContent = cur.name || '';
        if (metaEl) metaEl.textContent = sp6RoomMeta(cur);

        const swEl = document.getElementById('sp6SwZone');
        if (swEl) swEl.innerHTML = sp6SwZoneHtml(cur);

        const cv = document.getElementById('sp6Canvas');
        if (cv) {
            cv.dataset.roomId = String(cur.id);
            requestAnimationFrame(() => drawDiagRoom3D(cv, cur));
        }
        sp6SyncOffline();
        return true;
    }

    let sp6WheelLock = 0, sp6TouchY0 = null, sp6SyncBound = false;
    function afterSpaceRender() {
        const list = state.roomsCart;
        if (!list.length) return;
        const cur = list.find(r => r.id === state.activeSpaceId) || list[0];
        const cv = document.getElementById('sp6Canvas');
        if (cv && cur) {
            cv.dataset.roomId = String(cur.id);
            cv.onclick = () => {
                const rid = Number(cv.dataset.roomId) || cur.id;
                if (window.RedamRoom3D && window.concierge.openRoom3D) window.concierge.openRoom3D(rid);
                else if (window.concierge.editRoom) window.concierge.editRoom(rid);
            };
            requestAnimationFrame(() => drawDiagRoom3D(cv, cur));
        }
        const rail = document.getElementById('sp6Rail');
        if (rail && !rail.dataset.bound) {
            rail.dataset.bound = '1';
            rail.addEventListener('click', e => {
                const btn = e.target && e.target.closest('.sp6-slot-btn');
                if (!btn || btn.hidden || !btn.dataset.roomId) return;
                window.concierge.selectSpaceRoom(Number(btn.dataset.roomId));
            });
            rail.addEventListener('wheel', e => {
                if (Math.abs(e.deltaY) < 8) return;
                e.preventDefault();
                const now = Date.now();
                if (now - sp6WheelLock < 180) return;
                sp6WheelLock = now;
                const ls = state.roomsCart, ci = ls.findIndex(x => x.id === state.activeSpaceId);
                const ni = ci + (e.deltaY > 0 ? 1 : -1);
                if (ni >= 0 && ni < ls.length) window.concierge.selectSpaceRoom(ls[ni].id);
            }, { passive: false });
            rail.addEventListener('touchstart', e => { sp6TouchY0 = e.touches && e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
            rail.addEventListener('touchend', e => {
                if (sp6TouchY0 == null) return;
                const dy = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : sp6TouchY0) - sp6TouchY0;
                sp6TouchY0 = null;
                if (Math.abs(dy) < 28) return;
                const ls = state.roomsCart, ci = ls.findIndex(x => x.id === state.activeSpaceId);
                const ni = ci + (dy < 0 ? 1 : -1);
                if (ni >= 0 && ni < ls.length) window.concierge.selectSpaceRoom(ls[ni].id);
            }, { passive: true });
        }
        if (!sp6SyncBound) {
            sp6SyncBound = true;
            document.addEventListener('redam-sync-state', sp6SyncOffline);
            window.addEventListener('resize', () => {
                const c = document.getElementById('sp6Canvas');
                if (!c || state.step !== '1-Space') return;
                const r = state.roomsCart.find(x => x.id === state.activeSpaceId) || state.roomsCart[0];
                if (r) drawDiagRoom3D(c, r);
            });
        }
        sp6SyncOffline();
    }

    function spaceHtml(currentCust) {
        spaceEntries = (typeof finderEntries === 'function') ? finderEntries() : [];
        const esc = sp6Esc;
        const list = state.roomsCart, doneN = list.filter(r => r.isConfigured).length;
        const fresh = state.justFilledRoomId;
        if (fresh != null) state.activeSpaceId = fresh;
        state.justFilledRoomId = null; state.justFilledIdx = null;
        if (!state.activeSpaceId || !list.some(r => r.id === state.activeSpaceId)) {
            const firstTodo = list.find(r => !r.isConfigured);
            state.activeSpaceId = (firstTodo || list[0] || {}).id || null;
        }
        // 0곳 빈 첫 화면(결정 #784): 종이 바탕 정중앙 흙빛 점 하나 + '+ 공간 추가'
        if (!list.length) {
            return `<div class="sp6-shell"><section class="sp6-empty" aria-label="빈 공간 화면">`
                + `<div class="sp6-empty-brand" data-staff-hold>${redamLogoSVG()}</div>`
                + `<span class="sp6-empty-dot" aria-hidden="true"></span>`
                + `<button type="button" class="sp6-empty-cta font-serif-kr" onclick="window.concierge.startNewRoomSelection()">+ 공간 추가</button>`
                + `</section></div>`;
        }

        const idx = Math.max(0, list.findIndex(r => r.id === state.activeSpaceId));
        const cur = list[idx];
        const prev = idx > 0 ? list[idx - 1] : null;
        const next1 = idx + 1 < list.length ? list[idx + 1] : null;
        const next2 = idx + 2 < list.length ? list[idx + 2] : null;
        const flowNow = flowPeek(), started = doneN > 0 || list.some(r => askedRoom(r));
        const nextTodo = list.find(r => !r.isConfigured);
        const nextLabel = nextTodo
            ? (flowNow && flowNow.kind === 'fabric' ? `${esc(flowNow.room.name)} 원단 고르기 →` : (started ? '이어서 상담하기 →' : '질문 시작하기 →'))
            : '최종 제안 보기 →';
        const nextAction = nextTodo ? 'window.concierge.flowNext()' : 'window.concierge.goToCheckout()';
        const sideSlot = (idAttr, room) => `<div class="sp6-slot-side" id="${idAttr}"${room ? '' : ' aria-hidden="true"'}>`
            + `<button type="button" class="sp6-slot-btn font-serif-kr"${room ? ` data-room-id="${room.id}"` : ' hidden'}>`
            + `<span class="sp6-slot-nm">${room ? esc(room.name) : ''}</span>`
            + `<span class="sp6-dots" aria-hidden="true">${room ? sp6DotsHtml(room) : ''}</span>`
            + `</button></div>`;

        return `<div class="sp6-shell"><div class="sp6-layout" id="sp6Layout">`
            + `<aside class="sp6-left" aria-label="우리 집 공간 목록">`
            + `<div class="sp6-wheel-zone">`
            + `<div class="sp6-brand" data-staff-hold>${redamLogoSVG()}</div>`
            + `<div class="sp6-rail" id="sp6Rail" role="region" aria-label="공간 선택 레일">`
            + sideSlot('sp6SlotPrev', prev)
            + `<div class="sp6-slot-focus">`
            + `<div class="sp6-focus-row"><span class="sp6-focus-dot" aria-hidden="true"></span><h1 class="sp6-focus-name font-serif-kr" id="sp6FocusName">${esc(cur.name)}</h1></div>`
            + `<button type="button" class="sp6-focus-meta sp6-meta-btn num" id="sp6FocusMeta" onclick="window.concierge.openZoneSheet()">${esc(sp6RoomMeta(cur))}</button>`
            + `</div>`
            + sideSlot('sp6SlotNext1', next1)
            + sideSlot('sp6SlotNext2', next2)
            + `</div>`
            + `<button type="button" class="sp6-add-btn" onclick="window.concierge.startNewRoomSelection()">+ 공간 추가</button>`
            + `</div>`
            + `<div class="sp6-sw-zone" id="sp6SwZone">${sp6SwZoneHtml(cur)}</div>`
            + `<div class="sp6-foot">`
            + `<div class="sp6-offline" id="sp6Offline" hidden>인터넷 연결이 잠시 끊겼습니다. 이 기기에 보관하고 있습니다.</div>`
            + `<button type="button" class="sp6-act sp6-act-lg font-serif-kr" id="sp6NextBtn" onclick="${nextAction}">${nextLabel}</button>`
            + (doneN ? `<button type="button" class="sp6-act sp6-act-soft" onclick="window.concierge.goToCheckout()">최종 제안</button>` : '')
            + `</div>`
            + `</aside>`
            + `<div class="sp6-stage"><canvas class="sp6-canvas" id="sp6Canvas" role="button" tabindex="0" aria-label="대각 위 방 모형 — 누르면 방 편집 열림"></canvas></div>`
            + `</div></div>`;
    }
    // 수정하기: 크기와 색을 고치는 화면 (상담 내용은 그대로). 고친 값은 "저장"을 눌러야 공간에 들어감
    // 216번: 공간 화면 블라인드 장 — "손잡이  100 × 240 좌 · 230 × 240 우 · 100 × 240 우", 크기를 누르면 좌 ↔ 우 (기본 우). 블라인드가 없는 공간은 빈 글
    function paneChipsHtml(r) {
        const ci = (r.curtains || []).findIndex(c => c.presetType === 'blind');
        if (ci < 0) return '';
        const c = r.curtains[ci], W = Number(c.width) || 0, H = Number(c.height) || 0;
        const HAND = { L: '좌', R: '우' };
        const btns = Pricing.panesOf(c).map((p, i) => {
            const w = p.w == null ? W : p.w, hh = p.h == null ? H : p.h;
            if (!(w > 0 && hh > 0)) return '';
            return `<button type="button" aria-label="${w} × ${hh} 손잡이 ${HAND[p.hand]}, 누르면 바뀝니다" onclick="window.concierge.flipPaneHand(${r.id}, ${ci}, ${i})">${w} × ${hh}${p.qty > 1 ? ` · ${p.qty}장` : ''} <b>${HAND[p.hand]}</b></button>`;
        }).filter(Boolean);
        return btns.length ? `<div class="dos-rsay dos-panes font-serif-kr"><span class="dos-panes-k">손잡이</span>${btns.join('<i aria-hidden="true">·</i>')}</div>` : '';
    }

    function spaceEditHtml() {
        const ed = state.editingRoom, r = state.roomsCart.find(x => x.id === state.editingRoomId);
        if (!ed || !r) return '';
        if (!ed.sizeMode) ed.sizeMode = (r.sizeMode || 'full');
        const isPart = ed.sizeMode === 'part';
        const curW = isPart ? (ed.partWidth != null ? ed.partWidth : ed.width) : (ed.spaceWidth != null ? ed.spaceWidth : ed.width);
        const curH = isPart ? (ed.partHeight != null ? ed.partHeight : ed.height) : (ed.spaceHeight != null ? ed.spaceHeight : ed.height);
        const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
        const row = (k, part) => {
            const p = roomPart(ed, part);
            return `<div class="dos-wfrow"><span class="dos-wfk">${k}</span><i style="background:${p ? p.hex : HATCH}"></i><span class="dos-wfn">${p ? esc(p.name) : '아직 측정하지 않았습니다'}</span>${hexCode(p)}`
                + `<button type="button" class="ed-btn" onclick="window.concierge.editRoomColor('${part}')">${p ? '다시 측정' : '측정하기'}</button></div>`;
        };
        const house = houseColor();
        let h = '<div class="msr-stage msr-edit">';      // 공간 이름 · 수정하기는 왼쪽 위 뒤로 가기에 (73번)
        h += `<input type="text" class="ed-name font-serif-kr" value="${esc(ed.nameDraft != null ? ed.nameDraft : r.name)}" maxlength="12" enterkeyhint="done" autocomplete="off" aria-label="공간 이름" onfocus="window.concierge.editNameFocus()" oninput="window.concierge.editRoomName(this.value)" onkeydown="if(event.key==='Enter')this.blur()">`;      // 151번: 누르면 바로 고침, "저장"에서 들어감
        h += '<div class="msr-mode-switch" role="tablist" aria-label="크기 측정 모드">' +
            `<button type="button" class="msr-mode-btn font-serif-kr ${!isPart ? 'is-active' : ''}" onclick="window.concierge.setSizeMode('full')">전체</button>` +
            `<button type="button" class="msr-mode-btn font-serif-kr ${isPart ? 'is-active' : ''}" onclick="window.concierge.setSizeMode('part')">부분</button>` +
            '</div>';
        if (isPart && ((ed.spaceWidth || ed.width) > 0 || (ed.spaceHeight || ed.height) > 0)) {
            h += `<p class="msr-space-ref font-serif-kr">공간 전체 크기: <b>${ed.spaceWidth || ed.width || 0} × ${ed.spaceHeight || ed.height || 0}cm</b></p>`;
        }
        h += '<div class="msr-grid">' +
            msrBoxHtml('width', '가로', curW) +
            msrBoxHtml('height', '높이', curH) +      // 303번: 결정 #413
            '</div>'; // 41번, 43번
        h += paneBlockHtml(ed);      // 216번: 블라인드 여러 장 줄 (저장을 눌러야 공간에 들어감)
        h += `<div class="ed-color">${row('벽', 'wall')}${row('바닥', 'floor')}`;
        if (house) h += '<button type="button" class="ed-sub" onclick="window.concierge.editRoomUseHouse()">집 기본 색으로 맞추기</button>';
        // 가구 (66번): 벽·바닥과 따로 찍어 더하고 빼기 · 종류 바꾸기. 저장을 눌러야 공간에 들어감
        if (window.RoomColor && RoomColor.furEditorHtml) {
            h += `<div class="dos-wfrow ed-fur"><span class="dos-wfk">가구</span>${RoomColor.furEditorHtml(ed.measuredColor && ed.measuredColor.furniture, 'window.concierge.editFur(', typeof ed.furOpen === 'number' ? ed.furOpen : -1, 'ed-fur-edit')}</div>`;
        }
        h += '</div>' + dirPickerHtml();
        // 창 구성 선택 (48번): 상담을 마친 공간이면 이중 커튼 · 속지만 · 겉지만 · 블라인드로 즉시/스마트하게 변경
        if (r.isConfigured) {
            const curComp = roomComp(r) || 'double';
            h += '<div class="ed-comp"><span class="ed-comp-k">구성</span><div class="ed-comp-btns">';
            [
                ['double', '이중 커튼'],
                ['sheer_only', '속커튼만'],
                ['drape_only', '겉커튼만'],
                ['blind_only', '블라인드']
            ].forEach(([k, txt]) => {
                const on = (curComp === k);
                h += `<button type="button" class="ed-comp-btn font-serif-kr${on ? ' on' : ''}" onclick="window.concierge.switchComposition('${k}')">${txt}</button>`;
            });
            h += '</div></div>';      // 구성 설명 줄은 뺌 (73번, 사장님이 말로)
        }
        if (r.isConfigured) h += '<p class="q-sub ed-note">고른 원단은 그대로 두고, 바뀐 색이나 구성으로 다시 살펴봅니다.</p>';
        h += '<div class="ed-acts font-serif-kr"><button type="button" class="msr-add" onclick="window.concierge.saveRoomEdit()">저장</button>';
        h += `<button type="button" class="ed-sub" onclick="window.concierge.deleteRoom(${r.id})">이 공간 삭제</button></div>`;
        h += '</div>';
        return h;
    }

    // ---- 258번: 입체 방(room3d.js) — 공간 화면의 '입체 방' 단추로 엶. 돌려받은 것 가운데 품목에 쓰는 것은 손으로 바꾼 가로 · 세로(cm 차이)와 속지 리드밴드뿐, 나머지는 r.room3d에만 ----
    function room3dFabricOf(c, noPrev) {      // 품목 하나 → 입체 방에 걸 원단 { 이름, 책자정리코드, 색, 비침, 블라인드 종류, 콤비 띠(m), 이전 원단(prev) }
        if (!c || !c.fabricId) return null;
        const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;      // 실물 견본(아직 안 고른 원단) — 이름만, 색은 '아직 모름' 빗금(211번), '잘 모르겠어요'는 종류를 묶지 않음
        if (sf) return { name: sf.name, hex: null, density: null, blindKind: c.fabricId === '_sample_any' ? null : (sf.blindKind || null), band: null };
        const f = getLiveDb().find(x => x.id === c.fabricId) || null;
        const st = (f && typeof blindStripeMm === 'function') ? blindStripeMm(f) : null;      // 콤비 띠 폭 "85/60mm" (59번)
        const prev = (!noPrev && c.budgetPrev && c.budgetPrev.fabricId) ? room3dFabricOf({ fabricId: c.budgetPrev.fabricId, colorName: c.budgetPrev.colorName || '', presetType: c.presetType }, true) : null;      // 422번(결정 #679): 실속 원단 교체 전 원래 원단
        return { id: c.fabricId, colorName: c.colorName || '', name: shortFabName(c.fabricId, c.colorName) || '', shelf: (typeof redamShelfCode === 'function' ? redamShelfCode(c.fabricId, c.colorName) : ''), hex: colorFillOf(c.fabricId, c.colorName), weave: (typeof fabricColorOf === 'function' && (fabricColorOf(c.fabricId, c.colorName) || {}).weave) || null /* 375번: 실이 섞인 원단의 무늬 — 입체 방이 그림 */, pat: (typeof fabricColorOf === 'function' && (fabricColorOf(c.fabricId, c.colorName) || {}).pat) || null /* 385번: 무늬 모양(콤비 띠 · 알루미늄) */, density: (f && f.density) || null,
            blackout: !f ? null : (typeof blindKind === 'function' && blindKind(f)) ? (typeof blindLight === 'function' && blindLight(f) === 'full' ? 'full' : null) : (typeof blackoutLevel === 'function' ? blackoutLevel(f) : null),      // 293번: 입체 방의 빛 — 겉커튼은 빛 가림 네 단계, 블라인드는 암막 원단인지
            blindKind: (f && typeof blindKind === 'function') ? blindKind(f) : null, band: st ? [st.solid / 1000, st.sheer / 1000] : null,
            slat: (f && typeof blindSlatMm === 'function' && blindSlatMm(f)) ? blindSlatMm(f) / 1000 : null, wide: (f && f.specCm) ? f.specCm >= WIDE_SPEC_CM : null, prev };      /* 368·422번 */
    }
    function room3dMeasure(r) {      // 폰에서 잰 공간 가운데 이름이 같은 것(1.5 '폰에서 잰 크기'와 같은 짝, 245번)
        const v = window.redamVisit && window.redamVisit.now();
        return ((v && Array.isArray(v.measures)) ? v.measures : []).find(m => m && m.이름 === r.name) || null;
    }
    function openBudgetSideCompare(roomId, ly, curF, prevF) {      // 422번(결정 #679): 입체 방 안에서 원래 원단 · 바꾼 원단을 기존 '나란히 보기'로 바로 비교
        if (typeof openFinderShow !== 'function' || !curF || !prevF) return;
        const r = state.roomsCart.find(x => x.id === roomId);
        const idx = r ? r.curtains.findIndex(x => x.presetType === ly) : -1;
        if (!r || idx < 0) return;
        const all = typeof finderEntries === 'function' ? finderEntries() : [];
        const mk = (o) => {
            const fid = o.id || '', col = o.colorName || '', cat = ly === 'blind' ? 'blind' : (ly === 'sheer' ? 'sheer' : 'drape');
            return all.find(e => e.fabricId === fid && e.color === col) || { key: fid + '|' + col, fabricId: fid, color: col, hex: o.hex || '', cat };
        };
        const ePrev = mk(prevF), eCur = mk(curF);
        openFinderShow({ list: [ePrev, eCur], curKey: eCur.key, onPick: e => {
            if (e.key === ePrev.key) {
                delete r.curtains[idx].budgetPrev;
                swapCurtain(roomId, idx, ePrev.fabricId, ePrev.color, false);
                if (window.RedamRoom3D && window.RedamRoom3D.setLayer) window.RedamRoom3D.setLayer(ly, room3dFabricOf(r.curtains[idx]));
            }
        } });
    }
    function openRoom3D(roomId) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !window.RedamRoom3D || window.RedamRoom3D.isOpen()) return;
        window.RedamRoom3D.open({ room: r, items: r.isConfigured ? r.curtains : [], measure: room3dMeasure(r), fabricOf: room3dFabricOf, onCompare: (ly, curF, prevF) => openBudgetSideCompare(roomId, ly, curF, prevF), onClose: res => room3dDone(roomId, res) });
    }
    function room3dDone(roomId, res) {      // 입체 방을 닫으면 — 완료(done)면 품목에 넣고 금액을 다시 셈, 아니면 room3d만 남김
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !res) return;
        if (res.pack) r.room3d = res.pack;      // 창 · 커튼박스 · 가구 · 고른 모양(주름 · 겉지 밑단 · 블라인드 줄 · 다는 곳 · 등) — 금액과 무관, 저장 · 불러오기에 같이 다님
        let touched = false;
        if (res.done && res.layers) {
            // 크기 — 앱의 '수정하기' 저장(saveRoomEdit)과 같은 길: 공간 크기(r.width · height, 전체로 잰 공간이면 spaceWidth · Height도)를 바꾸고 공간의 모든 품목에 같은 크기
            const pick = ['drape', 'sheer', 'blind'].map(k => ({ k, L: res.layers[k], c: r.curtains.find(x => x.presetType === k) })).find(o => o.L && o.c && (o.L.dw || o.L.dh));
            const split = pick && pick.k === 'blind' && Pricing.paneSplit(pick.c.panes);      // 장마다 가로를 따로 넣었거나 여러 장인 블라인드 — 금액은 장 크기로 셈하고 앱의 크기 고치기도 장 크기를 바꾸지 않으니 넣지 않음
            if (pick && !split) {
                const W = Math.max(10, Math.round((Number(pick.c.width) || Number(r.width) || 0) + (pick.L.dw || 0)));
                const H = Math.max(10, Math.round((Number(pick.c.height) || Number(r.height) || 0) + (pick.L.dh || 0)));
                r.width = W; r.height = H;
                if (r.sizeMode !== 'part') { r.spaceWidth = W; r.spaceHeight = H; }
                r.curtains.forEach(c => { c.width = W; c.height = H; });
                touched = true;
            }
            const L = res.layers.sheer, cs = L && r.curtains.find(x => x.presetType === 'sheer');
            if (cs && typeof L.leadBand === 'boolean' && !!cs.leadBand !== L.leadBand) { cs.leadBand = L.leadBand; touched = true; }      // 139번과 같은 칸
            const LD = res.layers.drape, cd = LD && r.curtains.find(x => x.presetType === 'drape');
            if (cd && typeof LD.leadBand === 'boolean' && !!cd.leadBand !== LD.leadBand) { cd.leadBand = LD.leadBand; touched = true; }      // 369번: 겉지 밑단도 같은 길(겉지 · 속지 따로)
            const LB = res.layers.blind, cb = LB && r.curtains.find(x => x.presetType === 'blind');
            if (cb) {      // 415번(결정 #673): 입체 방 우드 옵션 3종(리본끈 · 35mm 슬랫 · 라운드 제작) → 견적 품목 자동 반영
                const fabB = Pricing.pickFabric(getLiveDb(), cb.fabricId);
                if (fabB && fabB.blindKind === 'wood') {
                    const wOn = [];
                    ['woodRibbon', 'wood35', 'woodRound'].forEach(wk => {
                        if (typeof LB[wk] === 'boolean' && !!cb[wk] !== LB[wk]) { cb[wk] = LB[wk]; if (cb[wk]) wOn.push(wk); touched = true; }
                    });
                    if (wOn.length && typeof optionRatesNow === 'function') {
                        const now = optionRatesNow(cb.installType || 'none');
                        cb.rates = Object.assign({}, cb.rates || now, ...wOn.map(x => ({ [x]: now[x] })));
                        cb.rates.cost = Object.assign({}, (cb.rates && cb.rates.cost) || now.cost, ...wOn.map(x => ({ [x]: now.cost[x] })));
                    }
                }
            }
            const odRes = (LD && LD.openDir) || (L && L.openDir);
            if (odRes) {      // 396번: 입체 방에서 바꾼 여는 방식을 공간의 커튼 품목에 반영
                const wantOd = (odRes === 'left' || odRes === 'right') ? odRes : undefined;
                r.curtains.forEach(c => {
                    if (c.presetType === 'blind' || c.pleat === 'panel' || c.pleatType === '패널' || c.pleatType === '판넬') return;
                    const curOd = (c.openDir === 'left' || c.openDir === 'right') ? c.openDir : undefined;
                    if (curOd !== wantOd) { if (wantOd) c.openDir = wantOd; else delete c.openDir; touched = true; }
                });
            }
            if (cd && LD && LD.pokHand && LD.pok > 0) {      // 396번: 입체 방에서 직접 바꾼 폭수 반영
                const fabD = Pricing.pickFabric(getLiveDb(), cd.fabricId);
                const autoD = fabD ? Pricing.autoPok(cd, fabD) : 0;
                if (autoD > 0 && LD.pok === autoD) { if (cd.pok) { delete cd.pok; delete cd.pokW; touched = true; } }
                else if (cd.pok !== LD.pok || Number(cd.pokW) !== Number(cd.width)) { cd.pok = LD.pok; cd.pokW = Number(cd.width) || 0; touched = true; }
            }
            if (touched) {
                r.curtains.forEach(c => { c.calc = calculateV1ItemPrice(c); });
                r.subtotal = r.curtains.reduce((s, x) => s + ((x.calc && x.calc.curtainSubtotal) || 0), 0);
            }
            if (r.room3d && window.RedamRoom3D.resign) window.RedamRoom3D.resign(r.room3d, r, r.isConfigured ? r.curtains : []);      // 바뀐 크기를 '그대로'로 — 다음에 열면 이어서
        }
        syncRoomModelAndSave(r);      // 492번: 방 모형 갱신 · 서버 자동 저장
        syncToV1MasterRooms();
        if (typeof saveDraftTick === 'function') saveDraftTick();      // 입체 방에서 한 일은 길어서 — 3초 저장을 기다리지 않고 바로 남김
        const go = res.goFabric, idx = (go && go !== 'blind') ? r.curtains.findIndex(x => x.presetType === go) : -1;
        if (state.step === "1-Space") render();
        if (touched) spaceToast(`${r.name}: 입체 방에서 바꾼 것을 넣었습니다`);
        if (idx >= 0 && typeof openSpaceMore === 'function') openSpaceMore(r.id, idx);      // 원단 바꾸기 — 겉지 · 속지는 더 보기(원단 고르기), 블라인드는 공간 화면에 머문다
    }
    // 492번(결정 #782 A3 · #785): 방 모형 갱신 + 서버 자동 저장(일시 끊김 보호 포함)
    function syncRoomModelAndSave(r) {
        if (!r || !window.RedamRoomModel) return;
        const RM = window.RedamRoomModel;
        const fresh = RM.fromLegacyRoom(r, { id: r.serverId || null, 고친때: r.serverUpdatedAt || null });
        if (r.roomModel && r.roomModel.설치 && r.roomModel.설치[0]) {
            const oldZ = r.roomModel.설치[0];
            if (oldZ.커튼범위) {
                fresh.설치[0].커튼범위.왼쪽비움 = oldZ.커튼범위.왼쪽비움 || 0;
                fresh.설치[0].커튼범위.오른쪽비움 = oldZ.커튼범위.오른쪽비움 || 0;
                fresh.설치[0].커튼범위.바닥띄움 = oldZ.커튼범위.바닥띄움 != null ? oldZ.커튼범위.바닥띄움 : 1;
            }
            if (oldZ.블라인드범위) {
                fresh.설치[0].블라인드범위.다는방식 = oldZ.블라인드범위.다는방식 || '창밖덮기';
            }
        }
        r.roomModel = fresh;
        if (window.redamRoomSync && window.redamRoomSync.saveRooms) {
            window.redamRoomSync.saveRooms({ rooms: [r.roomModel], partial: true }).then(res => {
                if (res && res.ok && res.data && Array.isArray(res.data.공간)) {
                    const hit = res.data.공간.find(x => x.id === r.serverId || x.이름 === r.name);
                    if (hit) {
                        r.serverId = hit.id;
                        r.serverUpdatedAt = hit.고친때 || null;
                        if (r.roomModel && r.roomModel.meta) {
                            r.roomModel.meta.id = hit.id;
                            r.roomModel.meta.고친때 = hit.고친때 || null;
                        }
                    }
                }
            }).catch(() => {});
        }
    }

    // 492번: 방 모형 현장 예외 조절 서랍(이름 · 에어컨 비움 · 책상 위 바닥 띄움 · 블라인드 매립/덮기 → toQuoteItems 단일 경로 반영)
    function closeZoneSheet() {
        const bg = document.getElementById('sp6ZoneSheetBg');
        if (bg) bg.remove();
    }
    function openZoneSheet(roomId) {
        const rid = roomId != null ? roomId : state.activeSpaceId;
        const r = state.roomsCart.find(x => x.id === rid);
        if (!r || !window.RedamRoomModel) return;
        closeZoneSheet();
        const RM = window.RedamRoomModel;
        if (!r.roomModel) r.roomModel = RM.fromLegacyRoom(r, { id: r.serverId || null, 고친때: r.serverUpdatedAt || null });
        const m = RM.normalizeRoomModel(r.roomModel);
        const z = m.설치[0];
        const isBlind = z.구성 === '블라인드';
        const esc = sp6Esc;
        const bg = document.createElement('div');
        bg.id = 'sp6ZoneSheetBg';
        bg.className = 'sp6-sheet-bg';
        bg.onclick = e => { if (e.target === bg) closeZoneSheet(); };
        bg.innerHTML = `<div class="sp6-sheet" role="dialog" aria-modal="true" aria-label="방 모형 조절">`
            + `<div class="sp6-sheet-h"><h2 class="font-serif-kr">${esc(r.name)} · 방 모형</h2><button type="button" class="sp6-act sp6-act-soft" onclick="window.concierge.closeZoneSheet()">닫기</button></div>`
            + `<div class="sp6-sheet-body">`
            + `<label class="sp6-field"><span>공간 이름</span><input type="text" id="sp6EdName" value="${esc(r.name)}" maxlength="30"></label>`
            + `<div class="sp6-field-row">`
            + `<label class="sp6-field"><span>벽 가로 (cm)</span><input type="number" id="sp6EdW" value="${m.건축.크기.가로}" min="50" max="800"></label>`
            + `<label class="sp6-field"><span>천장·박스 높이 (cm)</span><input type="number" id="sp6EdH" value="${m.건축.크기.천장고}" min="100" max="600"></label>`
            + `</div>`
            + (isBlind
                ? `<label class="sp6-field"><span>블라인드 다는 방식</span><select id="sp6EdMount"><option value="창밖덮기"${z.블라인드범위.다는방식 !== '창틀안매립' ? ' selected' : ''}>창 밖 덮기(기본)</option><option value="창틀안매립"${z.블라인드범위.다는방식 === '창틀안매립' ? ' selected' : ''}>창틀 안 매립</option></select></label>`
                : `<div class="sp6-field-row">`
                  + `<label class="sp6-field"><span>왼쪽 비움 (에어컨 등, cm)</span><input type="number" id="sp6EdL" value="${z.커튼범위.왼쪽비움 || 0}" min="0" max="300"></label>`
                  + `<label class="sp6-field"><span>오른쪽 비움 (cm)</span><input type="number" id="sp6EdR" value="${z.커튼범위.오른쪽비움 || 0}" min="0" max="300"></label>`
                  + `</div>`
                  + `<label class="sp6-field"><span>바닥 띄움 (책상·침대 위 끊김, 기본 1cm)</span><input type="number" id="sp6EdFloor" value="${z.커튼범위.바닥띄움 != null ? z.커튼범위.바닥띄움 : 1}" min="0" max="200"></label>`)
            + `<div class="sp6-sheet-acts">`
            + `<button type="button" class="sp6-act sp6-act-lg font-serif-kr" onclick="window.concierge.applyZoneSheet(${r.id})">방 모형에 적용</button>`
            + `<button type="button" class="sp6-act sp6-act-soft" onclick="window.concierge.closeZoneSheet();window.concierge.openRoom3D(${r.id})">입체 방 열기</button>`
            + `</div></div></div>`;
        document.body.appendChild(bg);
    }
    function applyZoneSheet(roomId) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !window.RedamRoomModel) return;
        const RM = window.RedamRoomModel;
        const m = RM.normalizeRoomModel(r.roomModel || RM.fromLegacyRoom(r, { id: r.serverId || null }));
        const z = m.설치[0];
        const nm = String((document.getElementById('sp6EdName') || {}).value || '').trim();
        const W = Math.max(50, Math.min(800, Math.round(Number((document.getElementById('sp6EdW') || {}).value) || m.건축.크기.가로)));
        const H = Math.max(100, Math.min(600, Math.round(Number((document.getElementById('sp6EdH') || {}).value) || m.건축.크기.천장고)));
        if (nm) { r.name = nm; m.meta.이름 = nm; }
        m.건축.크기.가로 = W;
        m.건축.크기.천장고 = H;
        if (m.건축.벽 && m.건축.벽[0]) { m.건축.벽[0].길이 = W; m.건축.벽[0].높이 = H; }
        if (z.구성 === '블라인드') {
            const mt = (document.getElementById('sp6EdMount') || {}).value;
            z.블라인드범위.다는방식 = mt === '창틀안매립' ? '창틀안매립' : '창밖덮기';
        } else {
            z.커튼범위.기준 = '벽전체';
            z.커튼범위.위기준 = '박스최저';
            z.커튼범위.왼쪽비움 = Math.max(0, Math.round(Number((document.getElementById('sp6EdL') || {}).value) || 0));
            z.커튼범위.오른쪽비움 = Math.max(0, Math.round(Number((document.getElementById('sp6EdR') || {}).value) || 0));
            z.커튼범위.바닥띄움 = Math.max(0, Math.round(Number((document.getElementById('sp6EdFloor') || {}).value) || 1));
        }
        const v = RM.validateRoomModel(m);
        if (!v.ok) { spaceToast(v.errors[0]); return; }
        r.roomModel = m;
        // 방 모형 → 견적 품목 단일 변환기(toQuoteItems)로 크기 자동 갱신
        const derived = RM.toQuoteItems(m, { roomId: r.id });
        if (derived.length) {
            r.width = derived[0].width;
            r.height = derived[0].height;
            r.spaceWidth = W;
            r.spaceHeight = H;
            if (Array.isArray(r.curtains) && r.curtains.length) {
                r.curtains.forEach(c => {
                    const match = derived.find(d => d.presetType === c.presetType) || derived[0];
                    c.width = match.width;
                    c.height = match.height;
                    if (c.presetType === 'blind' && match.panes !== undefined) c.panes = match.panes;
                    c.calc = calculateV1ItemPrice(c);
                });
                r.subtotal = r.curtains.reduce((s, c) => s + ((c.calc && c.calc.curtainSubtotal) || 0), 0);
            }
        }
        closeZoneSheet();
        syncRoomModelAndSave(r);
        syncToV1MasterRooms();
        if (typeof saveDraftTick === 'function') saveDraftTick();
        if (state.step === '1-Space' && !updateSpaceFocus(r.id, 0)) render();
        spaceToast(`${r.name}: 방 모형과 견적 크기를 함께 맞췄습니다`);
    }

    window.concierge.openRoom3D = openRoom3D;      // 258번: 공간 머리의 '입체 방' 단추
    window.concierge.openZoneSheet = openZoneSheet;      // 492번: 방 모형 현장 예외 조절 서랍
    window.concierge.closeZoneSheet = closeZoneSheet;
    window.concierge.applyZoneSheet = applyZoneSheet;
    Object.assign(cz, { shortFabName, swapCurtain, spaceToast, spaceHtml, spaceEditHtml, updateSpaceFocus, afterSpaceRender, syncRoomModelAndSave, restoreCurtains, room3dFabricOf, room3dMeasure });      // 260·491·492번: 6판 공간 화면 · 방 모형 저장
    Object.assign(window.concierge, {
        swapCurtain: function(roomId, idx, fabricId, color, why) { swapCurtain(roomId, idx, fabricId, color, false, why); },
        dropCurtain: function(roomId, idx) { dropCurtain(roomId, idx); },      // 165번
        dropLine: function(roomId, lineNo) { dropLine(roomId, lineNo); },      // 167번
        selectLine: function(roomId, lineNo) { selectLine(roomId, lineNo); },      // 167번
        // 한 톤 밝게(step +1) / 진하게(−1): 3단계 사다리 [-1, 0, +1] (49번, 1안)
        toneSwap: function(roomId, idx, key, step) {
            if (!spaceEntries || !spaceEntries.length) {
                spaceEntries = (typeof finderEntries === 'function') ? finderEntries() : [];
            }
            const e = (spaceEntries || []).find(x => x.key === key);
            const r = state.roomsCart.find(x => x.id === roomId), c = r && r.curtains[idx];
            if (e && c) {
                const cur = Number(c.toneStep) || 0;
                const nextStep = Math.max(-1, Math.min(1, cur + (Number(step) || 0)));
                swapCurtain(roomId, idx, e.fabricId, e.color, false, { toneStep: nextStep, pickDir: c.pickDir || null });
            }
        },
    });
})();
