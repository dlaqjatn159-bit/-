(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['space.js']='20261530';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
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
    // (494번 · 결정 #785 안전핀 ③) 옛 납작 네모 창가 그림(sceneLook·sceneHtml) 제거 — 6판 대각 위 3D 방 모형으로 일원화

    // ---- 491번(결정 #784 · 6판 1안-A 고정 초점 휠): 왼쪽 세로 축(368px) + 오른쪽 71% 순수 대각 위 3D 방 모형 ----
    const sp6Esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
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
            h += `<button type="button" class="sp6-quick-swap" onclick="window.concierge.openDirectPick(${r.id})">다른 원단 · 구성 바로 고르기</button>`;      // 499번: 채워진 방에서도 샘플북·리담 코드로 즉시 변경
        } else {
            h += `<div class="sp6-entry-pair">`      // 499번(결정 #790 · #791): 비어 있는 방의 두 갈래 입구(추천 / 원단 바로 고르기)
                + `<button type="button" class="sp6-entry-btn" onclick="window.concierge.startRecommendFor(${r.id})">`
                + `<span class="sp6-entry-mark">추천</span>`
                + `<span class="sp6-entry-tx"><span class="sp6-entry-nm">추천으로 찾기</span>`
                + `<span class="sp6-entry-sub">질문으로 어울리는 원단 찾기</span></span>`
                + `<span class="sp6-entry-arr" aria-hidden="true">→</span></button>`
                + `<button type="button" class="sp6-entry-btn" onclick="window.concierge.openDirectPick(${r.id})">`
                + `<span class="sp6-entry-mark is-direct">바로</span>`
                + `<span class="sp6-entry-tx"><span class="sp6-entry-nm">원단 바로 고르기</span>`
                + `<span class="sp6-entry-sub">샘플북 · 리담 코드로 바로 선택</span></span>`
                + `<span class="sp6-entry-arr" aria-hidden="true">→</span></button>`
                + `</div>`;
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

    // 495·498번: 실제 입체 방(RedamRoom3D.still view:'top') 대각 촬영 — L1 메모리(32장 LRU) + L2 IndexedDB(40장 영구 캐시) + 이웃 방 백그라운드 미리 찍기
    const SP6_STILL_CACHE = new Map();
    const SP6_STILL_INFLIGHT = new Map();
    const SP6_L1_MAX = 32;
    const SP6_L2_MAX = 40;
    let sp6StillSeq = 0, sp6FgBusy = 0, sp6PrefetchTimer = 0, sp6PrefetchRunning = false;
    function sp6BuildTag() { return (typeof REDAM_BUILD === 'string' && REDAM_BUILD) ? REDAM_BUILD : 'dev'; }
    function sp6HashKey(str) {
        let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
        for (let i = 0; i < str.length; i++) {
            const c = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 0x01000193);
            h2 = Math.imul(h2 ^ c, 0x85ebca6b);
        }
        return 'b' + sp6BuildTag() + '_' + (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
    }
    function sp6L1Get(key) {
        if (!SP6_STILL_CACHE.has(key)) return null;
        const url = SP6_STILL_CACHE.get(key);
        SP6_STILL_CACHE.delete(key);
        SP6_STILL_CACHE.set(key, url);
        return url;
    }
    function sp6L1Set(key, url) {
        if (!url) return;
        if (SP6_STILL_CACHE.has(key)) SP6_STILL_CACHE.delete(key);
        SP6_STILL_CACHE.set(key, url);
        while (SP6_STILL_CACHE.size > SP6_L1_MAX) SP6_STILL_CACHE.delete(SP6_STILL_CACHE.keys().next().value);
    }
    const SP6_STILL_DB = (() => {
        const DB = 'redam_sp6_stills', STORE = 'stills';
        let dbp = null;
        function open() {
            if (dbp) return dbp;
            if (typeof indexedDB === 'undefined') return Promise.resolve(null);
            dbp = new Promise(res => {
                try {
                    const rq = indexedDB.open(DB, 1);
                    rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(STORE)) rq.result.createObjectStore(STORE, { keyPath: 'k' }); };
                    rq.onsuccess = () => res(rq.result);
                    rq.onerror = () => res(null);
                } catch (e) { res(null); }
            });
            return dbp;
        }
        function get(key) {
            return open().then(db => {
                if (!db) return null;
                return new Promise(res => {
                    try {
                        const tx = db.transaction(STORE, 'readonly');
                        const rq = tx.objectStore(STORE).get(key);
                        rq.onsuccess = () => {
                            const rec = rq.result;
                            res(rec && typeof rec.url === 'string' && rec.url.length > 2000 ? rec.url : null);
                        };
                        rq.onerror = () => res(null);
                    } catch (e) { res(null); }
                });
            }).catch(() => null);
        }
        function put(key, url) {
            if (!url || url.length <= 2000) return;
            const curB = sp6BuildTag();
            open().then(db => {
                if (!db) return;
                try {
                    const tx = db.transaction(STORE, 'readwrite');
                    const st = tx.objectStore(STORE);
                    st.put({ k: key, url, ts: Date.now(), b: curB });
                    const rqAll = st.getAll();
                    rqAll.onsuccess = () => {
                        const all = Array.isArray(rqAll.result) ? rqAll.result : [];
                        const stale = all.filter(x => x && x.b !== curB);
                        stale.forEach(x => { try { st.delete(x.k); } catch (e) {} });
                        const fresh = all.filter(x => x && x.b === curB);
                        if (fresh.length > SP6_L2_MAX) {
                            fresh.sort((a, b) => (a.ts || 0) - (b.ts || 0));
                            for (let i = 0; i < fresh.length - SP6_L2_MAX; i++) {
                                try { st.delete(fresh[i].k); } catch (e) {}
                            }
                        }
                    };
                } catch (e) {}
            }).catch(() => {});
        }
        return { get, put };
    })();
    function sp6StillKey(r) {
        const mc = r.measuredColor || {}, rm = r.roomModel || null, sz = (rm && rm.건축 && rm.건축.크기) || null;
        const z0 = (rm && rm.설치 && rm.설치[0]) || null;
        const m = room3dMeasure(r);
        const ht = (typeof getHouseTaste === 'function' ? getHouseTaste() : null) || {};
        const items = r.isConfigured ? (r.curtains || []) : [];
        const raw = JSON.stringify([
            r.name || '', r.roomType || '', r.isConfigured ? 1 : 0,
            r.width || 0, r.height || 0, r.spaceWidth || 0, r.spaceHeight || 0, r.windowDir || '',
            r.floorTone || '', r.wallTone || '',
            sz ? [sz.가로, sz.깊이, sz.천장고] : 0,
            z0 ? [z0.구성 || '', z0.커튼범위 ? [z0.커튼범위.왼쪽비움 || 0, z0.커튼범위.오른쪽비움 || 0, z0.커튼범위.바닥띄움] : 0, z0.블라인드범위 ? z0.블라인드범위.다는방식 || '' : 0] : 0,
            items.map(c => [c.presetType, c.fabricId, c.colorName, c.width, c.height, c.openDir || '', c.pleatType || '', c.leadBand ? 1 : 0, c.shapeFee ? 1 : 0, c.panes || 0, c.pok || 0, c.woodRibbon ? 1 : 0, c.wood35 ? 1 : 0, c.woodRound ? 1 : 0]),
            mc.wall && mc.wall.hex, mc.floor && mc.floor.hex, mc.sash && mc.sash.hex,
            r.room3d ? JSON.stringify(r.room3d) : 0,
            m ? JSON.stringify(m) : 0,
            ht.view || '', ht.floor || '', ht.mainDir || '', ht.sash || '', ht.mold === false ? 0 : 1, ht.rail === false ? 0 : 1
        ]);
        return sp6HashKey(raw);
    }
    function sp6CaptureRoom(r, isBg) {
        const key = sp6StillKey(r);
        const hit = sp6L1Get(key);
        if (hit) return Promise.resolve(hit);
        const exist = SP6_STILL_INFLIGHT.get(key);
        if (exist) {
            if (isBg || !exist.bg) return exist.p;
            return exist.p.then(url => url || sp6CaptureRoom(r, false));
        }
        if (!window.RedamRoom3D || typeof window.RedamRoom3D.still !== 'function') return Promise.resolve(null);
        const opts = {
            room: r,
            items: r.isConfigured ? (r.curtains || []) : [],
            measure: room3dMeasure(r),
            fabricOf: room3dFabricOf,
            view: 'top',
            open: 0.35,
            bg: !!isBg
        };
        const p = window.RedamRoom3D.still(opts).then(url => {
            if (!url) return null;
            sp6L1Set(key, url);
            SP6_STILL_DB.put(key, url);
            return url;
        }).catch(() => null);
        const entry = { p, bg: !!isBg };
        SP6_STILL_INFLIGHT.set(key, entry);
        const clean = () => { if (SP6_STILL_INFLIGHT.get(key) === entry) SP6_STILL_INFLIGHT.delete(key); };
        p.then(clean, clean);
        return p;
    }
    function sp6PrefetchAllowed() {
        if (typeof document !== 'undefined' && document.hidden) return false;
        if (!window.RedamRoom3D || typeof window.RedamRoom3D.still !== 'function' || (window.RedamRoom3D.isOpen && window.RedamRoom3D.isOpen())) return false;
        if (!Array.isArray(state.roomsCart) || !state.roomsCart.length) return false;
        return state.step === '1-Space' || state.step === '0-Welcome' || state.step === '0-Start' || state.step === '1.9-Next-Room';
    }
    function sp6PrefetchOrder() {
        const list = state.roomsCart || [];
        if (!list.length) return [];
        const ci0 = list.findIndex(x => x.id === state.activeSpaceId);
        const ci = ci0 >= 0 ? ci0 : 0;
        const out = [list[ci]];
        for (let d = 1; d < list.length; d++) {
            if (ci + d < list.length) out.push(list[ci + d]);
            if (ci - d >= 0) out.push(list[ci - d]);
        }
        return out;
    }
    function sp6RunPrefetch() {
        sp6PrefetchTimer = 0;
        if (sp6PrefetchRunning || sp6FgBusy > 0 || !sp6PrefetchAllowed()) return;
        sp6PrefetchRunning = true;
        const order = sp6PrefetchOrder();
        (async () => {
            try {
                for (let i = 0; i < order.length; i++) {
                    if (sp6FgBusy > 0 || !sp6PrefetchAllowed()) return;
                    const room = order[i];
                    if (!room) continue;
                    const key = sp6StillKey(room);
                    if (sp6L1Get(key)) continue;
                    const l2 = await SP6_STILL_DB.get(key);
                    if (l2) { sp6L1Set(key, l2); continue; }
                    if (sp6FgBusy > 0 || !sp6PrefetchAllowed()) return;
                    const url = await sp6CaptureRoom(room, true);
                    if (!url) return;
                    // 현재 홈에서 우연히 같은 방을 보고 있다면 즉시 반영
                    const curBox = document.getElementById('sp6StageBox');
                    const curImg = document.getElementById('sp6StillImg');
                    const curWait = document.getElementById('sp6StillWait');
                    if (curBox && curImg && curBox.dataset.stillKey === key) {
                        curImg.src = url;
                        curImg.hidden = false;
                        curImg.classList.remove('is-loading');
                        if (curWait) curWait.hidden = true;
                    }
                    sp6PrefetchRunning = false;
                    prefetchSpaceStills(220);
                    return;
                }
            } finally {
                sp6PrefetchRunning = false;
            }
        })();
    }
    function prefetchSpaceStills(delayMs) {
        if (!sp6PrefetchAllowed()) return;
        if (window.RedamRoom3D && typeof window.RedamRoom3D.warm === 'function') window.RedamRoom3D.warm();
        if (sp6PrefetchTimer) clearTimeout(sp6PrefetchTimer);
        sp6PrefetchTimer = setTimeout(sp6RunPrefetch, delayMs != null ? delayMs : 260);
    }
    function sp6ApplyStillDom(key, seq, url) {
        const curBox = document.getElementById('sp6StageBox');
        const curImg = document.getElementById('sp6StillImg');
        const curWait = document.getElementById('sp6StillWait');
        if (!curBox || !curImg || curBox.dataset.stillKey !== key || seq !== sp6StillSeq) return false;
        curImg.src = url;
        curImg.hidden = false;
        curImg.classList.remove('is-loading');
        if (curWait) curWait.hidden = true;
        return true;
    }
    function sp6RenderStill(r) {
        const box = document.getElementById('sp6StageBox');
        const img = document.getElementById('sp6StillImg');
        const wait = document.getElementById('sp6StillWait');
        if (!box || !img || !r) return;
        box.dataset.roomId = String(r.id);
        const key = sp6StillKey(r);
        box.dataset.stillKey = key;
        const hit = sp6L1Get(key);
        if (hit) {
            img.src = hit;
            img.hidden = false;
            img.classList.remove('is-loading');
            if (wait) wait.hidden = true;
            prefetchSpaceStills(220);
            return;
        }
        if (!window.RedamRoom3D || typeof window.RedamRoom3D.still !== 'function') {
            if (wait) { wait.textContent = '누르면 입체 방이 열립니다'; wait.hidden = false; }
            return;
        }
        const seq = ++sp6StillSeq;
        SP6_STILL_DB.get(key).then(cachedUrl => {
            const curBox = document.getElementById('sp6StageBox');
            const curImg = document.getElementById('sp6StillImg');
            const curWait = document.getElementById('sp6StillWait');
            if (!curBox || !curImg || curBox.dataset.stillKey !== key || seq !== sp6StillSeq) return;
            if (cachedUrl) {
                sp6L1Set(key, cachedUrl);
                sp6ApplyStillDom(key, seq, cachedUrl);
                prefetchSpaceStills(220);
                return;
            }
            if (!curImg.hidden && curImg.src) curImg.classList.add('is-loading');
            else if (curWait) { curWait.textContent = '입체 방을 불러오고 있습니다…'; curWait.hidden = false; }
            sp6FgBusy++;
            sp6CaptureRoom(r, false).then(url => {
                sp6FgBusy = Math.max(0, sp6FgBusy - 1);
                if (url) {
                    sp6ApplyStillDom(key, seq, url);
                } else {
                    const cImg = document.getElementById('sp6StillImg');
                    const cWait = document.getElementById('sp6StillWait');
                    if (cImg) cImg.classList.remove('is-loading');
                    if (cWait && (!cImg || cImg.hidden)) { cWait.textContent = '누르면 입체 방이 열립니다'; cWait.hidden = false; }
                }
                prefetchSpaceStills(280);
            });
        });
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

    // 491·495번(결정 #784 필수 조건): 방 전환 시 왼쪽 글 DOM을 재생성하지 않고 바뀐 값만 제자리 갱신(깜빡임 0)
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

        sp6RenderStill(cur);
        sp6SyncOffline();
        return true;
    }

    let sp6WheelLock = 0, sp6TouchY0 = null, sp6SyncBound = false;
    function afterSpaceRender() {
        const list = state.roomsCart;
        if (!list.length) return;
        const cur = list.find(r => r.id === state.activeSpaceId) || list[0];
        const box = document.getElementById('sp6StageBox');
        if (box && cur) {
            box.dataset.roomId = String(cur.id);
            const openCur = () => {
                const rid = Number(box.dataset.roomId) || cur.id;
                if (window.RedamRoom3D && window.concierge.openRoom3D) window.concierge.openRoom3D(rid);
            };
            box.onclick = openCur;
            box.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCur(); } };
            sp6RenderStill(cur);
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
            + (doneN && nextTodo ? `<button type="button" class="sp6-act sp6-act-soft" onclick="window.concierge.goToCheckout()">최종 제안</button>` : '')
            + `</div>`
            + `</aside>`
            + `<div class="sp6-stage"><div class="sp6-stage-box" id="sp6StageBox" role="button" tabindex="0" aria-label="대각 위 입체 방 — 누르면 입체 방 열림"><img class="sp6-still-img" id="sp6StillImg" alt="대각 위 입체 방 모형" hidden><div class="sp6-still-wait" id="sp6StillWait" hidden>입체 방을 불러오고 있습니다…</div></div></div>`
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

    // (494번 · 결정 #785 안전핀 ③) 옛 '수정하기' 화면(spaceEditHtml) 제거 — 방 모형 조절 서랍(openZoneSheet)으로 일원화

    // ---- 258번: 입체 방(room3d.js) — 공간 화면의 '입체 방' 단추로 엶. 돌려받은 것 가운데 품목에 쓰는 것은 손으로 바꾼 가로 · 세로(cm 차이)와 속지 리드밴드뿐, 나머지는 r.room3d에만 ----
    function room3dFabricOf(c, noPrev) {      // 품목 하나 → 입체 방에 걸 원단 { 이름, 책자정리코드, 색, 비침, 블라인드 종류, 콤비 띠(m), 이전 원단(prev) }
        if (!c || !c.fabricId) return null;
        const sf = typeof sampleBlindFabric === 'function' ? sampleBlindFabric(c.fabricId) : null;      // 실물 견본(아직 안 고른 원단) — 이름만, 색은 '아직 모름' 빗금(211번), '잘 모르겠어요'는 종류를 묶지 않음
        if (sf) return { name: sf.name, hex: null, density: null, blindKind: c.fabricId === '_sample_any' ? null : (sf.blindKind || null), band: null };
        const f = getLiveDb().find(x => x.id === c.fabricId) || null;
        const st = (f && typeof blindStripeMm === 'function') ? blindStripeMm(f) : null;      // 콤비 띠 폭 "85/60mm" (59번)
        const prev = (!noPrev && c.budgetPrev && c.budgetPrev.fabricId) ? room3dFabricOf({ fabricId: c.budgetPrev.fabricId, colorName: c.budgetPrev.colorName || '', presetType: c.presetType }, true) : null;      // 422번(결정 #679): 실속 원단 교체 전 원래 원단
        const colLbl = (typeof custColorName === 'function' ? custColorName(c.fabricId, c.colorName) : '') || shortFabName(c.fabricId, c.colorName) || '';      // 500번: 손님용 색 이름(공장 책자명 비노출)
        return { id: c.fabricId, colorName: c.colorName || '', name: shortFabName(c.fabricId, c.colorName) || '', colorLabel: colLbl, shelf: (typeof redamShelfCode === 'function' ? redamShelfCode(c.fabricId, c.colorName) : ''), hex: colorFillOf(c.fabricId, c.colorName), weave: (typeof fabricColorOf === 'function' && (fabricColorOf(c.fabricId, c.colorName) || {}).weave) || null /* 375번: 실이 섞인 원단의 무늬 — 입체 방이 그림 */, pat: (typeof fabricColorOf === 'function' && (fabricColorOf(c.fabricId, c.colorName) || {}).pat) || null /* 385번: 무늬 모양(콤비 띠 · 알루미늄) */, density: (f && f.density) || null,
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
        const cmpOpt = {      // 500번(결정 #791 2-1): 입체 방 안에서 후보 3개 · 구성 비교 & 즉시 원단 교체
            slots: Array.isArray(r.compareSlots) ? r.compareSlots : null,
            resolveFabric: (ly, ref) => (ref && ref.fabricId) ? room3dFabricOf({ presetType: ly, fabricId: ref.fabricId, colorName: ref.colorName || '' }, true) : null,
            openPicker: req => {
                if (window.concierge && typeof window.concierge.openDirectPickFor3D === 'function') {
                    window.concierge.openDirectPickFor3D(Object.assign({ roomId: r.id }, req));
                }
            }
        };
        window.RedamRoom3D.open({ room: r, items: r.isConfigured ? r.curtains : [], measure: room3dMeasure(r), fabricOf: room3dFabricOf, compare: cmpOpt, onCompare: (ly, curF, prevF) => openBudgetSideCompare(roomId, ly, curF, prevF), onClose: res => room3dDone(roomId, res) });
    }
    function room3dDone(roomId, res) {      // 입체 방을 닫으면 — 완료(done)면 품목에 넣고 금액을 다시 셈, 아니면 room3d만 남김
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !res) return;
        if (res.pack) r.room3d = res.pack;      // 창 · 커튼박스 · 가구 · 고른 모양(주름 · 겉지 밑단 · 블라인드 줄 · 다는 곳 · 등) — 금액과 무관, 저장 · 불러오기에 같이 다님
        if (res.compare && Array.isArray(res.compare.slots)) {      // 500번: 담아 둔 비교 후보(최대 3안)는 뒤로 나가도 기억
            r.compareSlots = JSON.parse(JSON.stringify(res.compare.slots));
        }
        let touched = false;
        if (res.done && res.compare && res.compare.active && typeof cz.applyDirectItemsToRoom === 'function') {      // 500번: 확정 안의 구성 · 원단을 공간 품목에 반영(기존 옵션 보존)
            if (cz.applyDirectItemsToRoom(r, res.compare.active.comp, res.compare.active.items)) touched = true;
        }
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
    Object.assign(cz, { shortFabName, swapCurtain, spaceToast, spaceHtml, updateSpaceFocus, afterSpaceRender, prefetchSpaceStills, syncRoomModelAndSave, restoreCurtains, room3dFabricOf, room3dMeasure });      // 260·491·492·494·498번: 6판 공간 화면 · 대각 촬영 미리 찍기 · 방 모형 저장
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
