(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['quick-quote.js']='20261529';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
/* ==========================================================================
   Re.dam 직원 전용 독립 '간편 견적' 도구 (quick-quote.js · 493·496번 · 결정 #783)
   - 방문 전 전화 · 도면용 빠른 계산 전용.
   - 방 모형(roomModel) · 현재 상담(rooms) · 저장소(RedamStore)와 완전히 분리.
   - 품목 6종(겉지·속지·콤비·롤·우드·알루미늄) + 책자 2단 거르기 + 폭 수(−/+) + 최저/메인(중앙값)/최고 + 선택 원단 정확가.
   - 오직 FABRIC_DB · optionPrices() · loadDefaultInstallFee() · Pricing 엔진만 사용(가격 숫자 하드코딩 0).
   ========================================================================== */
(function (root) {
    'use strict';

    const KINDS = [
        { key: 'drape', label: '겉지', blind: false },
        { key: 'sheer', label: '속지', blind: false },
        { key: 'combi', label: '콤비', blind: true },
        { key: 'roll', label: '롤', blind: true },
        { key: 'wood', label: '우드', blind: true },
        { key: 'alu', label: '알루미늄', blind: true }
    ];

    const PRESETS = {
        p24: [
            { name: '거실', kind: 'drape', width: 340, height: 235 },
            { name: '거실 속지', kind: 'sheer', width: 340, height: 235 },
            { name: '안방', kind: 'drape', width: 240, height: 235 },
            { name: '작은방', kind: 'combi', width: 180, height: 160 }
        ],
        p32: [
            { name: '거실', kind: 'drape', width: 400, height: 235 },
            { name: '거실 속지', kind: 'sheer', width: 400, height: 235 },
            { name: '안방', kind: 'drape', width: 280, height: 235 },
            { name: '작은방', kind: 'combi', width: 180, height: 160 }
        ]
    };

    let nextId = 1;
    let state = null;

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function fmt(n) {
        return Math.round(Number(n) || 0).toLocaleString('ko-KR');
    }

    function kindMeta(key) {
        return KINDS.find(k => k.key === key) || KINDS[0];
    }

    function isBlindKind(key) {
        return !!kindMeta(key).blind;
    }

    function dbList() {
        return (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB : [];
    }

    function blindKindOf(f) {
        if (!f) return '';
        if (typeof blindKind === 'function') {
            const k = blindKind(f);
            if (k) return k;
        }
        if (f.blindKind) return String(f.blindKind);
        const s = String((f.name || '') + ' ' + (f.note || '') + ' ' + (f.book || '')).toUpperCase();
        if (/우드|WOOD/.test(s)) return 'wood';
        if (/알루|알미|ALU/.test(s)) return 'alu';
        if (/롤|ROLL|스크린|SCREEN/.test(s)) return 'roll';
        if (/콤비|COMBI|트리플|TRIPLE/.test(s)) return 'combi';
        return '';
    }

    function fabsByKind(kind) {
        const db = dbList().filter(f => f && !f.sampleOnly);
        if (kind === 'drape') return db.filter(f => f.categoryType === '겉지' && f.calcType !== 'hebe');
        if (kind === 'sheer') return db.filter(f => f.categoryType === '속지' && f.calcType !== 'hebe');
        const blinds = db.filter(f => f.categoryType === '블라인드' || f.calcType === 'hebe');
        const exact = blinds.filter(f => blindKindOf(f) === kind);
        return exact.length ? exact : blinds;
    }

    function booksOf(fabs) {
        const set = new Set();
        fabs.forEach(f => { if (f && f.book) set.add(String(f.book)); });
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'ko'));
    }

    function defaultInstallFeeVal() {
        return (typeof loadDefaultInstallFee === 'function') ? loadDefaultInstallFee() : 0;
    }

    function makeRow(init) {
        const rawKind = (init && init.kind) || 'drape';
        const kind = rawKind === 'blind' ? 'combi' : (KINDS.some(k => k.key === rawKind) ? rawKind : 'drape');
        const blind = isBlindKind(kind);
        return {
            id: nextId++,
            name: (init && init.name) || '공간 ' + nextId,
            kind: kind,
            book: (init && init.book) || '',
            fabricId: (init && init.fabricId) || '',
            width: Number(init && init.width) || (blind ? 180 : 340),
            height: Number(init && init.height) || (blind ? 160 : 235),
            pleat: (init && init.pleat) || '2.0',
            handPok: (init && Number(init.handPok) > 0) ? Math.round(Number(init.handPok)) : null,
            installType: (init && init.installType) || 'rail',
            shapeOn: !!(init && init.shapeOn),
            leadBand: !!(init && init.leadBand),
            hotelFit: !!(init && init.hotelFit),
            qty: Math.max(1, Number(init && init.qty) || 1)
        };
    }

    function ensureState() {
        if (!state) {
            state = {
                rows: [makeRow({ name: '거실', kind: 'drape', width: 340, height: 235 })],
                installFee: defaultInstallFeeVal(),
                vatOption: 'consumer',
                toast: ''
            };
        }
        return state;
    }

    function buildItemFor(row, fab, rates) {
        const hwKey = row.installType || 'rail';
        const hwPrice = (rates && rates.rail && typeof rates.rail[hwKey] === 'number') ? rates.rail[hwKey] : undefined;
        const isPanel = row.pleat === 'panel';
        const blind = isBlindKind(row.kind) || (fab && fab.calcType === 'hebe');
        const w = Math.max(1, Number(row.width) || 0);
        const h = Math.max(1, Number(row.height) || 0);
        const item = {
            fabricId: fab ? fab.id : '',
            width: w,
            height: h,
            pleat: isPanel ? 'panel' : (parseFloat(row.pleat) || 2.0),
            pleatType: isPanel ? '패널' : '',
            installType: hwKey,
            floorGap: 0,
            hotelFit: !blind && !!row.hotelFit,
            leadBand: !blind && !!row.leadBand,
            shapeFee: (!blind && row.shapeOn) ? 1 : 0,
            hwPrice: hwPrice,
            rates: rates,
            label: row.name
        };
        if (!blind && !isPanel && Number(row.handPok) > 0) {
            item.pok = Math.round(Number(row.handPok));
            item.pokW = w;
        }
        if (blind && row.qty > 1) {
            const eachW = Math.round((w / row.qty) * 10) / 10;
            item.panes = [{ w: eachW, h: h, hand: Pricing.PANE_HAND_DEFAULT || 'R', qty: row.qty }];
        }
        return item;
    }

    function medianOf(sorted) {
        if (!sorted.length) return 0;
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 1
            ? sorted[mid]
            : Math.round((sorted[mid - 1] + sorted[mid]) / 2 / 1000) * 1000;
    }

    function calcRow(row) {
        if (!window.Pricing || typeof Pricing.priceItem !== 'function') {
            return { range: null, exact: null, autoPok: 0, curPok: 0, qtyText: '계산기 준비 안 됨', shapeLocked: false };
        }
        const rates = (typeof optionPrices === 'function') ? optionPrices() : null;
        const blind = isBlindKind(row.kind);
        const kindFabs = fabsByKind(row.kind);
        const pricedFabs = kindFabs.filter(f => Number(f.price) > 0);
        const prices = [];
        pricedFabs.forEach(f => {
            const pr = Pricing.priceItem(buildItemFor(row, f, rates), f);
            if (pr && pr.curtainSubtotal > 0) prices.push(pr.curtainSubtotal);
        });
        prices.sort((a, b) => a - b);
        const range = prices.length ? {
            min: prices[0],
            mid: medianOf(prices),
            max: prices[prices.length - 1],
            count: prices.length
        } : null;

        const pickedFab = row.fabricId ? Pricing.pickFabric(dbList(), row.fabricId) : null;
        const refFab = pickedFab || pricedFabs[0] || kindFabs[0] || null;
        const refItem = buildItemFor(row, refFab, rates);
        const autoPok = (!blind && refFab && typeof Pricing.autoPok === 'function') ? Pricing.autoPok(refItem, refFab) : 0;
        const curPok = (!blind && row.pleat !== 'panel') ? (Number(row.handPok) > 0 ? Math.round(Number(row.handPok)) : autoPok) : 0;

        let exact = null;
        let shapeLocked = false;
        let qtyText = '';
        if (pickedFab) {
            const pr = Pricing.priceItem(refItem, pickedFab);
            exact = {
                subtotal: pr.curtainSubtotal || 0,
                qtyText: pr.qtyText || '',
                fabName: pickedFab.book ? `${pickedFab.book} · ${pickedFab.name}` : (pr.fabName || pickedFab.name || '')
            };
            shapeLocked = Pricing.shapeLocked(refItem, dbList());
            qtyText = pr.qtyText || '';
        } else if (refFab) {
            const pr = Pricing.priceItem(refItem, refFab);
            qtyText = blind
                ? (pr.appliedHebe ? `${pr.appliedHebe}헤베${row.qty > 1 ? ` (${row.qty}장 분할)` : ''}` : '')
                : (curPok > 0 ? `${curPok}폭${row.handPok ? ' (직접 지정)' : ' (자동 산출)'}` : (pr.qtyText || ''));
        }

        return { range, exact, autoPok, curPok, qtyText, shapeLocked };
    }

    function render() {
        const rootEl = document.getElementById('quickQuoteRoot');
        if (!rootEl) return;
        const st = ensureState();
        let sumMin = 0, sumMid = 0, sumMax = 0, sumPick = 0, pickedCount = 0;
        const calcs = st.rows.map(r => {
            const c = calcRow(r);
            const rMin = c.range ? c.range.min : (c.exact ? c.exact.subtotal : 0);
            const rMid = c.range ? c.range.mid : (c.exact ? c.exact.subtotal : 0);
            const rMax = c.range ? c.range.max : (c.exact ? c.exact.subtotal : 0);
            sumMin += rMin;
            sumMid += rMid;
            sumMax += rMax;
            if (c.exact) { sumPick += c.exact.subtotal; pickedCount++; }
            else { sumPick += rMid; }
            return c;
        });

        const fee = Number(st.installFee) || 0;
        const calcTot = sub => (window.Pricing && typeof Pricing.totals === 'function')
            ? Pricing.totals(sub, fee, st.vatOption)
            : { sellingPrice: sub + fee, vatAmount: 0, finalPrice: sub + fee };
        const totMin = calcTot(sumMin);
        const totMid = calcTot(sumMid);
        const totMax = calcTot(sumMax);
        const totPick = calcTot(sumPick);

        let html = '<div class="qq-wrap">';
        html += '<div class="qq-bar">';
        html += '<div class="qq-presets">';
        html += '<button type="button" class="qq-btn" onclick="QuickQuote.preset(\'p24\')">24평 표준</button>';
        html += '<button type="button" class="qq-btn" onclick="QuickQuote.preset(\'p32\')">32평 표준</button>';
        html += '<button type="button" class="qq-btn is-accent" onclick="QuickQuote.addRow()">+ 품목 추가</button>';
        html += '<button type="button" class="qq-btn is-ghost" onclick="QuickQuote.reset()">초기화</button>';
        html += '</div>';
        html += '<p class="qq-note">전화 · 도면용 빠른 계산 도구입니다. 현재 상담 공간 · 방 모형에는 저장되지 않습니다.</p>';
        html += '</div>';

        html += '<div class="qq-grid">';
        html += '<div class="qq-rows">';
        st.rows.forEach((r, idx) => {
            const c = calcs[idx];
            const blind = isBlindKind(r.kind);
            const kindFabs = fabsByKind(r.kind);
            const books = booksOf(kindFabs);
            const curBook = books.includes(r.book) ? r.book : '';
            const shownFabs = curBook ? kindFabs.filter(f => String(f.book || '') === curBook) : kindFabs;

            html += `<div class="qq-card" data-qid="${r.id}">`;
            html += '<div class="qq-card-head">';
            html += `<input type="text" class="qq-name" value="${esc(r.name)}" maxlength="20" aria-label="공간 이름" onchange="QuickQuote.setField(${r.id}, 'name', this.value)">`;
            html += '<div class="qq-row-acts">';
            html += `<button type="button" class="qq-mini-btn" onclick="QuickQuote.dupRow(${r.id})">복제</button>`;
            html += `<button type="button" class="qq-mini-btn is-del" onclick="QuickQuote.delRow(${r.id})"${st.rows.length <= 1 ? ' disabled' : ''}>삭제</button>`;
            html += '</div></div>';

            // 496번: 품목 6종 거르기를 원단 선택 구역 안으로 통합 + 책자별 2단 거르기
            html += '<div class="qq-fab-box">';
            html += '<div class="qq-kind-chips" role="group" aria-label="품목 종류">';
            KINDS.forEach(k => {
                html += `<button type="button" class="qq-chip${r.kind === k.key ? ' is-on' : ''}" onclick="QuickQuote.setField(${r.id}, 'kind', '${k.key}')">${k.label}</button>`;
            });
            html += '</div>';
            html += '<div class="qq-fab-selects">';
            html += '<label class="qq-field"><span>책자 거르기</span>';
            html += `<select onchange="QuickQuote.setField(${r.id}, 'book', this.value)">`;
            html += `<option value=""${!curBook ? ' selected' : ''}>전체 책자 (${kindFabs.length}종)</option>`;
            books.forEach(bk => {
                const cnt = kindFabs.filter(f => String(f.book || '') === bk).length;
                html += `<option value="${esc(bk)}"${curBook === bk ? ' selected' : ''}>${esc(bk)} (${cnt})</option>`;
            });
            html += '</select></label>';
            html += '<label class="qq-field is-fab"><span>원단 선택 (선택 시 아래 정확 금액 표시)</span>';
            html += `<select onchange="QuickQuote.setField(${r.id}, 'fabricId', this.value)">`;
            html += `<option value=""${!r.fabricId ? ' selected' : ''}>원단 안 고름 (최저 · 메인 · 최고만 보기)</option>`;
            shownFabs.forEach(f => {
                const lbl = curBook ? f.name : (f.book ? f.book + ' · ' + f.name : f.name);
                html += `<option value="${esc(f.id)}"${f.id === r.fabricId ? ' selected' : ''}>${esc(lbl)}</option>`;
            });
            html += '</select></label>';
            html += '</div></div>';

            html += '<div class="qq-fields">';
            html += `<label class="qq-field"><span>가로 (cm)</span><input type="number" min="30" max="2000" step="5" inputmode="numeric" value="${esc(r.width)}" onchange="QuickQuote.setField(${r.id}, 'width', this.value)"></label>`;
            html += `<label class="qq-field"><span>세로 (cm)</span><input type="number" min="30" max="600" step="5" inputmode="numeric" value="${esc(r.height)}" onchange="QuickQuote.setField(${r.id}, 'height', this.value)"></label>`;

            if (blind) {
                html += `<label class="qq-field"><span>분할 장 수</span><input type="number" min="1" max="8" step="1" inputmode="numeric" value="${esc(r.qty)}" onchange="QuickQuote.setField(${r.id}, 'qty', this.value)"></label>`;
            } else {
                html += '<label class="qq-field"><span>주름</span>';
                html += `<select onchange="QuickQuote.setField(${r.id}, 'pleat', this.value)">`;
                [['2.0', '2배 주름'], ['1.8', '1.8배 주름'], ['1.5', '1.5배 주름'], ['1.0', '민자 (1배)'], ['panel', '패널']].forEach(([v, lbl]) => {
                    html += `<option value="${v}"${String(r.pleat) === v ? ' selected' : ''}>${lbl}</option>`;
                });
                html += '</select></label>';
                html += '<label class="qq-field"><span>설치기구</span>';
                html += `<select onchange="QuickQuote.setField(${r.id}, 'installType', this.value)">`;
                [['rail', '기본레일'], ['rod35', '커튼봉 35'], ['rod25', '커튼봉 25'], ['panel2', '패널 2줄'], ['panel3', '패널 3줄']].forEach(([v, lbl]) => {
                    html += `<option value="${v}"${r.installType === v ? ' selected' : ''}>${lbl}</option>`;
                });
                html += '</select></label>';
            }
            html += '</div>';

            if (!blind) {
                html += '<div class="qq-opts">';
                if (r.pleat !== 'panel' && c.curPok > 0) {
                    html += '<div class="qq-pok-ctrl">';
                    html += `<span class="qq-pok-lbl">폭 수</span>`;
                    html += `<button type="button" class="qq-pok-btn" aria-label="폭 수 1 줄이기" onclick="QuickQuote.stepPok(${r.id}, -1)">−</button>`;
                    html += `<strong class="qq-pok-val">${c.curPok}폭</strong>`;
                    html += `<button type="button" class="qq-pok-btn" aria-label="폭 수 1 늘리기" onclick="QuickQuote.stepPok(${r.id}, 1)">+</button>`;
                    if (r.handPok) html += `<button type="button" class="qq-pok-auto" onclick="QuickQuote.resetPok(${r.id})">자동(${c.autoPok}폭)</button>`;
                    html += '</div>';
                }
                html += `<label class="qq-chk"><input type="checkbox"${(r.shapeOn || c.shapeLocked) ? ' checked' : ''}${c.shapeLocked ? ' disabled' : ''} onchange="QuickQuote.setField(${r.id}, 'shapeOn', this.checked)"><span>형상기억${c.shapeLocked ? '(기본 포함)' : ''}</span></label>`;
                html += `<label class="qq-chk"><input type="checkbox"${r.leadBand ? ' checked' : ''} onchange="QuickQuote.setField(${r.id}, 'leadBand', this.checked)"><span>리드밴드</span></label>`;
                html += `<label class="qq-chk"><input type="checkbox"${r.hotelFit ? ' checked' : ''} onchange="QuickQuote.setField(${r.id}, 'hotelFit', this.checked)"><span>리담 핏</span></label>`;
                html += '</div>';
            }

            // 496번: 윗줄 최저·메인(중앙값)·최고 / 아랫줄 선택 원단 정확가
            html += '<div class="qq-price-box">';
            if (c.range) {
                html += '<div class="qq-range-row">';
                html += `<span class="qq-range-item"><em>최저</em><b>${fmt(c.range.min)}원</b></span>`;
                html += `<span class="qq-range-item is-main"><em>메인</em><b>${fmt(c.range.mid)}원</b></span>`;
                html += `<span class="qq-range-item"><em>최고</em><b>${fmt(c.range.max)}원</b></span>`;
                html += `<span class="qq-range-cnt">${kindMeta(r.kind).label} ${c.range.count}종 기준</span>`;
                html += '</div>';
            } else {
                html += `<div class="qq-range-row"><span class="qq-range-cnt">${kindMeta(r.kind).label} 등록된 판매가 원단이 없습니다</span></div>`;
            }
            if (c.exact) {
                html += '<div class="qq-exact-row">';
                html += `<span class="qq-exact-name">${esc(c.exact.fabName)} <small>${esc(c.exact.qtyText)}</small></span>`;
                html += `<strong class="qq-exact-val font-serif-kr">${fmt(c.exact.subtotal)}원</strong>`;
                html += '</div>';
            } else {
                html += `<div class="qq-exact-row is-empty"><span class="qq-qty">${esc(c.qtyText || '위에서 원단을 고르면 정확한 금액이 나옵니다')}</span></div>`;
            }
            html += '</div></div>';
        });
        html += '</div>';

        html += '<aside class="qq-summary">';
        html += '<h2 class="font-serif-kr">간편 견적 합계</h2>';
        html += `<div class="qq-sum-line"><span>품목 수</span><span>${st.rows.length}건</span></div>`;
        html += '<div class="qq-sum-inputs">';
        html += `<label><span>시공 · 출장비</span><input type="number" min="0" step="5000" inputmode="numeric" value="${esc(st.installFee)}" onchange="QuickQuote.setGlobal('installFee', this.value)"></label>`;
        html += '<label><span>부가세</span><select onchange="QuickQuote.setGlobal(\'vatOption\', this.value)">';
        html += `<option value="consumer"${st.vatOption === 'consumer' ? ' selected' : ''}>일반 판매가</option>`;
        html += `<option value="business"${st.vatOption === 'business' ? ' selected' : ''}>세금계산서 (+10%)</option>`;
        html += '</select></label></div>';

        html += '<div class="qq-sum-band">';
        html += `<div class="qq-sum-line"><span>최저 예상 합계</span><strong>${fmt(totMin.finalPrice)}원</strong></div>`;
        html += `<div class="qq-sum-line is-main"><span>메인 예상 합계 (중앙값)</span><strong>${fmt(totMid.finalPrice)}원</strong></div>`;
        html += `<div class="qq-sum-line"><span>최고 예상 합계</span><strong>${fmt(totMax.finalPrice)}원</strong></div>`;
        html += '</div>';

        if (pickedCount > 0) {
            html += `<div class="qq-sum-total"><span>선택 원단 기준 합계${pickedCount < st.rows.length ? ' (미선택은 메인)' : ''}</span><strong class="font-serif-kr">${fmt(totPick.finalPrice)}<small>원</small></strong></div>`;
        } else {
            html += `<div class="qq-sum-total"><span>예상 최종 금액 (메인 기준)</span><strong class="font-serif-kr">${fmt(totMid.finalPrice)}<small>원</small></strong></div>`;
        }
        html += '<button type="button" class="qq-copy-btn" onclick="QuickQuote.copyText()">견적 요약 복사</button>';
        if (st.toast) html += `<p class="qq-toast">${esc(st.toast)}</p>`;
        html += '</aside>';
        html += '</div></div>';

        rootEl.innerHTML = html;
    }

    function open() {
        ensureState();
        render();
    }

    function addRow() {
        ensureState().rows.push(makeRow({ name: '공간 ' + (state.rows.length + 1), kind: 'drape', width: 240, height: 235 }));
        state.toast = '';
        render();
    }

    function dupRow(id) {
        const st = ensureState();
        const i = st.rows.findIndex(r => r.id === id);
        if (i < 0) return;
        const src = st.rows[i];
        st.rows.splice(i + 1, 0, makeRow({ ...src, name: src.name + ' (복사)' }));
        st.toast = '';
        render();
    }

    function delRow(id) {
        const st = ensureState();
        if (st.rows.length <= 1) return;
        st.rows = st.rows.filter(r => r.id !== id);
        st.toast = '';
        render();
    }

    function stepPok(id, delta) {
        const st = ensureState();
        const row = st.rows.find(r => r.id === id);
        if (!row || isBlindKind(row.kind) || row.pleat === 'panel') return;
        const c = calcRow(row);
        const base = c.curPok || c.autoPok || 1;
        row.handPok = Math.max(1, Math.min(30, base + (Number(delta) || 0)));
        st.toast = '';
        render();
    }

    function resetPok(id) {
        const st = ensureState();
        const row = st.rows.find(r => r.id === id);
        if (!row) return;
        row.handPok = null;
        st.toast = '';
        render();
    }

    function setField(id, key, val) {
        const st = ensureState();
        const row = st.rows.find(r => r.id === id);
        if (!row) return;
        if (key === 'kind') {
            row.kind = val;
            row.book = '';
            row.fabricId = '';
            row.handPok = null;
            if (isBlindKind(val)) { row.shapeOn = false; row.leadBand = false; row.hotelFit = false; }
        } else if (key === 'book') {
            row.book = val;
            if (row.fabricId && val) {
                const f = fabsByKind(row.kind).find(x => x.id === row.fabricId);
                if (!f || String(f.book || '') !== val) row.fabricId = '';
            }
        } else if (key === 'width' || key === 'height') {
            const n = Number(val);
            if (Number.isFinite(n) && n > 0) {
                row[key] = Math.round(n * 10) / 10;
                if (key === 'width') row.handPok = null;
            }
        } else if (key === 'pleat') {
            row.pleat = val;
            row.handPok = null;
        } else if (key === 'qty') {
            row.qty = Math.max(1, Math.min(8, Math.round(Number(val) || 1)));
        } else if (key === 'shapeOn' || key === 'leadBand' || key === 'hotelFit') {
            row[key] = !!val;
        } else {
            row[key] = val;
        }
        st.toast = '';
        render();
    }

    function setGlobal(key, val) {
        const st = ensureState();
        if (key === 'installFee') {
            const n = Number(val);
            st.installFee = (Number.isFinite(n) && n >= 0) ? Math.round(n) : 0;
        } else if (key === 'vatOption') {
            st.vatOption = val === 'business' ? 'business' : 'consumer';
        }
        st.toast = '';
        render();
    }

    function preset(code) {
        const list = PRESETS[code];
        if (!list) return;
        const st = ensureState();
        st.rows = list.map(x => makeRow(x));
        st.toast = (code === 'p24' ? '24평' : '32평') + ' 표준 치수를 불러왔습니다.';
        render();
    }

    function reset() {
        state = null;
        ensureState();
        render();
    }

    function copyText() {
        const st = ensureState();
        let sumMin = 0, sumMid = 0, sumMax = 0, sumPick = 0, pickedCount = 0;
        const lines = ['[리담 간편 예상 견적]'];
        st.rows.forEach(r => {
            const c = calcRow(r);
            const km = kindMeta(r.kind).label;
            const pokNote = (!isBlindKind(r.kind) && c.curPok > 0) ? ` · ${c.curPok}폭` : '';
            if (c.range) {
                sumMin += c.range.min; sumMid += c.range.mid; sumMax += c.range.max;
                lines.push(`- ${r.name} (${km} · ${r.width}×${r.height}cm${pokNote}): 최저 ${fmt(c.range.min)} / 메인 ${fmt(c.range.mid)} / 최고 ${fmt(c.range.max)}원`);
            }
            if (c.exact) {
                sumPick += c.exact.subtotal; pickedCount++;
                lines.push(`  · 선택 원단(${c.exact.fabName}): ${fmt(c.exact.subtotal)}원`);
            } else if (c.range) {
                sumPick += c.range.mid;
            }
        });
        const fee = Number(st.installFee) || 0;
        const calcTot = sub => (window.Pricing && typeof Pricing.totals === 'function')
            ? Pricing.totals(sub, fee, st.vatOption)
            : { sellingPrice: sub + fee, vatAmount: 0, finalPrice: sub + fee };
        const tMin = calcTot(sumMin), tMid = calcTot(sumMid), tMax = calcTot(sumMax), tPick = calcTot(sumPick);
        const vatNote = tMid.vatAmount > 0 ? ' (부가세 포함)' : '';
        lines.push(`시공·출장비 포함 예상 범위: 최저 ${fmt(tMin.finalPrice)} ~ 메인 ${fmt(tMid.finalPrice)} ~ 최고 ${fmt(tMax.finalPrice)}원${vatNote}`);
        if (pickedCount > 0) lines.push(`선택 원단 기준 예상 합계: ${fmt(tPick.finalPrice)}원${vatNote}`);
        lines.push('※ 실측 후 정확한 현장 치수에 따라 달라질 수 있습니다.');
        const text = lines.join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                st.toast = '간편 견적 요약을 복사했습니다.';
                render();
            }).catch(() => {
                st.toast = '복사에 실패했습니다. 직접 선택해 복사해 주세요.';
                render();
            });
        } else {
            st.toast = '이 기기에서는 자동 복사가 지원되지 않습니다.';
            render();
        }
    }

    root.QuickQuote = { open, addRow, dupRow, delRow, stepPok, resetPok, setField, setGlobal, preset, reset, copyText };
})(typeof window !== 'undefined' ? window : globalThis);
