(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['quick-quote.js']='20261523';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
/* ==========================================================================
   Re.dam 직원 전용 독립 '간편 견적' 도구 (quick-quote.js · 493번 · 결정 #783)
   - 방문 전 전화 · 도면용 빠른 계산 전용.
   - 방 모형(roomModel) · 현재 상담(rooms) · 저장소(RedamStore)와 완전히 분리.
   - 오직 FABRIC_DB · optionPrices() · loadDefaultInstallFee() · Pricing 엔진만 사용.
   ========================================================================== */
(function (root) {
    'use strict';

    const PRESETS = {
        p24: [
            { name: '거실', kind: 'drape', width: 340, height: 235 },
            { name: '거실 속지', kind: 'sheer', width: 340, height: 235 },
            { name: '안방', kind: 'drape', width: 240, height: 235 },
            { name: '작은방', kind: 'blind', width: 180, height: 160 }
        ],
        p32: [
            { name: '거실', kind: 'drape', width: 400, height: 235 },
            { name: '거실 속지', kind: 'sheer', width: 400, height: 235 },
            { name: '안방', kind: 'drape', width: 280, height: 235 },
            { name: '작은방', kind: 'blind', width: 180, height: 160 }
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

    function dbList() {
        return (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB : [];
    }

    function fabsByKind(kind) {
        const db = dbList();
        const cat = kind === 'sheer' ? '속지' : (kind === 'blind' ? '블라인드' : '겉지');
        const hit = db.filter(f => f && (f.categoryType === cat || (cat === '블라인드' && f.calcType === 'hebe')));
        return hit.length ? hit : db;
    }

    function pickDefaultFabId(kind) {
        const list = fabsByKind(kind);
        return list.length ? list[0].id : '';
    }

    function defaultInstallFeeVal() {
        return (typeof loadDefaultInstallFee === 'function') ? loadDefaultInstallFee() : 0;
    }

    function makeRow(init) {
        const kind = (init && init.kind) || 'drape';
        const isBlind = kind === 'blind';
        return {
            id: nextId++,
            name: (init && init.name) || '공간 ' + nextId,
            kind: kind,
            fabricId: (init && init.fabricId) || pickDefaultFabId(kind),
            width: Number(init && init.width) || (isBlind ? 180 : 340),
            height: Number(init && init.height) || (isBlind ? 160 : 235),
            pleat: (init && init.pleat) || (kind === 'sheer' ? '2.0' : '2.0'),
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

    function calcRow(row) {
        if (!window.Pricing || typeof Pricing.priceItem !== 'function') {
            return { subtotal: 0, qtyText: '계산기 준비 안 됨', fabName: '' };
        }
        const fab = Pricing.pickFabric(dbList(), row.fabricId) || fabsByKind(row.kind)[0] || null;
        if (!fab) return { subtotal: 0, qtyText: '원단 없음', fabName: '' };
        const rates = (typeof optionPrices === 'function') ? optionPrices() : null;
        const hwKey = row.installType || 'rail';
        const hwPrice = (rates && rates.rail && typeof rates.rail[hwKey] === 'number') ? rates.rail[hwKey] : undefined;
        const isPanel = row.pleat === 'panel';
        const isBlind = row.kind === 'blind' || fab.calcType === 'hebe';
        const w = Math.max(1, Number(row.width) || 0);
        const h = Math.max(1, Number(row.height) || 0);
        const item = {
            fabricId: fab.id,
            width: w,
            height: h,
            pleat: isPanel ? 'panel' : (parseFloat(row.pleat) || 2.0),
            pleatType: isPanel ? '패널' : '',
            installType: hwKey,
            floorGap: 0,
            hotelFit: !isBlind && !!row.hotelFit,
            leadBand: !isBlind && !!row.leadBand,
            shapeFee: (!isBlind && row.shapeOn) ? 1 : 0,
            hwPrice: hwPrice,
            rates: rates,
            label: row.name
        };
        if (isBlind && row.qty > 1) {
            const eachW = Math.round((w / row.qty) * 10) / 10;
            item.panes = [{ w: eachW, h: h, hand: Pricing.PANE_HAND_DEFAULT || 'R', qty: row.qty }];
        }
        const pr = Pricing.priceItem(item, fab);
        return {
            subtotal: pr.curtainSubtotal || 0,
            qtyText: pr.qtyText || '',
            fabName: pr.fabName || fab.name || '',
            shapeLocked: Pricing.shapeLocked(item, dbList())
        };
    }

    function render() {
        const rootEl = document.getElementById('quickQuoteRoot');
        if (!rootEl) return;
        const st = ensureState();
        let sum = 0;
        const calcs = st.rows.map(r => {
            const c = calcRow(r);
            sum += c.subtotal;
            return c;
        });
        const tot = (window.Pricing && typeof Pricing.totals === 'function')
            ? Pricing.totals(sum, Number(st.installFee) || 0, st.vatOption)
            : { sellingPrice: sum + (Number(st.installFee) || 0), vatAmount: 0, finalPrice: sum + (Number(st.installFee) || 0) };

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
            const fabs = fabsByKind(r.kind);
            const isBlind = r.kind === 'blind';
            html += `<div class="qq-card" data-qid="${r.id}">`;
            html += '<div class="qq-card-head">';
            html += `<input type="text" class="qq-name" value="${esc(r.name)}" maxlength="20" aria-label="공간 이름" onchange="QuickQuote.setField(${r.id}, 'name', this.value)">`;
            html += `<select class="qq-kind" aria-label="품목 종류" onchange="QuickQuote.setField(${r.id}, 'kind', this.value)">`;
            html += `<option value="drape"${r.kind === 'drape' ? ' selected' : ''}>겉커튼</option>`;
            html += `<option value="sheer"${r.kind === 'sheer' ? ' selected' : ''}>속커튼</option>`;
            html += `<option value="blind"${r.kind === 'blind' ? ' selected' : ''}>블라인드</option>`;
            html += '</select>';
            html += '<div class="qq-row-acts">';
            html += `<button type="button" class="qq-mini-btn" onclick="QuickQuote.dupRow(${r.id})">복제</button>`;
            html += `<button type="button" class="qq-mini-btn is-del" onclick="QuickQuote.delRow(${r.id})"${st.rows.length <= 1 ? ' disabled' : ''}>삭제</button>`;
            html += '</div></div>';

            html += '<div class="qq-fields">';
            html += '<label class="qq-field is-wide"><span>원단</span>';
            html += `<select onchange="QuickQuote.setField(${r.id}, 'fabricId', this.value)">`;
            fabs.forEach(f => {
                html += `<option value="${esc(f.id)}"${f.id === r.fabricId ? ' selected' : ''}>${esc(f.book ? f.book + ' · ' + f.name : f.name)}</option>`;
            });
            html += '</select></label>';
            html += `<label class="qq-field"><span>가로 (cm)</span><input type="number" min="30" max="2000" step="5" inputmode="numeric" value="${esc(r.width)}" onchange="QuickQuote.setField(${r.id}, 'width', this.value)"></label>`;
            html += `<label class="qq-field"><span>세로 (cm)</span><input type="number" min="30" max="600" step="5" inputmode="numeric" value="${esc(r.height)}" onchange="QuickQuote.setField(${r.id}, 'height', this.value)"></label>`;

            if (isBlind) {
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

            if (!isBlind) {
                html += '<div class="qq-opts">';
                html += `<label class="qq-chk"><input type="checkbox"${(r.shapeOn || c.shapeLocked) ? ' checked' : ''}${c.shapeLocked ? ' disabled' : ''} onchange="QuickQuote.setField(${r.id}, 'shapeOn', this.checked)"><span>형상기억${c.shapeLocked ? '(기본 포함)' : ''}</span></label>`;
                html += `<label class="qq-chk"><input type="checkbox"${r.leadBand ? ' checked' : ''} onchange="QuickQuote.setField(${r.id}, 'leadBand', this.checked)"><span>리드밴드</span></label>`;
                html += `<label class="qq-chk"><input type="checkbox"${r.hotelFit ? ' checked' : ''} onchange="QuickQuote.setField(${r.id}, 'hotelFit', this.checked)"><span>리담 핏</span></label>`;
                html += '</div>';
            }

            html += '<div class="qq-card-foot">';
            html += `<span class="qq-qty">${esc(c.qtyText)}</span>`;
            html += `<strong class="qq-sub font-serif-kr">${fmt(c.subtotal)}원</strong>`;
            html += '</div></div>';
        });
        html += '</div>';

        html += '<aside class="qq-summary">';
        html += '<h2 class="font-serif-kr">간편 견적 합계</h2>';
        html += `<div class="qq-sum-line"><span>품목 합산 (${st.rows.length}건)</span><span>${fmt(sum)}원</span></div>`;
        html += '<div class="qq-sum-inputs">';
        html += `<label><span>시공 · 출장비</span><input type="number" min="0" step="5000" inputmode="numeric" value="${esc(st.installFee)}" onchange="QuickQuote.setGlobal('installFee', this.value)"></label>`;
        html += '<label><span>부가세</span><select onchange="QuickQuote.setGlobal(\'vatOption\', this.value)">';
        html += `<option value="consumer"${st.vatOption === 'consumer' ? ' selected' : ''}>일반 판매가</option>`;
        html += `<option value="business"${st.vatOption === 'business' ? ' selected' : ''}>세금계산서 (+10%)</option>`;
        html += '</select></label></div>';
        html += `<div class="qq-sum-line"><span>판매가 (시공비 포함)</span><span>${fmt(tot.sellingPrice)}원</span></div>`;
        if (tot.vatAmount > 0) {
            html += `<div class="qq-sum-line"><span>부가세 (VAT)</span><span>${fmt(tot.vatAmount)}원</span></div>`;
        }
        html += `<div class="qq-sum-total"><span>예상 최종 금액</span><strong class="font-serif-kr">${fmt(tot.finalPrice)}<small>원</small></strong></div>`;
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

    function setField(id, key, val) {
        const st = ensureState();
        const row = st.rows.find(r => r.id === id);
        if (!row) return;
        if (key === 'kind') {
            row.kind = val;
            row.fabricId = pickDefaultFabId(val);
            if (val === 'blind') { row.shapeOn = false; row.leadBand = false; row.hotelFit = false; }
        } else if (key === 'width' || key === 'height') {
            const n = Number(val);
            if (Number.isFinite(n) && n > 0) row[key] = Math.round(n * 10) / 10;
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
        let sum = 0;
        const lines = ['[리담 간편 예상 견적]'];
        st.rows.forEach(r => {
            const c = calcRow(r);
            sum += c.subtotal;
            const kindLabel = r.kind === 'sheer' ? '속커튼' : (r.kind === 'blind' ? '블라인드' : '겉커튼');
            lines.push(`- ${r.name} (${kindLabel} · ${r.width}×${r.height}cm): ${fmt(c.subtotal)}원`);
        });
        const tot = (window.Pricing && typeof Pricing.totals === 'function')
            ? Pricing.totals(sum, Number(st.installFee) || 0, st.vatOption)
            : { sellingPrice: sum + (Number(st.installFee) || 0), vatAmount: 0, finalPrice: sum + (Number(st.installFee) || 0) };
        lines.push(`시공·출장비 포함 예상 합계: ${fmt(tot.finalPrice)}원${tot.vatAmount > 0 ? ' (부가세 포함)' : ''}`);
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

    root.QuickQuote = { open, addRow, dupRow, delRow, setField, setGlobal, preset, reset, copyText };
})(typeof window !== 'undefined' ? window : globalThis);
