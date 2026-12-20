// 위치 계산 모듈 — 좌표는 기기 안에서만 쓰이며 어디로도 전송하지 않는다

const Geo = (() => {
  const NEAR_RADIUS_M = 70;        // 골목 GPS 오차를 고려한 명소 "근처" 판정 반경
  const BOUNDARY_BUFFER_M = 30;    // 제한선 오경보를 막기 위한 여유
  const EARTH_R = 6371000;

  let lastPos = null;
  let watchId = null;
  let wasOutside = false;
  let onCross = null;
  let onUpdate = null;

  function toRad(deg) { return deg * Math.PI / 180; }

  function distanceM(lat1, lng1, lat2, lng2) {
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_R * Math.asin(Math.sqrt(a));
  }

  function getLastPosition() { return lastPos; }

  function distanceTo(target) {
    if (!lastPos || !target) return null;
    return distanceM(lastPos.lat, lastPos.lng, target.lat, target.lng);
  }

  function isNear(target) {
    const d = distanceTo(target);
    return d !== null && d <= NEAR_RADIUS_M;
  }

  /**
   * 제한선은 "이 지점보다 아래(남쪽)로 내려가지 않기"를 뜻한다.
   * GPS 오차가 30~50m까지 벌어지는 곳이라 여유를 두고 판정한다.
   */
  function isBeyondBoundary() {
    const { BOUNDARY_POINT } = window.AppData;
    if (!lastPos || !BOUNDARY_POINT) return false;
    const bufferDeg = BOUNDARY_BUFFER_M / 111320;
    return lastPos.lat < (BOUNDARY_POINT.lat - bufferDeg);
  }

  function handlePosition(position) {
    lastPos = {
      lat: position.coords.latitude,
      lng: position.coords.longitude
    };

    const outside = isBeyondBoundary();
    if (outside && !wasOutside && typeof onCross === 'function') {
      onCross();
    }
    wasOutside = outside;

    if (typeof onUpdate === 'function') onUpdate();
  }

  /**
   * 사용자가 방문 인증을 눌렀을 때 최신 위치를 한 번 요청한다.
   */
  function refresh(successCallback, errorCallback) {
    if (!navigator.geolocation) {
      if (typeof errorCallback === 'function') errorCallback(new Error('geolocation unavailable'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        handlePosition(position);
        if (typeof successCallback === 'function') successCallback(lastPos);
      },
      error => {
        if (typeof errorCallback === 'function') errorCallback(error);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  }

  function resume() {
    if (watchId !== null || !navigator.geolocation) return;
    watchId = navigator.geolocation.watchPosition(
      handlePosition,
      () => { /* 권한 거부·측위 실패 시 조용히 넘어간다 */ },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 }
    );
  }

  function pause() {
    if (watchId === null) return;
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }

  /**
   * 위치 감시 시작. 앱이 화면에 떠 있을 때만 동작한다.
   * @param {Function} boundaryCallback 제한선을 벗어난 순간 1회 호출
   * @param {Function} updateCallback   위치가 갱신될 때마다 호출
   */
  function start(boundaryCallback, updateCallback) {
    if (!navigator.geolocation) return;
    onCross = boundaryCallback;
    onUpdate = updateCallback;
    resume();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
      else resume();
    });
  }

  return {
    distanceM, distanceTo, isNear, isBeyondBoundary,
    getLastPosition, start, pause, resume, refresh,
    NEAR_RADIUS_M
  };
})();

window.Geo = Geo;
