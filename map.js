// ============================================================
// 감천문화마을 수학여행 탐험 앱 - 카카오맵 모듈
// ============================================================

const MapModule = (() => {
  let map = null;
  let markers = [];
  let infoWindows = [];
  let currentInfoWindow = null;
  let isMapLoaded = false;
  let sdkLoadPromise = null;

  // 마커 색상 매핑
  const MARKER_COLORS = {
    '편의시설': '#6EC6CA',
    '포토존': '#FFB74D',
    '전망대': '#64B5F6',
    '문화공간': '#CE93D8',
    '체험/쇼핑': '#FFD54F',
    '역사유적': '#4DB6AC'
  };

  function loadKakaoSdk() {
    if (window.kakao && window.kakao.maps) return Promise.resolve();
    if (sdkLoadPromise) return sdkLoadPromise;

    const appKey = window.AppConfig && window.AppConfig.KAKAO_MAP_APP_KEY;
    if (!appKey || appKey.includes('YOUR_')) {
      return Promise.reject(new Error('카카오맵 JavaScript 키가 설정되지 않았습니다.'));
    }

    sdkLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeoutId = setTimeout(() => {
        reject(new Error('카카오맵 서버 응답 시간이 초과되었습니다.'));
      }, 12000);

      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`;
      script.async = true;
      script.dataset.kakaoMapSdk = 'true';
      script.onload = () => {
        clearTimeout(timeoutId);
        if (window.kakao && window.kakao.maps) resolve();
        else reject(new Error('JavaScript 키 또는 등록 도메인을 확인해 주세요.'));
      };
      script.onerror = () => {
        clearTimeout(timeoutId);
        reject(new Error('지도 SDK를 불러오지 못했습니다. 인터넷 연결과 등록 도메인을 확인해 주세요.'));
      };
      document.head.appendChild(script);
    });

    return sdkLoadPromise;
  }

  /**
   * 카카오맵 초기화
   */
  async function init() {
    const mapContainer = document.getElementById('kakao-map');
    const noKeyFallback = document.getElementById('map-no-key');

    if (map && isMapLoaded) {
      if (mapContainer) mapContainer.style.display = 'block';
      if (noKeyFallback) noKeyFallback.style.display = 'none';
      relayout();
      return;
    }

    try {
      await loadKakaoSdk();
    } catch (error) {
      sdkLoadPromise = null;
      console.warn('카카오맵 SDK 로드 실패:', error);
      showFallback(mapContainer, noKeyFallback, error.message);
      return;
    }

    // kakao 객체가 존재하는지 확인 (autoload=false면 kakao.maps.load만 존재)
    if (typeof kakao === 'undefined' || typeof kakao.maps === 'undefined') {
      console.warn('카카오맵 SDK가 로드되지 않았습니다. URL이 https://로 시작하는지 확인하세요.');
      showFallback(mapContainer, noKeyFallback, 'JavaScript 키와 등록 도메인을 확인해 주세요.');
      return;
    }

    try {
      const mapReadyTimeout = setTimeout(() => {
        if (!isMapLoaded) {
          showFallback(mapContainer, noKeyFallback, '지도 인증에 실패했습니다. JavaScript SDK 도메인에 현재 배포 주소를 등록해 주세요.');
        }
      }, 10000);

      kakao.maps.load(() => {
        try {
          clearTimeout(mapReadyTimeout);
          const { VILLAGE_CENTER } = window.AppData;

          const options = {
            center: new kakao.maps.LatLng(VILLAGE_CENTER.lat, VILLAGE_CENTER.lng),
            level: 3 // 충분히 확대된 레벨
          };

          map = new kakao.maps.Map(mapContainer, options);
          isMapLoaded = true;

          // display:none에서 초기화된 경우 크기 재계산
          setTimeout(() => {
            map.relayout();
            map.setCenter(new kakao.maps.LatLng(VILLAGE_CENTER.lat, VILLAGE_CENTER.lng));
          }, 200);

          // 지도 컨트롤 추가
          const zoomControl = new kakao.maps.ZoomControl();
          map.addControl(zoomControl, kakao.maps.ControlPosition.RIGHT);

          // 명소 마커 추가
          addLandmarkMarkers();

          // 집결지 마커 추가
          addMeetingPointMarker();

          // 탐험 제한선 마커 추가
          addBoundaryMarker();

          // 현재 위치 표시
          showCurrentLocation();

          // 하단 명소 칩 렌더링
          renderLandmarkChips();

          // 지도 리사이즈 대응
          window.addEventListener('resize', () => {
            if (map) map.relayout();
          });
        } catch (e) {
          clearTimeout(mapReadyTimeout);
          console.warn('카카오맵 초기화 실패:', e);
          showFallback(mapContainer, noKeyFallback, '지도를 초기화하지 못했습니다. JavaScript 키와 등록 도메인을 확인해 주세요.');
        }
      });
    } catch (e) {
      console.warn('카카오맵 로드 실패:', e);
      showFallback(mapContainer, noKeyFallback, '지도 SDK 실행에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  /**
   * 대체 화면 표시
   */
  function showFallback(mapContainer, noKeyFallback, message) {
    if (mapContainer) mapContainer.style.display = 'none';
    if (noKeyFallback) noKeyFallback.style.display = 'flex';
    const messageEl = document.getElementById('map-error-message');
    if (messageEl && message) messageEl.textContent = message;
    renderLandmarkChips();
  }

  /**
   * 명소 마커 추가
   */
  function addLandmarkMarkers() {
    if (!map) return;

    const { LANDMARKS } = window.AppData;

    LANDMARKS.forEach((landmark, index) => {
      const position = new kakao.maps.LatLng(landmark.lat, landmark.lng);

      // 커스텀 마커 콘텐츠
      const markerContent = document.createElement('div');
      markerContent.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        background: ${landmark.categoryColor};
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 3px 10px rgba(0,0,0,0.25);
        border: 2px solid white;
        cursor: pointer;
      `;

      const markerLabel = document.createElement('span');
      markerLabel.style.cssText = `
        transform: rotate(45deg);
        color: white;
        font-size: 0.8rem;
        font-weight: 800;
      `;
      markerLabel.textContent = String(index + 1);
      markerContent.appendChild(markerLabel);

      // CustomOverlay로 커스텀 마커 생성
      const customOverlay = new kakao.maps.CustomOverlay({
        position: position,
        content: markerContent,
        yAnchor: 1,
        zIndex: 3
      });

      customOverlay.setMap(map);
      markers.push(customOverlay);

      // 인포윈도우 생성
      const infoContent = `
        <div class="info-window">
          <h4>${landmark.name}</h4>
          <p>${landmark.shortDesc}</p>
          <a class="info-btn" onclick="App.openLandmarkDetail('${landmark.id}')">자세히 보기</a>
        </div>
      `;

      const infoWindow = new kakao.maps.InfoWindow({
        content: infoContent,
        removable: true
      });

      infoWindows.push(infoWindow);

      // 마커 클릭 이벤트
      markerContent.addEventListener('click', () => {
        if (currentInfoWindow) currentInfoWindow.close();
        // InfoWindow에는 Marker가 필요하므로 임시 마커 사용
        const tempMarker = new kakao.maps.Marker({ position });
        infoWindow.open(map, tempMarker);
        currentInfoWindow = infoWindow;
        map.panTo(position);
      });
    });
  }

  /**
   * 현재 위치 표시
   */
  function showCurrentLocation() {
    if (!map || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const locPosition = new kakao.maps.LatLng(lat, lng);

        // 현재 위치 마커
        const markerContent = document.createElement('div');
        markerContent.style.cssText = `
          width: 16px;
          height: 16px;
          background: #4285F4;
          border-radius: 50%;
          border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(66, 133, 244, 0.3), 0 2px 8px rgba(0,0,0,0.2);
          animation: pulse 2s infinite;
        `;

        // pulse 애니메이션 추가
        if (!document.getElementById('pulse-style')) {
          const style = document.createElement('style');
          style.id = 'pulse-style';
          style.textContent = `
            @keyframes pulse {
              0% { box-shadow: 0 0 0 4px rgba(66, 133, 244, 0.3), 0 2px 8px rgba(0,0,0,0.2); }
              50% { box-shadow: 0 0 0 8px rgba(66, 133, 244, 0.1), 0 2px 8px rgba(0,0,0,0.2); }
              100% { box-shadow: 0 0 0 4px rgba(66, 133, 244, 0.3), 0 2px 8px rgba(0,0,0,0.2); }
            }
          `;
          document.head.appendChild(style);
        }

        const currentOverlay = new kakao.maps.CustomOverlay({
          position: locPosition,
          content: markerContent,
          yAnchor: 0.5,
          zIndex: 5
        });

        currentOverlay.setMap(map);
      },
      (error) => {
        console.log('현재 위치를 가져올 수 없습니다:', error.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  }

  /**
   * 하단 명소 칩 렌더링
   */
  function renderLandmarkChips() {
    const container = document.getElementById('map-landmark-list');
    if (!container) return;

    const { LANDMARKS } = window.AppData;

    container.innerHTML = LANDMARKS.map((lm, index) => `
      <div class="map-landmark-chip" onclick="MapModule.focusLandmark('${lm.id}')" data-landmark-id="${lm.id}">
        <span class="chip-number">${index + 1}</span>
        <span>${lm.name}</span>
      </div>
    `).join('');

    setupChipInteraction();
    updateChipArrows();
  }

  // ── 하단 칩 좌우 이동 ─────────────────────────────────

  let chipEventsReady = false;

  function getChipList() {
    return document.getElementById('map-landmark-list');
  }

  /**
   * 화살표로 한 번에 화면의 70%만큼 이동
   */
  function scrollChips(direction) {
    const list = getChipList();
    if (!list) return;
    list.scrollBy({ left: direction * list.clientWidth * 0.7, behavior: 'smooth' });
  }

  /**
   * 스크롤 위치에 따라 화살표를 보이거나 숨긴다
   */
  function updateChipArrows() {
    const list = getChipList();
    const leftBtn = document.getElementById('chip-arrow-left');
    const rightBtn = document.getElementById('chip-arrow-right');
    if (!list || !leftBtn || !rightBtn) return;

    const max = list.scrollWidth - list.clientWidth;
    const scrollable = max > 4;
    leftBtn.hidden = !scrollable || list.scrollLeft <= 4;
    rightBtn.hidden = !scrollable || list.scrollLeft >= max - 4;
  }

  /**
   * 마우스 드래그로 좌우 이동.
   * 터치는 브라우저 기본 스크롤에 맡긴다 (둘 다 처리하면 두 배로 밀린다).
   */
  function setupChipInteraction() {
    const list = getChipList();
    if (!list || chipEventsReady) return;
    chipEventsReady = true;

    let dragging = false;
    let startX = 0;
    let startScroll = 0;
    let moved = 0;

    list.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      dragging = true;
      moved = 0;
      startX = e.clientX;
      startScroll = list.scrollLeft;
      list.classList.add('dragging');
    });

    list.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      list.scrollLeft = startScroll - dx;
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      list.classList.remove('dragging');
    }

    list.addEventListener('pointerup', endDrag);
    list.addEventListener('pointerleave', endDrag);
    list.addEventListener('pointercancel', endDrag);

    // 드래그한 직후에는 칩 클릭이 실행되지 않도록 막는다
    list.addEventListener('click', e => {
      if (moved > 8) {
        e.stopPropagation();
        e.preventDefault();
        moved = 0;
      }
    }, true);

    list.addEventListener('scroll', updateChipArrows);
    window.addEventListener('resize', updateChipArrows);
  }

  /**
   * 특정 명소로 이동
   */
  function focusLandmark(landmarkId) {
    const { LANDMARKS } = window.AppData;
    const landmark = LANDMARKS.find(lm => lm.id === landmarkId);
    if (!landmark) return;

    // 칩 활성화
    document.querySelectorAll('.map-landmark-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.landmarkId === landmarkId);
    });

    if (map && isMapLoaded) {
      const position = new kakao.maps.LatLng(landmark.lat, landmark.lng);
      map.panTo(position);
      map.setLevel(2);

      // 해당 인포윈도우 열기
      const index = LANDMARKS.findIndex(lm => lm.id === landmarkId);
      if (index !== -1 && infoWindows[index]) {
        if (currentInfoWindow) currentInfoWindow.close();
        const tempMarker = new kakao.maps.Marker({ position });
        infoWindows[index].open(map, tempMarker);
        currentInfoWindow = infoWindows[index];
      }
    } else {
      // 맵이 없으면 상세 모달 열기
      App.openLandmarkDetail(landmarkId);
    }
  }

  /**
   * 내 위치로 지도를 이동
   */
  function moveToCurrentLocation() {
    if (!navigator.geolocation) {
      alert('이 브라우저에서는 위치 정보(GPS)를 지원하지 않습니다.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const locPosition = new kakao.maps.LatLng(lat, lng);

        if (map && isMapLoaded) {
          map.panTo(locPosition);
          map.setLevel(2);
        } else {
          alert('지도가 로드되지 않았습니다.');
        }
      },
      (error) => {
        alert('현재 위치를 가져올 수 없습니다. 휴대폰의 GPS 및 위치 권한을 확인해 주세요.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }

  /**
   * 마을 중심 위치로 지도를 이동
   */
  function moveToVillageCenter() {
    if (map && isMapLoaded) {
      const { VILLAGE_CENTER } = window.AppData;
      const centerPosition = new kakao.maps.LatLng(VILLAGE_CENTER.lat, VILLAGE_CENTER.lng);
      map.panTo(centerPosition);
      map.setLevel(3);
    }
  }

  /**
   * 집결지 마커 추가
   */
  function addMeetingPointMarker() {
    if (!map) return;

    const { MEETING_POINT } = window.AppData;
    if (!MEETING_POINT) return;

    const position = new kakao.maps.LatLng(MEETING_POINT.lat, MEETING_POINT.lng);

    const markerContent = document.createElement('div');
    markerContent.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: #FF5252;
      border-radius: 50%;
      box-shadow: 0 4px 14px rgba(255, 82, 82, 0.4);
      border: 3px solid white;
      cursor: pointer;
      animation: bounceMarker 2s infinite;
    `;

    const markerLabel = document.createElement('span');
    markerLabel.style.cssText = `color:white;font-size:0.75rem;font-weight:800;`;
    markerLabel.textContent = 'M';
    markerContent.appendChild(markerLabel);

    // bounce 애니메이션
    if (!document.getElementById('bounce-style')) {
      const style = document.createElement('style');
      style.id = 'bounce-style';
      style.textContent = `
        @keyframes bounceMarker {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
      `;
      document.head.appendChild(style);
    }

    const customOverlay = new kakao.maps.CustomOverlay({
      position: position,
      content: markerContent,
      yAnchor: 0.5,
      zIndex: 10
    });

    customOverlay.setMap(map);

    const infoContent = `
      <div class="info-window">
        <h4>모이는 장소 (${MEETING_POINT.time})</h4>
        <p><strong>${MEETING_POINT.name}</strong></p>
        <p>${MEETING_POINT.detail}</p>
        <a class="info-btn" style="background:#B85252;" onclick="App.openMeetingDetail()">장소 사진 보기</a>
      </div>
    `;

    const infoWindow = new kakao.maps.InfoWindow({
      content: infoContent,
      removable: true
    });

    markerContent.addEventListener('click', () => {
      if (currentInfoWindow) currentInfoWindow.close();
      const tempMarker = new kakao.maps.Marker({ position });
      infoWindow.open(map, tempMarker);
      currentInfoWindow = infoWindow;
      map.panTo(position);
    });
  }

  /**
   * 집결지로 지도를 이동
   */
  function moveToMeetingPoint() {
    if (map && isMapLoaded) {
      const { MEETING_POINT } = window.AppData;
      const pos = new kakao.maps.LatLng(MEETING_POINT.lat, MEETING_POINT.lng);
      map.panTo(pos);
      map.setLevel(2);
    }
  }

  /**
   * 탐험 제한선 마커 추가
   */
  function addBoundaryMarker() {
    if (!map) return;

    const { BOUNDARY_POINT } = window.AppData;
    if (!BOUNDARY_POINT) return;

    const position = new kakao.maps.LatLng(BOUNDARY_POINT.lat, BOUNDARY_POINT.lng);

    const markerContent = document.createElement('div');
    markerContent.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      background: #D32F2F;
      border-radius: 50%;
      box-shadow: 0 4px 14px rgba(211, 47, 47, 0.5);
      border: 3px solid white;
      cursor: pointer;
    `;

    const markerLabel = document.createElement('span');
    markerLabel.style.cssText = `color:white;font-size:1rem;font-weight:900;`;
    markerLabel.textContent = '!';
    markerContent.appendChild(markerLabel);

    const customOverlay = new kakao.maps.CustomOverlay({
      position: position,
      content: markerContent,
      yAnchor: 0.5,
      zIndex: 10
    });

    customOverlay.setMap(map);

    const infoContent = `
      <div class="info-window">
        <h4 style="color:#D32F2F;">탐험 제한 경계선</h4>
        <p><strong>${BOUNDARY_POINT.name}</strong></p>
        <p style="color:#C62828;font-size:0.8rem;margin-top:4px;font-weight:bold;">
          ${BOUNDARY_POINT.detail}
        </p>
      </div>
    `;

    const infoWindow = new kakao.maps.InfoWindow({
      content: infoContent,
      removable: true
    });

    markerContent.addEventListener('click', () => {
      if (currentInfoWindow) currentInfoWindow.close();
      const tempMarker = new kakao.maps.Marker({ position });
      infoWindow.open(map, tempMarker);
      currentInfoWindow = infoWindow;
      map.panTo(position);
    });
  }

  /**
   * 탐험 제한선으로 지도를 이동
   */
  function moveToBoundaryPoint() {
    if (map && isMapLoaded) {
      const { BOUNDARY_POINT } = window.AppData;
      const pos = new kakao.maps.LatLng(BOUNDARY_POINT.lat, BOUNDARY_POINT.lng);
      map.panTo(pos);
      map.setLevel(2);
    }
  }

  /**
   * 맵 리레이아웃 (탭 전환 시)
   */
  function relayout() {
    // 지도 탭에 다시 들어왔을 때 칩 너비가 확정되므로 화살표를 다시 계산한다
    setTimeout(updateChipArrows, 100);

    if (map) {
      setTimeout(() => {
        map.relayout();
        const { VILLAGE_CENTER } = window.AppData;
        map.setCenter(new kakao.maps.LatLng(VILLAGE_CENTER.lat, VILLAGE_CENTER.lng));
      }, 100);
    }
  }

  return {
    init,
    focusLandmark,
    relayout,
    scrollChips,
    moveToCurrentLocation,
    moveToVillageCenter,
    moveToMeetingPoint,
    moveToBoundaryPoint
  };
})();

// 전역으로 노출
window.MapModule = MapModule;
