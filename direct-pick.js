(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['direct-pick.js']='20261535';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// direct-pick.js — 상담의 두 문 1단계: 질문 건너뛰고 구성 + 원단(리담 코드 · 책자 자리 코드 · 필터) 바로 고르기 (499번 · 결정 #790 · #791)
//  - 손님 화면 보안 원칙(결정 #435 · #554): 공장 책자 이름 · 원단명 · 가격은 검색과 화면 어디에도 노출하지 않음
//  - concierge.js · space.js 다음에 읽힘

(function () {
    'use strict';
    const cz = window.conciergeCore;
    if (!cz) return;

    const COMP_ORDER = ['double', 'drape_only', 'sheer_only', 'blind_only'];
    const COMP_SLOTS = {
        double: ['sheer', 'drape'],
        drape_only: ['drape'],
        sheer_only: ['sheer'],
        blind_only: ['blind']
    };
    const KIND_KO = { sheer: '속커튼', drape: '겉커튼', blind: '블라인드' };
    const BLIND_KIND_KO = { combi: '콤비 블라인드', roll: '롤스크린', wood: '우드 블라인드', alu: '알루미늄 블라인드', print: '프린트 블라인드' };

    let dp = null;      // { roomId, fromFlow, comp, activeSlot, items: { sheer?, drape?, blind? }, query, filters: Set, sort, showLab, catalog }

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function norm(v) {
        return String(v == null ? '' : v).toLowerCase().replace(/\s+/g, '');
    }

    function shelfOrderKey(shelf) {
        const s = String(shelf || '').trim();
        if (!s) return '~~~';
        const m = /^([^\d]+?)\s*(\d+)/.exec(s);
        if (!m) return s;
        return m[1].trim() + '_' + String(Number(m[2]) || 0).padStart(5, '0') + '_' + s;
    }

    function factLineOf(e) {
        const parts = [];
        if (e.cat === 'drape') {
            if (e.blackout && typeof BLACKOUT_SAY !== 'undefined' && BLACKOUT_SAY[e.blackout]) parts.push(BLACKOUT_SAY[e.blackout]);
            const mat = (typeof materialOf === 'function' && e.fabric) ? materialOf(e.fabric) : null;
            if (mat === 'linen') parts.push('린넨');
            else if (mat === 'linenlook') parts.push('린넨 느낌');
            else if (e.texture && typeof TEXTURE_SAY !== 'undefined' && TEXTURE_SAY[e.texture]) parts.push(TEXTURE_SAY[e.texture]);
        } else if (e.cat === 'sheer') {
            if (e.density && typeof DENSITY_LABELS !== 'undefined' && DENSITY_LABELS[e.density]) parts.push(DENSITY_LABELS[e.density]);
            const mat = (typeof materialOf === 'function' && e.fabric) ? materialOf(e.fabric) : null;
            if (mat === 'linen') parts.push('린넨');
            else if (e.texture && typeof TEXTURE_SAY !== 'undefined' && TEXTURE_SAY[e.texture]) parts.push(TEXTURE_SAY[e.texture]);
        } else if (e.cat === 'blind') {
            if (e.blindKind && BLIND_KIND_KO[e.blindKind]) parts.push(BLIND_KIND_KO[e.blindKind]);
            else parts.push('블라인드');
            if (e.blindLight === 'full') parts.push('암막');
            else if (e.blindLight === 'basic') parts.push('채광');
        }
        return parts.join(' · ');
    }

    function brightBandOf(L) {
        if (typeof L !== 'number' || !isFinite(L)) return '';
        if (L >= 82) return 'light';
        if (L >= 55) return 'mid';
        return 'dark';
    }

    function buildCatalog(room) {
        const raw = (typeof finderEntries === 'function') ? finderEntries() : [];
        return raw.map(e => {
            const code = (typeof redamNo === 'function' ? redamNo(e.fabricId, e.color) : '') || '';
            const shelf = (typeof redamShelfCode === 'function' ? redamShelfCode(e.fabricId, e.color) : '') || '';
            const colorLabel = (typeof custColorName === 'function' ? custColorName(e.fabricId, e.color) : '') || e.label || (e.cat === 'sheer' ? '속커튼' : (e.cat === 'blind' ? '블라인드' : '겉커튼'));
            const fact = factLineOf(e);
            const mat = (typeof materialOf === 'function' && e.fabric) ? materialOf(e.fabric) : null;
            let fit = 0;
            try {
                const catKo = e.cat === 'sheer' ? '속지' : (e.cat === 'blind' ? '블라인드' : '겉지');
                if (typeof calculateFabricMatchScore === 'function') fit += Number(calculateFabricMatchScore(e.view, room, catKo)) || 0;
                if (typeof roomLinkBonus === 'function' && typeof e.L === 'number' && typeof e.a === 'number' && typeof e.b === 'number') {
                    fit += Number(roomLinkBonus({ light: e.L, a: e.a, b: e.b }, room)) || 0;
                }
            } catch (_) { fit = 0; }
            const codeNorm = norm(code);
            const shelfNorm = norm(shelf);
            const hayNorm = norm(code + ' ' + shelf + ' ' + colorLabel + ' ' + fact);
            return {
                key: e.key,
                fabricId: e.fabricId,
                color: e.color || '',
                cat: e.cat,
                hex: e.hex || '',
                L: e.L, a: e.a, b: e.b,
                bright: brightBandOf(e.L),
                blackout: e.blackout || '',
                density: e.density || '',
                texture: e.texture || '',
                linen: mat === 'linen',
                blindKind: e.blindKind || '',
                blindLight: e.blindLight || '',
                code,
                shelf,
                shelfKey: shelfOrderKey(shelf),
                colorLabel,
                fact,
                fit,
                codeNorm,
                shelfNorm,
                hayNorm
            };
        });
    }

    function roomById(id) {
        return (cz.state && Array.isArray(cz.state.roomsCart)) ? cz.state.roomsCart.find(r => r.id === id) || null : null;
    }

    function roomMetaText(r) {
        const parts = [];
        if (typeof windowDirOf === 'function' && typeof windowDirText === 'function') {
            const d = windowDirText(windowDirOf(r.windowDir));
            if (d) parts.push(d + '향');
        }
        const sz = (typeof cz.roomSize === 'function') ? cz.roomSize(r) : null;
        if (sz && sz.w && sz.h) parts.push(`${sz.w} × ${sz.h}cm`);
        else if (r.width && r.height) parts.push(`${r.width} × ${r.height}cm`);
        return parts.join(' · ');
    }

    function filterDefsFor(cat) {
        if (cat === 'drape') {
            return [
                { k: 'bright:light', l: '밝은 색' },
                { k: 'bright:mid', l: '중간 색' },
                { k: 'bright:dark', l: '진한 색' },
                { sep: true },
                { k: 'blackout:full', l: '완전 암막' },
                { k: 'blackout:life', l: '생활 암막' },
                { sep: true },
                { k: 'texture:smooth', l: '매끈한' },
                { k: 'texture:natural', l: '짜임' },
                { k: 'texture:cozy', l: '도톰한' }
            ];
        }
        if (cat === 'sheer') {
            return [
                { k: 'density:light', l: '많이 비침' },
                { k: 'density:medium', l: '은은한 비침' },
                { k: 'density:day', l: '낮 가림' },
                { k: 'density:heavy', l: '중지' },
                { sep: true },
                { k: 'linen:1', l: '린넨' },
                { k: 'texture:smooth', l: '매끈한' }
            ];
        }
        return [
            { k: 'blindKind:combi', l: '콤비' },
            { k: 'blindKind:roll', l: '롤스크린' },
            { k: 'blindKind:wood', l: '우드' },
            { k: 'blindKind:alu', l: '알루미늄' },
            { sep: true },
            { k: 'blindLight:full', l: '암막' },
            { sep: true },
            { k: 'bright:light', l: '밝은 색' },
            { k: 'bright:mid', l: '중간 색' },
            { k: 'bright:dark', l: '진한 색' }
        ];
    }

    function matchFilter(item, group, val) {
        if (group === 'linen') return !!item.linen;
        return item[group] === val;
    }

    function filteredList() {
        if (!dp) return [];
        const q = norm(dp.query);
        const byGroup = {};
        dp.filters.forEach(fk => {
            const p = fk.split(':');
            if (p.length === 2) (byGroup[p[0]] = byGroup[p[0]] || []).push(p[1]);
        });
        const list = dp.catalog.filter(item => {
            if (item.cat !== dp.activeSlot) return false;
            if (q && !item.hayNorm.includes(q)) return false;
            const gs = Object.keys(byGroup);
            for (let i = 0; i < gs.length; i++) {
                const g = gs[i];
                if (!byGroup[g].some(v => matchFilter(item, g, v))) return false;
            }
            return true;
        });

        const scoreBoost = item => {
            if (!q) return 0;
            if (item.codeNorm === q || item.shelfNorm === q) return 3;
            if (item.codeNorm.startsWith(q) || item.shelfNorm.startsWith(q)) return 2;
            if (item.codeNorm.includes(q) || item.shelfNorm.includes(q)) return 1;
            return 0;
        };

        list.sort((a, b) => {
            if (q) {
                const db = scoreBoost(b) - scoreBoost(a);
                if (db !== 0) return db;
            }
            if (dp.sort === 'shelf') return a.shelfKey.localeCompare(b.shelfKey, 'ko');
            if (dp.sort === 'light') return (b.L == null ? -1 : b.L) - (a.L == null ? -1 : a.L);
            if (dp.sort === 'dark') return (a.L == null ? 999 : a.L) - (b.L == null ? 999 : b.L);
            return (b.fit - a.fit) || a.shelfKey.localeCompare(b.shelfKey, 'ko');
        });
        return list;
    }

    function labFmt(v) {
        return (typeof v === 'number' && isFinite(v)) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) : '–';
    }

    function renderGrid(ov) {
        const grid = ov.querySelector('#dpGrid');
        const cnt = ov.querySelector('#dpCount');
        const clr = ov.querySelector('#dpQueryClear');
        if (!grid || !dp) return;
        if (clr) clr.hidden = !dp.query;

        const list = filteredList();
        if (cnt) cnt.textContent = `${list.length}개`;

        const curPicked = dp.items[dp.activeSlot];
        if (!list.length) {
            grid.innerHTML = `<div class="dp-empty">`
                + `<p>조건에 맞는 ${KIND_KO[dp.activeSlot]} 원단이 없습니다.</p>`
                + `<button type="button" class="dp-link" data-dp-act="reset">검색 · 조건 초기화</button>`
                + `</div>`;
            return;
        }

        const cap = list.slice(0, 180);      // 499번: 과도한 DOM 생성 방지(검색·필터로 좁히면 즉시 전체 표시)
        let h = cap.map(item => {
            const picked = curPicked && curPicked.key === item.key;
            const swStyle = item.hex ? `background:${esc(item.hex)}` : `background:${cz.HATCH || '#efece6'}`;
            return `<button type="button" class="dp-card${picked ? ' picked' : ''}" data-dp-pick="${esc(item.key)}">`
                + `<span class="dp-swatch" style="${swStyle}">`
                + (picked ? '<i class="dp-picked-dot" aria-hidden="true"></i>' : '')
                + (item.shelf ? `<span class="dp-shelf-badge num">${esc(item.shelf)}</span>` : '')
                + `</span>`
                + `<span class="dp-card-body">`
                + `<span class="dp-card-top"><span class="dp-card-col">${esc(item.colorLabel)}</span>`
                + (item.code ? `<span class="dp-card-code num">${esc(item.code)}</span>` : '')
                + `</span>`
                + (item.fact ? `<span class="dp-card-fact">${esc(item.fact)}</span>` : '')
                + (dp.showLab ? `<span class="dp-card-lab num">L ${labFmt(item.L)} · a ${labFmt(item.a)} · b ${labFmt(item.b)}</span>` : '')
                + `</span></button>`;
        }).join('');
        if (list.length > cap.length) {
            h += `<div class="dp-more-note">상위 ${cap.length}개만 먼저 보여 드립니다. 코드나 필터로 좁혀 보세요.</div>`;
        }
        grid.innerHTML = h;
    }

    function renderSide(ov) {
        const r = roomById(dp.roomId);
        if (!r || !dp) return;
        const compGrid = ov.querySelector('#dpCompGrid');
        if (compGrid) {
            compGrid.innerHTML = COMP_ORDER.map(k => {
                const nm = (cz.COMP_NAMES && cz.COMP_NAMES[k]) || k;
                return `<button type="button" class="dp-comp-btn${dp.comp === k ? ' on' : ''}" data-dp-comp="${k}">${esc(nm)}</button>`;
            }).join('');
        }
        const slotsEl = ov.querySelector('#dpSlots');
        const slots = COMP_SLOTS[dp.comp] || ['drape'];
        if (slotsEl) {
            slotsEl.innerHTML = slots.map(k => {
                const it = dp.items[k];
                const act = dp.activeSlot === k;
                const chipBg = it && it.hex ? `background:${esc(it.hex)}` : '';
                const valTxt = it ? (it.code ? `${it.colorLabel} · ${it.code}` : it.colorLabel) : '오른쪽에서 고르기';
                return `<div class="dp-slot${act ? ' active' : ''}" role="button" tabindex="0" data-dp-slot="${k}">`
                    + `<span class="dp-slot-chip" style="${chipBg}"></span>`
                    + `<span class="dp-slot-info"><span class="dp-slot-kind">${KIND_KO[k]}</span>`
                    + `<span class="dp-slot-val${it ? '' : ' empty'}">${esc(valTxt)}</span></span>`
                    + (it ? `<button type="button" class="dp-slot-clr" data-dp-clr="${k}" aria-label="${KIND_KO[k]} 비우기">×</button>` : '')
                    + `</div>`;
            }).join('');
        }
        const filled = slots.some(k => !!dp.items[k]);
        const btn3d = ov.querySelector('#dpDoneRoom3d');
        const btnSave = ov.querySelector('#dpDoneSpace');
        if (btn3d) btn3d.disabled = !filled;
        if (btnSave) btnSave.disabled = !filled;
        if (dp.live3d) {      // 500번: 입체 방 위 원단 고르기 — 오른쪽 하단 고정 띠 요약 · 실행 버튼 갱신
            const sumEl = ov.querySelector('#dpFootSummary');
            const applyBtn = ov.querySelector('#dpLiveApply');
            const applyTxt = ov.querySelector('#dpLiveApplyTxt');
            const compNm = (cz.COMP_NAMES && cz.COMP_NAMES[dp.comp]) || dp.comp;
            const pickedList = slots.map(k => dp.items[k]).filter(Boolean);
            const mainIt = pickedList[0] || null;
            if (sumEl) {
                sumEl.innerHTML = `<span class="dp-foot-sw" style="${mainIt && mainIt.hex ? 'background:' + esc(mainIt.hex) : ''}"></span>`
                    + `<span class="dp-foot-tx">${esc(compNm)} · `
                    + (pickedList.length ? esc(pickedList.map(x => x.colorLabel).join(' + ')) : '<span class="muted">오른쪽에서 원단을 골라 주세요</span>')
                    + `</span>`;
            }
            if (applyBtn) applyBtn.disabled = !filled;
            if (applyTxt) {
                applyTxt.textContent = dp.live3d.mode === 'add'
                    ? `안 ${dp.live3d.candNo} 추가해 비교하기`
                    : `안 ${dp.live3d.candNo}에 바로 걸기`;
            }
        }
    }

    function renderChips(ov) {
        const el = ov.querySelector('#dpChips');
        if (!el || !dp) return;
        const defs = filterDefsFor(dp.activeSlot);
        el.innerHTML = defs.map(d => d.sep
            ? '<span class="dp-chip-sep" aria-hidden="true"></span>'
            : `<button type="button" class="dp-chip${dp.filters.has(d.k) ? ' on' : ''}" data-dp-flt="${esc(d.k)}" aria-pressed="${dp.filters.has(d.k)}">${esc(d.l)}</button>`
        ).join('');
    }

    function renderAll() {
        const ov = ensureOverlay();
        const r = roomById(dp && dp.roomId);
        if (!ov || !dp || !r) { closeDirectPick(); return; }
        const is3d = !!dp.live3d;
        ov.classList.toggle('is-3d', is3d);
        const mainFoot = ov.querySelector('#dpMainFoot');
        if (mainFoot) mainFoot.hidden = !is3d;
        ov.querySelector('#dpBackName').textContent = is3d ? '입체 방으로 돌아가기' : (r.name || '공간');
        ov.querySelector('#dpRoomName').textContent = is3d
            ? `${r.name || '공간'} · 안 ${dp.live3d.candNo} ${dp.live3d.mode === 'add' ? '추가' : '원단 바꾸기'}`
            : (r.name || '공간');
        ov.querySelector('#dpRoomMeta').textContent = roomMetaText(r);
        const qIn = ov.querySelector('#dpQuery');
        if (qIn && qIn.value !== dp.query) qIn.value = dp.query;
        const sSel = ov.querySelector('#dpSort');
        if (sSel) sSel.value = dp.sort;
        const labBtn = ov.querySelector('#dpLabBtn');
        if (labBtn) labBtn.classList.toggle('on', !!dp.showLab);
        renderSide(ov);
        renderChips(ov);
        renderGrid(ov);
    }

    function buildCurtainItem(r, kind, chosen, idx, prev) {
        const isBlind = kind === 'blind';
        const sz = (typeof cz.roomSize === 'function') ? cz.roomSize(r) : null;
        const W = (prev && Number(prev.width)) || (sz && Number(sz.w)) || Number(r.width) || 300;
        const H = (prev && Number(prev.height)) || (sz && Number(sz.h)) || Number(r.height) || 230;
        const installType = (prev && prev.installType) || (isBlind ? 'none' : 'rail');
        const hwPrice = (prev && prev.hwPrice != null)
            ? prev.hwPrice
            : (isBlind ? 0 : (typeof hwPriceOf === 'function' ? hwPriceOf(installType) : 0));
        const cObj = {
            id: (r.id * 100) + (idx + 1),
            label: `${r.name} ${KIND_KO[kind] || '원단'}`,
            presetType: kind,
            width: W,
            height: H,
            pleat: (prev && prev.pleat) || (isBlind ? '1.0' : '2.0'),
            pleatType: (prev && prev.pleatType) || (isBlind ? '민자' : '나비주름'),
            bookFilter: 'ALL',
            fabricId: chosen.fabricId,
            colorName: chosen.color || '',
            seatKey: null,
            baseFabricId: chosen.fabricId,
            baseColorName: chosen.color || '',
            custPicked: true,
            pickVia: 'direct',
            installType,
            floorGap: (prev && prev.floorGap) || 0,
            hwName: (prev && prev.hwName) || (isBlind ? '블라인드 일체형' : '기본 레일'),
            hwPrice,
            shapeFee: isBlind ? 0 : ((prev && prev.shapeFee) ? 1 : 0),
            leadBand: isBlind ? false : !!(prev && prev.leadBand),
            hotelFit: isBlind ? false : !!(prev && prev.hotelFit),
            pok: (!isBlind && prev && prev.pok > 0) ? prev.pok : undefined,
            pokW: (!isBlind && prev && prev.pok > 0) ? (Number(prev.pokW) || 0) : undefined,
            openDir: (!isBlind && prev && (prev.openDir === 'left' || prev.openDir === 'right')) ? prev.openDir : undefined,
            woodRibbon: isBlind && !!(prev && prev.woodRibbon),
            wood35: isBlind && !!(prev && prev.wood35),
            woodRound: isBlind && !!(prev && prev.woodRound),
            oneCord: isBlind && !!(prev && prev.oneCord),
            panes: isBlind ? ((prev && prev.panes) ? JSON.parse(JSON.stringify(prev.panes)) : (r.panes ? JSON.parse(JSON.stringify(r.panes)) : undefined)) : undefined
        };
        cObj.rates = (prev && prev.rates)
            ? JSON.parse(JSON.stringify(prev.rates))
            : (typeof optionRatesNow === 'function' ? optionRatesNow(cObj.installType) : undefined);
        if (typeof cz.calculateV1ItemPrice === 'function') cObj.calc = cz.calculateV1ItemPrice(cObj);
        return cObj;
    }

    function normCompCode(c) {      // 500번: room3d 구성(drape/sheer/blind) ↔ 앱 구성(drape_only/sheer_only/blind_only) 정규화
        if (c === 'drape') return 'drape_only';
        if (c === 'sheer') return 'sheer_only';
        if (c === 'blind') return 'blind_only';
        return COMP_SLOTS[c] ? c : 'double';
    }

    function applyDirectItemsToRoom(r, rawComp, rawItems) {      // 500번: 입체 방 확정 · 바로 고르기 공용 — 구성과 원단을 품목/견적에 반영(기존 옵션 보존)
        if (!r || !rawItems) return false;
        const comp = normCompCode(rawComp);
        const slots = COMP_SLOTS[comp] || ['drape'];
        const chosenKinds = slots.filter(k => rawItems[k] && rawItems[k].fabricId);
        if (!chosenKinds.length) return false;

        const prevByKind = {};
        (r.curtains || []).forEach(c => { if (c && c.presetType) prevByKind[c.presetType] = c; });

        const nextCurtains = chosenKinds.map((k, i) => {
            const src = rawItems[k];
            const chosen = { fabricId: src.fabricId, color: src.color != null ? src.color : (src.colorName || '') };
            return buildCurtainItem(r, k, chosen, i, prevByKind[k] || null);
        });
        r.curtains = nextCurtains;
        r.subtotal = nextCurtains.reduce((s, c) => s + ((c.calc && (c.calc.curtainSubtotal || c.calc.sellingPrice)) || 0), 0);
        r.isConfigured = true;
        r.compOk = true;
        r.planComp = comp;
        r.planPicked = true;
        r.altBuilding = false;
        r.pickVia = 'direct';
        return true;
    }

    function applyDirectPick(open3d) {
        if (!dp) return;
        const r = roomById(dp.roomId);
        if (!r) { closeDirectPick(); return; }
        if (!applyDirectItemsToRoom(r, dp.comp, dp.items)) return;

        if (typeof cz.syncRoomModelAndSave === 'function') cz.syncRoomModelAndSave(r);
        if (typeof cz.syncToV1MasterRooms === 'function') cz.syncToV1MasterRooms();
        if (typeof saveDraftTick === 'function') saveDraftTick();

        const targetId = r.id;
        const targetName = r.name || '공간';
        cz.state.activeSpaceId = targetId;
        cz.state.justFilledRoomId = targetId;
        closeDirectPick();

        if (cz.state.step !== '1-Space') cz.goToStep('1-Space', false);
        else cz.render();

        if (open3d && window.concierge && typeof window.concierge.openRoom3D === 'function') {
            setTimeout(() => window.concierge.openRoom3D(targetId), 40);
        } else if (typeof cz.spaceToast === 'function') {
            cz.spaceToast(`${targetName}에 고른 원단을 넣었습니다`);
        }
    }

    function ensureOverlay() {
        let ov = document.getElementById('directPickOverlay');
        if (ov) return ov;
        ov = document.createElement('div');
        ov.id = 'directPickOverlay';
        ov.className = 'dp-overlay';
        ov.hidden = true;
        ov.innerHTML = ''
            + '<aside class="dp-side">'
            +   '<div class="dp-top">'
            +     '<button type="button" class="dp-back" data-dp-act="close">← <span id="dpBackName">공간</span></button>'
            +     '<div class="dp-room-h">'
            +       '<h2 class="dp-room-nm font-serif-kr" id="dpRoomName">공간</h2>'
            +       '<div class="dp-room-meta num" id="dpRoomMeta"></div>'
            +     '</div>'
            +     '<div>'
            +       '<div class="dp-sec-lbl"><span>1. 구성</span></div>'
            +       '<div class="dp-comp-grid" id="dpCompGrid"></div>'
            +     '</div>'
            +     '<div>'
            +       '<div class="dp-sec-lbl"><span>2. 고른 원단</span><span>눌러서 채우기</span></div>'
            +       '<div class="dp-slots" id="dpSlots"></div>'
            +     '</div>'
            +   '</div>'
            +   '<div class="dp-foot">'
            +     '<button type="button" class="dp-primary font-serif-kr" id="dpDoneRoom3d" data-dp-act="apply3d"><span>입체 방에서 확인하기</span><span>→</span></button>'
            +     '<div class="dp-foot-links">'
            +       '<button type="button" class="dp-link" id="dpDoneSpace" data-dp-act="apply">저장하고 공간 화면으로</button>'
            +       '<button type="button" class="dp-link" data-dp-act="recommend">추천으로 찾기</button>'
            +     '</div>'
            +   '</div>'
            + '</aside>'
            + '<main class="dp-main">'
            +   '<div class="dp-search-bar">'
            +     '<div class="dp-search-wrap">'
            +       '<span class="dp-search-ico" aria-hidden="true">⌕</span>'
            +       '<input type="text" class="dp-search-in" id="dpQuery" autocomplete="off" placeholder="리담 코드(C008-1) · 책자 자리(가 12) · 색 이름으로 찾기">'
            +       '<button type="button" class="dp-search-x" id="dpQueryClear" data-dp-act="clearq" hidden aria-label="검색어 지우기">×</button>'
            +     '</div>'
            +     '<button type="button" class="dp-lab-toggle num" id="dpLabBtn" data-dp-act="lab">L·a·b 색 값</button>'
            +   '</div>'
            +   '<div class="dp-filter-row">'
            +     '<div class="dp-chips" id="dpChips"></div>'
            +     '<div class="dp-sort-wrap">'
            +       '<span class="dp-count num" id="dpCount">0개</span>'
            +       '<select class="dp-sort" id="dpSort" aria-label="정렬">'
            +         '<option value="fit">우리 집 어울림 순</option>'
            +         '<option value="shelf">책자 순서</option>'
            +         '<option value="light">밝은 순</option>'
            +         '<option value="dark">진한 순</option>'
            +       '</select>'
            +     '</div>'
            +   '</div>'
            +   '<div class="dp-grid" id="dpGrid"></div>'
            +   '<div class="dp-main-foot" id="dpMainFoot" hidden>'
            +     '<div class="dp-foot-summary" id="dpFootSummary"></div>'
            +     '<button type="button" class="dp-primary font-serif-kr" id="dpLiveApply" data-dp-act="applyLive"><span id="dpLiveApplyTxt">입체 방에 바로 걸기</span><span>→</span></button>'
            +   '</div>'
            + '</main>';

        ov.addEventListener('click', ev => {
            if (!dp) return;
            const el = ev.target.closest('[data-dp-act],[data-dp-comp],[data-dp-slot],[data-dp-clr],[data-dp-flt],[data-dp-pick]');
            if (!el) return;
            if (el.dataset.dpClr) {
                ev.stopPropagation();
                const sk = el.dataset.dpClr;
                delete dp.items[sk];
                dp.activeSlot = sk;
                renderSide(ov);
                renderChips(ov);
                renderGrid(ov);
                return;
            }
            if (el.dataset.dpComp) {
                dp.comp = el.dataset.dpComp;
                const slots = COMP_SLOTS[dp.comp] || ['drape'];
                if (!slots.includes(dp.activeSlot)) dp.activeSlot = slots[0];
                dp.filters.clear();
                renderSide(ov);
                renderChips(ov);
                renderGrid(ov);
                return;
            }
            if (el.dataset.dpSlot) {
                dp.activeSlot = el.dataset.dpSlot;
                dp.filters.clear();
                renderSide(ov);
                renderChips(ov);
                renderGrid(ov);
                return;
            }
            if (el.dataset.dpFlt) {
                const fk = el.dataset.dpFlt;
                if (dp.filters.has(fk)) dp.filters.delete(fk); else dp.filters.add(fk);
                renderChips(ov);
                renderGrid(ov);
                return;
            }
            if (el.dataset.dpPick) {
                const chosen = dp.catalog.find(x => x.key === el.dataset.dpPick);
                if (!chosen) return;
                dp.items[dp.activeSlot] = chosen;
                const slots = COMP_SLOTS[dp.comp] || ['drape'];
                const nextEmpty = slots.find(k => !dp.items[k]);
                if (nextEmpty) {
                    dp.activeSlot = nextEmpty;
                    dp.filters.clear();
                    renderChips(ov);
                }
                renderSide(ov);
                renderGrid(ov);
                return;
            }
            const act = el.dataset.dpAct;
            if (act === 'close') { closeDirectPick(); return; }
            if (act === 'clearq') {
                dp.query = '';
                const qi = ov.querySelector('#dpQuery');
                if (qi) { qi.value = ''; qi.focus(); }
                renderGrid(ov);
                return;
            }
            if (act === 'lab') {
                dp.showLab = !dp.showLab;
                const lb = ov.querySelector('#dpLabBtn');
                if (lb) lb.classList.toggle('on', dp.showLab);
                renderGrid(ov);
                return;
            }
            if (act === 'reset') {
                dp.query = '';
                dp.filters.clear();
                const qi = ov.querySelector('#dpQuery');
                if (qi) qi.value = '';
                renderChips(ov);
                renderGrid(ov);
                return;
            }
            if (act === 'applyLive') {      // 500번: 입체 방 닫지 않고 바로 걸기 · 비교 안 추가
                if (!dp || !dp.live3d) return;
                const slots = COMP_SLOTS[dp.comp] || ['drape'];
                if (!slots.some(k => !!dp.items[k])) return;
                const cb = dp.live3d.onApply;
                const payload = {
                    comp: dp.comp,
                    activeSlot: dp.activeSlot,
                    items: {
                        drape: dp.items.drape ? { fabricId: dp.items.drape.fabricId, colorName: dp.items.drape.color || '' } : null,
                        sheer: dp.items.sheer ? { fabricId: dp.items.sheer.fabricId, colorName: dp.items.sheer.color || '' } : null,
                        blind: dp.items.blind ? { fabricId: dp.items.blind.fabricId, colorName: dp.items.blind.color || '' } : null
                    }
                };
                closeDirectPick();
                if (typeof cb === 'function') cb(payload);
                return;
            }
            if (act === 'apply3d') { applyDirectPick(true); return; }
            if (act === 'apply') { applyDirectPick(false); return; }
            if (act === 'recommend') {
                const rid = dp.roomId;
                closeDirectPick();
                if (window.concierge && typeof window.concierge.startRecommendFor === 'function') {
                    window.concierge.startRecommendFor(rid);
                }
            }
        });

        ov.addEventListener('input', ev => {
            if (!dp || ev.target.id !== 'dpQuery') return;
            dp.query = ev.target.value || '';
            renderGrid(ov);
        });
        ov.addEventListener('change', ev => {
            if (!dp || ev.target.id !== 'dpSort') return;
            dp.sort = ev.target.value || 'fit';
            renderGrid(ov);
        });

        document.body.appendChild(ov);
        return ov;
    }

    function openDirectPick(roomId, focusSlot, fromFlow) {
        const r = roomById(roomId != null ? roomId : cz.state.activeSpaceId);
        if (!r) return;
        const catalog = buildCatalog(r);
        const curComp = (typeof cz.roomComp === 'function' ? cz.roomComp(r) : null) || r.planComp || 'double';
        const comp = COMP_SLOTS[curComp] ? curComp : 'double';
        const items = {};
        (r.curtains || []).forEach(c => {
            if (!c || !c.presetType || !c.fabricId) return;
            const found = catalog.find(e => e.cat === c.presetType && e.fabricId === c.fabricId && e.color === (c.colorName || ''))
                || catalog.find(e => e.cat === c.presetType && e.fabricId === c.fabricId);
            if (found) items[c.presetType] = found;
        });
        const slots = COMP_SLOTS[comp];
        const activeSlot = (focusSlot && slots.includes(focusSlot)) ? focusSlot : (slots.find(k => !items[k]) || slots[0]);

        dp = {
            roomId: r.id,
            fromFlow: !!fromFlow,
            comp,
            activeSlot,
            items,
            query: '',
            filters: new Set(),
            sort: 'fit',
            showLab: false,
            catalog
        };

        const ov = ensureOverlay();
        ov.hidden = false;
        renderAll();
    }

    function openDirectPickFromFlow() {
        const rid = cz.state.editingRoomId || cz.state.activeSpaceId;
        const curItem = (cz.state.pendingItemQueue && cz.state.pendingItemQueue[cz.state.currentItemIndex]) || null;
        const focus = curItem && curItem.presetType ? curItem.presetType : null;
        openDirectPick(rid, focus, true);
    }

    function openDirectPickFor3D(opts) {      // 500번(결정 #791 2-1): 입체 방을 닫지 않고 그 위에서 원단 교체 · 비교 안 추가
        if (!opts) return;
        const r = roomById(opts.roomId != null ? opts.roomId : cz.state.activeSpaceId);
        if (!r) return;
        const catalog = buildCatalog(r);
        const comp = normCompCode(opts.comp || 'double');
        const items = {};
        const srcItems = opts.items || {};
        ['drape', 'sheer', 'blind'].forEach(k => {
            const ref = srcItems[k];
            if (!ref || !ref.fabricId) return;
            const col = ref.colorName != null ? ref.colorName : (ref.color || '');
            const found = catalog.find(e => e.cat === k && e.fabricId === ref.fabricId && e.color === col)
                || catalog.find(e => e.cat === k && e.fabricId === ref.fabricId);
            if (found) items[k] = found;
        });
        const slots = COMP_SLOTS[comp] || ['drape'];
        const focusSlot = opts.focusSlot;
        const activeSlot = (focusSlot && slots.includes(focusSlot)) ? focusSlot : (slots.find(k => !items[k]) || slots[0]);

        dp = {
            roomId: r.id,
            fromFlow: false,
            live3d: {
                mode: opts.mode === 'add' ? 'add' : 'replace',
                candNo: Number(opts.candNo) || 1,
                onApply: opts.onApply
            },
            comp,
            activeSlot,
            items,
            query: '',
            filters: new Set(),
            sort: 'fit',
            showLab: false,
            catalog
        };

        const ov = ensureOverlay();
        ov.hidden = false;
        renderAll();
    }

    function closeDirectPick() {
        const ov = document.getElementById('directPickOverlay');
        if (ov) { ov.hidden = true; ov.classList.remove('is-3d'); }
        dp = null;
    }

    cz.applyDirectItemsToRoom = applyDirectItemsToRoom;
    if (window.concierge) {
        window.concierge.openDirectPick = openDirectPick;
        window.concierge.openDirectPickFromFlow = openDirectPickFromFlow;
        window.concierge.openDirectPickFor3D = openDirectPickFor3D;
        window.concierge.closeDirectPick = closeDirectPick;
    }
})();
