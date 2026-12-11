(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['costing.js']='20261484';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
/* ==========================================================================
   Re.dam 원가 계산 엔진  (costing.js)  ※ 직원 모드 전용
   - 이 파일에는 금액(숫자 상수)이 없습니다. 모든 원가 규칙은 "비공개 팩"에서 읽어옵니다.
   - 비공개 팩이 없으면 enabled=false 로 동작하고 원가/마진은 계산하지 않습니다.
   ========================================================================== */
(function (root) {
    'use strict';

    const state = { enabled: false, rules: null, costs: {} };
    const TALL_BASE_CM = 274.32;      // 255번 · 283번(결정 #423): 폭당 원단 한 폭의 기본 길이 3야드 = 274.32cm(길이 — 금액 아님)

    function setPrivate(pack) {
        state.rules = (pack && pack.rules) || null;
        state.costs = (pack && pack.costs) || {};
    }
    function hasData() { return !!state.rules; }
    function costOf(fabId) { return state.costs[fabId] || null; }

    function supplierRule(supplier) {
        const list = (state.rules && state.rules.suppliers) || [];
        const s = String(supplier || '');
        return list.find(r => r.match && s.includes(r.match)) || {};
    }

    /** 품목 1개의 원가. priced = Pricing.priceItem 결과, fab = 원단(공개 정보) */
    function costItem(c, fab, priced, pvGiven) {      // pvGiven: 아직 목록에 없는 원단의 원가 (109번 가져오기 중 곡선 판매가)
        const rules = state.rules;
        const pv = pvGiven || costOf(fab && fab.id);
        if (!rules || !pv) return null;

        const q = priced.q;
        // 품목을 만들 때 적어 둔 가공·부자재 원가 (29번). 없거나 칸이 비면(예전 저장본) 비공개 팩 규칙 그대로
        const rc = (c.rates && c.rates.cost && typeof c.rates.cost === 'object') ? c.rates.cost : {};
        const has = v => typeof v === 'number' && Number.isFinite(v);
        const cost = pv.cost || 0;
        const laborUnit = pv.labor || 0;
        const rule = supplierRule(pv.supplier);
        const fMult = rule.fabricMult || 1;
        const lMult = rule.laborMult || 1;
        let fabricSupplyCost = 0, laborCost = 0, hwCost = 0, factoryHebe = 0;

        if (q.calcType === 'hebe') {
            const h = rule.hebe || rules.hebeDefault;
            // 216번: 여러 장이면 장마다 따로 (공장 최저 헤베·최저 높이가 장마다). 한 장이면 예전과 같은 셈
            const pcs = (Array.isArray(q.pieces) && q.pieces.length) ? q.pieces : [{ widthM: q.widthM, heightM: q.heightM }];
            // 241번: 원단별 공장 최소 면적 · 최저 높이(단가표 '공장최소' · '공장최저높이(m)' 칸 → 원가 줄 pv.minHebe · pv.minHeight, 0 = 최저 높이 없음). 칸이 없으면 예전대로(최소 2.0 · 공급처 규칙 높이)
            const minHebe = pv.minHebe > 0 ? pv.minHebe : 2.0;
            const minH = (typeof pv.minHeight === 'number' && pv.minHeight >= 0) ? pv.minHeight : h.minHeight;
            // 241번 · 414번: 우드 옵션(리본끈 · 35mm 슬랫 · 라운드 제작) 원가 — 헤베당 × 공장 헤베, 가공비에 더함. 원가는 품목 rates.cost에 옮겨 적은 값
            const woodAdd = (fab && fab.blindKind === 'wood') ? ((c.woodRibbon && has(rc.woodRibbon) ? rc.woodRibbon : 0) + (c.wood35 && has(rc.wood35) ? rc.wood35 : 0) + (c.woodRound && has(rc.woodRound) ? rc.woodRound : 0)) : 0;
            // 305번: 알루미늄 원코드 원가 — 헤베당 × 공장 헤베, 원단(제품) 원가에 더함. 비고 · 이름에 '타공'이면 타공 값. 원가는 품목 rates.cost에 옮겨 적은 값
            const cordKey = (fab && /타공/.test(String(fab.note || '') + String(fab.name || ''))) ? 'oneCordPunch' : 'oneCordPlain', cordAdd = (fab && fab.blindKind === 'alu' && c.oneCord && has(rc[cordKey])) ? rc[cordKey] : 0;
            pcs.forEach(p => {
                const heightForCalc = minH ? Math.max(minH, p.heightM) : p.heightM;
                const fh = Math.max(minHebe, Math.round(p.widthM * heightForCalc * h.roundTo) / h.roundTo);
                factoryHebe += fh;
                fabricSupplyCost += Math.round(fh * cost * (h.costMult || 1));
                if (woodAdd) laborCost += Math.round(fh * woodAdd);
                if (cordAdd) fabricSupplyCost += Math.round(fh * cordAdd);      // 305번
            });
            if (pcs.length > 1) factoryHebe = Math.round(factoryHebe * 100) / 100;
        } else {
            const yards = q.costYards > 0 ? q.costYards : q.totalYards, widths = q.numWidths;      // 250번: 대폭 무이음은 원장 마 수로
            if (q.isPanel) {
                const pf = has(rc.panelBase) ? { base: rc.panelBase, perExtraUnit: has(rc.panelStep) ? rc.panelStep : 0 } : rules.panelFactory;
                const panelFactoryCost = pf.base + (q.panelExtraUnits * pf.perExtraUnit);
                fabricSupplyCost = Math.round(yards * cost * fMult);
                laborCost = Math.round(panelFactoryCost * lMult);
                if (lMult === 1) laborCost = panelFactoryCost;
            } else if (q.calcType === 'width') {
                if (rule.noLabor) {
                    fabricSupplyCost = widths * cost; laborCost = 0;
                } else if (rule.fixedLabor) {
                    fabricSupplyCost = Math.round(widths * cost * fMult);
                    laborCost = Math.round(widths * rule.fixedLabor.perWidth * lMult);
                } else {
                    fabricSupplyCost = widths * cost;
                    laborCost = widths * laborUnit;
                }
                // 255번(결정 #343): 소폭 겉지는 폭당 기본값 그대로(짧아도 안 내림). 제작 높이 + 시접이 3마를 넘으면 넘친 원단만큼 폭당에 더하고 천 원 반올림
                //  수공(tallLabor) · 시접(tallHem)은 품목 rates.cost에 옮겨 적은 설정 값 — 수공 칸이 비면 꺼짐. 대폭 · 속지 · 이을 수 없는 원단(보브)은 뺌
                if (widths > 0 && has(rc.tallLabor) && has(rc.tallHem) && !q.isWideFabric && !q.isSheer && !q.noSeam) {
                    const over = (Number(priced.actualCurtainHeight) || 0) + rc.tallHem - TALL_BASE_CM;
                    const perWidth = (fabricSupplyCost + laborCost) / widths;
                    if (over > 0 && perWidth > rc.tallLabor) {
                        const tallPerWidth = Math.round((perWidth + over * (perWidth - rc.tallLabor) / TALL_BASE_CM) / 1000) * 1000;
                        fabricSupplyCost = Math.round(fabricSupplyCost + widths * (tallPerWidth - perWidth));
                    }
                }
            } else {
                if (rule.fixedLabor) {
                    const unitLabor = (q.isSheer || q.isWideFabric)
                        ? yards * rule.fixedLabor.perYardSheerOrWide
                        : widths * rule.fixedLabor.perWidth;
                    fabricSupplyCost = Math.round(yards * cost * fMult);
                    laborCost = Math.round(unitLabor * lMult);
                } else if (rule.noLabor) {
                    fabricSupplyCost = Math.round(yards * cost); laborCost = 0;
                } else {
                    fabricSupplyCost = Math.round(yards * cost);
                    laborCost = Math.round(yards * laborUnit);
                }
            }
            if (has(rc.hw)) {
                hwCost = Math.round(q.numJa * rc.hw);      // 설정 칸의 자당 원가 그대로 (패널 레일 배수는 이미 들어 있음)
            } else {
                const hwTable = rules.hardwareCost || {};
                const railCostPrice = (hwTable[c.installType] !== undefined) ? hwTable[c.installType] : (hwTable.rail || 0);
                const special = (c.installType === 'rail_2line' || c.installType === 'rail_3line');
                hwCost = Math.round(q.numJa * railCostPrice * (special ? rules.specialRailMult : 1));
            }
            // 형상기억 가공비 원가: 판매가와 같은 단위(폭당 원단은 폭 수, 마당 원단은 마 수) × 원가 (+ 높이 추가 원가) → 가공비에 더함
            if (q.shapeUnits && c.rates) {
                const byWidth = q.calcType === 'width';
                const unit = (has(byWidth ? rc.shapeW : rc.shapeY) ? (byWidth ? rc.shapeW : rc.shapeY) : 0)
                    + (q.shapeHigh ? (has(byWidth ? rc.shapeHW : rc.shapeHY) ? (byWidth ? rc.shapeHW : rc.shapeHY) : 0) : 0);
                laborCost += Math.round(q.shapeUnits * unit);
            }
        }

        const leadBandCost = priced.leadBandCost;   // 리드밴드는 원가=판매가로 취급(기존 동일)
        const curtainCostTotal = fabricSupplyCost + laborCost + leadBandCost + hwCost;
        return { fabricSupplyCost, laborCost, hwCost, leadBandCost, curtainCostTotal, factoryHebe };
    }

    /** 가져오기 단계에서 호텔핏 추가분 판매 단가를 계산 (결과는 공개 데이터 fab.extra 로 저장됨) */
    function deriveExtra(cost, labor, rules) {
        const r = (rules && rules.extraPrice);
        if (!r) return undefined;
        const calc = (k) => Math.round((cost || k.costDefault) * k.costMult + (labor || k.laborDefault) + k.add);
        return { w: calc(r.width), ys: calc(r.yardSeamless), yj: calc(r.yardSeam) };
    }

    /** 판매 단가가 시트에 없을 때 도매가 기준 배수로 산정 */
    function derivePrice(cost, labor, calcType, rules) {
        const m = rules && rules.priceMultipliers;
        if (!m) return 0;
        const base = (cost || 0) + (labor || 0);
        let mult;
        if (calcType === 'width') mult = m.width;
        else {
            const tier = m.yardTiers.find(t => base <= t.upTo);
            mult = tier ? tier.mult : m.yardTop;
        }
        return Math.ceil((base * mult) / 1000) * 1000;
    }

    /** 판매가 곡선의 배수 (109번): 점 [폭당 매입, 배수] 사이는 직선으로 잇고, 양 끝 밖은 끝 값. 점이 없으면 0 */
    function curveMult(points, x) {
        const p = (points || []).filter(q => Array.isArray(q) && q[0] > 0 && q[1] > 0).slice().sort((u, v) => u[0] - v[0]);
        if (!p.length) return 0;
        if (x <= p[0][0]) return p[0][1];
        for (let i = 1; i < p.length; i++) {
            if (x <= p[i][0]) { const [x0, y0] = p[i - 1], [x1, y1] = p[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
        }
        return p[p.length - 1][1];
    }

    const api = { state, setPrivate, hasData, costOf, costItem, deriveExtra, derivePrice, supplierRule, curveMult };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.Costing = api;
})(typeof window !== 'undefined' ? window : globalThis);
