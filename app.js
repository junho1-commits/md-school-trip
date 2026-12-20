// ============================================================
// 감천문화마을 수학여행 탐험 앱 - 메인 앱 모듈
// ============================================================

const App = (() => {
  let currentPage = 'home';
  let selectedDay = 'oct8';
  let photoAskPending = false;
  let openLandmarkId = null;
  const DAY_STORAGE_KEY = 'busan_trip_selected_day';

  // ── 초기화 ────────────────────────────────────────────
  function init() {
    renderEtiquette();
    renderTimeline();
    renderFeatures();
    renderLandmarkGrid();
    Quiz.init();
    Progress.render();
    selectDay(getInitialDay(), { scroll: false });

    // 위치 감시 시작 (좌표는 기기 밖으로 나가지 않는다)
    Geo.start(showBoundaryAlert, refreshVisitBadge);

    // Padlet에 다녀온 뒤 앱으로 돌아오면 사진을 올렸는지 한 번 물어본다
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !photoAskPending) return;
      photoAskPending = false;
      if (Progress.getPhotoCount() >= Progress.PHOTO_TOTAL) return;
      setTimeout(askPhotoUploaded, 500);
    });

    // 히어로 이미지 로드 실패 시 그라데이션 대체
    const heroImg = document.getElementById('hero-image');
    if (heroImg) {
      heroImg.onerror = () => {
        heroImg.parentElement.style.background =
          'linear-gradient(135deg, #FFB74D, #FF8A80, #CE93D8, #64B5F6)';
        heroImg.style.display = 'none';
      };
    }
  }

  function dayFromDeviceDate() {
    const now = new Date();
    if (now.getMonth() !== 9) return null;
    if (now.getDate() === 7) return 'oct7';
    if (now.getDate() === 8) return 'oct8';
    return null;
  }

  function getInitialDay() {
    const deviceDay = dayFromDeviceDate();
    if (deviceDay) return deviceDay;

    try {
      const saved = localStorage.getItem(DAY_STORAGE_KEY);
      if (saved === 'oct7' || saved === 'oct8') return saved;
    } catch {
      // 저장소를 사용할 수 없어도 기본 일정은 표시한다.
    }
    return 'oct8';
  }

  function selectDay(dayId, options = {}) {
    if (dayId !== 'oct7' && dayId !== 'oct8') return;
    const shouldScroll = options.scroll !== false;
    selectedDay = dayId;

    try {
      localStorage.setItem(DAY_STORAGE_KEY, dayId);
    } catch {
      // 저장 실패 시에도 현재 화면 선택은 유지한다.
    }

    document.querySelectorAll('.day-choice').forEach(card => {
      const isSelected = card.dataset.day === dayId;
      card.classList.toggle('selected', isSelected);
      card.setAttribute('aria-pressed', String(isSelected));
      const link = card.querySelector('.day-link');
      if (link) link.textContent = isSelected ? '선택됨 · 아래에서 확인' : '이 날짜 선택';
    });

    document.querySelectorAll('.day-home-panel').forEach(panel => {
      panel.hidden = panel.id !== `day-home-${dayId}`;
    });

    const tabBar = document.getElementById('main-tab-bar');
    if (tabBar) tabBar.hidden = dayId !== 'oct8';

    const app = document.getElementById('app');
    if (app) app.classList.toggle('day-oct7-mode', dayId === 'oct7');

    const selectedCard = document.querySelector(`.day-choice[data-day="${dayId}"]`);
    const grid = document.querySelector('.day-choice-grid');
    const deviceDay = dayFromDeviceDate();
    if (!shouldScroll && deviceDay === dayId && selectedCard && grid) {
      grid.prepend(selectedCard);
    }

    const heroSub = document.querySelector('.hero-overlay p');
    if (heroSub) {
      heroSub.textContent = dayId === 'oct7'
        ? '10월 7일(수) · 도심 체험과 미디어아트의 날'
        : '10월 8일(목) · 부산 명소와 감천문화마을 탐험의 날';
    }

    if (shouldScroll) {
      const panel = document.getElementById(`day-home-${dayId}`);
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ── 페이지 네비게이션 ──────────────────────────────────
  function navigateTo(pageId) {
    if (currentPage === pageId) return;

    // 페이지 전환
    document.querySelectorAll('.page').forEach(page => {
      page.classList.remove('active');
    });
    const targetPage = document.getElementById(`page-${pageId}`);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    // 탭 버튼 활성화
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === pageId);
    });

    currentPage = pageId;

    // 지도 페이지 진입 시 맵 초기화
    if (pageId === 'map') {
      // display 전환이 렌더링에 반영된 후 맵 초기화/리레이아웃
      setTimeout(() => {
        MapModule.init();
      }, 50);
    }

    // 퀴즈 페이지 진입 시 상태 갱신
    if (pageId === 'quiz') {
      Quiz.renderStampCollection();
      Quiz.renderQuizzes();
    }

    // 이야기 페이지 진입 시 기본 탭(유래와 역사)을 읽은 것으로 기록
    if (pageId === 'story') {
      Progress.addStory('history');
    }

    // 홈 페이지 진입 시 탐험 기록 갱신
    if (pageId === 'home') {
      Progress.render();
    }

    // 페이지 맨 위로 스크롤
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function scrollToDayPicker() {
    navigateTo('home');
    const picker = document.querySelector('.day-picker');
    if (picker) picker.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ── 이야기 서브탭 전환 ─────────────────────────────────
  function switchStoryTab(tabId) {
    // 탭 버튼 활성화
    document.querySelectorAll('.story-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.storyTab === tabId);
    });

    // 콘텐츠 전환
    document.querySelectorAll('.story-content').forEach(content => {
      content.style.display = 'none';
    });
    const target = document.getElementById(`story-${tabId}`);
    if (target) target.style.display = 'block';

    // 탭을 열어본 것을 탐험 기록에 반영
    Progress.addStory(tabId);
    Progress.render();
  }

  // ── 에티켓 렌더링 ─────────────────────────────────────
  function renderEtiquette() {
    const container = document.getElementById('etiquette-list');
    if (!container) return;

    const { ETIQUETTE } = window.AppData;
    container.innerHTML = ETIQUETTE.map(item => `
      <li class="etiquette-item">
        <span class="etiquette-dot" aria-hidden="true"></span>
        <span>${item.text}</span>
      </li>
    `).join('');
  }

  // ── 타임라인 렌더링 ───────────────────────────────────
  function renderTimeline() {
    const container = document.getElementById('timeline-container');
    if (!container) return;

    const { HISTORY_TIMELINE } = window.AppData;
    container.innerHTML = HISTORY_TIMELINE.map(item => `
      <div class="timeline-item">
        <div class="timeline-dot" style="background: ${item.color};"></div>
        <span class="timeline-year">${item.year}</span>
        <div class="timeline-card" style="border-left-color: ${item.color};">
          <h4>${item.title}</h4>
          <p>${item.description}</p>
        </div>
      </div>
    `).join('');
  }

  // ── 마을 특징 렌더링 ──────────────────────────────────
  function renderFeatures() {
    const container = document.getElementById('features-grid');
    if (!container) return;

    const { VILLAGE_FEATURES } = window.AppData;
    container.innerHTML = VILLAGE_FEATURES.map(feat => `
      <div class="feature-card">
        <h4>${feat.title}</h4>
        <p>${feat.description}</p>
      </div>
    `).join('');
  }

  // ── 명소 도감 그리드 렌더링 ────────────────────────────
  function renderLandmarkGrid() {
    const container = document.getElementById('landmark-grid');
    if (!container) return;

    const { LANDMARKS } = window.AppData;
    container.innerHTML = LANDMARKS.map(lm => {
      // 카테고리별 배경 그라데이션
      const bgGradients = {
        '편의시설': 'linear-gradient(135deg, #E0F7FA, #B2EBF2)',
        '포토존': 'linear-gradient(135deg, #FFF3E0, #FFE0B2)',
        '전망대': 'linear-gradient(135deg, #E3F2FD, #BBDEFB)',
        '문화공간': 'linear-gradient(135deg, #F3E5F5, #E1BEE7)',
        '체험/쇼핑': 'linear-gradient(135deg, #FFFDE7, #FFF9C4)',
        '역사유적': 'linear-gradient(135deg, #E0F2F1, #B2DFDB)'
      };

      return `
        <div class="landmark-card" onclick="App.openLandmarkDetail('${lm.id}')">
          <div class="landmark-card-img" style="background: ${bgGradients[lm.category] || bgGradients['편의시설']};">
            <img src="${lm.image}" alt="${lm.name}" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
            <span class="image-fallback" style="display:none;">${lm.name.slice(0, 2)}</span>
          </div>
          <div class="landmark-card-body">
            <h4>${lm.name}</h4>
            <span class="landmark-card-tag" style="background: ${lm.categoryColor};">${lm.category}</span>
            ${lm.warning ? '<span class="landmark-card-tag landmark-warn-tag">선생님과 함께</span>' : ''}
            <p class="landmark-card-desc">${lm.shortDesc}</p>
          </div>
        </div>
      `;
    }).join('');
  }

  // ── 명소 상세 모달 ────────────────────────────────────
  function openLandmarkDetail(landmarkId) {
    const { LANDMARKS } = window.AppData;
    const landmark = LANDMARKS.find(lm => lm.id === landmarkId);
    if (!landmark) return;

    openLandmarkId = landmarkId;

    const modal = document.getElementById('detail-modal');
    const heroEl = document.getElementById('modal-hero');
    const bodyEl = document.getElementById('modal-body');

    if (!modal || !heroEl || !bodyEl) return;

    // 카테고리별 배경
    const bgGradients = {
      '편의시설': 'linear-gradient(135deg, #E0F7FA, #B2EBF2)',
      '포토존': 'linear-gradient(135deg, #FFF3E0, #FFE0B2)',
      '전망대': 'linear-gradient(135deg, #E3F2FD, #BBDEFB)',
      '문화공간': 'linear-gradient(135deg, #F3E5F5, #E1BEE7)',
      '체험/쇼핑': 'linear-gradient(135deg, #FFFDE7, #FFF9C4)',
      '역사유적': 'linear-gradient(135deg, #E0F2F1, #B2DFDB)'
    };

    heroEl.style.background = bgGradients[landmark.category] || bgGradients['편의시설'];
    heroEl.innerHTML = `
      <img src="${landmark.image}" alt="${landmark.name}" decoding="async" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
      <span class="image-fallback" style="display:none;">${landmark.name.slice(0, 2)}</span>
    `;

    bodyEl.innerHTML = `
      <h2>${landmark.name}</h2>
      <span class="modal-category-tag" style="background: ${landmark.categoryColor};">${landmark.category}</span>
      ${landmark.warning ? `<div class="modal-warn">${landmark.warning}</div>` : ''}

      <div class="modal-section">
        <h3>소개</h3>
        <p>${landmark.description}</p>
      </div>

      <div class="modal-section">
        <h3>역사 이야기</h3>
        <p>${landmark.history}</p>
      </div>

      <div class="modal-section">
        <h3>관람 팁</h3>
        <div class="modal-tip">${landmark.tips}</div>
      </div>

      ${renderVisitControl(landmark)}

      <a class="modal-btn modal-btn-primary"
         style="display:block;text-decoration:none;margin-top:var(--space-sm);"
         href="${window.AppData.PADLET_URL}" target="_blank" rel="noopener noreferrer"
         onclick="App.markPhotoPending()">
        사진 게시판 열기
      </a>
      <p class="photo-link-note">보호자 동의를 받은 사진만 게시하고, 친구들의 실명은 적지 마세요.</p>

      <div class="modal-actions" style="margin-top:var(--space-sm);">
        <button class="modal-btn modal-btn-secondary" onclick="App.navigateToMapAndFocus('${landmark.id}')">
          지도에서 보기
        </button>
        <button class="modal-btn modal-btn-secondary" onclick="App.closeModal()">
          닫기
        </button>
      </div>
    `;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  /**
   * 모달 닫기
   */
  function closeModal(event) {
    // 이벤트가 있으면 오버레이 클릭인지 확인
    if (event && event.target !== event.currentTarget) return;

    const modal = document.getElementById('detail-modal');
    if (modal) {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }
    openLandmarkId = null;
  }

  /**
   * 지도 탭으로 이동하고 특정 명소 포커스
   */
  function navigateToMapAndFocus(landmarkId) {
    closeModal();
    navigateTo('map');
    setTimeout(() => {
      MapModule.focusLandmark(landmarkId);
    }, 500);
  }

  /**
   * 지도 탭으로 이동하고 집결지 포커스
   */
  function navigateToMapAndFocusMeeting() {
    closeModal();
    navigateTo('map');
    setTimeout(() => {
      MapModule.moveToMeetingPoint();
    }, 500);
  }

  /**
   * 지도 탭으로 이동하고 제한선 포커스
   */
  function navigateToMapAndFocusBoundary() {
    closeModal();
    navigateTo('map');
    setTimeout(() => {
      MapModule.moveToBoundaryPoint();
    }, 500);
  }

  /**
   * 모이는 장소 상세 모달 열기
   */
  function openMeetingDetail() {
    const { MEETING_POINT } = window.AppData;
    if (!MEETING_POINT) return;

    const modal = document.getElementById('detail-modal');
    const heroEl = document.getElementById('modal-hero');
    const bodyEl = document.getElementById('modal-body');

    if (!modal || !heroEl || !bodyEl) return;

    heroEl.style.background = 'linear-gradient(135deg, #FFEBEE, #FFF3E0)';
    heroEl.innerHTML = `
      <img src="${MEETING_POINT.image}" alt="${MEETING_POINT.name}" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';this.nextElementSibling.style.display='block';">
      <span class="image-fallback" style="display:none;">집결지</span>
    `;

    bodyEl.innerHTML = `
      <h2>${MEETING_POINT.name}</h2>
      <span class="modal-category-tag" style="background: #FF5252;">모이는 장소 (${MEETING_POINT.time})</span>

      <div class="modal-section">
        <h3>상세 위치</h3>
        <p>${MEETING_POINT.detail}</p>
      </div>

      <div class="modal-section">
        <h3>모이는 시간</h3>
        <div class="modal-tip" style="background:#FFEBEE;color:#D32F2F;font-weight:bold;">
          오후 4:50 (16:50)까지 이 장소로 모두 모여주세요!<br>
          <span style="font-size:0.85rem;font-weight:normal;color:#5D4037;">(15:40 ~ 16:50 감천문화마을 탐험 및 집결, 인원 점검 후 17:00에 버스 탑승하여 학교로 출발합니다)</span>
        </div>
      </div>

      <div class="modal-actions">
        <button class="modal-btn modal-btn-primary" onclick="App.navigateToMapAndFocusMeeting()">
          지도에서 위치 보기
        </button>
        <button class="modal-btn modal-btn-secondary" onclick="App.closeModal()">
          닫기
        </button>
      </div>
    `;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  /**
   * 수학여행 전체 일정 모달 열기
   */
  function openScheduleDetail(dayId = 'oct8') {
    const { TRIP_DAYS } = window.AppData;
    const selectedDay = TRIP_DAYS && TRIP_DAYS[dayId];
    if (!selectedDay) return;
    const { schedule: tripSchedule } = selectedDay;

    const modal = document.getElementById('detail-modal');
    const heroEl = document.getElementById('modal-hero');
    const bodyEl = document.getElementById('modal-body');

    if (!modal || !heroEl || !bodyEl) return;

    heroEl.style.background = selectedDay.theme === 'indoor'
      ? 'linear-gradient(135deg, #ECE8F5, #D9E8F2)'
      : 'linear-gradient(135deg, #DDEBF2, #E4EFE9)';
    heroEl.innerHTML = `
      <div class="modal-graphic"><svg><use href="#${selectedDay.theme === 'indoor' ? 'icon-game' : 'icon-coast'}"></use></svg></div>
    `;

    const scheduleListHtml = tripSchedule.map(item => `
      <div class="schedule-timeline-item ${item.highlight ? 'highlight' : ''}">
        <div class="schedule-time-badge">${item.time} <span class="schedule-duration">(${item.duration})</span></div>
        <div class="schedule-item-content">
          <div class="schedule-item-title">
            <strong>${item.title}</strong>
          </div>
          <p class="schedule-item-desc">${item.desc}</p>
        </div>
      </div>
    `).join('');

    bodyEl.innerHTML = `
      <h2>${selectedDay.label}</h2>
      <span class="modal-category-tag" style="background: var(--color-sky);">${selectedDay.date} (${selectedDay.weekday})</span>
      <p class="schedule-modal-summary">${selectedDay.summary}</p>

      <div class="modal-section" style="margin-top:var(--space-md);">
        <p style="font-size:0.85rem;color:var(--text-light);margin-bottom:var(--space-md);">
          안전하고 즐거운 수학여행을 위해 시간 약속을 잘 지켜주세요.
        </p>
        <div class="schedule-timeline-list">
          ${scheduleListHtml}
        </div>
      </div>

      <div class="modal-actions" style="margin-top:var(--space-lg);">
        <button class="modal-btn modal-btn-secondary" onclick="App.closeModal()">
          닫기
        </button>
      </div>
    `;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  // ── 명소 방문 체크 ────────────────────────────────────

  /**
   * 방문 체크 버튼(또는 완료 표시) HTML
   */
  function renderVisitControl(landmark) {
    if (Progress.hasVisited(landmark.id)) {
      return '<div class="visit-done">방문 기록 완료</div>';
    }
    const badge = Geo.isNear(landmark)
      ? '<span class="visit-badge">위치 확인됨</span>'
      : '';
    return `
      <button class="visit-btn" id="visit-btn" onclick="App.markVisited('${landmark.id}')">
        방문 기록하기 ${badge}
      </button>
    `;
  }

  /**
   * 위치가 갱신되면 열려 있는 명소 모달의 배지를 다시 그린다
   */
  function refreshVisitBadge() {
    if (!openLandmarkId) return;
    const btn = document.getElementById('visit-btn');
    if (!btn) return;

    const { LANDMARKS } = window.AppData;
    const landmark = LANDMARKS.find(lm => lm.id === openLandmarkId);
    if (!landmark) return;

    const hasBadge = !!btn.querySelector('.visit-badge');
    const near = Geo.isNear(landmark);
    if (near && !hasBadge) {
      btn.insertAdjacentHTML('beforeend', '<span class="visit-badge">위치 확인됨</span>');
    } else if (!near && hasBadge) {
      btn.querySelector('.visit-badge').remove();
    }
  }

  /**
   * 방문 기록 저장 후 모달을 다시 그린다
   */
  function markVisited(landmarkId) {
    const landmark = window.AppData.LANDMARKS.find(lm => lm.id === landmarkId);
    if (!landmark) return;

    const confirmVisit = () => {
      const distance = Geo.distanceTo(landmark);
      if (distance === null || distance > Geo.NEAR_RADIUS_M) {
        showAlert({
          tone: 'info',
          title: '명소 가까이에서 확인해 주세요',
          msg: `현재 위치가 ${landmark.name} 주변 ${Geo.NEAR_RADIUS_M}m 안에 들어오면 방문 기록을 남길 수 있어요. GPS 오차가 크면 잠시 후 다시 시도해 주세요.`,
          buttons: [{ label: '확인', primary: true, onClick: closeAlert }]
        });
        return;
      }

      Progress.addVisit(landmarkId);
      Progress.render();
      openLandmarkDetail(landmarkId);
    };

    if (Geo.getLastPosition()) {
      confirmVisit();
      return;
    }

    showAlert({
      tone: 'location',
      title: '현재 위치를 확인할게요',
      msg: '방문 기록은 명소 가까이에서만 남길 수 있어요. 위치 권한을 허용한 뒤 다시 확인해 주세요.',
      buttons: [
        {
          label: '위치 확인',
          primary: true,
          onClick: () => {
            closeAlert();
            Geo.refresh(confirmVisit, () => showAlert({
              tone: 'danger',
              title: '위치를 확인하지 못했어요',
              msg: '브라우저의 위치 권한과 인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
              buttons: [{ label: '확인', primary: true, onClick: closeAlert }]
            }));
          }
        },
        { label: '취소', onClick: closeAlert }
      ]
    });
  }

  // ── 공용 알림 ────────────────────────────────────────

  function showAlert({ tone = 'info', title, msg, buttons }) {
    const overlay = document.getElementById('app-alert');
    const markEl = document.getElementById('alert-mark');
    const titleEl = document.getElementById('alert-title');
    const msgEl = document.getElementById('alert-msg');
    const actionsEl = document.getElementById('alert-actions');
    if (!overlay || !actionsEl) return;

    if (markEl) {
      markEl.className = `alert-mark alert-mark-${tone}`;
      markEl.textContent = tone === 'danger' ? '!' : tone === 'location' ? '◎' : 'i';
    }
    titleEl.textContent = title;
    msgEl.textContent = msg;

    actionsEl.innerHTML = '';
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.className = `modal-btn ${b.primary ? 'modal-btn-primary' : 'modal-btn-secondary'}`;
      btn.textContent = b.label;
      btn.addEventListener('click', b.onClick);
      actionsEl.appendChild(btn);
    });

    overlay.classList.add('open');
  }

  function closeAlert() {
    const overlay = document.getElementById('app-alert');
    if (overlay) overlay.classList.remove('open');
  }

  /**
   * 탐험 제한선을 벗어난 순간 1회 경고
   */
  function showBoundaryAlert() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    showAlert({
      tone: 'danger',
      title: '너무 멀리 왔어요!',
      msg: '탐험 제한선을 벗어났어요. 마을 쪽으로 다시 올라와 주세요.',
      buttons: [{ label: '알겠어요', primary: true, onClick: closeAlert }]
    });
  }

  /**
   * Padlet에 다녀온 뒤 사진을 올렸는지 확인
   */
  function askPhotoUploaded() {
    showAlert({
      tone: 'info',
      title: '사진 올렸나요?',
      msg: '우리 조 사진을 올렸다면 눌러 주세요. 탐험 기록에 반영돼요!',
      buttons: [
        {
          label: '네, 올렸어요',
          primary: true,
          onClick: () => {
            Progress.addPhoto();
            Progress.render();
            closeAlert();
          }
        },
        { label: '아직이요', onClick: closeAlert }
      ]
    });
  }

  function markPhotoPending() {
    photoAskPending = true;
  }

  /**
   * 사진 미션 안내 모달 열기
   */
  function openPhotoMission() {
    const { PADLET_URL } = window.AppData;
    const modal = document.getElementById('detail-modal');
    const heroEl = document.getElementById('modal-hero');
    const bodyEl = document.getElementById('modal-body');

    if (!modal || !heroEl || !bodyEl) return;

    heroEl.style.background = 'linear-gradient(135deg, #FFF3E0, #FFE0B2)';
    heroEl.innerHTML = `
      <div class="modal-graphic"><svg><use href="#icon-camera"></use></svg></div>
    `;

    bodyEl.innerHTML = `
      <h2>사진 미션</h2>
      <span class="modal-category-tag" style="background: #FFB74D;">조별 2장</span>

      <div class="modal-section">
        <h3>어떻게 하나요?</h3>
        <p>명소 <strong>5곳 중에서 2곳</strong>을 골라, 우리 조 사진을 찍어 올려요. 어디를 고를지는 조에서 의논해서 정하면 돼요!</p>
      </div>

      <div class="modal-section">
        <h3>올릴 때 꼭 지켜요</h3>
        <div class="modal-tip">
          사진은 <strong>우리 반 칸</strong>에 올려 주세요.<br>
          게시글에는 친구들의 실명을 적지 말고 <strong>반과 조 번호</strong>만 적어 주세요.<br><br>
          예) <strong>6학년 1반 3조</strong>
        </div>
      </div>

      <p class="privacy-note">보호자의 사진 활용 동의를 받은 학생만 촬영하고 게시해 주세요. 게시물은 외부 서비스인 Padlet에 저장됩니다.</p>

      <div class="modal-actions">
        <a class="modal-btn modal-btn-primary" style="display:block;text-decoration:none;"
           href="${PADLET_URL}" target="_blank" rel="noopener noreferrer"
           onclick="App.markPhotoPending()">
          사진 게시판 열기
        </a>
        <button class="modal-btn modal-btn-secondary" onclick="App.closeModal()">
          닫기
        </button>
      </div>
    `;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  // ── 초기화 실행 ───────────────────────────────────────
  // DOM 로드 완료 후 초기화
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    navigateTo,
    selectDay,
    scrollToDayPicker,
    switchStoryTab,
    openLandmarkDetail,
    openMeetingDetail,
    openScheduleDetail,
    openPhotoMission,
    markVisited,
    markPhotoPending,
    closeModal,
    navigateToMapAndFocus,
    navigateToMapAndFocusMeeting,
    navigateToMapAndFocusBoundary
  };
})();

// 전역으로 노출
window.App = App;
