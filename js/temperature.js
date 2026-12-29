/**
 * js/temperature.js
 * Ambient temperature cycle with EXPANSION and CONTRACTION phases
 * that subtly affect inclinometer balance.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { TEMPERATURE } = Game.Config;

  function createEnvironmentState() {
    return {
      temperatureC: TEMPERATURE.BASE_C,
      tempPhase: TEMPERATURE.PHASE_EXPANSION,
      thermalDrift: 0, // Subtle deg/s applied to inclinometer rigs
    };
  }

  function updateTemperature(state, levelCfg) {
    if (!state.environment) {
      state.environment = createEnvironmentState();
    }

    const lvlScale = 1 + ((levelCfg ? levelCfg.id : 1) - 1) * 0.15;
    const wave = Math.sin(state.totalTime * TEMPERATURE.CYCLE_SPEED);
    const temp = TEMPERATURE.BASE_C + wave * TEMPERATURE.AMPLITUDE_C * lvlScale;

    state.environment.temperatureC = temp;
    state.environment.tempPhase =
      temp >= TEMPERATURE.BASE_C ? TEMPERATURE.PHASE_EXPANSION : TEMPERATURE.PHASE_CONTRACTION;

    // Positive drift during EXPANSION, negative drift during CONTRACTION
    state.environment.thermalDrift = wave * TEMPERATURE.THERMAL_DRIFT_DEG * lvlScale;
  }

  Game.Temperature = {
    createEnvironmentState,
    updateTemperature,
  };
})(window.HalcyonGame);
