/* ==========================================================================
   GlassTac — Premium Glassmorphism Tic Tac Toe
   Vanilla JS — no dependencies
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Constants & State                                                    */
  /* ------------------------------------------------------------------ */

  const WIN_LINES = [
    [0,1,2],[3,4,5],[6,7,8],   // rows
    [0,3,6],[1,4,7],[2,5,8],   // cols
    [0,4,8],[2,4,6]            // diagonals
  ];

  // Line coordinates for the SVG win-line overlay (board is 300x300 viewBox)
  const LINE_COORDS = {
    '0,1,2': [30,50, 270,50],
    '3,4,5': [30,150,270,150],
    '6,7,8': [30,250,270,250],
    '0,3,6': [50,30, 50,270],
    '1,4,7': [150,30,150,270],
    '2,5,8': [250,30,250,270],
    '0,4,8': [30,30, 270,270],
    '2,4,6': [270,30,30,270]
  };

  const STORAGE_KEY = 'glasstac_data_v1';

  const defaultData = {
    settings: {
      sound: true,
      animations: true,
      theme: 'neon',
      lightBg: false
    },
    stats: {
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 0,
      bestStreak: 0
    },
    scores: { x: 0, o: 0, draw: 0 },
    achievements: {},
    daily: { date: '', completed: false }
  };

  let data = loadData();

  // Game state
  const state = {
    board: Array(9).fill(''),
    current: 'X',
    mode: 'ai',          // 'ai' | 'local'
    difficulty: 'easy',  // 'easy' | 'medium' | 'hard'
    gameOver: false,
    aiThinking: false
  };

  /* ------------------------------------------------------------------ */
  /* Persistence                                                          */
  /* ------------------------------------------------------------------ */

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultData);
      const parsed = JSON.parse(raw);
      // Merge with defaults to handle future additions safely
      return {
        settings: { ...defaultData.settings, ...parsed.settings },
        stats: { ...defaultData.stats, ...parsed.stats },
        scores: { ...defaultData.scores, ...parsed.scores },
        achievements: { ...parsed.achievements },
        daily: { ...defaultData.daily, ...parsed.daily }
      };
    } catch (e) {
      return structuredClone(defaultData);
    }
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* storage unavailable — fail silently */ }
  }

  /* ------------------------------------------------------------------ */
  /* DOM References                                                       */
  /* ------------------------------------------------------------------ */

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const els = {
    loadingScreen: $('#loading-screen'),
    loaderFill: $('#loader-fill'),
    app: $('#app'),

    menuScreen: $('#menu-screen'),
    gameScreen: $('#game-screen'),
    modeBtns: $$('.mode-btn'),
    diffRow: $('#difficulty-row'),
    diffBtns: $$('.diff-btn'),
    playBtn: $('#play-btn'),

    dailyStatus: $('#dc-status'),
    dailyCheck: $('#dc-check'),

    backBtn: $('#back-btn'),
    restartBtn: $('#restart-btn'),
    turnIndicator: $('#turn-indicator'),
    turnDot: $('#turn-dot'),
    turnText: $('#turn-text'),

    scoreX: $('#score-x'),
    scoreO: $('#score-o'),
    scoreDraw: $('#score-draw'),
    scoreXLabel: $('#score-x-label'),
    scoreOLabel: $('#score-o-label'),
    scoreXCard: $('#score-x-card'),
    scoreOCard: $('#score-o-card'),

    board: $('#board'),
    cells: $$('.cell'),
    winline: $('#winline'),
    winlineLine: $('#winline-line'),

    newMatchBtn: $('#new-match-btn'),
    restartMatchBtn: $('#restart-match-btn'),

    victoryOverlay: $('#victory-overlay'),
    victoryIcon: $('#victory-icon'),
    victoryTitle: $('#victory-title'),
    victorySubtitle: $('#victory-subtitle'),
    victoryStreak: $('#victory-streak'),
    nextRoundBtn: $('#next-round-btn'),
    shareBtn: $('#share-btn'),
    confettiCanvas: $('#confetti-canvas'),

    settingsBtn: $('#settings-btn'),
    statsBtn: $('#stats-btn'),
    achievementsBtn: $('#achievements-btn'),
    settingsOverlay: $('#settings-overlay'),
    statsOverlay: $('#stats-overlay'),
    achievementsOverlay: $('#achievements-overlay'),
    closeBtns: $$('.close-btn'),

    soundToggle: $('#sound-toggle'),
    animToggle: $('#anim-toggle'),
    bgToggle: $('#bg-toggle'),
    themeSwatches: $$('.swatch'),
    resetStatsBtn: $('#reset-stats-btn'),

    statPlayed: $('#stat-played'),
    statWins: $('#stat-wins'),
    statLosses: $('#stat-losses'),
    statDraws: $('#stat-draws'),
    statWinrate: $('#stat-winrate'),
    statStreak: $('#stat-streak'),
    statBestStreak: $('#stat-beststreak'),

    achievementsList: $('#achievements-list'),
    achievementToast: $('#achievement-toast'),
    toastName: $('#toast-name')
  };

  /* ------------------------------------------------------------------ */
  /* Achievements Definition                                              */
  /* ------------------------------------------------------------------ */

  const ACHIEVEMENTS = [
    { id: 'first_win', name: 'First Victory', desc: 'Win your first game', icon: '🥇',
      check: () => data.stats.wins >= 1 },
    { id: 'five_wins', name: '5 Wins', desc: 'Win 5 games total', icon: '⭐',
      check: () => data.stats.wins >= 5 },
    { id: 'ten_wins', name: '10 Wins', desc: 'Win 10 games total', icon: '🌟',
      check: () => data.stats.wins >= 10 },
    { id: 'unbeatable', name: 'Unbeatable', desc: 'Beat the Hard AI', icon: '🛡️',
      check: () => data.achievements._beatHard === true },
    { id: 'streak5', name: 'Win Streak 5', desc: 'Win 5 in a row', icon: '🔥',
      check: () => data.stats.bestStreak >= 5 },
    { id: 'streak10', name: 'Win Streak 10', desc: 'Win 10 in a row', icon: '🚀',
      check: () => data.stats.bestStreak >= 10 }
  ];

  /* ------------------------------------------------------------------ */
  /* Audio (WebAudio synthesized — no external files)                     */
  /* ------------------------------------------------------------------ */

  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { return null; }
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', vol = 0.18, delay = 0) {
    if (!data.settings.sound) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = vol;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const start = ctx.currentTime + delay;
    osc.start(start);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.stop(start + duration + 0.02);
  }

  const Sound = {
    move:  () => playTone(420, 0.12, 'sine', 0.15),
    click: () => playTone(600, 0.08, 'triangle', 0.12),
    win: () => {
      playTone(523.25, 0.15, 'triangle', 0.18, 0);
      playTone(659.25, 0.15, 'triangle', 0.18, 0.12);
      playTone(783.99, 0.25, 'triangle', 0.2, 0.24);
    },
    lose: () => {
      playTone(392, 0.18, 'sawtooth', 0.12, 0);
      playTone(311.13, 0.25, 'sawtooth', 0.12, 0.15);
    },
    draw: () => {
      playTone(330, 0.15, 'square', 0.1, 0);
      playTone(330, 0.15, 'square', 0.1, 0.18);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Loading Screen                                                       */
  /* ------------------------------------------------------------------ */

  function initLoadingScreen() {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 22 + 8;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        els.loaderFill.style.width = '100%';
        setTimeout(() => {
          els.loadingScreen.classList.add('fade-out');
          els.app.classList.remove('hidden');
          requestAnimationFrame(() => els.app.classList.add('show'));
          setTimeout(() => els.loadingScreen.style.display = 'none', 650);
        }, 250);
        return;
      }
      els.loaderFill.style.width = progress + '%';
    }, 120);
  }

  /* ------------------------------------------------------------------ */
  /* Settings Application                                                 */
  /* ------------------------------------------------------------------ */

  function applySettings() {
    els.soundToggle.checked = data.settings.sound;
    els.animToggle.checked = data.settings.animations;
    els.bgToggle.checked = data.settings.lightBg;

    document.body.classList.toggle('no-anim', !data.settings.animations);
    document.body.classList.toggle('light-bg', data.settings.lightBg);
    document.body.setAttribute('data-theme', data.settings.theme);

    els.themeSwatches.forEach(s => s.classList.toggle('active', s.dataset.theme === data.settings.theme));
  }

  /* ------------------------------------------------------------------ */
  /* Daily Challenge                                                      */
  /* ------------------------------------------------------------------ */

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
  }

  function refreshDailyChallenge() {
    const today = todayStr();
    if (data.daily.date !== today) {
      data.daily.date = today;
      data.daily.completed = false;
      saveData();
    }
    els.dailyStatus.textContent = 'Win a match on Hard AI today!';
    if (data.daily.completed) {
      els.dailyCheck.textContent = '✓';
      els.dailyCheck.classList.add('done');
    } else {
      els.dailyCheck.textContent = '—';
      els.dailyCheck.classList.remove('done');
    }
  }

  function checkDailyChallenge(result) {
    if (state.mode === 'ai' && state.difficulty === 'hard' && result === 'win' && !data.daily.completed) {
      data.daily.completed = true;
      saveData();
      refreshDailyChallenge();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Menu Logic                                                           */
  /* ------------------------------------------------------------------ */

  function setupMenu() {
    els.modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        Sound.click();
        els.modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.mode = btn.dataset.mode;
        els.diffRow.classList.toggle('hidden-diff', state.mode !== 'ai');
      });
    });

    els.diffBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        Sound.click();
        els.diffBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.difficulty = btn.dataset.diff;
      });
    });

    els.playBtn.addEventListener('click', () => {
      Sound.click();
      showScreen('game');
      startNewMatch();
    });
  }

  function showScreen(name) {
    els.menuScreen.classList.toggle('active', name === 'menu');
    els.gameScreen.classList.toggle('active', name === 'game');
  }

  /* ------------------------------------------------------------------ */
  /* Score Labels (depend on mode)                                        */
  /* ------------------------------------------------------------------ */

  function updateScoreLabels() {
    if (state.mode === 'ai') {
      els.scoreXLabel.textContent = 'You';
      els.scoreOLabel.textContent = 'AI';
    } else {
      els.scoreXLabel.textContent = 'X';
      els.scoreOLabel.textContent = 'O';
    }
    els.scoreX.textContent = data.scores.x;
    els.scoreO.textContent = data.scores.o;
    els.scoreDraw.textContent = data.scores.draw;
  }

  /* ------------------------------------------------------------------ */
  /* Game Engine                                                          */
  /* ------------------------------------------------------------------ */

  function startNewMatch() {
    data.scores = { x: 0, o: 0, draw: 0 };
    saveData();
    updateScoreLabels();
    startRound();
  }

  function startRound() {
    state.board = Array(9).fill('');
    state.current = 'X';
    state.gameOver = false;
    state.aiThinking = false;

    els.cells.forEach(cell => {
      cell.innerHTML = '';
      cell.className = 'cell';
      cell.classList.remove('filled', 'win-cell', 'disabled', 'x-mark', 'o-mark');
    });
    hideWinLine();
    updateTurnIndicator();
    updateScoreLabels();
  }

  function updateTurnIndicator() {
    const isX = state.current === 'X';
    els.turnDot.classList.toggle('o', !isX);

    if (state.mode === 'ai') {
      els.turnText.textContent = isX ? 'Your Turn' : 'AI Thinking…';
    } else {
      els.turnText.textContent = `Player ${state.current}'s Turn`;
    }

    els.scoreXCard.classList.toggle('active-turn', isX && !state.gameOver);
    els.scoreOCard.classList.toggle('active-turn', !isX && !state.gameOver);
  }

  function getCellIcon(symbol) {
    if (symbol === 'X') {
      return `<svg viewBox="0 0 100 100"><path d="M20,20 L80,80" /><path d="M80,20 L20,80" /></svg>`;
    }
    return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="32" /></svg>`;
  }

  function placeMark(index, symbol) {
    const cell = els.cells[index];
    state.board[index] = symbol;
    cell.innerHTML = getCellIcon(symbol);
    cell.classList.add('filled', symbol === 'X' ? 'x-mark' : 'o-mark');
    Sound.move();
  }

  function handleCellClick(index) {
    if (state.gameOver || state.aiThinking) return;
    if (state.board[index] !== '') return;

    // In AI mode, player is always X and goes when current === 'X'
    if (state.mode === 'ai' && state.current !== 'X') return;

    placeMark(index, state.current);
    const result = evaluateBoard(state.board);

    if (result) {
      endRound(result);
      return;
    }

    state.current = state.current === 'X' ? 'O' : 'X';
    updateTurnIndicator();

    if (state.mode === 'ai' && state.current === 'O') {
      state.aiThinking = true;
      setBoardInteractive(false);
      const thinkDelay = state.difficulty === 'hard' ? 380 : 280;
      setTimeout(() => {
        aiMove();
      }, thinkDelay);
    }
  }

  function setBoardInteractive(interactive) {
    els.cells.forEach((cell, i) => {
      cell.classList.toggle('disabled', !interactive && state.board[i] === '');
    });
  }

  function evaluateBoard(board) {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line };
      }
    }
    if (board.every(c => c !== '')) return { winner: 'draw', line: null };
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* AI Logic                                                             */
  /* ------------------------------------------------------------------ */

  function aiMove() {
    if (state.gameOver) return;
    let index;
    switch (state.difficulty) {
      case 'easy':   index = aiEasyMove(); break;
      case 'medium': index = aiMediumMove(); break;
      case 'hard':   index = aiHardMove(); break;
      default:       index = aiEasyMove();
    }

    placeMark(index, 'O');
    const result = evaluateBoard(state.board);

    state.aiThinking = false;

    if (result) {
      endRound(result);
      return;
    }

    state.current = 'X';
    setBoardInteractive(true);
    updateTurnIndicator();
  }

  function emptyIndices(board) {
    const out = [];
    for (let i = 0; i < 9; i++) if (board[i] === '') out.push(i);
    return out;
  }

  // Easy: fully random
  function aiEasyMove() {
    const empties = emptyIndices(state.board);
    return empties[Math.floor(Math.random() * empties.length)];
  }

  // Medium: win if possible, block if needed, else random (with slight center/corner preference)
  function aiMediumMove() {
    const board = state.board;
    const empties = emptyIndices(board);

    // 1. Try to win
    for (const i of empties) {
      const copy = board.slice();
      copy[i] = 'O';
      if (evaluateBoard(copy)?.winner === 'O') return i;
    }
    // 2. Block opponent's win
    for (const i of empties) {
      const copy = board.slice();
      copy[i] = 'X';
      if (evaluateBoard(copy)?.winner === 'X') return i;
    }
    // 3. Take center
    if (board[4] === '') return 4;
    // 4. Take a random corner
    const corners = [0,2,6,8].filter(i => board[i] === '');
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
    // 5. Random
    return empties[Math.floor(Math.random() * empties.length)];
  }

  // Hard: minimax — unbeatable
  function aiHardMove() {
    const board = state.board;
    let bestScore = -Infinity;
    let bestMove = null;

    for (const i of emptyIndices(board)) {
      const copy = board.slice();
      copy[i] = 'O';
      const score = minimax(copy, 0, false);
      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
    return bestMove;
  }

  function minimax(board, depth, isMaximizing) {
    const result = evaluateBoard(board);
    if (result) {
      if (result.winner === 'O') return 10 - depth;
      if (result.winner === 'X') return depth - 10;
      return 0; // draw
    }

    if (isMaximizing) {
      let best = -Infinity;
      for (const i of emptyIndices(board)) {
        const copy = board.slice();
        copy[i] = 'O';
        best = Math.max(best, minimax(copy, depth + 1, false));
      }
      return best;
    } else {
      let best = Infinity;
      for (const i of emptyIndices(board)) {
        const copy = board.slice();
        copy[i] = 'X';
        best = Math.min(best, minimax(copy, depth + 1, true));
      }
      return best;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Round End / Win Handling                                             */
  /* ------------------------------------------------------------------ */

  function endRound(result) {
    state.gameOver = true;
    setBoardInteractive(false);

    if (result.winner === 'draw') {
      handleDraw();
      return;
    }

    // Highlight winning cells + draw win line
    result.line.forEach(i => els.cells[i].classList.add('win-cell'));
    showWinLine(result.line);

    // Update scores
    if (result.winner === 'X') data.scores.x++;
    else data.scores.o++;
    saveData();
    updateScoreLabels();

    let outcome; // 'win' | 'loss' | (for local: treat as win for stats of whichever)
    if (state.mode === 'ai') {
      outcome = result.winner === 'X' ? 'win' : 'loss';
      updateStats(outcome);
      if (outcome === 'win' && state.difficulty === 'hard') {
        data.achievements._beatHard = true;
        saveData();
      }
      checkDailyChallenge(outcome === 'win' ? 'win' : 'loss');
    } else {
      // Local 2P — track stats from "Player perspective" loosely:
      // Count a win for stats tracking purposes generally (both players' wins recorded as "wins")
      updateStats('win');
    }

    checkAchievements();

    setTimeout(() => showVictory(result.winner), 550);
  }

  function handleDraw() {
    data.scores.draw++;
    saveData();
    updateScoreLabels();
    updateStats('draw');
    Sound.draw();
    setTimeout(() => showVictory('draw'), 400);
  }

  function updateStats(outcome) {
    data.stats.played++;
    if (outcome === 'win') {
      data.stats.wins++;
      data.stats.currentStreak++;
      if (data.stats.currentStreak > data.stats.bestStreak) {
        data.stats.bestStreak = data.stats.currentStreak;
      }
    } else if (outcome === 'loss') {
      data.stats.losses++;
      data.stats.currentStreak = 0;
    } else {
      data.stats.draws++;
      data.stats.currentStreak = 0;
    }
    saveData();
  }

  /* ------------------------------------------------------------------ */
  /* Win Line Drawing                                                     */
  /* ------------------------------------------------------------------ */

  function showWinLine(line) {
    const key = line.join(',');
    const coords = LINE_COORDS[key];
    if (!coords) return;
    const [x1, y1, x2, y2] = coords;
    els.winlineLine.setAttribute('x1', x1);
    els.winlineLine.setAttribute('y1', y1);
    els.winlineLine.setAttribute('x2', x2);
    els.winlineLine.setAttribute('y2', y2);
    els.winlineLine.classList.remove('show');
    // Force reflow so animation restarts
    void els.winlineLine.offsetWidth;
    els.winlineLine.classList.add('show');
  }

  function hideWinLine() {
    els.winlineLine.classList.remove('show');
    els.winlineLine.setAttribute('x1', 0);
    els.winlineLine.setAttribute('y1', 0);
    els.winlineLine.setAttribute('x2', 0);
    els.winlineLine.setAttribute('y2', 0);
  }

  /* ------------------------------------------------------------------ */
  /* Victory Overlay                                                      */
  /* ------------------------------------------------------------------ */

  function showVictory(winner) {
    let icon, title, subtitle, streakText = '';

    if (winner === 'draw') {
      icon = '🤝';
      title = "It's a Draw!";
      subtitle = 'Evenly matched — try again!';
    } else if (state.mode === 'ai') {
      if (winner === 'X') {
        icon = '🏆';
        title = 'Victory!';
        subtitle = `You beat the ${capitalize(state.difficulty)} AI`;
        Sound.win();
        launchConfetti();
        if (data.stats.currentStreak > 1) {
          streakText = `🔥 ${data.stats.currentStreak} win streak!`;
        }
      } else {
        icon = '💀';
        title = 'Defeat';
        subtitle = `The ${capitalize(state.difficulty)} AI wins this round`;
        Sound.lose();
      }
    } else {
      icon = winner === 'X' ? '🔵' : '🌸';
      title = `Player ${winner} Wins!`;
      subtitle = 'Pass the device to the next round';
      Sound.win();
      launchConfetti();
    }

    els.victoryIcon.textContent = icon;
    els.victoryTitle.textContent = title;
    els.victorySubtitle.textContent = subtitle;
    els.victoryStreak.textContent = streakText;

    openOverlay(els.victoryOverlay);
  }

  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ------------------------------------------------------------------ */
  /* Confetti (lightweight canvas particles)                              */
  /* ------------------------------------------------------------------ */

  function launchConfetti() {
    if (!data.settings.animations) return;
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = els.victoryOverlay.querySelector('.victory-panel').getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.scale(dpr, dpr);

    const colors = ['#7c3aed', '#06b6d4', '#f472b6', '#facc15', '#22c55e'];
    const particles = [];
    const count = 70;

    for (let i = 0; i < count; i++) {
      particles.push({
        x: rect.width / 2,
        y: rect.height * 0.25,
        vx: (Math.random() - 0.5) * 8,
        vy: Math.random() * -6 - 2,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 10,
        gravity: 0.18 + Math.random() * 0.08,
        life: 1
      });
    }

    let frame = 0;
    const maxFrames = 90;

    function tick() {
      frame++;
      ctx.clearRect(0, 0, rect.width, rect.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rotation += p.rotSpeed;
        p.life = 1 - frame / maxFrames;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });

      if (frame < maxFrames) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, rect.width, rect.height);
      }
    }
    tick();
  }

  /* ------------------------------------------------------------------ */
  /* Achievements Logic                                                   */
  /* ------------------------------------------------------------------ */

  function checkAchievements() {
    let newlyUnlocked = null;
    ACHIEVEMENTS.forEach(ach => {
      const alreadyUnlocked = data.achievements[ach.id] === true;
      if (!alreadyUnlocked && ach.check()) {
        data.achievements[ach.id] = true;
        if (!newlyUnlocked) newlyUnlocked = ach;
      }
    });
    if (newlyUnlocked) {
      saveData();
      showAchievementToast(newlyUnlocked);
    }
    renderAchievementsList();
  }

  function showAchievementToast(ach) {
    els.toastName.textContent = ach.name;
    els.achievementToast.classList.add('show');
    setTimeout(() => els.achievementToast.classList.remove('show'), 3200);
  }

  function renderAchievementsList() {
    els.achievementsList.innerHTML = ACHIEVEMENTS.map(ach => {
      const unlocked = data.achievements[ach.id] === true;
      return `
        <div class="achievement-item ${unlocked ? '' : 'locked'}">
          <div class="ach-icon">${ach.icon}</div>
          <div class="ach-text">
            <strong>${ach.name}</strong>
            <span>${ach.desc}</span>
          </div>
        </div>`;
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  /* Statistics Panel                                                     */
  /* ------------------------------------------------------------------ */

  function renderStats() {
    const s = data.stats;
    els.statPlayed.textContent = s.played;
    els.statWins.textContent = s.wins;
    els.statLosses.textContent = s.losses;
    els.statDraws.textContent = s.draws;
    const rate = s.played > 0 ? Math.round((s.wins / s.played) * 100) : 0;
    els.statWinrate.textContent = rate + '%';
    els.statStreak.textContent = s.currentStreak;
    els.statBestStreak.textContent = s.bestStreak;
  }

  /* ------------------------------------------------------------------ */
  /* Overlay Helpers                                                      */
  /* ------------------------------------------------------------------ */

  function openOverlay(overlay) {
    overlay.classList.add('show');
  }
  function closeOverlay(overlay) {
    overlay.classList.remove('show');
  }

  /* ------------------------------------------------------------------ */
  /* Event Wiring                                                         */
  /* ------------------------------------------------------------------ */

  function setupBoardEvents() {
    els.cells.forEach((cell, i) => {
      cell.addEventListener('click', () => handleCellClick(i));
      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCellClick(i);
        }
      });
    });
  }

  function setupGameControls() {
    els.backBtn.addEventListener('click', () => {
      Sound.click();
      showScreen('menu');
    });

    els.restartBtn.addEventListener('click', () => {
      Sound.click();
      startRound();
    });

    els.restartMatchBtn.addEventListener('click', () => {
      Sound.click();
      startRound();
    });

    els.newMatchBtn.addEventListener('click', () => {
      Sound.click();
      startNewMatch();
    });

    els.nextRoundBtn.addEventListener('click', () => {
      Sound.click();
      closeOverlay(els.victoryOverlay);
      startRound();
    });

    els.shareBtn.addEventListener('click', () => {
      Sound.click();
      shareResult();
    });
  }

  function shareResult() {
    const text = `I just played GlassTac — a premium glass-themed Tic Tac Toe! 🎮✨ Wins: ${data.stats.wins} | Best streak: ${data.stats.bestStreak}`;
    if (navigator.share) {
      navigator.share({ title: 'GlassTac', text }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        els.shareBtn.textContent = '✅ Copied!';
        setTimeout(() => els.shareBtn.textContent = '📤 Share', 1500);
      }).catch(() => {});
    }
  }

  function setupOverlayPanels() {
    els.settingsBtn.addEventListener('click', () => { Sound.click(); openOverlay(els.settingsOverlay); });
    els.statsBtn.addEventListener('click', () => { Sound.click(); renderStats(); openOverlay(els.statsOverlay); });
    els.achievementsBtn.addEventListener('click', () => { Sound.click(); renderAchievementsList(); openOverlay(els.achievementsOverlay); });

    els.closeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        Sound.click();
        closeOverlay(document.getElementById(btn.dataset.close));
      });
    });

    // Click outside panel closes overlay
    [els.settingsOverlay, els.statsOverlay, els.achievementsOverlay, els.victoryOverlay].forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay && overlay !== els.victoryOverlay) {
          closeOverlay(overlay);
        }
      });
    });

    // Escape key closes top overlay
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        [els.settingsOverlay, els.statsOverlay, els.achievementsOverlay].forEach(o => closeOverlay(o));
      }
    });
  }

  function setupSettingsControls() {
    els.soundToggle.addEventListener('change', () => {
      data.settings.sound = els.soundToggle.checked;
      saveData();
      if (data.settings.sound) Sound.click();
    });

    els.animToggle.addEventListener('change', () => {
      data.settings.animations = els.animToggle.checked;
      saveData();
      applySettings();
      Sound.click();
    });

    els.bgToggle.addEventListener('change', () => {
      data.settings.lightBg = els.bgToggle.checked;
      saveData();
      applySettings();
      Sound.click();
    });

    els.themeSwatches.forEach(sw => {
      sw.addEventListener('click', () => {
        data.settings.theme = sw.dataset.theme;
        saveData();
        applySettings();
        Sound.click();
      });
    });

    els.resetStatsBtn.addEventListener('click', () => {
      Sound.click();
      if (confirm('Reset all statistics, scores, and achievements? This cannot be undone.')) {
        data.stats = structuredClone(defaultData.stats);
        data.scores = structuredClone(defaultData.scores);
        data.achievements = {};
        saveData();
        updateScoreLabels();
        renderStats();
        renderAchievementsList();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Init                                                                 */
  /* ------------------------------------------------------------------ */

  function init() {
    applySettings();
    setupMenu();
    setupBoardEvents();
    setupGameControls();
    setupOverlayPanels();
    setupSettingsControls();
    refreshDailyChallenge();
    renderAchievementsList();
    updateScoreLabels();
    initLoadingScreen();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
