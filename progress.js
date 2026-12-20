// 학생의 탐험 활동(명소 방문·마을 이야기·퀴즈·사진)을 저장하고 홈 화면에 그리는 모듈

const Progress = (() => {
  const STORAGE_KEY = 'gamcheon_progress';
  const LEGACY_KEY = 'gamcheon_stamps';   // 퀴즈 전용이던 예전 저장소
  const STORY_TABS = ['history', 'features'];
  const PHOTO_TOTAL = 2;

  function blank() {
    return { visited: [], story: [], quiz: [], photo: 0, celebrated: false };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.removeItem(LEGACY_KEY);
        return blank();
      }
      return Object.assign(blank(), JSON.parse(raw));
    } catch {
      return blank();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // 저장 실패해도 앱은 계속 동작한다
    }
  }

  function addTo(key, value) {
    const data = load();
    if (!data[key].includes(value)) {
      data[key].push(value);
      save(data);
    }
  }

  // ── 명소 방문 ─────────────────────────────────────────
  function getVisited() { return load().visited; }
  function hasVisited(id) { return load().visited.includes(id); }
  function addVisit(id) { addTo('visited', id); }

  // ── 마을 이야기 ───────────────────────────────────────
  function addStory(tabId) {
    if (STORY_TABS.includes(tabId)) addTo('story', tabId);
  }

  // ── 퀴즈 ─────────────────────────────────────────────
  function getQuiz() { return load().quiz; }
  function addQuiz(id) { addTo('quiz', id); }

  // ── 사진 ─────────────────────────────────────────────
  function getPhotoCount() { return load().photo; }
  function addPhoto() {
    const data = load();
    if (data.photo < PHOTO_TOTAL) {
      data.photo += 1;
      save(data);
    }
  }

  // ── 요약 ─────────────────────────────────────────────
  function summary() {
    const data = load();
    const landmarkTotal = window.AppData.LANDMARKS.length;
    return [
      { label: '명소 방문', done: data.visited.length, total: landmarkTotal },
      { label: '마을 이야기', done: data.story.length, total: STORY_TABS.length },
      { label: '퀴즈', done: data.quiz.length, total: landmarkTotal },
      { label: '사진', done: Math.min(data.photo, PHOTO_TOTAL), total: PHOTO_TOTAL }
    ];
  }

  // ── 홈 화면 렌더링 ────────────────────────────────────
  function render() {
    const rows = summary();
    const done = rows.reduce((sum, r) => sum + r.done, 0);
    const total = rows.reduce((sum, r) => sum + r.total, 0);

    const rowsEl = document.getElementById('progress-rows');
    if (rowsEl) {
      rowsEl.innerHTML = rows.map(r => `
        <div class="progress-row">
          <span class="progress-row-label">${r.label}</span>
          <span class="progress-dots">
            ${Array.from({ length: r.total }, (_, i) =>
              `<span class="progress-dot ${i < r.done ? 'on' : ''}"></span>`).join('')}
          </span>
          <span class="progress-row-count">${r.done}/${r.total}</span>
        </div>
      `).join('');
    }

    const barEl = document.getElementById('home-progress-bar');
    if (barEl) barEl.style.width = `${Math.round((done / total) * 100)}%`;

    const textEl = document.getElementById('home-progress-text');
    if (textEl) {
      if (done === 0) {
        textEl.textContent = '아직 탐험을 시작하지 않았어요!';
      } else if (done >= total) {
        textEl.textContent = `${total}칸 모두 완료! 최고의 탐험가예요!`;
      } else {
        textEl.textContent = `${done} / ${total} 완료`;
      }
    }

    // 전체를 처음 다 채운 순간에만 축하
    const data = load();
    if (done >= total && !data.celebrated) {
      data.celebrated = true;
      save(data);
      if (window.Quiz && typeof Quiz.launchConfetti === 'function') {
        Quiz.launchConfetti();
      }
    }

    return { done, total };
  }

  function reset() {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  }

  return {
    getVisited, hasVisited, addVisit,
    addStory,
    getQuiz, addQuiz,
    getPhotoCount, addPhoto,
    summary, render, reset,
    PHOTO_TOTAL
  };
})();

window.Progress = Progress;
