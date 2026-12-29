/**
 * js/main.js
 * Application entry point: wires DOM elements, HUD sync, input, renderer, and engine.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { GAME_STATES, CANVAS } = Game.Config;

  function formatTime(seconds) {
    const clamped = Math.max(0, seconds);
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    const minStr = String(mins).padStart(2, '0');
    const secStr = secs.toFixed(1).padStart(4, '0');
    return `${minStr}:${secStr}`;
  }

  function cacheElements() {
    return {
      canvas: document.getElementById('gameCanvas'),
      statusDot: document.getElementById('statusDot'),
      hudScore: document.getElementById('hudScore'),
      hudHighScore: document.getElementById('hudHighScore'),
      hudLevel: document.getElementById('hudLevel'),
      hudLives: document.getElementById('hudLives'),
      hudPhase: document.getElementById('hudPhase'),

      menuOverlay: document.getElementById('menuOverlay'),
      pauseOverlay: document.getElementById('pauseOverlay'),
      gameOverOverlay: document.getElementById('gameOverOverlay'),
      finalScore: document.getElementById('finalScore'),
      finalHighScore: document.getElementById('finalHighScore'),

      startBtn: document.getElementById('startBtn'),
      resumeBtn: document.getElementById('resumeBtn'),
      pauseRestartBtn: document.getElementById('pauseRestartBtn'),
      restartBtn: document.getElementById('restartBtn'),
      menuBtn: document.getElementById('menuBtn'),

      togglePauseBtn: document.getElementById('togglePauseBtn'),
      toggleDebugBtn: document.getElementById('toggleDebugBtn'),
      quickResetBtn: document.getElementById('quickResetBtn'),

      metaResolution: document.getElementById('metaResolution'),
      metaFps: document.getElementById('metaFps'),
      metaTime: document.getElementById('metaTime'),
    };
  }

  function syncHud(dom, state) {
    dom.hudScore.textContent = String(state.score);
    dom.hudHighScore.textContent = String(state.highScore);
    dom.hudLevel.textContent = String(state.level);
    dom.hudLives.textContent = String(state.lives);
    dom.hudPhase.textContent = state.phase;

    dom.metaResolution.textContent = `${CANVAS.WIDTH}×${CANVAS.HEIGHT}`;
    dom.metaFps.textContent = `${state.fps} FPS`;
    dom.metaTime.textContent = formatTime(state.elapsedTime);

    dom.finalScore.textContent = String(state.score);
    dom.finalHighScore.textContent = String(state.highScore);

    // Status indicator dot
    dom.statusDot.classList.remove('playing', 'paused', 'gameover');
    if (state.phase === GAME_STATES.PLAYING) {
      dom.statusDot.classList.add('playing');
    } else if (state.phase === GAME_STATES.PAUSED) {
      dom.statusDot.classList.add('paused');
    } else if (state.phase === GAME_STATES.GAME_OVER) {
      dom.statusDot.classList.add('gameover');
    }

    // Overlays visibility
    dom.menuOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.MENU);
    dom.pauseOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.PAUSED);
    dom.gameOverOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.GAME_OVER);

    // Footer button states
    const inSession = state.phase === GAME_STATES.PLAYING || state.phase === GAME_STATES.PAUSED;
    dom.togglePauseBtn.disabled = !inSession;
    dom.quickResetBtn.disabled = state.phase === GAME_STATES.MENU;
    dom.togglePauseBtn.textContent = state.phase === GAME_STATES.PAUSED ? 'Resume' : 'Pause';
    dom.toggleDebugBtn.textContent = `Diagnostics: ${state.showDiagnostics ? 'ON' : 'OFF'}`;
  }

  function bootstrap() {
    const dom = cacheElements();
    const state = Game.State.createInitialState();
    const renderer = new Game.Renderer(dom.canvas);

    let engine = null;

    const input = new Game.InputManager({
      onTogglePause: () => engine && engine.togglePause(),
      onToggleDiagnostics: () => engine && engine.toggleDiagnostics(),
      onConfirm: () => {
        if (!engine) return;
        if (state.phase === GAME_STATES.MENU || state.phase === GAME_STATES.GAME_OVER) {
          engine.startGame();
        }
      },
    });

    engine = new Game.GameEngine({
      state,
      renderer,
      input,
      onStateChange: (currentState) => syncHud(dom, currentState),
    });

    // Wire UI button actions
    dom.startBtn.addEventListener('click', () => engine.startGame());
    dom.resumeBtn.addEventListener('click', () => engine.resumeGame());
    dom.pauseRestartBtn.addEventListener('click', () => engine.startGame());
    dom.restartBtn.addEventListener('click', () => engine.startGame());
    dom.menuBtn.addEventListener('click', () => engine.returnToMenu());
    dom.togglePauseBtn.addEventListener('click', () => engine.togglePause());
    dom.toggleDebugBtn.addEventListener('click', () => engine.toggleDiagnostics());
    dom.quickResetBtn.addEventListener('click', () => engine.startGame());

    // Start listeners and main loop
    input.attach();
    renderer.attachResizeListener();
    syncHud(dom, state);
    engine.startLoop();

    // Expose controller instance for easy debugging in browser console
    Game.instance = { state, renderer, input, engine };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.HalcyonGame);
