(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['booking.js']='20261481';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// 시공 날짜 잡기 (작업목록 202번)
//  - 견적서 다음 단계에서 고객이 편한 날짜와 도착 시간을 선택
//  - 사장님이 확정(길게 누르기)하면 손님 장부의 '시공일'에 등록
//  - 리담 서버(237번, 옛 구글 중계)를 통해 장부 일정과 사장님 캘린더의 바쁜 시간을 피해 빈 시간을 계산
// ==============================================================
(function () {
    const STORE_KEY = 'redam_booking_v1';
    const DEFAULT_SETTINGS = {
        lead: 5,
        leadMin: 2,
        start: '09:00',
        end: '21:00',
        last: '19:00', // 마지막 도착 시각 (449번)
        rest: [],
        blockConsult: true,
        blockPersonal: true,
        travel: 30
    };

    // 정리(AI 할 일 #274 '예약 계산 하나로'): 이 화면과 계약 흐름(contract-flow.js)이 같이 쓰는 규칙은 여기 한 곳 — 아래 엔진(redamBookingEngine)으로도 내놓음
    const TRAVEL_STEPS = [15, 30, 45, 60, 90];
    function nextTravel(t) { for (const s of TRAVEL_STEPS) if (s > t) return s; return TRAVEL_STEPS[0]; }      // 결정 #696: 이동 시간 단추 = 지금 값보다 큰 다음 단계, 90 넘으면 15
    function nextInstall(m) { m = m + 30; return m > 240 ? 30 : m; }      // 시공 시간 단추: 30분씩, 240 넘으면 30 — 짧은 시공(블라인드 한 장 등)도 잡게 30분부터 (214번)
    function slotsPath(fromStr, days, settings) { return '/app/slots?from=' + fromStr + '&days=' + days + '&personal=' + (settings.blockPersonal ? '1' : '0'); }      // 237번: 리담 서버 빈 시간
    function bookPayload(phone, pick, settings, replace) {      // 237번: 리담 서버 /app/booking에 보내는 것(칸 순서 그대로)
        const p = { phone, start: pick.start, minutes: pick.minutes, travel: pick.travel, consult: settings.blockConsult, personal: settings.blockPersonal };
        if (replace) p.replace = true;
        return p;
    }
    let cacheBusy = null;
    let cacheBusyTime = 0;
    let cachedPersonalStatus = true;
    let fetchErrorMsg = '';
    let cacheFrom = '';      // 279번: 받아 둔 바쁜 시간이 어느 날부터의 것인지 (YYYY-MM-DD)
    const PAGE_DAYS = 21;    // 279번: 한 번에 보이는 날 수 (3주)
    const MAX_PAGE = 16;     // 279번: 넘길 수 있는 끝 — 16번째 3주의 마지막 날이 오늘부터 357일 뒤 (서버는 1년 안의 시공일만 받음)

    let state = {
        travel: 30,
        installMinutes: 90,
        unlocked: false,
        selectedDateStr: null,
        selectedTime: null,
        staffMsg: '',
        isBooking: false,
        page: 0,            // 279번: 몇 번째 3주인지 (0 = 내일부터 3주, 지금과 같음)
        canPage: true,      // 279번: 서버가 '그날부터(from)'를 알아들으면 true — 옛 서버면 false로 바뀌고 첫 3주만
        paging: false       // 279번: 넘기는 중 (두 번 눌림 막기)
    };

    // 옛 설정의 끝 18:00(옛 기본값)은 21:00으로 올림 — last가 있으면 그대로 (449번)
    function upgradeOld(p) {
        if (p && typeof p === 'object' && !p.last && p.end === '18:00') {
            return Object.assign({}, p, { end: '21:00' });
        }
        return p;
    }

    function loadSettings() {
        try {
            const raw = RedamStore.get(STORE_KEY);
            if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
            const parsed = JSON.parse(raw);
            return Object.assign({}, DEFAULT_SETTINGS, upgradeOld(parsed));
        } catch (e) {
            return Object.assign({}, DEFAULT_SETTINGS);
        }
    }

    function saveSettingsFromUI() {
        try {
            const cur = loadSettings();
            const leadEl = document.getElementById('bookLeadInput');
            const leadMinEl = document.getElementById('bookLeadMinInput');
            const startEl = document.getElementById('bookStartInput');
            const endEl = document.getElementById('bookEndInput');
            const travelEl = document.getElementById('bookTravelInput');
            const consultEl = document.getElementById('bookBlockConsultInput');
            const personalEl = document.getElementById('bookBlockPersonalInput');

            if (leadEl && leadEl.value !== '') cur.lead = Math.max(0, Math.min(30, parseInt(leadEl.value, 10) || 0));
            if (leadMinEl && leadMinEl.value !== '') cur.leadMin = Math.max(0, Math.min(30, parseInt(leadMinEl.value, 10) || 0));
            if (startEl && startEl.value) cur.start = startEl.value;
            if (endEl && endEl.value) cur.end = endEl.value;
            const lastEl = document.getElementById('bookLastInput'); // 449번
            if (lastEl && lastEl.value) cur.last = lastEl.value;
            if (travelEl && travelEl.value !== '') cur.travel = Math.max(0, Math.min(240, parseInt(travelEl.value, 10) || 0));
            if (consultEl) cur.blockConsult = !!consultEl.checked;
            if (personalEl) cur.blockPersonal = !!personalEl.checked;

            RedamStore.set(STORE_KEY, JSON.stringify(cur));
        } catch (e) {}
        if (window.redamPackSync) redamPackSync.touched();      // 결정 #708: 서버 팩에도 올림
    }

    // 결정 #708: 날짜 잡기 설정도 백업 파일 · 서버 팩(ticket.booking)에 담음 — 탭을 새로 깔아도 돌아오게
    //  담는 것은 이 기기에서 정한 적이 있을 때만(기본 시공비와 같음), 넣을 때는 팩에 적힌 맞는 값만 덮어씀
    function cleanSettings(p) {
        const out = {};
        if (!p || typeof p !== 'object') return out;
        const int = (v, lo, hi) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi);
        const hhmm = v => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v));
        if (int(p.lead, 0, 30)) out.lead = p.lead;
        if (int(p.leadMin, 0, 30)) out.leadMin = p.leadMin;
        if (hhmm(p.start)) out.start = p.start;
        if (hhmm(p.end)) out.end = p.end;
        if (hhmm(p.last)) out.last = p.last; // 449번
        if (Array.isArray(p.rest)) out.rest = p.rest.filter((d, i, a) => int(d, 0, 6) && a.indexOf(d) === i);
        if (typeof p.blockConsult === 'boolean') out.blockConsult = p.blockConsult;
        if (typeof p.blockPersonal === 'boolean') out.blockPersonal = p.blockPersonal;
        if (int(p.travel, 0, 240)) out.travel = p.travel;
        return out;
    }
    function settingsForPack() {
        try { if (!RedamStore.get(STORE_KEY)) return undefined; } catch (e) { return undefined; }
        return cleanSettings(loadSettings());
    }
    function applySettingsFromPack(p) {
        const got = cleanSettings(upgradeOld(p));
        if (!Object.keys(got).length) return;
        const cur = Object.assign(loadSettings(), got);
        try { RedamStore.set(STORE_KEY, JSON.stringify(cur)); } catch (e) {}
        initSettingsUI();
    }

    function initSettingsUI() {
        const s = loadSettings();
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };

        setVal('bookLeadInput', s.lead);
        setVal('bookLeadMinInput', s.leadMin);
        setVal('bookStartInput', s.start);
        setVal('bookEndInput', s.end);
        setVal('bookLastInput', s.last); // 449번
        setVal('bookTravelInput', s.travel);
        setChk('bookBlockConsultInput', s.blockConsult);
        setChk('bookBlockPersonalInput', s.blockPersonal);

        renderRestDowsUI();
    }

    function toggleDow(dow) {
        const s = loadSettings();
        dow = Number(dow);
        const idx = s.rest.indexOf(dow);
        if (idx >= 0) {
            s.rest.splice(idx, 1);
        } else {
            s.rest.push(dow);
        }
        try {
            RedamStore.set(STORE_KEY, JSON.stringify(s));
        } catch (e) {}
        if (window.redamPackSync) redamPackSync.touched();      // 결정 #708
        renderRestDowsUI();
    }

    function renderRestDowsUI() {
        const s = loadSettings();
        const wrap = document.getElementById('bookRestDows');
        if (!wrap) return;
        const btns = wrap.querySelectorAll('button[data-dow]');
        btns.forEach(btn => {
            const dow = Number(btn.getAttribute('data-dow'));
            const on = s.rest.includes(dow);
            if (on) {
                btn.className = 'bg-slate-800 text-white border border-slate-800 font-bold px-3 py-1.5 rounded-xl text-xs transition shadow-sm';
            } else {
                btn.className = 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold px-3 py-1.5 rounded-xl text-xs transition shadow-sm';
            }
        });
    }

    function ready() {
        return typeof window.notionLedgerRelay === 'function' && !!window.notionLedgerRelay();
    }

    function computeInitialInstallMinutes() {
        try {
            const snap = (typeof window.collectConsultation === 'function') ? window.collectConsultation() : { rooms: [] };
            const count = (snap.rooms || []).filter(r => r.curtains && r.curtains.length > 0).length;
            if (count <= 1) return 60;
            const mins = 60 + (count - 1) * 30;
            return Math.min(240, mins);
        } catch (e) {
            return 90;
        }
    }

    async function fetchBusy(force) {
        const relay = window.notionLedgerRelay();
        if (!relay) {
            fetchErrorMsg = '서버 설정 확인 (설정 › 리담 서버 잇기)';
            return null;
        }
        const now = Date.now();
        const fromStr = pageFromStr();      // 279번: 이 3주가 시작하는 날 (오늘 + 21일 × 몇 번째)
        if (!force && cacheBusy && cacheFrom === fromStr && (now - cacheBusyTime < 120000)) {
            return cacheBusy;
        }

        const settings = loadSettings();

        try {
            const res = await window.redamServerFetch(slotsPath(fromStr, 22, settings));      // 237번: 리담 서버
            if (!res.ok) {
                fetchErrorMsg = '서버 설정 확인 (설정 › 리담 서버 잇기)';
                return null;
            }
            const data = await res.json();
            if (!data || !data.ok || !Array.isArray(data.busy)) {
                fetchErrorMsg = '서버 설정 확인 (설정 › 리담 서버 잇기)';
                return null;
            }
            const gotStr = Number.isFinite(data.from) ? new Date(data.from + 9 * 3600e3).toISOString().slice(0, 10) : '';      // 279번: 서버가 준 첫 날 (한국 날짜)
            if (gotStr !== fromStr) {      // 279번: 옛 서버(from을 모름)거나 서버가 오늘로 돌려놓음 → 넘기기를 끄고 첫 3주로
                state.canPage = false;
                state.page = 0;
            }
            cacheBusy = data.busy;
            cacheBusyTime = Date.now();
            cacheFrom = pageFromStr();      // 279번: 받은 것이 어느 3주 것인지 (옛 서버면 오늘)
            cachedPersonalStatus = (data.personal !== false);
            fetchErrorMsg = '';
            return cacheBusy;
        } catch (e) {
            fetchErrorMsg = '인터넷 연결 확인';
            return null;
        }
    }

    function toDateStr(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    // 279번: 몇 번째 3주인지에 따라 그 3주가 시작하는 날 (0번째 = 오늘 — 칸은 다음 날부터 21일)
    function pageBaseDate() {
        const t = new Date();
        return new Date(t.getFullYear(), t.getMonth(), t.getDate() + state.page * PAGE_DAYS);
    }
    function pageFromStr() { return toDateStr(pageBaseDate()); }

    function parseTimeStr(tStr) {
        const parts = (tStr || '09:00').split(':').map(Number);
        return { h: parts[0] || 0, m: parts[1] || 0 };
    }

    // 제작 기간 셈에서 빼는 공휴일 · 대체공휴일 (2026-12-25 ~ 2027년 끝, 해마다 다음 해 추가 — 449번)
    const HOLIDAYS = new Set([
        '2026-12-25',                                                   // 성탄절
        '2027-01-01',                                                   // 신정
        '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09',         // 설날 연휴 · 대체공휴일
        '2027-03-01',                                                   // 삼일절
        '2027-05-01', '2027-05-03',                                     // 노동절 · 대체공휴일
        '2027-05-05',                                                   // 어린이날
        '2027-05-13',                                                   // 부처님오신날
        '2027-06-06',                                                   // 현충일
        '2027-07-17', '2027-07-19',                                     // 제헌절 · 대체공휴일
        '2027-08-15', '2027-08-16',                                     // 광복절 · 대체공휴일
        '2027-09-14', '2027-09-15', '2027-09-16',                       // 추석 연휴
        '2027-10-03', '2027-10-04',                                     // 개천절 · 대체공휴일
        '2027-10-09', '2027-10-11',                                     // 한글날 · 대체공휴일
        '2027-12-25', '2027-12-27'                                      // 성탄절 · 대체공휴일
    ]);

    // 오늘(fromMs)부터 시공일 전날까지 토 · 일 · 공휴일 뺀 평일 수 (449번)
    function workDaysBetween(fromMs, toMs) {
        if (toMs <= fromMs) return toMs < fromMs ? -1 : 0;
        let count = 0;
        const d = new Date(fromMs);
        while (d.getTime() < toMs) {
            const dow = d.getDay();
            if (dow !== 0 && dow !== 6 && !HOLIDAYS.has(toDateStr(d))) count++;
            d.setDate(d.getDate() + 1);
        }
        return count;
    }

    function computeAvailableSlotsForDate(targetDate, busyList, settings, unlocked, travel, installMinutes) {
        const dayOfWeek = targetDate.getDay(); // 0=일 ... 6=토
        if (settings.rest && settings.rest.includes(dayOfWeek)) {
            return { status: '쉬는 날', slots: [] };
        }

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfTarget = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
        const diffDays = workDaysBetween(startOfToday, startOfTarget); // 평일만 셈 (449번)

        if (unlocked) {
            if (diffDays < settings.leadMin) {
                return { status: '제작 기간', slots: [] };
            }
        } else {
            if (diffDays < settings.lead) {
                return { status: '제작 기간', slots: [] };
            }
        }

        const filteredBusy = (busyList || []).filter(b => {
            if (!settings.blockConsult && b.k === '상담') return false;
            return true;
        });

        const startParsed = parseTimeStr(settings.start);
        const endParsed = parseTimeStr(settings.end);
        const lastParsed = parseTimeStr(settings.last || settings.end); // 449번

        const workStartMs = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), startParsed.h, startParsed.m).getTime();
        const workEndMs = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), endParsed.h, endParsed.m).getTime();
        const lastArriveMs = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), lastParsed.h, lastParsed.m).getTime(); // 449번

        let curSlot = new Date(workStartMs);
        if (curSlot.getMinutes() !== 0 && curSlot.getMinutes() !== 30) {
            if (curSlot.getMinutes() < 30) {
                curSlot.setMinutes(30, 0, 0);
            } else {
                curSlot.setHours(curSlot.getHours() + 1, 0, 0, 0);
            }
        }

        const travelMs = travel * 60 * 1000;
        const installMs = installMinutes * 60 * 1000;
        const slots = [];

        while (true) {
            const t = curSlot.getTime();
            const slotStart = t - travelMs;
            const slotEnd = t + installMs + travelMs;

            if (slotStart < workStartMs) {
                curSlot.setTime(t + 30 * 60 * 1000);
                continue;
            }
            if (t + installMs > workEndMs || t > lastArriveMs) { // 시공 끝 21시·마지막 도착 19시 (449번)
                break;
            }

            const overlaps = filteredBusy.some(b => {
                return (b.s < slotEnd && b.e > slotStart);
            });

            if (!overlaps) {
                slots.push(t);
            }

            curSlot.setTime(t + 30 * 60 * 1000);
        }

        if (slots.length > 0) {
            return { status: '가능', slots };
        } else {
            return { status: '마감', slots: [] };
        }
    }

    function formatTime12(d) {
        let h = d.getHours();
        const m = String(d.getMinutes()).padStart(2, '0');
        const isPm = h >= 12;
        if (h > 12) h -= 12;
        return `${h}:${m}`;
    }

    function formatTimeKorean(dateObj, installMins) {
        const isPm = dateObj.getHours() >= 12;
        const prefix = isPm ? '오후' : '오전';
        let h = dateObj.getHours();
        if (h > 12) h -= 12;
        const m = String(dateObj.getMinutes()).padStart(2, '0');
        const durHours = Math.floor(installMins / 60);
        const durRem = installMins % 60;
        let durStr = '';
        if (durHours > 0 && durRem > 0) durStr = `${durHours}시간 ${durRem}분`;
        else if (durHours > 0) durStr = `${durHours}시간`;
        else durStr = `${durRem}분`;

        return `${prefix} ${h}:${m} 도착 · 약 ${durStr}`;
    }

    function formatDateKorean(dateObj) {
        const DOW_NAMES = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
        return `${dateObj.getMonth() + 1}월 ${dateObj.getDate()}일 ${DOW_NAMES[dateObj.getDay()]}`;
    }

    function renderStaffBar() {
        const settings = loadSettings();
        let html = '';
        html += `<button type="button" onclick="window.redamBooking.cycleTravel()">이동 ${state.travel}분</button>`;

        const instH = Math.floor(state.installMinutes / 60);
        const instM = state.installMinutes % 60;
        let instStr = '';
        if (instH > 0 && instM > 0) instStr = `${instH}시간 ${instM}분`;
        else if (instH > 0) instStr = `${instH}시간`;
        else instStr = `${instM}분`;
        html += `<button type="button" onclick="window.redamBooking.cycleInstall()">시공 ${instStr}</button>`;

        const leadDays = state.unlocked ? settings.leadMin : settings.lead;
        const lockIcon = state.unlocked ? '🔓' : '🔒';
        html += `<button type="button" onclick="window.redamBooking.toggleLock()">${leadDays}일 뒤부터 ${lockIcon}</button>`;

        html += `<button type="button" onclick="window.redamBooking.refreshBusy()">새로고침</button>`;

        let msg = state.staffMsg || fetchErrorMsg;
        if (!msg && settings.blockPersonal && !cachedPersonalStatus) {
            msg = '개인 캘린더 못 읽음';
        }
        if (msg) {
            html += `<span class="bk-staff-msg">${msg}</span>`;
        }
        return html;
    }

    function renderModal(busyList) {
        let panel = document.getElementById('bookPanel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'bookPanel';
            panel.className = 'bk-panel';
            document.body.appendChild(panel);
        }

        const settings = loadSettings();
        const pick = (typeof window.getBookingPick === 'function') ? window.getBookingPick() : null;

        let html = '';
        html += '<div class="bk-bar">';
        html += '  <button type="button" class="bk-back" onclick="window.redamBooking.close()">← 견적서</button>';
        html += `  <div class="bk-staff">${renderStaffBar()}</div>`;
        html += '</div>';

        if (!busyList) {
            html += '<div class="bk-body" style="align-items:center; justify-content:center;">';
            html += '  <div class="bk-error-msg">지금은 빈 시간을 확인할 수 없습니다.</div>';
            html += '</div>';
            panel.innerHTML = html;
            return;
        }

        const days = [];
        const base = pageBaseDate();      // 279번: 넘긴 3주의 시작 날 (0번째면 오늘 — 지금과 같음)
        for (let i = 1; i <= PAGE_DAYS; i++) {
            const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
            const dateStr = toDateStr(d);
            const res = computeAvailableSlotsForDate(d, busyList, settings, state.unlocked, state.travel, state.installMinutes);
            days.push({
                date: d,
                dateStr,
                status: res.status,
                slots: res.slots
            });
        }

        if (state.selectedDateStr && !days.some(d => d.dateStr === state.selectedDateStr)) {      // 279번: 고른 날이 이 3주 밖이면 놓음
            state.selectedDateStr = null;
            state.selectedTime = null;
        }
        if (!state.selectedDateStr) {
            const pickStr = (pick && pick.start) ? toDateStr(new Date(pick.start)) : '';
            if (pickStr && days.some(d => d.dateStr === pickStr)) {      // 279번: 잡아 둔 날이 이 3주 안일 때만 그날을 고름
                state.selectedDateStr = pickStr;
                state.selectedTime = pick.start;
            } else {
                const firstAvail = days.find(d => d.status === '가능');
                if (firstAvail) {
                    state.selectedDateStr = firstAvail.dateStr;
                }
            }
        }

        const selectedDay = days.find(d => d.dateStr === state.selectedDateStr);
        const anyAvail = days.some(d => d.status === '가능');

        html += '<div class="bk-body">';
        html += '  <div class="bk-left">';
        html += '    <h1 class="bk-title">시공 날짜</h1>';
        html += '    <div class="bk-subtitle">편하신 날과 도착 시간을 골라 주세요.</div>';
        // 279번: 3주씩 앞뒤로 넘기기 (오늘 이전으로는 못 감 · 옛 서버면 줄째 안 보임) — 누르는 것: 짙은 갈색 글자 + 밑줄 1px, 누르는 자리 위아래 14px
        const showPrev = state.page > 0, showNext = state.canPage && state.page < MAX_PAGE;
        {      // 299번: 날짜 줄(○월 ○일 ~ ○월 ○일)은 언제나 보임 — 몇 월인지 알게. 넘길 곳이 없으면 양옆 단추만 숨음(아래 visibility:hidden)
            const navBtn = 'background:none; border:none; cursor:pointer; padding:14px 2px; font-family:var(--sans); font-size:15px; color:var(--ink); text-decoration:underline; text-decoration-thickness:1px; text-underline-offset:4px;';
            const lastDay = days[days.length - 1].date;
            html += '    <div class="bk-cal-nav" style="display:flex; align-items:center; justify-content:space-between; margin:-14px 0 14px 0;">';
            html += `      <button type="button" style="${navBtn}${showPrev ? '' : ' visibility:hidden;'}" onclick="window.redamBooking.movePage(-1)">‹ 앞 3주</button>`;
            html += `      <span style="font-family:var(--sans); font-size:17px; color:var(--ink);">${days[0].date.getMonth() + 1}월 ${days[0].date.getDate()}일 ~ ${lastDay.getMonth() + 1}월 ${lastDay.getDate()}일</span>`;
            html += `      <button type="button" style="${navBtn}${showNext ? '' : ' visibility:hidden;'}" onclick="window.redamBooking.movePage(1)">다음 3주 ›</button>`;
            html += '    </div>';
        }

        html += '    <div class="bk-cal-head">';
        ['월', '화', '수', '목', '금', '토', '일'].forEach(h => {
            html += `<span>${h}</span>`;
        });
        html += '    </div>';

        html += '    <div class="bk-cal-grid">';
        const firstDayOfWeek = days[0].date.getDay(); // 0=일 ... 6=토
        const padCount = (firstDayOfWeek === 0 ? 7 : firstDayOfWeek) - 1; // 1=월(0pad), 0=일(6pad)
        for (let p = 0; p < padCount; p++) {
            html += '<div class="bk-cal-cell is-empty"></div>';
        }

        days.forEach(d => {
            const isDisabled = d.status !== '가능';
            const isSelected = (d.dateStr === state.selectedDateStr);
            const dot = isSelected ? '<i class="bk-dot"></i>' : '';
            const clickAttr = isDisabled ? '' : `onclick="window.redamBooking.selectDate('${d.dateStr}')"`;
            html += `<div class="bk-cal-cell ${isDisabled ? 'is-disabled' : ''}${isSelected ? ' is-selected' : ''}" ${clickAttr}>`;
            const mon = (d.date.getDate() === 1) ? `<span class="bk-day-mon">${d.date.getMonth() + 1}월</span>` : '';      // 299번: 달이 바뀌는 1일 칸에 몇 월인지
            html += `  <div class="bk-day-num">${dot}${mon}${d.date.getDate()}</div>`;
            html += `  <div class="bk-day-status">${d.status}</div>`;
            html += `</div>`;
        });
        html += '    </div>';
        html += '  </div>'; // bk-left

        html += '  <div class="bk-right">';
        if (pick && pick.confirmed && pick.start) {
            const pickDate = new Date(pick.start);
            html += '<h2 class="bk-right-title">시공 날짜가 정해졌습니다</h2>';
            html += `<div class="bk-confirmed-wrap">`;
            html += `  <div class="bk-confirmed-sub">${formatDateKorean(pickDate)} · ${formatTimeKorean(pickDate, pick.minutes || state.installMinutes).split(' · ')[0]}</div>`;
            html += `</div>`;
        } else if (!anyAvail) {
            const emptyMsg = !state.canPage ? '앞으로 3주 안에 빈 시간이 없습니다.'      // 279번: 옛 서버(넘기기 없음)면 지금 말 그대로
                : (state.page < MAX_PAGE ? '이 3주에는 빈 시간이 없습니다. 다음 3주를 확인해 주세요.' : '이 3주에는 빈 시간이 없습니다.');
            html += `<div class="bk-empty-msg">${emptyMsg}</div>`;
        } else if (!selectedDay || selectedDay.slots.length === 0) {
            html += `<h2 class="bk-right-title">${selectedDay ? formatDateKorean(selectedDay.date) : ''}</h2>`;
            html += '<div class="bk-empty-msg">이날은 남은 시간이 없습니다.</div>';
        } else {
            html += `<h2 class="bk-right-title">${formatDateKorean(selectedDay.date)}</h2>`;

            const amSlots = selectedDay.slots.filter(t => new Date(t).getHours() < 12);
            const pmSlots = selectedDay.slots.filter(t => new Date(t).getHours() >= 12);

            if (amSlots.length > 0) {
                html += '<div class="bk-time-group-title">오전</div>';
                html += '<div class="bk-time-chips">';
                amSlots.forEach(t => {
                    const d = new Date(t);
                    const isSel = (state.selectedTime === t);
                    const dot = isSel ? '<i class="bk-dot"></i>' : '';
                    html += `<button type="button" class="bk-time-chip ${isSel ? 'is-selected' : ''}" onclick="window.redamBooking.selectTime(${t})">${dot}${formatTime12(d)}</button>`;
                });
                html += '</div>';
            }

            if (pmSlots.length > 0) {
                html += '<div class="bk-time-group-title">오후</div>';
                html += '<div class="bk-time-chips">';
                pmSlots.forEach(t => {
                    const d = new Date(t);
                    const isSel = (state.selectedTime === t);
                    const dot = isSel ? '<i class="bk-dot"></i>' : '';
                    html += `<button type="button" class="bk-time-chip ${isSel ? 'is-selected' : ''}" onclick="window.redamBooking.selectTime(${t})">${dot}${formatTime12(d)}</button>`;
                });
                html += '</div>';
            }

            if (state.selectedTime && selectedDay.slots.includes(state.selectedTime)) {
                const selDateObj = new Date(state.selectedTime);
                const isPicked = (pick && pick.start === state.selectedTime);

                html += '<div class="bk-confirm-box">';
                html += `  <div class="bk-summary-text">${formatTimeKorean(selDateObj, state.installMinutes)}</div>`;

                if (!isPicked) {
                    html += `  <button type="button" class="bk-go" onclick="window.redamBooking.chooseTime()">이 시간으로 할게요</button>`;
                } else {
                    html += `  <div class="bk-hold-msg">확인한 뒤 확정해 드리겠습니다.</div>`;
                    html += `  <button type="button" id="bkHoldBtn" class="bk-hold-btn"><span class="bk-hold-label">${state.isBooking ? '확정하는 중…' : '확정 · 길게 누르기'}</span></button>`;
                }
                html += '</div>';
            }
        }

        html += '  </div>'; // bk-right
        html += '</div>'; // bk-body

        panel.innerHTML = html;

        setupHoldButton();
    }

    let holdTimer = null;
    function setupHoldButton() {
        const btn = document.getElementById('bkHoldBtn');
        if (!btn) return;

        const startHold = (e) => {
            if (state.isBooking) return;
            e.preventDefault();
            btn.classList.add('is-holding');
            clearTimeout(holdTimer);
            holdTimer = setTimeout(() => {
                confirmBooking();
            }, 1000);
        };

        const cancelHold = () => {
            clearTimeout(holdTimer);
            btn.classList.remove('is-holding');
        };

        btn.addEventListener('pointerdown', startHold);
        btn.addEventListener('pointerup', cancelHold);
        btn.addEventListener('pointerleave', cancelHold);
        btn.addEventListener('pointercancel', cancelHold);
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    async function confirmBooking(replace) {
        if (state.isBooking) return;
        const relay = window.notionLedgerRelay();
        if (!relay) {
            state.staffMsg = '서버 설정 확인';
            renderStaffBarOnly();
            return;
        }

        const snap = (typeof window.collectConsultation === 'function') ? window.collectConsultation() : {};
        const phone = String(snap.phone || '').replace(/\D/g, '');
        if (phone.length < 9) {
            state.staffMsg = '연락처를 먼저 적어 주세요';
            renderStaffBarOnly();
            return;
        }

        const pick = (typeof window.getBookingPick === 'function') ? window.getBookingPick() : null;
        if (!pick || !pick.start) return;

        const settings = loadSettings();
        state.isBooking = true;
        const btn = document.getElementById('bkHoldBtn');
        if (btn) {
            btn.classList.remove('is-holding');
            btn.innerHTML = '<span class="bk-hold-label">확정하는 중…</span>';
        }

        const payload = bookPayload(phone, pick, settings, replace);      // 237번: 리담 서버 /app/booking (열쇠는 머리말로)

        try {
            const res = await window.redamServerFetch('/app/booking', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            state.isBooking = false;

            if (data && data.ok) {
                pick.confirmed = true;
                if (typeof window.setBookingPick === 'function') window.setBookingPick(pick);
                state.staffMsg = '';
                const busy = await fetchBusy(true);
                renderModal(busy);
                return;
            }

            const reason = (data && data.reason) || 'error';
            if (reason === 'has_date') {
                const atDate = new Date(data.at);
                const isPm = atDate.getHours() >= 12;
                let h = atDate.getHours();
                if (h > 12) h -= 12;
                const m = String(atDate.getMinutes()).padStart(2, '0');
                const atStr = `${atDate.getMonth() + 1}월 ${atDate.getDate()}일 ${isPm ? '오후' : '오전'} ${h}:${m}`;
                if (await askConfirm(`장부에 이미 시공일(${atStr})이 있습니다. 새 시간으로 바꿀까요?`)) {      // 253번
                    confirmBooking(true);
                    return;
                }
            } else if (reason === 'taken') {
                state.staffMsg = '방금 그 시간에 다른 예약이 들어왔습니다';
                pick.confirmed = false;
                if (typeof window.setBookingPick === 'function') window.setBookingPick(pick);
                state.selectedTime = null;
                const busy = await fetchBusy(true);
                renderModal(busy);
                return;
            } else if (reason === 'not_found') {
                const last4 = phone.slice(-4);
                state.staffMsg = `장부에서 연락처 끝 ${last4} 줄을 못 찾았어요`;
            } else if (reason === 'many') {
                state.staffMsg = '장부에 같은 연락처 줄이 여럿이에요';
            } else if (reason === 'phone') {
                state.staffMsg = '연락처를 먼저 적어 주세요';
            } else if (reason === 'time') {
                state.staffMsg = '이미 지난 시간입니다';
            } else if (reason === 'secret' || reason === 'setup' || reason === 'error' || reason === 'origin') {
                state.staffMsg = '서버 설정 확인';
            } else {
                state.staffMsg = '서버 설정 확인';
            }
            if (btn) btn.textContent = '확정 · 길게 누르기';
            renderStaffBarOnly();
        } catch (e) {
            state.isBooking = false;
            state.staffMsg = '인터넷 연결 확인';
            if (btn) btn.textContent = '확정 · 길게 누르기';
            renderStaffBarOnly();
        }
    }

    function renderStaffBarOnly() {
        const bar = document.querySelector('.bk-staff');
        if (bar) bar.innerHTML = renderStaffBar();
    }

    async function open() {
        const settings = loadSettings();
        state.travel = settings.travel;
        state.installMinutes = computeInitialInstallMinutes();
        state.unlocked = false;
        state.staffMsg = '';
        state.canPage = true;      // 279번: 열 때마다 서버가 from을 아는지 다시 봄
        state.paging = false;
        state.page = 0;

        const pick = (typeof window.getBookingPick === 'function') ? window.getBookingPick() : null;
        if (pick && pick.start) {
            const pickDate = new Date(pick.start);
            state.selectedDateStr = toDateStr(pickDate);
            state.selectedTime = pick.start;
            const t0 = new Date();
            const dayN = Math.round((new Date(pickDate.getFullYear(), pickDate.getMonth(), pickDate.getDate()) - new Date(t0.getFullYear(), t0.getMonth(), t0.getDate())) / 864e5);
            state.page = Math.max(0, Math.min(MAX_PAGE, Math.floor((dayN - 1) / PAGE_DAYS)));      // 279번: 잡아 둔 날이 든 3주부터 보여 줌 (지난 날이면 첫 3주)
            if (Number.isFinite(pick.travel)) state.travel = pick.travel;
            if (Number.isFinite(pick.minutes)) state.installMinutes = pick.minutes;
        } else {
            state.selectedDateStr = null;
            state.selectedTime = null;
        }

        let panel = document.getElementById('bookPanel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'bookPanel';
            panel.className = 'bk-panel';
            document.body.appendChild(panel);
        }

        panel.innerHTML = `
            <div class="bk-bar">
                <button type="button" class="bk-back" onclick="window.redamBooking.close()">← 견적서</button>
                <div class="bk-staff">${renderStaffBar()}</div>
            </div>
            <div class="bk-body" style="align-items:center; justify-content:center;">
                <div class="bk-empty-msg">빈 시간을 확인하고 있습니다.</div>
            </div>
        `;

        const busy = await fetchBusy(false);
        renderModal(busy);
    }

    function close() {
        const panel = document.getElementById('bookPanel');
        if (panel) panel.remove();
        state.unlocked = false;
    }

    function selectDate(dateStr) {
        state.selectedDateStr = dateStr;
        state.selectedTime = null;
        renderModal(cacheBusy);
    }

    function selectTime(timeMs) {
        state.selectedTime = timeMs;
        renderModal(cacheBusy);
    }

    function chooseTime() {
        if (!state.selectedTime) return;
        const pick = {
            start: state.selectedTime,
            minutes: state.installMinutes,
            travel: state.travel,
            confirmed: false
        };
        if (typeof window.setBookingPick === 'function') {
            window.setBookingPick(pick);
        }
        renderModal(cacheBusy);
    }

    function cycleTravel() {
        state.travel = nextTravel(state.travel);      // 결정 #696
        renderModal(cacheBusy);
    }

    function cycleInstall() {
        state.installMinutes = nextInstall(state.installMinutes);
        renderModal(cacheBusy);
    }

    function toggleLock() {
        state.unlocked = !state.unlocked;
        renderModal(cacheBusy);
    }

    async function movePage(step) {      // 279번: 3주씩 앞뒤로 — 오늘 이전 · 끝 너머 · 옛 서버에서는 안 넘어감
        if (state.paging) return;
        const next = state.page + step;
        if (next < 0 || next > MAX_PAGE || (step > 0 && !state.canPage)) return;
        state.paging = true;
        state.page = next;
        state.selectedDateStr = null;
        state.selectedTime = null;
        const busy = await fetchBusy(false);
        state.paging = false;
        renderModal(busy);
    }

    async function refreshBusy() {
        const busy = await fetchBusy(true);
        renderModal(busy);
    }

    // 333번(문서 #741 ③): 계약 흐름(contract-flow.js)의 '시공 가능일'이 같은 셈을 씀 — 설정 · 처음 시공 시간 · 바쁜 시간 받기 · 빈 시간 셈 · 확정
    //  바쁜 시간은 화면과 따로(이 창의 3주 받아 둔 것을 안 건드림). 확정 답은 서버 답 그대로({ ok } 또는 { ok:false, reason, at })
    window.redamBookingEngine = {
        settings: loadSettings,
        installMinutes: computeInitialInstallMinutes,
        nextTravel: nextTravel,      // 결정 #696: 계약 흐름도 이 규칙으로
        nextInstall: nextInstall,      // 정리(AI 할 일 #274): 계약 흐름도 이 규칙으로
        slots: computeAvailableSlotsForDate,
        async busy(fromStr, days) {
            const settings = loadSettings();
            const res = await window.redamServerFetch(slotsPath(fromStr, Math.max(1, Math.min(42, days | 0)), settings));
            const data = await res.json().catch(() => null);
            if (!res.ok || !data || !data.ok || !Array.isArray(data.busy)) throw new Error('slots');
            const gotStr = Number.isFinite(data.from) ? new Date(data.from + 9 * 3600e3).toISOString().slice(0, 10) : '';
            return { busy: data.busy, from: gotStr, personal: data.personal !== false };
        },
        async book(pick, replace) {
            const settings = loadSettings();
            const snap = (typeof window.collectConsultation === 'function') ? window.collectConsultation() : {};
            const payload = bookPayload(String(snap.phone || '').replace(/\D/g, ''), pick, settings, replace);
            const res = await window.redamServerFetch('/app/booking', { method: 'POST', body: JSON.stringify(payload) });
            return (await res.json().catch(() => null)) || { ok: false, reason: 'error' };
        }
    };

    window.redamBooking = {
        open,
        close,
        ready,
        initSettings: initSettingsUI,
        saveSettings: saveSettingsFromUI,
        forPack: settingsForPack,      // 결정 #708: 팩 ticket.booking
        fromPack: applySettingsFromPack,
        toggleDow,
        selectDate,
        selectTime,
        chooseTime,
        cycleTravel,
        cycleInstall,
        toggleLock,
        refreshBusy,
        movePage
    };
})();
