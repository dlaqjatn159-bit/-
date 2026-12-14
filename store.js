(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['store.js']='20261537';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// store.js — 저장 핵심(코드 정리 2단계 · 문서 #1021 · AI 할 일 #274)
//  앱이 이 기기(브라우저 저장소)에 남기는 것은 모두 여기 한 곳을 지나갑니다. 다른 파일은 localStorage를 직접 부르지 않고 RedamStore만 부릅니다.
//  get · set · remove는 브라우저 저장소를 그대로 부릅니다(실패하면 예전처럼 오류가 그대로 나감 — 부르는 쪽의 try가 받음). 동작은 정리 전과 같습니다.
//  KEYS: 열쇠마다 뜻 · 백업 파일(비공개 팩)에 담기는 칸 · 서버로 맞추는지. 새 열쇠를 만들면 여기에 한 줄을 꼭 더합니다.
//  사진(원단 사진)은 브라우저 저장소가 아니라 IndexedDB 'redam_photos'(fabric-photos.js)에 — 여기 KEYS 맨 아래 참고 줄.
(function () {
  'use strict';
  // 팩: 백업 파일(비공개 팩)에 담기는 칸 이름 · '서버'는 리담 서버와 맞추는 팩(301번)에도 담기는지
  //  '안 담음'은 일부러 기기에만 두는 것(까닭을 같이 적음)
  var KEYS = {
    // ── 원단 · 원가 · 색 (팩에 담김 · 서버와 맞춤) ──
    redam_fabrics_v1: { 뜻: '원단 정보(판매가 · 원단 목록)', 팩: 'fabrics', 서버: true },
    redam_private_v1: { 뜻: '원가 규칙과 원단별 원가(직원 화면)', 팩: 'rules · costs', 서버: true },
    redam_tags_v1: { 뜻: '사장님이 정한 원단 분류(언더톤 · 무드)', 팩: 'tags', 서버: true },
    redam_colors_v1: { 뜻: '원단별 색 번호와 색별 톤', 팩: 'colors', 서버: true },
    redam_numbers_v1: { 뜻: '리담 번호(원단 · 색)', 팩: 'redamNo', 서버: true },
    redam_colors_archive_v1: { 뜻: '옛 이름 색 보관', 팩: 'colorsArchive', 서버: true },
    redam_option_prices_v1: { 뜻: '가공 · 부자재 단가와 원가(29번)', 팩: 'prices', 서버: true },
    redam_multiples_v1: { 뜻: '배수(커튼 · 블라인드 · 부가세)', 팩: 'multiples', 서버: true },
    redam_sample_books_v1: { 뜻: '샘플북 목록', 팩: '서버 팩에만(sampleBooks)', 서버: true },
    // ── 견적서 글 · 설정 (팩 ticket 칸) ──
    redam_ticket_note_v1: { 뜻: '견적서 알림 글', 팩: 'ticket.note', 서버: true },
    redam_ticket_pay_v1: { 뜻: '견적서 결제 안내 글', 팩: 'ticket.pay', 서버: true },
    redam_ticket_custom_v1: { 뜻: '견적서 맞춤 글', 팩: 'ticket.custom', 서버: true },
    redam_ticket_supplier_v1: { 뜻: '견적서 공급자 글', 팩: 'ticket.supplier', 서버: true },
    redam_default_install_fee_v1: { 뜻: '새 상담의 기본 시공 · 출장비', 팩: 'ticket.fee(정한 적 있을 때만)', 서버: true },
    redam_quote_valid_days_v1: { 뜻: '견적 유효 기간(일)', 팩: 'ticket.valid', 서버: true },
    redam_light_stand_price_v1: { 뜻: '조명 스탠드 값(131번)', 팩: 'ticket.standPrice', 서버: true },
    redam_light_stand_fee_v1: { 뜻: '조명 스탠드 설치비(131번)', 팩: 'ticket.standFee', 서버: true },
    redam_booking_v1: { 뜻: '시공 날짜 잡기 설정(준비 기간 · 시간 · 이동 시간 · 쉬는 요일 · 막는 칸)', 팩: 'ticket.booking(정한 적 있을 때만, 결정 #708)', 서버: true },
    redam_small_order_limit_v1: { 뜻: '작은 주문 기준(230번)', 팩: 'ticket.smallOrder', 서버: true },
    // ── 상담 ──
    redam_history_v1: { 뜻: '지난 상담 기록', 팩: 'history(파일 백업에만 — 서버엔 상담마다 /app/consult로 따로)', 서버: false },
    redam_draft_v1: { 뜻: '작성 중인 상담 자동 저장', 팩: '안 담음(하던 것 — 저장하면 기록으로 들어감)', 서버: false },
    redam_consult_queue_v1: { 뜻: '서버에 못 보낸 상담(같은 상담은 마지막 것 하나)', 팩: '안 담음(보내면 비워짐)', 서버: false },
    redam_room_sync_queue_v1: { 뜻: '서버에 못 보낸 공용 방 모형(일시 끊김 보호, 490번)', 팩: '안 담음(보내면 비워짐)', 서버: false },
    // ── 이 기기에만 (일부러) ──
    redam_pin_v1: { 뜻: '직원 화면 PIN(해시)', 팩: '안 담음(기기마다)', 서버: false },
    redam_lock_min_v1: { 뜻: '직원 화면 잠금 시간', 팩: '안 담음(기기마다)', 서버: false },
    redam_server_v1: { 뜻: '리담 서버 주소 · 기기 열쇠', 팩: '안 담음(열쇠는 기기에만)', 서버: false },
    redam_color_tech_cfg_v1: { 뜻: '색 기준 시험 칸 값', 팩: '안 담음(시험용)', 서버: false },
    redam_room3d_drape_v2: { 뜻: '입체 방 겉커튼 주름 고르기(설정)', 팩: '안 담음', 서버: false },
    redam_sheer_wave_v1: { 뜻: '속커튼 주름 고르기(설정)', 팩: '안 담음', 서버: false },
    redam_room3d_gtao_v3: { 뜻: '입체 방 구석 그늘 켬 · 끔', 팩: '안 담음', 서버: false },
    // ── 다시 만들 수 있는 것 · 한 번 표시 ──
    redam_photo_list_v1: { 뜻: '있는 원단 사진 주소 목록(다음에 바로 쓰려고)', 팩: '안 담음(다시 셈)', 서버: false },
    redam_server_photos_v1: { 뜻: '서버에서 받은 원단 사진 표시', 팩: '안 담음(다시 받음)', 서버: false },
    redam_server_pack_v1: { 뜻: '서버 팩과 맞춘 기록(301번)', 팩: '안 담음', 서버: false },
    redam_backup_undo_v1: { 뜻: '불러오기 직전 상태(되돌리기 10단계, 52번)', 팩: '안 담음', 서버: false },
    redam_once_224: { 뜻: '224번 롤 한 번 고침 표시', 팩: '안 담음', 서버: false },
    // ── 옛것(읽고 옮긴 뒤 지움) ──
    curtain_fabric_db_v23: { 뜻: '구버전 앱이 남긴 자료(원가 포함 → 지움)', 팩: '안 담음', 서버: false },
    redam_notion_ledger_queue_v1: { 뜻: '옛 구글 중계로 못 보낸 금액(201번) — 처음 열 때 서버 줄로 옮기고 지움', 팩: '안 담음', 서버: false },
    // ── 시험 손님 도구(fake-guest.js — 앱 화면엔 안 불림) ──
    redam_fake_guest_judge_v1: { 뜻: '시험 손님: 원단별 판정', 팩: '안 담음', 서버: false },
    redam_fake_guest_colors_v1: { 뜻: '시험 손님: 고친 벽 · 바닥 색', 팩: '안 담음', 서버: false },
    redam_fake_guest_field_v1: { 뜻: '시험 손님: 현장 비교 무리', 팩: '안 담음', 서버: false },
    redam_fake_guest_expect_v1: { 뜻: '시험 손님: 원단별 예상', 팩: '안 담음', 서버: false }
    // 참고: 원단 사진 = IndexedDB 'redam_photos'(fabric-photos.js) · 입체 방 대각 미리보기 캐시 = IndexedDB 'redam_sp6_stills'(space.js, 498번) · 앱 파일 = 서비스 워커 저장소(sw.js) · 껍데기 앱 저장소는 앱 쪽(redamAppStore)
  };
  var unknown = {};
  function note(k) { if (!KEYS[k]) unknown[k] = (unknown[k] || 0) + 1; }
  window.RedamStore = {
    KEYS: KEYS,
    get: function (k) { note(k); return window.localStorage.getItem(k); },
    set: function (k, v) { note(k); window.localStorage.setItem(k, v); },
    remove: function (k) { note(k); window.localStorage.removeItem(k); },
    // 열쇠마다 지금 크기(글자 수) — 저장 공간을 볼 때. 목록에 없는 열쇠도 같이
    usage: function () {
      var out = {}, total = 0, i, k, v;
      try {
        for (i = 0; i < window.localStorage.length; i++) {
          k = window.localStorage.key(i); v = window.localStorage.getItem(k) || '';
          out[k] = { 크기: k.length + v.length, 목록: !!KEYS[k] }; total += k.length + v.length;
        }
      } catch (e) { return { 오류: String(e && e.message || e) }; }
      return { 합: total, 열쇠: out };
    },
    unknown: function () { return Object.assign({}, unknown); }      // 목록에 없는 열쇠를 부른 횟수(새 열쇠를 KEYS에 안 적었을 때 찾으려고)
  };
})();
