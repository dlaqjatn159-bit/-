(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['data.js']='20261465';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// data.js — 자료 · 설정 (저장 이름표 · 기본 원단 · 상담 상태 · 가공 단가와 판매가 곡선 · 기본 공간)
//  정리 4단계(12-09)에서 계산은 하는 일별 파일로 나눔 — 원단 목록 읽고 쓰기 fabric-db.js · 추천 recommend.js ·
//  사진 fabric-photos.js · 원단 색 fabric-colors.js · 색 계획 color-plan.js · 리담 번호와 책자 redam-no.js.
//  모두 이 파일 바로 뒤에 차례로 불리고, 서로의 함수는 부를 때 찾으므로 순서는 불러올 때 바로 도는 줄에만 상관있음(지금은 없음).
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
        const v = RedamStore.get(STORE_KEYS.installFee), n = Number(v);
        return (v !== null && v !== '' && Number.isFinite(n) && n >= 0) ? n : null;
    } catch (e) { return null; }
}
function loadDefaultInstallFee() { const n = storedDefaultInstallFee(); return n === null ? DEFAULT_INSTALL_FEE : n; }
function saveDefaultInstallFee(v) {
    const n = Number(v);
    try {
        if (v === '' || v === null || !Number.isFinite(n) || n < 0) RedamStore.remove(STORE_KEYS.installFee);      // 비우면 처음 값(30,000원)으로
        else RedamStore.set(STORE_KEYS.installFee, String(Math.round(n)));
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
    try { const o = JSON.parse(RedamStore.get(STORE_KEYS.optionPrices)); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
}
function saveOptionPricesStore(o) {
    try { RedamStore.set(STORE_KEYS.optionPrices, JSON.stringify(o || {})); } catch (e) {}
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
// 기본 공간 (새 상담 시작 시 직원 모드에 보이는 초기 상태)
// ==============================================================
function initDefaultRooms() {
    // 새 상담은 빈 상태로 시작합니다. 공간은 고객 화면에서 구성하거나 직원 화면에서 "공간 추가"로 만듭니다.
    roomIdCounter = 1;
    curtainIdCounter = 100;
    rooms = [];
}
