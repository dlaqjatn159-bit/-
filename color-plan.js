(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['color-plan.js']='20261489';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// color-plan.js — 색 계획 — 색 기법 세기 · 포인트 4축 · 색 계획 · 세 자리 엔진 · 색으로 고르기 · 포인트 원하는 자리
//  정리 4단계(12-09): data.js에서 줄을 그대로 옮겨 옴(내용은 안 바뀜). 자료 · 상담 상태(FABRIC_DB · rooms …)는 data.js.
// ==============================================================
// ==============================================================
// 집마다 가능한 색 기법 세기 (96번): 공간의 잰 색(벽·바닥·이어주는 색·남는 가구)을 기준으로
//  기법마다 맞는 원단 색 수를 겉지·속지 따로 셈. 손님 화면은 아직 안 씀(직원 시험 칸 + 상담 기록의 빈 칸).
//  기준값은 임시 — 사장님이 시험 칸에서 상담 몇 건으로 맞춤(이 기기에만 저장).
// ==============================================================
const COLOR_TECH_KEY = 'redam_color_tech_cfg_v1';
const COLOR_TECH_DEF = {
    grayC: 4,       // 이 채도 미만이면 무채색 (집도 원단도)
    sameDE: 6,      // 동일색: 벽·바닥·이어주는 색·가구 중 하나와 색 차이(CIEDE2000, 102번) 이 값 미만
    toneHue: 30,    // 같은 계열로 보는 색상각 차이 (톤온톤·채도 대비)
    toneDL: 8,      // 톤온톤: 집 기준색과 밝기 차이 이 값 이상
    analogHue: 60,  // 유사색: 같은 계열 바깥 ~ 이 각도까지
    satDC: 8,       // 채도 대비: 집 기준색보다 채도가 이만큼 높음
    valueDL: 30,    // 명도 대비: 벽과 밝기 차이 이 값 이상
    tintCMax: 12,   // 톤인톤: 흐린 색(채도 무채색 기준 ~ 이 값) · 계열은 다름
    tintDL: 12,     // 톤인톤: 이어주는 색과 밝기 차이 이 값 이하
    minShow: 3,     // 선택지로 보일 최소 개수 (이보다 적으면 "적음")
    pointC: 10,     // 포인트 후보 최소 채도 (160번): 이보다 흐리면 포인트로 안 봄
    pointCDark: 8   // 짙은 색(밝기 45 미만)의 포인트 최소 채도 (160번): 네이비처럼 짙으면 채도가 낮아도 색으로 보임
};
const COLOR_TECH_ROWS = [
    ['same', '동일색'], ['tone', '같은 계열 밝기'], ['deep', '깊이 있는 짙은 색'],
    ['muted', '차분한 색감'], ['temp', '분위기를 바꾸는 색'], ['vivid', '또렷한 취향 색']
];
// 색 나누기 (101번): 색 사전(app.js proColorName)의 계열로 → achro(화이트·그레이) / coolN(쿨 그레이) / warmN(그레이지·로즈 뉴트럴) / color(그 밖)
//  색 사전이 없을 때만 채도 기준값(grayC)으로 무채색·색 둘로 나눔
const TECH_FAM_CLASS = { white: 'achro', gray: 'achro', cool: 'coolN', greige: 'warmN', rose: 'warmN' };
function techColorClass(c, T) {
    if (typeof proColorName === 'function') {
        const p = proColorName(c.L, c.a, c.b);
        if (p) return { cls: TECH_FAM_CLASS[p.fam] || 'color', fam: p.fam };
    }
    return { cls: Math.hypot(c.a, c.b) < (T ? T.grayC : COLOR_TECH_DEF.grayC) ? 'achro' : 'color', fam: null };
}
// 포인트로 보일 만큼 또렷한 색인지 (160번): 색 사전 계열이 색(화이트·그레이·쿨 그레이·그레이지·로즈 뉴트럴이 아님) + 채도 pointC 이상, 짙은 색(밝기 45 미만)은 pointCDark 이상
function pointVivid(c, T) {
    if (!c || typeof c.L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return false;
    T = T || colorTechCfg();
    return techColorClass(c, T).cls === 'color' && Math.hypot(c.a, c.b) >= (c.L < 45 ? T.pointCDark : T.pointC);
}
function colorTechCfg() {
    let s = null;
    try { s = JSON.parse(RedamStore.get(COLOR_TECH_KEY)); } catch (e) {}
    const out = Object.assign({}, COLOR_TECH_DEF);
    if (s && typeof s === 'object') Object.keys(out).forEach(k => { if (typeof s[k] === 'number' && isFinite(s[k])) out[k] = s[k]; });
    return out;
}
function setColorTechCfg(cfg) { try { if (cfg) RedamStore.set(COLOR_TECH_KEY, JSON.stringify(cfg)); else RedamStore.remove(COLOR_TECH_KEY); } catch (e) {} }
// 색 차이 CIEDE2000 (102번, 동일색에만 씀) — 공식은 색 핵심(color-core.js)에, 이름은 부르는 곳이 많아 그대로(정리 2단계, AI 할 일 #274)
function techDE2000(x, y) { return RedamColor.de2000(x, y); }
// ==============================================================
// 새 포인트 4축 엔진 (394번 · 문서 #921 · 623색 시뮬레이션 검증 완료)
//  집 유형 3분류: white_wood(흰 벽+나무 바닥) · gray_neutral(무채색·중성) · vivid_wall(유채색 바탕)
//  포인트 4축(실패 적은 순): deep(깊이 있는 짙은 색) · muted(차분한 색감) · temp(분위기를 바꾸는 색) · vivid(또렷한 취향 색)
// ==============================================================
const POINT_AXIS_ORDER = ['deep', 'muted', 'temp', 'vivid'];
const POINT_CFG = {
    deMin: 12,            // 포인트 벽 최소 색 차이 (CIEDE2000)
    deadband: 3,          // 측정 흔들림 불감대 (ΔE00 < 3이면 같은 색)
    deepDLMin: 25,        // deep: 벽보다 최소 밝기 차
    deepLMax: 55,         // deep: 밝은 벽 기준 최대 밝기
    deepDarkWallLMax: 42, // deep: 어두운 벽(L < 70) 기준 최대 밝기
    deepCMax: 20,         // deep: 최대 채도 (우드 초콜릿 포함)
    mutedCMin: 6.5,       // muted: 최소 채도 (딜 민트·보브 9·넥스 10 수용)
    mutedCMax: 16,        // muted: 최대 채도 미만
    mutedLMin: 40,        // muted: 최소 밝기 (어두운 톤은 deep 전담)
    mutedLMax: 86,        // muted: 최대 밝기
    tempCMin: 6.5,        // temp: 최소 채도
    tempCMax: 28,         // temp: 최대 채도
    vividCMin: 16,        // vivid: 일반 밝기 최소 채도
    vividCDarkMin: 12,    // vivid: 어두운 색(L < 45) 최소 채도
    vividCMax: 38,        // vivid: 최대 채도 (초고채도 원색 제외)
    weightLMax: 42,       // 차분한 짙은 톤(seatWeight) 상한 밝기
    weightCMax: 12        // 차분한 짙은 톤(seatWeight) 상한 채도
};
const POINT_CHROMATIC_FAMS = ['blue', 'green', 'pink', 'warm'];
// 옛 pointTech 하위 호환 매핑 (394번): 저장된 옛 상담 데이터가 깨지지 않도록 새 4축으로 변환
const POINT_TECH_LEGACY = {
    deep: 'deep', value: 'deep',
    muted: 'muted', tint: 'muted', analog: 'muted',
    temp: 'temp', opp: 'temp', warm: 'temp', cool: 'temp',
    vivid: 'vivid', sat: 'vivid', split: 'vivid', comp: 'vivid'
};
function normPointTech(k) {
    if (!k) return null;
    return POINT_TECH_LEGACY[k] || null;
}
// 집 유형 3분류 + 바탕 온도 판정 (394번)
function houseTypeOf(mc, room) {
    const w = mc && mc.wall, f = mc && mc.floor;
    if (!w || !f || typeof w.L !== 'number' || typeof f.L !== 'number') {
        return { houseType: 'gray_neutral', baseTemp: 'neutral', wFam: '', fFam: '', wC: 0, fC: 0, wH: 0, fH: 0 };
    }
    const pro = c => (typeof proColorName === 'function' ? proColorName(c.L, c.a, c.b) : null) || { fam: '' };
    const wPro = pro(w), fPro = pro(f);
    const wC = Math.hypot(w.a, w.b), fC = Math.hypot(f.a, f.b);
    const hue = c => (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360;
    const wH = hue(w), fH = hue(f);
    const isLightNeutralWall = ['white', 'gray', 'greige', 'cool'].includes(wPro.fam) || (w.L >= 84 && wC < 10);
    const isWoodFloor = (['beige', 'rose', 'brown'].includes(fPro.fam) && fC >= 5) || (fH >= 25 && fH <= 95 && fC >= 5);
    const wallVivid = (POINT_CHROMATIC_FAMS.includes(wPro.fam) && wC >= 5) || (!isLightNeutralWall && wC >= 10);
    const floorNonWoodVivid = !isWoodFloor && POINT_CHROMATIC_FAMS.includes(fPro.fam) && fC >= 8;
    let houseType = 'gray_neutral';
    if (wallVivid || floorNonWoodVivid) houseType = 'vivid_wall';
    else if (isLightNeutralWall && isWoodFloor) houseType = 'white_wood';
    let baseTemp = 'neutral';
    if (houseType === 'white_wood') {
        baseTemp = 'warm';
    } else if (houseType === 'gray_neutral') {
        const strong = c => Math.hypot(c.a, c.b) >= 3.5 || Math.abs(c.b) >= 3.0;
        const v = strong(w) ? w : (strong(f) ? f : null);
        if (v) baseTemp = v.b < -1.5 ? 'cool' : ((v.b >= 3.0 || v.a >= 3.0) ? 'warm' : 'neutral');
        if (typeof windowDirOf === 'function' && windowDirOf(room && room.windowDir).includes('N')) {
            baseTemp = baseTemp === 'warm' ? 'neutral' : 'cool';
        }
    } else {
        const ref = wallVivid ? w : f;
        const rH = hue(ref);
        baseTemp = (rH >= 135 && rH <= 315) ? 'cool' : 'warm';
    }
    return { houseType, baseTemp, wFam: wPro.fam, fFam: fPro.fam, wC, fC, wH, fH };
}
// 새 포인트 4축 판정 (394번): hueGuarded + CIEDE2000 + 우드 블라인드 원목 vivid 제외 특례
function pointAxisMatches(mc, c, room, hInfoArg) {
    const hInfo = hInfoArg || houseTypeOf(mc, room);
    const w = mc.wall;
    const C = Math.hypot(c.a, c.b);
    const h = (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360;
    const fam = c.fam || ((typeof proColorName === 'function' && proColorName(c.L, c.a, c.b)) || {}).fam || '';
    const deWall = techDE2000(w, c);
    const dLWall = w.L - c.L;
    const P = POINT_CFG;
    const isWood = !!(c.isWood || (c.f && c.f.categoryType === '블라인드' && typeof blindKind === 'function' && blindKind(c.f) === 'wood'));

    const deepLMax = w.L < 70 ? Math.min(P.deepLMax, P.deepDarkWallLMax) : P.deepLMax;
    const deep = dLWall >= P.deepDLMin && c.L <= deepLMax && C <= P.deepCMax && deWall >= P.deMin;

    let mutedFamOk = false;
    if (!(h >= 40 && h <= 100 && C < P.mutedCMax) && c.L >= P.mutedLMin && c.L <= P.mutedLMax) {
        if (POINT_CHROMATIC_FAMS.includes(fam)) mutedFamOk = true;
        else if (fam === 'cool' && c.L >= 42 && C >= P.mutedCMin && c.b <= -4.5) mutedFamOk = true;
        else if (fam === 'rose' && c.L >= 50 && C >= P.mutedCMin && (h <= 35 || h >= 330) && c.a >= 6.5) mutedFamOk = true;
    }
    const muted = mutedFamOk && C >= P.mutedCMin && C < P.mutedCMax && (deWall >= P.deMin || dLWall >= 15);

    let oppDir = false;
    if (hInfo.baseTemp === 'warm') {
        oppDir = (h >= 155 && h <= 300) && (c.b <= -2.5 || (c.a <= -5.5 && c.b <= 2.0));
    } else if (hInfo.baseTemp === 'cool') {
        const inWarm = (h <= 95 || h >= 330) && !(h >= 40 && h <= 95 && C < 12);
        oppDir = inWarm && (
            POINT_CHROMATIC_FAMS.includes(fam)
            || (fam === 'beige' && C >= 12 && c.L <= 78)
            || (fam === 'rose' && c.L <= 55 && C >= 8)
            || (fam === 'rose' && c.L >= 50 && (h <= 35 || h >= 330) && c.a >= 6.5)
        );
    }
    const temp = oppDir && C >= P.tempCMin && C <= P.tempCMax && deWall >= P.deMin;

    const isBlindCol = !!(isWood || c.isBlind || (c.f && c.f.categoryType === '블라인드'));
    const isOpenPoint = !!(room && room.pointOpen === 'open' && !isBlindCol);      // 395번(결정 #646): 열어 두는 겉커튼 포인트는 고채도 상한(C 38) 개방
    const vividMin = c.L < 45 ? P.vividCDarkMin : P.vividCMin;
    const vividMax = isOpenPoint ? Infinity : P.vividCMax;
    const vividFamOk = POINT_CHROMATIC_FAMS.includes(fam) || (fam === 'beige' && C >= 20);
    const woodVividExcl = isWood && h >= 40 && h <= 90;
    const vivid = !woodVividExcl && vividFamOk && C >= vividMin && C <= vividMax && deWall >= P.deMin;

    return { houseType: hInfo.houseType, baseTemp: hInfo.baseTemp, fam, C, h, deWall, dLWall, deep, muted, temp, vivid, highChroma: C > P.vividCMax };
}
// 유지 가구와 원단 색의 연결 거리·계열 일치 판정 (395번 · CIEDE2000 ≤ 18 또는 같은 유채 계열 Δh ≤ 40°)
function pointFurInfo(mc, c) {
    const furs = (mc && Array.isArray(mc.furniture) ? mc.furniture : []).filter(f => f && f.stay !== false && typeof f.L === 'number' && typeof f.a === 'number' && typeof f.b === 'number');
    const L = c && (typeof c.L === 'number' ? c.L : c.light);
    if (!furs.length || !c || typeof L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return null;
    const cc = { L, a: c.a, b: c.b }, cC = Math.hypot(cc.a, cc.b), cH = (Math.atan2(cc.b, cc.a) * 180 / Math.PI + 360) % 360;
    let minDE = Infinity, linked = false, bestFur = null;
    furs.forEach(fu => {
        const de = techDE2000(fu, cc);
        const fC = Math.hypot(fu.a, fu.b), fH = (Math.atan2(fu.b, fu.a) * 180 / Math.PI + 360) % 360;
        const dh0 = Math.abs(cH - fH) % 360, dh = dh0 > 180 ? 360 - dh0 : dh0;
        const hit = de <= 18 || (cC >= 6 && fC >= 6 && dh <= 40);
        if (hit) linked = true;
        if (de < minDE) { minDE = de; bestFur = fu; }
    });
    return { minDE, linked, fur: bestFur };
}
// 포인트 축별 대표 정렬 점수 (작을수록 앞 — 394·395번: 가구 색 정렬 반영, 열어 두는 포인트는 가구 연결 최우선)
function pointAxisScore(k, c, mc, room) {
    const C = Math.hypot(c.a, c.b);
    let base = k === 'deep' ? Math.abs(c.L - 36) + C * 0.3
        : (k === 'muted' ? Math.abs(C - 10) : (k === 'temp' ? Math.abs(C - 12) : -C));
    const fi = mc ? pointFurInfo(mc, c) : null;
    if (fi) {
        if (room && room.pointOpen === 'open') {
            base += fi.linked ? (-120 + Math.min(fi.minDE, 40)) : Math.min(fi.minDE, 60) * 0.25;
        } else if (fi.linked) {
            base -= 12 + Math.max(0, 18 - fi.minDE) * 0.5;
        }
    }
    return base;
}
// mc: { wall, floor, bridge?, furniture? } (L a b). 벽·바닥이 없으면 null
function colorTechCounts(mc, cfg, room) {
    if (!mc || !mc.wall || !mc.floor) return null;
    const T = cfg || colorTechCfg();
    const lab = c => (c && typeof c.L === 'number' && typeof c.a === 'number' && typeof c.b === 'number') ? { L: c.L, a: c.a, b: c.b } : null;
    const chroma = c => Math.hypot(c.a, c.b), hue = c => (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360;
    const dHue = (x, y) => { const d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
    const dE = techDE2000;
    const wall = lab(mc.wall), floor = lab(mc.floor);
    const bridge = lab(mc.bridge) || (window.RoomColor && RoomColor.bridgeOf ? lab(RoomColor.bridgeOf(wall, floor, mc.bridgeK)) : null) || { L: (wall.L + floor.L) / 2, a: (wall.a + floor.a) / 2, b: (wall.b + floor.b) / 2 };
    const fur = (mc.furniture || []).filter(f => f && f.stay !== false).map(lab).filter(Boolean);
    const anchors = [wall, floor, bridge].concat(fur);
    const hInfo = houseTypeOf(mc, room);
    const houseType = hInfo.houseType, baseTemp = hInfo.baseTemp;
    const gray = houseType === 'gray_neutral';
    const house = houseType === 'vivid_wall' ? 'color' : houseType;
    const neutralDir = baseTemp === 'neutral' ? null : baseTemp;
    const base = [wall, floor, bridge];
    const ref = base.reduce((m, c) => chroma(c) > chroma(m) ? c : m);
    const refH = hue(ref), refC = chroma(ref);
    const keys = ['same', 'tone', 'deep', 'muted', 'temp', 'vivid'];
    const mcObj = { wall, floor, bridge };
    function test(c) {
        const C = chroma(c), h = hue(c), k = techColorClass(c, T), achro = k.cls === 'achro', dh = dHue(h, refH), hit = {};
        hit.same = anchors.some(a => dE(a, c) < T.sameDE);
        const famSame = k.cls === 'color' && dh <= T.toneHue;
        hit.tone = !hit.same && Math.abs(c.L - ref.L) >= T.toneDL && (houseType === 'vivid_wall' ? (famSame ? Math.abs(C - refC) < T.satDC : achro) : (achro || k.cls === techColorClass(ref, T).cls));
        const ax = pointAxisMatches(mcObj, c, room, hInfo);
        hit.deep = ax.deep; hit.muted = ax.muted; hit.temp = ax.temp; hit.vivid = ax.vivid;
        return hit;
    }
    const cats = { drape: '겉지', sheer: '속지', blind: '블라인드' }, res = {};
    keys.forEach(k => { res[k] = { drape: [], sheer: [], blind: [] }; });
    const sheerWhite = [], sheerSee = [];
    Object.keys(cats).forEach(side => {
        let pool = [];
        try { pool = window.concierge && window.concierge.categoryPool ? window.concierge.categoryPool(cats[side]) : []; } catch (e) {}
        pool.forEach(f => {
            const isWood = side === 'blind' && typeof blindKind === 'function' && blindKind(f) === 'wood';
            const isBlind = side === 'blind';
            getFabricColors(f.id).filter(colorHasLab).forEach(c => {
                const cc = { L: c.light, a: c.a, b: c.b, isWood, isBlind }, item = { id: f.id, fabric: f.name, color: c.name, L: c.light, a: c.a, b: c.b };
                if (side === 'sheer' && techColorClass(cc, T).fam === 'white') { sheerWhite.push(item); return; }
                if (side === 'sheer' && f.density === 'light') sheerSee.push(item);
                const hit = test(cc);
                keys.forEach(k => { if (hit[k]) res[k][side].push(item); });
            });
        });
    });
    const fabricsOf = list => new Set(list.map(x => x.id)).size;
    const rows = COLOR_TECH_ROWS.filter(([k]) => keys.includes(k)).map(([k, n]) => ({
        key: k, name: n, drape: res[k].drape, sheer: res[k].sheer, blind: res[k].blind,
        drapeFabrics: fabricsOf(res[k].drape), sheerFabrics: fabricsOf(res[k].sheer)
    }));
    return { gray, house, houseType, baseTemp, neutralDir, ref, rows, sheerWhite, sheerSee, cfg: T };
}
// 빈 칸 기록 (96번): 후보 0인 기법 이름만 겉지·속지 따로. 상담 저장 때 공간마다 조용히 남김(원단 들일 근거)
function colorTechGaps(mc) {
    let r = null;
    try { r = colorTechCounts(mc); } catch (e) { r = null; }
    if (!r) return null;
    const zero = side => r.rows.filter(x => x[side].length === 0).map(x => x.name);
    return { drape: zero('drape'), sheer: zero('sheer'), gray: r.gray };
}

// ==============================================================
// 색 계획 (98번): 손님이 고른 강도·갈래에 맞는 원단 색만 추천에 씀
//  - 어울리게(colorStrength 'harmony'): 색 잇기 답(linkDir: wall·bridge·floor·fur0~2)에 가까운 색만 (거리 HARMONY_RANGE 미만). 모든 종류
//  - 색 하나 더('point' + colorAccent): 그 기법(96번 colorTechCounts)의 겉지 색만. 속지·블라인드는 바탕(거르지 않음)
//  - 맞는 색이 없는 원단은 버리지 않고 뒤로 (3장이 안 차면 기존 추천으로 채움)
// ==============================================================
const COLOR_ACCENT_TECHS = {
    value: ['deep'],
    deep: ['deep'], muted: ['muted'], temp: ['temp'], vivid: ['vivid'],
    point: POINT_AXIS_ORDER.slice(), color: POINT_AXIS_ORDER.slice(),
    tint: ['muted'], analog: ['muted'], opp: ['temp'], warm: ['temp'], cool: ['temp'], sat: ['vivid'], split: ['vivid'], comp: ['vivid']
};
// 공식 포인트 4축 이름 · 설명 · 이유 (394번 · 문서 #921)
const POINT_TECH_TERM = {
    deep: '깊이 있는 짙은 색',
    muted: '차분한 색감',
    temp: '분위기를 바꾸는 색',
    vivid: '또렷한 취향 색',
    value: '깊이 있는 짙은 색'
};
const POINT_TECH_SAY = {
    deep: '깊이 있는 짙은 색 · 밝은 벽 옆에 짙은 색으로 중심을 잡아 공간이 차분하고 깊이 있어 보이는 색',
    muted: '차분한 색감 · 회색기가 살짝 섞여 큰 창에 걸어도 튀지 않고 오래 편한 색',
    temp: '분위기를 바꾸는 색 · 바탕과 다른 온도의 색감으로 공간 분위기를 자연스럽게 바꾸는 색',
    vivid: '또렷한 취향 색 · 벽·바닥과 뚜렷하게 구분되어 창가에 먼저 시선이 가는 색'
};
const POINT_TECH_DESC = {
    deep: '밝은 벽 옆에 짙은 색으로 중심을 잡습니다. 색상 충돌 없이 공간이 차분하고 깊이 있어 보입니다.',
    muted: '회색기가 살짝 섞인 차분한 색감입니다. 큰 창에 걸어도 튀지 않고 오래 편하게 보입니다.',
    temp: '집 바탕과 다른 온도의 색감을 더합니다. 커튼 하나로 공간 분위기가 자연스럽게 달라집니다.',
    vivid: '벽·바닥과 뚜렷하게 구분되는 색입니다. 공간에 들어서면 창가에 먼저 시선이 갑니다.',
    value: '밝은 벽 옆에 짙은 색으로 중심을 잡습니다. 색상 충돌 없이 공간이 차분하고 깊이 있어 보입니다.'
};
// 블라인드·겉지 공통 포인트 4축 후보 (394번)
const BLIND_GRAY_TECHS = POINT_AXIS_ORDER.slice();
function blindGrayPool(mc, room) {
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor)) return null;
    const hInfo = houseTypeOf(mc, room), cols = seatPoolColors('블라인드', room), out = [];
    cols.forEach(c => {
        const ax = pointAxisMatches(mc, c, room, hInfo);
        POINT_AXIS_ORDER.forEach(k => { if (ax[k]) out.push(Object.assign({}, c, { tech: k, e: ax.deWall })); });
    });
    return out;
}
// 이 공간에서 고를 수 있는 포인트 4축 (후보 원단이 있는 축만, 실패 적은 순서 — 394번)
function pointTechOptions(mc, category, room) {
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor)) return [];
    const hInfo = houseTypeOf(mc, room), cols = seatPoolColors(category === '블라인드' ? '블라인드' : '겉지', room);
    const has = {};
    cols.forEach(c => {
        const ax = pointAxisMatches(mc, c, room, hInfo);
        POINT_AXIS_ORDER.forEach(k => { if (ax[k]) has[k] = true; });
    });
    return POINT_AXIS_ORDER.filter(k => has[k]).map(k => ({ key: k, term: POINT_TECH_TERM[k] }));
}
// 포인트 방식 설명 화면 (146·394번): 그 축으로 고를 수 있는 원단 색 몇 개(CIEDE2000 >= 8)와 쉬운 풀이
function pointTechPreview(mc, category, key, n, room) {
    const k = normPointTech(key) || key;
    const toHex = c => c.hex || ((window.RoomColor && window.RoomColor.labToHex) ? window.RoomColor.labToHex(c.L, c.a, c.b) : null);
    const picks = [];
    if (mc && seatLabOk(mc.wall) && seatLabOk(mc.floor) && POINT_AXIS_ORDER.includes(k)) {
        const hInfo = houseTypeOf(mc, room);
        const cols = seatPoolColors(category === '블라인드' ? '블라인드' : '겉지', room)
            .filter(c => pointAxisMatches(mc, c, room, hInfo)[k])
            .sort((x, y) => pointAxisScore(k, x, mc, room) - pointAxisScore(k, y, mc, room));
        cols.forEach(c => {
            if (picks.length >= (n || 4)) return;
            if (picks.some(p => techDE2000(p, c) < 8)) return;
            picks.push(c);
        });
    }
    let say = POINT_TECH_DESC[k] || '';
    if (category === '블라인드') say = say.replace(/커튼 하나로/g, '블라인드 하나로');
    return { term: POINT_TECH_TERM[k] || '', say, hexes: picks.map(toHex).filter(Boolean) };
}
// ==============================================================
// 세 자리 엔진 (188·394번): 4막 새 화면(189번)이 쓸 겉지 "색 한 장"과 속지 "빛 한 장" 계산
// ==============================================================
const SEAT_CFG = {
    R: 8, RDark: 10,        // 자리 반경(밝기 차이는 0.7배로 셈). "완전히 어둡게요"일 때만 한 걸음 넓힘
    step: 8,                // 한 톤 = 밝기 8 (밝게·진하게)
    tolMid: 8, tol: 5,      // 사이는 이어주는 색에서 밝기 ±8 안, 밝게·진하게는 목표 ±5 안에서 가장 가까운 곳
    gapL: 3,                // 자리 색끼리 밝기 차이: 밝게는 사이보다 3 이상 밝게, 진하게는 3 이상 진하게
    minN: 3,                // 자리 두께: 원단 3종 이상이어야 자리(넓어 보이게·차분하게, 속지 첫 장). 포인트는 1종도 자리
    wR: 9,                  // 차분하게 자리 반경
    pointCMax: 38,          // 포인트 최대 채도 (394번: 초고채도 원색 제외)
    pointDE: [12, 28, 46],  // 포인트 벽 최소 색 차이(CIEDE2000, 394번)
    pointDeepL: 25,         // 깊이 있는 짙은 색 최소 밝기 차 (394번)
    pointMid: [20, 36, 54], // 세기마다 띠 가운데
    grayCMin: 6.5,          // 포인트 최소 채도 (394번)
    grayCMax: 38,           // 포인트 최대 채도 (394번)
    sameColorDE: 3.0        // 400번(결정 #658): 눈으로 거의 같은 색 범위(CIEDE2000 3.0 이내) 내 주력 원단 우선 정렬
};
// 겉지 빛 가림 맞음 정도: calculateFabricMatchScore의 빛 차단 표와 같은 숫자 (3 이상 맞음 · 0~2 괜찮음 · 음수 맨 뒤)
const SEAT_BLOCK = {
    dark: { full: 10, life: 2, mid: -2, none: -3, unknown: -1 },
    soft: { full: 1, life: 4, mid: 3, none: 0, unknown: 0 },
    light: { full: -1, life: 1, mid: 3, none: 3, unknown: 1 }
};
const SEAT_BLIND_BLOCK = { dark: { full: 10, none: -3, see: -5 }, soft: { full: 2, none: 4, see: 1 }, light: { full: -1, none: 2, see: 4 } };      // 298번: 블라인드 자리 안 순서 — 암막 · 일반 · 투시(blindLight). 원단 화면 점수(블라인드 빛 가림)와 같은 값
function seatLabOk(c) { return !!c && typeof c.L === 'number' && typeof c.a === 'number' && typeof c.b === 'number'; }
// 395번: seatCalm · seatWeight · seatSheer 색 거리를 CIEDE2000으로 통일 (623색 6집 검증)
function seatDE(p, c) { return techDE2000(p, c); }
function seatName(c) { const p = (typeof proColorName === 'function') ? proColorName(c.L, c.a, c.b) : null; return p ? p.ko : ''; }      // 182번: 손님 색 이름 = 색 사전
function seatBridge(mc) {
    if (seatLabOk(mc.bridge)) return mc.bridge;
    if (window.RoomColor && RoomColor.bridgeOf) return RoomColor.bridgeOf(mc.wall, mc.floor, mc.bridgeK);
    return { L: (mc.wall.L + mc.floor.L) / 2, a: (mc.wall.a + mc.floor.a) / 2, b: (mc.wall.b + mc.floor.b) / 2 };
}
// 원단 하나에 색 하나씩 펼친 목록 (거름: 판매가·색값은 categoryPool이, 빛 가림은 여기서)
function seatPoolColors(category, room) {
    let pool = [];
    try { pool = window.concierge && window.concierge.categoryPool ? window.concierge.categoryPool(category) : []; } catch (e) { pool = []; }
    if (category === '블라인드' && room) {      // 298번: 고른 종류(콤비 · 롤)의 원단만(blindKindPool) · '완전히 어둡게요'면 암막 블라인드만 — 3종이 안 되면 거르지 않음(181번 겉지와 같게)
        pool = blindKindPool(pool, room, category);
        if (room.lightBlock === 'dark') { const full = pool.filter(f => blindLight(f) === 'full'); if (full.length >= 3) pool = full; }
    }
    if (category === '겉지' && room && room.lightBlock === 'dark') {      // 181번: 완전 암막만, 3종이 안 되면 거르지 않음(순서로 맨 앞)
        const full = pool.filter(f => blackoutLevel(f) === 'full');
        if (full.length >= 3) pool = full;
    }
    const out = [];
    pool.forEach(f => {
        const isBlind = category === '블라인드';
        const isWood = isBlind && typeof blindKind === 'function' && blindKind(f) === 'wood';      // 394·395번
        getFabricColors(f.id).filter(colorHasLab).forEach(c => {
            out.push({ f, id: f.id, fabric: f.name, color: c.name, hex: c.hex || null, L: c.light, a: c.a, b: c.b, isWood, isBlind });
        });
    });
    out.side = category === '블라인드' ? 'blind' : (category === '속지' ? 'sheer' : 'drape');      // 298번: 포인트 기법 표(colorTechCounts)에서 읽을 줄
    return out;
}
// 목표 점 p에서 반경 r 안의 원단(원단마다 가장 가까운 색 하나) → 자리 이름 = 가깝고 많은 색 사전 이름
function seatRegion(p, cols, r) {
    const best = {};
    cols.forEach(c => { const d = seatDE(p, c); if (d <= r && (!best[c.id] || d < best[c.id].d)) best[c.id] = Object.assign({}, c, { d }); });
    const list = Object.keys(best).map(k => best[k]);
    if (!list.length) return null;
    const w = {};
    list.forEach(c => { const n = seatName(c) || '?'; w[n] = (w[n] || 0) + 1 / (1 + c.d); });
    const name = Object.keys(w).sort((x, y) => w[y] - w[x])[0];
    const rep = list.filter(c => seatName(c) === name).sort((x, y) => x.d - y.d)[0];      // 자리 색 = 그 이름 색 중 가운데에 가장 가까운 것
    return { name, n: list.length, items: list, p, rep };
}
// 400번(결정 #658): 표준 창(가로 300 × 세로 235cm, 2배 주름, 기본 레일, 밑단 시접, 형상기억 끔) 실제 판매가
function stdWindowPrice(fab) {
    if (!fab || !(fab.price > 0) || fab.sampleOnly) return 0;
    if (typeof Pricing !== 'undefined' && typeof Pricing.priceItem === 'function') {
        const rates = (typeof optionRatesNow === 'function') ? optionRatesNow('rail') : null;
        const stdItem = { width: 300, height: 235, pleat: 2, pleatType: '', installType: 'rail', floorGap: 0, hotelFit: false, leadBand: false, shapeFee: 0, hwPrice: (typeof hwPriceOf === 'function') ? hwPriceOf('rail') : 0, rates };
        const unitFab = Object.assign({}, fab, { extra: null, noShapeAlways: true });
        const pr = Pricing.priceItem(stdItem, unitFab);
        if (pr && pr.curtainSubtotal > 0) return pr.curtainSubtotal;
    }
    return Number(fab.price) || 0;
}
// 400번(결정 #658): 표준 창 실제 판매가로 종류별 실속(하위 1/3 · prio 1) · 주력(중간 1/3 · prio 0) · 프리미엄(상위 1/3 · prio 2) 3구간 구분
let _mainstreamCache = { key: '', map: {} };
function fabricMainstreamMap(list) {
    const src = list || (typeof FABRIC_DB !== 'undefined' ? FABRIC_DB : []);
    if (!list) {
        const ck = src.length + '|' + src.map(f => f.id + ':' + (f.price || 0) + ':' + (isCustomerHidden(f) ? 1 : 0)).join(',');
        if (_mainstreamCache.key === ck) return _mainstreamCache.map;
        const map = fabricMainstreamMap(src);
        _mainstreamCache = { key: ck, map };
        return map;
    }
    const groups = {}, out = {};
    src.forEach(f => {
        if (!f || isCustomerHidden(f) || f.sampleOnly) return;
        const sp = stdWindowPrice(f);
        if (!(sp > 0)) return;
        const gk = f.categoryType === '블라인드' ? ('블라인드|' + (blindKind(f) || 'etc')) : (f.categoryType || '기타');
        (groups[gk] = groups[gk] || []).push({ id: f.id, sp });
    });
    Object.keys(groups).forEach(k => {
        const g = groups[k], prices = g.map(x => x.sp).sort((a, b) => a - b), n = prices.length;
        if (n < 3) {
            g.forEach(x => { out[x.id] = { tier: 'mid', prio: 0, stdPrice: x.sp }; });
            return;
        }
        const t1 = prices[Math.ceil(n / 3) - 1], t2 = prices[Math.ceil(2 * n / 3) - 1];
        g.forEach(x => {
            const tier = x.sp <= t1 ? 'low' : (x.sp <= t2 ? 'mid' : 'high');
            const prio = tier === 'mid' ? 0 : (tier === 'low' ? 1 : 2);
            out[x.id] = { tier, prio, stdPrice: x.sp };
        });
    });
    return out;
}
// 400번(결정 #658): 같은 색 범위(CIEDE2000 ≤ maxDE) 묶음 안에서만 주력(0) → 실속(1) → 프리미엄(2) → 기존 순서로 재정렬
function orderMainstreamSameColor(list, maxDE, keepFirst) {
    if (!list || list.length < 2) return list || [];
    const lim = typeof maxDE === 'number' ? maxDE : SEAT_CFG.sameColorDE;
    const tiers = fabricMainstreamMap();
    const prioOf = x => { const t = tiers[x.id]; return t ? t.prio : 1; };
    const indexed = list.map((item, idx) => ({ item, idx }));
    const out = [];
    if (keepFirst && indexed.length) out.push(indexed.shift().item);
    let rest = indexed;
    while (rest.length) {
        const anchor = rest.shift();
        const cluster = [anchor], next = [];
        rest.forEach(entry => {
            const de = (seatLabOk(anchor.item) && seatLabOk(entry.item)) ? seatDE(anchor.item, entry.item) : Infinity;
            if (de <= lim) cluster.push(entry);
            else next.push(entry);
        });
        if (cluster.length > 1) {
            cluster.sort((a, b) => prioOf(a.item) - prioOf(b.item) || a.idx - b.idx);
        }
        cluster.forEach(e => out.push(e.item));
        rest = next;
    }
    return out;
}
// 자리 안 순서: 빛 가림 맞음 → 손님 결 → (열어 두는 포인트는 가구 연결 우선) → 자리/가구 가까운 순 + 같은 색(ΔE ≤ 3.0) 내 주력 우선 (395·400번)
function roomIsPointOpen(room) {
    if (!room || room.pointOpen !== 'open') return false;
    const pres = (room.ownTaste && room.ownPres) ? room.ownPres : ((typeof houseTaste === 'object' && houseTaste) ? houseTaste.pres : null);
    return room.colorStrength === 'point' || pres === 'point';
}
function seatOrder(items, room) {
    const t = SEAT_BLOCK[room && room.lightBlock];
    const bt = SEAT_BLIND_BLOCK[room && room.lightBlock], isBlind = f => !!f && f.categoryType === '블라인드';      // 298번: 블라인드는 암막 · 일반 · 투시로, 겉지 결 취향은 안 봄
    const fitOf = f => { const bl = isBlind(f); if (bl ? !bt : !t) return 1; const s = bl ? (bt[blindLight(f)] || 0) : t[blackoutLevel(f) || 'unknown']; return s >= 3 ? 0 : (s >= 0 ? 1 : 2); };
    const feel = (room && room.drapeFeel) || ({ smooth: 'smooth', texture: 'natural', fluffy: 'cozy' })[room && room.ownTex] || null;
    const feelOf = f => { const v = feel && !isBlind(f) ? drapeFeelFit(f, feel) : null; return v == null ? 1 : (v >= 0.5 ? 0 : 1); };
    const mc = room && room.measuredColor;
    const openPt = roomIsPointOpen(room);
    const sorted = items.map(c => {
        const fi = mc ? pointFurInfo(mc, c) : null;
        const furRank = (openPt && !isBlind(c.f) && fi) ? (fi.linked ? 0 : 1) : 0;
        const furAdj = (!openPt && fi && fi.linked) ? -Math.min(2.5, Math.max(0.5, (18 - Math.min(fi.minDE, 18)) * 0.14)) : 0;
        return Object.assign({}, c, { fitRank: fitOf(c.f), feelRank: feelOf(c.f), furRank, ordD: (c.d || 0) + furAdj });
    }).sort((x, y) => x.fitRank - y.fitRank || x.feelRank - y.feelRank || x.furRank - y.furRank || x.ordD - y.ordD);
    // 400번: 같은 (빛가림 · 결 · 가구연결) 조건 묶음 안에서만 같은 색 범위(ΔE ≤ 3.0) 주력 원단 우선 적용
    const ordered = [];
    for (let i = 0; i < sorted.length; ) {
        const gKey = sorted[i].fitRank + '|' + sorted[i].feelRank + '|' + sorted[i].furRank;
        let j = i + 1;
        while (j < sorted.length && (sorted[j].fitRank + '|' + sorted[j].feelRank + '|' + sorted[j].furRank) === gKey) j++;
        orderMainstreamSameColor(sorted.slice(i, j), SEAT_CFG.sameColorDE, false).forEach(c => ordered.push(c));
        i = j;
    }
    return ordered.map(c => ({ id: c.id, fabric: c.fabric, color: c.color, hex: c.hex, L: c.L, a: c.a, b: c.b, fit: ['맞음', '괜찮음', '뒤'][c.fitRank], tech: c.tech || null }));
}
// 자리 한 칸으로 정리
function seatOut(key, label, axis, reg, room) {
    if (!reg) return null;
    const rep = reg.rep || reg.items[0];
    return { key, label, axis, name: reg.name, hex: rep.hex, L: rep.L, a: rep.a, b: rep.b, tech: rep.tech || null, n: reg.n, fabrics: seatOrder(reg.items, room) };
}
// 스며들게: 벽–바닥 선을 따라 밝게 / 사이 / 진하게
function seatCalm(mc, cols, room) {
    const w = mc.wall, fl = mc.floor, br = seatBridge(mc), R = room && room.lightBlock === 'dark' ? SEAT_CFG.RDark : SEAT_CFG.R;
    const v = { L: fl.L - w.L, a: fl.a - w.a, b: fl.b - w.b };
    const k = Math.abs(v.L) >= 4 ? 1 / v.L : 0;      // 밝기 1 옮길 때 a·b도 선을 따라. 벽·바닥 밝기가 거의 같으면 밝기만
    const pt = s => ({ L: br.L + s, a: br.a + v.a * s * k, b: br.b + v.b * s * k });
    const stops = [];
    for (let s = -30; s <= 30; s++) { const r = seatRegion(pt(s), cols, R); if (r && r.n >= SEAT_CFG.minN) stops.push({ s, r }); }
    const pick = (t, used, tol, ok) => {
        let b = null;
        stops.forEach(x => { const d = Math.abs(x.s - t); if (d <= tol && !used.has(x.r.name) && (!ok || ok(x.r.rep)) && (!b || d < b.d)) b = { d, s: x.s, r: x.r }; });
        return b;
    };
    const used = new Set();
    const mid = pick(0, used, SEAT_CFG.tolMid); if (mid) used.add(mid.r.name);
    const base = mid ? mid.s : 0;
    const G = SEAT_CFG.gapL, ref = mid ? mid.r.rep : null;
    const lt = pick(base + SEAT_CFG.step, used, SEAT_CFG.tol, c => !ref || c.L >= ref.L + G); if (lt) used.add(lt.r.name);
    const top = ref || (lt ? lt.r.rep : null);
    const dk = pick(base - SEAT_CFG.step, used, SEAT_CFG.tol, c => !top || c.L <= top.L - G);
    return [seatOut('light', '밝게', 'line', lt && lt.r, room), seatOut('mid', '사이', 'line', mid && mid.r, room), seatOut('deep', '진하게', 'line', dk && dk.r, room)];
}
// 차분하게(짙은 톤): 벽·바닥 중 어두운 쪽보다 아래(L <= 42, C <= 12)에서 기운 셋 (394번 정렬)
function seatWeight(mc, cols, room) {
    const w = mc.wall, fl = mc.floor, br = seatBridge(mc);
    const Lt = Math.max(32, Math.min(w.L, fl.L, 45) - 3);
    const ch = Math.hypot(br.a, br.b);
    const hs = ch > 2 ? { a: br.a / ch * 6, b: br.b / ch * 6 } : { a: 0, b: 0 };
    const targets = [['warm', '따뜻한 짙음', { L: Lt, a: 5, b: 10 }], ['house', '이 집 기운 짙음', { L: Lt, a: hs.a, b: hs.b }], ['cool', '차가운 짙음', { L: Lt, a: -2, b: -10 }]];
    const lowC = cols.filter(c => Math.hypot(c.a, c.b) <= POINT_CFG.weightCMax);
    const baseCols = lowC.length >= SEAT_CFG.minN ? lowC : cols;
    const used = new Set();
    return targets.map(([key, label, p]) => {
        let got = null;
        [0, -4, 4, -8, 8].some(dL => {      // 두께가 모자라면 밝기를 한 걸음씩 옮겨 다시
            const r = seatRegion({ L: p.L + dL, a: p.a, b: p.b }, baseCols.filter(c => !used.has(seatName(c))), SEAT_CFG.wR);
            if (r && r.n >= SEAT_CFG.minN) { got = r; return true; }
            return false;
        });
        if (got) used.add(got.name);
        return seatOut(key, label, 'depth', got, room);
    });
}
// 벽과의 색 차이: CIEDE2000 통일 (394번)
function seatWallDE(w, c) { return techDE2000(w, c); }
function seatPoint(mc, cols, room, poolOnly) {      // 394번: 새 포인트 4축(deep · muted · temp · vivid) 통합 후보
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor)) return [null, null, null];
    let r = null;
    try { r = colorTechCounts(mc, null, room); } catch (e) { r = null; }
    const hInfo = houseTypeOf(mc, room);
    const pool = [];
    (cols || []).forEach(c => {
        const ax = pointAxisMatches(mc, c, room, hInfo);
        const tech = POINT_AXIS_ORDER.find(k => ax[k]);
        if (tech) pool.push(Object.assign({}, c, { tech, e: ax.deWall }));
    });
    if (poolOnly) return pool;
    let lack = null;
    try { const wb = r && pointWants(mc, room, r).bold; if (wb && wb.t && POINT_NEAR_SAY[wb.want] && !pool.some(c => pointFamilyOf(c) === wb.want)) lack = wb; } catch (e) { lack = null; }
    const B = SEAT_CFG.pointDE, MID = SEAT_CFG.pointMid, used = new Set();
    return [['soft', '은근히'], ['clear', '또렷이'], ['bold', '과감히']].map(([key, label], i) => {
        const lo = B[i], hi = i + 1 < B.length ? B[i + 1] : Infinity, mid = MID[i];
        const byName = {};
        pool.filter(c => c.e >= lo && c.e < hi).forEach(c => {
            const n = seatName(c) || '?', o = byName[n] = byName[n] || { name: n, ids: new Set(), sum: 0, items: [] };
            o.ids.add(c.id); o.sum += c.e; o.items.push(c);
        });
        const off = o => Math.abs(o.sum / o.items.length - mid);
        let names = Object.keys(byName).map(k => byName[k]).sort((x, y) => y.ids.size - x.ids.size || off(x) - off(y));
        if (key === 'bold' && lack) { const dn = o => Math.min(...o.items.map(c => seatWallDE(lack.t, c))); names = names.slice().sort((x, y) => dn(x) - dn(y)); }
        const top = names.find(o => !used.has(o.name));
        if (!top) return null;
        used.add(top.name);
        const items = [], fids = new Set();
        [top].concat(names.filter(o => o !== top)).forEach(o => o.items
            .slice().sort((x, y) => Math.abs(x.e - mid) - Math.abs(y.e - mid))
            .forEach(c => { if (!fids.has(c.id)) { fids.add(c.id); items.push(Object.assign({}, c, { d: items.length })); } }));
        return seatOut(key, label, 'strength', { name: top.name, n: items.length, items, rep: items[0] }, room);
    });
}
// 394번: 새 포인트 4축 자리 — 실패 적은 순(deep · muted · temp · vivid), 후보 0색 축 자동 숨김
function seatDrapeTechs(room, cat) {
    const mc = room && room.measuredColor;
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor)) return null;
    const hInfo = houseTypeOf(mc, room);
    const cols = seatPoolColors(cat || '겉지', room);
    const byAxis = { deep: [], muted: [], temp: [], vivid: [] };
    cols.forEach(c => {
        const ax = pointAxisMatches(mc, c, room, hInfo);
        POINT_AXIS_ORDER.forEach(k => {
            if (ax[k]) byAxis[k].push(Object.assign({}, c, { tech: k, e: ax.deWall }));
        });
    });
    const seats = POINT_AXIS_ORDER.map(k => {
        const all = byAxis[k].slice().sort((x, y) => pointAxisScore(k, x, mc, room) - pointAxisScore(k, y, mc, room));
        const items = [], fids = new Set();
        all.forEach(c => { if (!fids.has(c.id)) { fids.add(c.id); items.push(Object.assign({}, c, { d: items.length })); } });
        if (!items.length) return null;
        return seatOut(k, POINT_TECH_TERM[k], 'tech', { name: POINT_TECH_TERM[k], n: items.length, items, rep: items[0] }, room);
    }).filter(Boolean);
    return seats.length ? { feel: 'point', house: hInfo.houseType, baseTemp: hInfo.baseTemp, seats, at: 0 } : null;
}
// 겉지 세 자리. room: 공간(measuredColor 벽·바닥 필요), feel: 'calm' | 'weight' | 'point'(없으면 room.ownPres)
//  → { feel, house, seats: [자리…](못 채운 자리는 빼서 두 장일 수 있음), gaps: [못 채운 자리 이름], at: 첫 장 번호 }. 못 하면 null
function seatDrape(room, feel, cat) {      // 298번: cat '블라인드'면 블라인드 원단으로(없으면 겉지)
    const mc = room && room.measuredColor;
    feel = feel || (room && room.ownPres) || null;
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor) || !['calm', 'weight', 'point'].includes(feel)) return null;
    const cols = seatPoolColors(cat || '겉지', room);
    const three = feel === 'calm' ? seatCalm(mc, cols, room) : (feel === 'weight' ? seatWeight(mc, cols, room) : seatPoint(mc, cols, room));
    const KEYS = { calm: ['light', 'mid', 'deep'], weight: ['warm', 'house', 'cool'], point: ['soft', 'clear', 'bold'] }[feel];
    const LABELS = { calm: ['밝게', '사이', '진하게'], weight: ['따뜻한 짙음', '이 집 기운 짙음', '차가운 짙음'], point: ['은근히', '또렷이', '과감히'] }[feel];
    const seats = three.filter(Boolean);
    const gaps = LABELS.filter((x, i) => !three[i]);      // 구색 신호(원단 들일 근거) — 저장은 안 함
    // 첫 장: 가운데 자리. 스며들게는 잇는 방향(linkDir)을 정했으면 그쪽
    let atKey = KEYS[1];
    if (feel === 'calm' && room.linkDir === 'wall') atKey = 'light';
    if (feel === 'calm' && room.linkDir === 'floor') atKey = 'deep';
    let at = seats.findIndex(s => s.key === atKey);
    if (at < 0) at = 0;
    let house = null;
    try { const r = colorTechCounts(mc); house = r ? r.house : null; } catch (e) { house = null; }
    return { feel, house, dark: room.lightBlock === 'dark', seats, gaps, at };
}
// ==============================================================
// 228번: 색으로 고르기 — 구성을 먼저 정하지 않고 색에서 출발해 모든 품목(겉지·속지·블라인드) 중 가까운 원단을 찾음 (11-13 사장님)
//  색 칸 = 색 사전 이름 하나. 앞 묶음 = 이 집 벽–바닥 선에 가까운 색(스며들게 쪽, 밝은 → 진한) · 뒷 묶음 = 나머지(흐린 색 먼저, 색상 차례, 밝은 → 진한)
//  구성 카드 = 그 색에 가장 가까운 원단 하나(색 차 CF_NEAR 안). 이중 커튼·겉지 커튼 = 겉지, 속지 커튼 = 속지, 블라인드 = 블라인드
//  거름: 판매가·색값·손님 추천 숨김은 categoryPool, 겉지 "완전히 어둡게요"는 seatPoolColors(181번), 겉지는 빛 가림 표(SEAT_BLOCK)에서 음수인 원단도 뺌.
//  "완전히 어둡게요"면 속지는 쓰지 않음(속지 커튼 카드 없음). 블라인드 종류 거름(blindKindPool)은 아직 종류를 안 골랐으니 쓰지 않음
// ==============================================================
const CF_NEAR = 8;      // 394번: 색으로 고르기 근접 매칭(CIEDE2000 <= 8)
const CF_COMPS = [['double', 'drape'], ['drape_only', 'drape'], ['sheer_only', 'sheer'], ['blind_only', 'blind']];      // 구성 → 원단 겹 (색 차가 같을 때 이 차례)
function colorFirstCols(room) {
    const t = SEAT_BLOCK[room && room.lightBlock];
    const drape = seatPoolColors('겉지', room).filter(c => !t || (t[blackoutLevel(c.f) || 'unknown'] || 0) >= 0);
    const sheer = room && room.lightBlock === 'dark' ? [] : seatPoolColors('속지', room);
    const blind = seatPoolColors('블라인드', room);
    return { drape, sheer, blind };
}
// 색 하나(c: L·a·b)와 이 집 벽·바닥의 관계 (394번): 새 포인트 4축 통합 + 일상 회색·그레이지 오경고 구제 B안
function colorFirstSeat(mc, c, room) {
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor) || !c || typeof c.L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return null;
    const hInfo = houseTypeOf(mc, room);
    const house = hInfo.houseType, baseTemp = hInfo.baseTemp;
    const w = mc.wall, br = seatBridge(mc), C = Math.hypot(c.a, c.b);
    const onLine = roomLinkDistance(c, Object.assign({}, mc, { bridge: br }), 'bridge') != null;
    const deWall = techDE2000(w, c);
    if (onLine || deWall < POINT_CFG.deMin) {
        return { feel: 'calm', key: c.L >= br.L + 4 ? 'light' : (c.L <= br.L - 4 ? 'deep' : 'mid'), tech: null, house, baseTemp };
    }
    const ax = pointAxisMatches(mc, c, room, hInfo);
    if (c.L <= POINT_CFG.weightLMax && C <= POINT_CFG.weightCMax) {
        return { feel: 'weight', key: c.b <= -3 ? 'cool' : (c.b >= 4 ? 'warm' : 'house'), tech: null, house, baseTemp };
    }
    if (ax.deep) return { feel: 'point', key: 'deep', tech: 'deep', house, baseTemp };
    if (ax.muted) return { feel: 'point', key: 'muted', tech: 'muted', house, baseTemp };
    if (ax.temp) return { feel: 'point', key: 'temp', tech: 'temp', house, baseTemp };
    if (ax.vivid) return { feel: 'point', key: 'vivid', tech: 'vivid', house, baseTemp };
    if (C > POINT_CFG.vividCMax) return { feel: 'none', key: 'strong', tech: null, house, baseTemp };
    // B안 보완 (394번): 일상 무채색·저채도 중성 톤은 오경고 대신 차분한 무난 톤(calm:neutral)으로 구제
    if (((!POINT_CHROMATIC_FAMS.includes(ax.fam) || (ax.h >= 40 && ax.h <= 100)) && C < 12) || C < POINT_CFG.mutedCMin) {
        return { feel: 'calm', key: 'neutral', tech: null, house, baseTemp };
    }
    return { feel: 'none', key: 'other', tech: null, house, baseTemp };
}
// 색 칸 하나의 구성 카드: 구성마다 가장 가까운 원단 하나 · CIEDE2000 가까운 순 (394번)
function colorFirstComps(cols, p) {
    const best = list => {
        let b = null;
        list.forEach(c => { const d = techDE2000(c, p); if (d <= CF_NEAR && (!b || d < b.d)) b = { id: c.id, color: c.color, hex: c.hex, L: c.L, a: c.a, b: c.b, d }; });
        return b;
    };
    const got = { drape: best(cols.drape), sheer: best(cols.sheer), blind: best(cols.blind) };
    return CF_COMPS.map(([comp, kind], i) => got[kind] ? Object.assign({ comp, kind, i }, got[kind]) : null).filter(Boolean)
        .sort((x, y) => x.d - y.d || x.i - y.i);
}
// room: 공간(measuredColor 벽·바닥 필요) → { chips: [{ name, hex, L, a, b, front, seat, link, comps }], at: 처음 짚인 칸 } · 벽·바닥 색이 없거나 칸이 없으면 null
function colorFirstChips(room) {
    const mc = room && room.measuredColor;
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor) || typeof proColorName !== 'function') return null;
    const cols = colorFirstCols(room);
    const groups = {};
    [].concat(cols.drape, cols.sheer, cols.blind).forEach(c => {
        const n = proColorName(c.L, c.a, c.b); if (!n || !n.ko) return;
        (groups[n.ko] = groups[n.ko] || { name: n.ko, ref: n, items: [] }).items.push(c);
    });
    const mcB = Object.assign({}, mc, { bridge: seatBridge(mc) });
    let chips = Object.keys(groups).map(k => {
        const g = groups[k], rep = g.items.slice().sort((x, y) => colorDistance(x, g.ref) - colorDistance(y, g.ref))[0];      // 칸 색 = 그 이름 기준 색에 가장 가까운 실제 원단 색
        const seat = colorFirstSeat(mc, rep, room);
        return { name: g.name, hex: rep.hex || '#efece6', L: rep.L, a: rep.a, b: rep.b, seat, front: !!seat && seat.feel === 'calm' && seat.key !== 'neutral', link: roomLinkDistance(rep, mcB, 'bridge'), comps: colorFirstComps(cols, rep) };      // 394번
    }).filter(x => x.comps.length);
    if (!chips.length) return null;
    const hue = x => (Math.atan2(x.b, x.a) * 180 / Math.PI + 360) % 360, gray = x => (Math.hypot(x.a, x.b) < 8 ? 1 : 0);
    const front = chips.filter(x => x.front).sort((x, y) => y.L - x.L);
    const back = chips.filter(x => !x.front).sort((x, y) => (gray(y) - gray(x)) || (gray(x) ? 0 : Math.floor(hue(x) / 30) - Math.floor(hue(y) / 30)) || y.L - x.L);      // 흐린 색 먼저, 그다음 색상 30°씩 · 같은 칸 안은 밝은 → 진한
    chips = front.concat(back);
    let at = 0, bd = Infinity;
    chips.forEach((x, i) => { if (x.front && x.link != null && x.link < bd) { bd = x.link; at = i; } });      // 처음 짚인 칸 = 벽–바닥을 가장 고요하게 잇는 색
    return { chips, at };
}
// 색으로 고른 겹의 원단 열림에 넣을 원단: 고른 원단 먼저, 그다음 같은 겹에서 그 색 가까운(CF_NEAR 안) 원단 — 원단마다 한 번, 가까운 순
//  kind: 'drape' | 'sheer' | 'blind' · cf: 공간의 colorFirst(L·a·b · fabricId · colorName) → [{ id, fabric, color, hex, L, a, b, grain }]
function colorFirstNear(room, kind, cf) {
    if (!cf || typeof cf.L !== 'number') return [];
    const cols = colorFirstCols(room)[kind] || [];
    const best = {};
    cols.forEach(c => { const d = techDE2000(c, cf); if (d <= CF_NEAR && (!best[c.id] || d < best[c.id].d)) best[c.id] = Object.assign({}, c, { d }); });
    const mine = cols.find(c => c.id === cf.fabricId && c.color === cf.colorName);
    if (mine) best[mine.id] = Object.assign({}, mine, { d: -1 });
    const cfSorted = Object.keys(best).map(k => best[k]).sort((x, y) => x.d - y.d);
    const cfOrdered = orderMainstreamSameColor(cfSorted, SEAT_CFG.sameColorDE, !!(cfSorted[0] && cfSorted[0].d < 0));      // 400번: 고른 원단 첫 자리 유지 + 같은 색 주력 우선
    return cfOrdered.map(c => ({ id: c.id, fabric: c.fabric, color: c.color, hex: c.hex, L: c.L, a: c.a, b: c.b, grain: kind === 'sheer' ? sheerGrain(c.f) : undefined }));
}

// 속지 빛 한 장의 네 장: 많이 비침 · 은은한 · 낮 가림 · 중지(거의 안 비침 원단). 장 이름은 안쪽 이름 — 손님 글은 189번
const SHEER_CARDS = [['light', '많이 비침'], ['medium', '은은한'], ['day', '낮 가림'], ['heavy', '중지']];
// 속지 결 셋: 린넨(소재 칸 linen) · 매끈(질감 smooth) · 결 있음(그 밖 — 부클 같은 도톰한 것도)
function sheerGrain(f) { return materialOf(f) === 'linen' ? 'linen' : (f && f.texture === 'smooth' ? 'smooth' : 'natural'); }
// room: 공간(privacy·lightLevel·sheerFeel·measuredColor) → { cards: [{ key, label, n, fabrics }](원단 없는 장은 뺌), gaps, at }
function seatSheer(room) {
    let pool = [];
    try { pool = window.concierge && window.concierge.categoryPool ? window.concierge.categoryPool('속지') : []; } catch (e) { pool = []; }
    const want = room && room.sheerFeel;      // smooth · textured · cozy(옛 "도톰" → 결 있음으로 읽음) · linen(191번) · any
    const wantG = want === 'smooth' ? 'smooth' : (want === 'linen' ? 'linen' : ((want === 'textured' || want === 'cozy') ? 'natural' : null));
    const grainRank = f => { if (!wantG) return 0; const g = sheerGrain(f); return (g === wantG || (wantG === 'natural' && g === 'linen')) ? 0 : 1; };
    const mc = room && room.measuredColor;
    const br = mc && seatLabOk(mc.wall) && seatLabOk(mc.floor) ? seatBridge(mc) : null;
    const all = SHEER_CARDS.map(([key, label]) => {
        let list = pool.filter(f => f.density === key);
        if (wantG === 'linen') list = list.filter(f => sheerGrain(f) === 'linen');      // 린넨을 고르면 린넨만
        const rawFabs = list.map(f => {
            const cs = getFabricColors(f.id).filter(colorHasLab);
            const c = br ? cs.slice().sort((x, y) => seatDE(br, { L: x.light, a: x.a, b: x.b }) - seatDE(br, { L: y.light, a: y.a, b: y.b }))[0] : cs[0];
            if (!c) return null;
            return { f, id: f.id, fabric: f.name, color: c.name, hex: c.hex || null, L: c.light, a: c.a, b: c.b, grain: sheerGrain(f), gr: grainRank(f), d: br ? seatDE(br, { L: c.light, a: c.a, b: c.b }) : 0 };
        }).filter(Boolean).sort((x, y) => x.gr - y.gr || x.d - y.d);
        // 400번: 같은 결 순위 안에서 같은 색 범위(ΔE ≤ 3.0) 주력 원단 우선
        const orderedFabs = [];
        for (let i = 0; i < rawFabs.length; ) {
            const gr = rawFabs[i].gr;
            let j = i + 1;
            while (j < rawFabs.length && rawFabs[j].gr === gr) j++;
            orderMainstreamSameColor(rawFabs.slice(i, j), SEAT_CFG.sameColorDE, false).forEach(x => orderedFabs.push(x));
            i = j;
        }
        const fabrics = orderedFabs.map(x => ({ id: x.id, fabric: x.fabric, color: x.color, hex: x.hex, L: x.L, a: x.a, b: x.b, grain: x.grain }));
        return { key, label, n: fabrics.length, fabrics };
    });
    // 첫 장 = 바깥 시선 답 (괜찮아요 → 많이 비침 · 조금 → 은은한 · 많이 → 낮 가림, 해가 덜 드는 창 + 많이 → 중지)
    const pv = room && room.privacy;
    let atKey = ({ open: 'light', some: 'medium', high: 'day' })[pv] || null;
    if (pv === 'high' && room.lightLevel === 'low') atKey = 'heavy';
    let ai = SHEER_CARDS.findIndex(x => x[0] === atKey);
    if (ai >= 0 && all[ai].n < SEAT_CFG.minN) {      // 첫 장이 얇으면 이웃 장으로 한 걸음(더 비치는 쪽 먼저)
        const nb = [ai - 1, ai + 1].find(i => i >= 0 && i < all.length && all[i].n >= SEAT_CFG.minN);
        if (nb !== undefined) ai = nb;
    }
    const firstKey = ai >= 0 ? all[ai].key : null;
    const cards = all.filter(c => c.n > 0);
    let at = cards.findIndex(c => c.key === firstKey);
    if (at < 0) at = 0;
    return { cards, gaps: all.filter(c => !c.n).map(c => c.label), at };
}
// ==============================================================
// 포인트 원하는 자리 (195번): 구색이 다 있다면 세기마다 와야 할 계열과 그 목표 색. 손님 화면·추천 점수에는 안 씀(구색 신호만)
//  계열 = 색상각 방향 하나(가운데 색). 밝기·채도는 세기의 자(벽과의 색 차 띠 가운데)가 고름 → 은근히는 흐리고 밝은 판, 과감히는 짙고 맑은 판
//  숫자는 첫 판(노트상세 포인트_구색_비틀기인가_1109 3번 표의 가운데) — 견본 대 보며 다듬음
// ==============================================================
const POINT_FAMILY = [      // key, 이름, 가운데 색(밝기 · 채도 · 색상각)
    ['mustard', '머스타드·오커', 67, 32, 90], ['camel', '카멜·테라코타', 52, 27, 45], ['wine', '와인·버건디', 35, 27, 18],
    ['sage', '세이지·올리브', 62, 16, 125], ['teal', '틸·딥 그린', 42, 20, 180], ['navy', '네이비', 33, 11, 270],
    ['dblue', '더스티 블루', 60, 17, 250], ['rose', '더스티 로즈', 65, 16, 355]
];
const POINT_WANT_CFG = { darkL: 50, tMax: 1.6 };      // 가운데 밝기 50 아래 = 짙은 계열(과감히 몫) · 가운데 색 너머로는 1.6배까지만
// 계열 하나의 목표 색: 벽 밝기·무채색에서 가운데 색 쪽으로 곧게 가다가 벽과의 색 차가 m이 되는 곳(색상각은 계열 그대로)
function pointWantColor(w, fam, m) {
    const [, , Lc, Cc, h] = fam, rad = h * Math.PI / 180, T = colorTechCfg();
    const at = t => { const C = Cc * t; return { L: w.L + (Lc - w.L) * t, a: C * Math.cos(rad), b: C * Math.sin(rad), C }; };
    let lo = 0, hi = POINT_WANT_CFG.tMax;
    if (seatWallDE(w, at(hi)) < m) return null;      // 끝까지 가도 그 세기만큼 안 멀어짐
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (seatWallDE(w, at(mid)) < m) lo = mid; else hi = mid; }
    const p = at(hi);
    if (p.L < 15 || p.L > 97 || p.C > SEAT_CFG.pointCMax || p.C < (p.L < 45 ? T.pointCDark : T.pointC)) return null;      // 포인트로 안 보이는 색(너무 흐림·너무 셈)
    return { L: p.L, a: p.a, b: p.b };
}
// 집의 색 방향(색상각): 색 있는 집 = 기준색(colorTechCounts ref), 무채색·중성 집 = 포인트 숨은 기운(seatPoint와 같은 식: 웜·중립 95° · 쿨 250°)
function pointHouseHue(mc, room, r) {
    const hue = c => (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360;
    if (r.house === 'color' || r.houseType === 'vivid_wall') return hue(r.ref);
    const w = mc.wall, v = Math.hypot(w.a, w.b) >= 2 ? w : mc.floor;
    let tone = v.b < 0 ? 'cool' : (Math.hypot(v.a, v.b) >= 1.5 ? 'warm' : 'neutral');
    if (windowDirOf(room && room.windowDir).includes('N')) tone = tone === 'warm' ? 'neutral' : 'cool';
    return tone === 'cool' ? 250 : 95;
}
// 얼굴 색이 실제로 어느 계열인가(색상각이 가장 가까운 계열). 채도 8 아래는 '회색'
function pointFamilyOf(c) {
    if (!c || Math.hypot(c.a, c.b) < 8) return 'gray';
    const h = (Math.atan2(c.b, c.a) * 180 / Math.PI + 360) % 360, hd = x => { const d = Math.abs(x - h) % 360; return d > 180 ? 360 - d : d; };
    return POINT_FAMILY.slice().sort((x, y) => hd(x[4]) - hd(y[4]))[0][0];
}
// 209번: 세기마다 와야 할 계열과 목표 색 → { hue, soft: { want, t }, clear, bold } (want = 계열 key | null, t = {L,a,b} | null)
//  pointWantRecord(195번 기록)와 seatPoint(과감히 한 줄)가 같이 씀. 고르는 차례는 아래 기록 설명과 같음
function pointWants(mc, room, r) {
    const H = pointHouseHue(mc, room, r), w = mc.wall;
    const hd = x => { const d = Math.abs(x - H) % 360; return d > 180 ? 360 - d : d; };
    const near = POINT_FAMILY.slice().sort((x, y) => hd(x[4]) - hd(y[4]));
    const far = list => list.slice().sort((x, y) => hd(y[4]) - hd(x[4]));
    const ORDER = {
        soft: near,
        clear: far(POINT_FAMILY.filter(f => f[2] >= POINT_WANT_CFG.darkL)),
        bold: far(POINT_FAMILY.filter(f => f[2] < POINT_WANT_CFG.darkL))
    };
    const used = new Set(), out = { hue: H };
    ['soft', 'clear', 'bold'].forEach((key, i) => {
        let want = null, t = null;
        ORDER[key].some(f => { if (used.has(f[0])) return false; const c = pointWantColor(w, f, SEAT_CFG.pointMid[i]); if (!c) return false; want = f[0]; t = c; return true; });
        if (want) used.add(want);
        out[key] = { want, t };
    });
    return out;
}
// 209번: 과감히 얼굴을 목표 색 가까이 고르는 짙은 찬색 계열(seatPoint lack). 손님 장 한 줄은 11-12 사장님 결정으로 없앰(222번)
const POINT_NEAR_SAY = { teal: '딥 그린', navy: '네이비' };

// 공간 하나의 기록. room: measuredColor 벽·바닥 필요 → { v, house, wall, floor, feel, hue, soft, clear, bold } · 못 하면 null
//  세기마다 { want: 계열 key | null, t: [L,a,b] | null, face: 얼굴 이름 | null, fam: 얼굴 계열, f: [L,a,b] | null, d: 비틂 거리 | null }
//  고르는 차례: 은근히 = 집 방향에 가장 가까운 계열 · 또렷이 = 밝은·중간 계열 중 맞은편에 가장 먼 것 · 과감히 = 짙은 계열 중 맞은편에 가장 먼 것. 앞 세기에서 쓴 계열은 빼고, 목표 색이 포인트가 못 되면 다음 계열
function pointWantRecord(room) {
    const mc = room && room.measuredColor;
    if (!mc || !seatLabOk(mc.wall) || !seatLabOk(mc.floor)) return null;
    let r = null;
    try { r = colorTechCounts(mc); } catch (e) { r = null; }
    if (!r) return null;
    let seat = null;
    try { seat = seatDrape(room, 'point'); } catch (e) { seat = null; }
    const faces = {};
    ((seat && seat.seats) || []).forEach(s => { faces[s.key] = s; });
    const W = pointWants(mc, room, r), w = mc.wall;      // 209번: 계열 고르기는 pointWants 하나로 (값은 그대로)
    const r1 = x => Math.round(x * 10) / 10, arr = c => c ? [r1(c.L), r1(c.a), r1(c.b)] : null;
    const out = { v: 1, house: r.house, wall: seatName(w), floor: seatName(mc.floor), feel: (room.ownTaste && room.ownPres) || ((typeof getHouseTaste === 'function' && getHouseTaste()) || {}).pres || null, hue: Math.round(W.hue) };
    ['soft', 'clear', 'bold'].forEach(key => {
        const want = W[key].want, t = W[key].t;
        const fc = faces[key] || null, fl = fc && seatLabOk(fc) ? { L: fc.L, a: fc.a, b: fc.b } : null;
        out[key] = { want, t: arr(t), face: fc ? fc.name : null, fam: fl ? pointFamilyOf(fl) : null, f: arr(fl), d: (t && fl) ? Math.round(seatWallDE(t, fl)) : null };
    });
    return out;
}
const HARMONY_RANGE = 20;       // 색 잇기 점수가 0이 되는 거리(LINK_RANGE)와 같음
// 포인트 자리 (120번): 공간마다 정함. 그 공간의 겉지 또는 블라인드(공간 하나에는 둘 중 하나만 들어감). 'value'(무게감)는 겉지만
function pointSideOf(room, category) {
    if (!room || room.colorStrength !== 'point' || !room.colorAccent) return false;
    if (category === '겉지') return true;
    if (category === '블라인드') return room.colorAccent !== 'value';
    return false;
}
function colorPlanMode(room, category) {
    if (!room || !room.measuredColor) return null;
    if (room.colorStrength === 'point') return pointSideOf(room, category) ? 'point' : null;
    return room.linkDir ? 'harmony' : null;
}
let colorPointMemo = { key: '', t: 0, set: null };
function colorPointSet(mc, accent, side, room) {      // 394번: categoryPool 순회(캐시 오염 방지) · weight('value') 전용 분기 · 새 4축 통합
    side = side || 'drape';
    const key = JSON.stringify([mc.wall, mc.floor, mc.bridge, mc.bridgeK, mc.furniture, accent, side, windowDirOf(room && room.windowDir), (room && room.pointOpen) || '']);      // 395번
    if (colorPointMemo.key === key && Date.now() - colorPointMemo.t < 5000) return colorPointMemo.set;
    const set = new Set();
    const cat = side === 'blind' ? '블라인드' : (side === 'sheer' ? '속지' : '겉지');
    let pool = [];
    try { pool = window.concierge && window.concierge.categoryPool ? window.concierge.categoryPool(cat) : []; } catch (e) { pool = []; }
    if (mc && seatLabOk(mc.wall) && seatLabOk(mc.floor)) {
        if (accent === 'value') {      // 차분하게요(pres==='weight') 전용: seatWeight 기준(L <= Lt+6, C <= 12)과 정렬
            const maxL = Math.max(32, Math.min(mc.wall.L, mc.floor.L, 45) - 3) + 6;
            pool.forEach(f => getFabricColors(f.id).filter(colorHasLab).forEach(c => {
                if (c.light <= maxL && Math.hypot(c.a, c.b) <= POINT_CFG.weightCMax) set.add(f.id + '__' + c.name);
            }));
        } else {
            const keys = COLOR_ACCENT_TECHS[accent] || (normPointTech(accent) ? [normPointTech(accent)] : POINT_AXIS_ORDER);
            const hInfo = houseTypeOf(mc, room);
            pool.forEach(f => {
                const isWood = side === 'blind' && typeof blindKind === 'function' && blindKind(f) === 'wood';
                const isBlind = side === 'blind';
                getFabricColors(f.id).filter(colorHasLab).forEach(c => {
                    const ax = pointAxisMatches(mc, { L: c.light, a: c.a, b: c.b, isWood, isBlind }, room, hInfo);
                    if (keys.some(k => ax[k])) set.add(f.id + '__' + c.name);
                });
            });
        }
    }
    colorPointMemo = { key, t: Date.now(), set };
    return set;
}
function colorPlanAllows(fabric, c, room, category) {
    const mode = colorPlanMode(room, category);
    if (!mode) return true;
    if (!colorHasLab(c)) return false;
    if (mode === 'point') return colorPointSet(room.measuredColor, room.colorAccent, category === '블라인드' ? 'blind' : 'drape', room).has(fabric.id + '__' + c.name);      // 222번: room
    const d = roomLinkDistance({ L: c.light, a: c.a, b: c.b }, room.measuredColor, room.linkDir);
    return d != null && d < HARMONY_RANGE;
}
function colorPlanFits(fabric, room, category) {
    if (!colorPlanMode(room, category)) return true;
    return getFabricColors(fabric.id).some(c => colorPlanAllows(fabric, c, room, category));
}
// 이 계획(plan: { colorStrength, colorAccent, linkDir })이면 종류마다 맞는 원단 수 — 선택지를 후보 있는 것만 보이게
function colorPlanCount(room, plan, category) {
    const r = Object.assign({}, room, plan);
    let pool = [];
    try { pool = window.concierge && window.concierge.categoryPool ? window.concierge.categoryPool(category) : []; } catch (e) {}
    return pool.filter(f => colorPlanMode(r, category) && colorPlanFits(f, r, category)).length;
}
// 이 공간의 포인트 자리(겉지·블라인드)에 포인트 색이 들어갔는지 (160번, 최종 제안 문장용)
//  room: 상담 공간(취향은 여기서 입힘) · fabs: [{ k: '겉지'|'블라인드'|'커튼'|'속지', fabricId, colorName }]
//  포인트 공간이 아니거나(무게감 포함) 벽·바닥을 안 쟀거나 포인트 자리가 없으면 null / { held: true } / { held: false, empty: 이 집에 맞는 포인트 색이 책자에 하나도 없음 }
function pointHeldOf(room, fabs) {
    const r = (typeof roomWithSurveyTaste === 'function') ? roomWithSurveyTaste(room) : room;
    const mc = r && r.measuredColor;
    if (!r || r.colorStrength !== 'point' || r.colorAccent === 'value' || !mc || !mc.wall || !mc.floor) return null;
    const catOf = k => (k === '블라인드' ? '블라인드' : (k === '겉지' || k === '커튼' ? '겉지' : ''));
    const spots = (fabs || []).filter(f => f && f.fabricId && catOf(f.k) && pointSideOf(r, catOf(f.k)));
    if (!spots.length) return null;
    const held = spots.some(f => {
        const fab = FABRIC_DB.find(x => x.id === f.fabricId), c = fab && fabricColorOf(fab.id, f.colorName);
        return !!(fab && c && colorPlanAllows(fab, c, r, catOf(f.k)));
    });
    if (held) return { held: true };
    const empty = spots.every(f => colorPointSet(mc, r.colorAccent, catOf(f.k) === '블라인드' ? 'blind' : 'drape', r).size === 0);      // 222번: room
    return { held: false, empty };
}
