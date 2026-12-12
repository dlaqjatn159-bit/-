(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['fabric-colors.js']='20261511';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// fabric-colors.js — 원단 색 — 색 저장 · 톤 · 색 가져오기 · 원단 안 색 순서
//  정리 4단계(12-09): data.js에서 줄을 그대로 옮겨 옴(내용은 안 바뀜). 자료 · 상담 상태(FABRIC_DB · rooms …)는 data.js.
// ==============================================================
// ==============================================================
// 원단 색상 (샘플북에서 같은 원단이 번호별로 색이 다른 경우: 예) 블랑 1~10번)
//  - 색상은 번호(또는 이름)로 구분하고, 색마다 톤을 지정합니다. 가격은 원단 단위로 같습니다.
//  - 견적서·발주서에는 "블랑 3번"처럼 표시됩니다.
// ==============================================================
let __colorsCache = null;
// 엑셀용 글자 모양 ="01" → 01 (색 재기 파일이 번호 앞 0을 지키려고 이렇게 씀, 70번)
function stripExcelText(v) {
    if (v == null) return v;
    const m = /^\s*="(.*)"\s*$/.exec(String(v));
    return m ? m[1] : v;
}
function normalizeColorName(v) {
    const t = stripExcelText(v);
    const s = String(t == null ? '' : t).trim().replace(/\s+/g, ' ');
    if (!s) return '';
    const m = /^(\d+)\s*번?$/.exec(s);
    return m ? String(parseInt(m[1], 10)) : s;
}
// 견적서·카드에 붙는 색 표시. 번호는 그대로 두고(공급처 주문·사진 파일 이름 기준), 색 이름이 있으면 괄호로 덧붙임
// 예) " 1번 (그레이지)"
// 색이 하나뿐인 원단(포아 POA1처럼 번호마다 다른 원단)은 번호를 빼고 색 이름만: "POA1 (화이트)" (10-17, "POA1 1번" 겹침 고침)
function colorSuffix(name, fabricId) {
    const n = normalizeColorName(name);
    if (!n) return '';
    const label = fabricId ? colorLabelOf(fabricId, n) : '';
    const isNo = /^\d+$/.test(n);
    if (isNo && fabricId && getFabricColors(fabricId).length < 2) return label ? ` (${label})` : '';      // 번호일 때만 뺌 (글자로 된 색은 그대로)
    const base = isNo ? ` ${n}번` : ` ${n}`;
    return label ? `${base} (${label})` : base;
}
// 날짜 글자 2026-10-31 (그 기기의 날짜 기준). 견적 날짜·서류·CSV·백업 파일 이름이 함께 씀 (130-1번에서 app.js에서 옮겨 와 한 곳으로)
function localYmd(d) { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
// 원단의 그 색 하나 꺼내기(번호·이름 다듬어 맞춤). 없으면 undefined (130-1번에서 9곳을 하나로)
function fabricColorOf(fabricId, name) {
    return getFabricColors(fabricId).find(x => x.name === normalizeColorName(name));
}
// 색 이름(예: 그레이지). 고객에게 보여주는 이름일 뿐, 색을 구분하는 기준은 번호
function colorLabelOf(fabricId, name) {
    const c = fabricColorOf(fabricId, name);
    return (c && c.label) ? c.label : '';
}
function setColorLabel(id, name, label) {
    const c = ownFabricColors(id).find(x => x.name === normalizeColorName(name));
    if (!c) return;
    const v = String(label == null ? '' : label).trim().slice(0, 20);
    if (v) c.label = v; else delete c.label;
    saveColorsStore();
}
function colorsStore() {
    if (__colorsCache) return __colorsCache;
    try { const t = JSON.parse(RedamStore.get(STORE_KEYS.colors)); __colorsCache = (t && typeof t === 'object') ? t : {}; } catch (e) { __colorsCache = {}; }
    return __colorsCache;
}
function saveColorsStore() {
    try { RedamStore.set(STORE_KEYS.colors, JSON.stringify(colorsStore())); } catch (e) { console.warn('색상 저장 실패', e); }
    if (typeof assignRedamNumbers === 'function') assignRedamNumbers();      // 223번: 새 색이 생기면 리담 번호 (팩 불러오는 중엔 멈춤)
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}
function replaceColorsStore(obj) { __colorsCache = (obj && typeof obj === 'object') ? obj : {}; saveColorsStore(); }
function colorSort(a, b) {
    const na = /^\d+$/.test(a.name), nb = /^\d+$/.test(b.name);
    if (na && nb) return parseInt(a.name, 10) - parseInt(b.name, 10);
    if (na !== nb) return na ? -1 : 1;
    return a.name.localeCompare(b.name, 'ko');
}
function getFabricColors(id) {
    const store = colorsStore();
    if (store[id] && store[id].length > 0) return withAutoTones(store[id]);      // 302번: 톤 없는 색은 색 값으로 저절로(저장 안 함)
    const lent = borrowedColorsOf(id);
    return lent ? withAutoTones(lent.map(c => ({ ...c }))) : [];      // 빌려 온 색은 복사본으로만 보여 줌 (고쳐도 원래 주인 원단 색은 그대로, 54번)
}
// 보조 매칭: 색이 없는 원단이 같은 원단(다른 책자·다른 ID)의 색을 빌려 옴 (52번)
// 영문 품명 또는 한글 품명이 정리 후 "완전히 같을" 때만. 끝만 같은 이름은 안 빌림 (54번)
function borrowedColorsOf(id) {
    if (typeof FABRIC_DB === 'undefined' || !Array.isArray(FABRIC_DB)) return null;
    const store = colorsStore();
    const f = FABRIC_DB.find(x => x.id === id);
    if (!f) return null;
    const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
    const cEng = clean(f.engName), cName = clean(f.name);
    const pick = same => {
        const lists = [];
        FABRIC_DB.forEach(g => { if (g.id !== id && store[g.id] && store[g.id].length && same(g) && !lists.includes(store[g.id])) lists.push(store[g.id]); });
        if (lists.length === 1) return lists[0];
        // 같은 이름이 여럿이면 색 목록이 모두 같을 때만 (서로 다르면 어느 쪽 색인지 몰라 안 빌림)
        if (lists.length > 1 && lists.every(l => JSON.stringify(l) === JSON.stringify(lists[0]))) return lists[0];
        return null;
    };
    return (cEng && pick(g => clean(g.engName) === cEng)) || (cName && pick(g => clean(g.name) === cName)) || null;
}
// 색을 고칠 때(톤·이름·추가·지우기)는 이 원단 ID의 목록만. 빌려 온 색이면 먼저 이 원단 몫으로 복사해 둠 (54번)
function ownFabricColors(id) {
    const store = colorsStore();
    if (!store[id] || !store[id].length) {
        const lent = borrowedColorsOf(id);
        store[id] = lent ? lent.map(c => ({ ...c })) : [];
    }
    return store[id];
}
// 302번: 색 값(Lab)으로 톤을 저절로 (결정 #496). 저장하지 않고 읽을 때만 채움 — 사장님이 매긴 톤은 그대로, 사장님이 누르면 그것이 이김
//  11-29 서버 판 3: 사장님 톤 441색 중 433색(98%)과 같음. 문턱을 고치면 이 표 한 곳만 (근거 Claude outputs/작업/302번.md)
const AUTO_TONE = { deepL: 40, warmB: 4.75, coolB: -2, coolA: -3, warmA: 3 };
function autoColorTone(c) {
    if (!colorHasLab(c)) return null;
    if (c.light < AUTO_TONE.deepL) return 'deep';
    if (c.b >= AUTO_TONE.warmB) return 'warm';
    if (c.b <= AUTO_TONE.coolB || c.a <= AUTO_TONE.coolA) return 'cool';
    if (c.a >= AUTO_TONE.warmA) return 'warm';
    return 'neutral';
}
// 톤 없는 색에 저절로 톤을 입힌 복사본 목록 (입힌 색만 복사, toneAuto: true). 채울 것이 없으면 받은 목록 그대로
function withAutoTones(list) {
    if (!list.some(c => c && !c.tone && colorHasLab(c))) return list;
    return list.map(c => (c && !c.tone && colorHasLab(c)) ? Object.assign({}, c, { tone: autoColorTone(c), toneAuto: true }) : c);
}
function hasColorTones(id) { return getFabricColors(id).some(c => !!c.tone && !c.toneAuto); }      // 302번: 사장님이 매긴 톤만 (저절로 매긴 톤은 '분류함'으로 안 셈)
function addFabricColors(id, names) {
    const store = colorsStore(); const list = ownFabricColors(id);
    let added = 0;
    names.map(normalizeColorName).filter(Boolean).forEach(n => { if (!list.some(c => c.name === n)) { list.push({ name: n, tone: null }); added++; } });
    list.sort(colorSort); store[id] = list; saveColorsStore();
    return added;
}
function setColorTone(id, name, tone) {
    const c = ownFabricColors(id).find(x => x.name === normalizeColorName(name));
    if (!c) return;
    c.tone = (tone && TONE_LABELS[tone]) ? tone : null;
    saveColorsStore();
}
function removeFabricColor(id, name) {
    const store = colorsStore(); const n = normalizeColorName(name);
    store[id] = ownFabricColors(id).filter(c => c.name !== n);
    if (store[id].length === 0) delete store[id];
    saveColorsStore();
}
// 색상코드(#RRGGBB)와 색 값(붉은기 a · 노란기 b): 색상 입력표의 선택 열. 원단 찾기의 카드 색·채도·색조·비슷한 색·색 지도에 쓰임
function normalizeHexInput(v) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(v == null ? '' : v).trim());
    return m ? '#' + m[1].toUpperCase() : null;
}
function normalizeLabInput(v) {
    const s = String(v == null ? '' : v).trim().replace(',', '.').replace('−', '-');
    if (!s) return null;
    const n = Number(s);
    return (isFinite(n) && n >= -128 && n <= 128) ? Math.round(n * 10) / 10 : null;
}
// 블라인드 영문 품명 별칭 (52번). 콤비 책자 영문 품명 → 삼보텍스 책자 표기. 56번 짝 찾기에서도 씀
const BLIND_NAME_ALIASES = {
    'PAROTWIN': ['FAROTWINS', 'FAROTWIN', '파로트윈'],
    'FAROTWINS': ['PAROTWIN', 'FAROTWIN', '파로트윈'],
    'PARO': ['FARO', '파로'],
    'FARO': ['PARO', '파로'],
    'LINEN': ['UCLINEN', 'UC-LINEN', '린넨'],
    'UCLINEN': ['LINEN', '린넨'],
    'DAYNIGHT': ['DAYNIGHT', 'DAYNIGHTS', '데이나이트'],
    'BRIGHTBO': ['VBRITEBO', 'BRIGHTBO', '브라이트암막', 'VBRITE'],
    'VBRITEBO': ['BRIGHTBO', '브라이트암막'],
    'ALICEBO': ['ELISEBO', 'ALICEBO', '엘리스암막'],
    'ELISEBO': ['ALICEBO', '엘리스암막'],
    'VINCIBO': ['BINCHBO', 'VINCIBO', '빈치암막'],
    'BINCHBO': ['VINCIBO', '빈치암막'],
    'MARBLE': ['MABLE', '마블'],
    'MABLE': ['MARBLE', '마블']
};
// 색상 입력표(엑셀/CSV) 행을 읽어 반영: 열 이름에 "원단 ID", "색상", "톤"이 들어 있으면 됩니다. ("색 이름", "밝기", "색상코드", "붉은기", "노란기" 열은 있으면 읽음)
function importColorRows(rows) {
    rows = (rows || []).map(r => (r || []).map(stripExcelText)); // 칸마다 ="…" 겉모양 벗기기 (70번)
    let hi = -1;
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
        const t = (rows[i] || []).map(x => String(x == null ? '' : x)).join('|');
        if (t.includes('원단') && t.includes('ID') && t.includes('색상')) { hi = i; break; }
    }
    if (hi < 0) return { error: "머리글(원단 ID, 색상, 색상 톤)을 찾지 못했습니다." };
    saveUndoSnapshot('색상표 불러오기');
    const head = rows[hi].map(x => String(x == null ? '' : x));
    const iId = head.findIndex(h => h.includes('원단') && h.includes('ID'));
    const iExact = head.findIndex(h => h.trim() === '색상');                         // 딱 "색상"인 열이 먼저 ("색상코드"·"색상 톤"과 헷갈리지 않게)
    const iColor = iExact >= 0 ? iExact : head.findIndex(h => h.includes('색상') && !h.includes('톤') && !h.includes('파일') && !h.includes('코드'));
    const iOrderCode = head.findIndex(h => h.includes('주문코드') || h.includes('책자코드') || h.includes('원문코드') || h.includes('발주코드')); // 선택: 책자 원문 코드 (51번)
    const iTone = head.findIndex(h => h.includes('톤'));
    const iLabel = head.findIndex(h => h.includes('이름') && !h.includes('ID'));     // 선택: "색 이름"·"가까운 이름" 열
    const iLight = head.findIndex(h => h.includes('밝기'));                          // 선택: "밝기" 열 (L값 0~100)
    const iHex = head.findIndex(h => h.includes('색상코드'));                        // 선택: "색상코드" 열 (#RRGGBB)
    const iA = head.findIndex(h => h.includes('붉은기'));                            // 선택: "붉은기" 열 (a값)
    const iB = head.findIndex(h => h.includes('노란기'));                            // 선택: "노란기" 열 (b값)
    const iName = head.findIndex(h => h.trim() === '품명' || (h.includes('품명') && !h.includes('영') && !h.includes('ID'))); // 선택: 품명
    const iEng = head.findIndex(h => h.includes('영문') || h.includes('영어') || h.includes('eng')); // 선택: 영문품명
    const iSpec = head.findIndex(h => h.includes('규격') || h.includes('사이즈') || h.includes('비고')); // 선택: 규격/비고

    const next = {}; let colorCount = 0;
    const metaById = {};
    for (let i = hi + 1; i < rows.length; i++) {
        const r = rows[i] || [];
        const id = String(r[iId] == null ? '' : r[iId]).trim();
        const name = normalizeColorName(r[iColor]);
        if (!id || id.startsWith('(예시)') || !name) continue;

        if (!metaById[id]) {
            metaById[id] = {
                id,
                fabName: iName >= 0 ? String(r[iName] == null ? '' : r[iName]).trim() : '',
                engName: iEng >= 0 ? String(r[iEng] == null ? '' : r[iEng]).trim() : '',
                spec: iSpec >= 0 ? String(r[iSpec] == null ? '' : r[iSpec]).trim() : ''
            };
        }
        next[id] = next[id] || [];
        if (next[id].some(c => c.name === name)) continue;
        const entry = { name, tone: iTone >= 0 ? normalizeToneInput(r[iTone]) : null };
        const orderCode = iOrderCode >= 0 ? String(r[iOrderCode] == null ? '' : r[iOrderCode]).trim() : '';
        if (orderCode) entry.orderCode = orderCode;
        const label = iLabel >= 0 ? String(r[iLabel] == null ? '' : r[iLabel]).trim().slice(0, 20) : '';
        if (label) entry.label = label;
        const light = iLight >= 0 ? normalizeLightInput(r[iLight]) : null;
        if (light != null) entry.light = light;
        const hex = iHex >= 0 ? normalizeHexInput(r[iHex]) : null;
        if (hex) entry.hex = hex;
        const a = iA >= 0 ? normalizeLabInput(r[iA]) : null, b = iB >= 0 ? normalizeLabInput(r[iB]) : null;
        if (a != null && b != null) { entry.a = a; entry.b = b; }
        next[id].push(entry);
        colorCount++;
    }
    Object.keys(next).forEach(id => next[id].sort(colorSort));

    // FABRIC_DB와 다각도 매칭 (정확한 ID, 영문 품명, 한글 품명, 별칭 대조)
    const cleanKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');

    const store = colorsStore();
    const unlisted = new Set();
    let fabricDbUpdated = false;

    Object.keys(next).forEach(rawId => {
        const meta = metaById[rawId] || { id: rawId };
        const colors = next[rawId];
        store[rawId] = colors; // 기본 ID 저장

        // FABRIC_DB에서 일치하는 원단 탐색
        //  - 표의 원단 ID와 똑같은 원단이 있으면 그 원단에만 넣음 (삼보텍스·콤비를 합친 뒤 다시 2장이 되지 않게, 56번)
        const exact = (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB.filter(f => f.id === rawId) : [];
        const matchedFabrics = exact.length ? exact : (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB.filter(f => {
            if (f.id === rawId) return true;
            if (meta.fabName && f.name === meta.fabName) return true;
            if (meta.engName) {
                const cEng = cleanKey(meta.engName);
                const fEng = cleanKey(f.engName);
                const fName = cleanKey(f.name);
                if (fEng && fEng === cEng) return true;
                if (fName && fName === cEng) return true;
                const aliases = BLIND_NAME_ALIASES[cEng] || [];
                if (aliases.some(a => cleanKey(a) === fName || cleanKey(a) === fEng)) return true;
            }
            if (meta.fabName) {
                const cKor = cleanKey(meta.fabName);
                if (cleanKey(f.name) === cKor || (f.id && f.id.includes(cKor))) return true;
            }
            return false;
        }) : [];

        if (matchedFabrics.length > 0) {
            matchedFabrics.forEach(f => {
                if (f.id !== rawId) store[f.id] = colors.map(c => ({ ...c })); // 매칭된 실제 원단 ID에도 색상 등록 (원단마다 따로 복사, 54번)
                if (meta.engName && !f.engName) { f.engName = meta.engName; fabricDbUpdated = true; }
                if (meta.spec && !f.note) { f.note = meta.spec; fabricDbUpdated = true; }
                if (blindStripeMm({ note: meta.spec }) && !blindStripeMm(f)) { f.blindSpec = meta.spec; fabricDbUpdated = true; } // 비고가 다른 글이면 줄 폭은 따로 (59번)
            });
        } else {
            // 현재 DB에 일치하는 원단이 전혀 없는 경우
            unlisted.add(meta.fabName ? `${meta.fabName}(${rawId})` : rawId);
        }
    });

    saveColorsStore();
    if (fabricDbUpdated) saveFabricDb(true);

    return { fabrics: Object.keys(next).length, colors: colorCount, unlisted: Array.from(unlisted) };
}
// 잰 색값이 있는 색인지 / 그런 색이 하나라도 있는 원단인지 (92번: 색값 없이는 추천하지 않음)
function colorHasLab(c) { return !!c && typeof c.light === 'number' && typeof c.a === 'number' && typeof c.b === 'number'; }
function fabricHasLabColor(f) { return !!f && getFabricColors(f.id).some(colorHasLab); }
// 한 원단에서 공간(바닥·벽·분위기·채광)에 가장 잘 어울리는 색을 고름. 잰 색값이 있는 색이 있으면 그 색들 중에서만 (92번)
function rankColorsFor(fabric, room, category) {
    const all = getFabricColors(fabric.id), withLab = all.filter(colorHasLab);
    const planned = colorPlanMode(room, category) ? withLab.filter(c => colorPlanAllows(fabric, c, room, category)) : [];      // 98번: 고른 갈래에 맞는 색이 있으면 그 색들 중에서만
    const colors = planned.length ? planned : (withLab.length ? withLab : all);
    const ranked = colors.map(c => {
        const view = Object.assign({}, fabric, { tone: c.tone || fabric.tone, light: typeof c.light === 'number' ? c.light : fabric.light, chroma: (typeof c.a === 'number' && typeof c.b === 'number') ? Math.hypot(c.a, c.b) : null, manual: Object.assign({}, fabric.manual, { tone: (!!c.tone && !c.toneAuto) || !!(fabric.manual && fabric.manual.tone) }) });      // 302번
        const pop = colorPlanMode(room, category) === 'point' && room.colorAccent !== 'value';      // 160번: 포인트 자리(무게감 빼고)는 집 색 가까움 대신 또렷함
        const link = pop ? pointPopBonus(c) : (room && room.linkDir ? roomLinkBonus(c, room) : roomSoftBonus(c, room));      // 고객이 고른 색 잇기 방향 (20번) / 안 골랐으면 잰 색값으로 작게 (91번). 블라인드도 같음 (92번)
        const furB = (category !== '속지' && typeof furSoftBonus === 'function') ? furSoftBonus(c, room) : 0;      // 395번: 가구 색 정렬 반영(열어 두는 포인트 최우선)
        return { name: c.name, tone: c.tone || null, score: calculateFabricMatchScore(view, room, category) + link + furB + lightFixBonus(c, room) + (c.tone ? 0.5 : 0) };      // 빛 보정 (105번·395번)
    });
    ranked.sort((a, b) => (b.score - a.score) || colorSort(a, b));
    return ranked;
}
function bestColorFor(fabric, room, category) {
    const colors = getFabricColors(fabric.id);
    if (colors.length === 0) return { color: null, score: calculateFabricMatchScore(fabric, room, category), ranked: [], classified: false };
    const ranked = rankColorsFor(fabric, room, category);
    const classified = colors.some(c => !!c.tone);
    // 원단끼리 비교할 때는 색상 순서용 가산점(+0.5)을 빼서, 색상을 등록하지 않은 단색 원단과 공평하게 비교
    return { color: classified ? ranked[0].name : null, score: ranked[0].score - (ranked[0].tone ? 0.5 : 0), ranked, classified };
}
