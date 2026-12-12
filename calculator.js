(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['calculator.js']='20261512';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// CORE CALCULATION GLUE  (calculator.js)
// 계산 자체는 pricing.js(판매가)와 costing.js(원가, 직원 모드 전용)가 합니다.
// 이 파일은 계산 결과를 화면에 채워 넣는 역할만 합니다.
// ==============================================================
function calculateAll() {
    const staff = (typeof Costing !== 'undefined') && Costing.state.enabled && Costing.hasData();

    let grandSubtotal = 0;
    let grandCostTotal = 0;
    let sumFabricCost = 0;
    let sumLaborCost = 0;
    let sumHwCost = 0;
    // 배수용 묶음 (86번): 커튼·블라인드 따로 제품 판매가·매입가(부가세 포함)를 모음. 시공비는 넣지 않음
    const mx = (typeof loadMultiples === 'function') ? loadMultiples() : null;
    const grp = { curtain: { sell: 0, buy: 0, miss: false, want: 0, noCurve: false }, blind: { sell: 0, buy: 0, miss: false, want: 0, noCurve: false } };      // want: 곡선대로라면 나올 판매가 합 (109번)

    let noFabCount = 0;      // 원단을 못 찾은 품목 수 (126번)
    let zeroPriceCount = 0;      // 172번: 판매가가 빈(0원) 원단을 쓴 품목 수
    // 255번 · 283번: 이을 수 없는 원단(보브)의 한계 높이(설정 › 가공·부자재 단가, 비면 처음 값 250 · 0이면 알림 없음)와 그 높이를 넘는 품목 수
    const noSeamMaxH = (typeof noSeamMaxHNow === 'function') ? noSeamMaxHNow() : 0;
    let noSeamHighCount = 0;
    const summaryListContainer = document.getElementById('summaryRoomList');
    if (summaryListContainer) summaryListContainer.innerHTML = '';

    rooms.forEach(room => {
        let roomSubtotalSum = 0;

        room.curtains.forEach(c => {
            const fab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
            const p = Pricing.priceItem(c, fab);
            if (p.noFabric) noFabCount++;
            if (fab && !fab.sampleOnly && !(Number(fab.price) > 0)) zeroPriceCount++;      // 172번 (실물 견본 품목은 0원이 정상이라 세지 않음)
            if (noSeamMaxH > 0 && p.q && p.q.noSeam && !p.q.isPanel && p.actualCurtainHeight > noSeamMaxH) noSeamHighCount++;      // 255번
            const cost = (staff && fab) ? Costing.costItem(c, fab, p) : null;

            c.calc = {
                fabName: (p.fabName || '') + (typeof colorSuffix === 'function' ? colorSuffix(c.colorName, c.fabricId) : ''), fabBook: p.fabBook, calcType: p.calcType,
                colorName: c.colorName || '',
                numWidths: p.numWidths, totalYards: p.totalYards, appliedHebe: p.appliedHebe, qtyText: p.qtyText,
                curtainSubtotal: p.curtainSubtotal, numJa: p.numJa, leadBandCost: p.leadBandCost,
                actualCurtainHeight: p.actualCurtainHeight,
                installDesc: p.installDesc,
                floorGapVal: p.floorGapVal,
                isSeamless: p.isSeamless,
                noFabric: !!p.noFabric
            };

            if (cost) {
                // 원가 정보는 직원 모드에서만 만들어집니다.
                c.calc.laborCost = cost.laborCost;
                c.calc.hwCost = cost.hwCost;
                c.calc.curtainCostTotal = cost.curtainCostTotal;
                if (p.calcType === 'hebe') {
                    c.calc.qtyText = `${p.appliedHebe.toFixed(2)}m² (${p.appliedHebe}헤베 / 원가: ${cost.factoryHebe}회배)`;
                }
                grandCostTotal += cost.curtainCostTotal;
                sumFabricCost += cost.fabricSupplyCost;
                sumLaborCost += (cost.laborCost + cost.leadBandCost);
                sumHwCost += cost.hwCost;
            }

            if (staff && fab) {
                const g = grp[p.calcType === 'hebe' ? 'blind' : 'curtain'];
                if (cost) {
                    // 리드밴드는 원가=판매가라 부가세를 얹지 않음
                    g.sell += p.curtainSubtotal;
                    const ib = (cost.curtainCostTotal - cost.leadBandCost) * (mx && mx.vat ? 1.1 : 1) + cost.leadBandCost;
                    g.buy += ib;
                    const cm = (typeof curveMultOf === 'function') ? curveMultOf(fab, Costing.costOf(fab.id)) : 0;      // 원단별 곡선 배수 (109번)
                    if (cm > 0) g.want += ib * cm; else g.noCurve = true;
                } else g.miss = true;
            }

            roomSubtotalSum += p.curtainSubtotal;

            const qtyEl = document.getElementById(`curtainQty_${c.id}`);
            const subEl = document.getElementById(`curtainSub_${c.id}`);
            if (qtyEl) qtyEl.textContent = c.calc.qtyText;
            if (subEl) subEl.textContent = p.noFabric ? '' : `${p.curtainSubtotal.toLocaleString()}원`;      // 원단 없음은 금액을 비워 둠 (126번)
            if (qtyEl) qtyEl.classList.toggle('no-fabric', !!p.noFabric);
            const pokEl = document.getElementById(`curtainPok_${c.id}`);
            if (pokEl && fab && fab.calcType !== 'hebe') {      // 396번: 가로·주름·원단이 바뀔 때 폭수 스테퍼 즉시 동기화
                const hpNow = Pricing.handPok(c), showPok = hpNow || Pricing.autoPok(c, fab);
                pokEl.textContent = `${showPok}폭`;
                pokEl.classList.toggle('text-amber-800', !!hpNow);
                pokEl.classList.toggle('text-indigo-950', !hpNow);
                if (pokEl.previousElementSibling) pokEl.previousElementSibling.disabled = showPok <= 1;
                if (pokEl.nextElementSibling) pokEl.nextElementSibling.disabled = showPok >= 30;
            }
        });

        grandSubtotal += roomSubtotalSum;

        const roomSubEl = document.getElementById(`roomSubtotal_${room.id}`);
        if (roomSubEl) roomSubEl.textContent = `${roomSubtotalSum.toLocaleString()}원`;

        if (summaryListContainer) {
            summaryListContainer.innerHTML += `
                <div class="staff-sum-line">
                    <span>${room.name} (${room.curtains.length}개)</span>
                    <span>${roomSubtotalSum.toLocaleString()}원</span>
                </div>
            `;
        }
    });

    // 원단 없는 품목이 있으면 견적 요약 맨 아래에 경고 (126번)
    const noFabEl = document.getElementById('summaryNoFabric');
    if (noFabEl) {
        noFabEl.hidden = noFabCount === 0;
        noFabEl.textContent = noFabCount ? `원단 없는 품목 ${noFabCount}개 — 금액에서 빠져 있어요. 원단을 다시 골라 주세요.` : '';
    }
    // 172번: 판매가가 빈 원단을 쓴 품목이 있으면 경고 (견적서에 0원으로 나감)
    const zeroEl = document.getElementById('summaryZeroPrice');
    if (zeroEl) {
        zeroEl.hidden = zeroPriceCount === 0;
        zeroEl.textContent = zeroPriceCount ? `판매가가 비어 있는 원단 ${zeroPriceCount}개 — 견적서에 0원으로 나갑니다. 판매가를 넣거나 다른 원단을 골라 주세요.` : '';
    }

    // 255번: 이을 수 없는 원단이 한계 높이를 넘으면 경고 (직원 화면 견적 요약)
    const noSeamEl = document.getElementById('summaryNoSeamHigh');
    if (noSeamEl) {
        noSeamEl.hidden = noSeamHighCount === 0;
        noSeamEl.textContent = noSeamHighCount ? `이을 수 없는 원단(보브)인데 제작 높이가 ${noSeamMaxH}cm를 넘는 품목 ${noSeamHighCount}개 — 만들 수 있는지 공장에 확인해 주세요.` : '';
    }

    // 131번: 빛(스탠드) 줄 — 이케아 가격 + 대행비를 품목 합에 더함. 켰는데 금액이 없으면 직원 화면에 알림
    const light = (typeof lightStandOf === 'function') ? lightStandOf() : { on: false, asked: false, total: 0, price: 0 };
    if (summaryListContainer && light.on) {
        summaryListContainer.innerHTML += `<div class="staff-sum-line"><span>빛 (조명 · 설치)</span><span>${light.total.toLocaleString()}원</span></div>`;
    }
    const lightWarn = document.getElementById('summaryLightWarn');
    if (lightWarn) { lightWarn.hidden = !(light.asked && !light.standOn); lightWarn.textContent = '빛 스탠드 금액이 설정에 없어 견적서에 넣지 못했어요. 설정 › 견적서 고정 문구에서 넣어 주세요.'; }
    // 241번: 이전설치 줄 — 창 수 × 창당 단가. 원가 없음(남는 돈에 그대로). 창 수를 넣었는데 단가가 없으면 그 줄에 알림
    const move = (typeof moveOf === 'function') ? moveOf() : { on: false, asked: false, count: 0, total: 0 };
    if (summaryListContainer && move.asked) {
        summaryListContainer.innerHTML += move.on
            ? `<div class="staff-sum-line"><span>이전설치 ${move.count}창</span><span>${move.total.toLocaleString()}원</span></div>`
            : `<div class="staff-sum-line"><span>이전설치 ${move.count}창 — 설정 › 가공·부자재 단가에 창당 단가가 없어요</span><span>0원</span></div>`;
    }
    const t = Pricing.totals(grandSubtotal + light.total + move.total, globalInstallFee, globalVatOption);
    const sellingPrice = t.sellingPrice;
    const vatAmount = t.vatAmount;
    const finalPrice = t.finalPrice;

    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('totalGrandPrice', finalPrice.toLocaleString());
    setText('resGrandSubtotal', sellingPrice.toLocaleString());
    setText('resGrandVat', vatAmount.toLocaleString());
    setText('resRoomsSubtotal', grandSubtotal.toLocaleString());
    setText('proposalGrandPriceText', finalPrice.toLocaleString());

    if (staff) {
        const finalCostWithInstall = grandCostTotal + globalInstallFee + light.price;      // 131번: 이케아 가격은 그대로 나가는 돈
        const netProfit = sellingPrice - finalCostWithInstall;
        const netMarginRate = sellingPrice > 0 ? Math.round((netProfit / sellingPrice) * 100) : 0;
        window.redamNetProfitNow = netProfit;      // 201번 보완: 장부 '남는 돈'으로 (직원 화면 · 원가 있을 때만)
        setText('resTotalCost', `${finalCostWithInstall.toLocaleString()}원`);
        setText('resNetProfit', `${netProfit.toLocaleString()}원`);
        setText('resMarginRateBadge', `순마진 ${netMarginRate}%`);
        setText('resCostFabric', `${sumFabricCost.toLocaleString()}원`);
        setText('resCostLabor', `${sumLaborCost.toLocaleString()}원`);
        setText('resCostHardware', `${sumHwCost.toLocaleString()}원`);
        if (typeof renderMultiples === 'function') renderMultiples(grp, mx);
    } else {
        window.redamNetProfitNow = null;      // 201번 보완: 손님 화면·원가 없음 → 남는 돈 모름
        if (typeof renderMultiples === 'function') renderMultiples(null, null);
        // 고객 모드이거나 원가 데이터가 없으면 원가 칸을 비워 둡니다.
        ['resTotalCost', 'resNetProfit', 'resMarginRateBadge', 'resCostFabric', 'resCostLabor', 'resCostHardware']
            .forEach(id => setText(id, '-'));
    }
}

// ==============================================================
// DOCUMENT GENERATORS & CSV EXPORT
// ==============================================================
// 원단 없는 품목이 있으면 서류·견적서를 내보내지 못하게 막음 (126번). 막았으면 true
function blockIfNoFabric() {
    calculateAll();
    let n = 0;
    rooms.forEach(r => r.curtains.forEach(c => { if (c.calc && c.calc.noFabric) n++; }));
    if (!n) return false;
    showToast(`원단 없는 품목이 ${n}개 있어서 내보낼 수 없어요. 원단을 다시 골라 주세요.`, 'error');
    return true;
}

// 163번: 실측 크기 범위 — 50~800cm 밖이면 잘못 넣었을 수 있음(3600·36·0 등). 막지 않고 빨간 테두리·알림만
const SIZE_MIN_CM = 50, SIZE_MAX_CM = 800;
function sizeOutOfRange(v) { const n = Number(v); return !(n >= SIZE_MIN_CM && n <= SIZE_MAX_CM); }
// 견적란 크기 칸 모양: 범위 밖 = 빨간 테두리(size-out), 안 잰 처음 값 = 흐리게(size-unset)
function sizeClass(c, key) { return sizeOutOfRange(c[key]) ? ' size-out' : (c.sizeUnset ? ' size-unset' : ''); }
function sizeInputMark(el) { el.classList.remove('size-unset'); el.classList.toggle('size-out', sizeOutOfRange(el.value)); }
function sizeWarnToast(v, what) { if (sizeOutOfRange(v)) showToast(`${what} ${Number(v) || 0}cm — ${SIZE_MIN_CM}~${SIZE_MAX_CM}cm 밖입니다. 실측이 맞는지 확인해 주세요.`, 'error'); }
// 216번: 블라인드 여러 장 그림 막대 — 보기만(누르는 곳 아님). 전체 폭 위에 장마다 칸 · 손잡이 쪽에 점 · 남는 폭(창틀·기둥)은 빗금 · 넘치면 붉은 테두리
function paneBarHtml(c) {
    const W = Number(c && c.width) || 0;
    const pcs = Pricing.panePieces(c);
    if (!(W > 0) || pcs.length < 2) return '';
    const sum = pcs.reduce((s, p) => s + p.w, 0);
    const cells = pcs.map(p => `<i class="is-${p.hand}" style="flex:${p.w} 0 0"></i>`).join('');
    const rest = W > sum ? `<b style="flex:${W - sum} 0 0"></b>` : '';
    return `<div class="pane-bar${sum > W ? ' is-over' : ''}" aria-hidden="true">${cells}${rest}</div>`;
}
// 216번: 가로를 안 넣은 블라인드 장 줄 — "거실 블라인드 2번 줄"처럼
function blankPaneRows() {
    const out = [];
    rooms.forEach(r => r.curtains.forEach(c => {
        if (!Pricing.paneSplit(c.panes)) return;
        Pricing.panesOf(c).forEach((p, i) => { if (p.w != null && !(p.w > 0)) out.push(`${c.label} ${i + 1}번 줄`); });
    }));
    return out;
}
function blockIfBlankPanes() {
    const b = blankPaneRows();
    if (!b.length) return false;
    showToast(`가로를 넣지 않은 블라인드 장이 있어 발주서를 만들 수 없어요: ${b.join(', ')}`, 'error');
    return true;
}
// 163번: 견적서를 내보내기 전 빈칸·크기 확인 (withSupplier: 공급자 줄이 있는 견적서 그림·인쇄만 true)
function quoteGaps(withSupplier) {
    const out = [];
    if (!loadTicketText('pay')) out.push('결제 조건이 비어 있어 그 줄이 빠집니다');
    if (withSupplier && !loadTicketText('supplier')) out.push('공급자 정보가 비어 있어 그 줄이 빠집니다');
    let unset = 0, outN = 0;
    rooms.forEach(r => r.curtains.forEach(c => { if (c.sizeUnset) unset++; else if (sizeOutOfRange(c.width) || sizeOutOfRange(c.height)) outN++; }));
    if (unset) out.push(`크기를 넣지 않은 줄이 ${unset}개 있습니다(처음 값 그대로)`);
    if (outN) out.push(`크기가 ${SIZE_MIN_CM}~${SIZE_MAX_CM}cm 밖인 줄이 ${outN}개 있습니다`);
    const blankP = blankPaneRows();      // 216번
    if (blankP.length) out.push(`블라인드 장 중 가로를 넣지 않은 줄이 있습니다(${blankP.join(', ')} — 그 장은 빠짐)`);
    const zero = rooms.reduce((n, r) => n + r.curtains.filter(c => { const f = Pricing.pickFabric(FABRIC_DB, c.fabricId); return f && !f.sampleOnly && !(Number(f.price) > 0); }).length, 0);      // 172번
    if (zero) out.push(`판매가가 비어 있는 원단을 쓴 줄이 ${zero}개 있습니다(견적서에 0원)`);
    return out;
}
// 직원 화면에서만 확인 창(손님 화면엔 띄우지 않음). 같은 내용으로 한 번 [확인]하면 다시 묻지 않음
let __gapsOkKey = '';
async function confirmQuoteGaps(ask) {      // 254번: 앱 안의 창(askConfirm)을 기다림 — 부르는 쪽은 await
    if (typeof appMode === 'undefined' || appMode !== 'staff') return true;
    const g = quoteGaps(true);
    if (!g.length) return true;
    const key = g.join('|');
    if (key === __gapsOkKey) return true;
    const ok = await askConfirm(`확인해 주세요.\n\n• ${g.join('\n• ')}\n\n결제 조건·공급자 정보는 설정 › 견적서 고정 문구에서 적습니다.\n${ask}`);
    if (ok) __gapsOkKey = key;
    return ok;
}

// 서류·CSV 합계: 품목 금액을 더해 판매가·부가세·최종금액 (127번 Pricing.totals, 130-1번에서 두 곳을 하나로)
function docTotals() {
    let sum = 0;
    rooms.forEach(r => r.curtains.forEach(c => { if (c.calc) sum += c.calc.curtainSubtotal || 0; }));
    if (typeof lightStandOf === 'function') sum += lightStandOf().total;      // 131번
    if (typeof moveOf === 'function') sum += moveOf().total;      // 241번
    return Pricing.totals(sum, globalInstallFee, globalVatOption);
}

// 서류 및 발주서용 원단명 표기: 공장 발주서·시트 상세·CSV 다운로드에서는 [영문품명] 병기 (51번, 130-1번에서 두 벌을 하나로)
function docFabName(calc, fab, isFactory, curtain) {
    let n = (calc && calc.fabName) || (fab && fab.name) || '';
    if (isFactory && fab && fab.engName) {
        if (fab.name && n.includes(fab.name)) {
            n = n.replace(fab.name, `${fab.name} [${fab.engName}]`);
        } else {
            n = `${n} [${fab.engName}]`;
        }
    }
    if (isFactory && curtain && curtain.fabricId && curtain.colorName && typeof fabricColorOf === 'function') {
        const col = fabricColorOf(curtain.fabricId, curtain.colorName);
        if (col && col.orderCode && !n.includes(col.orderCode)) {
            n += ` [${col.orderCode}]`;
        }
    }
    return n;
}

// 공장 발주 표(서류 시트·CSV 같은 칸): 머리 줄과 품목마다 한 줄 (130-1번에서 두 벌을 하나로)
const DOC_ORDER_HEADERS = ["일자", "고객명", "공간", "항목", "샘플북", "품목명", "실측가로", "실측세로", "손잡이", "설치방식", "바닥간격", "제작세로", "가공방식", "옵션", "수량", "단위", "단가", "부자재", "판매금액"];      // 216번: 손잡이 칸
function docOrderRows(dateStr, custName) {
    const out = [];
    rooms.forEach(r => {
        r.curtains.forEach(c => {
            const calc = c.calc || {};
            const fab = FABRIC_DB.find(f => f.id === c.fabricId) || {};
            const fabDisplayName = docFabName(calc, fab, true, c);
            const qtyVal = calc.calcType === 'hebe' ? calc.appliedHebe : (calc.calcType === 'width' ? calc.numWidths : calc.totalYards);
            const oneTxt = Pricing.onePanelText ? Pricing.onePanelText(c, calc, fab) : '';      // 396번: 한 장 커튼 표시
            const optText = [oneTxt, Pricing.shapeOn(c, FABRIC_DB) ? '형상' : '', c.leadBand ? '리드밴드' : '', ...woodOptList(c)].filter(Boolean).join(' ') || '기본';      // 241·248·396번
            const methodDesc = calc.calcType === 'hebe' ? '블라인드' : (calc.calcType === 'width' ? '폭당완제품' : (calc.isSeamless ? '대폭무이음' : '소폭이음'));

            // 216번: 블라인드는 장마다 한 줄 + 손잡이. 금액은 첫 줄에 품목 금액(나머지 장은 빈칸 — 합계가 맞게)
            const pcs = (calc.calcType === 'hebe' && Array.isArray(calc.pieces) && calc.pieces.length) ? calc.pieces : null;
            const HAND = { L: '좌', R: '우' };
            const row = (lbl, w, h, hand, madeH, qty, amount) => out.push([
                dateStr, custName, r.name, lbl, calc.fabBook || "", fabDisplayName || "",
                w, h, hand, calc.installDesc || "레일", `${calc.floorGapVal || 0}cm`,
                madeH,
                methodDesc, optText, qty, fab.unit || "", fab.price || 0,
                calc.calcType === 'hebe' ? '미적용' : `${c.hwName} (${calc.numJa}자)`,
                amount
            ]);
            if (pcs && pcs.length > 1) pcs.forEach((p, k) => row(`${c.label} ${k + 1}/${pcs.length}`, p.w, p.h, HAND[p.hand] || '', p.h, p.hebe, k === 0 ? (calc.curtainSubtotal || 0) : ''));
            else if (pcs) row(c.label, pcs[0].w, pcs[0].h, HAND[pcs[0].hand] || '', pcs[0].h, qtyVal, calc.curtainSubtotal || 0);
            else row(c.label, c.width, c.height, '', calc.actualCurtainHeight || c.height, qtyVal, calc.curtainSubtotal || 0);
        });
    });
    return out;
}

function generateDoc(type) {
    if (blockIfNoFabric()) return;
    if ((type === 'factory' || type === 'sheet') && blockIfBlankPanes()) return;      // 216번
    calculateAll();
    const custName = document.getElementById('custName').value || "고객";
    const textarea = document.getElementById('outputDoc');

    const today = new Date();
    const dateStr = localYmd(today);      // 날짜 글자는 한 곳에서 (130-1번)

    const tv = docTotals();      // 서류·CSV 합계는 한 곳에서 (130-1번)
    const sellingPriceVal = tv.sellingPrice;
    const vatAmountVal = tv.vatAmount;
    const finalPriceVal = tv.finalPrice;

    const buildRoomSummaries = (isFactory) => rooms.map((r, i) => {
        let curtainLines = r.curtains.map((c) => {
            const calc = c.calc || {};
            const fab = FABRIC_DB.find(f => f.id === c.fabricId) || {};
            const fabDisplayName = docFabName(calc, fab, isFactory, c);
            const optionsList = [];
            const oneTxt = Pricing.onePanelText ? Pricing.onePanelText(c, calc, fab) : '';
            if (oneTxt) optionsList.push(oneTxt);      // 396번: 한 장이면 '1장 · ○폭 · 왼쪽/오른쪽으로 모음', 양쪽은 지금처럼
            if (Pricing.shapeOn(c, FABRIC_DB)) optionsList.push("형상기억");      // 248번
            if (c.leadBand) optionsList.push("리드밴드");
            optionsList.push(...woodOptList(c));      // 241번: 리본끈 · 35mm 슬랫
            const optionsStr = optionsList.length > 0 ? optionsList.join(', ') : '기본';
            // 736번(결정 #736 · 12-12 사장님): 공장에 주는 커튼 줄은 원단 · 양개/편개 · 폭 수 · 주문 높이(박스 − 1 − 레일 몫, 바닥 간격 반영)만.
            //   실측 크기 · 가로 · 모으는 방향 · 부자재(레일은 사장님이 따로 챙김)는 안 적음. 대폭 무이음은 폭 수 대신 완성 가로 + 주름 배수, 패널은 가로. 블라인드는 아래 예전 그대로(장마다 가로 · 세로 · 손잡이)
            if (calc.calcType !== 'hebe') {
                const isPanel = c.pleat === 'panel' || c.pleatType === '패널' || c.pleatType === '판넬';
                const side = Pricing.openDir(c) === 'both' ? '양개' : '편개';
                const pleatWord = c.pleatType === '평주름' ? '일반 주름' : '나비 주름';
                const hp = Pricing.handPok(c);
                const shapeLine = isPanel ? `패널 · 가로 ${c.width}cm`
                    : calc.isSeamless ? `${side} · 완성 가로 ${c.width}cm · ${hp ? '원단 ' + hp + '폭(150cm 기준)' : c.pleat + '배'} · ${pleatWord}`
                    : `${side} · ${calc.numWidths}폭 · ${pleatWord}`;
                const optCur = [Pricing.shapeOn(c, FABRIC_DB) ? '형상기억' : '', c.leadBand ? '리드밴드' : '', c.hotelFit && calc.isSeamless ? '리담 핏(원단 2마 더)' : ''].filter(Boolean).join(', ');
                return `    └ ${c.label}\n` +
                       `      • 원단: [${calc.fabBook}] ${fabDisplayName}\n` +
                       `      • ${shapeLine}\n` +
                       `      • 주문 높이: ${calc.actualCurtainHeight || c.height}cm` + (optCur ? `\n      • 가공: ${optCur}` : '');
            }
            const gapStr = (calc.floorGapVal > 0 ? `+${calc.floorGapVal}` : calc.floorGapVal) + "cm";
            const methodDesc = calc.calcType === 'hebe' ? '블라인드' : (calc.calcType === 'width' ? '폭당 완제품' : (calc.isSeamless ? '대폭 무이음' : '소폭 이음제작'));      // 216번: 블라인드가 "소폭 이음제작"으로 나오던 것
            const pcs = (calc.calcType === 'hebe' && Array.isArray(calc.pieces) && calc.pieces.length) ? calc.pieces : null;      // 216번: 장마다 크기·손잡이
            const paneLines = !pcs ? '' : (pcs.length > 1
                ? pcs.map((p, k) => `\n      • ${k + 1}/${pcs.length}장: 가로 ${p.w}cm x 세로 ${p.h}cm · 손잡이 ${p.hand === 'L' ? '좌' : '우'}`).join('')
                : `\n      • 손잡이: ${pcs[0].hand === 'L' ? '좌' : '우'}`);

            return `    └ ${c.label}\n` +
                   `      • 실측규격: 가로 ${c.width}cm x 세로 ${c.height}cm${paneLines}\n` +
                   `      • 제작규격: 가로 ${c.width}cm x 세로 ${calc.actualCurtainHeight || c.height}cm [${calc.installDesc}, 바닥:${gapStr}]\n` +
                   `      • 원단/방식: [${calc.fabBook}] ${fabDisplayName} (${methodDesc}, ${c.pleat === 'panel' ? '판넬' : (Pricing.handPok(c) ? '폭 수 지정 ' + Pricing.handPok(c) + '폭' + (c.width > 0 ? '(약 ' + (Pricing.handPok(c) * (calc.isSeamless ? 150 : (fab.specCm || 152)) / c.width).toFixed(1) + '배)' : '') : c.pleat + '배') + (c.pleatType === '평주름' ? ' 평주름' : '')})\n` +
                   `      • 가공옵션: ${optionsStr}\n` +
                   `      • 산출수량: ${calc.qtyText}\n` +
                   `      • 부자재: ${calc.calcType === "hebe" ? "미적용" : (c.hwName + " (" + calc.numJa + "자)")}`;      // 157번: 공장 발주서엔 금액을 적지 않음
        }).join('\n');

        return `[${i+1}. ${r.name}] (총 ${r.curtains.length}개)\n${curtainLines}`;      // 157번: 공간 소계 줄 뺌 (발주서에 금액 없음)
    }).join('\n\n');

    setTimeout(() => {
        if (type === 'factory') {
            textarea.value = `[공장 통합 발주서]\n• 발주일자: ${dateStr}\n• 현장/고객명: ${custName} 님\n----------------------------------------\n\n${buildRoomSummaries(true)}\n\n----------------------------------------\n※ 커튼 주문 높이는 레일(봉) 몫과 바닥 간격까지 반영한 완성 높이입니다.`;
        } else if (type === 'kakao') {
            // 손님에게 보내는 글은 견적서의 [카톡 글 복사]와 같은 글 (62번): 책자 이름·공장용 말 대신 색 이름 · 재질
            textarea.value = ticketKakaoText();
        } else if (type === 'sheet') {
            // 공장 발주 표 줄은 CSV와 한 곳에서 (130-1번)
            let rows = [DOC_ORDER_HEADERS.join('\t')];
            docOrderRows(dateStr, custName).forEach(row => rows.push(row.join('\t')));

            if (typeof lightStandOf === 'function' && lightStandOf().on) rows.push([...Array(DOC_ORDER_HEADERS.length - 2).fill(""), "빛 (조명·설치)", lightStandOf().total].join('\t'));      // 131번
            if (typeof moveOf === 'function' && moveOf().on) rows.push([...Array(DOC_ORDER_HEADERS.length - 2).fill(""), `이전설치 ${moveOf().count}창`, moveOf().total].join('\t'));      // 241번
            rows.push([...Array(DOC_ORDER_HEADERS.length - 2).fill(""), "전체 시공비", globalInstallFee].join('\t'));
            rows.push([...Array(DOC_ORDER_HEADERS.length - 2).fill(""), "최종 금액", finalPriceVal].join('\t'));
            textarea.value = rows.join('\n');
        } else if (type === 'ledger') {
            const headers = ["일자", "고객명", "공간수", "창문수", "대표품목", "판매가", "부가세", "최종금액", "시공비", "VAT구분"];
            let firstCurtain = (rooms[0] && rooms[0].curtains[0]);
            let firstItem = "커튼";
            if (firstCurtain && firstCurtain.calc) {
                const fFab = FABRIC_DB.find(f => f.id === firstCurtain.fabricId) || {};
                firstItem = docFabName(firstCurtain.calc, fFab, true, firstCurtain);
            }
            let totalCount = rooms.reduce((acc, curr) => acc + curr.curtains.length, 0);

            const ledgerRow = [
                dateStr, custName, `${rooms.length}개`, `${totalCount}개`,
                totalCount > 1 ? `${firstItem} 외 ${totalCount-1}건` : firstItem,
                sellingPriceVal, vatAmountVal, finalPriceVal, globalInstallFee,
                globalVatOption === 'business' ? '세금계산서' : '일반'
            ].join('\t');

            textarea.value = `${headers.join('\t')}\n${ledgerRow}`;
        }
    }, 100);
}

function downloadCsvFile() {
    if (blockIfNoFabric()) return;
    if (blockIfBlankPanes()) return;      // 216번
    calculateAll();
    const custName = (document.getElementById('custName').value || "고객").trim();
    const today = new Date();
    const dateStr = localYmd(today);      // 날짜 글자는 한 곳에서 (130-1번)
    const fileDateStr = dateStr.replace(/-/g, '');

    const tc = docTotals();      // 서류·CSV 합계는 한 곳에서 (130-1번)
    const sellingPrice = tc.sellingPrice;
    const vatAmount = tc.vatAmount;
    const finalPrice = tc.finalPrice;

    const escapeCsv = (val) => {
        const s = String(val ?? '');
        return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    let csvContent = '\uFEFF' + DOC_ORDER_HEADERS.map(escapeCsv).join(',') + '\r\n';

    docOrderRows(dateStr, custName).forEach(row => { csvContent += row.map(escapeCsv).join(',') + '\r\n'; });      // 시트와 한 곳에서 (130-1번)

    if (typeof lightStandOf === 'function' && lightStandOf().on) csvContent += [...Array(DOC_ORDER_HEADERS.length - 2).fill(""), "빛 (조명·설치)", lightStandOf().total].map(escapeCsv).join(',') + '\r\n';      // 131번
    if (typeof moveOf === 'function' && moveOf().on) csvContent += [...Array(DOC_ORDER_HEADERS.length - 2).fill(""), `이전설치 ${moveOf().count}창`, moveOf().total].map(escapeCsv).join(',') + '\r\n';      // 241번
    csvContent += [...Array(DOC_ORDER_HEADERS.length - 2).fill(""), "전체 시공비", globalInstallFee].map(escapeCsv).join(',') + '\r\n';
    csvContent += [...Array(DOC_ORDER_HEADERS.length - 2).fill(""), "최종 금액", finalPrice].map(escapeCsv).join(',') + '\r\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${custName}_견적_${fileDateStr}.csv`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("CSV 파일이 다운로드되었습니다.");
}
