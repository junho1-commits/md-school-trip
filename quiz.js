// ============================================================
// 감천문화마을 수학여행 탐험 앱 - 퀴즈 & 스탬프 모듈
// ============================================================

const Quiz = (() => {
  /**
   * 수집된 스탬프 불러오기 (저장은 Progress 모듈이 담당)
   */
  function getCollectedStamps() {
    return Progress.getQuiz();
  }

  /**
   * 스탬프 저장
   */
  function saveStamp(landmarkId) {
    Progress.addQuiz(landmarkId);
    return Progress.getQuiz();
  }

  /**
   * 스탬프 수집 현황 렌더링
   */
  function renderStampCollection() {
    const container = document.getElementById('stamp-collection');
    if (!container) return;

    const stamps = getCollectedStamps();
    const { LANDMARKS, QUIZZES } = window.AppData;

    container.innerHTML = LANDMARKS.map((lm, index) => {
      const isCollected = stamps.includes(lm.id);
      const quiz = QUIZZES.find(item => item.landmarkId === lm.id);
      return `
        <div class="stamp-slot ${isCollected ? 'collected' : 'empty'}">
          <span class="stamp-number">${index + 1}</span>
          <span class="stamp-name">${quiz ? quiz.topic : lm.name}</span>
          ${isCollected ? '<span class="stamp-check">✓</span>' : ''}
        </div>
      `;
    }).join('');
  }

  /**
   * 퀴즈 카드 렌더링
   */
  function renderQuizzes() {
    const container = document.getElementById('quiz-container');
    const completeEl = document.getElementById('quiz-complete');
    if (!container) return;

    const stamps = getCollectedStamps();
    const { QUIZZES, LANDMARKS } = window.AppData;

    // 모든 스탬프를 모았는지 확인
    if (stamps.length >= LANDMARKS.length) {
      container.style.display = 'none';
      if (completeEl) completeEl.classList.add('show');
      return;
    } else {
      container.style.display = 'block';
      if (completeEl) completeEl.classList.remove('show');
    }

    container.innerHTML = QUIZZES.map((quiz, qIndex) => {
      const landmark = LANDMARKS.find(lm => lm.id === quiz.landmarkId);
      const isAnswered = stamps.includes(quiz.landmarkId);

      return `
        <div class="quiz-card ${isAnswered ? 'answered-correct' : ''}" id="quiz-${qIndex}">
          <div class="quiz-landmark-tag">
            <span>${quiz.topic || (landmark ? landmark.name : '감천문화마을')}</span>
            ${isAnswered ? '<span class="tag-check">완료</span>' : ''}
          </div>
          <p class="quiz-question">${quiz.question}</p>
          <div class="quiz-options">
            ${quiz.options.map((option, oIndex) => `
              <button class="quiz-option ${isAnswered ? (oIndex === quiz.answer ? 'correct' : '') : ''}"
                      ${isAnswered ? 'disabled' : ''}
                      onclick="Quiz.answer(${qIndex}, ${oIndex})">
                ${option}
              </button>
            `).join('')}
          </div>
          <div class="quiz-explanation ${isAnswered ? 'show correct' : ''}" id="explanation-${qIndex}">
            ${quiz.explanation}
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * 퀴즈 답변 처리
   */
  function answer(quizIndex, optionIndex) {
    const { QUIZZES, LANDMARKS } = window.AppData;
    const quiz = QUIZZES[quizIndex];
    if (!quiz) return;

    const isCorrect = optionIndex === quiz.answer;
    const quizCard = document.getElementById(`quiz-${quizIndex}`);
    const explanationEl = document.getElementById(`explanation-${quizIndex}`);

    if (!quizCard) return;

    // 모든 옵션 비활성화
    const options = quizCard.querySelectorAll('.quiz-option');
    options.forEach((opt, idx) => {
      opt.disabled = true;
      if (idx === quiz.answer) {
        opt.classList.add('correct');
      }
      if (idx === optionIndex && !isCorrect) {
        opt.classList.add('wrong');
      }
    });

    // 설명 표시
    if (explanationEl) {
      explanationEl.classList.add('show');
      if (isCorrect) {
        explanationEl.classList.add('correct');
        explanationEl.innerHTML = quiz.explanation;
        quizCard.classList.add('answered-correct');
      } else {
        explanationEl.classList.add('wrong');
        explanationEl.innerHTML = '아쉬워요. 설명을 읽고 다시 선택해 보세요.';
        quizCard.classList.add('answered-wrong');

        // 오답은 자동 통과시키지 않고 잠시 뒤 다시 풀 수 있게 한다.
        setTimeout(() => {
          quizCard.classList.remove('answered-wrong');
          explanationEl.classList.remove('wrong');
          explanationEl.classList.remove('show');
          options.forEach(opt => {
            opt.disabled = false;
            opt.classList.remove('correct', 'wrong');
          });
        }, 1400);
        return;
      }
    }

    if (isCorrect) {
      handleCorrectAnswer(quiz.landmarkId);
    }
  }

  /**
   * 정답 처리 (스탬프 수집)
   */
  function handleCorrectAnswer(landmarkId) {
    const stamps = saveStamp(landmarkId);

    // 스탬프 수집 현황 업데이트
    renderStampCollection();

    // 홈 페이지 탐험 기록 업데이트
    Progress.render();

    // 모든 스탬프를 모았는지 확인
    const { LANDMARKS } = window.AppData;
    if (stamps.length >= LANDMARKS.length) {
      setTimeout(() => {
        showCelebration();
      }, 800);
    }
  }

  /**
   * 축하 화면 (컨페티 효과)
   */
  function showCelebration() {
    const container = document.getElementById('quiz-container');
    const completeEl = document.getElementById('quiz-complete');

    if (container) container.style.display = 'none';
    if (completeEl) completeEl.classList.add('show');

    // 컨페티 효과
    launchConfetti();
  }

  /**
   * 컨페티 애니메이션
   */
  function launchConfetti() {
    const container = document.getElementById('confetti-container');
    if (!container) return;

    const colors = ['#FF8A80', '#FFD54F', '#64B5F6', '#CE93D8', '#80CBC4', '#FFAB91', '#A5D6A7'];

    for (let i = 0; i < 60; i++) {
      const confetti = document.createElement('div');
      confetti.className = 'confetti';
      confetti.style.left = `${Math.random() * 100}%`;
      confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.animationDelay = `${Math.random() * 2}s`;
      confetti.style.animationDuration = `${2 + Math.random() * 2}s`;
      confetti.style.width = `${6 + Math.random() * 8}px`;
      confetti.style.height = `${6 + Math.random() * 8}px`;
      confetti.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      container.appendChild(confetti);
    }

    // 4초 후 컨페티 제거
    setTimeout(() => {
      container.innerHTML = '';
    }, 4000);
  }

  /**
   * 초기화 (리셋)
   */
  function reset() {
    Progress.reset();
    renderStampCollection();
    renderQuizzes();
    Progress.render();
  }

  /**
   * 전체 퀴즈 페이지 초기화
   */
  function init() {
    renderStampCollection();
    renderQuizzes();
    Progress.render();
  }

  return {
    init,
    answer,
    reset,
    getCollectedStamps,
    launchConfetti,
    renderStampCollection,
    renderQuizzes
  };
})();

// 전역으로 노출
window.Quiz = Quiz;
