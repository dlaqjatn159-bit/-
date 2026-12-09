(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['data.js']='20261457';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// data.js — 데이터·저장·가져오기
//
// [중요] 이 파일(과 저장소 전체)에는 원가·마진·공급처 정보가 없습니다.
//  - 고객이 볼 수 있는 "공개 원단 정보"(판매 단가 등)만 FABRIC_DB 에 담깁니다.
//  - 원가·가공비·공급처·원가 규칙은 "비공개 보관함"(태블릿 브라우저 안)에만 저장됩니다.
// ==============================================================

const STORE_KEYS = {
    fabrics: 'redam_fabrics_v1',     // 공개 원단 정보(판매가)
    priv: 'redam_private_v1',        // 비공개: 원가 규칙 + 원단별 원가 (직원 모드에서만 사용)
    pin: 'redam_pin_v1',             // 직원 모드 PIN(해시)
    draft: 'redam_draft_v1',         // 작성 중인 상담 자동 저장
    history: 'redam_history_v1',     // 지난 상담 이력 (직원 모드에서만 열람)
    tags: 'redam_tags_v1',           // 사장님이 직접 지정한 원단 분류(언더톤·무드)
    colors: 'redam_colors_v1',       // 원단별 색상 번호와 색상별 톤
    installFee: 'redam_default_install_fee_v1',   // 새 상담에 들어가는 기본 시공·출장비 (직원 화면 설정)
    optionPrices: 'redam_option_prices_v1',      // 가공·부자재 단가(형상기억·리드밴드·레일·패널 가공비)와 그 원가 (직원 화면 설정, 29번)
    photoList: 'redam_photo_list_v1',  // 실제로 있는 원단 사진 주소 목록 (사진 확인 결과. 다음에 열 때 바로 쓰려고)
    backupUndo: 'redam_backup_undo_v1', // 불러오기 직전 상태 백업 (되돌리기용, 52번)
    legacy: 'curtain_fabric_db_v23'  // 구버전 앱이 남긴 데이터 (원가 포함 → 삭제 권장)
};

// 처음 설치했을 때 보이는 공개 샘플 원단 (판매가만 포함)
const SAMPLE_FABRICS = [
    {"book": "데미안", "id": "DAM_WIDE_01", "name": "데미안 B쉬폰 (대폭 297cm Y당)", "calcType": "yard", "specCm": 297, "unit": "마", "price": 14250, "categoryType": "속지", "tone": "warm", "mood": "soft_warm", "tags": ["#도톰차르르", "#오크마루조화", "#사생활보호"], "imageUrl": null, "extra": {"w": 13750, "ys": 13000, "yj": 12750}},
    {"book": "데미안", "id": "DAM_WIDTH_01", "name": "데미안 라온암막 (폭당)", "calcType": "width", "specCm": 150, "unit": "폭", "price": 44250, "categoryType": "겉지", "tone": "warm", "mood": "soft_warm", "tags": ["#호텔식도톰핏", "#완벽암막", "#오크아이보리추천"], "imageUrl": null, "extra": {"w": 38250, "ys": 38400, "yj": 37250}},
    {"book": "데미안", "id": "DAM_YARD_01", "name": "데미안 라온암막 (Y당)", "calcType": "yard", "specCm": 150, "unit": "마", "price": 14550, "categoryType": "겉지", "tone": "warm", "mood": "soft_warm", "tags": ["#내추럴베이지", "#생활암막", "#차분한분위기"], "imageUrl": null, "extra": {"w": 14125, "ys": 13410, "yj": 13125}},
    {"book": "포아", "id": "POA_01", "name": "차르르 쉬폰 화이트 (대폭 118인치/300cm Y당)", "calcType": "yard", "specCm": 300, "unit": "마", "price": 14250, "categoryType": "속지", "tone": "cool", "mood": "urban_clean", "tags": ["#화이트차르르", "#타일마루추천", "#깨끗한호텔핏"], "imageUrl": null, "extra": {"w": 13750, "ys": 13000, "yj": 12750}},
    {"book": "포아", "id": "POA_02", "name": "포아 헤비 암막 그레이지 (115인치 Y당)", "calcType": "yard", "specCm": 292, "unit": "마", "price": 21000, "categoryType": "겉지", "tone": "neutral", "mood": "balanced_neutral", "tags": ["#그레이지모던", "#무광풀달", "#브릿지톤온톤"], "imageUrl": null, "extra": {"w": 18750, "ys": 18200, "yj": 17750}},
    {"book": "코아", "id": "COA_01", "name": "도톰 슬러브 린넨룩 베이지 (60인치 Y당)", "calcType": "yard", "specCm": 152, "unit": "마", "price": 19500, "categoryType": "겉지", "tone": "warm", "mood": "textured_linen", "tags": ["#린넨텍스처", "#내추럴우드톤", "#은은한자연광"], "imageUrl": null, "extra": {"w": 18000, "ys": 17400, "yj": 17000}},
    {"book": "삼보텍스", "id": "SAM_01", "name": "삼보텍스 콤비 블라인드 (헤베당)", "calcType": "hebe", "specCm": 0, "unit": "헤베", "price": 15000, "categoryType": "블라인드", "tone": "neutral", "mood": "urban_clean", "tags": ["#빛각도조절", "#모던클린", "#간편관리"], "imageUrl": null, "extra": {"w": 15500, "ys": 19000, "yj": 18500}},
    {"book": "데미안", "id": "DAM_DEEP_01", "name": "데미안 다크 에스프레소 암막 (폭당)", "calcType": "width", "specCm": 150, "unit": "폭", "price": 47500, "categoryType": "겉지", "tone": "deep", "mood": "deep_private", "tags": ["#월넛체리추천", "#딥프라이빗", "#홈시네마숙면"], "imageUrl": null, "extra": {"w": 40750, "ys": 41000, "yj": 39750}}
];

// ==============================================================
// 앱 상태
// ==============================================================
let FABRIC_DB = [];
let rooms = [];
let roomIdCounter = 1;
let curtainIdCounter = 100;

// 새 상담을 시작할 때 들어가는 기본 시공·출장비. 직원 화면 "설정"에서 바꾸면 이 기기에 저장됨 (정한 적 없으면 30,000원)
const DEFAULT_INSTALL_FEE = 30000;
function storedDefaultInstallFee() {
    try {
        const v = localStorage.getItem(STORE_KEYS.installFee), n = Number(v);
        return (v !== null && v !== '' && Number.isFinite(n) && n >= 0) ? n : null;
    } catch (e) { return null; }
}
function loadDefaultInstallFee() { const n = storedDefaultInstallFee(); return n === null ? DEFAULT_INSTALL_FEE : n; }
function saveDefaultInstallFee(v) {
    const n = Number(v);
    try {
        if (v === '' || v === null || !Number.isFinite(n) || n < 0) localStorage.removeItem(STORE_KEYS.installFee);      // 비우면 처음 값(30,000원)으로
        else localStorage.setItem(STORE_KEYS.installFee, String(Math.round(n)));
    } catch (e) {}
}

// ---- 가공·부자재 단가 (29번) ----
// 직원 화면 "설정"에서 바꾸면 이 기기에 저장되고 비공개 팩(prices)으로 옮겨짐. 정한 적 없는 칸은 아래 처음 값(예전 금액)
// 원가 칸(cost)은 이 기기·비공개 팩에만 있음. 정한 적 없으면 레일·패널 가공비는 비공개 팩 원가 규칙으로 셈, 형상기억은 0
// 품목을 만들 때 그때 단가를 품목 안 rates에 적어 둠 → 나중에 단가를 바꿔도 이미 만든 견적 금액은 그대로 (A안)
const HW_TYPES = ['rail', 'rod25', 'rod35', 'rail_2line', 'rail_3line'];
const HW_NAMES = { rail: '기본 레일', rod25: '25파이 봉', rod35: '35파이 봉', rail_2line: '2줄 패널 레일', rail_3line: '3줄 패널 레일' };
const OPTION_PRICE_DEFAULTS = {
    shapeW: 3000, shapeY: 3000, shapeH: 0, shapeHW: 0, shapeHY: 0,      // 형상기억: 폭당 · 마당 / 제작 높이 shapeH cm 이상이면 단위마다 추가 (0 = 꺼짐)
    leadW: 1000, leadY: 1000,                                           // 리드밴드: 폭당 · 마당
    rail: { rail: 1000, rod25: 1500, rod35: 2000, rail_2line: 17000, rail_3line: 20000 },      // 레일·봉 자당(30cm)
    panelBase: 50000, panelStep: 15000                                  // 패널 가공비: 기본 + 90cm 넘는 30cm마다
};
function storedOptionPrices() {
    try { const o = JSON.parse(localStorage.getItem(STORE_KEYS.optionPrices)); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
}
function saveOptionPricesStore(o) {
    try { localStorage.setItem(STORE_KEYS.optionPrices, JSON.stringify(o || {})); } catch (e) {}
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}
const optNum = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0) ? v : null;
// 283번(AI 할 일 #92): 이을 수 없는 원단(보브)의 한계 제작 높이 — 설정 칸이 비면 처음 값 250cm(사장님 11-26, 길이 — 금액 아님), 0이면 알림 없음
const NO_SEAM_MAX_H_DEFAULT = 250;
function noSeamMaxHNow() { const v = optNum(storedOptionPrices().noSeamMaxH); return v === null ? NO_SEAM_MAX_H_DEFAULT : v; }
// 판매 단가 (정한 값 → 처음 값)
function optionPrices() {
    const s = storedOptionPrices(), d = OPTION_PRICE_DEFAULTS, out = { rail: {} };
    ['shapeW', 'shapeY', 'shapeH', 'shapeHW', 'shapeHY', 'leadW', 'leadY', 'panelBase', 'panelStep'].forEach(k => { const n = optNum(s[k]); out[k] = n === null ? d[k] : n; });
    HW_TYPES.forEach(t => { const n = optNum(s.rail && s.rail[t]); out.rail[t] = n === null ? d.rail[t] : n; });
    return out;
}
// 원가 (정한 값 → 비공개 팩 원가 규칙 → 없으면 null). 직원 화면 설정·원가 계산에서만 씀
function optionCosts() {
    const s = storedOptionPrices().cost || {}, rules = (typeof Costing !== 'undefined' && Costing.state.rules) || null, out = { rail: {} };
    const hw = (rules && rules.hardwareCost) || null, mult = (rules && Number(rules.specialRailMult)) || 1;
    HW_TYPES.forEach(t => {
        const n = optNum(s.rail && s.rail[t]);
        if (n !== null) { out.rail[t] = n; return; }
        const base = hw ? (hw[t] !== undefined ? hw[t] : hw.rail) : undefined;
        out.rail[t] = (typeof base === 'number') ? Math.round(base * ((t === 'rail_2line' || t === 'rail_3line') ? mult : 1)) : null;
    });
    const pf = (rules && rules.panelFactory) || {};
    out.panelBase = optNum(s.panelBase) !== null ? s.panelBase : (typeof pf.base === 'number' ? pf.base : null);
    out.panelStep = optNum(s.panelStep) !== null ? s.panelStep : (typeof pf.perExtraUnit === 'number' ? pf.perExtraUnit : null);
    ['shapeW', 'shapeY', 'shapeHW', 'shapeHY'].forEach(k => { out[k] = optNum(s[k]) !== null ? s[k] : 0; });
    out.tallLabor = optNum(s.tallLabor);      // 255번: 소폭 겉지 높이 웃돈의 폭당 수공 — 비면 null(웃돈 끔)
    out.tallHem = optNum(s.tallHem) !== null ? s.tallHem : 30;      // 255번: 시접 cm — 처음 값 30(길이, 금액 아님)
    return out;
}
// 설정 칸 하나 저장 (path 예: 'shapeW', 'rail.rod25', 'cost.rail.rail_2line'). 비우면 처음 값으로
function saveOptionPriceField(path, v) {
    const o = storedOptionPrices(), keys = String(path).split('.');
    let t = o;
    keys.slice(0, -1).forEach(k => { if (!t[k] || typeof t[k] !== 'object') t[k] = {}; t = t[k]; });
    const n = Number(v), last = keys[keys.length - 1];
    if (v === '' || v === null || !Number.isFinite(n) || n < 0) delete t[last]; else t[last] = Math.round(n);
    saveOptionPricesStore(o);
}
// ---- 판매가 곡선 (109번) ----
// 숫자는 이 기기·비공개 팩(prices.curve)에만: { pts: [[폭당 매입, 배수] × 4], blind: 블라인드 배수 }. 코드에는 숫자를 두지 않음
// 곡선이 없으면 예전 공식(Costing.derivePrice). 엑셀 "판매 단가" 칸에 값이 있으면 그 값(priceSet)
function priceCurve() {
    const c = storedOptionPrices().curve || {};
    const pts = (Array.isArray(c.pts) ? c.pts : []).filter(q => Array.isArray(q) && q[0] > 0 && q[1] > 0);
    const blind = (typeof c.blind === 'number' && c.blind > 0) ? c.blind : 0;
    const wood = (typeof c.wood === 'number' && c.wood > 0) ? c.wood : 0;      // 241번: 우드 블라인드 배수 (비면 블라인드 배수)
    return { pts, blind, wood, ok: pts.length >= 2 };
}
function blindMultOf(fab, cv) { return (fab && fab.blindKind === 'wood' && cv.wood) ? cv.wood : cv.blind; }      // 241번: 블라인드 원단 하나의 배수
// 241번: 우드 옵션(리본끈 woodRibbon · 35mm 슬랫 wood35) 헤베당 원가 · 판매가 — 숫자는 이 기기 · 비공개 팩(prices.woodRibbon · prices.cost.woodRibbon …)에만
//  판매가 칸이 비면 원가 × 1.1 × 우드 배수(비면 블라인드 배수), 천 원 올림 — 원단 판매가와 같은 셈
function woodOptionCost(k) { const n = optNum((storedOptionPrices().cost || {})[k]); return n === null ? 0 : n; }
function woodOptionSale(k) {
    const n = optNum(storedOptionPrices()[k]);
    if (n !== null) return n;
    const cost = woodOptionCost(k), cv = priceCurve(), m = /^oneCord/.test(k) ? cv.blind : (cv.wood || cv.blind);      // 305번: 알루미늄 원코드는 블라인드 배수
    return (cost > 0 && m > 0) ? Math.ceil(cost * 1.1 * m / 1000) * 1000 : 0;
}
// 241번: 품목에 켠 우드 옵션 이름 (견적서 · 발주서). 우드 원단이 아니면 빈 목록
function woodOptList(c) {
    const f = c && Array.isArray(FABRIC_DB) ? FABRIC_DB.find(x => x.id === c.fabricId) : null;
    if (f && f.blindKind === 'alu') return c.oneCord ? ['원코드'] : [];      // 305번: 알루미늄 원코드(결정 #500) — 견적서 · 발주서에 같이 적힘
    return (f && f.blindKind === 'wood') ? [c.woodRibbon ? '리본끈' : '', c.wood35 ? '35mm 슬랫' : '', c.woodRound ? '라운드 제작' : ''].filter(Boolean) : [];      // 414번: 라운드 제작 추가
}
function savePriceCurve(curve) {
    const o = storedOptionPrices();
    o.curve = curve;
    saveOptionPricesStore(o);
}
// 기준 창(가로 300 × 세로 235, 2배 주름, 기본 레일, 밑단 시접(139번), 형상기억 끔)으로 원단 하나의 곡선 판매 단가를 셈
// 매입 = (원가 합계 − 리드밴드) × 1.1, 폭당 매입 = 매입 ÷ 4. 단가 = (매입 × 배수 − 리드밴드 − 레일) ÷ 원단 단위 수, 천 원 올림
// 셀 수 없으면(곡선·원가 규칙·원가 없음) null
function curvePrice(fab, pv) {
    const cv = priceCurve();
    if (!fab || !pv || !(pv.cost > 0)) return null;
    if (fab.calcType === 'hebe') {
        const bm = blindMultOf(fab, cv);      // 241번: 우드는 우드 배수
        if (!bm) return null;
        return Math.ceil(pv.cost * 1.1 * bm / 1000) * 1000;
    }
    const st = curveStd(fab, pv, cv);
    if (!st) return null;
    const unit = (st.buy * st.mult - st.pr.leadBandCost - st.rail) / st.units;
    return unit > 0 ? Math.ceil(unit / 1000) * 1000 : null;
}
// 그 원단이 곡선대로라면 나올 배수 (86번 배수 표시와 비교용, 109번). 셀 수 없으면 0
function curveMultOf(fab, pv) {
    const cv = priceCurve();
    if (!fab || !pv || !(pv.cost > 0)) return 0;
    if (fab.calcType === 'hebe') return blindMultOf(fab, cv) || 0;      // 241번
    const st = curveStd(fab, pv, cv);
    return st ? st.mult : 0;
}
// 기준 창 계산 (curvePrice·curveMultOf가 같이 씀)
function curveStd(fab, pv, cv) {
    if (!cv.ok || typeof Costing === 'undefined' || !Costing.state.rules) return null;
    const rates = optionRatesNow('rail');
    rates.cost.tallLabor = null;      // 255번: 판매가 곡선의 기준 원가에는 높이 웃돈을 넣지 않음 (판매가는 그대로)
    const c = { width: 300, height: 235, pleat: 2, pleatType: '', installType: 'rail', floorGap: 0, hotelFit: false, leadBand: false, shapeFee: 0, hwPrice: hwPriceOf('rail'), rates };      // 139번: 밑단 기본 시접
    const unitFab = Object.assign({}, fab, { price: 1, extra: null, noShapeAlways: true });      // 248번: 기준 창은 형상기억 끔 그대로
    const pr = Pricing.priceItem(c, unitFab);
    // 250번: 판매가 곡선은 판매 마 수로 셈하던 원가 그대로 (원장 마 수로 바뀐 원가가 판매가를 끌어내리지 않게)
    const k = Costing.costItem(c, unitFab, Object.assign({}, pr, { q: Object.assign({}, pr.q, { costYards: 0 }) }), pv);
    if (!k) return null;
    const buy = (k.curtainCostTotal - k.leadBandCost) * 1.1;
    const units = fab.calcType === 'width' ? pr.numWidths : pr.totalYards;
    if (!(buy > 0) || !(units > 0)) return null;
    return { buy, units, pr, mult: Costing.curveMult(cv.pts, buy / 4), rail: pr.numJa * c.hwPrice };
}
// [판매가 다시 계산] (109번): 지금 원가로 엑셀 칸이 빈 원단 판매가를 곡선으로. 미리 목록을 보여 주고 되돌리기 단계에 넣음
async function recalcCurvePrices() {      // 254번
    const cv = priceCurve();
    if (!cv.ok && !cv.blind && !cv.wood) { showToast('먼저 판매가 곡선의 점을 넣어 주세요.', 'error'); return; }      // 241번: 우드 배수
    if (!Costing.state.rules) { showToast("먼저 '비공개 팩'을 불러와 주세요. (원가 규칙이 필요합니다)", 'error'); return; }
    const changes = [], manual = [], skipped = [];
    (FABRIC_DB || []).forEach(f => {
        if (f.priceSet) { manual.push(f); return; }
        const np = curvePrice(f, Costing.costOf(f.id));
        if (np === null) { skipped.push(f); return; }
        if (np !== f.price) changes.push({ f, old: f.price || 0, np });
    });
    const won = n => Number(n || 0).toLocaleString('ko-KR');
    if (!changes.length) {
        showToast(`바뀔 판매가가 없습니다. (엑셀 값 그대로 ${manual.length}개 · 원가 없어 못 셈 ${skipped.length}개)`, 'info');
        return;
    }
    const lines = changes.slice(0, 40).map(d => `• ${d.f.name}: ${won(d.old)} → ${won(d.np)}원`).join('\n');
    const more = changes.length > 40 ? `\n… 외 ${changes.length - 40}개` : '';
    const manMsg = manual.length ? `\n\n엑셀 판매 단가 칸에 직접 값이 있어 그대로 두는 원단 ${manual.length}개:\n${manual.slice(0, 15).map(f => '• ' + f.name).join('\n')}${manual.length > 15 ? `\n… 외 ${manual.length - 15}개` : ''}` : '';
    const skipMsg = skipped.length ? `\n\n원가가 없어 셀 수 없는 원단 ${skipped.length}개는 그대로 둡니다.` : '';
    const ok = await askConfirm(
        `[판매가 다시 계산]\n\n지금 원가와 판매가 곡선으로 ${changes.length}개 원단의 판매 단가가 바뀝니다.\n\n${lines}${more}${manMsg}${skipMsg}\n\n` +
        `이미 만든 견적 금액은 그대로입니다. 바꾸기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n[확인]: 바꿉니다.\n[취소]: 그대로 둡니다.`
    );
    if (!ok) return;
    saveUndoSnapshot('판매가 다시 계산');
    changes.forEach(d => { d.f.price = d.np; });
    saveFabricDb();
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`판매 단가 ${changes.length}개를 곡선으로 다시 매겼습니다.\n${syncNote}`, 'success');
}
function hwPriceOf(installType) { return optionPrices().rail[installType] ?? optionPrices().rail.rail; }
// 품목에 적어 둘 지금 단가 (cost.hw는 그 품목의 설치 기구 원가)
function optionRatesNow(installType) {
    const p = optionPrices(), k = optionCosts();
    return {
        shapeW: p.shapeW, shapeY: p.shapeY, shapeH: p.shapeH, shapeHW: p.shapeHW, shapeHY: p.shapeHY,
        leadW: p.leadW, leadY: p.leadY, panelBase: p.panelBase, panelStep: p.panelStep,
        woodRibbon: woodOptionSale('woodRibbon'), wood35: woodOptionSale('wood35'), woodRound: woodOptionSale('woodRound'),      // 241번 · 414번: 우드 옵션 헤베당 판매가
        oneCordPlain: woodOptionSale('oneCordPlain'), oneCordPunch: woodOptionSale('oneCordPunch'),      // 305번: 알루미늄 원코드 헤베당 판매가(무지 · 타공)
        cost: { shapeW: k.shapeW, shapeY: k.shapeY, shapeHW: k.shapeHW, shapeHY: k.shapeHY, panelBase: k.panelBase, panelStep: k.panelStep, hw: installType === 'none' ? 0 : (k.rail[installType] ?? k.rail.rail),
            woodRibbon: woodOptionCost('woodRibbon'), wood35: woodOptionCost('wood35'), woodRound: woodOptionCost('woodRound'),      // 241번 · 414번: 우드 옵션 헤베당 원가
            oneCordPlain: woodOptionCost('oneCordPlain'), oneCordPunch: woodOptionCost('oneCordPunch'),      // 305번: 알루미늄 원코드 헤베당 원가(무지 · 타공)
            tallLabor: k.tallLabor, tallHem: k.tallHem }      // 255번: 소폭 겉지 높이 웃돈(원가만)
    };
}

let globalInstallFee = loadDefaultInstallFee();
let globalVatOption = "consumer";
let globalLineLight = { price: 0, fee: 0 };      // 146번: 이 상담의 라인조명(COB) 금액·설치 시공비 (가격은 코드에 적지 않고 상담에 저장)
let globalMove = { count: 0, unit: null };      // 241번: 이 상담의 이전설치 창 수 · 창당 단가(처음 넣을 때 설정 값을 적어 둠)
let globalLightStand = false;      // 이 상담 견적서에 빛(스탠드: 이케아 가격 + 구매·설치 대행비)을 넣을지 (131번)

let currentMainTrack = 'curation';

// ==============================================================
// 유틸리티 & 속성 자동 태깅 (기존 로직 그대로)
// ==============================================================
function cleanNumber(val) {
    if (val === null || val === undefined) return 0;
    let s = String(val).replace(/,/g, '').trim();
    s = s.replace(/1\s*(폭|y|Y|마|야드)/g, '');
    const matches = s.match(/\d+(\.\d+)?/g);
    if (!matches) return 0;
    let maxVal = 0;
    matches.forEach(m => {
        let num = parseFloat(m);
        if (num > maxVal) maxVal = num;
    });
    return Math.round(maxVal);
}

// 283번(AI 할 일 #111): 원단 넣기에서 폭 칸이 비었을 때 — 메모에 적힌 실제 폭('115"(292cm)' · '53"(134cm)')을 cm 숫자 먼저 읽음
function specFromNote(noteRaw) {
    const s = String(noteRaw || '');
    const cm = s.match(/(\d+(?:\.\d+)?)\s*cm/i);
    if (cm && parseFloat(cm[1]) > 10) return cm[1] + 'cm';
    const inch = s.match(/(\d+(?:\.\d+)?)\s*("|인치|inch)/i);
    if (inch && parseFloat(inch[1]) > 10) return inch[1] + '인치';
    return '';
}
// 283번: 실제 폭을 모를 때 입력표 '커튼 폭'의 소폭 · 대폭 — 소폭 60인치(152cm), 대폭 280cm(이음 없는 한 장이 되는 가장 낮은 대폭)
function specFromKind(kindRaw) {
    const s = String(kindRaw || '');
    if (s.includes('대폭')) return '280';
    if (s.includes('소폭')) return '152';
    return '';
}
function parseSpecToCm(specRaw, nameRaw = "") {
    const specStr = String(specRaw || "").trim().toLowerCase();
    const nameStr = String(nameRaw || "").trim().toLowerCase();
    const cleaned = specStr.replace(/1\s*(폭|y|마|야드)/g, '');
    const matchNum = cleaned.match(/\d+/);
    const hasInch = specStr.includes('"') || specStr.includes('인치') || specStr.includes('inch');
    const hasCm = specStr.includes('cm');
    // 283번: 'cm' 바로 앞 숫자가 있으면 그 값이 실제 폭 — "115인치(292cm)" · "292cm(115인치)" · "134cm" 모두 cm 숫자로(인치로 다시 곱하지 않음)
    const cmMatch = specStr.match(/(\d+(?:\.\d+)?)\s*cm/);
    if (cmMatch && parseFloat(cmMatch[1]) > 10) return Math.round(parseFloat(cmMatch[1]));

    if (matchNum) {
        const val = parseInt(matchNum[0], 10);
        if (val > 10) {
            if (hasInch) return Math.round(val * 2.54);
            else if (hasCm) return val;
            else {
                if (val < 80 || (val >= 100 && val <= 140)) return Math.round(val * 2.54);
                return val;
            }
        }
    }
    if (nameStr.includes('쉬폰') || nameStr.includes('차르르')) return 297;
    return 152;      // 283번: 소폭 기본 60인치(152cm) — 사장님 11-28
}

function detectCalcTypeAndUnit(costRaw, specRaw, nameRaw, unitRaw, noteRaw, bookRaw, catRaw) {
    const unitStr = String(unitRaw || '').trim().toLowerCase();
    const catStr = String(catRaw || '').trim().toLowerCase();
    const bookStr = String(bookRaw || '').trim().toLowerCase();
    const nameStr = String(nameRaw || '').trim().toLowerCase();
    const costStr = String(costRaw || '').trim().toLowerCase();

    if (unitStr) {
        if (unitStr.includes('폭') || unitStr === 'width') return { calcType: 'width', unit: '폭' };
        if (unitStr.includes('마') || unitStr.includes('y') || unitStr.includes('야드') || unitStr === 'yard') return { calcType: 'yard', unit: '마' };
        if (unitStr.includes('헤베') || unitStr.includes('m2') || unitStr.includes('m²') || unitStr === 'hebe') return { calcType: 'hebe', unit: '헤베' };
    }

    if (bookStr.includes('삼보텍스') || catStr.includes('블라인드') || nameStr.includes('블라인드') || nameStr.includes('콤비')) {
        return { calcType: 'hebe', unit: '헤베' };
    }

    const combined = `${costStr} ${String(specRaw || '')} ${String(noteRaw || '')}`.toLowerCase();
    if (combined.includes('폭당') || combined.includes('/폭') || combined.includes('1폭')) {
        return { calcType: 'width', unit: '폭' };
    }

    return { calcType: 'yard', unit: '마' };
}

function autoTagFabricAttributes(fabric) {
    const name = (fabric.name || "").toLowerCase();
    const book = (fabric.book || "").toLowerCase();

    if (!fabric.categoryType) {
        if (fabric.calcType === "hebe" || name.includes("블라인드") || name.includes("콤비") || book.includes("삼보텍스")) {
            fabric.categoryType = "블라인드";
        } else if (name.includes("쉬폰") || name.includes("차르르") || name.includes("속지") || fabric.specCm >= 280) {
            fabric.categoryType = "속지";
        } else {
            fabric.categoryType = "겉지";
        }
    }

    if (!fabric.tone) {
        if (name.includes("베이지") || name.includes("오크") || name.includes("아이보리") || name.includes("크림") || name.includes("웜")) {
            fabric.tone = "warm";
        } else if (name.includes("그레이") || name.includes("화이트") || name.includes("쿨") || name.includes("블루")) {
            fabric.tone = "cool";
        } else if (name.includes("월넛") || name.includes("체리") || name.includes("브라운") || name.includes("다크") || name.includes("딥")) {
            fabric.tone = "deep";
        } else {
            fabric.tone = "neutral";
        }
    }

    if (!fabric.mood) {
        if (fabric.categoryType === "속지") {
            fabric.mood = (fabric.tone === 'cool') ? "airy_bright" : "soft_warm";
        } else if (name.includes("린넨") || name.includes("슬러브")) {
            fabric.mood = "textured_linen";
        } else if (name.includes("암막") && (fabric.tone === 'deep' || name.includes("다크"))) {
            fabric.mood = "deep_private";
        } else if (fabric.tone === 'cool') {
            fabric.mood = "urban_clean";
        } else if (fabric.tone === 'neutral') {
            fabric.mood = "balanced_neutral";
        } else {
            fabric.mood = "soft_warm";
        }
    }

    // 399번(결정 #657): 옛 일괄 자동 태그 9종은 채우지 않고, 남은 옛 자동 태그·빈 값도 정리
    if (Array.isArray(fabric.tags)) {
        const legacyTags = new Set(['#도톰차르르', '#사생활보호', '#부드러운빛산란', '#호텔식도톰핏', '#완벽암막', '#방한단열', '#모던클린', '#빛각도조절', '#간편관리']);
        const rest = fabric.tags.filter(t => !legacyTags.has(t));
        if (rest.length) fabric.tags = rest;
        else delete fabric.tags;
    } else if ('tags' in fabric) {
        delete fabric.tags;
    }

    if (fabric.imageUrl === undefined) {
        fabric.imageUrl = null;
    }

    return fabric;
}

// ---- 분류 이름표 (화면 표시용) ----
const TONE_LABELS = { warm: '웜', cool: '쿨', neutral: '뉴트럴', deep: '딥' };
const MOOD_LABELS = {
    soft_warm: '포근한', urban_clean: '깔끔한', balanced_neutral: '은은한',
    textured_linen: '자연스러운', deep_private: '아늑한', airy_bright: '화사한'
};
// 엑셀에 예전 이름(소프트 웜 등)이나 '한'을 뺀 이름(포근 등)으로 적어도 읽음
const MOOD_ALIASES = {
    soft_warm: ['포근', '소프트웜'], urban_clean: ['깔끔', '어반클린'], balanced_neutral: ['은은', '밸런스뉴트럴'],
    textured_linen: ['자연', '텍스처린넨'], deep_private: ['아늑', '딥프라이빗'], airy_bright: ['화사', '에어리브라이트']
};
// 속지 비침 4단계 (창문 테스트: 낮에 한 겹을 창에 대고 안에서 밖을 봄)
//  light=많이 비침(풍경 또렷) / medium=은은한 비침(형태는 보이나 흐림) / day=낮 가림(밝기만, 낮에는 밖에서 안 보임) / heavy=거의 안 비침(저녁 조명에도 흐릿)
const DENSITY_LABELS = { light: '많이 비침', medium: '은은한 비침', day: '낮에도 가림', heavy: '거의 안 비침' };
// 속지만 + 바깥 시선이 신경 쓰이는 공간에 붙이는 밤 안내 (33번: 구성 화면 속지 커튼 칸, 원단을 고른 이유 카드)
const SHEER_NIGHT_NOTE = '밤에 불을 켜면 어떤 속커튼이든 안의 그림자가 비칠 수 있습니다. 밤에도 가리시려면 겉커튼을 함께 다시면 됩니다.'; // 41번 · 83번
const DENSITY_ORDER = ['light', 'medium', 'day', 'heavy'];
const DENSITY_FACTS = { light: '#맑은비침', medium: '#은은한비침', day: '#낮시간가림', heavy: '#비침적음' };
function roomIsDouble(room) {
    const list = (room && (room.items || room.curtains)) || [];
    return list.some(i => i.presetType === 'sheer') && list.some(i => i.presetType === 'drape');
}
// 질감 (사장님이 만져 보고 고름). 분위기는 톤·비침·질감으로 앱이 자동으로 정함
const TEXTURE_LABELS = { smooth: '매끈', natural: '결 있음', cozy: '포근' };
const TEXTURE_HINTS = { smooth: '차르르·광택·평직', natural: '린넨·슬러브처럼 결·마디', cozy: '부클·기모·도톰한 짜임' };
function normalizeTextureInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (TEXTURE_LABELS[s]) return s;
    if (/^(매끈|매끄|차르|광택)/.test(s)) return 'smooth';
    if (/^(결|린넨|슬러브|내추럴)/.test(s)) return 'natural';
    if (/^(포근|부클|기모|도톰)/.test(s)) return 'cozy';
    return null;
}
// 소재 (94번): 질감(느낌)과 따로. 린넨 / 린넨룩 / 기타 결(슬러브·네프 등). 비우면 모름
const MATERIAL_LABELS = { linen: '린넨', linenlook: '린넨룩', otherweave: '기타 결' };
function normalizeMaterialInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (MATERIAL_LABELS[s]) return s;
    if (/^린넨룩/.test(s)) return 'linenlook';
    if (/^(린넨|마)$/.test(s)) return 'linen';
    if (/^(기타|슬러브|네프)/.test(s)) return 'otherweave';
    return null;
}
// 이름으로 본 소재 후보 (94번): "린넨룩" → 린넨룩, 슬러브·네프 → 기타 결, "린넨"만 → 'check'(확인 필요: 실제로 폴리가 많아 자동으로 정하지 않음)
function guessMaterial(f) {
    const n = String((f && (f.name + ' ' + (f.engName || ''))) || '');
    if (/린넨\s*룩|linen\s*look/i.test(n)) return 'linenlook';
    if (/린넨|linen/i.test(n)) return 'check';
    if (/슬러브|네프|slub|nep/i.test(n)) return 'otherweave';
    return null;
}
// 점수·문장에 쓰는 소재: 사장님이 정한 값 → 이름 후보(확인 필요는 빼고)
function materialOf(f) {
    if (!f) return null;
    if (f.material && MATERIAL_LABELS[f.material]) return f.material;
    const g = guessMaterial(f);
    return g && MATERIAL_LABELS[g] ? g : null;
}
// 암막 4단계 (사장님 기준): 완전암막 = 빛에 예민한 분용 진짜 암막(95% 이상), 생활암막 = 70~94%(블랑·라온), 보통 = 그 아래(넥스 약 60%)
const BLACKOUT_LABELS = { none: '비암막', mid: '보통', life: '생활암막', full: '완전암막' };
const BLACKOUT_ORDER = ['none', 'mid', 'life', 'full'];

// 겉지의 암막 정도: 사장님이 직접 정한 값이 우선, 없으면 품명으로 추정 (95% 이상 = 완전, 70~94% = 생활, 70% 미만 = 보통)
function blackoutLevel(f) {
    if (!f) return null;
    if (f.blackout && BLACKOUT_LABELS[f.blackout]) return f.blackout;
    const name = String(f.name || '');
    const pct = /(\d{2,3})\s*%/.exec(name);
    if (name.includes('생활암막')) return 'life';
    if (name.includes('암막')) {
        if (!pct) return null;            // 암막률이 안 적혀 있으면 모름 → 사장님이 지정
        const p = parseInt(pct[1], 10);
        return p >= 95 ? 'full' : (p >= 70 ? 'life' : 'mid');
    }
    return null;   // 모름 (사장님이 분류 화면에서 지정하면 반영)
}

// ---- 블라인드 자동 분류 (엑셀 비고·품명으로 판단. 사장님은 톤·분위기만 지정) ----
const BLIND_KIND_LABELS = { combi: '콤비', roll: '롤', print: '프린트', wood: '우드', alu: '알루미늄' };
const BLIND_LIGHT_LABELS = { full: '암막', none: '일반', see: '투시' };
// 우드·알루미늄 등 아직 단가표에 없는 블라인드를 골랐을 때의 실물 상담용 임시 품목 (38-2)
const SAMPLE_BLIND_ITEMS = {
    _sample_wood: { id: '_sample_wood', book: '실물 샘플', name: '우드 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'warm', blindKind: 'wood', sampleOnly: true },
    _sample_alu: { id: '_sample_alu', book: '실물 샘플', name: '알루미늄 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'cool', blindKind: 'alu', sampleOnly: true },
    // 161번: 벽·바닥 색을 못 재 추천을 못 한 블라인드(92번은 그대로) → 상담 때 실물 견본으로. any = 종류를 안 고름(사진만 콤비)
    _sample_combi: { id: '_sample_combi', book: '실물 샘플', name: '콤비 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'neutral', blindKind: 'combi', sampleOnly: true },
    _sample_roll: { id: '_sample_roll', book: '실물 샘플', name: '롤 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'neutral', blindKind: 'roll', sampleOnly: true },
    _sample_any: { id: '_sample_any', book: '실물 샘플', name: '블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'neutral', blindKind: 'combi', sampleOnly: true },
    // 177번: 벽·바닥 색을 못 재 추천을 못 한 커튼(속지·겉지) → 상담 때 실물 견본으로. 원단을 고르기 전이라 금액 0(pricing.js) · 이름은 '샘플 보고 결정'(종류 칸과 겹치지 않게, 211번 · 318번)
    _sample_sheer: { id: '_sample_sheer', book: '실물 샘플', name: '샘플 보고 결정', categoryType: '속지', calcType: 'yard', specCm: 280, unit: '마', price: 0, tone: 'neutral', blindKind: null, sampleOnly: true },
    _sample_drape: { id: '_sample_drape', book: '실물 샘플', name: '샘플 보고 결정', categoryType: '겉지', calcType: 'width', specCm: 150, unit: '폭', price: 0, tone: 'neutral', blindKind: null, sampleOnly: true }
};
function sampleBlindFabric(id) { return SAMPLE_BLIND_ITEMS[id] || null; }
// 비고 칸: "TRIPLE & COMBI" → 콤비, "ROLL TYPE" → 롤, "PRINTED FABRIC BLINDS" → 프린트, "WOOD" → 우드, "ALU" → 알루미늄 (38-2)
function detectBlindKind(note) {
    const s = String(note || '').toUpperCase();
    if (/COMBI|TRIPLE|콤비|트리플/.test(s)) return 'combi';
    if (/ROLL|롤/.test(s)) return 'roll';
    if (/PRINT|프린트/.test(s)) return 'print';
    if (/WOOD|우드/.test(s)) return 'wood';
    if (/ALU|알루미늄/.test(s)) return 'alu';
    return null;
}
// 콤비 블라인드 줄 폭: 비고·규격의 "280 (85/60mm)" → 솔리드 85 · 쉬어 60. 못 읽으면 null (59번)
function blindStripeMm(f) {
    if (!f) return null;
    if (Number(f.solidCm) > 0 && Number(f.sheerCm) > 0) return { solid: Math.round(Number(f.solidCm) * 10), sheer: Math.round(Number(f.sheerCm) * 10) };      // 297번: 서버 원단 표의 솔리드 · 쉬어 칸(cm)이 있으면 먼저
    for (const s of [f.note, f.blindSpec]) {
        const m = String(s || '').match(/(\d{2,3})\s*\/\s*(\d{2,3})\s*mm/i);
        if (m) return { solid: Number(m[1]), sheer: Number(m[2]) };
    }
    return null;
}
// 297번: 우드 · 알루미늄 날개 폭(mm) — 서버 원단 표의 살 폭 칸(slatMm) → 이름 · 비고의 "50mm". 10 ~ 100이 아니면 null
function blindSlatMm(f) {
    if (!f || !/^(wood|alu)$/.test(f.blindKind || '')) return null;
    const ok = n => (n >= 10 && n <= 100) ? n : null;
    if (Number(f.slatMm) > 0) return ok(Number(f.slatMm));
    for (const s of [f.name, f.note, f.blindSpec]) for (const m of String(s || '').matchAll(/(?<![\d.\/])(\d{2,3})\s*mm/gi)) { if (ok(Number(m[1]))) return Number(m[1]); }      // 앞에 숫자 · 소수점 · 빗금이 붙은 것(0.18mm 두께 · 85/60mm 콤비)은 날개 폭이 아님
    return null;
}
function blindKind(f) { return (f && f.blindKind && BLIND_KIND_LABELS[f.blindKind]) ? f.blindKind : null; }
// 품명: "B/O" = 암막, "SUN SCREEN" = 바깥이 비치는 투시형, 나머지 = 일반
function blindLight(f) {
    const n = String((f && f.name) || '').toUpperCase();
    if (/B\/O|BLACKOUT|암막/.test(n)) return 'full';
    if (/SUN\s*SCREEN|선스크린|썬스크린/.test(n)) return 'see';      // 224번: 원단 이름은 "썬스크린 3%"
    return 'none';
}
// 분류 화면용: 어떤 원단이 이 분위기인지 (원단 기준 설명). 분위기는 질감·톤·비침으로 자동이라 직접 고르는 건 선택
const MOOD_GUIDE = {
    soft_warm: '아이보리·베이지 계열, 포근하고 따뜻한 원단',
    urban_clean: '화이트·그레이 계열, 매끈하고 깔끔한 원단',
    balanced_neutral: '그레이지·샌드 계열, 튀지 않는 무난한 원단',
    textured_linen: '린넨·슬러브처럼 결이 눈에 보이는 원단',
    deep_private: '차콜·브라운·네이비처럼 짙고 깊이감 있는 원단',
    airy_bright: '많이 비치는 속지, 아주 밝은 겉지(오프 화이트·아이보리)'
};
const MOOD_HINTS = {
    soft_warm: '포근하고 따뜻한 느낌', urban_clean: '깔끔하고 정돈된 느낌', balanced_neutral: '은은하고 편안한 느낌',
    textured_linen: '짜임이 보이는 자연스러운 느낌', deep_private: '빛과 시선을 가려 아늑한 느낌', airy_bright: '가볍고 화사한 느낌'
};

// 엑셀에 한글로 적어도(웜/쿨/…, 포근한/깔끔한/…) 코드로 바꿔 읽음
function normalizeToneInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (TONE_LABELS[s]) return s;
    const map = { '웜': 'warm', '따뜻': 'warm', '쿨': 'cool', '차가운': 'cool', '뉴트럴': 'neutral', '중간': 'neutral', '무채색': 'neutral', '딥': 'deep', '다크': 'deep' };
    for (const k in map) if (s.startsWith(k)) return map[k];
    return null;
}
function normalizeMoodInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (MOOD_LABELS[s]) return s;
    for (const code in MOOD_ALIASES) if (MOOD_ALIASES[code].some(a => s.startsWith(a))) return code;
    return null;
}

// 밝기(L값, 0 = 검정 ~ 100 = 흰색): 색상 입력표·단가표의 "밝기" 열. 이 값 이상인 겉지는 '화사한'
const BRIGHT_L = 85;
function normalizeLightInput(v) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (!s) return null;
    const n = parseFloat(s);
    return (isFinite(n) && n >= 0 && n <= 100) ? n : null;
}

function normalizeDensityInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (DENSITY_LABELS[s]) return s;
    if (/^(많이|맑|얇|가벼)/.test(s)) return 'light';
    if (/^낮/.test(s)) return 'day';
    if (/^(적|안|거의|도톰|두꺼|두툼)/.test(s)) return 'heavy';
    if (/^(중|보통|은은)/.test(s)) return 'medium';
    return null;
}

// 바닥·벽 톤으로 공간의 분위기를 정함 (고객이 희망 분위기를 고르지 않은 경우에만 사용) (예전에는 항상 '포근한'으로 고정돼 있어 선택이 추천에 반영되지 않았음)
// 잰 벽 색값이 있으면 (91번, 10-26 결정): 90번 자리표와 같은 규칙(겉지 경계 밝기 70·50, 포인트 채도 19)으로 정함. 포인트 색 벽은 분위기 없음(null)
function deriveRoomMood(room) {
    const wc = room.measuredColor && room.measuredColor.wall;
    if (wc && typeof wc.L === 'number' && typeof wc.a === 'number' && typeof wc.b === 'number') {
        // 바닥 보조(짙은 바닥이면 아늑한)는 뺌 (91번 보완, 10-26 결정: 한쪽만 잰 공간·카드 공간에서 차콜로 쏠림). 집 분위기는 벽으로만
        const m = moodByColor({ categoryType: '겉지', light: wc.L, chroma: Math.hypot(wc.a, wc.b), tone: wc.tone || room.wallTone || 'neutral' });
        if (m !== undefined) return m;
    }
    // 잰 벽 색값이 없으면 벽 톤 이름으로만 (91번 보완: 바닥 톤은 집 분위기에 안 씀)
    const w = room.wallTone || 'warm';
    return w === 'deep' ? 'deep_private' : (w === 'warm' ? 'soft_warm' : (w === 'cool' ? 'urban_clean' : 'balanced_neutral'));
}

// 원단(또는 색)의 분위기: ① 사장님이 직접 고른 분위기 ② 색 값(밝기)이 있으면 색마다 자동 계산(90번) ③ 없으면 질감·톤·비침, 그것도 없으면 예전 이름 추측
// 색상별 톤이 다르면 분위기도 색마다 달라짐 (예: 블랑 1번 웜 → 포근한, 7번 쿨 → 깔끔한)
// 분위기를 색마다 계산 (90번): 밝기 L·채도·톤·비침으로 자리를 정함. 경계는 겉지·속지 따로
//  - 포인트 색(채도 19 이상) = 분위기 없음(null) / 아주 밝음·중간·짙음 × 비치는 속지 / 덜 비침
const MOOD_CUTS = { '속지': { bright: 90, dark: 77 }, '겉지': { bright: 70, dark: 50 } };
const MOOD_POINT_CHROMA = 19;
function moodByColor(f) {
    const cut = MOOD_CUTS[f.categoryType];
    if (!cut || typeof f.light !== 'number') return undefined;
    if (typeof f.chroma === 'number' && f.chroma >= MOOD_POINT_CHROMA) return null;
    const tone = f.tone || 'neutral';
    const byTone = tone === 'cool' ? 'urban_clean' : (tone === 'warm' ? 'soft_warm' : 'balanced_neutral');
    const sheer = f.categoryType === '속지' && (f.density === 'light' || f.density === 'medium' || (!f.density && /쉬폰|보일/.test(String(f.name || ''))));
    if (f.light >= cut.bright) return sheer ? 'airy_bright' : byTone;
    if (f.light >= cut.dark) return sheer ? 'balanced_neutral' : byTone;
    return sheer ? 'balanced_neutral' : 'deep_private';
}
function moodOf(f) {
    if (!f) return null;
    const m = f.manual || {};
    if (m.mood && MOOD_LABELS[f.mood]) return f.mood;
    const byColor = moodByColor(f);
    if (byColor !== undefined) return byColor;
    if (!f.texture || !TEXTURE_LABELS[f.texture]) return f.mood || null;
    const tone = f.tone || 'neutral';
    const thin = f.categoryType === '속지' && (f.density === 'light' || (!m.density && /쉬폰|보일/.test(String(f.name || ''))));
    if (thin && tone !== 'deep') return 'airy_bright';      // 얇은 속지 → 화사한
    // 아주 밝은 겉지(엑셀 "밝기" 열 85 이상, 결 있음·딥 제외) → 화사한
    if (f.categoryType === '겉지' && typeof f.light === 'number' && f.light >= BRIGHT_L && f.texture !== 'natural' && tone !== 'deep') return 'airy_bright';
    if (f.texture === 'natural') return 'textured_linen';    // 결 있음 → 자연스러운
    if (tone === 'deep') return 'deep_private';              // 딥 톤 → 아늑한
    if (f.texture === 'cozy' || tone === 'warm') return 'soft_warm';
    if (tone === 'cool') return 'urban_clean';
    return 'balanced_neutral';
}
// 원단 하나의 분위기(분류 화면 표시용): 색들 중 가장 많은 분위기. 색 값이 없으면 원단 자체로 (90번)
function fabricMoodOf(f) {
    if (!f) return null;
    const m = f.manual || {};
    if (m.mood && MOOD_LABELS[f.mood]) return f.mood;
    const count = {};
    getFabricColors(f.id).forEach(c => {
        if (typeof c.light !== 'number') return;
        const k = moodOf(Object.assign({}, f, { tone: c.tone || f.tone, light: c.light, chroma: (typeof c.a === 'number' && typeof c.b === 'number') ? Math.hypot(c.a, c.b) : null }));
        if (k) count[k] = (count[k] || 0) + 1;
    });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return top || moodOf(f);
}
function hasMoodInput(f) { const m = (f && f.manual) || {}; return !!(m.mood || (f && f.texture && TEXTURE_LABELS[f.texture])); }
function isManualTagged(f) { return !!(f && f.manual && hasMoodInput(f) && (f.manual.tone || hasColorTones(f.id))); }

// ---- 겉지 질감 두 값 (122번, 10-29 결정): 결 = 30도 빛 샘플 사진 마디결 1~5(자동), 부드러움 = 사장님 손 판정 1~5(무리별) ----
//  근거 표: Claude outputs/원단_질감_확정표_겉지_1029.csv. 새 책자는 결은 사진으로, 부드러움은 기존 무리 중 비슷한 쪽으로 정해 여기 한 줄 더함
//  풀달: 먼지가 잘 붙음 → 점수엔 안 쓰고 이유 문장·관리 안내 재료로만(dust 메모)
const OUTER_FEEL_BY_BOOK = {
    '보브': { grain: 4, soft: 5 }, '파스텔': { grain: 3, soft: 5 },                        // 보드라운
    '풀달': { grain: 1, soft: 4, dust: true }, '이글': { grain: 3, soft: 4 }, '라온': { grain: 2, soft: 4 },
    '리치': { grain: 2, soft: 4 }, '다크': { grain: 2, soft: 4 }, '프리미엄': { grain: 2, soft: 4 },   // 부드러운 매끈
    '트리플': { grain: 1, soft: 3 }, '블랑': { grain: 2, soft: 3 },                          // 단단한 매끈
    '디올': { grain: 3, soft: 2 }, '루피': { grain: 5, soft: 2 }, '넥스': { grain: 4, soft: 2 },   // 규칙적인 결
    '코지': { grain: 5, soft: 1 }                                                           // 까끌한 결
};
// 원단의 결·부드러움 (원단 칸 f.grain·f.soft가 있으면 그것, 없으면 책자 이름 → 원단 이름으로). 모르면 null
function outerFeelOf(f) {
    if (!f) return null;
    if (typeof f.grain === 'number' && typeof f.soft === 'number') return { grain: f.grain, soft: f.soft };
    const book = String(f.book || '');
    const name = String(f.name || '');
    const key = Object.keys(OUTER_FEEL_BY_BOOK).find(k => book.includes(k)) || Object.keys(OUTER_FEEL_BY_BOOK).find(k => name.includes(k));      // 179번: 표는 원단 이름(보브·풀달…)이라 책자 이름(코아·데미안·로아)으로는 못 찾았음 → 원단 이름으로도
    return key ? OUTER_FEEL_BY_BOOK[key] : null;
}
// 손님 사진마다 목표 자리(결·부드러움 범위)와 축 무게, 거리 R에서 0점
//  결이 살아 있는 → 루피 만점·보브 절반·트리플 거의 0 / 매끈한 → 매끈 두 무리 만점 / 보송한 → 보드라운 만점·부드러운 매끈 절반
const FEEL_TARGETS = {
    natural: { g: [4, 5], s: [1, 2], wg: 1, ws: 0.5, R: 3.2 },
    smooth: { g: [1, 3], s: [3, 4], wg: 1, ws: 1, R: 2 },
    cozy: { g: [3, 5], s: [5, 5], wg: 0.5, ws: 1, R: 2 }
};
let FEEL_WEIGHT = 1;      // 질감 비중 숫자 하나 (이어주는 색 1.5보다 작게 → 비슷한 색 사이 순서만 가름)
function feelWant(v) {
    return (v === 'textured' || v === 'texture' || v === 'natural') ? 'natural' : ((v === 'fluffy' || v === 'cozy') ? 'cozy' : (v === 'smooth' ? 'smooth' : null));
}
// 0~1 (두 값이 없는 원단은 옛 질감 칸으로: 같으면 1, 다르면 0)
function drapeFeelFit(fabric, drapeFeel) {
    const want = feelWant(drapeFeel), t = FEEL_TARGETS[want];
    if (!t) return null;
    const v = outerFeelOf(fabric);
    if (!v) return fabric && fabric.texture ? (fabric.texture === want ? 1 : 0) : null;
    const out = (x, [lo, hi]) => x < lo ? lo - x : (x > hi ? x - hi : 0);
    const d = Math.hypot(out(v.grain, t.g) * t.wg, out(v.soft, t.s) * t.ws);
    return Math.max(0, 1 - d / t.R);
}
function drapeFeelScore(fabric, drapeFeel) {
    const fit = drapeFeelFit(fabric, drapeFeel);
    if (fit == null) return 0;
    let s = fit;
    if (feelWant(drapeFeel) === 'natural' && ['linen', 'linenlook'].includes(materialOf(fabric))) s += 0.3;      // 린넨 느낌으로 살짝 유도 (94번 유지, 작게)
    const w = (typeof window !== 'undefined' && typeof window.FEEL_WEIGHT === 'number') ? window.FEEL_WEIGHT : FEEL_WEIGHT;      // 시험 칸에서 window.FEEL_WEIGHT로 바꿔 보기
    return w * s;
}

function calculateFabricMatchScore(fabric, room, category) {
    let score = 0;
    const fTone = fabric.tone || 'neutral';
    const wantMood = room.wantMood || null;                    // 고객이 직접 고른 희망 분위기
    const targetMood = wantMood || deriveRoomMood(room);       // 고르지 않았으면 바닥·벽 톤으로 추정
    const fMood = moodOf(fabric);

    // 톤 이름 맞추기 점수(웜·쿨·뉴트럴 같으면 +2~5)와 딥 규칙(벽·바닥 딥이면 짙은 원단 +4)은 뺌 (92번, 10-26 결정)
    //  → 색 잇기(Lab)·90번 분위기·91번 보정이 맡음. 딥 +4가 색 잇기 '벽에'를 골라도 차콜을 밀어 올렸음

    // 분위기: 고객이 직접 고른 경우 더 크게 반영 (포인트 겉지는 분위기 점수 생략 — 98·116번)
    if (!((category === '겉지' || category === '블라인드') && pointSideOf(room, category))) {      // 120번: 포인트 블라인드도
        if (fMood === targetMood) {
            score += wantMood ? 6 : 4;
        } else {
            if (targetMood === 'soft_warm' && fMood === 'textured_linen') score += 2;
            // 밝은 웜 톤 겉지(아이보리 등)는 '화사한'으로 분류되지만 색이 주는 포근함도 있음 → 딱 맞는 포근한(+6/+4)보다 조금 낮게
            if (targetMood === 'soft_warm' && fMood === 'airy_bright' && fabric.categoryType === '겉지' && fTone === 'warm') score += wantMood ? 4 : 3;
            if (targetMood === 'urban_clean' && fMood === 'airy_bright') score += 2;
            if (targetMood === 'balanced_neutral' && (fMood === 'soft_warm' || fMood === 'urban_clean')) score += 1;
        }
    }

    // 채광: 빛이 강하면 덜 비치는 속지로 빛을 부드럽게 걸러줌 (어두운 공간은 정해진 규칙 없음)
    if (category === '속지' && room.lightLevel === 'high') {
        score += ({ heavy: 3, day: 2, medium: 1 })[fabric.density] || 0;
    }

    // 사생활(밖에서 안이 보이는 게 신경 쓰이는지): 많이 → 낮 가림·거의 안 비침을 크게 우선
    if (category === '속지') {
        const dbl = roomIsDouble(room);
        const table = {
            high: { heavy: 6, day: dbl ? 6 : 5, medium: 1, light: -3 },     // 이중커튼은 밤에 겉지가 가려 주니 낮 가림이면 충분
            some: { heavy: 2, day: 3, medium: 3, light: 0 },
            open: { heavy: 0, day: 1, medium: 2, light: 3 }
        }[room.privacy];
        if (table) score += table[fabric.density] || 0;
        // 채광 차분 × 바깥 시선(33번): 해가 덜 드는 창은 밖이 안보다 밝아 속지가 잘 비침 → 촘촘한 원단을 더 우선
        // (낮에 속지를 쓰는 건 겉지를 안 치려는 것이라 이중커튼·속지만 구분 없이 똑같이)
        if (room.lightLevel === 'low') {
            const cross = {
                high: { heavy: 4, day: 1, medium: -3, light: -4 },
                some: { heavy: 2, day: 2, medium: -1, light: -2 }
            }[room.privacy];
            if (cross) {
                score += cross[fabric.density] || 0;
                // 거의 안 비침 중 밝은 색(밝기 L ≥ 80)은 어두운 집이 더 답답해지지 않게 +1
                if (fabric.density === 'heavy' && typeof fabric.light === 'number' && fabric.light >= 80) score += 1;
            }
        }
        // 이중커튼: 낮에는 속지만 쳐 두고 지내므로 덜 비치는 속지를 우대 (겉지는 필요할 때만)
        if (dbl && (fabric.density === 'day' || fabric.density === 'heavy')) score += 2;
        // 질감 취향: 매끈한(쉬폰) / 결 있는(린넨·네프) / 도톰한(보송한 혼방)이 확연히 나뉨 → 고른 질감과 같으면 +8, 다르면 -4 (질감 미입력 원단은 0)
        const tx = fabric.texture;
        if (room.sheerFeel === 'smooth' && tx) score += tx === 'smooth' ? 8 : -4;
        if (room.sheerFeel === 'textured' && tx) score += tx === 'natural' ? 8 : -4;
        // 결 있는 원단 안에서 린넨·린넨룩 +2 (94번, 린넨 느낌으로 유도. 둘 사이 차이는 없음)
        if (room.sheerFeel === 'textured' && tx === 'natural' && ['linen', 'linenlook'].includes(materialOf(fabric))) score += 2;
        if (room.sheerFeel === 'cozy' && tx) score += tx === 'cozy' ? 8 : -4;
        if (room.sheerFeel === 'linen') score += materialOf(fabric) === 'linen' ? 8 : -4;      // 191번: 린넨을 고르면 린넨 소재 먼저
    }

    // 빛 차단 희망 (방): 완전히 어둡게 → 완전 암막을 사실상 최우선, 적당히 → 적당 암막, 들어와도 → 비암막·적당 암막
    if (category === '겉지' && room.lightBlock) {
        const b = blackoutLevel(fabric);
        const table = {
            dark: { full: 10, life: 2, mid: -2, none: -3, unknown: -1 },     // 완전히 어둡게 → 완전암막 최우선
            soft: { full: 1, life: 4, mid: 3, none: 0, unknown: 0 },        // 적당히 → 생활암막·보통
            light: { full: -1, life: 1, mid: 3, none: 3, unknown: 1 }       // 들어와도 → 비암막·보통
        }[room.lightBlock];
        if (table) score += table[b || 'unknown'];
    }
    // 겉지 결 취향 (122번): 결·부드러움 두 값과 손님이 고른 사진의 목표 자리 거리로 0~1 → × FEEL_WEIGHT (색값 다음 순위로만)
    if (category === '겉지' && room.drapeFeel && room.drapeFeel !== 'any') score += drapeFeelScore(fabric, room.drapeFeel);

    // 블라인드 빛 가림: 완전히 어둡게 → 암막(롤 암막이 가장 확실), 적당히 → 일반·콤비, 들어와도 → 투시·콤비
    if (category === '블라인드' && room.lightBlock) {
        const bl = blindLight(fabric), kind = blindKind(fabric);
        const table = {
            dark: { full: kind === 'roll' ? 10 : 7, none: -3, see: -5 },
            soft: { full: 2, none: 4, see: 1 },
            light: { full: -1, none: 2, see: 4 }
        }[room.lightBlock];
        if (table) score += table[bl] || 0;
        if (kind === 'combi' && room.lightBlock !== 'dark') score += 1;      // 빛을 들일 만큼만 맞추기 쉬움
    }
    // 225번 (11-12 사장님): 집 커튼에서 린넨·결 있는 느낌을 골랐으면 린넨룩 블라인드를 조금 앞에 (빛 답 +4 · 종류 답 +8보다 작게)
    if (category === '블라인드' && room.linenHouse && blindLinenLook(fabric)) score += 3;
    // 블라인드 종류 취향 (38-2): 고른 종류와 같으면 +8, 다르면 -4 (프린트는 무늬 차이라 콤비·롤 안에서 감점 없이 섞임)
    if (category === '블라인드' && room.blindWant && room.blindWant !== 'any') {
        const kind = blindKind(fabric);
        if (kind) {
            if (kind === room.blindWant) score += 8;
            else if (kind === 'print' && (room.blindWant === 'combi' || room.blindWant === 'roll')) score += 0;
            else score -= 4;
        }
    }

    if (fabric.categoryType === category) score += 2;
    return score;
}

// 173번: 고른 블라인드 종류(콤비·롤)의 원단만 — 프린트는 두 종류 어디에나(38-2 점수 규칙과 같게). 그 종류가 하나도 없으면 거르지 않음
function blindKindPool(pool, room, category) {
    const want = room && room.blindWant;
    if (category !== '블라인드' || !BLIND_KIND_LABELS[want] || want === 'print' || !Array.isArray(pool)) return pool;      // 271번: 우드 · 알루미늄도 그 종류만(전엔 콤비 · 롤만 걸러, 우드를 골라도 콤비 · 롤이 섞여 나옴)
    const out = pool.filter(f => { const k = blindKind(f); return k === want || (k === 'print' && (want === 'combi' || want === 'roll')); });      // 271번: 프린트는 콤비 · 롤 쪽에만(38-2 점수 규칙과 같게)
    return out.length ? out : pool;
}

// 추천 이유 한 줄 (짧은 말) (사장님이 직접 분류한 원단에만 표시 — 자동 추정값으로는 이유를 말하지 않음)
const TONE_SAY = { warm: '따뜻한', cool: '차가운', neutral: '중간', deep: '짙은' };      // 278번: 원단 이유 한 줄의 톤 말(손님 화면) — TONE_LABELS(웜 · 쿨 …)는 사장님 화면 · 엑셀 읽기 · 견적서가 함께 써서 그대로
const MATERIAL_REASON = { linen: '린넨 특유의 자연스러운 질감', linenlook: '린넨 느낌에 구김이 적은 린넨룩' };      // 견적서·원단 이유 (94번)
function recommendReason(fabric, room, category, maxParts, onlySaid) {
    // onlySaid(원단을 고른 이유 카드, 24번): 손님이 답한 조건(바깥 시선·빛 가림·강한 햇빛)과 원단이 맞는 점만, 있으면 하나만 돌려줌
    if (!isManualTagged(fabric)) return '';
    const said = [];
    const floorT = room.floorTone || 'warm', wallT = room.wallTone || 'warm';
    const targetMood = room.wantMood || deriveRoomMood(room);
    const parts = [];
    if (moodOf(fabric) === targetMood) parts.push(room.wantMood ? `${MOOD_LABELS[targetMood]} 분위기` : MOOD_HINTS[targetMood]);
    if (fabric.tone === 'neutral') parts.push(floorT !== wallT ? '바닥과 벽을 잇는 톤' : '어디에나 어울리는 톤');
    else if (fabric.tone === floorT) parts.push(`바닥과 어울리는 ${TONE_SAY[floorT]} 톤`);
    else if (fabric.tone === wallT) parts.push(`벽과 어울리는 ${TONE_SAY[wallT]} 톤`);
    // 채광별 이유(33번): 맞으면 바깥 시선 문구 대신 맨 앞에
    let lightSay = '';
    if (category === '속지' && room.lightLevel === 'high' && fabric.density === 'day') lightSay = '햇빛이 강한 창이라, 낮에는 밖에서 안이 잘 보이지 않습니다';
    else if (category === '속지' && room.lightLevel === 'low' && (room.privacy === 'high' || room.privacy === 'some') && fabric.density === 'heavy') lightSay = '해가 덜 드는 창이라, 촘촘한 원단으로 골랐습니다';
    else if (category === '속지' && room.lightLevel === 'high' && fabric.density === 'heavy') { parts.push('강한 햇빛을 거르는 비침'); said.push('강한 햇빛을 거르는 비침'); }
    if (category === '속지' && room.sheerFeel && fabric.texture) {
        const msg = room.sheerFeel === 'smooth' && fabric.texture === 'smooth' ? '깔끔하고 매끈한 질감'
            : room.sheerFeel === 'textured' && fabric.texture === 'natural' ? (MATERIAL_REASON[materialOf(fabric)] || '짜임이 보이는 자연스러운 질감')
            : room.sheerFeel === 'cozy' && fabric.texture === 'cozy' ? '도톰하고 포근한 느낌'
            : room.sheerFeel === 'linen' && materialOf(fabric) === 'linen' ? MATERIAL_REASON.linen : '';      // 191번
        if (msg) parts.unshift(msg);   // 고객이 고른 취향 → 앞쪽 (사생활 문장 다음)
    }
    if (category === '속지' && room.privacy) {
        const d = fabric.density;
        const msg = room.privacy === 'high' && (d === 'heavy' || d === 'day') ? '낮에도 안이 보이지 않는 비침'
            : room.privacy === 'some' && (d === 'day' || d === 'medium') ? '적당히 가리는 은은한 비침'
            : room.privacy === 'open' && d === 'light' ? '바깥 풍경과 햇빛이 잘 보이는 원단' : '';
        if (msg && !lightSay) { parts.unshift(msg); said.unshift(msg); }       // 고객이 직접 고른 조건이라 맨 앞에
    }
    if (lightSay) { parts.unshift(lightSay); said.unshift(lightSay); }   // 채광·시선을 함께 말해 주는 문장이라 바깥 시선 문구보다 먼저
    if (category === '겉지' && room.drapeFeel && room.drapeFeel !== 'any') {
        const wantTx = feelWant(room.drapeFeel), fit = drapeFeelFit(fabric, room.drapeFeel);      // 122번: 고른 사진에 가까운(0.8 이상) 원단만 결을 말함
        const ok = fit != null && fit >= 0.8;
        const msg = !ok ? '' : wantTx === 'smooth' ? '깔끔하고 매끈한 질감'
            : wantTx === 'natural' ? (MATERIAL_REASON[materialOf(fabric)] || '짜임이 보이는 자연스러운 질감')
            : wantTx === 'cozy' ? '도톰하고 포근한 느낌' : '';
        if (msg) { parts.unshift(msg); said.unshift(msg); }
    }
    if (category === '겉지' && room.lightBlock) {
        const b = blackoutLevel(fabric);
        const msg = room.lightBlock === 'dark' && b === 'full' ? '빛을 거의 막는 완전 암막'
            : room.lightBlock === 'soft' && b === 'life' ? '눈부심만 줄이는 생활 암막'
            : room.lightBlock === 'soft' && b === 'mid' ? '빛을 살짝 거르는 원단'
            : room.lightBlock === 'light' && (b === 'none' || b === 'mid') ? '햇빛이 은은하게 들어오는 원단' : '';
        if (msg) { parts.unshift(msg); said.unshift(msg); }       // 고객이 직접 고른 조건이라 맨 앞에
    }
    if (category === '블라인드' && room.blindWant && room.blindWant !== 'any') {
        const kind = blindKind(fabric);
        const msg = room.blindWant === 'combi' && kind === 'combi' ? '두 겹 원단을 조절해 빛과 시선을 원하는 만큼 맞출 수 있는 콤비 블라인드'
            : room.blindWant === 'roll' && kind === 'roll' ? '창에 군더더기 없이 깔끔하게 떨어지는 롤스크린'
            : room.blindWant === 'wood' && kind === 'wood' ? '자연스러운 나무 질감으로 공간 분위기를 잡아 주는 우드 블라인드'
            : room.blindWant === 'alu' && kind === 'alu' ? '슬림한 날개로 창가가 깔끔해 보이고 습기 관리가 편한 알루미늄 블라인드' : '';
        if (msg) { parts.unshift(msg); said.unshift(msg); }   // 고객이 고른 블라인드 종류 (38-2·395번)
    }
    if (category === '블라인드' && room.linenHouse && blindLinenLook(fabric)) {
        parts.push(MATERIAL_REASON.linenlook);      // 225번: 집 커튼 취향을 따라감 — 이 공간에서 직접 답한 조건이 아니라 이유 카드(said)에는 안 넣음
    }
    if (category === '블라인드' && room.lightBlock) {
        const bl = blindLight(fabric), kind = blindKind(fabric);
        const msg = room.lightBlock === 'dark' && bl === 'full' ? '햇빛을 거의 막아 주는 암막 블라인드'
            : room.lightBlock === 'light' && bl === 'see' ? '바깥 풍경은 보이면서 눈부신 햇빛만 걸러 주는 투시형 블라인드'
            : room.lightBlock !== 'dark' && kind === 'combi' ? '두 겹 원단을 조절해 빛과 시선을 원하는 만큼 맞출 수 있는 콤비 블라인드' : '';
        if (msg) { if (!parts.includes(msg)) parts.unshift(msg); said.unshift(msg); }
    }
    // 포인트 방향 안내 (394번): 손님이 고른 새 포인트 4축에 맞는 겉지·블라인드면 맨 앞에
    if (pointSideOf(room, category) && typeof colorPlanFits === 'function' && colorPlanFits(fabric, room, category)) {      // 120·394번
        const acc = room.colorAccent === 'value' ? 'value' : (normPointTech(room.colorAccent) || room.colorAccent);
        const msg = (acc !== 'value' && POINT_TECH_SAY[acc]) || { value: '벽보다 짙어 차분해 보이는 색',
            color: '공간에 포인트가 되는 색', point: '공간에 포인트가 되는 색' }[acc];
        if (msg) { parts.unshift(msg); said.unshift(msg); }
    }
    // 소재 한마디 (94번): 린넨룩을 "린넨"이라 부르지 않음
    const matMsg = MATERIAL_REASON[materialOf(fabric)];
    if (matMsg && category !== '블라인드' && !parts.includes(matMsg)) parts.push(matMsg);
    if (onlySaid) return said[0] || '';
    // 짧은 말로 끝냄(예: 깔끔하고 매끈한 결). 원단 고르는 칸은 1개만, 제안서는 2개까지
    return parts.slice(0, maxParts || 2).join(' · ');
}

// ---- 창 방향 (35번): 공간마다 동·서·남·북 최대 2개(반대쪽끼리는 같이 못 고름). 원단을 고른 이유 문장에만 쓰고 추천 점수에는 쓰지 않음 ----
const WINDOW_DIR_WORD = { E: '동', W: '서', S: '남', N: '북' };
const WINDOW_DIR_OPP = { E: 'W', W: 'E', S: 'N', N: 'S' };
function windowDirOf(v) {
    const out = [];
    if (Array.isArray(v)) v.forEach(d => { if (WINDOW_DIR_WORD[d] && !out.includes(d) && !out.includes(WINDOW_DIR_OPP[d]) && out.length < 2) out.push(d); });
    return out;
}
// "남동" · "북서" · "남" (남·북을 앞에). 없으면 빈칸
function windowDirText(v) {
    return windowDirOf(v).sort((a, b) => 'SNEW'.indexOf(a) - 'SNEW'.indexOf(b)).map(d => WINDOW_DIR_WORD[d]).join('');
}
// 맞은편 창: 같은 이름 공간(거실 · 거실 2)의 방향이 서로 반대. 따로 묻지 않고 계산 → 그 공간 이름(없으면 빈칸)
function oppositeRoomOf(room, list) {
    const base = r => (r && (r.roomType || String(r.name || '').replace(/\s*\d+$/, ''))) || '';
    const p = windowDirOf(room && room.windowDir);
    if (!p.length) return '';
    const o = (list || []).find(r => r && r.name !== room.name && base(r) === base(room) && (q => q.length && !p.some(d => q.includes(d)) && p.some(d => q.includes(WINDOW_DIR_OPP[d])))(windowDirOf(r.windowDir)));
    return o ? o.name : '';
}

// 공간 종류(+빛 차단 희망)로 창 구성 추천: 카드 순서는 그대로 두고 "추천" 표시만 붙임
function recommendComposition(room) {
    const t = String((room && (room.roomType || room.name)) || '').replace(/\s*\d+$/, '');
    if (t === '베란다' || t === '서재' || t === '알파룸' || t === '주방') return 'blind_only';
    // 거실·방·드레스룸 등: 빛 가림·바깥 시선 답으로 (모든 공간에서 구성 전에 물음)
    if (room.lightBlock === 'light' && room.privacy === 'open') return 'sheer_only';     // 빛도 시선도 괜찮으면 속지만
    if (room.lightBlock || room.privacy) return 'double';                                 // 그 밖에는 낮엔 속지, 밤엔 겉지
    return null;
}

// 추천 3개 고르기: 점수 순서는 그대로 지키고, "점수가 같을 때만" 아직 안 나온 책자를 먼저 보여줌
// (예전에는 동점이면 엑셀 순서대로 나와 포아 POA1·2·3처럼 같은 책자만 반복됨)
// spread (120번): 포인트 자리면 서로 다른 색 계열이 먼저 — 손님이 3장에서 포인트 색을 눈으로 고름
function showcaseHue(e) {
    const c = e && e.best && e.best.color ? getFabricColors(e.f.id).find(x => x.name === e.best.color) : null;
    return c && typeof c.a === 'number' && typeof c.b === 'number' ? hueGroupOf(c.a, c.b) : null;
}
// 181번: "완전히 어둡게요" 겉지 → 완전 암막만(3개 이상일 때), 모자라면 완전 암막을 맨 앞에. ranked: [{ f, … }] 점수 순으로 줄 세운 목록
function darkFirst(ranked, room, category) {
    if (category !== '겉지' || !room || room.lightBlock !== 'dark' || !Array.isArray(ranked)) return ranked;
    const full = ranked.filter(e => blackoutLevel(e.f) === 'full');
    if (full.length >= 3) return full;
    return full.concat(ranked.filter(e => blackoutLevel(e.f) !== 'full'));
}
function pickShowcase(ranked, n, spread) {
    const out = [], rest = ranked.slice();
    while (out.length < n && rest.length) {
        if (spread && out.length) {
            const used = new Set(out.map(showcaseHue).filter(Boolean));
            const j = rest.findIndex(e => e.fit !== false && showcaseHue(e) && !used.has(showcaseHue(e)));
            if (j >= 0) { out.push(rest.splice(j, 1)[0]); continue; }
        }
        const top = rest[0].best.score;
        const used = new Set(out.map(e => e.f.book));
        let i = rest.findIndex(e => e.best.score === top && !used.has(e.f.book));
        if (i < 0) i = 0;
        out.push(rest.splice(i, 1)[0]);
    }
    return out;
}

// ---- 원단 사진: photos/원단ID.jpg, 색상별은 photos/원단ID__번호.jpg (없으면 .webp, .png 순서로 찾고, 없으면 원단 대표 사진 → 색상 배경) ----
// 34번: 기기에 넣은 사진(직원 화면 › 사진 › 사진 불러오기, IndexedDB)이 있으면 그것을 먼저 씀 → 없으면 photos/ 주소 → 없으면 색 질감
//  colorOnly: 색 사진 주소만 (대표 사진은 빼고)
// 206번: 원단의 성격 한 줄 (사장님이 직원 화면 › 원단 분류에 적은 글). 없으면 ''
function fabricTraitOf(id) {
    const f = (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB.find(x => x.id === id) : null;
    return (f && typeof f.trait === 'string') ? f.trait.trim() : '';
}
// 206번: 색이 여럿인 원단은 그 색 사진이 없을 때 대표 사진으로 넘어가지 않음(다른 색 사진이 이 색처럼 보여서) → 잰 색 칸. 색이 하나뿐(포아 등)이면 대표 사진이 곧 그 색
function photoMayUseGeneric(id, color) {
    return !normalizeColorName(color) || getFabricColors(id).length <= 1;
}
function fabricPhotoUrls(id, color, colorOnly) {
    const sf = sampleBlindFabric(id);
    if (sf) return sf.blindKind ? [scenePhotoUrl('blind', 'blind_' + sf.blindKind)] : [];      // 177번: 커튼 견본은 장면 사진이 없어 색 칸으로
    const col = normalizeColorName(color);
    const repo = repoPhotoUrls(id, col);
    const dev = DevicePhotos.urlOf(id, col);
    if (!col) return dev ? [dev].concat(repo) : repo;
    const colorUrls = (dev ? [dev] : []).concat(repo.slice(0, 3));
    if (colorOnly || !photoMayUseGeneric(id, col)) return colorUrls;      // 206번
    const devG = DevicePhotos.urlOf(id, '');
    return colorUrls.concat(devG ? [devG] : [], repo.slice(3));
}
// 저장소(photos/) 주소만: 사진 확인하기(있는지 HEAD로 확인)가 씀
function repoPhotoUrls(id, color) {
    const base = 'photos/' + encodeURIComponent(id);
    const generic = [base + '.jpg', base + '.webp', base + '.png'];
    const col = normalizeColorName(color);
    if (!col) return generic;
    const cb = base + '__' + encodeURIComponent(col);
    return [cb + '.jpg', cb + '.webp', cb + '.png'].concat(generic);
}

// 분위기·속지 느낌·창 구성·블라인드 종류 장면 사진 이름 (photos/mood/, photos/feel/, photos/comp/, photos/blind/의 기본값. 같은 이름으로 기기에 넣으면 그것이 먼저 — 34·38번)
const SCENE_PHOTOS = {
    mood: ['mood_01_cozy', 'mood_02_clean', 'mood_03_subtle', 'mood_04_natural', 'mood_05_warm', 'mood_06_bright'],
    feel: ['feel_smooth', 'feel_textured', 'feel_cozy', 'feel_linen'],      // 191번: 린넨 장면 · 218번: photos/feel/feel_linen.jpg가 들어와 임시 사진(feel_cozy)은 안 씀
    comp: ['comp_double', 'comp_sheer', 'comp_drape', 'comp_blind'],
    blind: ['blind_combi', 'blind_roll', 'blind_wood', 'blind_alu'],
    tex: ['tex_smooth', 'tex_texture', 'tex_fluffy']      // 겉지 결 접사 (115번): 원단 사진이라 저장소에 두지 않고 기기에만(53번). 없으면 상담란은 글자만
};
// 장면 사진 주소: 기기 사진 → 저장소 기본값
// 191번: 저장소에 아직 없는 장면 사진은 임시로 다른 사진을 씀 (린넨 장면 사진이 photos/feel/에 들어오면 이 칸에서 뺌)
const SCENE_TEMP = {};      // 218번: 린넨 사진이 들어와 비움 (저장소에 아직 없는 장면 사진이 생기면 여기에 '폴더/이름': '대신 쓸 이름')
function scenePhotoUrl(folder, name) {
    return DevicePhotos.sceneUrl(folder, name) || `photos/${folder}/${SCENE_TEMP[folder + '/' + name] || name}.jpg`;
}
// 기기에 넣은 원단 사진 (34번: 원단 사진은 공개 저장소에 두지 않고 기기에만. 분위기·속지 느낌 사진도 넣으면 먼저 씀)
//  - 이 브라우저 주소의 IndexedDB "redam_photos"에 파일 그대로 저장. 비공개 팩·상담 저장과는 따로라 팩을 불러와도 지워지지 않음
//  - 키 = 원단ID(대표 사진) 또는 원단ID__번호(색 사진). 같은 키면 덮어씀
//  - 앱을 켜면 한 번 읽어 주소(blob:)를 만들어 둠 → fabricPhotoUrls가 바로(동기로) 씀. 읽기가 끝나면 ready가 풀림
const DevicePhotos = (() => {
    const DB = 'redam_photos', STORE = 'photos';
    const urls = {}, info = {};       // 키 → blob: 주소 / { name, size, date }
    let dbp = null;
    function open() {
        if (dbp) return dbp;
        dbp = new Promise((res, rej) => {
            if (typeof indexedDB === 'undefined') return rej(new Error('이 브라우저는 기기 저장소를 쓸 수 없어요'));
            const rq = indexedDB.open(DB, 1);
            rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(STORE)) rq.result.createObjectStore(STORE); };
            rq.onsuccess = () => res(rq.result);
            rq.onerror = () => rej(rq.error);
        });
        dbp.catch(() => { dbp = null; });
        return dbp;
    }
    function tx(mode, fn) {
        return open().then(db => new Promise((res, rej) => {
            const t = db.transaction(STORE, mode), st = t.objectStore(STORE);
            let out;
            Promise.resolve(fn(st, v => { out = v; })).catch(rej);
            t.oncomplete = () => res(out);
            t.onerror = () => rej(t.error);
            t.onabort = () => rej(t.error || new Error('저장이 취소되었어요(기기 공간이 부족할 수 있어요)'));
        }));
    }
    function keyOf(id, color) { const c = normalizeColorName(color); return c ? id + '__' + c : id; }
    function setUrl(key, rec) {
        if (urls[key]) URL.revokeObjectURL(urls[key]);
        urls[key] = URL.createObjectURL(rec.blob);
        info[key] = { name: rec.name || key, size: rec.size || rec.blob.size || 0, date: rec.date || '' };
    }
    function dropUrl(key) { if (urls[key]) URL.revokeObjectURL(urls[key]); delete urls[key]; delete info[key]; }
    const ready = tx('readonly', (st, done) => {
        const rq = st.openCursor();
        rq.onsuccess = () => {
            const cur = rq.result;
            if (!cur) return done();
            if (cur.value && cur.value.blob) setUrl(cur.key, cur.value);
            cur.continue();
        };
    }).catch(() => {});
    // 파일 이름 → { id, color } (원단ID__번호.jpg / 원단ID.jpg, 포아는 포아_POA번호.jpg) 또는 { scene } (mood_01_cozy.jpg 등). 규칙에 안 맞거나 없는 원단이면 { why }
    function parseName(fileName) {
        const raw = String(fileName || '').normalize('NFC').trim();
        const m = /^(.+?)\.(jpe?g|png|webp)$/i.exec(raw);
        if (!m) return { why: 'jpg·png·webp 사진이 아님' };
        const stem = m[1].trim();
        // 분위기·속지 느낌·창 구성·블라인드 종류 장면 사진(34·38번): 이름이 정해진 사진들. 키는 "mood/mood_01_cozy"처럼 폴더/이름
        const folder = Object.keys(SCENE_PHOTOS).find(k => SCENE_PHOTOS[k].includes(stem.toLowerCase()));
        if (folder) return { scene: folder + '/' + stem.toLowerCase() };
        if (/^(mood|feel|comp|blind|tex)_/i.test(stem)) return { why: '장면 사진 이름이 아님(mood_01_cozy~mood_06_bright, feel_*, comp_*, blind_*, tex_smooth·tex_texture·tex_fluffy)' };
        // 217번: 블라인드 걸린 사진 — 원단ID__걸린__색번호_열림.jpg / _닫힘.jpg (한 장뿐이면 원단ID__걸린__색번호.jpg). 키는 "hung/원단ID__걸린__색번호_닫힘"
        //   색번호는 그 원단 색 목록에 없어도 받음(팥색·번호모름 — 번호를 모르는 사진). 끝이 _열림·_닫힘이 아닌데 _가 남으면(C11_가까이 등) 안 받음
        const hm = /^(.+?)__걸린__(.+)$/.exec(stem);
        if (hm) {
            const hf = FABRIC_DB.find(f => String(f.id).normalize('NFC') === hm[1].trim());
            if (!hf) return { why: '없는 원단 이름' };
            const sm = /^(.+?)(?:_(열림|닫힘))?$/.exec(hm[2].trim());
            if (!sm || sm[1].includes('_')) return { why: '걸린 사진 이름이 아님(원단ID__걸린__색번호_열림·_닫힘, 한 장이면 원단ID__걸린__색번호)' };
            return { scene: 'hung/' + hf.id + '__걸린__' + sm[1] + (sm[2] ? '_' + sm[2] : '') };
        }
        const at = stem.lastIndexOf('__');
        const id = (at > 0 ? stem.slice(0, at) : stem).trim();
        const color = at > 0 ? normalizeColorName(stem.slice(at + 2)) : '';
        const fab = FABRIC_DB.find(f => String(f.id).normalize('NFC') === id);
        if (!fab) return { why: '없는 원단 이름' };
        if (color && !getFabricColors(fab.id).some(c => c.name === color)) return { why: `${color}번 색이 원단 색상 목록에 없음` };
        return { id: fab.id, color };
    }
    // 여러 장을 한 장씩 차례로 저장 (탭이 멈추지 않게). onProgress(지금까지, 전체)
    async function importFiles(files, onProgress) {
        await ready;
        const list = Array.from(files || []), ok = [], bad = [];
        for (let i = 0; i < list.length; i++) {
            const f = list[i], p = parseName(f.name);
            if (p.why) { bad.push({ name: f.name, why: p.why }); }
            else {
                const key = p.scene || keyOf(p.id, p.color);
                const rec = { blob: f, name: f.name, size: f.size, date: new Date().toISOString().slice(0, 10) };
                try { await tx('readwrite', st => { st.put(rec, key); }); setUrl(key, rec); ok.push(key); }
                catch (e) { bad.push({ name: f.name, why: (e && e.message) || '저장 실패' }); }
            }
            if (onProgress) onProgress(i + 1, list.length);
            await new Promise(r => setTimeout(r, 0));
        }
        // 브라우저가 공간이 모자랄 때 지우지 않게 부탁 (안 되어도 그대로 씀)
        try { if (ok.length && navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
        return { ok, bad };
    }
    async function remove(key) { await tx('readwrite', st => { st.delete(key); }); dropUrl(key); }
    async function clearAll() { await tx('readwrite', st => { st.clear(); }); Object.keys(urls).forEach(dropUrl); }
    return {
        ready, parseName, importFiles, remove, clearAll, keyOf,
        urlOf: (id, color) => urls[keyOf(id, color)] || '',
        sceneUrl: (folder, name) => urls[folder + '/' + name] || '',      // 분위기(mood)·속지 느낌(feel) 사진: 기기에 넣은 것이 있으면 그 주소
        keys: () => Object.keys(urls),
        info: key => info[key] || null,
        totalSize: () => Object.values(info).reduce((a, x) => a + (x.size || 0), 0)
    };
})();

// 217번: 블라인드 걸린 사진(삼보텍스 카탈로그, 기기에만) — 원단 고르기 카드 안 작은 판. 고른 색에 맞는 사진 한 벌 { tag, closed, open, one } 또는 null
//   번호를 아는 사진(그 원단 색 목록에 있는 번호) 중 잰 색값(밝기·붉은기·노란기) 거리가 가장 가까운 것. 고른 색을 안 쟀으면 번호순 첫째.
//   번호를 아는 사진이 없으면, 번호를 모르는 사진(팥색·번호모름 등)이 그 원단에 한 벌뿐일 때만 그것.
function hungPhotoSet(fabricId, colorName) {
    if (typeof DevicePhotos === 'undefined' || !fabricId) return null;
    const pre = 'hung/' + fabricId + '__걸린__', sets = {};
    DevicePhotos.keys().forEach(k => {
        if (k.indexOf(pre) !== 0) return;
        const m = /^(.+?)(?:_(열림|닫힘))?$/.exec(k.slice(pre.length));
        if (!m) return;
        const s = sets[m[1]] = sets[m[1]] || { tag: m[1], closed: '', open: '', one: '' };
        s[m[2] === '열림' ? 'open' : (m[2] === '닫힘' ? 'closed' : 'one')] = DevicePhotos.sceneUrl('hung', k.slice(5));
    });
    const all = Object.values(sets);
    if (!all.length) return null;
    const known = all.filter(s => fabricColorOf(fabricId, s.tag)).sort((x, y) => x.tag.localeCompare(y.tag, 'ko', { numeric: true }));
    if (!known.length) return all.length === 1 ? all[0] : null;
    const p = fabricColorOf(fabricId, colorName);
    if (!colorHasLab(p)) return known[0];
    const d = s => { const c = fabricColorOf(fabricId, s.tag); return colorHasLab(c) ? Math.hypot(c.light - p.light, c.a - p.a, c.b - p.b) : Infinity; };
    return known.slice().sort((x, y) => d(x) - d(y))[0];
}

// 사진 파일을 못 찾으면 다음 확장자를 시도하고, 모두 없으면 사진 칸을 없앰
function photoFallback(el) {
    const i = parseInt(el.getAttribute('data-i') || '0', 10) + 1;
    const urls = fabricPhotoUrls(el.getAttribute('data-id'), el.getAttribute('data-color') || '');
    if (i < urls.length) { el.setAttribute('data-i', i); el.src = urls[i]; } else { el.style.visibility = 'hidden'; }
}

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
    try { const t = JSON.parse(localStorage.getItem(STORE_KEYS.colors)); __colorsCache = (t && typeof t === 'object') ? t : {}; } catch (e) { __colorsCache = {}; }
    return __colorsCache;
}
function saveColorsStore() {
    try { localStorage.setItem(STORE_KEYS.colors, JSON.stringify(colorsStore())); } catch (e) { console.warn('색상 저장 실패', e); }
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
    try { s = JSON.parse(localStorage.getItem(COLOR_TECH_KEY)); } catch (e) {}
    const out = Object.assign({}, COLOR_TECH_DEF);
    if (s && typeof s === 'object') Object.keys(out).forEach(k => { if (typeof s[k] === 'number' && isFinite(s[k])) out[k] = s[k]; });
    return out;
}
function setColorTechCfg(cfg) { try { if (cfg) localStorage.setItem(COLOR_TECH_KEY, JSON.stringify(cfg)); else localStorage.removeItem(COLOR_TECH_KEY); } catch (e) {} }
// 색 차이 CIEDE2000 (102번, 동일색에만 씀)
function techDE2000(x, y) {
    const rad = Math.PI / 180, p7 = v => Math.pow(v, 7), P25 = p7(25);
    const C1 = Math.hypot(x.a, x.b), C2 = Math.hypot(y.a, y.b), Cm = (C1 + C2) / 2;
    const G = 0.5 * (1 - Math.sqrt(p7(Cm) / (p7(Cm) + P25)));
    const a1 = x.a * (1 + G), a2 = y.a * (1 + G);
    const c1 = Math.hypot(a1, x.b), c2 = Math.hypot(a2, y.b);
    const hOf = (b, a) => (b === 0 && a === 0) ? 0 : (Math.atan2(b, a) / rad + 360) % 360;
    const h1 = hOf(x.b, a1), h2 = hOf(y.b, a2);
    const dL = y.L - x.L, dC = c2 - c1;
    let dh = 0;
    if (c1 * c2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
    const dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 * rad);
    const Lm = (x.L + y.L) / 2, cm = (c1 + c2) / 2;
    let hm = h1 + h2;
    if (c1 * c2 !== 0) hm = Math.abs(h1 - h2) > 180 ? (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2 : (h1 + h2) / 2;
    const Tt = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.20 * Math.cos((4 * hm - 63) * rad);
    const Sl = 1 + 0.015 * (Lm - 50) * (Lm - 50) / Math.sqrt(20 + (Lm - 50) * (Lm - 50));
    const Sc = 1 + 0.045 * cm, Sh = 1 + 0.015 * cm * Tt;
    const Rt = -2 * Math.sqrt(p7(cm) / (p7(cm) + P25)) * Math.sin(60 * Math.exp(-Math.pow((hm - 275) / 25, 2)) * rad);
    return Math.sqrt(Math.pow(dL / Sl, 2) + Math.pow(dC / Sc, 2) + Math.pow(dH / Sh, 2) + Rt * (dC / Sc) * (dH / Sh));
}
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

// ==============================================================
// 원단 찾기 (직원 화면 › 원단 › 찾기): 원단의 색 하나 = 카드 한 장. 색이 없는 원단은 원단 한 장
//  - "원단만 시킬 때" 품목(고객 추천에서 숨긴 것)은 빼고 보여 줌. 블라인드는 색 정보(색상코드·밝기·색 값)가 들어온 색만 나옴
//  - 색 값: 밝기 L(0~100) · 붉은기 a · 노란기 b → 채도 C = √(a²+b²), 색조 각도 h = atan2(b, a) (0~360°)
// ==============================================================
const LIGHT_BAND_LABELS = { l5: '아주 밝음', l4: '밝음', l3: '중간', l2: '진함', l1: '아주 진함' };
function lightBandOf(L) { return typeof L !== 'number' ? null : (L >= 85 ? 'l5' : (L >= 70 ? 'l4' : (L >= 55 ? 'l3' : (L >= 40 ? 'l2' : 'l1')))); }
const CHROMA_LABELS = { s0: '거의 없음', s1: '은은함', s2: '또렷함', s3: '선명함' };
function chromaBandOf(C) { return typeof C !== 'number' ? null : (C < 3.5 ? 's0' : (C < 8 ? 's1' : (C < 15 ? 's2' : 's3'))); }
const HUE_LABELS = { gray: '회색 (무채색)', beige: '베이지·브라운', yellow: '크림·노랑·올리브', red: '핑크·로즈·붉은 브라운', green: '민트·그린', blue: '블루·네이비' };
function hueGroupOf(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number') return null;
    if (Math.hypot(a, b) < 3.5) return 'gray';
    const h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    return (h < 60 || h >= 330) ? 'red' : (h < 95 ? 'beige' : (h < 140 ? 'yellow' : (h < 200 ? 'green' : 'blue')));
}
// 색 번호는 두 자리로 보여 줌 (샘플북 표기: 01, 02 …). 이름으로 넣은 색은 그대로
function colorNoLabel(name) { return /^\d+$/.test(String(name)) ? String(name).padStart(2, '0') : String(name || ''); }
// 원단 폭: 대폭 = 270cm 이상 (블라인드는 해당 없음). 책자의 폭 표기에 ±3cm쯤 오차가 있어 279cm(110인치)도 대폭으로 봄
const WIDE_SPEC_CM = 270;
const WIDTH_LABELS = { wide: '대폭', normal: '일반폭' };
// 가격대(직원 화면 전용): 판매가를 같은 종류·같은 단위끼리(속지 Y당, 겉지 Y당, 겉지 폭당 …) 낮은 순으로 줄 세워 셋으로 나눔
//  - tier = 낮음/중간/높음, rank = 그 묶음 안에서의 자리(0 = 가장 낮음 ~ 1 = 가장 높음. 단위가 다른 원단끼리 "가격 낮은 순"으로 줄 세울 때 씀)
const PRICE_TIER_LABELS = { low: '낮음', mid: '중간', high: '높음' };
function fabricPriceTiers(list) {
    const groups = {}, out = {};
    list.forEach(f => { const k = `${f.categoryType}|${f.calcType}`; (groups[k] = groups[k] || []).push(f); });
    Object.keys(groups).forEach(k => {
        const g = groups[k], prices = g.map(f => f.price || 0).sort((a, b) => a - b), n = prices.length;
        const t1 = prices[Math.ceil(n / 3) - 1], t2 = prices[Math.ceil(2 * n / 3) - 1];
        g.forEach(f => {
            const p = f.price || 0;
            out[f.id] = n < 2 ? { tier: 'mid', rank: 0.5 } : { tier: p <= t1 ? 'low' : (p <= t2 ? 'mid' : 'high'), rank: prices.indexOf(p) / (n - 1) };
        });
    });
    return out;
}
// 400번(결정 #658): 견적 단계 '같은 색 실속 원단 1초 교체' 후보 탐색 (직원 화면 전용)
//  - 같은 종류(속지·겉지·같은 블라인드 종류, 숨김·실물샘플 제외)
//  - 색 차이 CIEDE2000 ≤ 4.0 우선(없으면 6.0까지 완화 + relaxed: true)
//  - 기능 유지 우선(겉지 암막 · 속지 비침 · 블라인드 빛가림 — 달라지면 funcTag 표시)
//  - 현재 품목 실제 판매가(Pricing.priceItem)보다 10% 이상 저렴한 원단 최대 3건
function findBudgetSwaps(c, opts) {
    const o = Object.assign({ maxDE: 4.0, fallbackDE: 6.0, minSavePct: 0.10, limit: 3 }, opts || {});
    if (!c || typeof Pricing === 'undefined') return { ok: false, reason: '품목 정보를 읽을 수 없어요.', curPrice: 0, list: [] };
    const curFab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
    if (!curFab || curFab.sampleOnly) return { ok: false, reason: '실물 견본이거나 원단이 선택되지 않아 대안을 찾을 수 없어요.', curPrice: 0, list: [] };
    const curCols = getFabricColors(curFab.id).filter(colorHasLab);
    const curCol = (c.colorName ? fabricColorOf(curFab.id, c.colorName) : null) || (curCols.length === 1 ? curCols[0] : null);
    if (!curCol || !colorHasLab(curCol)) return { ok: false, reason: '고른 색의 측정 값이 없어 같은 색 실속 대안을 찾을 수 없어요.', curPrice: 0, list: [] };
    const curPr = Pricing.priceItem(c, curFab);
    const curPrice = (curPr && curPr.curtainSubtotal) || 0;
    if (!(curPrice > 0)) return { ok: false, reason: '현재 품목 금액을 계산할 수 없어요.', curPrice: 0, list: [] };
    const curLab = { L: curCol.light, a: curCol.a, b: curCol.b };
    const isBlind = curFab.categoryType === '블라인드';
    const curBk = isBlind ? blindKind(curFab) : null;
    const curBlk = curFab.categoryType === '겉지' ? blackoutLevel(curFab) : null;
    const curDen = curFab.categoryType === '속지' ? (curFab.density || null) : null;
    const curBl = isBlind ? (blindLight(curFab) || null) : null;
    const basePool = fabricTwinDedupe(FABRIC_DB.filter(f =>
        f && f.id !== curFab.id && !isCustomerHidden(f) && !f.sampleOnly && f.price > 0 &&
        f.categoryType === curFab.categoryType && (!isBlind || blindKind(f) === curBk)
    ));
    const cands = [];
    basePool.forEach(f => {
        const testItem = Object.assign({}, c, { fabricId: f.id });
        const pr = Pricing.priceItem(testItem, f);
        const newPrice = (pr && pr.curtainSubtotal) || 0;
        if (!(newPrice > 0) || newPrice >= curPrice) return;
        const save = curPrice - newPrice;
        if (save / curPrice < o.minSavePct) return;
        const cols = getFabricColors(f.id).filter(colorHasLab);
        if (!cols.length) return;
        let bestCol = null, bestDE = Infinity;
        cols.forEach(cl => {
            const de = techDE2000(curLab, { L: cl.light, a: cl.a, b: cl.b });
            if (de < bestDE) { bestDE = de; bestCol = cl; }
        });
        if (!bestCol || bestDE > o.fallbackDE) return;
        let funcSame = true, funcTag = '';
        if (curFab.categoryType === '겉지') {
            const candBlk = blackoutLevel(f);
            funcSame = !curBlk || curBlk === candBlk;
            if (!funcSame && candBlk) funcTag = BLACKOUT_LABELS[candBlk] || candBlk;
        } else if (curFab.categoryType === '속지') {
            const candDen = f.density || null;
            funcSame = !curDen || curDen === candDen;
            if (!funcSame && candDen) funcTag = DENSITY_LABELS[candDen] || candDen;
        } else if (isBlind) {
            const candBl = blindLight(f) || null;
            funcSame = !curBl || curBl === candBl;
            if (!funcSame && candBl) funcTag = BLIND_LIGHT_LABELS[candBl] || candBl;
        }
        cands.push({
            fabricId: f.id,
            fabName: f.name || '',
            fabBook: f.book || '',
            colorName: bestCol.name,
            colorLabel: (typeof custColorName === 'function') ? custColorName(f.id, bestCol.name) : (bestCol.label || ''),
            curHex: curCol.hex || '',
            hex: bestCol.hex || '',
            redamCode: (typeof redamNo === 'function') ? redamNo(f.id, bestCol.name) : '',
            de: Math.round(bestDE * 10) / 10,
            relaxed: bestDE > o.maxDE,
            funcSame,
            funcRank: funcSame ? 0 : 1,
            funcTag,
            curPrice,
            newPrice,
            save,
            savePct: Math.round((save / curPrice) * 100)
        });
    });
    const strict = cands.filter(x => !x.relaxed);
    const picked = (strict.length ? strict : cands)
        .sort((a, b) => a.funcRank - b.funcRank || a.de - b.de || b.save - a.save)
        .slice(0, o.limit);
    return { ok: true, curPrice, curHex: curCol.hex || '', relaxed: !strict.length && picked.length > 0, list: picked };
}
// ---- 같은 원단 묶음 (58번): 같은 블라인드가 두 원단으로 들어 있을 때 화면에는 한 장만 (데이터는 합치지 않음) ----
//  - 56번 합치기 전의 삼보텍스(영어 이름)·콤비(한글 이름) 짝 → 콤비 쪽이 대표, 삼보텍스 쪽은 콤비에 없는 색만
//  - 폭당/마당 짝은 묶지 않음 (10-20 사장님: "원단만 시킬때" 줄은 앱에 쓰지 않고 가격은 엑셀에서 확인)
function fabricTwinReps(list) {
    const pool = list || FABRIC_DB.filter(f => !isCustomerHidden(f));
    const inPool = new Set(pool.map(f => f.id)), groupOf = {}, groups = {}, repOf = {}, sambo = new Set();
    pool.forEach(f => { groupOf[f.id] = f.id; });
    try {
        findSamboCombiPairs().pairs.forEach(p => {
            if (inPool.has(p.oldId) && inPool.has(p.newId)) { groupOf[p.oldId] = groupOf[p.newId]; sambo.add(p.oldId); }
        });
    } catch (e) {}
    pool.forEach((f, i) => { (groups[groupOf[f.id]] = groups[groupOf[f.id]] || []).push({ f, i }); });
    Object.keys(groups).forEach(k => {
        const g = groups[k];
        const rep = g.length === 1 ? g[0] : g.slice().sort((a, b) => (sambo.has(a.f.id) - sambo.has(b.f.id)) || (a.i - b.i))[0];
        g.forEach(x => { repOf[x.f.id] = rep.f.id; });
    });
    return repOf;
}
// 고객 화면에 보일 원단만 (같은 원단 묶음에서 대표 하나씩, 58번)
function fabricTwinDedupe(list) {
    const repOf = fabricTwinReps(list);
    return list.filter(f => repOf[f.id] === f.id);
}
// 원단 찾기 목록에서 원단ID·색으로 카드 찾기. 묶음의 다른 원단(삼보텍스 짝)으로 들어 있는 색이면 같은 묶음의 같은 색 카드 (58번)
function finderFind(list, fabricId, color) {
    const key = fabricId + '__' + (color || '');
    const hit = (list || []).find(e => e.key === key);
    if (hit || !fabricId) return hit || null;
    const twin = (list || []).find(e => e.twins && e.twins.includes(fabricId));
    if (!twin) return null;
    return list.find(e => e.group === twin.group && e.color === (color || '')) || null;
}
// 색 수: 실제 등록된 색만 (색이 없는 원단의 빈 카드는 세지 않음, 58번) · 원단 수: 같은 원단 묶음은 하나로
function finderColorTotal(list) { return (list || []).filter(e => e.color !== '').length; }
function finderFabricTotal(list) { return new Set((list || []).map(e => e.group || e.fabricId)).size; }
// 색이 아직 등록 안 된 원단 수 (직원 화면 숫자 옆에 따로 알림)
function finderNoColorNote(list) {
    const n = (list || []).filter(e => e.color === '').length;
    return n ? ` · 색 미등록 원단 ${n}개` : '';
}
function finderEntries() {
    const out = [];
    const tiers = fabricPriceTiers(FABRIC_DB.filter(f => !isCustomerHidden(f)));
    const repOf = fabricTwinReps();
    const twinsOf = {};
    Object.keys(repOf).forEach(id => { (twinsOf[repOf[id]] = twinsOf[repOf[id]] || []).push(id); });
    // 대표 원단을 먼저 넣고, 묶음의 다른 원단은 대표에 없는 색만 (같은 원단의 같은 색이 두 번 나오지 않게)
    const order = FABRIC_DB.filter(f => !isCustomerHidden(f));
    order.sort((a, b) => (repOf[a.id] === a.id ? 0 : 1) - (repOf[b.id] === b.id ? 0 : 1));
    const seen = {};
    order.forEach(f => {
        const group = repOf[f.id] || f.id, isRep = group === f.id;
        const had = seen[group] || (seen[group] = new Set());
        const m = f.manual || {};
        const blind = f.categoryType === '블라인드' || f.calcType === 'hebe';
        const sheer = !blind && f.categoryType === '속지';
        const make = c => {
            const tone = (c && c.tone) || (m.tone ? f.tone : null);          // 직접 정한 톤만 (이름으로 추측한 톤은 "미정")
            const L = (c && typeof c.light === 'number') ? c.light : (typeof f.light === 'number' ? f.light : null);
            const hasAb = !!(c && typeof c.a === 'number' && typeof c.b === 'number');
            const C = hasAb ? Math.hypot(c.a, c.b) : null;
            // 느낌은 색마다: 색의 톤·밝기를 덮어써서 계산 (rankColorsFor와 같은 방식)
            const view = c ? Object.assign({}, f, { tone: c.tone || f.tone, light: L, chroma: C, manual: Object.assign({}, m, { tone: (!!c.tone && !c.toneAuto) || !!m.tone }) }) : f;      // 302번
            return {
                key: f.id + '__' + (c ? c.name : ''), fabric: f, fabricId: f.id, group, twins: twinsOf[group] || [f.id], book: f.book, fabName: f.name, cat: blind ? 'blind' : (sheer ? 'sheer' : 'drape'),
                color: c ? c.name : '', no: c ? colorNoLabel(c.name) : '', label: (c && c.label) || '',
                tone, toneAuto: !!(c && c.toneAuto), L, band: lightBandOf(L), hex: (c && c.hex) || null, a: hasAb ? c.a : null, b: hasAb ? c.b : null,
                C, sat: chromaBandOf(C), hue: hasAb ? hueGroupOf(c.a, c.b) : null,
                texture: (f.texture && TEXTURE_LABELS[f.texture]) ? f.texture : null,
                blackout: (sheer || blind) ? null : blackoutLevel(f),
                density: (sheer && m.density && DENSITY_LABELS[f.density]) ? f.density : null,
                blindLight: blind ? blindLight(f) : null, blindKind: blind ? blindKind(f) : null,      // 블라인드: 암막/일반/투시 · 콤비/롤/프린트
                specCm: blind ? null : (f.specCm || null), wide: (blind || !f.specCm) ? null : (f.specCm >= WIDE_SPEC_CM ? 'wide' : 'normal'),
                price: f.price || 0, priceTier: tiers[f.id].tier, priceRank: tiers[f.id].rank,
                view,       // 이 색의 톤·밝기를 입힌 원단 (공간에 어울리는 점수를 낼 때 씀)
                mood: (hasMoodInput(f) || L != null) ? moodOf(view) : null
            };
        };
        const colors = getFabricColors(f.id).filter(c => !had.has(c.name));
        if (!isRep && !colors.length) return;      // 묶음의 다른 원단: 대표에 없는 색이 없으면 카드 없음
        (colors.length ? colors.map(make) : [make(null)]).forEach(e => { if (!blind || e.hex || e.L != null || e.a != null) { out.push(e); if (e.color !== '') had.add(e.color); } });
    });
    // 대표에 색이 없는데 묶음의 다른 원단에 색이 있으면 대표의 빈 카드는 뺌
    return out.filter(e => e.color !== '' || !out.some(x => x.group === e.group && x.color !== ''));
}
// 두 색이 얼마나 다른지: Lab 거리 ΔE = √(ΔL² + Δa² + Δb²). 색 값(밝기·붉은기·노란기)이 모두 있는 색끼리만 잼
function finderHasLab(e) { return !!e && e.L != null && e.a != null && e.b != null; }
function colorDistance(p, q) { return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b); }
// ---- 벽·바닥 잇기: 직원 화면 원단 찾기의 세 방식(15번)과 고객 화면 "색 잇기"(20번)가 같은 계산을 씀 ----
//  - bridge(그 중간으로 = 벽·바닥 이어주기): 벽~바닥을 잇는 선 가까이(BRIDGE_TUBE 안)의 색 중 "이어주는 색"(벽 쪽에 가까운 점)에 가까운 순
//  - wall(넓어 보이게 = 벽과 맞추기): 벽과 색 차이가 작은 순 / floor(바닥과 어울리게): 바닥보다 밝은 색 중 "바닥 + 밝기 14" 근처 순
const BRIDGE_TUBE = 11.5;      // 임시값 (현장 시험 뒤 확정)
const FLOOR_LIFT = 14;         // 바닥과 맞추기: 바닥보다 이만큼 밝은 색 근처를 먼저 (밝기 88까지)
function roomLinkOk(mc, mode) {
    if (/^fur\d$/.test(String(mode))) return !!roomLinkFur(mc, mode);
    return !!mc && (mode === 'bridge' ? !!(mc.wall && mc.floor && mc.bridge) : !!mc[mode]);
}
// 'fur0'~'fur2' → 그대로 두는 가구 중 그 번째 (98번)
function roomLinkFur(mc, mode) {
    const list = ((mc && mc.furniture) || []).filter(f => f && f.stay !== false && typeof f.L === 'number' && typeof f.a === 'number' && typeof f.b === 'number');
    return list[+String(mode).slice(3)] || null;
}
// 점에서 벽~바닥 선분까지 거리(line)와 이어주는 색까지 거리(target)
function bridgeDistances(e, mc) {
    const w = mc.wall, f = mc.floor;
    const v = [f.L - w.L, f.a - w.a, f.b - w.b], d = [e.L - w.L, e.a - w.a, e.b - w.b];
    const len2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1;
    const t = Math.max(0, Math.min(1, (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / len2));
    const line = Math.hypot(d[0] - t * v[0], d[1] - t * v[1], d[2] - t * v[2]);
    return { line, target: colorDistance(e, mc.bridge) };
}
// 색 하나(e: L·a·b)가 그 방식에 얼마나 맞는지: 작을수록 잘 맞음. 맞지 않으면 null (띠 밖, 바닥보다 어두움 등)
function roomLinkDistance(e, mc, mode) {
    if (!roomLinkOk(mc, mode) || typeof e.L !== 'number' || typeof e.a !== 'number' || typeof e.b !== 'number') return null;
    if (mode === 'bridge') {
        const d = bridgeDistances(e, mc), lowL = Math.min(mc.wall.L, mc.floor.L) - 4;
        return (d.line <= BRIDGE_TUBE && e.L >= lowL) ? d.target * 0.65 + d.line * 0.35 : null;
    }
    if (mode === 'wall') return colorDistance(e, mc.wall);
    if (/^fur\d$/.test(mode)) return colorDistance(e, roomLinkFur(mc, mode));      // 아끼는 가구 색에 맞춤 (98번)
    if (e.L < mc.floor.L) return null;
    return colorDistance(e, { L: Math.min(88, mc.floor.L + FLOOR_LIFT), a: mc.floor.a, b: mc.floor.b });
}
// 고객 화면 "색 잇기" 답을 원단 추천에 더하는 점수 (겉지·속지, 색 값이 있는 색만). 거리 0이면 +LINK_WEIGHT, LINK_RANGE 이상이면 0
//  - 처음 값(20번 3단계, Claude Code 제안): 속지 느낌 +8과 같은 무게. 현장에서 써 보며 사장님이 정함
const LINK_WEIGHT = 8, LINK_RANGE = 20;
function roomLinkBonus(c, room) {
    if (!room || !room.linkDir || !c) return 0;
    const d = roomLinkDistance({ L: c.light, a: c.a, b: c.b }, room.measuredColor, room.linkDir);
    return d == null ? 0 : LINK_WEIGHT * Math.max(0, 1 - d / LINK_RANGE);
}
// 색 잇기를 고르지 않은 손님 (91번): 집 분위기(잰 벽 색, deriveRoomMood) 뒤의 보조 점수. 원단 색이 이어주는 색(벽~바닥 중간)에 가까울수록 최대 +SOFT_WEIGHT
//  - 톤 점수 차이(2점 이상)보다 작게. 중간색(은은한)으로 쏠릴 위험이 있어 시험 칸에서 켜고 끄며 비교(window.ROOM_SOFT_ON)
const SOFT_WEIGHT = 1.5, SOFT_RANGE = 12;      // 색감(a·b) 거리 12 이상이면 0 (밝기를 뺐으니 25에서 줄임, 임시값)
if (typeof window !== 'undefined' && window.ROOM_SOFT_ON === undefined) window.ROOM_SOFT_ON = true;
function roomSoftBonus(c, room) {
    if (typeof window !== 'undefined' && window.ROOM_SOFT_ON === false) return 0;
    const mc = room && room.measuredColor;
    if (!mc || !c || typeof c.light !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return 0;
    const target = mc.bridge || mc.wall || mc.floor;
    if (!finderHasLab(target)) return 0;
    // 밝기(L)는 빼고 색감(a·b)만 비교 (91번 보완, 10-26 결정: 밝기는 90번 분위기·집 분위기가 정함. 색 있는 속지도 집 색감에 맞으면 올라오게). 속지·겉지 같음
    const d = Math.hypot(c.a - target.a, c.b - target.b);
    return SOFT_WEIGHT * Math.max(0, 1 - d / SOFT_RANGE);
}
// 포인트 자리 가산점 (160번): 색이 또렷할수록(채도 POINT_POP_RANGE에서 가득) 최대 +POINT_POP_WEIGHT. 집 색 가까움 점수(roomLinkBonus·roomSoftBonus) 대신 씀
const POINT_POP_WEIGHT = 1.5, POINT_POP_RANGE = 30;
function pointPopBonus(c) {
    if (!c || typeof c.a !== 'number' || typeof c.b !== 'number') return 0;
    return POINT_POP_WEIGHT * Math.min(1, Math.hypot(c.a, c.b) / POINT_POP_RANGE);
}
// 가구 색 정렬 보너스 (395번): 유지 가구와 가까운 원단 색을 앞순위로 (열어 두는 포인트는 가중치 2배)
function furSoftBonus(c, room) {
    const mc = room && room.measuredColor;
    if (!mc || !c) return 0;
    const fi = pointFurInfo(mc, c);
    if (!fi || !fi.linked) return 0;
    const w = roomIsPointOpen(room) ? 4.0 : 2.0;
    return w * Math.max(0.35, 1 - Math.min(fi.minDE, 24) / 24);
}
// 빛 보정 (105번, 10-26 결정): 창 방향은 취향이 아니라 사실 → 모든 갈래에 조용히 적용. 북향(북·북동·북서)만 따뜻한 색을 조금 앞으로 · 찬 회색은 조금 뒤로(180번)
//  - 남·동 그대로, 서향은 오후 빛이 이미 따뜻해 그대로. 이유 문장에는 안 드러냄(창 방향은 "골랐습니다"의 근거가 아님), 방 그림에도 반영 안 함
//  - 약하게: 이어주는 색(+1.5)보다 작게. 시험 칸에서 켜고 끄며 비교(window.LIGHT_FIX_ON)
const LIGHT_FIX_WEIGHT = 1;
if (typeof window !== 'undefined' && window.LIGHT_FIX_ON === undefined) window.LIGHT_FIX_ON = true;
// 180번: 찬 회색 — 색 사전(88번) 계열이 쿨 그레이, 또는 블루·그린 계열인데 색 기운이 적은(채도 12 미만) 색. 북쪽 빛에서 더 푸르고 짙게 보임 · 아주 짙은 색·또렷한 색은 뺌(219번)
//  c: 원단 색(light·a·b) 또는 잰 색(L·a·b)
function isCoolGray(c) {
    const L = c && (typeof c.L === 'number' ? c.L : c.light);
    if (!c || typeof L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number' || typeof proColorName !== 'function') return false;
    const p = proColorName(L, c.a, c.b);
    if (!p) return false;
    // 219번: 아주 짙은 색(색 사전 이름의 기준 밝기 35 아래 — 다크 차콜·잉크 블랙·네이비 등)·또렷한 색은 찬 회색이 아님
    if (p.L < 35 || (typeof pointVivid === 'function' && pointVivid({ L: L, a: c.a, b: c.b }))) return false;
    return p.fam === 'cool' || ((p.fam === 'blue' || p.fam === 'green') && Math.hypot(c.a, c.b) < 12);
}
function lightFixBonus(c, room) {
    if (typeof window !== 'undefined' && window.LIGHT_FIX_ON === false) return 0;
    if (!c || !room || !windowDirOf(room.windowDir).includes('N')) return 0;
    // 따뜻한 색: 사장님이 정한 톤이 웜이면, 톤이 없으면 잰 색값이 노랑·빨강 쪽(b ≥ 6)이면
    const warm = c.tone ? c.tone === 'warm' : (typeof c.b === 'number' && c.b >= 6 && (c.a || 0) > -3);
    if (warm) return LIGHT_FIX_WEIGHT;
    return isCoolGray(c) ? -LIGHT_FIX_WEIGHT : 0;      // 180번: 북쪽이 든 창에서 찬 회색은 조금 뒤로
}
function colorDistanceWord(d) { return d < 3 ? '거의 같음' : (d < 6 ? '아주 비슷' : (d < 10 ? '비슷' : '조금 다름')); }

// ---- 사장님이 직접 지정한 분류(덮어쓰기). 엑셀을 다시 불러와도 유지됩니다 ----
function loadTagOverrides() {
    try { const t = JSON.parse(localStorage.getItem(STORE_KEYS.tags)); return (t && typeof t === 'object') ? t : {}; } catch (e) { return {}; }
}
function saveTagOverrides(o) {
    try { localStorage.setItem(STORE_KEYS.tags, JSON.stringify(o)); } catch (e) { console.warn('분류 저장 실패', e); }
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}
function applyTagOverrides(list) {
    const o = loadTagOverrides();
    (list || FABRIC_DB).forEach(f => {
        f.manual = f.manual || { tone: false, mood: false };
        const t = o[f.id];
        if (t && t.tone && TONE_LABELS[t.tone]) { f.tone = t.tone; f.manual.tone = true; }
        if (t && t.mood && MOOD_LABELS[t.mood]) { f.mood = t.mood; f.manual.mood = true; }
        if (t && t.density && DENSITY_LABELS[t.density]) { f.density = t.density; f.manual.density = true; }
        if (t && t.blackout && BLACKOUT_LABELS[t.blackout]) { f.blackout = t.blackout; f.manual.blackout = true; }
        if (t && t.texture && TEXTURE_LABELS[t.texture]) { f.texture = t.texture; f.manual.texture = true; }
        if (t && t.material && MATERIAL_LABELS[t.material]) f.material = t.material;      // 소재 (94번)
        f.hideOverride = (t && (t.hide === 'yes' || t.hide === 'no')) ? t.hide : null;
        f.trait = (t && typeof t.trait === 'string' && t.trait.trim()) ? t.trait.trim() : null;      // 원단의 성격 한 줄 (206번, 사장님이 적음)
    });
}

// 고객 추천에서 숨길 원단인지: 사장님이 직접 정한 값이 우선, 없으면 비고의 "원단만 시킬때"를 따름
function isCustomerHidden(f) {
    if (!f) return true;
    if (f.hideOverride === 'yes') return true;
    if (f.hideOverride === 'no') return false;
    return !!f.fabricOnly;
}
function setFabricTag(id, key, val) {
    const o = loadTagOverrides();
    o[id] = o[id] || {};
    if (!val) delete o[id][key]; else o[id][key] = val;
    if (!o[id].tone && !o[id].mood && !o[id].density && !o[id].hide && !o[id].blackout && !o[id].texture && !o[id].material && !o[id].trait) delete o[id];      // 206번: trait
    saveTagOverrides(o);
    const f = FABRIC_DB.find(x => x.id === id);
    if (f && key === 'hide') {
        f.hideOverride = val || null;
    } else if (f && key === 'trait') {
        f.trait = val || null;      // 원단의 성격 (206번): 자동 분류를 다시 돌리지 않음
    } else if (f && key === 'material') {
        f.material = val || null;      // 소재 (94번)
    } else if (f && key === 'texture') {
        f.texture = val || null; f.manual = f.manual || {}; f.manual.texture = !!val;
    } else if (f && key === 'blackout') {
        f.blackout = val || null; f.manual = f.manual || {}; f.manual.blackout = !!val;
    } else if (f) {
        if (!val) { f[key] = null; f.manual = f.manual || {}; f.manual[key] = false; if (key !== 'density') f.tags = null; autoTagFabricAttributes(f); applyTagOverrides([f]); }
        else { f[key] = val; f.manual = f.manual || {}; f.manual[key] = true; }
    }
    saveFabricDb(false);
    if (typeof renderTagEditor === 'function') renderTagEditor();
}
function clearFabricTags(id) {
    const o = loadTagOverrides();
    const keepHide = o[id] && o[id].hide;                  // "고객 추천 숨김" 설정은 그대로 둠
    const keepTrait = o[id] && o[id].trait;                // 원단의 성격 글도 그대로 둠 (206번)
    if (keepHide || keepTrait) o[id] = Object.assign({}, keepHide ? { hide: keepHide } : {}, keepTrait ? { trait: keepTrait } : {}); else delete o[id];
    saveTagOverrides(o);
    const f = FABRIC_DB.find(x => x.id === id);
    if (f) { f.tone = null; f.mood = null; f.density = null; f.blackout = null; f.texture = null; f.material = null; f.tags = null; f.manual = { tone: false, mood: false, density: false, blackout: false, texture: false }; autoTagFabricAttributes(f); }
    saveFabricDb(false);
    if (typeof renderTagEditor === 'function') renderTagEditor();
}

// ==============================================================
// 저장소 (localStorage)
// ==============================================================
function updateDbBadgeText(text) {
    const badge = document.getElementById('dbLoadedBadge');
    if (badge) badge.textContent = text;
}

function loadPrivateStore() {
    try {
        const raw = localStorage.getItem(STORE_KEYS.priv);
        if (raw) Costing.setPrivate(JSON.parse(raw));
    } catch (e) { console.warn('비공개 보관함 읽기 실패', e); }
}

function savePrivateStore() {
    localStorage.setItem(STORE_KEYS.priv, JSON.stringify({ rules: Costing.state.rules, costs: Costing.state.costs }));
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}

function loadFabricDb() {
    let loaded = null;
    try {
        const saved = localStorage.getItem(STORE_KEYS.fabrics);
        if (saved) loaded = JSON.parse(saved);
    } catch (e) { loaded = null; }
    if (!Array.isArray(loaded) || loaded.length === 0) loaded = JSON.parse(JSON.stringify(SAMPLE_FABRICS));
    FABRIC_DB = loaded.map(f => autoTagFabricAttributes(f));
    applyTagOverrides(FABRIC_DB);
    if (typeof updateBookFilterOptions === 'function') updateBookFilterOptions();
    if (typeof renderDbTable === 'function') renderDbTable();
    if (typeof renderDupCleanButton === 'function') renderDupCleanButton();
    updateDbBadgeText(`DB 품목 (${FABRIC_DB.length}개)`);
}

function saveFabricDb(triggerRoomsRender = true) {
    localStorage.setItem(STORE_KEYS.fabrics, JSON.stringify(FABRIC_DB));
    if (typeof assignRedamNumbers === 'function') assignRedamNumbers();      // 223번: 새 원단(같은 원단 묶음 포함)에 리담 번호
    if (typeof updateBookFilterOptions === 'function') updateBookFilterOptions();
    if (typeof renderDbTable === 'function') renderDbTable();
    if (triggerRoomsRender && typeof renderRooms === 'function') renderRooms();
    if (typeof calculateAll === 'function') calculateAll();
    if (typeof renderDupCleanButton === 'function') renderDupCleanButton();
    updateDbBadgeText(`보관 품목 (${FABRIC_DB.length}개)`);
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}

// ==============================================================
// 불러오기 직전 자동 백업 + 되돌리기 (작업목록 52번 - 다단계 실행취소 스택)
// ==============================================================
function loadUndoStack() {
    try {
        const raw = localStorage.getItem(STORE_KEYS.backupUndo);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === 'object') return [parsed];
        return [];
    } catch (e) {
        return [];
    }
}

function saveUndoStack(stack) {
    try {
        if (!stack || stack.length === 0) {
            localStorage.removeItem(STORE_KEYS.backupUndo);
        } else {
            // 최대 10단계까지 보관 (localStorage 용량 보호)
            localStorage.setItem(STORE_KEYS.backupUndo, JSON.stringify(stack.slice(-10)));
        }
    } catch (e) {
        console.warn('되돌리기 스택 저장 실패', e);
    }
}

function saveUndoSnapshot(sourceName) {
    try {
        const snapshot = {
            source: sourceName || '불러오기',
            savedAt: new Date().toISOString(),
            fabrics: JSON.parse(JSON.stringify(FABRIC_DB || [])),
            costs: (Costing.state && Costing.state.costs) ? JSON.parse(JSON.stringify(Costing.state.costs)) : {},
            colors: JSON.parse(JSON.stringify(colorsStore() || {})),
            tags: JSON.parse(JSON.stringify(loadTagOverrides() || {}))
        };
        const stack = loadUndoStack();
        stack.push(snapshot);
        saveUndoStack(stack);
        if (typeof renderUndoButton === 'function') renderUndoButton();
    } catch (e) {
        console.warn('되돌리기 직전 백업 저장 실패', e);
    }
}

async function restoreUndoSnapshot() {      // 254번
    try {
        const stack = loadUndoStack();
        if (stack.length === 0) {
            showToast('되돌릴 이전 상태가 없습니다.', 'info');
            return;
        }
        const s = stack[stack.length - 1];
        const timeStr = s.savedAt ? new Date(s.savedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
        const fabCount = (s.fabrics && Array.isArray(s.fabrics)) ? s.fabrics.length : 0;
        const colorCount = (s.colors && typeof s.colors === 'object') ? Object.keys(s.colors).length : 0;
        const remainCount = stack.length - 1;

        const ok = await askConfirm(
            `'${s.source || '불러오기'}' 직전 상태(${timeStr} 보관)로 되돌릴까요?\n\n` +
            `• 복원될 원단: ${fabCount}개\n` +
            `• 복원될 색상 원단: ${colorCount}개\n` +
            (remainCount > 0 ? `• 이 작업 전으로 더 되돌리기 가능: ${remainCount}단계 남아있음\n\n` : `\n`) +
            `현재 원단·단가·색상·분류가 해당 시점의 상태로 즉시 복원됩니다.`
        );
        if (!ok) return;

        // 스택에서 꺼내기
        stack.pop();
        saveUndoStack(stack);

        if (Array.isArray(s.fabrics)) {
            FABRIC_DB = s.fabrics.map(f => autoTagFabricAttributes(f));
        }
        if (s.costs && Costing.state && Costing.state.rules) {
            Costing.setPrivate({ rules: Costing.state.rules, costs: s.costs });
            savePrivateStore();
        }
        if (s.tags && typeof s.tags === 'object') saveTagOverrides(s.tags);
        if (s.colors && typeof s.colors === 'object') replaceColorsStore(s.colors);
        applyTagOverrides(FABRIC_DB);
        saveFabricDb(true);

        if (typeof renderUndoButton === 'function') renderUndoButton();
        if (typeof renderColorEditor === 'function') renderColorEditor();
        if (typeof renderTagEditor === 'function') renderTagEditor();
        if (typeof renderDbTable === 'function') renderDbTable();
        showToast(`'${s.source || '불러오기'}' 직전 상태로 정상 되돌렸습니다. (현재 원단 ${FABRIC_DB.length}개)`, 'success');
    } catch (e) {
        showToast('되돌리기 실패: ' + e.message, 'error');
    }
}

// ==============================================================
// 중복 원단 정리 (55번)
//  - 52번 이전 버그로 책자명이 한 번 더 붙은 예전 ID(`콤비_콤비_파로트윈`, `블라인드_콤비_블랙라벨`)와
//    새 ID(`콤비_파로트윈`, `콤비_블랙라벨`)가 함께 있으면 예전 쪽을 지움
//  - 예전 ID = "책자명_" + 새 ID 이고, 새 ID 원단이 목록에 있고, 품명(또는 영문 품명)이 같을 때만
// ==============================================================
function findDuplicateFabrics() {
    if (!Array.isArray(FABRIC_DB)) return [];
    const byId = new Map(FABRIC_DB.map(f => [f.id, f]));
    const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
    const out = [];
    FABRIC_DB.forEach(f => {
        const pre = String(f.book || '').replace(/[\s()\/'"`\\<>&]/g, '_') + '_';
        if (!pre || pre === '_' || !f.id.startsWith(pre)) return;
        const newId = f.id.slice(pre.length);
        const g = byId.get(newId);
        if (!g || g === f || !newId.includes('_')) return;
        const sameName = (clean(f.name) && clean(f.name) === clean(g.name)) || (clean(f.engName) && clean(f.engName) === clean(g.engName));
        if (sameName) out.push({ oldId: f.id, newId, oldF: f, newF: g });
    });
    return out;
}
// 상담 안의 원단 ID(fabricId·baseFabricId)와 후보 별표(원단ID__색)를 새 ID로 바꿈. 바꾼 곳 수를 돌려줌
function remapFabricRefs(obj, idMap) {
    let n = 0;
    const fixStr = s => {
        if (idMap[s]) { n++; return idMap[s]; }
        const k = s.indexOf('__');
        if (k > 0 && idMap[s.slice(0, k)]) { n++; return idMap[s.slice(0, k)] + s.slice(k); }
        return s;
    };
    const walk = o => {
        if (Array.isArray(o)) { o.forEach((v, i) => { if (typeof v === 'string') o[i] = fixStr(v); else if (v && typeof v === 'object') walk(v); }); return; }
        if (!o || typeof o !== 'object') return;
        Object.keys(o).forEach(key => {
            const v = o[key];
            if (typeof v === 'string' && (key === 'fabricId' || key === 'baseFabricId')) o[key] = fixStr(v);
            else if (v && typeof v === 'object') walk(v);
        });
    };
    walk(obj);
    return n;
}
async function cleanDuplicateFabrics() {      // 254번
    const dups = findDuplicateFabrics();
    if (dups.length === 0) { showToast('정리할 중복 원단이 없습니다.', 'info'); return; }
    const lines = dups.slice(0, 25).map(d => `• ${d.oldF.book} ${d.oldF.name}  (${d.oldId} → ${d.newId})`).join('\n');
    const more = dups.length > 25 ? `\n… 외 ${dups.length - 25}개` : '';
    const ok = await askConfirm(
        `[중복 원단 정리]\n\n` +
        `예전 ID로 한 번 더 들어간 원단 ${dups.length}개를 찾았습니다. (지금 원단 ${FABRIC_DB.length}개 → 정리 후 ${FABRIC_DB.length - dups.length}개)\n\n` +
        `${lines}${more}\n\n` +
        `새 ID 쪽에 없는 원가·색·분류만 옮겨 담고, 예전 ID 원단은 목록에서 지웁니다.\n` +
        `진행 중인 상담과 상담 기록의 원단도 새 ID로 바꿔 둡니다.\n` +
        `지우기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n` +
        `[확인]: 정리합니다.\n[취소]: 그대로 둡니다.`
    , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
    if (!ok) return;
    saveUndoSnapshot('중복 원단 정리');
    const refs = mergeFabricPairs(dups);
    const refMsg = refs ? ` 상담 안의 원단 ${refs}곳도 새 ID로 바꿨습니다.` : '';
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`중복 원단 ${dups.length}개를 정리했습니다. (지금 원단 ${FABRIC_DB.length}개)${refMsg}\n${syncNote}`, 'success');
}


// 예전 원단(oldF)을 남길 원단(newF)으로 합침: 빈 칸만 옮겨 담고, 색·원가·분류·상담 안의 ID를 새 ID로, 예전 원단은 지움. 바꾼 상담 곳 수를 돌려줌 (55번, 56번에서 같이 씀)
//  - opts.fill(d): 칸을 더 채울 때, opts.supplierBlank(v): 이 공급처 값은 빈 칸으로 봄
function mergeFabricPairs(dups, opts = {}) {
    const idMap = {};
    dups.forEach(d => { idMap[d.oldId] = d.newId; });
    const isEmpty = v => v == null || v === '' || v === 0;

    // 1) 원단 정보: 새 ID 쪽이 비어 있는 칸만 채움
    dups.forEach(d => {
        ['price', 'engName', 'note', 'blindSpec', 'imageUrl', 'light', 'blindKind', 'categoryType'].forEach(k => {
            if (isEmpty(d.newF[k]) && !isEmpty(d.oldF[k])) d.newF[k] = d.oldF[k];
        });
        if (opts.fill) opts.fill(d);
    });
    // 2) 원가: 새 ID에 없거나 0인 칸만
    const costs = Object.assign({}, (Costing.state && Costing.state.costs) || {});
    dups.forEach(d => {
        const o = costs[d.oldId];
        if (o) {
            const nw = Object.assign({}, costs[d.newId] || {});
            Object.keys(o).forEach(k => { if ((isEmpty(nw[k]) || (k === 'supplier' && opts.supplierBlank && opts.supplierBlank(nw[k]))) && !isEmpty(o[k])) nw[k] = o[k]; });
            costs[d.newId] = nw;
        }
        delete costs[d.oldId];
    });
    // 3) 색: 새 ID에 없는 색 번호는 더하고, 같은 번호는 빈 값(톤·이름·색상코드 등)만 채움
    const store = colorsStore();
    dups.forEach(d => {
        const o = store[d.oldId];
        if (o && o.length) {
            const list = (store[d.newId] || []).map(c => ({ ...c }));
            o.forEach(oc => {
                const nc = list.find(c => c.name === oc.name);
                if (!nc) list.push({ ...oc });
                else Object.keys(oc).forEach(k => { if (isEmpty(nc[k]) && !isEmpty(oc[k])) nc[k] = oc[k]; });
            });
            list.sort(colorSort);
            store[d.newId] = list;
        }
        delete store[d.oldId];
    });
    saveColorsStore();
    // 4) 분류(사장님이 직접 정한 값): 새 ID에 없는 칸만
    const tags = loadTagOverrides();
    dups.forEach(d => {
        const o = tags[d.oldId];
        if (o) {
            const nw = Object.assign({}, tags[d.newId] || {});
            Object.keys(o).forEach(k => { if (!nw[k] && o[k]) nw[k] = o[k]; });
            tags[d.newId] = nw;
        }
        delete tags[d.oldId];
    });
    saveTagOverrides(tags);

    // 5) 예전 ID 원단 지우기
    FABRIC_DB = FABRIC_DB.filter(f => !idMap[f.id]);
    if (Costing.state && Costing.state.rules) { Costing.setPrivate({ rules: Costing.state.rules, costs }); savePrivateStore(); }

    // 6) 진행 중인 상담·자동 저장·상담 기록 안의 원단 ID를 새 ID로
    let refs = 0;
    try { if (typeof rooms !== 'undefined') refs += remapFabricRefs(rooms, idMap); } catch (e) {}
    try { if (typeof finderPicks !== 'undefined') refs += remapFabricRefs(finderPicks, idMap); } catch (e) {}
    try { if (window.concierge && window.concierge.remapFabricIds) window.concierge.remapFabricIds(cart => { refs += remapFabricRefs(cart, idMap); }); } catch (e) {}
    [STORE_KEYS.draft, STORE_KEYS.history].forEach(key => {
        try {
            const v = JSON.parse(localStorage.getItem(key));
            if (v && typeof v === 'object') { const n = remapFabricRefs(v, idMap); if (n) { localStorage.setItem(key, JSON.stringify(v)); refs += n; } }
        } catch (e) {}
    });

    applyTagOverrides(FABRIC_DB);
    saveFabricDb(true);
    if (typeof renderUndoButton === 'function') renderUndoButton();
    if (typeof renderColorEditor === 'function') renderColorEditor();
    if (typeof renderTagEditor === 'function') renderTagEditor();
    return refs;
}

// ==============================================================
// 삼보텍스(영어 이름)·콤비(한글 이름) 같은 블라인드 합치기 (56번)
//  - 같은 블라인드가 단가표의 삼보텍스 원단(예: FARO TWINS)과 52번 블라인드 표의 콤비 원단(예: 파로트윈 / PAROTWIN)으로 따로 들어 있음
//  - 콤비 원단의 영문 품명(또는 별칭)과 삼보텍스 원단의 이름이 정리 후 똑같을 때만 짝. 삼보텍스는 콤비·트리플 블라인드만 (롤 LINEN과 콤비 UC-LINEN이 헷갈리지 않게)
//  - 한쪽에 짝이 둘 이상이면 건너뛰고 "확인 필요"로 보여 줌
//  - 롤스크린도 같은 방식 (64번): 삼보텍스 KRATOS FOAM B/O ↔ 롤스크린 표의 크라토스 폼 암막. 양쪽 종류(콤비/롤)가 다르면 짝 아님
// ==============================================================
function findSamboCombiPairs() {
    if (!Array.isArray(FABRIC_DB)) return { pairs: [], unsure: [] };
    const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
    const isBlind = f => f.categoryType === '블라인드' || f.calcType === 'hebe';
    const isSambo = f => String(f.book || '').includes('삼보텍스');
    // 종류: 정해 둔 값 → 비고 → 책자·ID(예: 콤비_…, 롤스크린_…)
    const kindOf = f => f.blindKind || detectBlindKind(f.note) || detectBlindKind(`${f.book || ''} ${f.id || ''}`);
    const sambo = FABRIC_DB.filter(f => isBlind(f) && isSambo(f) && ['combi', 'roll'].includes(kindOf(f)));
    const combi = FABRIC_DB.filter(f => isBlind(f) && !isSambo(f) && f.engName);
    const found = combi.map(g => {
        const e = clean(g.engName), k = kindOf(g);
        const keys = new Set([e, ...(BLIND_NAME_ALIASES[e] || []).map(clean)].filter(Boolean));
        return { g, cands: sambo.filter(f => {
            const sk = kindOf(f);
            if (k && k !== sk) return false;
            return k || sk === 'combi' ? keys.has(clean(f.name)) : clean(f.name) === e;      // 종류 모르는 원단은 롤스크린과 별칭 없이 같은 이름만
        }) };
    });
    const used = {};
    found.forEach(x => x.cands.forEach(f => { used[f.id] = (used[f.id] || 0) + 1; }));
    const pairs = [], unsure = [];
    found.forEach(({ g, cands }) => {
        if (!cands.length) return;
        if (cands.length > 1 || used[cands[0].id] > 1) { unsure.push(`${g.name}(${g.engName}) ↔ ${cands.map(f => f.name).join(' / ')}`); return; }
        pairs.push({ oldId: cands[0].id, newId: g.id, oldF: cands[0], newF: g });
    });
    return { pairs, unsure };
}
// 찾기 화면에 보이는 색 수 (원단 찾기 "전체 ○색"과 같은 셈)
function finderColorCount() {
    try { return finderColorTotal(finderEntries()); } catch (e) { return null; }
}
async function mergeSamboCombiBlinds() {      // 254번
    const { pairs, unsure } = findSamboCombiPairs();
    if (pairs.length === 0) { showToast(unsure.length ? `합칠 블라인드가 없습니다. 확인 필요 ${unsure.length}개: ${unsure.join(', ')}` : '합칠 블라인드가 없습니다.', 'info'); return; }
    // 정리 후 색 수: 합친 모양을 잠깐 만들어 세어 보고 바로 되돌림 (이름으로 색을 빌려 오던 원단의 변화까지 같이 셈)
    const before = finderColorCount();
    let after = null;
    if (before != null) {
        const keepDb = FABRIC_DB, store = colorsStore(), touched = {};
        try {
            const oldIds = new Set(pairs.map(d => d.oldId));
            FABRIC_DB = keepDb.filter(f => !oldIds.has(f.id)).map(f => {
                const d = pairs.find(p => p.newF === f);
                return d ? Object.assign({}, f, { engName: d.oldF.name }) : f;
            });
            pairs.forEach(d => {
                [d.oldId, d.newId].forEach(k => { if (!(k in touched)) touched[k] = store[k]; });
                const list = (store[d.newId] || []).slice();
                (store[d.oldId] || []).forEach(c => { if (!list.some(x => x.name === c.name)) list.push(c); });
                store[d.newId] = list;
                delete store[d.oldId];
            });
            after = finderColorCount();
        } finally {
            FABRIC_DB = keepDb;
            Object.keys(touched).forEach(k => { if (touched[k] === undefined) delete store[k]; else store[k] = touched[k]; });
        }
    }
    const lines = pairs.slice(0, 45).map(d => `• ${d.oldF.name} → ${d.newF.name}`).join('\n');
    const more = pairs.length > 45 ? `\n… 외 ${pairs.length - 45}개` : '';
    const unsureMsg = unsure.length ? `\n\n확인 필요(짝이 둘 이상이라 건너뜀) ${unsure.length}개:\n${unsure.map(u => '• ' + u).join('\n')}` : '';
    const ok = await askConfirm(
        `[삼보텍스·한글 이름 블라인드 합치기]\n\n` +
        `같은 블라인드(콤비·롤스크린)가 삼보텍스(영어 이름)와 한글 이름으로 2장씩 있는 것 ${pairs.length}쌍을 찾았습니다.\n` +
        `지워질 원단 ${pairs.length}개 · 원단 ${FABRIC_DB.length}개 → ${FABRIC_DB.length - pairs.length}개` + (before != null && after != null ? ` · 색 ${before}색 → ${after}색` : '') + `\n\n` +
        `${lines}${more}${unsureMsg}\n\n` +
        `한글 이름 원단으로 남기고, 삼보텍스 쪽 단가·원가(공급처 삼보텍스)·규격 메모·분류 중 비어 있는 칸만 옮겨 담습니다.\n` +
        `영어 이름은 발주서에 삼보텍스 책자 표기(예: FARO TWINS)로 나오게 바꿉니다. 색은 한글 이름 쪽 그대로, 없는 번호만 더합니다.\n` +
        `진행 중인 상담과 상담 기록의 원단도 한글 이름 원단으로 바꿔 둡니다.\n` +
        `지우기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n` +
        `[확인]: 합칩니다.\n[취소]: 그대로 둡니다.`
    , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
    if (!ok) return;
    saveUndoSnapshot('삼보텍스·한글 이름 블라인드 합치기');
    const refs = mergeFabricPairs(pairs, {
        fill: d => {
            d.newF.engName = d.oldF.name;                                   // 발주서 영어 이름은 삼보텍스 책자 표기로 (51번 병기)
            if (d.oldF.price > 0 && !(d.newF.price > 0) && d.oldF.extra) d.newF.extra = d.oldF.extra;
        },
        supplierBlank: v => !v || v === '일반'                             // 블라인드 표로 들어온 콤비 원단은 공급처가 "일반"
    });
    const refMsg = refs ? ` 상담 안의 원단 ${refs}곳도 한글 이름 원단으로 바꿨습니다.` : '';
    const now = finderColorCount();
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`블라인드 ${pairs.length}쌍을 합쳤습니다. (지금 원단 ${FABRIC_DB.length}개${now != null ? ` · ${now}색` : ''})${refMsg}\n${syncNote}`, 'success');
}

// ==============================================================
// "원단만 시킬때" 줄 빼기 (58번)
//  - 단가표 비고에 "원단만 시킬때"가 붙은 원단(폭당/마당 짝 가운데 원단만 팔 때 쓰는 줄)은 앱에서 쓰지 않음. 가격은 엑셀에서 확인 (10-20 사장님)
//  - 진행 중인 상담·자동 저장·상담 기록·후보 별표에 쓰인 원단과, 사장님이 [고객 추천 보임]으로 바꾼 원단은 빼지 않고 "확인 필요"로 보여 줌
// ==============================================================
function fabricRefSources() {
    const out = [];
    try { if (typeof rooms !== 'undefined') out.push(rooms); } catch (e) {}
    try { if (typeof finderPicks !== 'undefined') out.push(finderPicks.slice()); } catch (e) {}
    try { if (window.concierge && window.concierge.remapFabricIds) window.concierge.remapFabricIds(cart => { out.push(cart); }); } catch (e) {}
    [STORE_KEYS.draft, STORE_KEYS.history].forEach(key => { try { const v = JSON.parse(localStorage.getItem(key)); if (v && typeof v === 'object') out.push(v); } catch (e) {} });
    return out;
}
function findFabricOnlyRows() {
    if (!Array.isArray(FABRIC_DB)) return { drop: [], keep: [] };
    const rows = FABRIC_DB.filter(f => f.fabricOnly || /원단만/.test(String(f.note || '')));
    if (!rows.length) return { drop: [], keep: [] };
    const srcs = fabricRefSources();
    const used = id => srcs.some(s => remapFabricRefs(s, { [id]: id }) > 0);      // 같은 ID로 바꿔 보며 쓰인 곳만 셈 (내용은 그대로)
    const drop = [], keep = [];
    rows.forEach(f => {
        if (f.hideOverride === 'no') keep.push({ f, why: '고객 추천 보임으로 바꾼 원단' });
        else if (used(f.id)) keep.push({ f, why: '상담·후보에 쓰인 원단' });
        else drop.push(f);
    });
    return { drop, keep };
}
async function removeFabricOnlyRows() {      // 254번
    const { drop, keep } = findFabricOnlyRows();
    const keepMsg = keep.length ? `\n\n확인 필요(빼지 않음) ${keep.length}개:\n${keep.map(k => `• ${k.f.book} ${k.f.name} — ${k.why}`).join('\n')}` : '';
    if (drop.length === 0) { showToast(keep.length ? `뺄 줄이 없습니다. 확인 필요 ${keep.length}개: ${keep.map(k => k.f.name).join(', ')}` : '"원단만 시킬때" 줄이 없습니다.', 'info'); return; }
    const before = finderColorCount();
    const lines = drop.slice(0, 45).map(f => `• ${f.book} ${f.name}`).join('\n');
    const more = drop.length > 45 ? `\n… 외 ${drop.length - 45}개` : '';
    const ok = await askConfirm(
        `["원단만 시킬때" 줄 빼기]\n\n` +
        `단가표 비고에 "원단만 시킬때"가 붙은 원단 ${drop.length}개를 앱 원단 목록에서 뺍니다. (원단 ${FABRIC_DB.length}개 → ${FABRIC_DB.length - drop.length}개)\n` +
        `이 원단들은 고객 화면·찾기·추천에 원래 나오지 않았고, 가격은 엑셀 단가표에서 확인하시면 됩니다.\n\n` +
        `${lines}${more}${keepMsg}\n\n` +
        `원단과 함께 그 원단의 원가·색·분류도 지웁니다. 짝인 일반 원단(폭당 또는 마당)은 그대로입니다.\n` +
        `빼기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n` +
        `[확인]: 뺍니다.\n[취소]: 그대로 둡니다.`
    , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
    if (!ok) return;
    saveUndoSnapshot('"원단만 시킬때" 줄 빼기');
    const ids = new Set(drop.map(f => f.id));
    const costs = Object.assign({}, (Costing.state && Costing.state.costs) || {});
    const store = colorsStore(), tags = loadTagOverrides();
    ids.forEach(id => { delete costs[id]; delete store[id]; delete tags[id]; });
    saveColorsStore();
    saveTagOverrides(tags);
    FABRIC_DB = FABRIC_DB.filter(f => !ids.has(f.id));
    if (Costing.state && Costing.state.rules) { Costing.setPrivate({ rules: Costing.state.rules, costs }); savePrivateStore(); }
    applyTagOverrides(FABRIC_DB);
    saveFabricDb(true);
    if (typeof renderUndoButton === 'function') renderUndoButton();
    if (typeof renderColorEditor === 'function') renderColorEditor();
    if (typeof renderTagEditor === 'function') renderTagEditor();
    const now = finderColorCount();
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`"원단만 시킬때" 줄 ${drop.length}개를 뺐습니다. (지금 원단 ${FABRIC_DB.length}개${before != null && now != null ? ` · ${before}색 → ${now}색` : ''})${keep.length ? ` 확인 필요 ${keep.length}개는 그대로 두었습니다.` : ''}\n${syncNote}`, 'success');
}

// ==============================================================
// 단가표 가져오기 (엑셀/CSV 행 → 공개 원단 + 비공개 원가)
// ==============================================================
// 301번: 원단 판매가 셈 (단가표 넣기와 서버 새 원단 판매가 매기기가 같이 씀)
function derivePriceForFabric(fab, pv, rules) {
    if (!pv) return 0;      // 원가 0은 curvePrice가 null → 예전처럼 derivePrice(가공비만으로)
    const cp = curvePrice(fab, pv);
    return cp !== null ? cp : Costing.derivePrice(pv.cost, pv.labor || 0, fab.calcType, rules);
}

// 301번: 받은 자리에서 판매가 매기기
function priceNewFabrics() {
    const rules = Costing.state && Costing.state.rules;
    const priced = [], zero = [];
    let changed = false;
    (FABRIC_DB || []).forEach(f => {
        if (!f || f.sampleOnly) return;
        if (f.priceSet || (f.price > 0)) return;
        const pv = Costing.costOf(f.id);
        if (pv && pv.cost > 0) {
            const p = derivePriceForFabric(f, pv, rules);
            if (p > 0) {
                f.price = p;
                f.priceSet = false;
                if (!f.extra && rules) {
                    f.extra = Costing.deriveExtra(pv.cost, pv.labor || 0, rules);
                }
                priced.push(f.name || f.id);
                changed = true;
                return;
            }
        }
        zero.push(f.name || f.id);
    });
    if (changed) saveFabricDb(false);
    return { priced, zero };
}

function buildFabricRecords(dataRows, rules) {
    let headerIdx = -1;
    for (let i = 0; i < Math.min(dataRows.length, 10); i++) {
        const rowStr = (dataRows[i] || []).join(' ');
        if (rowStr.includes('책자') || rowStr.includes('품명') || rowStr.includes('단가') || rowStr.includes('원가') || rowStr.includes('공급처')) {
            headerIdx = i;
            break;
        }
    }
    if (headerIdx === -1) return { fabrics: [], costs: {}, error: '머리글(책자명·품명·단가 등)을 찾지 못했습니다.' };

    const rawHeaders = dataRows[headerIdx];
    const fabrics = [];
    const costs = {};
    const usedIds = {};
    let priceDerived = 0, fabricOnlySkipped = 0;

    for (let i = headerIdx + 1; i < dataRows.length; i++) {
        const row = dataRows[i];
        if (!row || row.length === 0 || !row.some(c => String(c == null ? '' : c).trim() !== '')) continue;

        const rowMap = {};
        rawHeaders.forEach((h, colIdx) => {
            const normH = String(h || '').trim().replace(/[\s\/_()%]/g, '').toLowerCase();
            rowMap[normH] = (row[colIdx] !== undefined && row[colIdx] !== null) ? String(row[colIdx]).trim() : '';
        });
        const getCol = (aliases) => {
            for (const a of aliases) {
                const norm = a.replace(/[\s\/_()%]/g, '').toLowerCase();
                if (rowMap[norm] !== undefined && rowMap[norm] !== '') return rowMap[norm];
            }
            return '';
        };

        const supplier = getCol(['공급처', '거래처', '매입처', '공장']) || '일반';
        const book = getCol(['책자명', '책자', '샘플북', '브랜드']) || "기타";
        let rawCode = getCol(['품번코드', '품번', '코드', 'id']);
        const name = getCol(['품명', '원단명', '품목명', '제품명']) || `품목 ${i}`;
        const engName = getCol(['영문품명', '영어품명', '책자품명', '발주품명', '영문명', '영어명', 'engname']); // 영문 품명 병기 지원 (51번)
        // 283번: 폭 칸이 비면 메모에 적힌 실제 폭 → 입력표 '커튼 폭'의 소폭 · 대폭 → 소폭 기본 152
        const specRaw = getCol(['규격사이즈', '규격', '폭', 'cm', '폭cm']) || specFromNote(getCol(['비고', '메모'])) || specFromKind(getCol(['커튼폭', '원단폭'])) || "152";
        if (!rawCode || rawCode.trim() === '-' || rawCode.trim() === '') rawCode = '';

        // 안정적인 ID: 행 번호가 아니라 책자+품번(없으면 품명)으로 만들고, 겹치면 번호를 붙임
        let baseId;
        if (rawCode) {
            // rawCode가 이미 책자 접두어('콤비_', '트리플쉐이드_', '트리플_', '블라인드_' 등)로 시작하거나 이미 ID 형태이면 그대로 사용
            const knownPrefixes = ['콤비_', '트리플쉐이드_', '트리플_', '블라인드_', '롤_', '허니콤_'];
            const hasPrefix = knownPrefixes.some(p => rawCode.startsWith(p)) || rawCode.startsWith(book + '_');
            if (hasPrefix || rawCode.includes('_')) {
                baseId = rawCode;
            } else {
                baseId = `${book}_${rawCode}`;
            }
        } else {
            baseId = `${book}_${name}`;
        }
        baseId = baseId.replace(/[\s()\/'"`\\<>&]/g, '_');
        usedIds[baseId] = (usedIds[baseId] || 0) + 1;
        const uid = usedIds[baseId] === 1 ? baseId : `${baseId}_${usedIds[baseId]}`;

        const costRaw = getCol(['기본단가', '원단원가', '공급가', '공급원가', '원가', '사입가', '단가']);
        const laborRaw = getCol(['가공비', '봉제비', '수공비', '공임']);
        const priceRaw = getCol(['소비자판매단가', '소비자판매가', '소비자가', '판매단가', '판매가']);
        const unitRaw = getCol(['계산단위', '단위', '계산방식']);
        const imgUrlRaw = getCol(['이미지url', '이미지', '사진', 'image', 'imgurl', '이미지링크']);
        const noteRaw = getCol(['비고', '메모']);
        // 비고에 "원단만 시킬때" → 앱에 넣지 않음 (가격은 엑셀에서 확인, 58번). ID 번호는 위에서 이미 셌으니 다른 원단 ID는 그대로
        if (/원단만/.test(noteRaw)) { fabricOnlySkipped++; continue; }

        const catRaw = getCol(['상세구분', '구분', '카테고리']);
        const detected = detectCalcTypeAndUnit(costRaw, specRaw, name, unitRaw, noteRaw, book, catRaw);
        const parsedSpecCm = (detected.calcType === 'hebe') ? 0 : parseSpecToCm(specRaw, name);
        const cost = cleanNumber(costRaw);
        const labor = laborRaw !== "" ? cleanNumber(laborRaw) : 0;

        let price = cleanNumber(priceRaw);
        const priceSet = price > 0;      // 엑셀에 직접 적힌 판매 단가 = 사장님이 정한 예외 (109번)
        if (price <= 0) {
            // 109번: 판매가 곡선이 있으면 기준 창으로 곡선 판매가, 없으면 예전 공식 (301번: derivePriceForFabric 공유)
            price = derivePriceForFabric({ id: uid, name, calcType: detected.calcType, specCm: parsedSpecCm, categoryType: catRaw || null, blindKind: detectBlindKind(noteRaw) }, { supplier, cost, labor }, rules);
            priceDerived++;
        }

        const fabObj = {
            book, id: uid, name, engName: engName || null, calcType: detected.calcType, specCm: parsedSpecCm,
            unit: detected.unit, price, priceSet,
            categoryType: catRaw || null,
            tone: normalizeToneInput(getCol(['언더톤', '톤', '색조'])),
            mood: normalizeMoodInput(getCol(['대표무드', '무드', '스타일'])),
            density: normalizeDensityInput(getCol(['비침', '두께', '도톰함', '밀도'])),
            texture: normalizeTextureInput(getCol(['질감', '텍스처'])),
            material: normalizeMaterialInput(getCol(['소재'])),      // 선택: 소재 열 (94번)
            light: normalizeLightInput(getCol(['밝기'])),      // 색이 하나뿐인 원단용 (색이 여러 개면 색상 입력표의 밝기)
            imageUrl: imgUrlRaw || null,
            note: noteRaw || null,                  // 비고/규격 메모 (예: 280 (85/60mm))
            fabricOnly: false,                       // "원단만 시킬때" 줄은 위에서 건너뜀 (58번). 예전에 들어온 원단만 true가 남아 있음
            blindKind: detectBlindKind(noteRaw),     // 블라인드 종류 (콤비/롤/프린트). 커튼은 비어 있음
            extra: Costing.deriveExtra(cost, labor, rules)
        };
        fabObj.manual = { tone: !!fabObj.tone, mood: !!fabObj.mood, density: !!fabObj.density, texture: !!fabObj.texture };      // 엑셀에 직접 적힌 값인지 기록 (자동 추정 구분용)
        fabrics.push(autoTagFabricAttributes(fabObj));
        const pvRow = { supplier, cost, labor };
        // 241번: 공장 최소 면적(㎡) · 최저 높이(m, 0 = 없음) — 칸에 값이 있을 때만 (원가 줄이라 비공개 팩에만)
        const minHebeRaw = getCol(['공장최소', '공장최소면적', '최소헤베']), minHRaw = getCol(['공장최저높이m', '공장최저높이']);
        if (minHebeRaw !== '' && Number(minHebeRaw) > 0) pvRow.minHebe = Number(minHebeRaw);
        if (minHRaw !== '' && Number.isFinite(Number(minHRaw)) && Number(minHRaw) >= 0) pvRow.minHeight = Number(minHRaw);
        costs[uid] = pvRow;
    }
    return { fabrics, costs, priceDerived, fabricOnlySkipped };
}

// 새 단가표로 교체했을 때, 진행 중인 견적이 없어진 원단을 가리키면 알려 줌
// (알리지 않으면 조용히 다른 원단 가격으로 바뀌어 버립니다)
function warnIfQuoteFabricsMissing() {
    try {
        const ids = new Set(FABRIC_DB.map(f => f.id));
        const missing = rooms.some(r => r.curtains.some(c => !ids.has(c.fabricId)));
        if (missing) showToast("진행 중인 견적의 원단이 새 단가표에 없습니다. '새 상담'으로 다시 시작해 주세요.", "error");
    } catch (e) {}
}

// 가져오기 결과를 실제로 적용
async function applyImportedRows(dataRows, sourceName) {      // 254번
    if (!Costing.state.rules) {
        showToast("먼저 '비공개 팩'을 불러와 주세요. (원가 규칙이 필요합니다)", "error");
        return 0;
    }
    const res = buildFabricRecords(dataRows, Costing.state.rules);
    if (res.error || res.fabrics.length === 0) {
        showToast(`'${sourceName}' 가져오기 실패: ${res.error || '원단을 찾지 못했습니다.'}`, "error");
        return 0;
    }

    const curCount = FABRIC_DB ? FABRIC_DB.length : 0;
    const newCount = res.fabrics.length;
    const emptyPriceCount = res.fabrics.filter(f => !f.price || f.price === 0).length;
    const emptyMsg = emptyPriceCount > 0 ? `\n⚠️ 단가 빈 줄: ${emptyPriceCount}개 (0원으로 들어갑니다)` : '';

    let isMerged = false;
    if (curCount > 0) {
        const choice = await askConfirm(
            `[단가표 불러오기 방식 선택]\n\n` +
            `• 현재 등록된 원단: ${curCount}개\n` +
            `• 새 파일의 원단: ${newCount}개${emptyMsg}\n\n` +
            `[확인]: 기존 원단에 더하기 (같은 ID는 새 값으로 갱신, 기존 커튼 유지 - 권장)\n` +
            `[취소]: 통째로 바꾸기 (기존 원단을 모두 지우고 이 파일만 등록)`
        );
        if (choice) {
            saveUndoSnapshot('단가표 더하기');
            isMerged = true;
            const map = new Map(FABRIC_DB.map(f => [f.id, f]));
            res.fabrics.forEach(f => map.set(f.id, f));
            FABRIC_DB = Array.from(map.values());
            Costing.setPrivate({ rules: Costing.state.rules, costs: Object.assign({}, Costing.state.costs, res.costs) });
        } else {
            const missingCount = FABRIC_DB.filter(oldF => !res.fabrics.some(newF => newF.id === oldF.id)).length;
            const syncServerWarn = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '\n서버 원본도 이 내용으로 바뀝니다(빠지는 원단은 서버에서 \'옛것\'으로 남아 되살릴 수 있음).' : '';
            const confirmReplace = await askConfirm(
                `⚠️ 정말 통째로 바꾸시겠습니까?\n\n` +
                `기존 원단 ${missingCount}개가 목록에서 완전히 빠집니다.\n` +
                `(진행 중인 견적이 끊어질 수 있습니다)${syncServerWarn}\n\n` +
                `[확인]: 기존 원단을 모두 지우고 교체합니다.\n` +
                `[취소]: 작업을 취소합니다.`
            , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
            if (!confirmReplace) {
                showToast("단가표 교체를 취소했습니다.", "info");
                return 0;
            }
            saveUndoSnapshot('단가표 교체');
            FABRIC_DB = res.fabrics;
            Costing.setPrivate({ rules: Costing.state.rules, costs: res.costs });
        }
    } else {
        saveUndoSnapshot('단가표 등록');
        FABRIC_DB = res.fabrics;
        Costing.setPrivate({ rules: Costing.state.rules, costs: res.costs });
    }

    applyTagOverrides(FABRIC_DB);
    savePrivateStore();
    saveFabricDb(true);
    const mergeMsg = isMerged ? ` (기존 포함 전체 ${FABRIC_DB.length}개)` : '';
    const skipMsg = res.fabricOnlySkipped ? ` "원단만 시킬때" ${res.fabricOnlySkipped}줄은 건너뛰었습니다.` : '';
    showToast(`'${sourceName}'에서 ${res.fabrics.length}개 원단을 등록했습니다.${mergeMsg}${skipMsg}`, "success");
    warnIfQuoteFabricsMissing();
    if (typeof renderUndoButton === 'function') renderUndoButton();
    return res.fabrics.length;
}

function handleFabricFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        if (typeof XLSX === 'undefined') { showToast("엑셀 읽기 도구를 불러오지 못했습니다. 인터넷 연결을 확인하거나 CSV로 저장해 올려주세요.", "error"); event.target.value = ''; return; }
        const reader = new FileReader();
        reader.onload = async function (e) {      // 254번: 단가표 창을 기다림
            try {
                const wb = XLSX.read(e.target.result, { type: 'array' });
                const sheetName = wb.SheetNames.find(n => n.includes('통합')) || wb.SheetNames[0];
                const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '', raw: false });
                await applyImportedRows(rows, `${file.name} · ${sheetName}`);
            } catch (err) {
                showToast("엑셀 파일을 읽지 못했습니다: " + err.message, "error");
            }
        };
        reader.readAsArrayBuffer(file);
    } else {
        Papa.parse(file, {
            header: false,
            skipEmptyLines: 'greedy',
            complete: function (results) {
                if (results && results.data && results.data.length > 0) applyImportedRows(results.data, file.name);
                else showToast(`'${file.name}' 파일이 비어있거나 읽을 수 없습니다.`, "error");
            },
            error: function (err) { showToast(`CSV 파일 읽기 오류: ${err.message}`, "error"); }
        });
    }
    event.target.value = '';
}

// ==============================================================
// 리담 번호 (223번, 11-12 사장님): 원단 갈래 한 글자 + 원단 세 자리 + 색 번호. 예) C014-2
//  한 번 붙으면 안 바뀜(책자가 바뀌어도 · 단종돼도 · 지워도), 쓴 번호는 다시 안 씀. 같은 원단 묶음은 번호 하나
//  번호 저장소는 원단·색과 따로 — 팩 불러오기·되돌리기가 덮어쓰지 않음(팩과는 합치기만)
// ==============================================================
// 갈래 표: 새 갈래는 맨 아래에 한 줄. 한 번 쓴 글자는 바꾸거나 다시 쓰지 않음 (B는 11-12 첫 결정에만 있고 안 씀)
const REDAM_NO_KINDS = [
    { k: 'C', name: '겉지', test: f => !redamIsBlind(f) && f.categoryType === '겉지' },
    { k: 'S', name: '속지', test: f => !redamIsBlind(f) && f.categoryType === '속지' },
    { k: 'K', name: '콤비', test: f => blindKind(f) === 'combi' },
    { k: 'R', name: '롤', test: f => blindKind(f) === 'roll' },
    { k: 'W', name: '우드', test: f => blindKind(f) === 'wood' },
    { k: 'A', name: '알루미늄', test: f => blindKind(f) === 'alu' },
    { k: 'P', name: '프린트', test: f => blindKind(f) === 'print' }
];
const REDAM_NO_KEY = 'redam_numbers_v1';
const REDAM_COLOR_ARCHIVE_KEY = 'redam_colors_archive_v1';
// 옛 이름으로 남은 색 (원단 줄이 없음, 11-12 사장님: 지우지 말고 보관으로)
const REDAM_OLD_COLOR_KEYS = ['보브_보브', '울피치A', '울피치B', '보브_암막1', '보브_암막2', '보브_암막3', '보브_암막4', '보브_암막5', '보브_암막6', '보브_암막7', '보브_암막8', '보브_암막9', '보브_암막10', '보브_암막11'];
let __redamNo = null;
let __redamNoHold = false;      // 팩을 불러오는 동안은 번호를 매기지 않음 (색과 원단이 따로 바뀌는 사이)
let __shelfIdx = null;          // 315번: 책자 자리 찾기 색인 (리담 번호 저장소를 저장할 때마다 비움)
// 225번: 린넨룩 블라인드 — 블라인드는 이름·영문 이름에 린넨/LINEN이 있으면 (지금 콤비 린넨 · 롤 린넨 · 롤 린넨 암막, 모두 폴리 린넨룩)
function blindLinenLook(f) { return redamIsBlind(f) && /린넨|linen/i.test(String((f && f.name) || '') + ' ' + String((f && f.engName) || '')); }
function redamIsBlind(f) { return !!f && (f.categoryType === '블라인드' || f.calcType === 'hebe' || !!blindKind(f)); }
function redamKindOf(f) { const r = f ? REDAM_NO_KINDS.find(x => x.test(f)) : null; return r ? r.k : null; }
function redamNoClean(s) {
    s = (s && typeof s === 'object') ? s : {};
    const obj = v => (v && typeof v === 'object') ? v : {};
    return { v: 1, next: obj(s.next), fab: obj(s.fab), nums: obj(s.nums), books: obj(s.books), nextBook: Number(s.nextBook) || 0, pages: obj(s.pages), bookShelf: obj(s.bookShelf), gen: Number(s.gen) || 0, renum: (s.renum && typeof s.renum === 'object') ? s.renum : null };      // 315번: bookShelf = 책자 자리 · 316번: gen = 다시 매긴 판, renum = 다시 매긴 기록(옛 번호 · 대응표)
}
function redamNoStore() {
    if (__redamNo) return __redamNo;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(REDAM_NO_KEY) || 'null'); } catch (e) { s = null; }
    __redamNo = redamNoClean(s);
    return __redamNo;
}
function saveRedamNoStore() {
    __shelfIdx = null;      // 315번: 책자 자리 색인을 다시 만들게
    try { localStorage.setItem(REDAM_NO_KEY, JSON.stringify(redamNoStore())); } catch (e) { console.warn('리담 번호 저장 실패', e); }
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}
function redamBookLabel(i) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; return i < 26 ? A[i] : A[Math.floor(i / 26) - 1] + A[i % 26]; }
function redamColorKey(name) { return normalizeColorName(name); }
// 번호 매기기: 색이 하나라도 있는 원단(숨김 포함, 실물 샘플 빼고). 이미 있는 번호는 절대 안 건드림. 매긴 개수를 돌려줌
function assignRedamNumbers() {
    if (__redamNoHold || typeof FABRIC_DB === 'undefined' || !Array.isArray(FABRIC_DB)) return 0;
    const s = redamNoStore();
    let changed = 0, repOf = {};
    try { repOf = fabricTwinReps() || {}; } catch (e) { repOf = {}; }
    const isRep = f => !repOf[f.id] || repOf[f.id] === f.id;
    const order = FABRIC_DB.filter(f => f && !f.sampleOnly);
    order.sort((a, b) => (isRep(a) ? 0 : 1) - (isRep(b) ? 0 : 1));      // 묶음의 대표 먼저 (나머지는 대표 번호를 따름)
    order.forEach(f => {
        if (s.fab[f.id] || !getFabricColors(f.id).length) return;
        const rep = repOf[f.id];
        if (rep && rep !== f.id && s.fab[rep]) { s.fab[f.id] = s.fab[rep]; changed++; return; }
        const k = redamKindOf(f);
        if (!k) return;      // 갈래를 모르는 원단은 번호 없음 (직원 화면에 '갈래 모름')
        const n = Math.max(1, Number(s.next[k]) || 1);
        const no = k + String(n).padStart(3, '0');
        s.next[k] = n + 1; s.fab[f.id] = no;
        if (!s.nums[no]) s.nums[no] = { cols: {}, nextCol: 1 };
        changed++;
    });
    // 색 번호: 처음엔 밝은 색부터, 그 뒤 새 색은 다음 번호 (책자 색 번호는 안 씀)
    Object.keys(s.fab).forEach(id => {
        const no = s.fab[id];
        const rec = s.nums[no] || (s.nums[no] = { cols: {}, nextCol: 1 });
        rec.cols = rec.cols || {};
        const fresh = getFabricColors(id).filter(c => c && redamColorKey(c.name) && rec.cols[redamColorKey(c.name)] == null);
        if (!fresh.length) return;
        const L = c => (typeof c.light === 'number' ? c.light : -1);
        fresh.sort((a, b) => (L(b) - L(a)) || colorSort(a, b));
        fresh.forEach(c => {
            const n = Math.max(1, Number(rec.nextCol) || 1);
            rec.cols[redamColorKey(c.name)] = n; rec.nextCol = n + 1; changed++;
        });
    });
    // 견본 책자 이름 A·B·C…: 번호 붙은 원단의 책자가 처음 나온 순서
    FABRIC_DB.forEach(f => {
        if (!f || !s.fab[f.id]) return;
        const b = String(f.book || '').trim();
        if (!b || s.books[b]) return;
        s.books[b] = redamBookLabel(s.nextBook); s.nextBook++; changed++;
    });
    if (changed) saveRedamNoStore();
    return changed;
}
// 원단·색의 리담 번호. 색 번호가 없으면 원단 번호만(C014), 번호가 없으면 ''
function redamNo(fabricId, colorName) {
    if (!fabricId) return '';
    const s = redamNoStore(), no = s.fab[fabricId];
    if (!no) return '';
    const rec = s.nums[no], k = redamColorKey(colorName);
    const n = (k && rec && rec.cols) ? rec.cols[k] : null;
    return n ? `${no}-${n}` : no;
}
// 견본 자리 (직원 화면만, 312번 · 결정 #446): 실제 견본 묶음의 자리 글자 + 쪽. 예) "A · 12쪽"
//  묶음 · 자리 글자는 리담 서버 '견본 묶음' 표에서 저절로(팩 sampleBooks → redam_sample_books_v1). 글자가 아직 없으면 묶음 이름("삼보 블라인드 · 12쪽")
//  묶음 찾기: 원단 sampleBook(따로 적은 묶음) → 그 책자 이름을 가진 묶음(appBooks) → 이름이 같은 묶음 → 없으면 책자 이름 그대로 (서버 #넣기 묶음찾기와 같은 차례)
//  쪽: 이 원단 제 색의 page(책자 입력 '쪽'에서 옴, 빌려 온 색은 안 씀) → 없으면 옛 손 값(redamNo.pages — 지우지 않고 읽기만) → 없으면 쪽 없이
//  옛 '앱이 붙인 책자 글자'(redamNo.books)는 더 안 보여 줌(값은 그대로 둠 — 저장 꼴 안 바뀜)
function redamSampleBooks() {
    try { const v = JSON.parse(localStorage.getItem('redam_sample_books_v1') || 'null'); return Array.isArray(v) ? v.filter(b => b && typeof b.name === 'string') : []; } catch (e) { return []; }
}
function redamSampleSpot(fabricId, colorName) {
    const f = (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB.find(x => x.id === fabricId) : null;
    if (!f) return null;
    const list = redamSampleBooks(), book = String(f.book || '').trim(), own = String(f.sampleBook || '').trim();
    const b = (own && list.find(x => x.name === own)) || (book && (list.find(x => Array.isArray(x.appBooks) && x.appBooks.includes(book)) || list.find(x => x.name === book))) || null;
    const name = b ? b.name.trim() : book;
    const place = (b && typeof b.place === 'string') ? b.place.trim() : '';
    if (!name && !place) return null;
    const mine = colorsStore()[fabricId] || [];
    const pg = c => (c && c.page != null) ? String(c.page).trim() : '';
    let page = '';
    if (colorName != null && String(colorName) !== '') {
        const k = normalizeColorName(colorName);
        page = pg(mine.find(c => c && normalizeColorName(c.name) === k));
    } else {
        const ps = [...new Set(mine.map(pg).filter(Boolean))];
        const ns = ps.map(Number);
        page = ps.length === 1 ? ps[0] : (ps.length > 1 && ns.every(Number.isFinite) ? `${Math.min(...ns)}~${Math.max(...ns)}` : '');
    }
    if (!page) page = String(redamNoStore().pages[fabricId] || '');
    return { place, name, page, text: (place || name) + (page ? ' · ' + page + '쪽' : '') };
}
function redamSamplePlace(fabricId, colorName) { const s = redamSampleSpot(fabricId, colorName); return s ? s.text : ''; }
// 직원 화면 견본 자리 칸(회색 둥근 칸 — 리담 번호 굵은 갈색 글자와 떨어뜨려 보임). 없으면 ''
function redamSampleChipHtml(fabricId, colorName) {
    const s = redamSampleSpot(fabricId, colorName);
    if (!s) return '';
    const e = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return `<span class="sample-spot${s.place ? '' : ' is-name'}" title="견본 자리">견본 <b>${e(s.text)}</b></span>`;
}
function setRedamPage(fabricId, val) {
    const s = redamNoStore(), v = String(val || '').replace(/[^0-9~\-]/g, '').slice(0, 9);
    if (v) s.pages[fabricId] = v; else delete s.pages[fabricId];
    saveRedamNoStore();
}
// ==============================================================
// 책자 (315번 · 결정 #505 · #506): 손에 드는 견본 묶음 = 책자(가 · 나 · 다). 견본 자리 = 책자 + 쪽, 색(칩)마다
//  redamNo.bookShelf = { 책자id: { name: '가', order: 1, pages: [ [ [원단id, 색이름], … ], … ], at: '고친 때', gone: true면 뺀 책자 } }
//  pages[0]이 1쪽. 한 쪽 안은 놓인 차례(왼쪽→오른쪽, 위→아래). 합칠 때는 책자마다 at이 나중인 것이 이김
//  직원 화면만 씀 — 손님 화면 · 견적서 · 카톡에는 자리를 내보내지 않음
// ==============================================================
const SHELF_NAMES = '가나다라마바사아자차카타파하';
function shelfRaw() { return redamNoStore().bookShelf; }
function shelfPagesOf(b) { if (!Array.isArray(b.pages) || !b.pages.length) b.pages = [[]]; b.pages.forEach((p, i) => { if (!Array.isArray(p)) b.pages[i] = []; }); return b.pages; }
// 살아 있는 책자를 차례대로 (복사본 — 고칠 때는 아래 shelf… 함수로)
function shelfBooks() {
    const sh = shelfRaw();
    return Object.keys(sh).filter(id => sh[id] && typeof sh[id] === 'object' && !sh[id].gone)
        .map(id => ({ id, name: String(sh[id].name || '?'), order: Number(sh[id].order) || 0, pages: Array.isArray(sh[id].pages) && sh[id].pages.length ? sh[id].pages.map(p => Array.isArray(p) ? p : []) : [[]] }))
        .sort((a, b) => (a.order - b.order) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
function shelfSave(...bs) { const t = new Date().toISOString(); bs.forEach(b => { if (b) b.at = t; }); saveRedamNoStore(); }
// 칩 열쇠: 원단의 리담 번호(같은 원단 묶음은 번호가 같아 한 칩으로 셈) + 색 열쇠
function shelfKey(fid, color) { const no = redamNoStore().fab[fid]; return (no || ('#' + fid)) + '|' + redamColorKey(color); }
function shelfIndex() {
    if (__shelfIdx) return __shelfIdx;
    const idx = {};
    shelfBooks().forEach((b, bi) => b.pages.forEach((pg, pi) => pg.forEach((x, si) => {
        if (!Array.isArray(x) || !x[0] || !redamColorKey(x[1])) return;
        const k = shelfKey(x[0], x[1]);
        (idx[k] = idx[k] || []).push({ book: b.id, name: b.name, bi, page: pi + 1, slot: si + 1 });
    })));
    __shelfIdx = idx;
    return idx;
}
function redamSpotsOf(fid, color) { return (fid && color) ? (shelfIndex()[shelfKey(fid, color)] || []) : []; }
// 자리 글자 (직원 화면만): 색이 있으면 "다 12쪽"(자리 둘이면 "가 3쪽 · 다 12쪽"), 색이 없으면 원단 전체 "다 12~13쪽"
function redamSpotText(fid, color) {
    if (!fid) return '';
    if (color) return redamSpotsOf(fid, color).map(x => `${x.name} ${x.page}쪽`).filter((t, i, a) => a.indexOf(t) === i).join(' · ');
    const by = {}, keys = [];
    getFabricColors(fid).forEach(c => redamSpotsOf(fid, c.name).forEach(x => {
        const r = by[x.book];
        if (!r) { by[x.book] = { name: x.name, bi: x.bi, min: x.page, max: x.page }; keys.push(x.book); }
        else { r.min = Math.min(r.min, x.page); r.max = Math.max(r.max, x.page); }
    }));
    return keys.sort((a, b) => by[a].bi - by[b].bi).map(k => { const r = by[k]; return `${r.name} ${r.min}${r.max > r.min ? '~' + r.max : ''}쪽`; }).join(' · ');
}
// 422번(결정 #679): 손님 화면에 작고 연하게 표시할 책자 정리 코드(예: '가 12쪽') — 자리 글자가 등록된 책자만 반환, 공장명·실제 책자 이름·원단명은 절대 반환하지 않음
function redamShelfCode(fid, color) {
    if (!fid) return '';
    const sh = redamSpotText(fid, color);
    if (sh) return sh;
    const sp = redamSampleSpot(fid, color);
    if (sp && sp.place) return sp.place + (sp.page ? ' ' + sp.page + '쪽' : '');
    return '';
}
// 아직 어느 책자에도 안 든 것: 원단(색이 하나도 안 놓임) · 색. 리담 번호가 있는 원단만, 같은 원단 묶음은 하나로
function shelfUnplaced() {
    const s = redamNoStore(), idx = shelfIndex(), fabPlaced = {}, seen = new Set();
    let colors = 0;
    (Array.isArray(FABRIC_DB) ? FABRIC_DB : []).forEach(f => {
        const no = (f && !f.sampleOnly) ? s.fab[f.id] : null;
        if (!no) return;
        if (!(no in fabPlaced)) fabPlaced[no] = false;
        getFabricColors(f.id).forEach(c => {
            const k = shelfKey(f.id, c.name);
            if (idx[k]) { fabPlaced[no] = true; return; }
            if (!seen.has(k)) { seen.add(k); colors++; }
        });
    });
    return { fabrics: Object.values(fabPlaced).filter(v => !v).length, colors };
}
function shelfAddBook() {
    const sh = shelfRaw(), live = shelfBooks(), used = new Set(live.map(b => b.name));
    let name = '';
    for (let r = 1; !name; r++) for (const ch of SHELF_NAMES) { const nm = r === 1 ? ch : ch + r; if (!used.has(nm)) { name = nm; break; } }
    const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);      // 기기 둘이 같은 때 만들어도 안 겹치게
    sh[id] = { name, order: live.reduce((m, b) => Math.max(m, b.order), 0) + 1, pages: [[]] };
    shelfSave(sh[id]);
    return id;
}
function shelfRename(id, name) {
    const b = shelfRaw()[id], v = String(name || '').trim().slice(0, 10);
    if (!b || !v || shelfBooks().some(x => x.id !== id && x.name === v)) return false;
    b.name = v; shelfSave(b);
    return true;
}
function shelfMoveBook(id, dir) {
    const list = shelfBooks(), i = list.findIndex(b => b.id === id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const sh = shelfRaw(), changed = [];
    list.forEach((b, k) => { if (sh[b.id].order !== k + 1) { sh[b.id].order = k + 1; changed.push(sh[b.id]); } });
    shelfSave(...changed);
}
function shelfRemoveBook(id) { const b = shelfRaw()[id]; if (b) { b.gone = true; shelfSave(b); } }
function shelfInsertPage(id, at) {
    const b = shelfRaw()[id]; if (!b) return;
    const p = shelfPagesOf(b); p.splice(Math.max(0, Math.min(p.length, at)), 0, []); shelfSave(b);
}
function shelfRemovePage(id, pi) {
    const b = shelfRaw()[id]; if (!b) return false;
    const p = shelfPagesOf(b);
    if (p.length < 2 || !p[pi] || p[pi].length) return false;      // 빈 쪽만 뺌 (마지막 한 쪽은 남김)
    p.splice(pi, 1); shelfSave(b);
    return true;
}
// 칩 놓기: 그 책자 그 쪽 끝에 (쪽이 모자라면 빈 쪽을 채워 늘림). colors = 색 이름 하나 또는 여럿
function shelfPlace(id, pi, fid, colors, at) {      // 348번: at = 끼워 넣을 자리(그 쪽 안 · 0부터). 없거나 끝을 넘으면 끝에
    const b = shelfRaw()[id]; if (!b || !fid) return 0;
    const p = shelfPagesOf(b);
    while (p.length <= pi) p.push([]);
    let n = 0;
    const ins = (Number.isInteger(at) && at >= 0 && at < p[pi].length) ? at : null;
    (Array.isArray(colors) ? colors : [colors]).forEach(c => { const k = normalizeColorName(c); if (!k) return; if (ins == null) p[pi].push([fid, k]); else p[pi].splice(ins + n, 0, [fid, k]); n++; });
    if (n) shelfSave(b);
    return n;
}
function shelfUnplace(id, pi, si) {
    const b = shelfRaw()[id]; if (!b) return;
    const p = shelfPagesOf(b);
    if (p[pi] && p[pi][si]) { p[pi].splice(si, 1); shelfSave(b); }
}
// 348번: 칩을 한 칸 앞(-1) · 뒤(1)로, 쪽을 한 칸 앞 · 뒤로, 쪽 묶음을 통째로 다시 놓기(화면의 [방금 것 되돌리기] · [이 쪽 칩 모두 빼기]가 씀)
function shelfMoveChip(id, pi, si, dir) {
    const b = shelfRaw()[id]; if (!b) return false;
    const pg = shelfPagesOf(b)[pi], j = si + (dir < 0 ? -1 : 1);
    if (!pg || !pg[si] || j < 0 || j >= pg.length) return false;
    const t = pg[si]; pg[si] = pg[j]; pg[j] = t;
    shelfSave(b);
    return true;
}
function shelfMovePage(id, pi, dir) {
    const b = shelfRaw()[id]; if (!b) return false;
    const p = shelfPagesOf(b), j = pi + (dir < 0 ? -1 : 1);
    if (!p[pi] || j < 0 || j >= p.length) return false;
    const t = p[pi]; p[pi] = p[j]; p[j] = t;
    shelfSave(b);
    return true;
}
function shelfSetPages(id, pages) {
    const b = shelfRaw()[id];
    if (!b || b.gone || !Array.isArray(pages)) return false;
    b.pages = pages.map(p => (Array.isArray(p) ? p : []).filter(x => Array.isArray(x) && x[0]).map(x => [x[0], x[1]]));
    if (!b.pages.length) b.pages = [[]];
    shelfSave(b);
    return true;
}
// 합치기 (팩 · 서버): 책자마다 고친 때(at)가 나중인 것. 같으면 theirsWins대로
function shelfMerge(mine, theirs, theirsWins) {
    const out = Object.assign({}, mine);
    Object.keys(theirs || {}).forEach(id => {
        const b = theirs[id], a = out[id];
        if (!b || typeof b !== 'object') return;
        if (!a || typeof a !== 'object') { out[id] = b; return; }
        const ta = Date.parse(a.at) || 0, tb = Date.parse(b.at) || 0;
        if (tb > ta || (tb === ta && theirsWins)) out[id] = b;
    });
    return out;
}
// ==============================================================
// 리담 코드 한 번 다시 매기기 (316번 · 결정 #506): 책자 차례 → 쪽 → 쪽 안 차례로 원단 세 자리 · 색 번호를 처음부터 다시
//  종류 글자는 그대로. 책자에 안 든 원단 · 색은 놓인 것 다음에 옛 번호 차례로. 같은 원단 묶음은 번호 하나 그대로
//  한 번 하면 잠김(renum이 있고 되돌리지 않았으면). 되돌리기는 renum.old로. gen(판)을 올려 다른 기기 · 서버도 통째로 따라오게
// ==============================================================
function redamRenumLocked() { const r = redamNoStore().renum; return !!(r && !r.undoneAt); }
// 미리 셈 (저장소는 안 바꿈): 새 fab · nums · next와 옛→새 표(map = 원단 번호, colMap = 색까지 코드)
function redamRenumberPlan() {
    const s = redamNoStore(), pad = n => String(n).padStart(3, '0');
    const seen = new Set(), order = [], colOrder = {};
    shelfBooks().forEach(b => b.pages.forEach(pg => pg.forEach(x => {
        if (!Array.isArray(x)) return;
        const no = s.fab[x[0]], k = redamColorKey(x[1]);
        if (!no || !k || !(s.nums[no] && s.nums[no].cols && s.nums[no].cols[k] != null)) return;      // 놓은 뒤 지우거나 이름이 바뀐 색은 건너뜀 (살아 있는 색은 바로 앞 assignRedamNumbers로 다 옛 번호가 있음)
        if (!seen.has(no)) { seen.add(no); order.push(no); }
        const co = colOrder[no] || (colOrder[no] = []);
        if (!co.includes(k)) co.push(k);
    })));
    const all = new Set([...Object.keys(s.nums), ...Object.values(s.fab)].filter(no => /^[A-Z]\d{3,}$/.test(no)));
    const rest = [...all].filter(no => !seen.has(no)).sort((a, b) => (a.charAt(0) < b.charAt(0) ? -1 : a.charAt(0) > b.charAt(0) ? 1 : 0) || (parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10)));
    const map = {}, colMap = {}, cnt = {}, nums = {};
    let changed = 0;
    [...order, ...rest].forEach(no => {
        const k = no.charAt(0);
        cnt[k] = (cnt[k] || 0) + 1;
        const nn = k + pad(cnt[k]);
        map[no] = nn;
        if (no !== nn) changed++;
        const rec = s.nums[no] || {}, old = rec.cols || {};
        const placed = colOrder[no] || [];
        const others = Object.keys(old).filter(c => !placed.includes(c)).sort((a, b) => (Number(old[a]) || 0) - (Number(old[b]) || 0));
        const cols = {};
        [...placed, ...others].forEach((c, i) => {
            cols[c] = i + 1;
            if (old[c] != null) { const o = `${no}-${old[c]}`, n = `${nn}-${i + 1}`; colMap[o] = n; if (o !== n) changed++; }
        });
        nums[nn] = { cols, nextCol: Math.max(Number(rec.nextCol) || 1, Object.keys(cols).length + 1) };
    });
    const fab = {};
    Object.keys(s.fab).forEach(id => { fab[id] = map[s.fab[id]] || s.fab[id]; });
    const next = Object.assign({}, s.next);
    Object.keys(cnt).forEach(k => { next[k] = Math.max(Number(next[k]) || 1, cnt[k] + 1); });      // 다음 번호는 줄이지 않음
    return { fab, nums, next, map, colMap, changed, placedFabrics: order.length, left: shelfUnplaced() };
}
function redamRenumberRun(plan) {
    if (!plan || redamRenumLocked()) return false;      // 두 번 돌지 않게
    const s = redamNoStore();
    const old = JSON.parse(JSON.stringify({ fab: s.fab, nums: s.nums, next: s.next }));
    s.gen = (Number(s.gen) || 0) + 1;
    s.renum = { gen: s.gen, at: new Date().toISOString(), old, map: plan.map, colMap: plan.colMap };
    s.fab = plan.fab; s.nums = plan.nums; s.next = plan.next;
    saveRedamNoStore();
    return true;
}
function redamRenumberUndo() {
    const s = redamNoStore(), r = s.renum;
    if (!r || r.undoneAt || !r.old) return false;
    s.fab = r.old.fab || {}; s.nums = r.old.nums || {}; s.next = r.old.next || {};
    s.gen = (Number(s.gen) || 0) + 1; r.undoneAt = new Date().toISOString();
    saveRedamNoStore();
    assignRedamNumbers();      // 다시 매긴 뒤 새로 든 원단 · 색은 옛 짜임의 다음 번호로
    return true;
}
// 합칠 때: 판(gen)이 다르면 원단 · 색 번호(fab · nums · next · renum)는 판이 높은 쪽 것을 통째로, 책자는 책자마다 나중 것.
//  판이 같은데 다시 매긴 때가 다르면(두 기기가 따로 매김) 먼저 매긴 쪽. 그 밖엔 false(늘 하던 합치기)
function redamGenMerge(s, q) {
    const gs = Number(s.gen) || 0, gq = Number(q.gen) || 0;
    const rs = s.renum && s.renum.at, rq = q.renum && q.renum.at;
    let theirs;
    if (gq !== gs) theirs = gq > gs;
    else if (rs && rq && rs !== rq) theirs = rq < rs;
    else return false;
    if (theirs) { s.fab = q.fab; s.nums = q.nums; s.next = q.next; s.gen = gq; s.renum = q.renum; }
    s.bookShelf = shelfMerge(s.bookShelf, q.bookShelf, theirs);
    return true;
}
// 팩의 번호와 합치기: 이 기기에 있는 번호는 안 바꾸고, 없는 것만 더함. 다음 번호는 큰 쪽(쓴 번호를 다시 안 쓰게)
function mergeRedamNoFromPack(p) {
    if (!p || typeof p !== 'object') return;
    const s = redamNoStore(), q = redamNoClean(p);
    if (redamGenMerge(s, q)) { saveRedamNoStore(); return; }      // 316번: 다시 매긴 판이 다르면 번호는 판이 높은 쪽 통째로 (옛 백업 팩이 옛 코드를 되살리지 않게)
    Object.keys(q.fab).forEach(id => { if (!s.fab[id]) s.fab[id] = q.fab[id]; });
    Object.keys(q.nums).forEach(no => {
        const a = s.nums[no] || (s.nums[no] = { cols: {}, nextCol: 1 }), b = q.nums[no] || {};
        a.cols = a.cols || {};
        Object.keys(b.cols || {}).forEach(c => { if (a.cols[c] == null) a.cols[c] = b.cols[c]; });
        a.nextCol = Math.max(Number(a.nextCol) || 1, Number(b.nextCol) || 1, ...Object.values(a.cols).map(n => Number(n) + 1));
    });
    Object.keys(q.next).forEach(k => { s.next[k] = Math.max(Number(s.next[k]) || 1, Number(q.next[k]) || 1); });
    Object.keys(s.nums).forEach(no => { const k = no.charAt(0), n = parseInt(no.slice(1), 10); if (n >= (Number(s.next[k]) || 1)) s.next[k] = n + 1; });
    Object.keys(q.books).forEach(b => { if (!s.books[b]) s.books[b] = q.books[b]; });
    s.nextBook = Math.max(s.nextBook, q.nextBook, Object.keys(s.books).length);
    Object.keys(q.pages).forEach(id => { if (!s.pages[id]) s.pages[id] = q.pages[id]; });
    s.bookShelf = shelfMerge(s.bookShelf, q.bookShelf, false);      // 315번: 책자마다 나중 것 (같으면 이 기기 것)
    saveRedamNoStore();
}
// 301번: 서버 것을 먼저로 합치기 (serverFirst: true)
function mergeRedamNoServerFirst(p) {
    if (!p || typeof p !== 'object') return;
    const s = redamNoStore(), q = redamNoClean(p);
    if (redamGenMerge(s, q)) { saveRedamNoStore(); return; }      // 316번: 다시 매긴 판이 다르면 번호는 판이 높은 쪽 통째로
    // 1) 원단 번호
    const serverUsedNos = new Set(Object.values(q.fab));
    const newFab = Object.assign({}, q.fab);
    Object.keys(s.fab).forEach(id => {
        if (newFab[id]) return;
        const localNo = s.fab[id];
        if (!serverUsedNos.has(localNo)) {
            newFab[id] = localNo;
        }
    });
    s.fab = newFab;
    // 2) 색 번호
    Object.keys(q.nums).forEach(no => {
        const b = q.nums[no] || {};
        const a = s.nums[no] || { cols: {}, nextCol: 1 };
        const combinedCols = Object.assign({}, b.cols || {});
        Object.keys(a.cols || {}).forEach(c => {
            if (combinedCols[c] == null && !Object.values(combinedCols).includes(a.cols[c])) combinedCols[c] = a.cols[c];
        });
        const maxNext = Math.max(Number(b.nextCol) || 1, Number(a.nextCol) || 1, ...Object.values(combinedCols).map(n => Number(n) + 1));
        s.nums[no] = { cols: combinedCols, nextCol: maxNext };
    });
    Object.keys(s.nums).forEach(no => {
        if (!q.nums[no]) {
            const a = s.nums[no];
            const maxNext = Math.max(Number(a.nextCol) || 1, ...Object.values(a.cols || {}).map(n => Number(n) + 1));
            a.nextCol = maxNext;
        }
    });
    // 3) 다음 번호는 큰 쪽
    Object.keys(q.next).forEach(k => { s.next[k] = Math.max(Number(s.next[k]) || 1, Number(q.next[k]) || 1); });
    Object.keys(s.nums).forEach(no => { const k = no.charAt(0), n = parseInt(no.slice(1), 10); if (n >= (Number(s.next[k]) || 1)) s.next[k] = n + 1; });
    // 4) 책자 글자 · 쪽
    const combinedBooks = Object.assign({}, q.books);
    const serverUsedLabels = new Set(Object.values(q.books));
    Object.keys(s.books).forEach(b => {
        if (!combinedBooks[b] && !serverUsedLabels.has(s.books[b])) combinedBooks[b] = s.books[b];
    });
    s.books = combinedBooks;
    s.nextBook = Math.max(s.nextBook, q.nextBook, Object.keys(s.books).length);
    const combinedPages = Object.assign({}, q.pages);
    Object.keys(s.pages).forEach(id => {
        if (!combinedPages[id]) combinedPages[id] = s.pages[id];
    });
    s.pages = combinedPages;
    s.bookShelf = shelfMerge(s.bookShelf, q.bookShelf, true);      // 315번: 책자마다 나중 것 (같으면 서버 것)
    saveRedamNoStore();
}
// 옛 색 보관 (11-12): 원단 줄이 없는 옛 이름 색을 색 저장소에서 보관 칸으로 옮김. 진짜 원단 목록이 들어와 있을 때만(보브가 있을 때)
function redamColorsArchive() {
    try { return JSON.parse(localStorage.getItem(REDAM_COLOR_ARCHIVE_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function archiveOldColors(extra) {
    const arc = redamColorsArchive();
    if (extra && typeof extra === 'object') Object.keys(extra).forEach(k => { if (!arc[k]) arc[k] = extra[k]; });
    const store = colorsStore();
    let moved = 0;
    if (Array.isArray(FABRIC_DB) && FABRIC_DB.some(f => f.id === '데미안_보브')) {
        REDAM_OLD_COLOR_KEYS.forEach(k => {
            if (!store[k] || FABRIC_DB.some(f => f.id === k)) return;
            if (!arc[k]) arc[k] = store[k];
            delete store[k]; moved++;
        });
    }
    try { localStorage.setItem(REDAM_COLOR_ARCHIVE_KEY, JSON.stringify(arc)); } catch (e) {}
    if (moved) { __redamNoHold = true; try { saveColorsStore(); } finally { __redamNoHold = false; } }
    return moved;
}
// 224번 (11-12 사장님): 롤스크린 한 번 고치기 — 단종(KX2510 · 콤비 블랙라벨)만 숨기고 나머지 롤은 손님 추천에 보임,
//  롤 린넨에 복사돼 들어온 콤비 린넨 색(UC-…)은 '옛 색 보관'으로. 한 번 고친 기기는 다시 안 고침(나중에 사장님이 다시 숨긴 건 그대로)
const ONCE_224_KEY = 'redam_once_224';
const DISCONTINUED_IDS = ['롤스크린_KX2510_암막', '콤비_블랙라벨'];      // 공장에서 더 안 만듦 (11-12 사장님)
function fixRollsOnce224() {
    try { if (localStorage.getItem(ONCE_224_KEY)) return false; } catch (e) { return false; }
    if (!Array.isArray(FABRIC_DB) || !FABRIC_DB.some(f => f.id === '롤스크린_크라토스_폼_암막')) return false;      // 진짜 원단 목록이 들어온 뒤에만
    FABRIC_DB.filter(f => blindKind(f) === 'roll' || DISCONTINUED_IDS.includes(f.id)).forEach(f => {
        const off = DISCONTINUED_IDS.includes(f.id);
        if (off && !isCustomerHidden(f)) setFabricTag(f.id, 'hide', 'yes');
        if (!off && isCustomerHidden(f)) setFabricTag(f.id, 'hide', f.fabricOnly ? 'no' : '');
    });
    const store = colorsStore(), roll = store['롤스크린_린넨'], combi = store['콤비_린넨'];
    if (Array.isArray(roll) && Array.isArray(combi)) {
        const copied = roll.filter(c => /^UC-/.test(String(c.name)) && combi.some(d => d.name === c.name && d.hex === c.hex));
        if (copied.length) {
            const arc = redamColorsArchive();
            arc['롤스크린_린넨 (콤비 린넨 색, 224번)'] = copied;
            try { localStorage.setItem(REDAM_COLOR_ARCHIVE_KEY, JSON.stringify(arc)); } catch (e) {}
            store['롤스크린_린넨'] = roll.filter(c => !copied.includes(c));
            saveColorsStore();
        }
    }
    try { localStorage.setItem(ONCE_224_KEY, new Date().toISOString()); } catch (e) {}
    return true;
}

// ==============================================================
// 비공개 팩 (원가 규칙 + 원단 원가 + 원단 목록) 불러오기 / 백업 내보내기
// ==============================================================
function applyPrivatePack(pack, opts = {}) {
    if (!pack || pack.type !== 'redam-private-pack' || !pack.rules) throw new Error('Re.dam 비공개 팩 형식이 아닙니다.');
    __redamNoHold = true;      // 223번: 색·원단이 다 바뀔 때까지 리담 번호를 매기지 않음
    Costing.setPrivate({ rules: pack.rules, costs: pack.costs || {} });
    savePrivateStore();
    if (pack.tags && typeof pack.tags === 'object') saveTagOverrides(pack.tags);
    if (pack.colors && typeof pack.colors === 'object') replaceColorsStore(pack.colors);
    if (pack.ticket && typeof applyTicketTextsFromPack === 'function') applyTicketTextsFromPack(pack.ticket);
    if (pack.prices && typeof pack.prices === 'object' && Object.keys(pack.prices).length) saveOptionPricesStore(pack.prices);      // 가공·부자재 단가와 원가 (29번)
    if (pack.multiples && typeof pack.multiples === 'object') { try { localStorage.setItem('redam_multiples_v1', JSON.stringify(pack.multiples)); } catch (e) {} if (typeof initMultiplesInputs === 'function') initMultiplesInputs(); }      // 227번: 배수 기준 (옛 팩엔 없음 → 이 기기 값 그대로)
    if (typeof renderOptionPriceSettings === 'function') renderOptionPriceSettings();      // 원가 칸의 팩 값도 새로
    if (Array.isArray(pack.history) && typeof mergeHistoryFromPack === 'function') mergeHistoryFromPack(pack.history);      // 상담 기록은 덮어쓰지 않고 합침
    if (Array.isArray(pack.fabrics) && pack.fabrics.length > 0) {
        FABRIC_DB = pack.fabrics.map(f => autoTagFabricAttributes(f));
        applyTagOverrides(FABRIC_DB);
    }
    saveFabricDb(true);
    warnIfQuoteFabricsMissing();
    __redamNoHold = false;
    if (pack.redamNo) {
        if (opts.serverFirst) mergeRedamNoServerFirst(pack.redamNo);      // 301번: 서버 것 먼저
        else mergeRedamNoFromPack(pack.redamNo);                          // 223번: 이 기기 번호 먼저
    }
    archiveOldColors(pack.colorsArchive);                      //  옛 이름 색은 보관 칸으로
    assignRedamNumbers();                                       //  그다음 번호 없는 원단·색에만 새 번호
    fixRollsOnce224();                                          // 224번: 롤 숨김·롤 린넨 색 한 번 고치기
    return FABRIC_DB.length;
}

function handlePrivatePackUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            if (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) {
                const ok = await askConfirm(
                    `[비공개 팩 불러오기]\n\n` +
                    `파일 내용으로 이 기기의 원단·원가·설정을 바꿉니다.\n` +
                    `서버 원본도 이 내용으로 바뀝니다(빠지는 원단은 서버에서 '옛것'으로 남아 되살릴 수 있음).\n\n` +
                    `[확인]: 불러옵니다.\n[취소]: 취소합니다.`
                );
                if (!ok) return;
            }
            saveUndoSnapshot('비공개 팩 불러오기');
            const pack = JSON.parse(e.target.result);
            const n = applyPrivatePack(pack);
            const h = (Array.isArray(pack.history) && typeof loadHistory === 'function') ? ` · 상담 기록 ${loadHistory().length}건` : '';
            showToast(`비공개 팩을 불러왔습니다. (원단 ${n}개${h})`, "success");
            if (typeof renderUndoButton === 'function') renderUndoButton();
        } catch (err) {
            showToast("불러오기 실패: " + err.message, "error");
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// 301번: 서버 및 백업용 팩 객체 조각 모으기
function buildPrivatePackObject(opts = {}) {
    const forServer = !!(opts && opts.forServer);
    const pack = {
        type: 'redam-private-pack',
        version: 1,
        ...(forServer ? {} : { savedAt: new Date().toISOString() }),
        rules: Costing.state.rules,
        costs: Costing.state.costs,
        fabrics: FABRIC_DB,
        tags: loadTagOverrides(),
        colors: colorsStore(),
        ticket: (typeof ticketTextsForPack === 'function') ? ticketTextsForPack() : undefined,
        prices: storedOptionPrices(),
        multiples: (typeof loadMultiples === 'function') ? loadMultiples() : undefined,
        redamNo: redamNoStore(),
        colorsArchive: redamColorsArchive(),
        ...(forServer ? {} : { history: (typeof loadHistory === 'function') ? loadHistory() : undefined })
    };

    if (forServer) {
        try {
            const sb = JSON.parse(localStorage.getItem('redam_sample_books_v1') || 'null');
            if (sb && Array.isArray(sb)) pack.sampleBooks = sb;
        } catch (e) {}
        // 값이 undefined/null인 맨 위 열쇠 제거 및 순수 JSON 변환
        return JSON.parse(JSON.stringify(pack));
    }

    return pack;
}

function exportPrivatePack() {
    if (!Costing.hasData()) { showToast("내보낼 원가 데이터가 없습니다.", "info"); return; }
    const pack = buildPrivatePackObject({ forServer: false });
    const blob = new Blob([JSON.stringify(pack)], { type: 'application/json' });
    const d = new Date();
    const stamp = localYmd(d).replace(/-/g, '');      // 20261031 (130-1번)
    const link = document.createElement('a');
    link.download = `redam_private_pack_${stamp}.json`;
    link.href = URL.createObjectURL(blob);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showToast("비공개 팩(백업)을 내려받았습니다. 안전한 곳에만 보관하세요.");
}

function hasLegacyData() {
    try { return localStorage.getItem(STORE_KEYS.legacy) !== null; } catch (e) { return false; }
}
function purgeLegacyData() {
    try { localStorage.removeItem(STORE_KEYS.legacy); } catch (e) {}
}

// ==============================================================
// 기본 공간 (새 상담 시작 시 직원 모드에 보이는 초기 상태)
// ==============================================================
function initDefaultRooms() {
    // 새 상담은 빈 상태로 시작합니다. 공간은 고객 화면에서 구성하거나 직원 화면에서 "공간 추가"로 만듭니다.
    roomIdCounter = 1;
    curtainIdCounter = 100;
    rooms = [];
}
