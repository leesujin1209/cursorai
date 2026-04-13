(function () {
  "use strict";

  const COLS = 17;
  const ROWS = 10;
  const DURATION_SEC = 120;

  const gridEl = document.getElementById("grid");
  const boardWrap = document.getElementById("boardWrap");
  const selectionLayer = document.getElementById("selectionLayer");
  const scoreEl = document.getElementById("score");
  const timerEl = document.getElementById("timer");
  const sumPreviewEl = document.getElementById("sumPreview");
  const btnStart = document.getElementById("btnStart");
  const btnRestart = document.getElementById("btnRestart");
  const overlay = document.getElementById("overlay");
  const finalScoreEl = document.getElementById("finalScore");
  const btnPlayAgain = document.getElementById("btnPlayAgain");

  /** @type {(number|null)[][]} */
  let board = [];
  let score = 0;
  let timeLeft = DURATION_SEC;
  let timerId = null;
  let playing = false;

  let dragStart = null;
  let selectionRectEl = null;

  function randomApple() {
    return Math.floor(Math.random() * 9) + 1;
  }

  function initBoard() {
    board = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) row.push(randomApple());
      board.push(row);
    }
  }

  function renderGrid() {
    gridEl.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = board[r][c];
        const cell = document.createElement("div");
        cell.className = "cell" + (v === null ? " empty" : "");
        cell.dataset.row = String(r);
        cell.dataset.col = String(c);
        if (v !== null) {
          const num = document.createElement("span");
          num.className = "cell-num";
          num.textContent = String(v);
          cell.appendChild(num);
        }
        cell.setAttribute("role", "gridcell");
        gridEl.appendChild(cell);
      }
    }
  }

  function setScore(n) {
    score = n;
    scoreEl.textContent = String(score);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  function updateTimerDisplay() {
    timerEl.textContent = formatTime(timeLeft);
  }

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function endGame() {
    playing = false;
    stopTimer();
    btnStart.disabled = false;
    finalScoreEl.textContent = String(score);
    overlay.classList.remove("hidden");
  }

  function tick() {
    timeLeft -= 1;
    updateTimerDisplay();
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateTimerDisplay();
      endGame();
    }
  }

  function startGame() {
    overlay.classList.add("hidden");
    stopTimer();
    initBoard();
    setScore(0);
    timeLeft = DURATION_SEC;
    updateTimerDisplay();
    renderGrid();
    playing = true;
    btnStart.disabled = true;
    timerId = setInterval(tick, 1000);
  }

  function clientPoint(ev) {
    if (ev.changedTouches && ev.changedTouches.length > 0) {
      return {
        x: ev.changedTouches[0].clientX,
        y: ev.changedTouches[0].clientY,
      };
    }
    if (ev.touches && ev.touches.length > 0) {
      return { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
    }
    return { x: ev.clientX, y: ev.clientY };
  }

  function ensureSelectionEl() {
    if (selectionRectEl) return selectionRectEl;
    selectionRectEl = document.createElement("div");
    selectionRectEl.className = "selection-rect";
    selectionLayer.appendChild(selectionRectEl);
    return selectionRectEl;
  }

  function clearSelectionVisual() {
    if (selectionRectEl) {
      selectionRectEl.remove();
      selectionRectEl = null;
    }
    sumPreviewEl.textContent = "—";
  }

  function getCellsInScreenRect(left, top, right, bottom) {
    const cells = gridEl.querySelectorAll(".cell:not(.empty)");
    const chosen = [];
    cells.forEach(function (el) {
      const br = el.getBoundingClientRect();
      const cx = br.left + br.width / 2;
      const cy = br.top + br.height / 2;
      if (cx >= left && cx <= right && cy >= top && cy <= bottom) chosen.push(el);
    });
    return chosen;
  }

  function sumFromCells(elements) {
    let s = 0;
    elements.forEach(function (el) {
      const r = parseInt(el.dataset.row, 10);
      const c = parseInt(el.dataset.col, 10);
      const v = board[r][c];
      if (v !== null) s += v;
    });
    return s;
  }

  function updateDragVisual(x1, y1, x2, y2) {
    const wrap = boardWrap.getBoundingClientRect();
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);

    const el = ensureSelectionEl();
    el.style.left = left - wrap.left + "px";
    el.style.top = top - wrap.top + "px";
    el.style.width = Math.max(0, right - left) + "px";
    el.style.height = Math.max(0, bottom - top) + "px";

    const inside = getCellsInScreenRect(left, top, right, bottom);
    const sum = sumFromCells(inside);
    sumPreviewEl.textContent = inside.length ? String(sum) : "—";
    el.classList.remove("valid", "invalid");
    if (inside.length) {
      if (sum === 10) el.classList.add("valid");
      else el.classList.add("invalid");
    }
  }

  function onPointerDown(ev) {
    if (!playing) return;
    if (ev.button !== undefined && ev.button !== 0) return;
    const p = clientPoint(ev);
    dragStart = { x: p.x, y: p.y };
    updateDragVisual(p.x, p.y, p.x, p.y);
    ev.preventDefault();
  }

  function onPointerMove(ev) {
    if (!playing || !dragStart) return;
    const p = clientPoint(ev);
    updateDragVisual(dragStart.x, dragStart.y, p.x, p.y);
    ev.preventDefault();
  }

  function onPointerUp(ev) {
    if (!playing || !dragStart) return;
    const p = clientPoint(ev);
    const left = Math.min(dragStart.x, p.x);
    const right = Math.max(dragStart.x, p.x);
    const top = Math.min(dragStart.y, p.y);
    const bottom = Math.max(dragStart.y, p.y);

    const inside = getCellsInScreenRect(left, top, right, bottom);
    const sum = sumFromCells(inside);

    if (sum === 10 && inside.length > 0) {
      let gained = 0;
      inside.forEach(function (el) {
        const r = parseInt(el.dataset.row, 10);
        const c = parseInt(el.dataset.col, 10);
        if (board[r][c] !== null) {
          board[r][c] = null;
          gained += 1;
        }
      });
      setScore(score + gained);
      renderGrid();
    }

    dragStart = null;
    clearSelectionVisual();
    ev.preventDefault();
  }

  boardWrap.addEventListener("mousedown", onPointerDown);
  window.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);

  boardWrap.addEventListener("touchstart", onPointerDown, { passive: false });
  window.addEventListener("touchmove", onPointerMove, { passive: false });
  window.addEventListener("touchend", onPointerUp);
  window.addEventListener("touchcancel", onPointerUp);

  btnStart.addEventListener("click", startGame);
  btnRestart.addEventListener("click", startGame);
  btnPlayAgain.addEventListener("click", startGame);

  initBoard();
  renderGrid();
  updateTimerDisplay();
  btnStart.disabled = false;
})();
