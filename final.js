(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['final.js']='20261500';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// final.js — 고객 화면 최종 제안: 도록(76번)·조각보·쇼룸 시트·종이 쪽 넘기기·크게 보기 (130-4③에서 concierge.js에서 떼어 냄). concierge.js·fabric-pick.js 다음에 읽힘

(function() {
    const cz = window.conciergeCore;      // concierge.js와 잇는 다리 (130-4)
    const { state, syncToV1MasterRooms, fabricFillStyle, COMP_NAMES, roomPart, roomSize, roomComp, colorFillOf } = cz;
    let finalPage = 0, finalCardCount = 0, finalHouseCount = 0, finalNightAt = -1, finalZoom = false;      // 최종 제안의 쪽 넘기기·크게 보기(39번). cardCount = 견적서 앞 쪽 수(우리 집 색 포함)

    // ---- 최종 제안 통합 에디토리얼 도록 (76번, 시안: 중심화면_최종제안_비교시안.html 탭 2) ----
    //  1) 도입부: 태블릿 세로 100dvh 독점 + Re.dam 로고 + 16:10 액자 비례 미니멀 조각보(창 면적 비례, 순수 단색, 글자·스티커 없음)
    //  2) 공간의 색과 빛: 0.5px 초세선 색 분포 지도 + 집 전체 총평 (중복 가로 막대 6개 제거)
    //  3) 공간별 완결형 쇼룸 시트: 좌측(26% 공간명·빛 방향·창 크기·구성 방식) + 우측(74% 창가 입면 색띠 + 공간 진단 + 겹침 스와치 + 원단 이유)
    //  4) 견적서: 0.5px 초세선 호텔 인보이스 표 + 시공비 + 합계 + 안내 + 마무리 시
    // 134번: 조각보 — 구도와 색을 따로 (시안 133_고른것_표시와_조각보_시안_v5.html 2·3부)
    //  구도: 상담마다 정해진 번호(79번)로 16×10 종이를 무작위로 나눔(정사각 자르기 40%, 칸은 여섯부터, 가장 짧은 변 = 표지 높이 8%)
    //  색: 그 집에서 잰 색을 비율대로 칸에 칠함(78·121번 면적, 113번 묶기, 색 여덟까지, 한 색 40%까지, 비슷한 색은 칸이 붙지 않게)
    //  꿰매 넣기: 공간 순서대로(벽·바닥 → 원단) 하나씩 더해 간 과정을 매번 똑같이 다시 밟음 → 놓인 칸은 자리를 지키고 새 색만 칸을 받음
    //  돌려주는 것: { cells: [{ x, y, w, h, hex }] } (16×10 좌표) · 색이 하나도 없으면 null. 화면(중심 화면·표지)과 저장 이미지(80번)가 같이 씀
    const JOGAK_DE = 3, JOGAK_MAX = 8, JOGAK_SHARE = 0.4, JOGAK_NEAR = 8;      // 묶기 잣대(113번) · 색 상한 · 한 색 상한 · 붙이지 않을 비슷한 색
    const JG_W = 16, JG_H = 10, JG_MIN = 0.8, JG_START = 6;
    function jogakRooms(data) {
        // 공간 목록: 고객 화면 공간(state.roomsCart) 순서. 없으면(직원 화면만 쓴 상담) 견적 공간에서
        const typeWeightOf = name => {
            const n = String(name || '').trim();
            if (/^거실\s*1?$|^거실$/.test(n)) return 1.45;
            if (/거실/.test(n)) return 1.15;
            if (/안방|침실/.test(n)) return 1.22;
            if (/방/.test(n)) return 0.95;
            if (/주방|다이닝|서재|알파/.test(n)) return 0.80;
            if (/드레스|베란다|발코니|다용도/.test(n)) return 0.62;
            return 0.90;
        };
        const weightOf = (name, raw) => {
            const sz = roomSize(raw) || { w: 240, h: 235 };
            const rawArea = Math.max(1200, (Number(sz.w) || 240) * (Number(sz.h) || 235));
            return 1000 * typeWeightOf(name) * Math.max(0.48, Math.min(1.80, Math.pow(rawArea / 55000, 0.62)));
        };
        const fabOf = (fabricId, colorName, fill) => colorFillOf(fabricId, colorName) || fill || '#d9cdbb';
        const cart = (state.roomsCart || []);
        const src = cart.length ? cart.map(r => ({
            name: r.name, raw: r,
            fabs: (r.isConfigured ? (r.curtains || []) : []).filter(c => c.fabricId).map(c => ({ kind: c.presetType, hex: fabOf(c.fabricId, c.colorName) }))
        })) : ((data && data.rooms) || []).map(rm => ({
            name: rm.name, raw: rm.raw || rm,
            fabs: (rm.items || []).map(i => ({ kind: (i.kindKey === 'drape' || i.kind === '겉지' || i.kind === '겉커튼') ? 'drape' : (i.kindKey === 'sheer' || i.kind === '속지' || i.kind === '속커튼') ? 'sheer' : 'other', hex: fabOf(i.fabricId, i.colorName, i.fill) }))
        }));
        return src.map(s => {
            const wallP = roomPart(s.raw, 'wall'), floorP = roomPart(s.raw, 'floor');
            return { W: weightOf(s.name, s.raw), wall: wallP && wallP.hex, floor: floorP && floorP.hex, fabs: s.fabs };
        }).filter(r => r.wall || r.floor || r.fabs.length);
    }
    // 색과 비율 (78·121·113번 + 134번 한 색 40%)
    function jogakColors(rooms) {
        const RC = window.RoomColor;
        const normHex = h => String(h || '').trim().toLowerCase();
        const labOf = hex => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''); return m ? RC.rgbToLab(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)) : null; };
        const m = new Map();
        const add = (key, hex, a, rate, g) => { const c = m.get(key); if (!c) m.set(key, { keys: [key], hex, area: Math.round(a), g }); else c.area += Math.round(a * rate); };
        rooms.forEach(r => {
            // 121번: 벽·바닥이 원단보다 넓음. 여러 공간이 같은 색이면 쌓임
            if (r.wall) add('wall__' + normHex(r.wall), r.wall, r.W * 0.62, 0.50, 's');
            if (r.floor) add('floor__' + normHex(r.floor), r.floor, r.W * 0.46, 0.48, 's');
            const sheer = r.fabs.find(f => f.kind === 'sheer'), drape = r.fabs.find(f => f.kind === 'drape');
            if (r.fabs.length >= 2 && sheer && drape) {
                add('fab__' + normHex(sheer.hex), sheer.hex, r.W * 0.32, 0.45, 'x');      // 속지는 자주 쳐 두어 크게
                add('fab__' + normHex(drape.hex), drape.hex, r.W * 0.18, 0.45, 'x');      // 겉지는 걷어 두는 때가 많아 작게
            } else if (r.fabs.length) add('fab__' + normHex(r.fabs[0].hex), r.fabs[0].hex, r.W * 0.40, 0.45, 'x');
        });
        const ns = [...m.values()].map(n => ({ ...n, lab: labOf(n.hex) })).filter(n => n.lab);
        // 113번: 눈으로 같은 색(ΔE2000 3 이하)은 묶음. 벽·바닥끼리, 원단끼리 먼저. 그래도 많으면 가장 가까운 둘부터 합쳐 여덟 이하로
        const closest = (same, lim) => {
            let b = null;
            for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
                if (same && ns[i].g !== ns[j].g) continue;
                const d = techDE2000(ns[i].lab, ns[j].lab);
                if (d <= lim && (!b || d < b.d)) b = { i, j, d };
            }
            return b;
        };
        const join = p => {
            const x = ns[p.i], y = ns[p.j], t = (x.area + y.area) || 1;
            x.lab = { L: (x.lab.L * x.area + y.lab.L * y.area) / t, a: (x.lab.a * x.area + y.lab.a * y.area) / t, b: (x.lab.b * x.area + y.lab.b * y.area) / t };
            x.hex = RC.labToHex(x.lab.L, x.lab.a, x.lab.b); x.area = t; x.keys = x.keys.concat(y.keys);
            ns.splice(p.j, 1);
        };
        let p;
        while ((p = closest(true, JOGAK_DE))) join(p);
        while (ns.length > JOGAK_MAX && (p = closest(true, Infinity) || closest(false, Infinity))) join(p);
        // 한 색은 표지의 40%까지: 넘는 몫은 나머지 색에 비율대로 나눔 (흰 벽·흰 속지 집에서 흰색이 한 덩어리가 되지 않게)
        const tot = ns.reduce((s, n) => s + n.area, 0) || 1;
        ns.forEach(n => { n.share = n.area / tot; });
        if (ns.length > 1) for (let it = 0; it < 6; it++) {
            const over = ns.filter(n => n.share > JOGAK_SHARE);
            if (!over.length) break;
            let ex = 0; over.forEach(n => { ex += n.share - JOGAK_SHARE; n.share = JOGAK_SHARE; });
            const rest = ns.filter(n => n.share < JOGAK_SHARE), rs = rest.reduce((s, n) => s + n.share, 0);
            if (!rs) break;
            rest.forEach(n => { n.share += ex * n.share / rs; });
        }
        return ns;
    }
    // 칸 하나를 자름: 길쭉하면 긴 쪽을, 비슷하면 무작위. 40%는 정사각으로 잘라 냄. 가장 짧은 변 0.8(표지 높이 8%) 아래면 못 자름
    function jogakCut(c, rand, frac) {
        const vert = c.w / c.h > 1.25 ? true : c.h / c.w > 1.25 ? false : rand() < 0.5;      // true = 세로선으로 자름
        const len = vert ? c.w : c.h, other = vert ? c.h : c.w;
        let f;
        if (frac != null) f = frac;
        else { const r = rand(); f = r < 0.4 ? other / len : [0.38, 0.5, 0.62, 0.3, 0.7][Math.floor(rand() * 5)]; if (rand() < 0.5 && r < 0.4) f = 1 - f; }
        f = Math.max(JG_MIN / len, Math.min(1 - JG_MIN / len, f));
        if (len * f < JG_MIN || len * (1 - f) < JG_MIN) return null;
        return vert ? [{ x: c.x, y: c.y, w: c.w * f, h: c.h }, { x: c.x + c.w * f, y: c.y, w: c.w * (1 - f), h: c.h }]
                    : [{ x: c.x, y: c.y, w: c.w, h: c.h * f }, { x: c.x, y: c.y + c.h * f, w: c.w, h: c.h * (1 - f) }];
    }
    function buildJogakbo(data) {
        const RC = window.RoomColor;
        if (!RC || !RC.rgbToLab || !RC.labToHex || typeof techDE2000 !== 'function') return null;
        const rooms = jogakRooms(data);
        if (!rooms.length) return null;
        // 79번: 상담마다 정해진 조각보 번호로 만든 '정해진 순서의 무작위 수'(mulberry32)
        let seedState = (typeof window.getJogakboSeed === 'function' ? window.getJogakboSeed() : 1) >>> 0;
        const rand = () => {
            seedState = (seedState + 0x6D2B79F5) >>> 0;
            let t = seedState;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        // 상담이 걸어온 길: 공간마다 벽·바닥을 잰 때 → 원단을 고른 때
        const steps = [];
        rooms.forEach((r, i) => {
            const before = rooms.slice(0, i);
            if ((r.wall || r.floor) && r.fabs.length) steps.push(before.concat([{ ...r, fabs: [] }]));
            steps.push(rooms.slice(0, i + 1));
        });
        const area = c => c.w * c.h, TOT = JG_W * JG_H;
        const touch = (a, b) => {
            const e = 0.01;
            const v = (Math.abs(a.x + a.w - b.x) < e || Math.abs(b.x + b.w - a.x) < e) && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > e;
            const h = (Math.abs(a.y + a.h - b.y) < e || Math.abs(b.y + b.h - a.y) < e) && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > e;
            return v || h;
        };
        let cells = null, nextId = 1, known = [], cs = [];
        steps.forEach(st => {
            cs = jogakColors(st);
            if (!cs.length) return;
            // 앞 단계 색과 잇기(키가 겹치면 같은 색). 묶여 사라진 색의 칸은 비워 둠 → 옆 색이 이어받음
            const used = new Set();
            cs.forEach(c => { const k = known.filter(o => !used.has(o.id) && o.keys.some(x => c.keys.includes(x))).sort((a, b) => a.id - b.id)[0]; if (k) { c.id = k.id; used.add(k.id); } });
            if (!cells) {
                cells = [{ x: 0, y: 0, w: JG_W, h: JG_H }];
                let guard = 0;
                while (cells.length < JG_START && guard++ < 200) {
                    let r = rand() * TOT, i = 0;
                    for (; i < cells.length; i++) { r -= area(cells[i]); if (r <= 0) break; }
                    i = Math.min(i, cells.length - 1);
                    const parts = jogakCut(cells[i], rand);
                    if (parts) cells.splice(i, 1, ...parts);
                }
            }
            cells.forEach(c => { if (c.col && !used.has(c.col)) c.col = null; });
            const byId = id => cs.find(c => c.id === id);
            const have = id => cells.filter(c => c.col === id).reduce((s, c) => s + area(c), 0) / TOT;
            const near = (cell, c) => cells.some(o => o !== cell && o.col && o.col !== c.id && touch(o, cell) && techDE2000(byId(o.col).lab, c.lab) < JOGAK_NEAR);
            // 새 색: 빈 칸이나 넘치는 색의 칸을 받음 → 맞는 칸이 없으면 칸 하나를 나눠 받음(꿰매 넣기)
            cs.filter(c => !c.id).sort((a, b) => b.share - a.share).forEach(c => {
                c.id = nextId++;
                const T = c.share * TOT;
                const free = cells.filter(x => !x.col);
                const donors = cells.filter(x => x.col && cells.filter(y => y.col === x.col).length > 1 && have(x.col) > byId(x.col).share);
                const pool = free.length ? free : donors;
                let best = null;
                pool.forEach(x => { const s = Math.abs(Math.log(area(x) / T)) + (near(x, c) ? 1.2 : 0) + rand() * 0.3; if (!best || s < best.s) best = { x, s }; });
                if (!best || area(best.x) > 1.9 * T) {
                    const over = cells.filter(x => x.col).sort((a, b) => (have(b.col) - byId(b.col).share) - (have(a.col) - byId(a.col).share) || area(b) - area(a));
                    const tgt = (best && area(best.x) > 1.9 * T) ? best.x : (over[0] || cells.slice().sort((a, b) => area(b) - area(a))[0]);
                    const parts = jogakCut(tgt, rand, rand() < 0.5 ? T / area(tgt) : null) || jogakCut(tgt, rand);
                    if (parts) {
                        const i = cells.indexOf(tgt), keep = tgt.col;
                        const pick = Math.abs(area(parts[0]) - T) < Math.abs(area(parts[1]) - T) ? 0 : 1;
                        parts[pick].col = c.id; parts[1 - pick].col = keep;
                        cells.splice(i, 1, ...parts);
                        return;
                    }
                }
                if (best) best.x.col = c.id;
            });
            // 빈 칸: 모자란 색부터 채움(비슷한 색과 붙지 않게)
            cells.filter(x => !x.col).sort((a, b) => area(b) - area(a)).forEach(x => {
                let bc = null;
                cs.forEach(c => { const s = (c.share - have(c.id)) - (near(x, c) ? 0.15 : 0); if (!bc || s > bc.s) bc = { c, s }; });
                x.col = bc.c.id;
            });
            known = cs.map(c => ({ id: c.id, keys: c.keys }));
        });
        if (!cells) return null;
        const hexOf = id => { const c = cs.find(x => x.id === id); return c ? c.hex : '#efe9df'; };
        return { cells: cells.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.h, hex: hexOf(c.col) })) };
    }
    // 화면용 그림(표지·중심 화면): 칸을 % 자리로. 칸 사이 틈은 gap px. newKeys가 있으면 새로 생긴 칸에 is-new(꿰매 넣는 움직임)
    function jogakboHtml(jg, gap, prevKeys) {
        if (!jg) return '<div class="jg-cv is-empty"><i class="jg-cv-dot" aria-hidden="true"></i></div>';
        const g = gap / 2;
        return '<div class="jg-cv" aria-hidden="true">' + jg.cells.map(c => {
            const isNew = prevKeys && !prevKeys.has(jogakKey(c));
            return `<span class="jg-c${isNew ? ' is-new' : ''}" style="left:calc(${c.x / JG_W * 100}% + ${g}px);top:calc(${c.y / JG_H * 100}% + ${g}px);width:calc(${c.w / JG_W * 100}% - ${gap}px);height:calc(${c.h / JG_H * 100}% - ${gap}px);background:${c.hex}"></span>`;
        }).join('') + '</div>';
    }
    const jogakKey = c => [c.x, c.y, c.w, c.h].map(v => v.toFixed(3)).join(',') + c.hex;
    // 중심 화면 왼쪽 위 작은 조각보: 지난번 그림과 비교해 새로 생긴 칸만 서서히 나타남
    let lastMiniKeys = null;
    function jogakboMiniHtml() {
        const jg = buildJogakbo(null);
        const html = jogakboHtml(jg, 3, lastMiniKeys);
        lastMiniKeys = new Set(jg ? jg.cells.map(jogakKey) : []);
        return html;
    }
    function buildJogakboHtml(data) { return jogakboHtml(buildJogakbo(data), 6, null); }

    // 공간별 쇼룸 시트에 들어갈 내용 (80번: 화면과 저장 이미지가 같이 씀)
    //  { rm, name, sz, compLabel, dirTxt, metaLine(값만 한 줄), st(창가 색 띠), paras(① 들은 말 · ② 본 것 · ③ 고른 것, 83번), commentTxt, sets(원단별 ④ 원단 줄), back·front(겹침 스와치: 겉지 뒤·속지 앞, 한 장이면 null), night }
    const COMP_SAY = { double: '속커튼과 겉커튼', sheer_only: '속커튼', drape_only: '겉커튼', blind_only: '블라인드' };
    const finKindSay = k => (typeof ticketKindSay === 'function' ? ticketKindSay(k) : k);      // 279번: 보이는 글자만 속커튼·겉커튼 (it.kind 값은 그대로)      // 83번 문장표 1장
    function showroomRowsOf(data) {
        const whyInfo = (typeof whySetsOf === 'function') ? whySetsOf(data) : { rooms: [] };
        const allSp = (typeof houseSpacesOf === 'function') ? houseSpacesOf(data) : [];
        const traitSeen = new Set();      // 206번: 같은 원단·색의 성격 한 줄은 처음 나오는 공간에만
        // 345번(결정 #540): 공간 한 장의 원단 줄(fabs)에 쓰는 것 — '색과 빛' 원단 줄(이유가 빈 원단에만 씀) · 이미 나온 원단 · 이미 나온 안내 · 원단 순서(속커튼 → 겉커튼 → 그 밖, '색과 빛' 줄과 같은 순서)
        const roomLines = (typeof houseShows === 'function' && houseShows(data) && typeof houseRoomLines === 'function') ? houseRoomLines(allSp) : [];
        const fabSeen = new Set(), noteSeen = new Set();
        const kindOrd = it => (it.kindKey === 'sheer' || it.kind === '속지') ? 0 : ((it.kindKey === 'drape' || it.kind === '겉지') ? 1 : 2);
        return (data.rooms || []).filter(r => r.items && r.items.length).map(rm => {
            const R = (whyInfo.rooms || []).find(x => x.name === rm.name) || null;
            const s = allSp.find(x => x.name === rm.name) || null;
            const cartRoom = state.roomsCart.find(r => r.name === rm.name);
            const raw = cartRoom || rm.raw || rm || {};
            const sz = roomSize(raw), comp = roomComp(raw);
            const dirTxt = (R && R.dirText) || (raw.windowDir ? windowDirText(windowDirOf(raw.windowDir)) : '');
            const st = (s && typeof houseStripOf === 'function') ? houseStripOf(s, raw) : null;
            const seenLines = (s && typeof houseDiagnosis === 'function') ? houseDiagnosis(s, raw, R ? R.sameAs : '') : [];
            const paraParts = [{ k: 'heard', t: R ? R.heard : '' }, { k: 'seen', t: seenLines.join(' ') }, { k: 'chose', t: (R && R.chose) ? R.chose.join(' ') : '' }].filter(p => p.t);      // 132번: 단락마다 글자 크기가 달라 종류를 같이 넘김
            const paras = paraParts.map(p => p.t);      // 네 칸 단락 ①②③ (83번)
            const metaLine = [dirTxt ? dirTxt + '향' : '', sz ? `${sz.w} × ${sz.h}cm` : '', COMP_SAY[comp] || ''].filter(Boolean).join(' · ');      // 288번: 단위(중심 화면 '240 × 210cm'와 같게)
            const sets0 = (R && R.sets && R.sets.length) ? R.sets : (rm.items || []).map(it => ({
                it, hex: it.fill || '', lines: it.reason ? [it.reason] : [], note: ''
            }));
            // 206번: 사장님이 적은 원단의 성격 한 줄을 설명 끝에. 원본(R.sets)은 건드리지 않고 복사본에 붙임(다시 그릴 때 두 번 붙지 않게)
            const sets = sets0.map(st => {
                const tr = (st.it && st.it.fabricId && typeof fabricTraitOf === 'function') ? fabricTraitOf(st.it.fabricId) : '';
                const key = st.it ? st.it.fabricId + '__' + (st.it.colorName || '') : '';
                if (!tr || traitSeen.has(key)) return st;
                traitSeen.add(key);
                return Object.assign({}, st, { lines: (st.lines || []).concat([tr]) });
            });
            let back = null, front = null;
            if (sets.length >= 2) {
                // 78번: 방 안에서 사람이 체감하는 느낌(겉지가 바깥 틀, 속지가 안쪽 주인공)에 맞춰 겉지를 뒤, 속지를 앞에 배치
                back = sets.find(x => x.it.kindKey === 'drape' || x.it.kind === '겉지') || sets[0];
                front = sets.find(x => x !== back && (x.it.kindKey === 'sheer' || x.it.kind === '속지')) || sets.find(x => x !== back) || sets[1];
            }
            // 345번(결정 #540): 공간 한 장의 원단 줄 fabs = [{ it, lines, note }] — 문장은 새로 쓰지 않고 고르기만. 화면(renderFinalEditorial)이 쓰고 종이도 이것을 쓰면 같은 글이 됨
            //  이유(lines)는 위 sets의 것 그대로. 비어 있으면 '색과 빛' 줄(houseRoomLines)의 그 원단 줄을 넣되, 그 원단 · 색을 앞 공간에서 아직 설명한 적이 없을 때만(이미 설명한 원단이 되풀이되는 공간은 이름만)
            //  안내(note)는 같은 원단 · 색의 같은 문장이면 처음 한 번만(206번 traitSeen과 같은 방식)
            const ln = roomLines.find(x => x.name === rm.name);
            const fabs = sets.map((x, i) => ({ x, i })).sort((a, b) => kindOrd(a.x.it) - kindOrd(b.x.it) || a.i - b.i).map(({ x }) => {
                const it = x.it, key = it.fabricId ? it.fabricId + '__' + (it.colorName || '') : '';
                let lines = x.lines || [];
                if (!lines.length && ln && !(key && fabSeen.has(key))) {
                    const q = ln.parts.find(p => p.k === it.kind && p.fabricId === it.fabricId && p.colorName === it.colorName);
                    if (q) lines = [q.text];
                }
                if (key && lines.length) fabSeen.add(key);      // 이유를 한 번이라도 적은 원단 · 색
                let note = x.note || '';
                if (note && key) {
                    note = String(note).split('\n').filter(Boolean).filter(ln => {
                        const nk = key + '|' + ln;
                        if (noteSeen.has(nk)) return false;
                        noteSeen.add(nk); return true;
                    }).join('\n');
                }
                return { it, lines, note };
            });
            return { rm, name: rm.name, sz, compLabel: COMP_NAMES[comp] || '', dirTxt, metaLine, st, paras, paraParts, commentTxt: paras.join(' '),
                sets, back, front, night: !!(R && R.night && typeof SHEER_NIGHT_NOTE === 'string'), fabs, space: s };      // 345번: fabs · space(그 공간의 벽 · 바닥 · 원단 색 — 창가 그림용, 없으면 null)
        });
    }

    // 144번: 위아래로 넘길 때 목차가 지금 보는 구획을 따라감 (화면 위에서 1/3 선을 지난 마지막 구획). 표지에서는 표시 없음, 맨 아래면 마지막 구획
    function bindFinalNavSpy(box) {
        const stage = box.closest('.fin-stage');
        const btns = Array.from(box.querySelectorAll('.fin-ed-nav button[data-sec]'));
        if (!stage || !btns.length) return;
        if (stage.__navSpy) stage.removeEventListener('scroll', stage.__navSpy);      // 다시 그릴 때 예전 것을 떼어 냄
        let queued = false;
        const update = () => {
            queued = false;
            const line = stage.getBoundingClientRect().top + stage.clientHeight / 3;
            let cur = -1;
            btns.forEach((b, i) => { const sec = document.getElementById(b.dataset.sec); if (sec && sec.getBoundingClientRect().top <= line) cur = i; });
            if (cur >= 0 && stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 4) cur = btns.length - 1;
            btns.forEach((b, i) => { const on = i === cur; if (b.classList.contains('is-here') !== on) b.classList.toggle('is-here', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
        };
        stage.__navSpy = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
        stage.addEventListener('scroll', stage.__navSpy, { passive: true });
        update();
    }

    function renderFinalEditorial() {
        const box = document.getElementById('finEditorial');
        if (!box || typeof ticketData !== 'function') return;
        syncToV1MasterRooms();
        const data = ticketData();
        const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
        const showHouse = (typeof houseShows === 'function') && houseShows(data);
        const allSp = (typeof houseSpacesOf === 'function') ? houseSpacesOf(data) : [];
        const sp = showHouse ? allSp : [];
        const configuredRooms = (data.rooms || []).filter(r => r.items && r.items.length);

        let h = '<div class="fin-ed-bar">';
        h += '<button type="button" class="fin-ed-back" onclick="window.concierge.goToSpaceCanvas()">← 공간 추가·수정</button>';
        h += '<nav class="fin-ed-nav" aria-label="제안서 목차">';
        // 345·397번(결정 #540·#647): 공간 제안 → 밤에는 이렇게 보입니다 → 견적서 순서
        const night = (typeof houseNightOf === 'function') ? houseNightOf(data) : null;      // 131번
        if (configuredRooms.length) h += '<button type="button" data-sec="finSecWhy" onclick="window.concierge.scrollFinalSec(\'finSecWhy\')">공간 제안</button>';
        if (night) h += '<button type="button" data-sec="finSecNight" onclick="window.concierge.scrollFinalSec(\'finSecNight\')">밤에는 이렇게 보입니다</button>';
        h += '<button type="button" data-sec="finSecEst" onclick="window.concierge.scrollFinalSec(\'finSecEst\')">견적서</button>';
        // 334번: 막대의 [시공 날짜] · [계약]은 뺌 — 견적서 끝 [계약하기 →] 흐름(333번)이 금액 · 동의 · 시공 가능일을 한 줄로 맡음
        h += '<button type="button" class="is-save" onclick="window.concierge.saveQuote()">견적서 저장</button>';
        h += '</nav></div>';

        h += '<article class="fin-ed-doc jg-doc">';

        // [표지] 16:10 조각보(79번) + 아래에 "빛을, / 다시 담습니다"(명조) · 로고 (132번) — 142번: 소개 문구 빼고 그림 아래 오른쪽 한 줄
        //  로고는 S펜으로 톡(PC는 마우스로 1초) 누르면 직원 화면 PIN 창(data-staff-hold)이라 자리만 아래로 옮김
        h += '<section class="jg-cover-sec">';
        h += `<div class="jg-canvas-wrap"><div class="jg-canvas">${buildJogakboHtml(data)}</div></div>`;
        // 457번(결정 #750): 그림 아래 설명 줄(142번 B-5)은 뺌
        h += '<footer class="jg-cover-foot"><div><div class="jg-cover-poem font-serif-kr">빛을,<br>다시 담습니다</div></div>';
        h += '<div class="fin-ed-logo font-serif-kr" data-staff-hold>' + redamLogoSVG() + '</div></footer>';
        h += '</section>';

        // 345번(결정 #540): '공간의 색과 빛' 구획(finSecHouse)은 없앰 — 방 그림 · 총평 · 잰 값 한 줄은 아래 '공간 제안'의 공간 한 장으로 옮김

        // [공간 제안] 345번(결정 #540 · 문서 #769): '공간의 색과 빛'과 합쳐 공간마다 한 장 — 같은 것은 한 번만 말함
        //  제목 → 집 전체 총평 한 문단 → 공간마다 [왼쪽 방 그림 + 그림 아래 '본 것' 한 줄 | 오른쪽 이름 · 메타 · 들은 말 · 고른 것] + 원단 줄(견본 색 · 종류 · 이름 · 이유 · 안내) → 잰 값 한 줄
        //  들은 말이 있는 공간은 원단 줄을 두 칸 아래에 나란히, 없는 공간(앞 공간과 같은 이유 · 블라인드 한 장 …)은 오른쪽 칸에 쌓음(is-short) — 되풀이되는 공간이 저절로 작아짐
        //  원단 줄에 무엇을 넣는지는 showroomRowsOf의 fabs(문장은 새로 쓰지 않고 고르기만)
        if (configuredRooms.length) {
            const brief = (showHouse && typeof houseBrief === 'function') ? houseBrief(sp) : [];
            h += '<section class="jg-showrooms" id="finSecWhy">';
            h += '<div class="jg-sec-head"><h2 class="jg-sec-ttl font-serif-kr">공간 제안</h2></div>';      // 148번: 구획 제목(40) 아래 공간 이름(28)
            if (brief.length) h += `<p class="jg-one-lead font-serif-kr">${esc(brief.join(' '))}</p>`;      // 총평(148번 문장 그대로) — 제목 바로 아래 한 문단
            showroomRowsOf(data).forEach(row => {
                const { rm, metaLine, paraParts, night, fabs } = row;
                const para = k => (paraParts.find(p => p.k === k) || {}).t || '';
                const heard = para('heard'), seen = para('seen'), chose = para('chose');
                const s = row.space || { name: rm.name, wall: null, floor: null, fabs: [] };      // 색을 모르는 공간은 무채색 창가 그림(색을 지어내지 않음)
                const fabsHtml = fabs.map(f => {
                    const it = f.it, hideKind = it.kind === '블라인드' && String(it.name).includes('블라인드');
                    return '<div class="jg-one-fab">'
                        + `<i class="jg-one-chip" style="${fabricFillStyle(it.fabricId, it.colorName)}"></i><div>`
                        + (hideKind ? '' : `<div class="jg-fab-k"><span>${esc(finKindSay(it.kind))}</span></div>`)      // 132번: 색 코드는 뺌
                        + `<h4 class="jg-fab-title font-serif-kr">${esc(it.name)}</h4>`
                        + (f.lines.length ? `<p class="jg-fab-desc">${esc(f.lines.join(' '))}</p>` : '')
                        + (f.note ? String(f.note).split('\n').filter(Boolean).map(n => `<p class="jg-fab-note">${esc(n)}</p>`).join('') : '')      // 395번(결정 #649): 포인트 원단 최대 2줄
                        + '</div></div>';
                }).join('');
                const short = !heard;
                const nightHtml = night ? `<p class="jg-fab-note jg-night-note">${esc(SHEER_NIGHT_NOTE)}</p>` : '';
                const fabBox = (fabsHtml || nightHtml) ? `<div class="jg-one-fabs${short ? ' is-stack' : ''}">${fabsHtml}${nightHtml}</div>` : '';
                h += `<div class="jg-one-room${short ? ' is-short' : ''}">`;
                // 방 그림(16:9 칸): 먼저 창가 그림(ticket.js houseSceneSvg) → 그려지면 그 방 그림으로 바뀜(아래 roomStills, 269번). 그림 아래 한 줄 = 본 것
                h += `<figure class="jg-one-fig"><div class="jg-one-pic" data-still-room="${esc(rm.name)}">${typeof houseSceneSvg === 'function' ? houseSceneSvg(s, 960, 540) : ''}</div>${seen ? `<figcaption>${esc(seen)}</figcaption>` : ''}</figure>`;
                h += '<div class="jg-one-say">';
                h += `<h3 class="jg-sr-name font-serif-kr">${esc(rm.name)}</h3>`;
                if (metaLine) h += `<div class="jg-sr-meta is-line">${esc(metaLine)}</div>`;      // 83번: 이름표 없이 값만 한 줄
                if (heard) h += `<p class="jg-one-heard font-serif-kr">${esc(heard)}</p>`;
                if (chose) h += `<p class="jg-one-chose">${esc(chose)}</p>`;
                if (short) h += fabBox;
                h += '</div>';
                if (!short) h += fabBox;
                h += '</div>';
            });
            if (showHouse && sp.some(s => s.wall && s.floor) && typeof HOUSE_MEASURED_NOTE === 'string') h += `<p class="jg-one-note">${esc(HOUSE_MEASURED_NOTE)}</p>`;      // 194번(E): 잰 값 한 줄 — 조건 그대로
            h += '</section>';
        }

        // [밤에는 이렇게 보입니다] 397번(결정 #647): 견적서 바로 앞 · 밝은 종이 톤 · 대표 공간 입체 방 밤 그림 2장(하얀 천장등 vs 추천 색온도 간접조명 · 못 그리면 조각보 fallback)
        if (night) {
            const cv = cells => '<div class="jg-cv">' + cells.map(c => `<span class="jg-c" style="left:calc(${c.x / 16 * 100}% + 1.5px);top:calc(${c.y / 10 * 100}% + 1.5px);width:calc(${c.w / 16 * 100}% - 3px);height:calc(${c.h / 10 * 100}% - 3px);background:${c.hex}"></span>`).join('') + '</div>';
            h += '<section class="fin-night" id="finSecNight">';
            h += `<div class="jg-sec-head fin-night-top"><h2 class="jg-sec-ttl font-serif-kr">밤에는 이렇게 보입니다</h2><span class="fin-night-sub">${esc(night.room)} 기준 · 추천 조명 색온도 <em>${esc(night.k)}K</em></span></div>`;
            h += '<div class="fin-night-pair">' + [['ceil', night.before], ['cove', night.after]].map(([mode, cells], i) => `<figure><div class="fin-night-q" data-night-still="${mode}" data-night-room="${esc(night.room)}" data-night-k="${esc(night.k)}">${cv(cells)}</div><figcaption>${esc(night.caps[i])}</figcaption></figure>`).join('') + '</div>';
            h += '<div class="fin-night-times">' + night.times.map(t => `<div><h3 class="font-serif-kr">${esc(t.t)}</h3><p class="font-serif-kr">${esc(t.p)}</p></div>`).join('') + '</div>';
            if (night.lamp) {      // 443번: 조명 안내 숨김일 때는 카드 · 설명 묶음을 안 그림
            const spec = night.lamp.spec.map(x => x === night.lamp.kTxt ? `<em>${esc(x)}</em>` : esc(x)).join(' · ');
            const lampSvg = '<svg viewBox="0 0 44 64" aria-hidden="true"><path d="M12 10 L32 10 L27 18 L17 18 Z" fill="none" stroke="currentColor" stroke-width="1.2"/><line x1="22" y1="18" x2="22" y2="60" stroke="currentColor" stroke-width="1.2"/><line x1="15" y1="60" x2="29" y2="60" stroke="currentColor" stroke-width="1.2"/><path d="M14 6 L22 1 L30 6" fill="none" stroke="#c7853a" stroke-width="1.2"/></svg>';      // 136·397번: 밝은 종이 위 금빛 선
            const A = night.lamp.alt;
            const lineSvg = '<svg viewBox="0 0 44 64" aria-hidden="true"><rect x="4" y="6" width="36" height="8" fill="none" stroke="currentColor" stroke-width="1.2"/><line x1="7" y1="17" x2="37" y2="17" stroke="#c7853a" stroke-width="1.8"/><path d="M10 21 L6 58 M22 21 L22 58 M34 21 L38 58" stroke="#c7853a" stroke-width="1" opacity=".55"/></svg>';
            const aSpec = A ? A.spec.map(x => x === A.kTxt ? `<em>${esc(x)}</em>` : esc(x)).join(' · ') : '';
            h += `<div class="fin-night-base"><div class="fin-night-cards"><div class="fin-night-card">${lampSvg}<div><div class="font-serif-kr">${esc(night.lamp.title)}</div><div class="fin-night-spec">${spec}</div></div></div>`;
            if (A) h += `<div class="fin-night-card">${lineSvg}<div><div class="font-serif-kr">${esc(A.title)}</div><div class="fin-night-spec">${aSpec}</div><p class="fin-night-say">${esc(A.say)}</p></div></div>`;
            h += '</div>';
            h += `<dl>${night.lamp.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl></div>`;
            }      // 443번: if (night.lamp) 끝
            h += '</section>';
        }

        // [마지막 섹션] 호텔 인보이스 스타일 견적서 (0.5px 초세선, 76·397번)
        h += '<section class="jg-invoice-sec" id="finSecEst">';
        h += '<div class="jg-sec-head" style="margin-bottom:2rem;"><h2 class="jg-sec-ttl font-serif-kr">견적서</h2></div>';
        h += `<div class="fin-est-meta"><span class="font-serif-kr">${esc(data.recipient)}</span><span class="fin-est-date">${esc(String(data.date || '').replace(/\./g, '. '))}${data.validText ? ' · ' + esc(data.validText) : ''}</span></div><div class="fin-est-table">`;
        const estRooms = (data.rooms || []).concat(data.light ? [data.light] : []).concat(data.move ? [data.move] : []);      // 241번: 이전설치는 맨 뒤
        const oneRoom = estRooms.filter(r => r.items && r.items.length).length === 1;      // 143번: 공간 하나면 공간 이름 머리줄 뺌 (이름이 너무 되풀이됨, 합계는 아래에)
        estRooms.forEach(room => {      // 131번: 빛 묶음은 맨 뒤
            h += '<div class="fin-est-space">';
            if (!oneRoom) h += `<div class="fin-est-hd"><span class="fin-est-rname font-serif-kr">${esc(room.name)}</span>${room.sampleOnly || (room.items || []).filter(i => !i.sampleOnly).length === 1 /* 454번: 금액 붙은 품목이 하나뿐이면 소계 안 그림 */ ? '' : `<span class="fin-est-rsum font-serif-kr">${room.total.toLocaleString()}원</span>`}</div>`;
            (room.items || []).forEach(it => {
                h += '<div class="fin-est-line">';
                h += `<div class="fin-est-chip" style="${room.isLight ? `background:${it.fill}` : fabricFillStyle(it.fabricId, it.colorName)}"></div>`;
                h += `<span class="fin-est-k">${esc(finKindSay(it.kind))}</span>`;
                const estSmall = [it.bookSub, it.meta].filter(Boolean).join(' · ');      // 208번 · 223번: 리담 번호가 작은 글씨 맨 앞
                h += `<span class="fin-est-nm font-serif-kr">${esc(it.bookShort || it.bookName || it.name)}${estSmall ? `<small>${esc(estSmall)}</small>` : ''}</span>`;
                h += `<span class="fin-est-sz">${esc(it.size || '')}</span>`;
                h += `<span class="fin-est-pr font-serif-kr">${it.sampleOnly ? (it.sampleBlind ? '샘플 확인 후' : '') : `${it.price.toLocaleString()}원`}</span>`;      // 176번
                h += '</div>';
            });
            h += '</div>';
        });
        // 145번: 견적서 기본 공간 = 공간 3개(각 겉지·속지 두 줄). 모자라면 보이지 않는 빈 묶음으로 자리만 채움
        const blankLine = '<div class="fin-est-line"><div class="fin-est-chip"></div><span class="fin-est-k">겉커튼</span><span class="fin-est-nm font-serif-kr">-</span><span class="fin-est-sz">-</span><span class="fin-est-pr">-</span></div>';
        for (let i = estRooms.length; i < 3; i++) h += `<div class="fin-est-space is-blank" aria-hidden="true"><div class="fin-est-hd"><span class="fin-est-rname font-serif-kr">-</span></div>${blankLine}${blankLine}</div>`;
        h += '</div>';
        h += '<div class="fin-est-foot">';
        // 132번: 손님 화면에서는 입력 칸 대신 글자 "30,000원"(고치는 것은 직원 화면 견적 칸) + 부가세 줄(일반 판매가 "포함" / 세금계산서 10% 금액)
        h += '<div class="fin-est-sums">';
        if (data.install > 0) h += `<div class="fin-est-install"><span>시공비</span><span class="font-serif-kr">${Number(data.install).toLocaleString()}원</span></div>`;
        if (data.vatText) h += `<div class="fin-est-install"><span>${esc(data.vatLabel || '부가세')}</span><span class="font-serif-kr">${esc(data.vatText)}</span></div>`;
        h += '</div>';
        h += `<div class="fin-est-total-row"><span class="fin-est-total-lbl">${esc(data.totalLabel || '합계 금액 (시공비 포함)')}</span><span class="fin-est-total-num font-serif-kr"><span id="finEdTotalNum">${esc(data.total)}</span><small>원</small></span></div>`;
        h += `<div class="fin-est-deposit" id="finEdDeposit"${data.depositText ? '' : ' hidden'}>${esc(data.depositText || '')}</div>`;      // 230번: 계약금 · 잔금
        const infoRows = [
            ['리담의 약속', data.promise],      // 159번
            ['남은 진행 안내', data.nextStep],      // 395번(결정 #647): 방문·실측 후 3단계 진행 안내
            ['안내', data.note],
            ['결제 조건', data.pay],
            ['맞춤 제작 안내', data.custom],
            ['공급자', data.supplier]
        ].filter(([, v]) => v && String(v).trim());
        if (infoRows.length) {
            h += '<dl class="fin-est-dl">' + infoRows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(String(v).trim()).replace(/\r?\n/g, '<br>')}</dd>`).join('') + '</dl>';
        }
        // 333번(문서 #741): 견적서 끝 — 계약 흐름 한 줄(금액 → 안내 · 동의 → 시공 가능일 → 끝) · 견적만 보내기(금액 → 끝). 서버를 이은 탭에서만
        if (window.redamFlow && window.redamFlow.ready() && estRooms.length) h += finBookHtml();      // 442번: 계약이 끝났으면 '계약됨 · 시공 날짜' 한 줄
        h += '</div></section>';

        // 397번(결정 #647): 밤 제안은 견적서 앞으로 옮기고, 어두운 바탕 맺음 장(.fin-ed-closing)은 제거
        // 148번: 맺음 아래 "카톡 글 복사" 줄과 그 위 선을 뺌 (저장 이미지가 메인)
        h += '</article>';

        box.innerHTML = h;
        bindFinalNavSpy(box);      // 144번
        roomStills(box);      // 269번
    }
    // 442번(AI 할 일 #302 · 결정 #728): 견적서 끝 단추 — 계약이 끝났으면(상담 결과 '계약') [견적만 보내기] · [계약하기 →] 대신
    //  '계약됨 · 시공 ○월 ○일 …' 한 줄 + 작은 [계약 고치기](금액을 고쳐 계약서를 다시 쓸 때 — 계약 흐름 그대로). 시공 날짜를 아직 안 잡았으면 '계약됨'만
    function finBookHtml() {
        const o = typeof consultOutcome !== 'undefined' ? consultOutcome : null;
        if (!(o && o.result === 'won')) return '<div class="fin-est-book" id="finEdBook"><button type="button" class="cf-link" onclick="window.redamFlow.open(\'quote\')">견적만 보내기</button><button type="button" class="cf-link is-main" onclick="window.redamFlow.open(\'contract\')">계약하기 →</button></div>';
        const p = typeof window.getBookingPick === 'function' ? window.getBookingPick() : null;
        let when = '';
        if (p && p.confirmed && Number.isFinite(p.start)) {
            const d = new Date(p.start), hh = d.getHours(), mm = d.getMinutes();
            when = ` · 시공 ${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일 ${hh < 12 ? '오전' : '오후'} ${hh % 12 || 12}시${mm ? ` ${mm}분` : ''}`;
        }
        return `<div class="fin-est-book is-done" id="finEdBook"><span class="fin-est-done">계약됨${when}</span><button type="button" class="cf-link" onclick="window.redamFlow.open('contract')">계약 고치기</button></div>`;
    }
    window.redamFinBookRefresh = () => { const el = document.getElementById('finEdBook'); if (el) el.outerHTML = finBookHtml(); };      // 442번: 계약 흐름을 닫을 때 부름
    // 269번(결정 #419): '공간의 색과 빛'의 창가 그림 자리에 그 방 그림(고른 원단이 걸린 눈높이 — 입체 방의 멈춘 한 장 520 × 350). 그리는 동안 · 못 그리면 창가 그림 그대로
    //  roomStillUrl(공간 이름, 견적서 품목 '원단__색' 목록) → 그림 주소(못 그리면 null). 견적서 이미지(ticket.js loadTicketStills)도 이것을 불러 같은 그림 · 같은 기억(이 창에서만, 저장 안 함)
    //  견적서 품목과 고객 화면 공간의 원단이 다르면(직원 화면에서 바꾸고 아직 고객 화면에 안 돌아옴) 옛 그림을 쓰지 않고 null
    const ROOM_STILL = new Map();
    function roomStillUrl(name, want) {
        const R3 = window.RedamRoom3D, r = (state.roomsCart || []).find(x => x.name === name && x.isConfigured);
        if (!r || !R3 || !R3.still || !cz.room3dFabricOf) return Promise.resolve(null);
        const cs = r.curtains || [];
        if (want && cs.filter(c => c.fabricId).map(c => c.fabricId + '__' + (c.colorName || '')).sort().join('|') !== want.slice().sort().join('|')) return Promise.resolve(null);
        const fit = cs.some(c => c.hotelFit), measure = cz.room3dMeasure ? cz.room3dMeasure(r) : null, mc = r.measuredColor || {};      // 리담 핏(한 폭 더) · 입체 방에서 고친 것까지 열쇠에(마무리 그림 finStillKey와 같은 뜻)
        const ht = (typeof getHouseTaste === 'function' ? getHouseTaste() : null) || {}, peers = (state.roomsCart || []).map(x => [x.id, x.name || '', x.windowDir || null, x.room3d && x.room3d.A && x.room3d.A.dir || null, x.room3d && x.room3d.C && x.room3d.C.scn || null, x.room3d && x.room3d.C && x.room3d.C.side || null]);
        const hasDrape = cs.some(c => c.presetType === 'drape');
        const effPres = (r.ownTaste && r.ownPres) ? r.ownPres : (ht && ht.pres);
        const effPo = (hasDrape && effPres === 'point' && (r.pointOpen === 'open' || r.pointOpen === 'closed')) ? r.pointOpen : null;      // 395번(결정 #645)
        const poVal = effPo === 'open' ? 0.88 : (effPo === 'closed' ? 0.2 : null);
        const key = JSON.stringify([r.id, cs.map(c => [c.presetType, c.fabricId, c.colorName, !!c.leadBand, c.width, c.height, Number(c.shapeFee) > 0, c.pleatType || '', c.openDir || '', c.pok || 0 /* 372·396번: 형상기억 · 주름 · 여는 방식 · 폭수 */]), r.width, r.height, fit, effPo, mc.wall && mc.wall.hex, mc.floor && mc.floor.hex, r.room3d || 0, measure || 0, ht.view || null, ht.floor || null, ht.mainDir || null, peers]);
        if (!ROOM_STILL.has(key)) {
            const p = R3.still({ room: r, items: cs, measure, fabricOf: cz.room3dFabricOf, fit, open: poVal, lt: { on: true, k: 3, br: 1 } })      // 447번: 낮 공간 그림도 천장 방등(5000K 주백색)을 켠 밝은 방으로
                .catch(() => { if (ROOM_STILL.get(key) === p) ROOM_STILL.delete(key); return null; });      // 못 그렸으면 다음에 다시
            ROOM_STILL.set(key, p); if (ROOM_STILL.size > 12) ROOM_STILL.delete(ROOM_STILL.keys().next().value);
        }
        return ROOM_STILL.get(key);
    }
    window.roomStillUrl = roomStillUrl;
    // 397번(결정 #647): 대표 공간 입체 방 밤 그림 2장(하얀 천장등 6500K vs 추천 색온도 커튼박스 간접등). 화면과 저장 이미지가 같은 캐시 공유
    const NIGHT_STILL = new Map();
    let stillGen = 0;      // 397번 검토 보완: 화면 재렌더 시 이전 비동기 결과의 stale 덮어쓰기 방지
    function roomNightStillUrls(name, kelvin, want) {
        const R3 = window.RedamRoom3D, r = (state.roomsCart || []).find(x => x.name === name && x.isConfigured);
        if (!r || !R3 || !R3.still || !cz.room3dFabricOf) return Promise.resolve(null);
        const cs = r.curtains || [];
        if (want && cs.filter(c => c.fabricId).map(c => c.fabricId + '__' + (c.colorName || '')).sort().join('|') !== want.slice().sort().join('|')) return Promise.resolve(null);
        const fit = cs.some(c => c.hotelFit), measure = cz.room3dMeasure ? cz.room3dMeasure(r) : null, mc = r.measuredColor || {};
        const ht = (typeof getHouseTaste === 'function' ? getHouseTaste() : null) || {}, peers = (state.roomsCart || []).map(x => [x.id, x.name || '', x.windowDir || null, x.room3d && x.room3d.A && x.room3d.A.dir || null, x.room3d && x.room3d.C && x.room3d.C.scn || null, x.room3d && x.room3d.C && x.room3d.C.side || null]);
        const kNum = Number(kelvin) || 3000, kIdx = kNum <= 2700 ? 0 : (kNum <= 3000 ? 1 : 2);
        const key = JSON.stringify(['night', r.id, r.roomType || '', kNum, cs.map(c => [c.presetType, c.fabricId, c.colorName, !!c.leadBand, c.width, c.height, Number(c.shapeFee) > 0, c.pleat || '', c.pleatType || '', c.openDir || '', c.pok || 0]), r.width, r.height, fit, mc.wall && mc.wall.hex, mc.floor && mc.floor.hex, mc.sash && mc.sash.hex, mc.furniture || 0, r.room3d || 0, measure || 0, ht.view || null, ht.floor || null, ht.mainDir || null, ht.sash || null, ht.dirView || null, peers]);
        if (!NIGHT_STILL.has(key)) {
            const base = { room: r, items: cs, measure, fabricOf: cz.room3dFabricOf, fit, open: 0.15 };
            const p = Promise.all([
                R3.still(Object.assign({}, base, { lt: { hr: 21, on: true, k: 5, cove: false, br: 1 } })).catch(() => null),
                R3.still(Object.assign({}, base, { lt: { hr: 21, on: false, k: kIdx, cove: true, br: 1.15 } })).catch(() => null)
            ]).then(([ceil, cove]) => {
                // 2장 모두 성공했을 때만 사용(1장만 성공해 3D/조각보 혼종이 영구 캐시되는 현상 차단)
                if (!ceil || !cove) { if (NIGHT_STILL.get(key) === p) NIGHT_STILL.delete(key); return null; }
                return { ceil, cove };
            }).catch(() => { if (NIGHT_STILL.get(key) === p) NIGHT_STILL.delete(key); return null; });
            NIGHT_STILL.set(key, p); if (NIGHT_STILL.size > 6) NIGHT_STILL.delete(NIGHT_STILL.keys().next().value);
        }
        return NIGHT_STILL.get(key);
    }
    window.roomNightStillUrls = roomNightStillUrls;
    // 457번(결정 #750 · AI 할 일 #327 ④): 손님 링크 '공간 제안 보기' — 공간마다 겉커튼 열림 정도 다섯 장(0 = 완전히 닫힘 · 0.3 · 0.5 · 0.7 · 0.9, 블라인드는 위로 말림)
    //  불 · 조건은 roomStillUrl과 같음(천장 방등 켬). 손님 폰에 맞게 긴 변 960. 다섯 장이 다 그려져야 씀(하나라도 못 그리면 null — 손님 화면 여닫기가 끊기지 않게). 이 창에서만 기억
    const PROP_OPENS = [0, 0.3, 0.5, 0.7, 0.9];
    const PROP_STILL = new Map();
    const propPicOk = u => typeof u === 'string' && /^data:image\/(jpeg|webp);base64,/.test(u) && u.length < 1.5e6;      // 서버는 한 장 2MB까지
    function roomOpenStillUrls(name) {
        const R3 = window.RedamRoom3D, r = (state.roomsCart || []).find(x => x.name === name && x.isConfigured);
        if (!r || !R3 || !R3.still || !cz.room3dFabricOf) return Promise.resolve(null);
        const cs = r.curtains || [];
        const fit = cs.some(c => c.hotelFit), measure = cz.room3dMeasure ? cz.room3dMeasure(r) : null, mc = r.measuredColor || {};
        const ht = (typeof getHouseTaste === 'function' ? getHouseTaste() : null) || {}, peers = (state.roomsCart || []).map(x => [x.id, x.name || '', x.windowDir || null, x.room3d && x.room3d.A && x.room3d.A.dir || null, x.room3d && x.room3d.C && x.room3d.C.scn || null, x.room3d && x.room3d.C && x.room3d.C.side || null]);
        const key = JSON.stringify(['open5', r.id, cs.map(c => [c.presetType, c.fabricId, c.colorName, !!c.leadBand, c.width, c.height, Number(c.shapeFee) > 0, c.pleatType || '', c.openDir || '', c.pok || 0]), r.width, r.height, fit, mc.wall && mc.wall.hex, mc.floor && mc.floor.hex, r.room3d || 0, measure || 0, ht.view || null, ht.floor || null, ht.mainDir || null, peers]);      // roomStillUrl 열쇠와 같은 뜻(열림은 다섯 장 고정이라 뺌)
        if (!PROP_STILL.has(key)) {
            const one = o => R3.still({ room: r, items: cs, measure, fabricOf: cz.room3dFabricOf, fit, open: o, lt: { on: true, k: 3, br: 1 }, hq: true, longEdge: 960 }).then(u => propPicOk(u) ? u : null, () => null);
            const p = (async () => {
                const out = [];
                for (const o of PROP_OPENS) out.push((await one(o)) || (await one(o)));      // 입체 방은 한 장씩 차례로(still 차례) · 못 그린 장은 한 번 더
                if (out.some(u => !u)) { if (PROP_STILL.get(key) === p) PROP_STILL.delete(key); return null; }
                return out;
            })();
            PROP_STILL.set(key, p); if (PROP_STILL.size > 12) PROP_STILL.delete(PROP_STILL.keys().next().value);
        }
        return PROP_STILL.get(key);
    }
    // 457번: 손님 링크 '공간 제안' 글 — 태블릿 최종 제안(renderFinalEditorial)과 같은 함수에서 같은 문장을 꺼냄(서버는 문장을 새로 짓지 않음)
    //  돌려줌 { 제안, names, nightRoom } · names = 공간마다 이 앱의 공간 이름(그림 찾기용, 제안.공간과 같은 차례) · 꼴은 작업/457번.md '서버가 받을 자료'
    function proposalOf() {
        if (typeof ticketData !== 'function') return null;
        syncToV1MasterRooms();
        const data = ticketData();
        const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
        const hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : null;
        const cellsOf = cells => (cells || []).slice(0, 40).map(c => ({ x: Number(c.x) || 0, y: Number(c.y) || 0, w: Number(c.w) || 0, h: Number(c.h) || 0, 색: hex(c.hex) }));
        const showHouse = (typeof houseShows === 'function') && houseShows(data);
        const sp = (showHouse && typeof houseSpacesOf === 'function') ? houseSpacesOf(data) : [];
        const brief = (showHouse && typeof houseBrief === 'function') ? houseBrief(sp) : [];
        const ht = (typeof getHouseTaste === 'function' ? getHouseTaste() : null) || {};
        const rows = showroomRowsOf(data).slice(0, 11);      // 계약서 판(contract-send.js build)의 방과 같은 차례 · 같은 수
        const 공간 = rows.map(row => {
            const para = k => (row.paraParts.find(p => p.k === k) || {}).t || '';
            const r = (state.roomsCart || []).find(x => x.name === row.name && x.isConfigured) || {};
            const hasDrape = (r.curtains || []).some(c => c.presetType === 'drape');
            const effPres = (r.ownTaste && r.ownPres) ? r.ownPres : ht.pres;
            const po = hasDrape && effPres === 'point' ? r.pointOpen : null;      // roomStillUrl과 같은 뜻(395번 · 결정 #645)
            return {
                이름: clip(row.name, 20) || '공간', 메타: clip(row.metaLine, 80),
                창: clip(para('seen'), 400), 말: clip(para('heard'), 400), 왜: clip(para('chose'), 400),
                원단: row.fabs.slice(0, 6).map(f => ({
                    칸: clip(finKindSay(f.it.kind), 12), 이름: clip(f.it.name, 60), 색: hex(f.it.fill),
                    글: clip((f.lines || []).join(' '), 400),
                    주의: String(f.note || '').split('\n').map(x => clip(x, 200)).filter(Boolean).slice(0, 2)
                })),
                밤주의: row.night && typeof SHEER_NIGHT_NOTE === 'string' ? SHEER_NIGHT_NOTE : '',
                열림: PROP_OPENS.slice(), 처음: po === 'open' ? 4 : (po === 'closed' ? 1 : 3), 그림: null
            };
        });
        const N = typeof houseNightOf === 'function' ? houseNightOf(data) : null;
        const 밤 = N ? {
            공간: clip(N.room, 20), 켈빈: Number(N.k) || 3000,
            그림말: (N.caps || []).map(c => clip(c, 40)),
            때: (N.times || []).map(t => ({ 때: clip(t.t, 20), 글: clip(t.p, 300) })),
            칸: { 천장등: cellsOf(N.before), 간접등: cellsOf(N.after) },
            그림: null
        } : null;
        const jg = buildJogakbo(data);
        const 제안 = {
            v: 1,
            표지: jg && jg.cells && jg.cells.length ? { 칸: cellsOf(jg.cells) } : null,
            총평: clip(brief.join(' '), 600),
            잰값: (showHouse && sp.some(s => s.wall && s.floor) && typeof HOUSE_MEASURED_NOTE === 'string') ? HOUSE_MEASURED_NOTE : '',
            공간, 밤
        };
        return { 제안, names: rows.map(row => row.name), nightRoom: N ? N.room : null };
    }
    // 457번: 글 + 그림 — { 제안, 그림들 }. 그림들 = dataURL 목록, 제안 안의 '그림'은 그 목록의 차례 번호. 못 그린 것은 그림 null(글은 그대로 감)
    //  그리기를 먼저 모두 걸어 둔 뒤 기다림 — 기다리는 사이 화면이 바뀌어도 이미 건 그림은 그 공간 그대로
    async function proposalPack() {
        const P = proposalOf();
        if (!P) return null;
        const { 제안, names, nightRoom } = P;
        const roomP = names.map(n => roomOpenStillUrls(n).catch(() => null));
        const nightP = (제안.밤 && nightRoom) ? roomNightStillUrls(nightRoom, 제안.밤.켈빈).catch(() => null) : Promise.resolve(null);
        const 그림들 = [];
        const add = u => { 그림들.push(u); return 그림들.length - 1; };
        for (let i = 0; i < 제안.공간.length; i++) {
            const urls = await roomP[i];
            if (urls && urls.length === PROP_OPENS.length && urls.every(propPicOk)) 제안.공간[i].그림 = urls.map(add);
        }
        const n = await nightP;
        if (제안.밤 && n && propPicOk(n.ceil) && propPicOk(n.cove)) 제안.밤.그림 = { 천장등: add(n.ceil), 간접등: add(n.cove) };
        return { 제안, 그림들 };
    }
    // 457번: 계약 흐름을 열 때 미리 그려 둠 — 계약서 판의 공간 그림(roomStillUrl)을 먼저 걸어 판 보내기가 여닫기 그림 뒤에 밀리지 않게
    function proposalWarm() {
        try {
            const P = proposalOf();
            if (!P) return;
            P.names.forEach(n => { roomStillUrl(n); });
            P.names.forEach(n => { roomOpenStillUrls(n); });
            if (P.nightRoom && P.제안.밤) roomNightStillUrls(P.nightRoom, P.제안.밤.켈빈);
        } catch (e) { console.error(e); }
    }
    window.redamProposalPack = proposalPack;
    window.redamProposalWarm = proposalWarm;
    function roomStills(box) {
        const gen = String(++stillGen);
        box.dataset.stillGen = gen;
        box.querySelectorAll('[data-still-room]').forEach(el => {
            const name = el.dataset.stillRoom;
            roomStillUrl(name).then(url => {
                if (!url) return;
                const liveBox = document.getElementById('finEditorial');
                if (!liveBox || liveBox.dataset.stillGen !== gen) return;
                const cur = [...liveBox.querySelectorAll('[data-still-room]')].find(x => x.dataset.stillRoom === name);
                if (cur && !cur.classList.contains('has-still')) { cur.classList.add('has-still'); cur.innerHTML = '<img alt="" src="' + url + '">'; }
            });
        });
        const firstNight = box.querySelector('[data-night-still]');
        if (firstNight) {
            const nRoom = firstNight.dataset.nightRoom, nK = Number(firstNight.dataset.nightK) || 3000;
            roomNightStillUrls(nRoom, nK).then(res => {
                if (!res || !res.ceil || !res.cove) return;
                const liveBox = document.getElementById('finEditorial');
                if (!liveBox || liveBox.dataset.stillGen !== gen) return;
                ['ceil', 'cove'].forEach(mode => {
                    const cur = liveBox.querySelector('[data-night-still="' + mode + '"]');
                    if (cur && cur.dataset.nightRoom === nRoom && Number(cur.dataset.nightK) === nK && !cur.classList.contains('has-still')) {
                        cur.classList.add('has-still');
                        cur.innerHTML = '<img alt="" src="' + res[mode] + '">';
                    }
                });
            });
        }
    }

    // ---- 최종 제안의 종이: 저장·인쇄되는 이미지를 한 쪽씩 보여 줌 (app.js makeTicketBlobs) ----
    //  우리 집 색(원단을 담은 공간 2곳 이상, 37번) → "원단을 고른 이유" 카드(고객 답이 있을 때만) → 견적서. 위아래로 이어 붙이면 한 장처럼 느껴져서 "다음"을 눌러 넘김 (10-15 사장님)
    let finalPaperSeq = 0, finalPaperTimer = null;
    // 종이를 옆으로 밀어서 쪽 넘기기 (39번, 세로에서 고객이 직접 넘길 때). 위아래 읽기와 헷갈리지 않게 옆으로 크게 밀었을 때만
    function bindFinalSwipe(box) {
        if (!box || box.dataset.swipe) return;
        box.dataset.swipe = '1';
        let sx = 0, sy = 0, on = false;
        box.addEventListener('touchstart', e => { if (e.touches.length !== 1) { on = false; return; } on = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
        box.addEventListener('touchend', e => {
            if (!on) return;
            on = false;
            const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
            if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
            setFinalPage(finalPage + (dx < 0 ? 1 : -1));
        }, { passive: true });
    }
    function setFinalPage(i) {
        const box = document.getElementById('finPaper');
        if (!box) return;
        const imgs = box.querySelectorAll('img');
        if (!imgs.length) return;
        const before = finalPage;
        finalPage = Math.max(0, Math.min(i, imgs.length - 1));
        imgs.forEach((im, k) => im.classList.toggle('is-on', k === finalPage));
        if (finalPage !== before) { const st = document.querySelector('.fin-stage'); if (st) st.scrollTop = 0; }      // 세로에서 아래까지 읽다 넘기면 새 쪽 맨 위부터 (39번)
        const n = imgs.length, onCard = finalCardCount > 0 && finalPage < finalCardCount;
        // 쪽 묶음 (37·397번): [0, house) = 표지 · [house, nightAt|card) = 공간 제안 · [nightAt, card) = 밤에는 이렇게 보입니다 · [card, n) = 견적서
        const groupOf = k => k < finalHouseCount ? 'house' : (finalNightAt >= 0 && k >= finalNightAt && k < finalCardCount ? 'night' : (k < finalCardCount ? 'why' : 'ticket'));      // 397번(결정 #647)
        const nextWord = { why: '공간 제안', night: '밤에는 이렇게 보입니다', ticket: '견적서 보기' }, prevWord = { house: '표지', why: '공간 제안', night: '밤에는 이렇게 보입니다', ticket: '견적서' };      // 395·397번
        const pager = document.getElementById('finPager');
        if (pager) {
            // 세로 모드에서는 [← 이전 (맨 왼쪽)] · [쪽 번호 + 크게 보기 (가운데)] · [다음 → (맨 오른쪽)] 자리가 고정됨 (39번)
            let h = '<span class="fin-mid">';
            if (n > 1) h += `<span class="fin-pg">${finalPage + 1} / ${n}</span>`;
            h += `<button type="button" class="fin-zoom" onclick="window.concierge.toggleFinalZoom()">${finalZoom ? '기본 크기' : '크게 보기'}</button></span>`;
            if (finalPage < n - 1) {
                const g = groupOf(finalPage + 1);
                h += `<button type="button" class="dos-act is-main" onclick="window.concierge.finalNext()">${g !== groupOf(finalPage) ? nextWord[g] : '다음'} →</button>`;
            }
            if (finalPage > 0) {
                const g = groupOf(finalPage - 1);
                h += `<button type="button" class="fin-prev" onclick="window.concierge.finalPrev()">← ${g !== groupOf(finalPage) ? prevWord[g] : '이전'}</button>`;
            }
            pager.innerHTML = h;
        }
        const save = document.getElementById('finSave');
        if (save) save.classList.toggle('is-main', !onCard);        // 카드 쪽에서는 "견적서 보기"가 주 버튼
        const stage = document.querySelector('.fin-stage');
        if (stage) stage.classList.toggle('on-card', onCard);       // 카드 쪽에서는 시공비 칸을 감춤(자리는 그대로, 화면이 덜컥하지 않게) (견적서에만 들어가는 금액)
    }
    async function renderFinalPaper() {
        const seq = ++finalPaperSeq;
        if (typeof window.makeTicketBlobs !== 'function') return;
        try {
            const { canvases, cardCount, houseCount, nightAt } = await window.makeTicketBlobs({ canvasOnly: true, pixelRatio: 1.5 });
            const box = document.getElementById('finPaper');
            if (seq !== finalPaperSeq || !box || state.step !== "7-Final-Dossier") return;      // 그리는 사이 화면이 바뀌었으면 버림
            box.innerHTML = '';
            finalCardCount = cardCount || 0;
            finalHouseCount = houseCount || 0;
            finalNightAt = typeof nightAt === 'number' ? nightAt : -1;
            canvases.forEach((c, k) => {
                const img = document.createElement('img');
                img.alt = k < finalHouseCount ? '표지' : (finalNightAt >= 0 && k >= finalNightAt && k < finalCardCount ? '밤에는 이렇게 보입니다' : (k < finalCardCount ? '공간 제안' : '견적서'));      // 395·397번
                img.src = c.toDataURL('image/png');
                box.appendChild(img);
            });
            setFinalPage(finalPage);
            bindFinalSwipe(box);
        } catch (e) {
            console.error(e);
            const box = document.getElementById('finPaper');
            if (box) box.innerHTML = '<p class="fin-wait font-serif-kr">견적서를 불러오지 못했습니다. 다시 열어 주세요.</p>';
        }
    }

    // 130-4③: concierge.js가 쪽 번호를 묻고(뒤로 가기), 최종 제안을 처음 열 때 첫 쪽으로, 시공비를 고치면 종이를 다시 그림
    function finalPageNow() { return finalPage; }
    function resetFinalPage() { finalPage = 0; finalZoom = false; }
    function queueFinalPaper() {
        clearTimeout(finalPaperTimer);
        finalPaperTimer = setTimeout(renderFinalPaper, 350);
    }
    Object.assign(cz, { buildJogakbo, jogakboMiniHtml, showroomRowsOf, renderFinalEditorial, setFinalPage, finalPageNow, resetFinalPage, queueFinalPaper });      // concierge.js가 부름
    Object.assign(window.concierge, {
        // 최종 제안 화면의 쪽 넘기기 · 세로 모드 크게 보기 (39번)
        finalNext: function() { setFinalPage(finalPage + 1); },
        finalPrev: function() { setFinalPage(finalPage - 1); },
        toggleFinalZoom: function() {
            finalZoom = !finalZoom;
            const st = document.querySelector('.fin-stage');
            if (st) st.classList.toggle('is-zoom', finalZoom);
            const btn = document.querySelector('#finPager .fin-zoom');
            if (btn) btn.textContent = finalZoom ? '기본 크기' : '크게 보기';
        },
    });
})();
