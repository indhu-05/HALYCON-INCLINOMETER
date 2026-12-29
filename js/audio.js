/**
 * js/audio.js
 * Lightweight procedural Web Audio synthesizer for soft ocean waves,
 * UI button clicks, rig balance chimes, and level completion fanfare.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.oceanGain = null;
      this.oceanFilter = null;
      this.oceanLfo = null;
      this._unlocked = false;
    }

    unlock() {
      if (this._unlocked) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._unlocked = true;
      this._startOceanAmbience();
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      if (this.oceanGain && this.ctx) {
        this.oceanGain.gain.setTargetAtTime(this.enabled ? 0.045 : 0.0, this.ctx.currentTime, 0.15);
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    _startOceanAmbience() {
      if (!this.ctx || this.oceanGain) return;

      // 2-second looping brown-ish noise buffer for soft ocean surf
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.8;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      this.oceanFilter = this.ctx.createBiquadFilter();
      this.oceanFilter.type = 'lowpass';
      this.oceanFilter.frequency.value = 340;

      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = this.enabled ? 0.045 : 0.0;

      // Slow LFO gently swells the wave filter like lapping tidewater
      this.oceanLfo = this.ctx.createOscillator();
      this.oceanLfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 160;
      this.oceanLfo.connect(lfoGain);
      lfoGain.connect(this.oceanFilter.frequency);

      source.connect(this.oceanFilter);
      this.oceanFilter.connect(this.oceanGain);
      this.oceanGain.connect(this.ctx.destination);

      source.start();
      this.oceanLfo.start();
    }

    _playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() {
      this.unlock();
      this._playTone(540, 0.065, 'triangle', 0.05);
    }

    playBalanceChime() {
      this.unlock();
      this._playTone(523.25, 0.22, 'sine', 0.07, 0);     // C5
      this._playTone(659.25, 0.28, 'sine', 0.07, 0.07);  // E5
      this._playTone(783.99, 0.36, 'sine', 0.06, 0.14);  // G5
    }

    playBlockedTone() {
      this.unlock();
      this._playTone(196.0, 0.12, 'triangle', 0.07, 0);
      this._playTone(174.6, 0.16, 'triangle', 0.06, 0.09);
    }

    playLevelCompleteFanfare(isFinal = false) {
      this.unlock();
      const notes = isFinal
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [440.0, 554.37, 659.25, 880.0];
      notes.forEach((freq, i) => {
        this._playTone(freq, 0.38, 'sine', 0.075, i * 0.085);
      });
    }
  }

  Game.Audio = new SoundManager();
})(window.HalcyonGame);
