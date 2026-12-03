/* =========================================
   Alexy 과학 탐구실 - 우주 퀴즈
   문제는 data/quiz.csv 에서 읽어 옵니다.
   HTML 의 <div class="quiz-list" data-quiz="묶음"> 자리에
   CSV 의 '묶음' 칸이 같은 문제들이 퀴즈 카드로 만들어져요.
   점수는 묶음마다 따로 셉니다.
   ========================================= */

const QUIZ_FILE = 'data/quiz.csv';
const MARKS = ['①', '②', '③', '④', '⑤'];

/* CSV 글을 표(줄 → 칸)로 바꿉니다. 큰따옴표로 감싼 칸도 읽어요. */
function parseCSV(text) {
  text = text.replace(/^﻿/, '');   // 엑셀이 붙이는 BOM 제거
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (v) { return v.trim() !== ''; }); });
}

/* 표를 문제 목록으로 바꿉니다. 첫 줄(제목 줄)의 이름으로 칸을 찾아요. */
function toQuestions(rows) {
  const head = rows[0].map(function (h) { return h.trim(); });
  const col = function (name) { return head.indexOf(name); };
  const choiceCols = head
    .map(function (h, i) { return /^보기\d+$/.test(h) ? i : -1; })
    .filter(function (i) { return i >= 0; });

  return rows.slice(1).map(function (r) {
    return {
      group: (r[col('묶음')] || '').trim(),
      question: (r[col('문제')] || '').trim(),
      choices: choiceCols.map(function (i) { return (r[i] || '').trim(); }).filter(Boolean),
      answer: Number(r[col('정답')]),
      explain: (r[col('해설')] || '').trim()     // 오답 풀이 (없어도 돼요)
    };
  });
}

/* 태그 하나 만들기 */
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/* 한 묶음의 퀴즈를 만듭니다.
   - 팝업 안: 슬라이드형 (한 문제씩, 풀면 '다음 문제'로 넘어가요)
   - 그 밖(홈 사이드바): 목록형 */
function renderQuizList(list, questions) {
  list.innerHTML = '';
  if (questions.length === 0) {
    list.innerHTML = '<p class="quiz-msg">아직 등록된 문제가 없어요.</p>';
    return;
  }
  const slide = !!list.closest('.modal-box');
  list.classList.toggle('slide', slide);
  const total = questions.length;

  // 슬라이드형: 위쪽 진행 막대 + 점수
  let dots = null;
  if (slide) {
    const progress = el('div', 'slide-progress');
    dots = el('div', 'slide-dots');
    questions.forEach(function () { dots.appendChild(el('i')); });
    const score = el('p', 'score');
    score.innerHTML = '맞힌 문제 <b>0</b> / ' + total;
    progress.append(dots, score);
    list.appendChild(progress);
  }

  const cards = questions.map(function (q, n) {
    return buildCard(q, n);
  });
  cards.forEach(function (card) { list.appendChild(card); });

  // 목록형: 맨 아래 점수 줄
  if (!slide) {
    const score = el('p', 'score');
    score.innerHTML = '맞힌 문제: <b>0</b> / ' + total;
    list.appendChild(score);
    cards.forEach(function (card) { setupQuiz(card, list); });
    return;
  }

  // 슬라이드형: 한 장씩 보여 주기
  const dotList = Array.from(dots.children);
  function show(i) {
    cards.forEach(function (c, k) { c.hidden = k !== i; });
    dotList.forEach(function (d, k) { d.classList.toggle('now', k === i); });
  }

  function showEnd() {
    cards.forEach(function (c) { c.hidden = true; });
    dotList.forEach(function (d) { d.classList.remove('now'); });
    const got = Number(list.querySelector('.score b').textContent);
    const perfect = got === total;
    const end = el('div', 'slide-end');
    end.append(
      el('div', 'big', perfect ? '🏆' : '🚀'),
      el('p', 'end-title', total + '문제 중 ' + got + '문제 맞혔어요!'),
      el('p', 'end-sub', perfect ? '완벽해요! 우주 박사님이네요.' : '다시 풀어 보면 더 잘할 수 있어요.')
    );
    // 오답 풀이: 틀린 문제만 모아서 보여 줘요
    const wrongCards = cards.filter(function (c) { return c.dataset.correct === 'no'; });
    if (wrongCards.length) {
      end.appendChild(buildReview(wrongCards));
    }

    const again = el('button', 'next-btn', '↺ 다시 풀기');
    again.addEventListener('click', function () { renderQuizList(list, questions); });
    end.appendChild(again);
    list.appendChild(end);
    again.focus();
  }

  cards.forEach(function (card, i) {
    const last = i === total - 1;
    const next = el('button', 'next-btn', last ? '결과 보기 →' : '다음 문제 →');
    next.hidden = true;
    card.appendChild(next);
    setupQuiz(card, list, function () {
      dotList[i].classList.add('done');
      next.hidden = false;
      next.focus();
    });
    next.addEventListener('click', function () {
      if (last) showEnd(); else show(i + 1);
    });
  });

  show(0);
}

/* 오답 풀이 상자: 문제, 내가 고른 답, 정답, 해설 */
function buildReview(wrongCards) {
  const box = el('div', 'review');
  box.appendChild(el('h3', 'review-title', '📝 오답 풀이'));
  wrongCards.forEach(function (card) {
    const buttons = card.querySelectorAll('.choices button');
    const picked = buttons[Number(card.dataset.picked) - 1];
    const right = buttons[Number(card.dataset.answer) - 1];
    const item = el('div', 'review-item');
    item.append(
      el('p', 'rq', card.querySelector('.num').textContent + '. ' + card.querySelector('.q').textContent),
      el('p', 'ra', '✗ 내가 고른 답: ' + (picked ? picked.textContent : '')),
      el('p', 'rc', '✓ 정답: ' + (right ? right.textContent : ''))
    );
    if (card.dataset.explain) item.appendChild(el('p', 'rx', '💡 ' + card.dataset.explain));
    box.appendChild(item);
  });
  return box;
}

/* 퀴즈 카드 한 장 만들기 */
function buildCard(q, n) {
    const card = document.createElement('div');
    card.className = 'quiz';
    card.dataset.answer = q.answer;
    if (q.explain) card.dataset.explain = q.explain;

    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = 'Q' + (n + 1);

    const text = document.createElement('p');
    text.className = 'q';
    text.textContent = q.question;

    const choices = document.createElement('div');
    choices.className = 'choices';
    q.choices.forEach(function (c, i) {
      const btn = document.createElement('button');
      btn.textContent = (MARKS[i] || (i + 1) + '.') + ' ' + c;
      choices.appendChild(btn);
    });

    const result = document.createElement('p');
    result.className = 'result';

    card.append(num, text, choices, result);
    return card;
}

/* 퀴즈 카드 한 장의 채점. 다 풀면 onDone 을 불러요. */
function setupQuiz(quiz, group, onDone) {
  const answer = Number(quiz.dataset.answer);
  const buttons = quiz.querySelectorAll('.choices button');
  const result = quiz.querySelector('.result');

  buttons.forEach(function (btn, i) {
    btn.addEventListener('click', function () {
      if (quiz.dataset.done) return;   // 한 번만 풀 수 있어요
      quiz.dataset.done = 'yes';
      quiz.dataset.picked = i + 1;
      if (buttons[answer - 1]) buttons[answer - 1].classList.add('right');
      if (i + 1 === answer) {
        quiz.dataset.correct = 'yes';
        result.textContent = '🎉 정답이에요!';
        const scoreEl = group.querySelector('.score b');
        if (scoreEl) scoreEl.textContent = Number(scoreEl.textContent) + 1;
      } else {
        quiz.dataset.correct = 'no';
        btn.classList.add('wrong');
        if (group.classList.contains('slide')) {
          result.textContent = '아쉬워요! 초록색이 정답이에요. 풀이는 마지막에 보여 줄게요.';
        } else {
          // 목록형(홈 사이드바)은 끝 화면이 없어서 바로 풀이를 보여 줘요
          result.textContent = '아쉬워요! 초록색이 정답이에요.';
          if (quiz.dataset.explain) quiz.appendChild(el('p', 'explain', '💡 ' + quiz.dataset.explain));
        }
      }
      if (onDone) onDone();
    });
  });
}

/* 문제 글(CSV)을 가져옵니다.
   - 서버로 열었을 때: data/quiz.csv 를 바로 읽어요. (항상 최신)
   - 파일을 더블클릭해서 열었을 때: 브라우저가 CSV 읽기를 막기 때문에
     data/quiz.js (문제반영.bat 으로 만든 복사본) 를 씁니다. */
function loadQuizText() {
  const fromCopy = function () {
    if (typeof window.QUIZ_CSV === 'string') return window.QUIZ_CSV;
    throw new Error('no quiz data');
  };
  if (location.protocol === 'file:') {
    return Promise.resolve().then(fromCopy);
  }
  return fetch(QUIZ_FILE, { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.text();
    })
    .catch(fromCopy);
}

/* 문제를 읽어서 페이지의 모든 퀴즈 자리를 채웁니다. */
const quizLists = document.querySelectorAll('.quiz-list');
if (quizLists.length) {
  loadQuizText()
    .then(function (text) {
      const all = toQuestions(parseCSV(text));
      quizLists.forEach(function (list) {
        const mine = all.filter(function (q) { return q.group === list.dataset.quiz; });
        renderQuizList(list, mine);
      });
    })
    .catch(function () {
      quizLists.forEach(function (list) {
        list.innerHTML = '<p class="quiz-msg">문제를 불러오지 못했어요.<br>폴더의 <b>문제반영.bat</b>을 실행한 뒤 새로고침해 주세요.</p>';
      });
    });
}

/* =========================================
   네비게이션 바 탭 전환 (태양계: 지구형 / 목성형)
   버튼의 data-tab="이름" 과 같은 id 의 .tab-panel 을 보여 줍니다.
   ========================================= */
document.querySelectorAll('.tab-bar').forEach(function (bar) {
  const box = bar.parentElement;
  const tabs = bar.querySelectorAll('.tab');

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.classList.remove('active'); });
      box.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
      tab.classList.add('active');
      box.querySelector('#' + tab.dataset.tab).classList.add('active');
    });
  });
});

/* =========================================
   가운데 팝업
   data-modal="팝업id" 가 있는 요소를 누르면 그 팝업이 열립니다.
   × 버튼, 바깥 어두운 곳, Esc 키로 닫혀요.
   ========================================= */
function openModal(modal) {
  modal.hidden = false;
  document.body.classList.add('modal-open');
  modal.querySelector('.modal-close').focus();
}
function closeModal(modal) {
  modal.hidden = true;
  document.body.classList.remove('modal-open');
}

document.querySelectorAll('[data-modal]').forEach(function (opener) {
  const modal = document.getElementById(opener.dataset.modal);
  if (!modal) return;
  const open = function (e) {
    if (opener.dataset.sfx) playSfx(opener.dataset.sfx);   // 효과음이 있으면 재생
    if (opener.dataset.fx) {                               // 화면 효과가 있으면 연출
      let x, y;
      if (e && e.clientX) { x = e.clientX; y = e.clientY; }   // 마우스로 누른 곳
      else {                                                  // 키보드: 요소 가운데
        const r = opener.getBoundingClientRect();
        x = r.left + r.width / 2; y = r.top + r.height / 2;
      }
      playFx(opener.dataset.fx, x, y);
    }
    openModal(modal);
  };
  opener.addEventListener('click', open);
  opener.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
});

/* =========================================
   화면 효과 (FX)
   요소에 data-fx="이름" 을 붙이면 누른 곳에서 효과가 나요.
   - starburst : 초록 별빛이 사방으로 퍼지고 빛의 고리가 번져요
   움직임 줄이기 설정을 켠 사람에게는 나오지 않아요.
   ========================================= */
function playFx(name, x, y) {
  if (name !== 'starburst') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  document.body.appendChild(layer);

  const at = function (node) {
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    layer.appendChild(node);
  };

  // 1) 번쩍이는 빛
  const flash = document.createElement('div');
  flash.className = 'fx-flash';
  flash.style.setProperty('--x', x + 'px');
  flash.style.setProperty('--y', y + 'px');
  layer.appendChild(flash);

  // 2) 퍼져 나가는 빛의 고리 2개
  [0, 120].forEach(function (delay) {
    const ring = document.createElement('div');
    ring.className = 'fx-ring';
    ring.style.animationDelay = delay + 'ms';
    at(ring);
  });

  // 3) 사방으로 흩어지는 별빛
  const colors = ['#86efac', '#22c55e', '#ffffff', '#bbf7d0'];
  const count = 28;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = 80 + Math.random() * 140;
    const isSpark = i % 4 === 0;                 // 4개 중 1개는 ✦ 모양
    const star = document.createElement('div');
    star.className = isSpark ? 'fx-star spark' : 'fx-star';
    if (isSpark) star.textContent = '✦';
    star.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    star.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
    star.style.setProperty('--size', (3 + Math.random() * 5) + 'px');
    star.style.setProperty('--c', colors[i % colors.length]);
    star.style.setProperty('--t', (600 + Math.random() * 500) + 'ms');
    at(star);
  }

  setTimeout(function () { layer.remove(); }, 1400);
}

/* =========================================
   효과음 (SFX)
   소리 파일 없이 브라우저가 직접 소리를 만들어요.
   요소에 data-sfx="이름" 을 붙이면 누를 때 그 소리가 나요.
   - warp : 우주 워프 (슈웅~ 하고 날아가며 반짝)
   ========================================= */
let audioCtx = null;

function getAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/* 톤 한 개: 주파수 from → to 로 미끄러지는 소리 */
function tone(ctx, type, from, to, start, dur, vol) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

/* 바람 소리: 잡음을 필터로 걸러 '슈웅' 하게 */
function whoosh(ctx, start, dur, vol) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 3;
  filter.frequency.setValueAtTime(300, start);
  filter.frequency.exponentialRampToValueAtTime(3000, start + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + dur * 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(start);
}

const SFX = {
  warp: function (ctx) {
    const t = ctx.currentTime;
    whoosh(ctx, t, 0.6, 0.25);                        // 슈웅~
    tone(ctx, 'sine', 180, 1400, t, 0.5, 0.15);       // 위로 올라가는 워프 음
    tone(ctx, 'triangle', 1319, 1319, t + 0.45, 0.35, 0.12);  // 반짝 (미)
    tone(ctx, 'triangle', 1760, 1760, t + 0.55, 0.45, 0.10);  // 반짝 (라)
  }
};

function playSfx(name) {
  try {
    const ctx = getAudio();
    if (ctx && SFX[name]) SFX[name](ctx);
  } catch (e) { /* 소리가 안 나도 페이지는 그대로 동작해요 */ }
}

document.querySelectorAll('.modal').forEach(function (modal) {
  modal.querySelector('.modal-close').addEventListener('click', function () { closeModal(modal); });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) closeModal(modal);   // 바깥 어두운 곳
  });
});

document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);
});
