/**
 * js/main.js
 * Application entry point: wires DOM elements, level selection cards,
 * instructions modal, HUD sync, input, renderer, and engine.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { GAME_STATES, CANVAS, LEVELS } = Game.Config;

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
      hudLevelName: document.getElementById('hudLevelName'),
      hudLives: document.getElementById('hudLives'),
      hudTimer: document.getElementById('hudTimer'),
      hudBalance: document.getElementById('hudBalance'),
      hudObjective: document.getElementById('hudObjective'),
      hudTemp: document.getElementById('hudTemp'),
      hudTempPhase: document.getElementById('hudTempPhase'),
      hudTide: document.getElementById('hudTide'),
      hudTidePhase: document.getElementById('hudTidePhase'),
      hudPhase: document.getElementById('hudPhase'),

      menuOverlay: document.getElementById('menuOverlay'),
      instructionsOverlay: document.getElementById('instructionsOverlay'),
      settingsOverlay: document.getElementById('settingsOverlay'),
      pauseOverlay: document.getElementById('pauseOverlay'),
      levelCompleteOverlay: document.getElementById('levelCompleteOverlay'),
      gameOverOverlay: document.getElementById('gameOverOverlay'),
      completeTitle: document.getElementById('completeTitle'),
      completeScore: document.getElementById('completeScore'),
      completeHighScore: document.getElementById('completeHighScore'),
      completeRigs: document.getElementById('completeRigs'),
      finalScore: document.getElementById('finalScore'),
      finalHighScore: document.getElementById('finalHighScore'),

      levelGrid: document.getElementById('levelGrid'),
      selectedLevelMeta: document.getElementById('selectedLevelMeta'),
      startBtnLabel: document.getElementById('startBtnLabel'),

      startBtn: document.getElementById('startBtn'),
      instructionsBtn: document.getElementById('instructionsBtn'),
      closeInstructionsBtn: document.getElementById('closeInstructionsBtn'),
      instructionsPlayBtn: document.getElementById('instructionsPlayBtn'),
      footerInstructionsBtn: document.getElementById('footerInstructionsBtn'),
      pauseInstructionsBtn: document.getElementById('pauseInstructionsBtn'),
      footerSettingsBtn: document.getElementById('footerSettingsBtn'),
      pauseSettingsBtn: document.getElementById('pauseSettingsBtn'),
      closeSettingsBtn: document.getElementById('closeSettingsBtn'),
      settingsDoneBtn: document.getElementById('settingsDoneBtn'),
      settingsSoundBtn: document.getElementById('settingsSoundBtn'),
      settingsDebugBtn: document.getElementById('settingsDebugBtn'),
      resetProgressBtn: document.getElementById('resetProgressBtn'),

      resumeBtn: document.getElementById('resumeBtn'),
      pauseRestartBtn: document.getElementById('pauseRestartBtn'),
      pauseMenuBtn: document.getElementById('pauseMenuBtn'),
      nextLevelBtn: document.getElementById('nextLevelBtn'),
      completeReplayBtn: document.getElementById('completeReplayBtn'),
      completeMenuBtn: document.getElementById('completeMenuBtn'),
      restartBtn: document.getElementById('restartBtn'),
      menuBtn: document.getElementById('menuBtn'),

      togglePauseBtn: document.getElementById('togglePauseBtn'),
      completeLevelBtn: document.getElementById('completeLevelBtn'),
      toggleDebugBtn: document.getElementById('toggleDebugBtn'),
      toggleSoundBtn: document.getElementById('toggleSoundBtn'),
      quickResetBtn: document.getElementById('quickResetBtn'),

      metaResolution: document.getElementById('metaResolution'),
      metaFps: document.getElementById('metaFps'),
      metaTime: document.getElementById('metaTime'),
    };
  }

  function buildLevelCards(dom, onSelect) {
    dom.levelGrid.innerHTML = '';

    return LEVELS.map((level) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.dataset.levelId = String(level.id);
      btn.style.setProperty('--lvl-accent', level.accent);

      btn.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">LVL ${level.id}</span>
          <span class="level-depth">${level.depth}</span>
        </div>
        <span class="level-name">${level.name}</span>
        <span class="level-difficulty">${level.difficulty}</span>
      `;

      btn.title = level.description;
      btn.addEventListener('click', () => onSelect(level.id));
      dom.levelGrid.appendChild(btn);
      return btn;
    });
  }

  function syncHud(dom, levelCards, state) {
    const activeLevelCfg = Game.State.getLevelConfig(state.level);
    const selectedLevelCfg = Game.State.getLevelConfig(state.selectedLevel);

    dom.hudScore.textContent = String(state.score);
    dom.hudHighScore.textContent = String(state.highScore);
    dom.hudLevel.textContent = String(state.level);
    dom.hudLevelName.textContent = activeLevelCfg.name;
    dom.hudLives.textContent = String(state.lives);
    dom.hudTimer.textContent = formatTime(state.elapsedTime);

    const rigSummary = Game.Rigs
      ? Game.Rigs.getBalanceSummary(state.entities.rigs)
      : { balancedCount: 0, totalRequired: 0, allBalanced: false };

    dom.hudBalance.textContent = `${rigSummary.balancedCount}/${rigSummary.totalRequired} ${rigSummary.allBalanced ? 'OK' : 'UNBAL'}`;
    dom.hudBalance.classList.toggle('balance-ok', rigSummary.allBalanced);
    dom.hudBalance.classList.toggle('balance-warn', !rigSummary.allBalanced);

    dom.hudObjective.textContent = rigSummary.allBalanced
      ? 'All balanced — Press Enter!'
      : `Balance ${rigSummary.totalRequired} rigs (${rigSummary.balancedCount}/${rigSummary.totalRequired})`;

    if (state.environment) {
      dom.hudTemp.textContent = `${state.environment.temperatureC.toFixed(1)}°C`;
      dom.hudTempPhase.textContent = state.environment.tempPhase;
      dom.hudTempPhase.classList.toggle('expansion', state.environment.tempPhase === 'EXPANSION');
      dom.hudTempPhase.classList.toggle('contraction', state.environment.tempPhase === 'CONTRACTION');
    }
    if (state.tides) {
      dom.hudTide.textContent = `${Math.round(state.tides.level * 100)}%`;
      dom.hudTidePhase.textContent = state.tides.phaseLabel;
    }
    dom.hudPhase.textContent = state.phase;

    dom.metaResolution.textContent = `${CANVAS.WIDTH}×${CANVAS.HEIGHT}`;
    dom.metaFps.textContent = `${state.fps} FPS`;
    dom.metaTime.textContent = formatTime(state.elapsedTime);

    dom.finalScore.textContent = String(state.score);
    dom.finalHighScore.textContent = String(state.highScore);

    const isLastLevel = state.level >= LEVELS.length;
    dom.levelCompleteOverlay.querySelector('.compact-panel').classList.toggle('master-complete-panel', isLastLevel);
    dom.completeTitle.textContent = isLastLevel
      ? 'Tidepool Master — Expedition Complete'
      : `${activeLevelCfg.name} Balanced`;
    dom.completeScore.textContent = String(state.score);
    dom.completeHighScore.textContent = String(state.highScore);
    dom.completeRigs.textContent = `${rigSummary.balancedCount}/${rigSummary.totalRequired}`;
    dom.nextLevelBtn.textContent = isLastLevel ? 'New Expedition (Level 1) →' : `Next Zone (${state.level + 1}) →`;

    // Sync level selector cards, unlock/completed state & CTA label
    const completedCount = state.progress ? state.progress.completedLevels.length : 0;
    dom.selectedLevelMeta.textContent =
      `Level ${selectedLevelCfg.id} · ${selectedLevelCfg.depth} · ${completedCount}/${LEVELS.length} Completed`;
    dom.startBtnLabel.textContent = `Start Dive — Level ${selectedLevelCfg.id}`;

    levelCards.forEach((card) => {
      const lvlId = Number(card.dataset.levelId);
      const isSelected = lvlId === state.selectedLevel;
      const unlocked = Game.State.isLevelUnlocked(state, lvlId);
      const completed = Game.State.isLevelCompleted(state, lvlId);

      card.disabled = !unlocked;
      card.classList.toggle('selected', isSelected);
      card.classList.toggle('locked', !unlocked);
      card.classList.toggle('completed', completed);
      card.setAttribute('aria-checked', String(isSelected));

      const diffEl = card.querySelector('.level-difficulty');
      if (diffEl) {
        const cfg = Game.State.getLevelConfig(lvlId);
        diffEl.textContent = !unlocked ? '🔒 Locked' : completed ? `✓ ${cfg.difficulty}` : cfg.difficulty;
      }
    });

    // Status dot
    dom.statusDot.classList.remove('playing', 'paused', 'gameover');
    if (state.phase === GAME_STATES.PLAYING) {
      dom.statusDot.classList.add('playing');
    } else if (state.phase === GAME_STATES.PAUSED) {
      dom.statusDot.classList.add('paused');
    } else if (state.phase === GAME_STATES.GAME_OVER) {
      dom.statusDot.classList.add('gameover');
    }

    // Overlays
    dom.menuOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.MENU);
    dom.pauseOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.PAUSED);
    dom.levelCompleteOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.LEVEL_COMPLETE);
    dom.gameOverOverlay.classList.toggle('hidden', state.phase !== GAME_STATES.GAME_OVER);
    dom.instructionsOverlay.classList.toggle('hidden', !state.instructionsOpen);

    // Footer controls
    const inSession = state.phase === GAME_STATES.PLAYING || state.phase === GAME_STATES.PAUSED;
    dom.togglePauseBtn.disabled = !inSession;
    dom.quickResetBtn.disabled = state.phase === GAME_STATES.MENU;
    dom.togglePauseBtn.textContent = state.phase === GAME_STATES.PAUSED ? 'Resume' : 'Pause';
    dom.toggleDebugBtn.textContent = `Diagnostics: ${state.showDiagnostics ? 'ON' : 'OFF'}`;
    dom.settingsDebugBtn.textContent = `Diagnostics: ${state.showDiagnostics ? 'ON' : 'OFF'}`;
    if (Game.Audio) {
      const soundLabel = `Sound: ${Game.Audio.enabled ? 'ON' : 'OFF'}`;
      dom.toggleSoundBtn.textContent = soundLabel;
      dom.settingsSoundBtn.textContent = soundLabel;
    }

    // Complete Level Gate button (stays clickable in PLAYING to demonstrate block if unbalanced!)
    const isPlaying = state.phase === GAME_STATES.PLAYING;
    dom.completeLevelBtn.disabled = !isPlaying;
    dom.completeLevelBtn.classList.toggle('unlocked', isPlaying && rigSummary.allBalanced);
    dom.completeLevelBtn.classList.toggle('locked', isPlaying && !rigSummary.allBalanced);
    dom.completeLevelBtn.textContent = rigSummary.allBalanced
      ? `Complete Zone ✓ (${rigSummary.balancedCount}/${rigSummary.totalRequired})`
      : `Complete Zone (${rigSummary.balancedCount}/${rigSummary.totalRequired})`;
  }

  function bootstrap() {
    const dom = cacheElements();
    const state = Game.State.createInitialState();
    const renderer = new Game.Renderer(dom.canvas);

    let engine = null;
    let levelCards = [];

    const input = new Game.InputManager({
      onTogglePause: () => {
        if (!engine || state.instructionsOpen) return;
        engine.togglePause();
      },
      onEscape: () => {
        if (!engine) return;
        if (state.instructionsOpen) {
          engine.setInstructionsOpen(false);
        } else {
          engine.togglePause();
        }
      },
      onToggleDiagnostics: () => engine && engine.toggleDiagnostics(),
      onConfirm: (keyCode) => {
        if (!engine || state.instructionsOpen) return;
        if (state.phase === GAME_STATES.MENU || state.phase === GAME_STATES.GAME_OVER) {
          engine.startGame();
        } else if (state.phase === GAME_STATES.LEVEL_COMPLETE && keyCode === 'Enter') {
          engine.nextLevel();
        } else if (state.phase === GAME_STATES.PLAYING && keyCode === 'Enter') {
          engine.attemptLevelComplete();
        }
      },
    });

    engine = new Game.GameEngine({
      state,
      renderer,
      input,
      onStateChange: (currentState) => syncHud(dom, levelCards, currentState),
    });

    levelCards = buildLevelCards(dom, (levelId) => engine.selectLevel(levelId));

    // Menu & session buttons
    dom.startBtn.addEventListener('click', () => engine.startGame());
    dom.resumeBtn.addEventListener('click', () => engine.resumeGame());
    dom.pauseRestartBtn.addEventListener('click', () => engine.startGame());
    dom.pauseMenuBtn.addEventListener('click', () => engine.returnToMenu());
    dom.nextLevelBtn.addEventListener('click', () => engine.nextLevel());
    dom.completeReplayBtn.addEventListener('click', () => engine.startGame());
    dom.completeMenuBtn.addEventListener('click', () => engine.returnToMenu());
    dom.restartBtn.addEventListener('click', () => engine.startGame());
    dom.menuBtn.addEventListener('click', () => engine.returnToMenu());

    // Instructions modal triggers
    dom.instructionsBtn.addEventListener('click', () => engine.setInstructionsOpen(true));
    dom.footerInstructionsBtn.addEventListener('click', () => engine.setInstructionsOpen(true));
    dom.pauseInstructionsBtn.addEventListener('click', () => engine.setInstructionsOpen(true));
    dom.closeInstructionsBtn.addEventListener('click', () => engine.setInstructionsOpen(false));
    dom.instructionsPlayBtn.addEventListener('click', () => engine.setInstructionsOpen(false));
    dom.instructionsOverlay.addEventListener('click', (event) => {
      if (event.target === dom.instructionsOverlay) {
        engine.setInstructionsOpen(false);
      }
    });

    // Settings modal triggers
    const setSettingsOpen = (open) => {
      dom.settingsOverlay.classList.toggle('hidden', !open);
    };
    dom.footerSettingsBtn.addEventListener('click', () => setSettingsOpen(true));
    dom.pauseSettingsBtn.addEventListener('click', () => setSettingsOpen(true));
    dom.closeSettingsBtn.addEventListener('click', () => setSettingsOpen(false));
    dom.settingsDoneBtn.addEventListener('click', () => setSettingsOpen(false));
    dom.settingsOverlay.addEventListener('click', (event) => {
      if (event.target === dom.settingsOverlay) setSettingsOpen(false);
    });
    dom.settingsSoundBtn.addEventListener('click', () => {
      if (!Game.Audio) return;
      Game.Audio.toggle();
      syncHud(dom, levelCards, state);
    });
    dom.settingsDebugBtn.addEventListener('click', () => engine.toggleDiagnostics());
    dom.resetProgressBtn.addEventListener('click', () => {
      state.progress = { highestUnlocked: 1, completedLevels: [] };
      state.highScore = 0;
      Game.State.saveProgress(state.progress);
      Game.State.saveHighScore(0);
      Game.State.selectLevel(state, 1);
      syncHud(dom, levelCards, state);
    });

    // Footer buttons
    dom.togglePauseBtn.addEventListener('click', () => engine.togglePause());
    dom.completeLevelBtn.addEventListener('click', () => engine.attemptLevelComplete());
    dom.toggleDebugBtn.addEventListener('click', () => engine.toggleDiagnostics());
    dom.toggleSoundBtn.addEventListener('click', () => {
      if (!Game.Audio) return;
      const isOn = Game.Audio.toggle();
      dom.toggleSoundBtn.textContent = `Sound: ${isOn ? 'ON' : 'OFF'}`;
    });
    dom.quickResetBtn.addEventListener('click', () => engine.startGame());

    // Soft button click sound & Web Audio unlock on first interaction
    document.addEventListener('click', (event) => {
      if (!Game.Audio) return;
      Game.Audio.unlock();
      if (event.target.closest('button')) {
        Game.Audio.playClick();
      }
    });

    input.attach();
    input.attachCanvasPointer(dom.canvas, CANVAS.WIDTH, CANVAS.HEIGHT);
    renderer.attachResizeListener();
    syncHud(dom, levelCards, state);
    engine.startLoop();

    Game.instance = { state, renderer, input, engine };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.HalcyonGame);
