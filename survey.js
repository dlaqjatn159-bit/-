(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['survey.js']='20261535';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// survey.js — 직원 화면 상담란(설문, 115~116번): 우리 집 취향·공간별 생활 답·견적란 자동 채움·세 방향 바꾸기 (130-2에서 app.js에서 떼어 냄)

// ==============================================================
// 직원 화면: 상담란 (설문 형식, 115번)
// ==============================================================

// 우리 집 취향 (집에 한 번). 답하기 전에는 비어 있음(null) — 쌓이는 자료에서 "안 물음"과 "고름"을 가르기 위해 (115번 고침)
function emptyHouseTaste() { return { pres: null, tex: null, sheer: null, floor: null, view: null, dirView: null, mainDir: null, sash: null }; }      // 384번 · 386번: 집 층수 · 대표 창밖 · 향별 창밖 · 주 향 · 샷시 기억
var houseTaste = emptyHouseTaste();
//  pres: 'calm' (넓어 보이게요) | 'weight' (차분하게요) | 'point' (포인트 있게요) (394번)
//  tex: 'smooth' (매끈한) | 'texture' (짜임이 보이는) | 'fluffy' (도톰한 — 318번)
//  sheer: 'smooth' (매끈하게) | 'texture' (짜임이 보이게) | 'linen' (린넨으로, 191번) | 'unknown' (잘 모르겠어요)
function migrateSurveyRoom(r) {
    if (!r) return r;
    if (r.blockLight && !r.lightBlock) r.lightBlock = { allow: 'light', mid: 'soft', dark: 'dark' }[r.blockLight] || null;
    if (r.privacy === 'ok') r.privacy = 'open'; else if (r.privacy === 'mid') r.privacy = 'some';
    const lv = { strong: 'high', mid: 'mid', low: 'low' }[r.sunlight];
    if (lv) { r.lightLevel = lv; r.sunlight = 'south'; }
    if (r.pointTech && typeof normPointTech === 'function') r.pointTech = normPointTech(r.pointTech);      // 394번: 옛 포인트 기법 키 변환
    if (r.altLine && r.altLine.pointTech && typeof normPointTech === 'function') r.altLine.pointTech = normPointTech(r.altLine.pointTech);      // 394번: 둘째 줄 후보도 변환
    delete r.blockLight; delete r.curtainConfig;
    ['wallMaterial', 'wallSheen', 'wallPatternStrength', 'floorMaterial', 'floorSheen', 'floorPatternStrength'].forEach(k => delete r[k]);
    return r;
}

function syncCustNameFromSurvey(val) {
    const v = (val || '').trim();
    const cust = document.getElementById('custName'); if (cust) cust.value = v;
    const exp = document.getElementById('expressCustName'); if (exp) exp.value = v;
    renderSideCust();
    saveDraftTick();
}
function syncCustPhoneFromSurvey(val) {
    const v = formatPhone(val || '');
    const phone = document.getElementById('surveyCustPhone'); if (phone) phone.value = v;
    const cust = document.getElementById('custPhone'); if (cust) cust.value = v;
    const exp = document.getElementById('expressCustPhone'); if (exp) exp.value = v;
    saveDraftTick();
}

const CHANGE_REASONS = ['색', '결', '빛', '가격', '손님 요청'];

function defaultSurveyDir(room) {
    if (room && room.linkDir) return room.linkDir;
    const mc = room && room.measuredColor;
    if (mc) {
        const hasW = !!(mc.wall && typeof mc.wall.L === 'number');
        const hasF = !!(mc.floor && typeof mc.floor.L === 'number');
        if (hasW && hasF) return 'bridge';
        if (hasW) return 'wall';
        if (hasF) return 'floor';
    }
    return 'bridge';
}

// 225번 (11-12 사장님): 집 안 어느 공간·줄에서든 커튼에 린넨·결 있는 느낌을 골랐나 (123번부터 결 답이 공간·줄마다라 집 취향만으로는 모름)
function houseLinenWant() {
    const ht = (typeof houseTaste !== 'undefined' && houseTaste) || {};
    if (ht.sheer === 'linen' || ht.sheer === 'texture' || ht.tex === 'texture') return true;
    const list = (typeof rooms !== 'undefined' && Array.isArray(rooms)) ? rooms : [];
    return list.some(r => [r].concat(Array.isArray(r && r.curtains) ? r.curtains : []).some(x => x && (x.sheerFeel === 'linen' || x.sheerFeel === 'textured' || (x.ownTaste && x.ownTex === 'texture'))));
}

// 상담란 답(집 취향 + 공간별 답)을 점수 엔진용 공간 객체로 합침 (116번 — fake-guest 등에는 영향 없음)
function roomWithSurveyTaste(room, dirOverride) {
    if (!room) return room;
    const out = Object.assign({}, room);
    const mc = out.measuredColor;
    if (mc && mc.wall && mc.wall.tone && !out.wallTone) out.wallTone = mc.wall.tone;
    if (mc && mc.floor && mc.floor.tone && !out.floorTone) out.floorTone = mc.floor.tone;
    const pres = (room.ownTaste && room.ownPres) ? room.ownPres : houseTaste.pres;
    const tex = (room.ownTaste && room.ownTex) ? room.ownTex : houseTaste.tex;
    const sheer = houseTaste.sheer;
    const baseDir = defaultSurveyDir(room);
    if (dirOverride) {
        out.colorStrength = 'harmony';
        out.colorAccent = null;
        out.linkDir = dirOverride;
    } else if (pres === 'calm') {
        out.colorStrength = 'harmony';
        out.colorAccent = null;
        out.linkDir = baseDir;
    } else if (pres === 'weight') {
        out.colorStrength = 'point';
        out.colorAccent = 'value';
        out.linkDir = baseDir;
    } else if (pres === 'point') {
        out.colorStrength = 'point';
        out.colorAccent = (typeof normPointTech === 'function' ? normPointTech(room.pointTech) : room.pointTech) || 'point';      // 120·394번: 새 포인트 4축(없으면 맡김)
        out.linkDir = baseDir;
    } else if (!out.linkDir && mc) {
        out.linkDir = baseDir;
    }
    if (tex) {
        out.drapeFeel = { smooth: 'smooth', texture: 'natural', fluffy: 'cozy' }[tex] || tex;
    }
    out.linenHouse = houseLinenWant();      // 225번: 집 커튼 취향(린넨·결 있는)을 블라인드가 따라감
    if (sheer && !room.sheerFeel) {      // 123번: 공간마다 고른 속지 결이 먼저
        out.sheerFeel = { smooth: 'smooth', texture: 'textured', thick: 'cozy', linen: 'linen', unknown: 'any' }[sheer] || sheer;      // 191번: 린넨
    }
    return out;
}

function curtainCategoryOf(c) {
    if (!c) return '겉지';
    if (c.presetType === 'blind') return '블라인드';
    if (c.presetType === 'sheer') return '속지';
    if (c.presetType === 'drape' || c.presetType === 'panel') return '겉지';
    const fab = FABRIC_DB.find(f => f.id === c.fabricId);
    if (fab && (fab.calcType === 'hebe' || fab.categoryType === '블라인드')) return '블라인드';
    if (fab && fab.categoryType === '속지') return '속지';
    return '겉지';
}

// 커튼 한 줄의 1등 원단 + 1등 색 계산 (dirOverride가 있으면 그 방향 기준, 116번)
function bestForCurtain(room, c, dirOverride) {
    if (!room || !c || typeof bestColorFor !== 'function') return null;
    const targetCategory = curtainCategoryOf(c);
    const r = roomWithSurveyTaste(room, dirOverride);
    let pool = [];
    if (window.concierge && typeof window.concierge.categoryPool === 'function') {
        pool = window.concierge.categoryPool(targetCategory);
    }
    if (!pool || !pool.length) {
        pool = FABRIC_DB.filter(f => !isCustomerHidden(f) && (f.categoryType === targetCategory || (targetCategory === '블라인드' && f.calcType === 'hebe')));
        if (!pool.length) pool = FABRIC_DB.filter(f => f.categoryType === targetCategory || (targetCategory === '블라인드' && f.calcType === 'hebe'));
    }
    if (typeof blindKindPool === 'function') pool = blindKindPool(pool, r, targetCategory);      // 173번: 고른 블라인드 종류만
    if (!pool || !pool.length) return null;
    const fits = f => (typeof colorPlanFits === 'function') ? colorPlanFits(f, r, targetCategory) : true;
    const ranked = pool.map(f => ({ f, fit: fits(f), best: bestColorFor(f, r, targetCategory) }));
    ranked.sort((a, b) => ((b.fit ? 1 : 0) - (a.fit ? 1 : 0)) || (b.best.score - a.best.score)
        || ((isManualTagged(b.f) ? 1 : 0) - (isManualTagged(a.f) ? 1 : 0)));
    const top = (typeof darkFirst === 'function' ? darkFirst(ranked, r, targetCategory) : ranked)[0];      // 181번
    if (!top || !top.f) return null;
    const colorName = top.best.color || (top.best.ranked[0] && top.best.ranked[0].name) || '';
    return {
        fabric: top.f,
        fabricId: top.f.id,
        colorName: colorName,
        dir: dirOverride || r.linkDir || defaultSurveyDir(room),
        score: top.best.score
    };
}

// 설문 답이나 방 색이 바뀔 때 커튼 줄에 1등 원단·색 자동 채움 (사장님이 바꾼 줄·손님이 고객 화면에서 고른 줄은 건드리지 않음, 116번)
function autoFillSurveyPicks(onlyRoomId) {
    const list = onlyRoomId ? rooms.filter(r => r.id === onlyRoomId) : rooms;
    list.forEach(room => {
        (room.curtains || []).forEach(c => {
            const best = bestForCurtain(room, c);
            if (!best) return;
            c.aiPick = { fabricId: best.fabricId, colorName: best.colorName || '', dir: best.dir };
            if (!c.staffPicked && !c.custPicked) {
                c.fabricId = best.fabricId;
                c.colorName = best.colorName || '';
                c.pickDir = best.dir;
                if (best.fabric && best.fabric.calcType === 'hebe') c.hotelFit = false;
                if (c.bookFilter && c.bookFilter !== 'ALL' && best.fabric && best.fabric.book !== c.bookFilter) c.bookFilter = 'ALL';
            }
        });
    });
}

function pickCurtainDir(roomId, curtainId, dir) {
    const room = rooms.find(r => r.id === roomId);
    const c = room && (room.curtains || []).find(x => x.id === curtainId);
    if (!room || !c) return;
    if (!c.aiPick) {
        const def = bestForCurtain(room, c);
        if (def) c.aiPick = { fabricId: def.fabricId, colorName: def.colorName || '', dir: def.dir };
    }
    const cand = bestForCurtain(room, c, dir);
    if (!cand) return;
    c.fabricId = cand.fabricId;
    c.colorName = cand.colorName || '';
    c.pickDir = dir;
    delete c.toneStep; delete c.baseFabricId; delete c.baseColorName;
    if (cand.fabric && cand.fabric.calcType === 'hebe') c.hotelFit = false;
    if (c.bookFilter && c.bookFilter !== 'ALL' && cand.fabric && cand.fabric.book !== c.bookFilter) c.bookFilter = 'ALL';
    const aiDir = (c.aiPick && c.aiPick.dir) || defaultSurveyDir(room);
    c.custPicked = false;      // 직원이 바꾸면 손님 표시는 내림 (116번)
    if (c.aiPick && c.fabricId === c.aiPick.fabricId && (c.colorName || '') === (c.aiPick.colorName || '') && dir === aiDir) {
        c.staffPicked = false;
        c.staffPick = null;
        c.changeReason = null;
    } else {
        c.staffPicked = true;
        c.staffPick = { fabricId: c.fabricId, colorName: c.colorName || '', dir };
    }
    renderRooms();
    calculateAll();
    saveDraftTick();
}

function setCurtainChangeReason(roomId, curtainId, reason) {
    const room = rooms.find(r => r.id === roomId);
    const c = room && (room.curtains || []).find(x => x.id === curtainId);
    if (!c) return;
    c.changeReason = c.changeReason === reason ? null : reason;
    renderRooms();
    saveDraftTick();
}

function resetCurtainToSurvey(roomId, curtainId) {
    const room = rooms.find(r => r.id === roomId);
    const c = room && (room.curtains || []).find(x => x.id === curtainId);
    if (!room || !c) return;
    c.staffPicked = false;
    c.custPicked = false;
    c.staffPick = null;
    c.changeReason = null;
    delete c.toneStep; delete c.baseFabricId; delete c.baseColorName;
    const best = bestForCurtain(room, c);
    if (best) {
        c.aiPick = { fabricId: best.fabricId, colorName: best.colorName || '', dir: best.dir };
        c.fabricId = best.fabricId;
        c.colorName = best.colorName || '';
        c.pickDir = best.dir;
    } else if (c.aiPick) {
        c.fabricId = c.aiPick.fabricId;
        c.colorName = c.aiPick.colorName || '';
        c.pickDir = c.aiPick.dir || defaultSurveyDir(room);
    }
    renderRooms();
    calculateAll();
    saveDraftTick();
}

function curtainFeatureMeta(curFab, c) {
    if (!curFab) return '';
    const cat = curtainCategoryOf(c);
    const parts = [];
    if (cat === '블라인드') {
        const k = typeof blindKind === 'function' ? blindKind(curFab) : null;
        const bl = typeof blindLight === 'function' ? blindLight(curFab) : null;
        if (k && BLIND_KIND_LABELS[k]) parts.push(BLIND_KIND_LABELS[k]);
        if (bl && BLIND_LIGHT_LABELS[bl]) parts.push(BLIND_LIGHT_LABELS[bl]);
    } else if (cat === '속지') {
        if (curFab.texture && TEXTURE_LABELS[curFab.texture]) parts.push(TEXTURE_LABELS[curFab.texture]);
        if (curFab.density && DENSITY_LABELS[curFab.density]) parts.push(DENSITY_LABELS[curFab.density]);
    } else {
        if (curFab.texture && TEXTURE_LABELS[curFab.texture]) parts.push(TEXTURE_LABELS[curFab.texture]);
        const bo = typeof blackoutLevel === 'function' ? blackoutLevel(curFab) : null;
        if (bo && BLACKOUT_LABELS[bo]) parts.push(BLACKOUT_LABELS[bo]);
    }
    const mat = typeof materialOf === 'function' ? materialOf(curFab) : null;
    if (mat && (mat === 'linen' || mat === 'linenlook') && MATERIAL_LABELS[mat] && !parts.includes(MATERIAL_LABELS[mat])) {
        parts.push(MATERIAL_LABELS[mat]);
    }
    return parts.join(' · ') || curFab.categoryType || '';
}

// 501번(결정 #735): 사장님 전용 추천 진단 — 손님 화면에는 절대 띄우지 않고 직원 화면(상담란 · 견적란)에서만 확인
const STAFF_DIAG_AXIS_KO = { deep: '깊이 있는 짙은 색', muted: '차분한 색감', temp: '분위기를 바꾸는 색', vivid: '또렷한 취향 색' };
const STAFF_DIAG_BO_KO = { full: '완전 암막', life: '생활 암막', mid: '반쯤 가림', none: '채광' };
const STAFF_DIAG_DENS_KO = { light: '많이 비침', medium: '은은한 비침', day: '낮 가림', heavy: '중지' };
const STAFF_DIAG_BK_KO = { combi: '콤비', roll: '롤스크린', wood: '우드', alu: '알루미늄', print: '프린트' };

function diagnoseCurtainPick(room, c) {
    if (!room || !c || !c.fabricId) return null;
    if (typeof sampleBlindFabric === 'function' && sampleBlindFabric(c.fabricId)) return null;
    const f = (typeof Pricing !== 'undefined' && Pricing.pickFabric) ? Pricing.pickFabric(FABRIC_DB, c.fabricId) : FABRIC_DB.find(x => x.id === c.fabricId);
    if (!f) return null;

    const cat = curtainCategoryOf(c);
    const kind = cat === '속지' ? 'sheer' : (cat === '블라인드' ? 'blind' : 'drape');
    const lab = (typeof whyFabricColor === 'function') ? whyFabricColor(c.fabricId, c.colorName) : null;
    const hasLab = !!(lab && typeof lab.L === 'number' && typeof lab.a === 'number' && typeof lab.b === 'number');
    const mc = room.measuredColor || {};
    const okLab = o => !!(o && typeof o.L === 'number' && typeof o.a === 'number' && typeof o.b === 'number');
    const hasW = okLab(mc.wall), hasF = okLab(mc.floor);
    const deFn = (a, b) => (typeof RedamColor !== 'undefined' && RedamColor.de2000)
        ? RedamColor.de2000(a, b) : Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
    const ht = (typeof houseTaste === 'object' && houseTaste) || {};
    const effPres = (room.ownTaste && room.ownPres) ? room.ownPres : (ht.pres || null);

    const lines = [];
    let sev = 0;      // 0: ok(잘 맞음) · 1: note(참고할 점) · 2: warn(조건과 다름)
    const add = (lv, tag, text) => {
        if (!text) return;
        const lvN = lv === 'warn' ? 2 : (lv === 'note' ? 1 : 0);
        if (lvN > sev) sev = lvN;
        lines.push({ lv, tag, text });
    };

    // ① 가구 색 연결 확인
    let linkedFur = null;
    if (hasLab && Array.isArray(mc.furniture) && mc.furniture.length) {
        const cC = Math.hypot(lab.a, lab.b), cH = (Math.atan2(lab.b, lab.a) * 180 / Math.PI + 360) % 360;
        let bd = Infinity;
        mc.furniture.forEach(fu => {
            if (!fu || fu.stay === false || !okLab(fu)) return;
            const de = deFn(fu, lab);
            const fC = Math.hypot(fu.a, fu.b), fH = (Math.atan2(fu.b, fu.a) * 180 / Math.PI + 360) % 360;
            const dh0 = Math.abs(cH - fH) % 360, dh = dh0 > 180 ? 360 - dh0 : dh0;
            if ((de <= 18 || (cC >= 6 && fC >= 6 && dh <= 40)) && de < bd) { bd = de; linkedFur = fu; }
        });
    }

    // ② 색 조화 진단 (colorFirstSeat 623색 기준 재사용)
    let isPointColor = false;
    if (!hasLab) {
        add('note', '색', '원단 측정 색 값이 없어 색 조화는 실물 대조가 필요합니다.');
    } else if (hasW && hasF && typeof colorFirstSeat === 'function') {
        const seat = colorFirstSeat(mc, lab, room);
        const deW = deFn(lab, mc.wall);
        const dL = lab.L - mc.wall.L;
        if (kind === 'sheer' && lab.L >= 88) {
            add('ok', '색', '밝은 흰 계열 속커튼으로 벽·바닥과 자연스럽게 어울립니다.');
        } else if (seat && seat.feel === 'calm') {
            if (deW < 6) add('ok', '색', `벽과 자연스럽게 이어집니다 (색 차이 ΔE ${deW.toFixed(1)}).`);
            else if (seat.key === 'light') add('ok', '색', `벽·바닥 사이 밝은 톤입니다 (벽 대비 밝기 ${dL >= 0 ? '+' : ''}${Math.round(dL)}).`);
            else if (seat.key === 'mid') add('ok', '색', '벽과 바닥을 자연스럽게 잇는 중간 톤입니다.');
            else if (seat.key === 'deep') add('ok', '색', '바닥 쪽으로 차분하게 맞춘 톤입니다.');
            else add('ok', '색', '벽·바닥과 부딪히지 않는 무난한 중성 톤입니다.');
        } else if (seat && seat.feel === 'weight') {
            if (effPres === 'calm') add('warn', '색', '집 취향(넓어 보이게)보다 많이 짙은 톤 — 다 닫으면 좁아 보일 수 있습니다.');
            else add('ok', '색', '벽보다 짙어 공간이 차분해지는 톤입니다.');
        } else if (seat && seat.feel === 'point') {
            isPointColor = true;
            const axNm = STAFF_DIAG_AXIS_KO[seat.tech] || '포인트 색';
            if (effPres === 'calm') add('note', '색', `포인트 톤(${axNm}) — 넓어 보이게 취향과 달라 말로 분위기 확인이 필요합니다.`);
            else add(linkedFur ? 'ok' : 'note', '색', `포인트 톤(${axNm})${linkedFur ? '' : ' — 쿠션·러그와 색 연결 제안 참고'}.`);
        } else if (seat && seat.feel === 'none') {
            if (seat.key === 'strong') add('warn', '색', `채도가 매우 높은 색(C ${Math.round(Math.hypot(lab.a, lab.b))}) — 큰 창에 다 닫으면 부담될 수 있습니다.`);
            else add('warn', '색', `벽·바닥과 계열이 많이 다릅니다 (벽 대비 ΔE ${deW.toFixed(1)}) — 실물 대조와 소품 색 연결 안내 권장.`);
        }
    } else if (hasW) {
        const deW = deFn(lab, mc.wall), dL = lab.L - mc.wall.L;
        if (deW < 8) add('ok', '색', `벽과 잘 어울리는 톤입니다 (ΔE ${deW.toFixed(1)}).`);
        else if (dL < -22) add('note', '색', `벽보다 많이 짙은 톤입니다 (밝기 차이 ${Math.round(dL)}).`);
        else add('ok', '색', `벽 색 기준 대비가 있는 톤입니다 (ΔE ${deW.toFixed(1)}).`);
    } else {
        add('note', '색', '벽·바닥 색 미측정 — 색 조화는 현장에서 실물 대조가 필요합니다.');
    }
    if (linkedFur) {
        const RC = window.RoomColor || {};
        const fl = (RC.furLabel ? RC.furLabel(linkedFur.n) : linkedFur.n) || '가구';
        add('ok', '가구', `함께 놓인 ${fl}와 색 기운이 이어집니다.`);
    }

    // ③ 빛 가림 · 바깥 시선 · 블라인드 종류 진단 (설문 답이 있을 때만 충돌 표시)
    const dirs = (typeof windowDirOf === 'function') ? windowDirOf(room.windowDir) : [];
    const dirTxt = (typeof windowDirText === 'function') ? windowDirText(dirs) : '';
    const isLiving = room.roomType === '거실' || room.roomType === 'living' || /거실/.test(String(room.name || ''));
    const hasSheer = (room.curtains || []).some(x => x && x.presetType === 'sheer');
    const isSoloSheer = (room.curtains || []).length > 0 && (room.curtains || []).every(x => x && x.presetType === 'sheer');
    if (kind === 'drape') {
        const bo = (typeof blackoutLevel === 'function') ? blackoutLevel(f) : null;
        const boKo = STAFF_DIAG_BO_KO[bo] || '';
        if (room.lightBlock === 'dark' && bo && bo !== 'full') {
            add('warn', '빛', `요청(완전히 어둡게)보다 빛이 남습니다 (현재: ${boKo}).`);
        } else if (room.lightBlock === 'light' && bo === 'full') {
            add('note', '빛', '요청(빛 들어와도 괜찮음)보다 빛 가림이 강한 완전 암막입니다.');
        } else if (boKo) {
            add('ok', '빛', `${boKo}${dirTxt ? ` · ${dirTxt}향 창` : ''}${!room.lightBlock ? ' (설문 미입력)' : ' · 조건 일치'}.`);
        }
    } else if (kind === 'sheer') {
        const dens = f.density || null;
        const densKo = STAFF_DIAG_DENS_KO[dens] || '';
        if (room.privacy === 'high' && (dens === 'light' || dens === 'medium')) {
            add('warn', '시선', `요청(시선 많이 신경 쓰임)보다 비침이 큽니다 (현재: ${densKo}).`);
        } else if (room.privacy === 'open' && dens === 'heavy') {
            add('note', '시선', '요청(시선 괜찮음)보다 비침이 적은 중지 원단입니다.');
        } else if (densKo) {
            add('ok', '시선', `${densKo}${!room.privacy ? ' (설문 미입력)' : ' · 조건 일치'}.`);
        }
        if (isSoloSheer) add('note', '안내', '속커튼 단독 — 밤에 불 켜면 안의 그림자가 비칠 수 있어 말로 안내 필요.');
    } else if (kind === 'blind') {
        const bl = (typeof blindLight === 'function') ? blindLight(f) : null;
        const bk = (typeof blindKind === 'function') ? blindKind(f) : null;
        const bkKo = STAFF_DIAG_BK_KO[bk] || '블라인드';
        if (room.lightBlock === 'dark' && bl !== 'full') {
            add('warn', '빛', `요청(완전히 어둡게)보다 빛이 남습니다 (현재: ${bkKo} 일반).`);
        } else if (room.blindWant && room.blindWant !== 'any' && bk && bk !== room.blindWant && !(bk === 'print' && (room.blindWant === 'combi' || room.blindWant === 'roll'))) {
            add('note', '종류', `요청 블라인드(${STAFF_DIAG_BK_KO[room.blindWant] || room.blindWant})와 다른 ${bkKo}입니다.`);
        } else {
            add('ok', '기능', `${bkKo}${bl === 'full' ? ' 암막' : (bl === 'see' ? ' 투시' : '')}${!room.lightBlock ? ' (설문 미입력)' : ' · 조건 일치'}.`);
        }
    }

    // ④ 현장에서 말로 챙길 주의점 (최대 2개)
    const tips = [];
    const opp = (typeof oppositeRoomOf === 'function' && Array.isArray(rooms)) ? oppositeRoomOf(room, rooms) : '';
    if (opp && kind === 'sheer') tips.push(`맞은편 창(${opp}) 역광으로 낮에 안이 조금 비칠 수 있음`);
    if (opp && kind === 'drape' && typeof blackoutLevel === 'function' && blackoutLevel(f) === 'full') tips.push(`맞은편 창(${opp})도 함께 가려야 완전히 어두움`);
    if (dirs.includes('N') && kind === 'drape' && hasLab && typeof isCoolGray === 'function' && isCoolGray(lab)) tips.push('북향 찬 회색 — 낮에 더 푸르고 짙게 보일 수 있어 창가 실물 대조');
    else if ((kind === 'drape' || kind === 'blind') && hasLab && lab.b < -2) tips.push('찬 계열 — 저녁 노란 조명(3000K) 아래 색 변화 실물 확인');
    if (kind === 'drape' && isLiving && !hasSheer && hasLab && (lab.L < 42 || isPointColor)) tips.push('거실 단독 짙은 겉커튼 — 닫으면 좁아 보일 수 있어 속커튼 병행 제안');
    if (typeof materialOf === 'function' && materialOf(f) === 'linen') tips.push('천연 린넨 — 자연 구김 · 세탁 수축 미리 안내');
    if (kind === 'drape' && typeof blackoutLevel === 'function' && blackoutLevel(f) === 'full') tips.push('완전 암막 — 커튼 옆 · 위 틈 빛샘 안내');
    tips.slice(0, 2).forEach(t => add('note', '말로 안내', t));

    // ⑤ 추천 엔진 1순위 참고 (직원 화면 전용 — 책자·원단명 그대로 표시)
    let alt = null;
    try {
        const top = bestForCurtain(room, c);
        if (top && top.fabricId) {
            const same = top.fabricId === c.fabricId && (top.colorName || '') === (c.colorName || '');
            const topName = (typeof ticketBookNameStaff === 'function')
                ? ticketBookNameStaff({ fabricId: top.fabricId, colorName: top.colorName, presetType: c.presetType })
                : ((top.fabric && top.fabric.name) || '');
            const topHex = (typeof colorFillOf === 'function') ? colorFillOf(top.fabricId, top.colorName) : '#ddd3c2';
            const topLab = (!same && hasLab && typeof whyFabricColor === 'function') ? whyFabricColor(top.fabricId, top.colorName) : null;
            const deAlt = (topLab && okLab(topLab)) ? deFn(lab, topLab) : null;
            alt = { same: same || (deAlt != null && deAlt < 4), exact: same, name: topName, hex: topHex, de: deAlt };
        }
    } catch (_) { alt = null; }

    const level = sev === 2 ? 'warn' : (sev === 1 ? 'note' : 'ok');
    const badge = sev === 2 ? '조건과 다름' : (sev === 1 ? '참고할 점' : '잘 맞음');
    return { level, badge, lines: lines.slice(0, 4), alt, isDirect: c.pickVia === 'direct' || room.pickVia === 'direct' };
}

function staffDiagItemHtml(room, c) {
    const d = diagnoseCurtainPick(room, c);
    if (!d) return '';
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const rows = d.lines.map(l => `<li class="is-${l.lv}"><b>${esc(l.tag)}</b><span>${esc(l.text)}</span></li>`).join('');
    let altHtml = '';
    if (d.alt && d.alt.name) {
        altHtml = d.alt.same
            ? `<div class="staff-diag-alt is-same">추천 1순위(${esc(d.alt.name)})와 ${d.alt.exact ? '같은 원단' : '거의 같은 방향'}입니다.</div>`
            : `<div class="staff-diag-alt"><i style="background:${esc(d.alt.hex)}"></i><span>참고 추천 1순위: <b>${esc(d.alt.name)}</b>${d.alt.de != null ? ` (현재와 ΔE ${d.alt.de.toFixed(1)})` : ''}</span></div>`;
    }
    return `<div class="staff-diag-item is-${d.level}">`
        + `<div class="staff-diag-hd"><span class="staff-diag-badge is-${d.level}">${esc(d.badge)}</span><span class="staff-diag-ttl">사장님 추천 진단${d.isDirect ? ' · 바로 고름' : ''}</span><span class="staff-diag-priv">손님 미노출</span></div>`
        + `<ul class="staff-diag-list">${rows}</ul>${altHtml}</div>`;
}

function surveyRoomDiagHtml(room) {
    const cs = (room && Array.isArray(room.curtains)) ? room.curtains : [];
    if (!cs.length) return '';
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const items = cs.map(c => ({ c, d: diagnoseCurtainPick(room, c) })).filter(x => x.d);
    if (!items.length) return '';
    const worst = items.some(x => x.d.level === 'warn') ? 'warn' : (items.some(x => x.d.level === 'note') ? 'note' : 'ok');
    const worstBadge = worst === 'warn' ? '조건 확인 필요' : (worst === 'note' ? '말로 챙길 점 있음' : '전반적으로 잘 맞음');
    const isDirect = room.pickVia === 'direct' || cs.some(c => c.pickVia === 'direct');
    const body = items.map(({ c, d }) => {
        const fab = (typeof Pricing !== 'undefined' && Pricing.pickFabric) ? Pricing.pickFabric(FABRIC_DB, c.fabricId) : null;
        const fabNm = (typeof ticketBookNameStaff === 'function') ? ticketBookNameStaff(c) : ((fab && fab.name) || c.label || '');
        const rows = d.lines.map(l => `<li class="is-${l.lv}"><b>${esc(l.tag)}</b><span>${esc(l.text)}</span></li>`).join('');
        const altHtml = (d.alt && d.alt.name && !d.alt.same)
            ? `<div class="staff-diag-alt"><i style="background:${esc(d.alt.hex)}"></i><span>참고 1순위: <b>${esc(d.alt.name)}</b>${d.alt.de != null ? ` (ΔE ${d.alt.de.toFixed(1)})` : ''}</span></div>`
            : '';
        return `<div class="staff-diag-sub"><div class="staff-diag-sub-hd"><span class="staff-diag-badge is-${d.level}">${esc(d.badge)}</span><strong>${esc(c.label)}</strong><em>${esc(fabNm)}</em></div><ul class="staff-diag-list">${rows}</ul>${altHtml}</div>`;
    }).join('');
    return `<div class="staff-diag-box is-${worst}">`
        + `<div class="staff-diag-hd"><span class="staff-diag-badge is-${worst}">${esc(worstBadge)}</span><span class="staff-diag-ttl">추천 진단${isDirect ? ' · 원단 바로 고름' : ''}</span><span class="staff-diag-priv">사장님만 봄</span></div>`
        + `${body}</div>`;
}

function curtainPickBarHtml(room, c, curFab) {
    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    if (!c.aiPick) {
        const def = bestForCurtain(room, c);
        if (def) c.aiPick = { fabricId: def.fabricId, colorName: def.colorName || '', dir: def.dir };
    }
    const swHex = (typeof colorFillOf === 'function' && curFab) ? colorFillOf(curFab.id, c.colorName) : '#ddd3c2';
    const suf = (typeof colorSuffix === 'function' && curFab) ? colorSuffix(c.colorName, curFab.id) : (c.colorName ? ' ' + c.colorName : '');
    const dispName = curFab ? `${curFab.name}${suf}` : '원단 미선택';
    const meta = curtainFeatureMeta(curFab, c);
    const mc = room && room.measuredColor;
    const hasW = !!(mc && mc.wall && typeof mc.wall.L === 'number');
    const hasF = !!(mc && mc.floor && typeof mc.floor.L === 'number');
    const availDirs = [];
    if (hasW) availDirs.push(['wall', '벽 쪽']);
    if (hasW && hasF) availDirs.push(['bridge', '벽·바닥 사이']);      // 453번(결정 #742): 손님 화면 더 보기('벽·바닥 사이')와 같은 말
    if (hasF) availDirs.push(['floor', '바닥 쪽']);
    const curDir = c.pickDir || (c.aiPick && c.aiPick.dir) || defaultSurveyDir(room);
    const dirsHtml = availDirs.length ? `<div class="q-dirs">${availDirs.map(([d, lbl]) => {
        const cand = bestForCurtain(room, c, d);
        const cHex = (cand && typeof colorFillOf === 'function') ? colorFillOf(cand.fabricId, cand.colorName) : '#e5dfd5';
        const cTitle = cand && cand.fabric ? `${cand.fabric.name}${colorSuffix(cand.colorName, cand.fabricId)}` : lbl;
        const isOn = curDir === d && (!cand || (cand.fabricId === c.fabricId && (cand.colorName || '') === (c.colorName || '')));
        return `<button type="button" class="q-dir${isOn ? ' on' : ''}" onclick="pickCurtainDir(${room.id}, ${c.id}, '${d}')" title="${esc(lbl + ': ' + cTitle)}"><i style="background:${cHex}"></i><span>${lbl}</span></button>`;
    }).join('')}</div>` : '';

    const whyHtml = c.staffPicked ? `<div class="q-why on">
        <span>바꾼 이유 (선택)</span>
        ${CHANGE_REASONS.map(r => `<button type="button" class="q-why-chip${c.changeReason === r ? ' on' : ''}" onclick="setCurtainChangeReason(${room.id}, ${c.id}, '${r}')">${r}</button>`).join('')}
        <button type="button" class="q-reset" onclick="resetCurtainToSurvey(${room.id}, ${c.id})">설문대로</button>
    </div>` : (c.custPicked ? `<div class="q-why on">
        <span>${c.pickVia === 'direct' ? '바로 고른 원단' : '손님이 고른 원단'}</span>
        <button type="button" class="q-reset" onclick="resetCurtainToSurvey(${room.id}, ${c.id})">설문대로</button>
    </div>` : '');      // 손님이 고른 줄은 자동 채움에서 빠짐 → 설문대로 되돌리는 버튼만 (116·501번)

    const diagHtml = staffDiagItemHtml(room, c);      // 501번(결정 #735): 견적란 품목별 사장님 추천 진단

    return `<div class="q-pick-bar">
        <b class="q-pick-sw" style="background:${swHex}"></b>
        <div class="q-pick-info">
            <div class="q-pick-name">${esc(dispName)}</div>
            <div class="q-pick-meta">${esc(meta)}</div>
        </div>
        ${dirsHtml}
    </div>${whyHtml}${diagHtml}`;
}

function setHouseTaste(key, val) {
    houseTaste[key] = val;
    autoFillSurveyPicks();
    renderRooms();
    if (typeof renderSurvey === 'function') renderSurvey();
    calculateAll();
    saveDraftTick();
}
window.getHouseTaste = function() { return houseTaste; };
window.setHouseTaste = setHouseTaste;

function toggleSurveyWindowDir(roomId, dirCode) {
    toggleRoomWindowDir(roomId, dirCode);
    renderSurvey();
}

function setRoomSurveyField(roomId, field, val) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    room[field] = val;
    autoFillSurveyPicks(roomId);
    renderRooms();
    calculateAll();
    saveDraftTick();
}

// 구성: 커튼 줄에서 바로 읽음 (115번 고침 — 따로 저장한 값과 실제 줄이 어긋나지 않게)
function curtainGroupOf(c) { return c.presetType === 'sheer' ? 'sheer' : (c.presetType === 'blind' ? 'blind' : 'drape'); }
function roomCurtainConfig(room) {
    const g = new Set((room.curtains || []).map(curtainGroupOf));
    if (g.has('blind') && g.size === 1) return 'blind';
    if (g.has('drape') && g.has('sheer')) return 'both';
    if (g.size === 1 && g.has('sheer')) return 'sheer';
    if (g.size === 1 && g.has('drape')) return 'drape';
    return g.size ? 'mixed' : null;
}
const CURTAIN_CONFIG_GROUPS = { both: ['drape', 'sheer'], drape: ['drape'], sheer: ['sheer'], blind: ['blind'] };

// 구성 버튼: 빠진 종류는 견적란 "품목 추가"와 같은 방법으로 더하고, 남는 줄은 사장님께 묻고 나서만 지움 (115번 고침)
async function setRoomCurtainConfig(roomId, cfg) {      // 253번
    const room = rooms.find(r => r.id === roomId);
    const want = CURTAIN_CONFIG_GROUPS[cfg];
    if (!room || !want) return;
    const extra = room.curtains.filter(c => !want.includes(curtainGroupOf(c)));
    if (extra.length && !(await askConfirm(`${extra.map(c => c.label).join(', ')} 줄을 지웁니다. 고른 원단도 함께 지워집니다. 계속할까요?`, { danger: true }))) return;
    room.curtains = room.curtains.filter(c => want.includes(curtainGroupOf(c)));
    want.forEach(k => {
        if (room.curtains.some(c => curtainGroupOf(c) === k)) return;
        addCurtainToRoom(roomId, k);
        const added = room.curtains[room.curtains.length - 1];
        if (added && room.width && room.height) { added.width = room.width; added.height = room.height; delete added.sizeUnset; }      // 163번
    });
    room.curtainConfig = cfg;
    autoFillSurveyPicks(roomId);
    renderRooms();      // renderRooms가 상담란도 다시 그림
    calculateAll();
    saveDraftTick();
}

function toggleRoomOwnTaste(roomId) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    room.ownTaste = !room.ownTaste;
    if (room.ownTaste) {
        if (!room.ownPres) room.ownPres = houseTaste.pres;
        if (!room.ownTex) room.ownTex = houseTaste.tex;
    }
    autoFillSurveyPicks(roomId);
    renderRooms();
    calculateAll();
    saveDraftTick();
}

// 공간마다 포인트 (120번): "이 공간만 다르게" 칸(ownPres = 'point')을 그대로 씀 — 저장·고객 화면 왕복이 이미 됨
function roomPointOn(room) { return !!(room && room.ownTaste && room.ownPres === 'point'); }
function toggleRoomPoint(roomId) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    if (roomPointOn(room)) { room.ownPres = null; room.pointOpen = null; room.ownTaste = !!room.ownTex; }      // 395번
    else { room.ownTaste = true; room.ownPres = 'point'; }
    autoFillSurveyPicks(roomId);
    renderRooms();
    calculateAll();
    saveDraftTick();
}

function addRoomFromSurvey() {
    addRoom();
    renderSurvey();
}

// 상담란 치수 · 커튼박스 높이 3~5곳 팝업 (115·401번)
var surveySizeEditingRoomId = null;
var surveyBoxTopsCount = 3;
var surveySizeInitUnset = false;
var surveySizeInitW = '';
var surveySizeInitH = '';
var surveySizeBlindOnly = false;
function readSurveyBoxTopsInputs() {
    const out = [];
    for (let i = 0; i < surveyBoxTopsCount; i++) {
        const el = document.getElementById('surveyBoxTop_' + i);
        const v = el ? String(el.value || '').trim() : '';
        out.push(v === '' ? null : Number(v));
    }
    return out;
}
function renderSurveyBoxTopsInputs(vals, cnt) {
    surveyBoxTopsCount = cnt === 5 ? 5 : 3;
    const labels = surveyBoxTopsCount === 5 ? ['좌', '좌중', '중', '우중', '우'] : ['좌', '중', '우'];
    const grid = document.getElementById('surveyBoxTopsGrid');
    if (grid) {
        grid.className = 'survey-box-grid' + (surveyBoxTopsCount === 5 ? ' is-5' : '');
        grid.innerHTML = labels.map((lbl, i) => {
            const v = vals && vals[i] != null && vals[i] !== '' ? vals[i] : '';
            return `<label class="survey-box-cell" id="surveyBoxCell_${i}"><span>${lbl}<em class="survey-box-min-tag" hidden>최저</em></span><input type="number" step="0.1" min="0" max="600" inputmode="decimal" id="surveyBoxTop_${i}" value="${v}" placeholder="cm" oninput="updateSurveyBoxTopsPreview()"></label>`;
        }).join('');
    }
    const b3 = document.getElementById('surveyBoxCnt3'), b5 = document.getElementById('surveyBoxCnt5');
    if (b3) b3.classList.toggle('on', surveyBoxTopsCount === 3);
    if (b5) b5.classList.toggle('on', surveyBoxTopsCount === 5);
    updateSurveyBoxTopsPreview();
}
function setSurveyBoxTopsCount(cnt) {
    const next = cnt === 5 ? 5 : 3;
    if (next === surveyBoxTopsCount) return;
    const cur = readSurveyBoxTopsInputs();
    const mapped = next === 5
        ? [cur[0] ?? null, null, cur[1] ?? null, null, cur[2] ?? null]
        : [cur[0] ?? null, cur[2] ?? null, cur[4] ?? null];
    renderSurveyBoxTopsInputs(mapped, next);
}
function updateSurveyBoxTopsPreview() {
    const raw = readSurveyBoxTopsInputs();
    const st = typeof boxTopsStats === 'function' ? boxTopsStats({ tops: raw, topCount: surveyBoxTopsCount }) : null;
    for (let i = 0; i < surveyBoxTopsCount; i++) {
        const cell = document.getElementById('surveyBoxCell_' + i);
        if (!cell) continue;
        const isMin = !!(st && st.count >= 2 && st.arr[i] != null && st.arr[i] === st.min);
        cell.classList.toggle('is-min', isMin);
        const tag = cell.querySelector('.survey-box-min-tag');
        if (tag) tag.hidden = !isMin;
    }
    const sum = document.getElementById('surveyBoxTopsSummary');
    const applyBtn = document.getElementById('surveyBoxApplyMinBtn');
    const clearBtn = document.getElementById('surveyBoxClearBtn');
    if (sum) {
        if (!st) {
            sum.className = 'survey-box-sum is-empty';
            sum.textContent = '바닥 → 커튼박스 안쪽 높이를 여러 곳 재어 적어 두면 발주 기준(최저)과 수평 차이를 바로 확인합니다.';
        } else {
            sum.className = 'survey-box-sum' + (st.warn ? ' is-warn' : '');
            sum.textContent = `발주 기준(최저) ${st.min}cm · ${st.count}곳 측정` + (st.count >= 2 ? ` · 수평 차이 ${st.diff}cm${st.warn ? ' (바닥 끌림 주의)' : ''}` : '');
        }
    }
    if (applyBtn) {
        applyBtn.hidden = !st || surveySizeBlindOnly;
        if (st && !surveySizeBlindOnly) applyBtn.textContent = `최저 ${st.minInt}cm 높이에 넣기`;
    }
    if (clearBtn) clearBtn.hidden = !st;
}
function applySurveyBoxMinToHeight() {
    const raw = readSurveyBoxTopsInputs();
    const st = typeof boxTopsStats === 'function' ? boxTopsStats({ tops: raw, topCount: surveyBoxTopsCount }) : null;
    const inH = document.getElementById('surveySizeHeight');
    if (!st || !inH) return;
    inH.value = st.minInt;
    sizeInputMark(inH);
    showToast(`높이 칸에 발주 기준(최저) ${st.minInt}cm를 넣었습니다.`, 'info');
}
function clearSurveyBoxTops() {
    renderSurveyBoxTopsInputs(Array(surveyBoxTopsCount).fill(null), surveyBoxTopsCount);
}
function openSurveySizeModal(roomId, focusBox) {
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;
    surveySizeEditingRoomId = roomId;
    const w = room.width || (room.curtains[0] && room.curtains[0].width) || 300;
    const h = room.height || (room.curtains[0] && room.curtains[0].height) || 230;
    surveySizeInitUnset = !room.width && room.curtains.length > 0 && room.curtains.every(c => c.sizeUnset);
    surveySizeInitW = String(w);
    surveySizeInitH = String(h);
    surveySizeBlindOnly = room.curtains.length > 0 && room.curtains.every(c => {
        const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
        return (fab && fab.calcType === 'hebe') || c.presetType === 'blind';
    });
    const title = document.getElementById('surveySizeModalTitle');
    if (title) title.textContent = `${room.name} 치수 · 커튼박스 높이`;
    const inW = document.getElementById('surveySizeWidth');
    const inH = document.getElementById('surveySizeHeight');
    if (inW) inW.value = w;
    if (inH) inH.value = h;
    [inW, inH].forEach(el => { if (el) sizeInputMark(el); });      // 163번: 범위 밖 값이면 열 때부터 빨간 테두리
    const info = typeof roomBoxTopsInfo === 'function' ? roomBoxTopsInfo(room) : null;
    const arr = info && info.stats ? info.stats.arr : [null, null, null];
    renderSurveyBoxTopsInputs(arr, arr.length > 3 ? 5 : 3);
    const modal = document.getElementById('surveySizeModal');
    if (modal) modal.classList.remove('hidden');
    if (focusBox) {
        let idx = arr.findIndex(v => v == null);
        if (idx < 0) idx = 0;
        const firstBox = document.getElementById('surveyBoxTop_' + idx);
        if (firstBox) { firstBox.focus(); firstBox.select(); return; }
    }
    if (inW) { inW.focus(); inW.select(); }
}
function closeSurveySizeModal() {
    surveySizeEditingRoomId = null;
    const modal = document.getElementById('surveySizeModal');
    if (modal) modal.classList.add('hidden');
}
async function saveSurveySizeModal() {      // 253·401번
    if (surveySizeEditingRoomId == null) return;
    const room = rooms.find(r => r.id === surveySizeEditingRoomId);
    if (!room) { closeSurveySizeModal(); return; }
    const inW = document.getElementById('surveySizeWidth');
    const inH = document.getElementById('surveySizeHeight');
    // 174번: 0·빈칸은 기본값(300·230)으로 바꾸지 않음 — 저장하지 않고 그 칸을 빨간 칸으로 남김(잰 값처럼 보이지 않게)
    const rawW = parseInt((inW || {}).value, 10), rawH = parseInt((inH || {}).value, 10);
    const emptyEl = !(rawW > 0) ? inW : (!(rawH > 0) ? inH : null);
    if (emptyEl) {
        [inW, inH].forEach(el => { if (el) sizeInputMark(el); });
        showToast('가로·높이를 0보다 큰 숫자로 넣어 주세요. 비운 칸은 저장하지 않았습니다.', 'error');
        emptyEl.focus();
        return;
    }
    const w = Math.max(10, rawW);
    const h = Math.max(10, rawH);
    // 401번: 커튼박스 높이 3~5곳 입력 검증(입력된 칸이 1 미만 또는 600 초과면 알림)
    const boxRaw = [];
    for (let i = 0; i < surveyBoxTopsCount; i++) {
        const el = document.getElementById('surveyBoxTop_' + i);
        const s = el ? String(el.value || '').trim() : '';
        if (s === '') { boxRaw.push(null); continue; }
        const n = Number(s);
        if (!Number.isFinite(n) || n < 1 || n > 600) {
            showToast('커튼박스 높이는 1~600cm 사이 숫자로 넣어 주세요.', 'error');
            if (el) el.focus();
            return;
        }
        boxRaw.push(n);
    }
    const nextBoxTops = typeof normalizeBoxTops === 'function' ? normalizeBoxTops({ tops: boxRaw, topCount: surveyBoxTopsCount }) : null;
    // 401번: 미측정(sizeUnset) 공간에서 가로·높이를 건드리지 않고 커튼박스 높이만 기록한 경우 임시값 확정 방지
    const sizeUntouched = surveySizeInitUnset && String((inW || {}).value || '').trim() === surveySizeInitW && String((inH || {}).value || '').trim() === surveySizeInitH;
    let kept = 0;
    if (!sizeUntouched) {
        // 163번: 50~800cm 밖이면 한 번 묻기(3600·36 같은 잘못 넣기)
        if ((sizeOutOfRange(w) || sizeOutOfRange(h)) && !(await askConfirm(`${w} × ${h} cm — ${SIZE_MIN_CM}~${SIZE_MAX_CM}cm 밖입니다. 이대로 저장할까요?`))) return;
        // 공간 크기를 따라가던 줄(예전 크기와 같은 줄)만 새 크기로. 창이 여럿이라 크기가 다른 줄은 그대로 (115번 고침)
        const oldW = room.width || (room.curtains[0] && room.curtains[0].width);
        const oldH = room.height || (room.curtains[0] && room.curtains[0].height);
        room.curtains.forEach(c => {
            if (c.width === oldW && c.height === oldH) { c.width = w; c.height = h; delete c.sizeUnset; }      // 163번: 잰 값
            else kept++;
        });
        room.width = w;
        room.height = h;
    }
    room.boxTops = nextBoxTops;
    if (!nextBoxTops && typeof phoneBoxTopsForRoom === 'function' && phoneBoxTopsForRoom(room.name)) room.boxTopsCleared = true;
    else delete room.boxTopsCleared;
    closeSurveySizeModal();
    renderRooms();      // 상담란도 함께 다시 그림
    calculateAll();
    saveDraftTick();
    const bSt = nextBoxTops && typeof boxTopsStats === 'function' ? boxTopsStats(nextBoxTops) : null;
    if (sizeUntouched) {
        showToast(bSt ? `[${room.name}] 커튼박스 높이를 저장했습니다. (최저 ${bSt.min}cm)` : `[${room.name}] 커튼박스 높이를 비웠습니다.`);
    } else {
        showToast(`[${room.name}] 크기를 ${w} × ${h} cm로 저장했습니다.` + (bSt ? ` (박스 최저 ${bSt.min}cm)` : '') + (kept ? ` 크기가 다른 줄 ${kept}개는 그대로 두었습니다.` : ''));
    }
}

function renderSurvey() {
    const houseBox = document.getElementById('surveyHouseBlock');
    const roomsGrid = document.getElementById('surveyRoomsGrid');
    if (!houseBox || !roomsGrid) return;

    // 고객명/연락처 입력창 동기화
    const sName = document.getElementById('surveyCustName');
    const cName = document.getElementById('custName');
    if (sName && cName && sName.value !== cName.value) sName.value = cName.value;
    const sPhone = document.getElementById('surveyCustPhone');
    const cPhone = document.getElementById('custPhone');
    if (sPhone && cPhone && sPhone.value !== cPhone.value) sPhone.value = cPhone.value;

    const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    // 겉지 결 접사 사진: 기기에 넣은 사진만 씀 (원단 사진은 공개 저장소에 두지 않음 — 53번. 사진이 없으면 글자만)
    const texUrl = k => (typeof DevicePhotos !== 'undefined' && DevicePhotos.sceneUrl) ? (DevicePhotos.sceneUrl('tex', 'tex_' + k) || '') : '';
    const texImgs = { smooth: texUrl('smooth'), texture: texUrl('texture'), fluffy: texUrl('fluffy') };

    // 120번: 포인트는 공간마다(공간 카드의 "포인트" 줄). 집 줄의 "포인트가 되게"는 공간이 하나뿐일 때만(이미 골라 둔 집은 그대로 보임)
    const housePointBtn = rooms.length <= 1 || houseTaste.pres === 'point'
        ? `<button type="button" class="survey-opt ${houseTaste.pres === 'point' ? 'on' : ''}" onclick="setHouseTaste('pres', 'point')">포인트 있게</button>` : '';

    // 199번: 손님 화면처럼 들어가는 것만 — 겉지·블라인드가 있으면 커튼 느낌, 겉지가 있으면 겉지 결, 속지가 있으면 속지 결.
    //        품목이 없는 공간이 있거나(구성 전) 공간이 없으면 모두 보임. 숨겨도 답은 지우지 않음
    const houseGroups = new Set();
    let houseUnknown = rooms.length === 0;
    rooms.forEach(r => { const cs = r.curtains || []; if (!cs.length) houseUnknown = true; cs.forEach(c => houseGroups.add(curtainGroupOf(c))); });
    const houseShow = k => houseUnknown || (k === 'pres' ? (houseGroups.has('drape') || houseGroups.has('blind')) : houseGroups.has(k));

    // 1. 우리 집 취향 렌더링
    houseBox.innerHTML = `
        <h2>우리 집</h2>
        ${houseShow('pres') ? `<div class="survey-row">
            <div class="k">커튼은</div>
            <div class="survey-opts">
                <button type="button" class="survey-opt ${houseTaste.pres === 'calm' ? 'on' : ''}" onclick="setHouseTaste('pres', 'calm')">넓어 보이게</button>
                <button type="button" class="survey-opt ${houseTaste.pres === 'weight' ? 'on' : ''}" onclick="setHouseTaste('pres', 'weight')">차분하게</button>
                ${housePointBtn}
            </div>
        </div>` : ''}
        ${houseShow('drape') ? `<div class="survey-row">
            <div class="k">겉지 질감</div>
            <div class="survey-opts">
                <button type="button" class="survey-opt tex ${houseTaste.tex === 'smooth' ? 'on' : ''}" onclick="setHouseTaste('tex', 'smooth')">
                    ${texImgs.smooth ? `<img src="${texImgs.smooth}" alt="">` : ''}<span>매끈한</span>
                </button>
                <button type="button" class="survey-opt tex ${houseTaste.tex === 'texture' ? 'on' : ''}" onclick="setHouseTaste('tex', 'texture')">
                    ${texImgs.texture ? `<img src="${texImgs.texture}" alt="">` : ''}<span>짜임이 보이는</span>
                </button>
                <button type="button" class="survey-opt tex ${houseTaste.tex === 'fluffy' ? 'on' : ''}" onclick="setHouseTaste('tex', 'fluffy')">
                    ${texImgs.fluffy ? `<img src="${texImgs.fluffy}" alt="">` : ''}<span>도톰한</span>
                </button>
            </div>
        </div>` : ''}
        ${houseShow('sheer') ? `<div class="survey-row">
            <div class="k">속지 질감</div>
            <div class="survey-opts">
                <button type="button" class="survey-opt ${houseTaste.sheer === 'smooth' ? 'on' : ''}" onclick="setHouseTaste('sheer', 'smooth')">매끈하게</button>
                <button type="button" class="survey-opt ${houseTaste.sheer === 'texture' || houseTaste.sheer === 'thick' ? 'on' : ''}" onclick="setHouseTaste('sheer', 'texture')">짜임이 보이게</button>
                <button type="button" class="survey-opt ${houseTaste.sheer === 'linen' ? 'on' : ''}" onclick="setHouseTaste('sheer', 'linen')">린넨으로</button>
                <button type="button" class="survey-opt dim ${houseTaste.sheer === 'unknown' ? 'on' : ''}" onclick="setHouseTaste('sheer', 'unknown')">잘 모르겠어요</button>
            </div>
        </div>` : ''}
        <div class="survey-row">
            <div class="k">고민 메모</div>
            <div class="survey-memo-wrap">
                <input type="text" id="surveyChoiceMemoInput" maxlength="140" value="${esc(typeof consultChoiceMemo === 'string' ? consultChoiceMemo : '')}" placeholder="고민했던 선택 1줄 (사례 비교용 · 손님 화면 미노출)" oninput="setConsultChoiceMemo(this.value)">
            </div>
        </div>
    `;

    // 2. 공간별 카드 렌더링
    let roomsHtml = '';
    rooms.forEach((room, idx) => {
        const mc = room.measuredColor || {};
        const RC = window.RoomColor || {};
        const w = room.width || (room.curtains[0] && room.curtains[0].width) || 300;
        const h = room.height || (room.curtains[0] && room.curtains[0].height) || 230;

        const sizeUnsetRoom = !room.width && room.curtains.length > 0 && room.curtains.every(c => c.sizeUnset);      // 163번: 아직 안 잰 공간
        // 167번: 손님이 고르지 않은 둘째 줄 후보 (견적란·견적서엔 안 나옴)
        const czc = window.conciergeCore || {}, alt = room.altLine;
        const altNames = alt ? (alt.curtains || []).map(c => (typeof ticketBookName === 'function') ? (typeof ticketBookNameStaff === 'function' ? ticketBookNameStaff : ticketBookName)(c) : (c.label || '')).filter(Boolean).join(' · ') : '';
        const altComp = alt && czc.COMP_NAMES && czc.roomComp ? (czc.COMP_NAMES[czc.roomComp(alt)] || '') : '';
        const altNameArg = esc(JSON.stringify(room.name || ''));
        const altHtml = alt ? `<div class="survey-alt-row"><p class="survey-alt">다른 후보: ${esc([altComp, altNames].filter(Boolean).join(' · '))} (${room.pickPending ? '고르기 전' : '안 고름'})</p><button type="button" class="survey-alt-cmp" onclick="openAltCompareInCustomer(${altNameArg})">공간 화면에서 비교 →</button></div>` : '';
        // 벽·바닥·가구 색 묶음 (벽 바닥 하나로 묶기)
        const hasWall = mc.wall && mc.wall.hex;
        const hasFloor = mc.floor && mc.floor.hex;
        const hasSash = mc.sash && mc.sash.hex;
        let colorBundleHtml = '';

        if (hasWall || hasFloor || hasSash) {
            const wName = hasWall ? ((RC.colorName && (RC.colorName('wall', mc.wall) || {}).name) || '벽지') : '';
            const matText = (part, c) => { const m = c && c.mat; const nm = m && m.k && RC.matLabel ? RC.matLabel(part, m.k) : ''; return nm ? ` · ${nm}${m.gl ? ' · ' + m.gl : (m.g === 1 ? ' · 광택' : '')}` : ''; };      // 재료·광택 (113번, 잰 색 안의 mat) · 349번: 바닥은 무광 · 반광 · 유광
            const wMat = hasWall ? matText('wall', mc.wall) : '';
            const fName = hasFloor ? ((RC.colorName && (RC.colorName('floor', mc.floor) || {}).name) || '바닥') : '';
            const fMat = hasFloor ? matText('floor', mc.floor) : '';
            const sName = hasSash ? ((RC.colorName && (RC.colorName('wall', mc.sash) || {}).name) || '샷시') : '';

            let furChips = '';
            if (Array.isArray(mc.furniture) && mc.furniture.length > 0) {
                furChips = mc.furniture.filter(f => f && f.hex).map((f, fIdx) => {
                    const fLabel = RC.furLabel ? RC.furLabel(f.n) : (f.n || '가구');
                    return `<span class="survey-chip" title="클릭하면 이 가구 색을 뺍니다" onclick="event.stopPropagation(); RoomColor.staffFur(${room.id}, 'del', ${fIdx})"><b style="background:${f.hex}"></b>가구: ${esc(fLabel)} ×</span>`;
                }).join('');
            }
            const canAddFur = !Array.isArray(mc.furniture) || mc.furniture.length < (RC.FUR_MAX || 3);
            const furAddBtn = canAddFur ? `<button type="button" class="survey-chip survey-fur-add" onclick="event.stopPropagation(); RoomColor.staffFur(${room.id}, 'add')" title="가구 색 추가">+ 가구</button>` : '';

            colorBundleHtml = `
                <div class="survey-colors-bundle" onclick="RoomColor.open(${room.id})" title="방 색 수정하기 (벽·바닥·가구)">
                    ${hasWall ? `<span class="survey-chip"><b style="background:${mc.wall.hex}"></b>벽: ${esc(wName)}${esc(wMat)}</span>` : ''}
                    ${hasFloor ? `<span class="survey-chip"><b style="background:${mc.floor.hex}"></b>바닥: ${esc(fName)}${esc(fMat)}</span>` : ''}
                    ${hasSash ? `<span class="survey-chip"><b style="background:${mc.sash.hex}"></b>샷시: ${esc(sName)}</span>` : ''}
                    ${furChips}
                    ${furAddBtn}
                </div>
            `;
        } else {
            colorBundleHtml = `
                <button type="button" class="survey-empty-chip" onclick="RoomColor.open(${room.id})" title="벽과 바닥 색을 함께 측정합니다">
                    <i class="fa-solid fa-camera text-xs"></i><span>방 색 측정 (벽·바닥)</span>
                </button>
            `;
        }

        // 고객 화면과 같은 칸·같은 값 (115번 고침): 햇살 = lightLevel(high·mid·low), 빛 가림 = lightBlock(light·soft·dark), 바깥 시선 = privacy(open·some·high)
        const sunlight = room.lightLevel || null;
        const dirs = windowDirOf(room.windowDir);
        const blockLight = room.lightBlock || null;
        const privacy = room.privacy || null;
        const curtainConfig = roomCurtainConfig(room);
        const ownTaste = !!room.ownTaste;
        const ownPres = room.ownPres || null;
        const ownTex = room.ownTex || null;
        // 199번: "이 공간만 다르게"도 들어가는 것만 — 겉지·블라인드가 있으면 커튼 느낌(197번 손님 화면과 같음), 겉지가 있으면 겉지 결.
        //        속지만 공간은 남는 줄이 없어 버튼째 숨김. 품목이 없으면 모두 보임. 숨겨도 답은 지우지 않음
        const roomGroups = new Set((room.curtains || []).map(curtainGroupOf));
        const roomKnown = roomGroups.size > 0;
        const ownShowPres = !roomKnown || roomGroups.has('drape') || roomGroups.has('blind');
        const ownShowTex = !roomKnown || roomGroups.has('drape');

        // 401번(#242 · 결정 #665): 커튼박스 높이 3~5곳 요약 · 수정 줄 (직원 화면 상담란)
        const boxInfo = typeof roomBoxTopsInfo === 'function' ? roomBoxTopsInfo(room) : null;
        let boxRowHtml = '';
        if (boxInfo && boxInfo.stats) {
            const st = boxInfo.stats;
            const pts = st.arr.map((v, i) => v == null ? '' : `<span class="staff-box-pt${st.count >= 2 && v === st.min ? ' is-min' : ''}">${st.labels[i]} <b>${v}</b></span>`).filter(Boolean).join('');
            const diffBadge = st.count >= 2 ? `<span class="staff-box-badge${st.warn ? ' is-warn' : ''}">차이 ${st.diff}cm${st.warn ? ' 주의' : ''}</span>` : '';
            boxRowHtml = `<div class="survey-row"><div class="k">커튼박스</div><div class="survey-box-inline" onclick="openSurveySizeModal(${room.id}, true)" title="눌러서 커튼박스 높이 3~5곳 수정">${boxInfo.fromPhone ? '<span class="staff-box-src">폰 실측</span>' : ''}${pts}<span class="staff-box-badge is-min">최저 ${st.min}cm</span>${diffBadge}<span class="staff-box-edit-txt">수정</span></div></div>`;
        } else {
            boxRowHtml = `<div class="survey-row"><div class="k">커튼박스</div><div class="survey-opts"><button type="button" class="survey-empty-chip" onclick="openSurveySizeModal(${room.id}, true)">+ 높이 3~5곳 기록</button></div></div>`;
        }

        // 자동 추천 원단 요약 줄 (116번: 설문·방 색에 따라 채워진 원단을 상담란에서도 바로 보고 찾기·견적란으로 이동)
        const recPills = (room.curtains || []).map(c => {
            const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
            if (!fab) return '';
            const sw = (typeof colorFillOf === 'function') ? colorFillOf(fab.id, c.colorName) : '#ddd3c2';
            const suf = (typeof colorSuffix === 'function') ? colorSuffix(c.colorName, fab.id) : (c.colorName ? ' ' + c.colorName : '');
            return `<button type="button" class="survey-rec-pill" onclick="openFabricFinder(${room.id}, ${c.id})" title="클릭하면 이 조건에 맞는 추천 원단 목록이 열립니다"><i style="background:${sw}"></i><span>${esc(c.label)}: <b>${esc(fab.name + suf)}</b></span></button>`;
        }).filter(Boolean).join('');

        roomsHtml += `
            <div class="survey-room">
                <h2>
                    <div class="flex items-center gap-2 flex-1 min-w-0">
                        <input type="text" value="${esc(room.name)}" onchange="updateRoomName(${room.id}, this.value)" placeholder="공간 이름">
                    </div>
                    <div class="flex items-center gap-1.5 flex-shrink-0">
                        <button type="button" class="size-btn${sizeUnsetRoom ? ' is-unset' : ''}" onclick="openSurveySizeModal(${room.id})" title="치수 수정">${sizeUnsetRoom ? '크기 넣기' : `${w} × ${h} cm`}</button>
                        <button type="button" class="survey-del-btn" onclick="removeRoom(${room.id})" title="공간 삭제">삭제</button>
                    </div>
                </h2>

                ${altHtml}${boxRowHtml}<div class="survey-row"><div class="k">벽·바닥</div>
                    <div class="survey-sw">${colorBundleHtml}</div>
                </div>

                <div class="survey-row"><div class="k">햇살</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${sunlight === 'high' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'lightLevel', 'high')">강하게</button>
                        <button type="button" class="survey-opt ${sunlight === 'mid' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'lightLevel', 'mid')">보통</button>
                        <button type="button" class="survey-opt ${sunlight === 'low' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'lightLevel', 'low')">덜 들어요</button>
                    </div>
                </div>

                <div class="survey-row"><div class="k">창 방향</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${dirs.includes('E') ? 'on' : ''}" onclick="toggleSurveyWindowDir(${room.id}, 'E')">동</button>
                        <button type="button" class="survey-opt ${dirs.includes('W') ? 'on' : ''}" onclick="toggleSurveyWindowDir(${room.id}, 'W')">서</button>
                        <button type="button" class="survey-opt ${dirs.includes('S') ? 'on' : ''}" onclick="toggleSurveyWindowDir(${room.id}, 'S')">남</button>
                        <button type="button" class="survey-opt ${dirs.includes('N') ? 'on' : ''}" onclick="toggleSurveyWindowDir(${room.id}, 'N')">북</button>
                    </div>
                </div>

                <div class="survey-gap"></div>

                <div class="survey-row"><div class="k">빛 가림</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${blockLight === 'light' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'lightBlock', 'light')">들어와도 괜찮아요</button>
                        <button type="button" class="survey-opt ${blockLight === 'soft' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'lightBlock', 'soft')">적당히</button>
                        <button type="button" class="survey-opt ${blockLight === 'dark' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'lightBlock', 'dark')">완전히 어둡게</button>
                    </div>
                </div>

                <div class="survey-row"><div class="k">바깥 시선</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${privacy === 'open' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'privacy', 'open')">괜찮아요</button>
                        <button type="button" class="survey-opt ${privacy === 'some' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'privacy', 'some')">조금</button>
                        <button type="button" class="survey-opt ${privacy === 'high' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'privacy', 'high')">많이</button>
                    </div>
                </div>

                <div class="survey-row"><div class="k">구성</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${curtainConfig === 'both' ? 'on' : ''}" onclick="setRoomCurtainConfig(${room.id}, 'both')">겉지 + 속지</button>
                        <button type="button" class="survey-opt ${curtainConfig === 'drape' ? 'on' : ''}" onclick="setRoomCurtainConfig(${room.id}, 'drape')">겉지만</button>
                        <button type="button" class="survey-opt ${curtainConfig === 'sheer' ? 'on' : ''}" onclick="setRoomCurtainConfig(${room.id}, 'sheer')">속지만</button>
                        <button type="button" class="survey-opt ${curtainConfig === 'blind' ? 'on' : ''}" onclick="setRoomCurtainConfig(${room.id}, 'blind')">블라인드</button>
                    </div>
                </div>
                ${room.colorFirst && room.colorFirst.name ? `<div class="survey-row"><!-- 228번: 손님이 색으로 고른 공간 --><div class="k">색으로 고름</div><div class="survey-opts"><span class="survey-opt on">${String(room.colorFirst.name).replace(/[<>&"]/g, '')}</span></div></div>` : ''}

                ${!roomKnown || roomGroups.has('sheer') ? `<div class="survey-row"><div class="k">속지 질감</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${room.sheerFeel === 'smooth' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'sheerFeel', 'smooth')">매끈하게</button>
                        <button type="button" class="survey-opt ${room.sheerFeel === 'textured' || room.sheerFeel === 'cozy' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'sheerFeel', 'textured')">짜임이 보이게</button>
                        <button type="button" class="survey-opt ${room.sheerFeel === 'linen' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'sheerFeel', 'linen')">린넨으로</button>
                        <button type="button" class="survey-opt dim ${room.sheerFeel === 'any' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'sheerFeel', 'any')">잘 모르겠어요</button>
                    </div>
                </div>` : ''}
                ${roomCurtainConfig(room) !== 'sheer' ? `<div class="survey-row"><div class="k">포인트</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${roomPointOn(room) ? 'on' : ''}" onclick="toggleRoomPoint(${room.id})">이 공간에 주기</button>
                    </div>
                </div>` : ''}
                ${roomCurtainConfig(room) !== 'sheer' && roomCurtainConfig(room) !== 'blind' && (roomPointOn(room) || (!room.ownTaste && houseTaste.pres === 'point')) ? `<div class="survey-row"><div class="k">포인트 기준</div>
                    <div class="survey-opts">
                        <button type="button" class="survey-opt ${room.pointOpen === 'open' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'pointOpen', 'open')">주로 열어 둠</button>
                        <button type="button" class="survey-opt ${room.pointOpen === 'closed' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'pointOpen', 'closed')">자주 닫아 둠</button>
                        <button type="button" class="survey-opt dim ${!room.pointOpen ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'pointOpen', null)">미선택</button>
                    </div>
                </div>` : ''}
                ${roomCurtainConfig(room) !== 'sheer' && (roomPointOn(room) || (!room.ownTaste && houseTaste.pres === 'point')) ? `<div class="survey-row"><div class="k">포인트 방식</div>
                    <div class="survey-opts">
                        ${(typeof pointTechOptions === 'function' ? pointTechOptions(room.measuredColor, roomCurtainConfig(room) === 'blind' ? '블라인드' : '겉지', room) : []).map(o => `<button type="button" class="survey-opt ${(typeof normPointTech === 'function' ? normPointTech(room.pointTech) : room.pointTech) === o.key ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'pointTech', '${o.key}')">${o.term}</button>`).join('')}
                        <button type="button" class="survey-opt dim ${!(typeof normPointTech === 'function' ? normPointTech(room.pointTech) : room.pointTech) ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'pointTech', null)">맡김</button>
                    </div>
                </div>` : ''}

                ${ownShowPres || ownShowTex ? `<button type="button" class="survey-quiet" onclick="toggleRoomOwnTaste(${room.id})">${ownTaste ? '집 취향 따르기' : '이 공간만 다르게'}</button>
                <div class="survey-own ${ownTaste ? 'on' : ''}">
                    ${ownShowPres ? `<div class="survey-row"><div class="k">커튼은</div>
                        <div class="survey-opts">
                            <button type="button" class="survey-opt ${ownPres === 'calm' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'ownPres', 'calm')">넓어 보이게</button>
                            <button type="button" class="survey-opt ${ownPres === 'weight' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'ownPres', 'weight')">차분하게</button>
                            <button type="button" class="survey-opt ${ownPres === 'point' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'ownPres', 'point')">포인트 있게</button>
                        </div>
                    </div>` : ''}
                    ${ownShowTex ? `<div class="survey-row"><div class="k">겉지 질감</div>
                        <div class="survey-opts">
                            <button type="button" class="survey-opt ${ownTex === 'smooth' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'ownTex', 'smooth')">매끈한</button>
                            <button type="button" class="survey-opt ${ownTex === 'texture' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'ownTex', 'texture')">짜임이 보이는</button>
                            <button type="button" class="survey-opt ${ownTex === 'fluffy' ? 'on' : ''}" onclick="setRoomSurveyField(${room.id}, 'ownTex', 'fluffy')">도톰한</button>
                        </div>
                    </div>` : ''}
                </div>` : ''}

                ${surveyRoomDiagHtml(room)}
                <div class="survey-rec-bar">
                    <span class="survey-rec-k">추천 원단</span>
                    <div class="survey-rec-list">${recPills}</div>
                    <button type="button" class="survey-rec-go" onclick="showStaffView('consult')">견적란에서 바꾸기 →</button>
                </div>
            </div>
        `;
    });

    // 마지막 + 공간 추가 버튼 카드
    roomsHtml += `
        <button type="button" class="survey-addroom" onclick="addRoomFromSurvey()">
            <i class="fa-solid fa-plus text-xl text-amber-800"></i>
            <span>공간 추가</span>
        </button>
    `;

    roomsGrid.innerHTML = roomsHtml;
}
