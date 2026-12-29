/**
 * js/rigs.js
 * Coastal inclinometer rigs with brass protractor arcs, physically swinging
 * plumb-bobs, strict tilt + bob angle balance mechanics (GREEN balanced / RED unbalanced),
 * and level-completion gating helpers.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { RIGS, COLORS, GAME_STATES } = Game.Config;

  // Positions verified clear of all cove boulders & cliff colliders
  const RIG_BLUEPRINTS = Object.freeze([
    // Beginner Cove (Level 1): single central tidepool rig for learning movement & plumb-bob balancing
    Object.freeze({ id: 'ALPHA', x: 480, y: 332, baseTilt: -14.0, minLevel: 1, maxLevel: 1, surface: 'shore', required: true }),
    // Rocky Tidepool (Level 2) & advanced zones (Levels 3–4)
    Object.freeze({ id: 'ALPHA', x: 224, y: 368, baseTilt: -17.5, minLevel: 2, surface: 'shore', required: true }),
    Object.freeze({ id: 'BETA', x: 480, y: 304, baseTilt: 14.0, minLevel: 2, surface: 'water', required: true }),
    Object.freeze({ id: 'GAMMA', x: 734, y: 362, baseTilt: -21.0, minLevel: 3, surface: 'path', required: true }),
    Object.freeze({ id: 'DELTA', x: 378, y: 404, baseTilt: 19.5, minLevel: 4, surface: 'shore', required: true }),
    Object.freeze({ id: 'EPSILON', x: 604, y: 392, baseTilt: -16.5, minLevel: 6, surface: 'shore', required: true }),
  ]);

  /**
   * Computes exact alignment between the rig's tilt angle and the plumb-bob angle.
   * A rig is strictly BALANCED (GREEN) only when BOTH tilt and plumb-bob settle
   * within tolerance; otherwise it is UNBALANCED (RED).
   */
  function evaluateBalance(rig, tightTolerance = false) {
    const absTilt = Math.abs(rig.tiltAngle);
    const absBob = Math.abs(rig.bobAngle);
    const angleDiff = rig.tiltAngle - rig.bobAngle;
    const absDiff = Math.abs(angleDiff);

    const tiltLimit = tightTolerance ? 2.2 : RIGS.BALANCED_TILT_DEG;
    const bobLimit = tightTolerance ? 2.6 : RIGS.BALANCED_BOB_DEG;
    const diffLimit = tightTolerance ? 2.6 : RIGS.BALANCED_DIFF_DEG;

    const tiltOk = absTilt <= tiltLimit;
    const bobOk = absBob <= bobLimit;
    const diffOk = absDiff <= diffLimit;
    const isBalanced = tiltOk && bobOk && diffOk;

    return {
      isBalanced,
      tiltOk,
      bobOk,
      diffOk,
      angleDiff,
      absTilt,
      absBob,
    };
  }

  /**
   * Returns clear binary status styling: GREEN for BALANCED, RED for UNBALANCED.
   */
  function getRigStatus(rig, tightTolerance = false) {
    const check = evaluateBalance(rig, tightTolerance);
    if (check.isBalanced) {
      return {
        key: 'balanced',
        label: 'BALANCED',
        shortLabel: 'BALANCED',
        color: RIGS.COLOR_BALANCED,
        isBalanced: true,
        ...check,
      };
    }
    return {
      key: 'unbalanced',
      label: 'UNBALANCED',
      shortLabel: 'UNBAL',
      color: RIGS.COLOR_UNBALANCED,
      isBalanced: false,
      ...check,
    };
  }

  /**
   * Summarizes required rig completion status to enforce the level-completion gate.
   */
  function getBalanceSummary(rigs) {
    const list = rigs || [];
    const required = list.filter((r) => r.required !== false);
    const remainingIds = [];
    let balancedCount = 0;

    for (let i = 0; i < required.length; i += 1) {
      const rig = required[i];
      if (getRigStatus(rig).isBalanced) {
        balancedCount += 1;
      } else {
        remainingIds.push(rig.id);
      }
    }

    return {
      balancedCount,
      totalRequired: required.length,
      allBalanced: required.length > 0 && balancedCount === required.length,
      remainingIds,
    };
  }

  /**
   * Builds the level's required inclinometer rigs with initial off-balance tilts.
   */
  function createRigs(levelCfg) {
    const lvlId = levelCfg ? levelCfg.id : 1;
    const tiltMultiplier = 0.85 + lvlId * 0.12;

    return RIG_BLUEPRINTS
      .filter((bp) => lvlId >= bp.minLevel && (!bp.maxLevel || lvlId <= bp.maxLevel))
      .map((bp, index) => {
        const rawTilt = bp.baseTilt * tiltMultiplier;
        const clampedTilt = Math.max(-RIGS.MAX_TILT_DEG + 2, Math.min(RIGS.MAX_TILT_DEG - 2, rawTilt));
        const bobAngle = clampedTilt * 0.35;
        return {
          id: bp.id,
          name: `Rig ${bp.id}`,
          required: bp.required,
          x: bp.x,
          y: bp.y,
          surface: bp.surface,
          tiltAngle: clampedTilt,        // Frame tilt value (deg)
          tiltVel: 0,                    // Frame angular velocity (deg/s)
          bobAngle,                      // Plumb-bob vertical angle value (deg)
          bobVel: 0,                     // Pendulum angular velocity (deg/s)
          angleDiff: clampedTilt - bobAngle,
          isBalanced: false,
          lockTimer: 0,
          isLockedBalanced: false,
          hasScored: false,
          isInteracting: false,
          swellPhase: index * 1.9,
          celebratePulse: 0,
        };
      });
  }

  function findNearestRig(rigs, point, maxRadius) {
    let best = null;
    let bestDist = maxRadius;

    for (let i = 0; i < rigs.length; i += 1) {
      const rig = rigs[i];
      const dist = Math.hypot(point.x - rig.x, point.y - rig.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = rig;
      }
    }
    return best;
  }

  /**
   * Updates rig tilt values, player interactions, plumb-bob pendulum angle physics,
   * binary green/red balance status, and completion flags.
   */
  function updateRigs(state, input, dt, levelCfg) {
    const rigs = state.entities.rigs;
    if (!rigs || rigs.length === 0) return;

    const player = state.entities.player;
    const isPlaying = state.phase === GAME_STATES.PLAYING;

    let activeRig = null;
    let pointerHoldingRig = null;

    if (isPlaying && input && input.pointer && input.pointer.isDown) {
      pointerHoldingRig = findNearestRig(rigs, input.pointer, RIGS.CLICK_RADIUS);
    }

    if (isPlaying && player) {
      activeRig = findNearestRig(rigs, player, RIGS.INTERACT_RADIUS);
    }

    if (!activeRig && pointerHoldingRig) {
      activeRig = pointerHoldingRig;
    }

    state.activeRigId = activeRig ? activeRig.id : null;

    for (let i = 0; i < rigs.length; i += 1) {
      const rig = rigs[i];
      const prevTilt = rig.tiltAngle;
      let isAutoLeveling = false;
      rig.isInteracting = false;

      if (isPlaying) {
        const isActive = activeRig && activeRig.id === rig.id;
        const clickedThis = pointerHoldingRig && pointerHoldingRig.id === rig.id;

        if (isActive || clickedThis) {
          const left = input && input.isTiltLeftDown && input.isTiltLeftDown();
          const right = input && input.isTiltRightDown && input.isTiltRightDown();
          const auto = (input && input.isAutoLevelDown && input.isAutoLevelDown()) || clickedThis;

          if (left && !right) {
            rig.tiltAngle -= RIGS.MANUAL_TILT_RATE * dt;
            rig.isInteracting = true;
            rig.isLockedBalanced = false;
            rig.lockTimer = 0;
          } else if (right && !left) {
            rig.tiltAngle += RIGS.MANUAL_TILT_RATE * dt;
            rig.isInteracting = true;
            rig.isLockedBalanced = false;
            rig.lockTimer = 0;
          } else if (auto) {
            isAutoLeveling = true;
            const step = RIGS.AUTO_LEVEL_RATE * dt;
            if (Math.abs(rig.tiltAngle) <= step) {
              rig.tiltAngle = 0;
            } else {
              rig.tiltAngle -= Math.sign(rig.tiltAngle) * step;
            }
            rig.isInteracting = true;
          }
        }

        // Subtle living ocean swell & ambient thermal expansion/contraction gently nudge uncalibrated rigs
        if (!rig.isInteracting && !rig.isLockedBalanced) {
          const swellForce = Math.sin(state.totalTime * levelCfg.swellFreq * 0.7 + rig.swellPhase);
          const nudge = swellForce * (0.55 + levelCfg.id * 0.38) * dt;
          const thermal = state.environment ? state.environment.thermalDrift * dt : 0;
          rig.tiltAngle += nudge + thermal;
        }
      }

      // Clamp rig tilt within physical arc range
      rig.tiltAngle = Math.max(-RIGS.MAX_TILT_DEG, Math.min(RIGS.MAX_TILT_DEG, rig.tiltAngle));
      rig.tiltVel = dt > 0 ? (rig.tiltAngle - prevTilt) / dt : 0;

      // Damped gravity pendulum for the plumb-bob angle
      const gravityK = 28;
      const damping = isAutoLeveling ? RIGS.AUTO_BOB_DAMPING : 3.4;
      const inertialKick = isAutoLeveling ? -rig.tiltVel * 0.32 : -rig.tiltVel * 1.1;
      const ambientWave = isAutoLeveling
        ? 0
        : Math.sin(state.totalTime * levelCfg.swellFreq * 1.1 + rig.swellPhase) *
          (rig.isLockedBalanced ? 1.2 : 3.6 + levelCfg.id * 0.7);

      const bobAccel = -gravityK * rig.bobAngle - damping * rig.bobVel + inertialKick + ambientWave;
      rig.bobVel += bobAccel * dt;
      rig.bobAngle += rig.bobVel * dt;
      rig.bobAngle = Math.max(-32, Math.min(32, rig.bobAngle));

      // Evaluate strict tilt + plumb-bob balance values
      const status = getRigStatus(rig);
      rig.angleDiff = status.angleDiff;
      rig.isBalanced = status.isBalanced;

      if (isPlaying) {
        if (status.isBalanced) {
          if (!rig.isLockedBalanced) {
            rig.lockTimer += dt;
            if (rig.lockTimer >= RIGS.LOCK_DURATION) {
              rig.isLockedBalanced = true;
              rig.celebratePulse = 1.0;
              if (!rig.hasScored) {
                rig.hasScored = true;
                Game.State.addScore(state, RIGS.BALANCE_SCORE);
              }
            }
          }
        } else {
          rig.lockTimer = 0;
          rig.isLockedBalanced = false;
        }
      }

      if (rig.celebratePulse > 0) {
        rig.celebratePulse = Math.max(0, rig.celebratePulse - dt * 1.6);
      }
    }

    const summary = getBalanceSummary(rigs);
    if (isPlaying && summary.allBalanced && !state.allRigsBalanced) {
      state.allRigsBalanced = true;
      Game.State.addScore(state, RIGS.ALL_BALANCED_BONUS);
    } else if (!summary.allBalanced) {
      state.allRigsBalanced = false;
    }
  }

  /**
   * Renders a single inclinometer rig with timber A-frame, brass degree arc,
   * visible hanging plumb-bob (GREEN balanced / RED unbalanced), and tilt/bob values.
   */
  function drawRig(ctx, rig, isActive, totalTime, levelCfg, alertUnbalanced) {
    const status = getRigStatus(rig);
    const pulse = 0.5 + 0.5 * Math.sin(totalTime * 3.8 + rig.swellPhase);

    ctx.save();
    ctx.translate(rig.x, rig.y);

    // 1. Red pulsing alert ring if player tried to complete level while this rig is unbalanced
    if (alertUnbalanced && !status.isBalanced) {
      ctx.beginPath();
      ctx.arc(0, -18, 34 + pulse * 14, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 90, 95, ${(0.45 + pulse * 0.5).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // 2. Interaction range highlight halo when player is near
    if (isActive) {
      ctx.beginPath();
      ctx.ellipse(0, 8, 36 + pulse * 4, 15 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = status.color;
      ctx.globalAlpha = 0.6 + pulse * 0.25;
      ctx.lineWidth = 1.9;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Celebration ripple when newly balanced
    if (rig.celebratePulse > 0) {
      const expand = 1 - rig.celebratePulse;
      ctx.beginPath();
      ctx.arc(0, -18, 22 + expand * 38, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(46, 230, 138, ${(rig.celebratePulse * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    // 3. Contact shadow or shallow-water base ring
    if (rig.surface === 'water') {
      ctx.beginPath();
      ctx.ellipse(0, 12, 26 + pulse * 2, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(218, 250, 246, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 12, 24, 8, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 16, 22, 0.36)';
      ctx.fill();
    }

    // 4. Sturdy ground timber tripod frame
    ctx.strokeStyle = '#3d3026';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 11);
    ctx.lineTo(0, -24);
    ctx.lineTo(20, 11);
    ctx.stroke();

    ctx.strokeStyle = '#755c46';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-19, 10);
    ctx.lineTo(0, -23);
    ctx.lineTo(19, 10);
    ctx.stroke();

    // 5. Tilting brass protractor instrument assembly
    const pivotY = -28;
    const tiltRad = (rig.tiltAngle * Math.PI) / 180;
    const arcRadius = 30;

    ctx.save();
    ctx.translate(0, pivotY);

    ctx.save();
    ctx.rotate(tiltRad);

    // Crossbar
    ctx.strokeStyle = '#c99b52';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-arcRadius - 4, 0);
    ctx.lineTo(arcRadius + 4, 0);
    ctx.stroke();

    // Supporting struts
    ctx.strokeStyle = 'rgba(201, 155, 82, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-arcRadius * 0.74, arcRadius * 0.67);
    ctx.moveTo(0, 0);
    ctx.lineTo(arcRadius * 0.74, arcRadius * 0.67);
    ctx.stroke();

    // Curved protractor arc tinted subtle green/red by live status
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, Math.PI * 0.5 - 0.62, Math.PI * 0.5 + 0.62);
    ctx.strokeStyle = status.isBalanced ? '#174434' : '#4a1d22';
    ctx.lineWidth = 6.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, Math.PI * 0.5 - 0.62, Math.PI * 0.5 + 0.62);
    ctx.strokeStyle = status.color;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Bright GREEN center target balance zone (±3.5° visual notch)
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, Math.PI * 0.5 - 0.11, Math.PI * 0.5 + 0.11);
    ctx.strokeStyle = RIGS.COLOR_BALANCED;
    ctx.lineWidth = 4.6;
    ctx.stroke();

    // Degree ticks along protractor arc
    for (let deg = -30; deg <= 30; deg += 10) {
      const ang = Math.PI * 0.5 + (deg * Math.PI) / 180;
      const rIn = deg === 0 ? arcRadius - 6.5 : arcRadius - 4;
      const rOut = arcRadius + 3.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
      ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
      ctx.strokeStyle = deg === 0 ? '#eef9f8' : 'rgba(238, 249, 248, 0.55)';
      ctx.lineWidth = deg === 0 ? 1.8 : 1;
      ctx.stroke();
    }

    ctx.restore();

    // 6. Visible hanging plumb-bob (GREEN when balanced, RED when unbalanced)
    const bobRad = (rig.bobAngle * Math.PI) / 180;
    const cordLen = arcRadius + 3;
    const bobX = Math.sin(bobRad) * cordLen;
    const bobY = Math.cos(bobRad) * cordLen;

    ctx.strokeStyle = '#eef9f8';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    const glow = ctx.createRadialGradient(bobX, bobY + 3, 1, bobX, bobY + 3, 15);
    glow.addColorStop(0, `${status.color}cc`);
    glow.addColorStop(1, `${status.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bobX, bobY + 3, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(bobX, bobY);
    ctx.rotate(-bobRad);

    ctx.fillStyle = status.color;
    ctx.strokeStyle = '#121c20';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 10.5);
    ctx.lineTo(-5.4, 0.5);
    ctx.quadraticCurveTo(0, -4.6, 5.4, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.ellipse(-1.4, 0.8, 1.3, 2.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Top apex pivot brass cap
    ctx.fillStyle = status.isBalanced ? '#2ee68a' : '#f6d28b';
    ctx.strokeStyle = '#241b12';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // End pivot transform

    // 7. Floating status badge with explicit ID + tilt angle + GREEN/RED state
    const badgeY = -58;
    const angleText = `${rig.tiltAngle >= 0 ? '+' : ''}${rig.tiltAngle.toFixed(1)}°`;
    const badgeW = 104;
    const badgeH = 22;

    ctx.fillStyle = status.isBalanced ? 'rgba(9, 44, 31, 0.88)' : 'rgba(54, 16, 20, 0.88)';
    ctx.strokeStyle = isActive ? '#eef9f8' : status.color;
    ctx.lineWidth = isActive ? 1.8 : 1.25;
    ctx.beginPath();
    ctx.roundRect(-badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = status.color;
    ctx.beginPath();
    ctx.arc(-badgeW / 2 + 10, badgeY, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 9.8px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = '#eef9f8';
    ctx.textAlign = 'left';
    ctx.fillText(rig.id, -badgeW / 2 + 18, badgeY + 3.4);
    ctx.textAlign = 'right';
    ctx.fillStyle = status.color;
    ctx.fillText(angleText, badgeW / 2 - 8, badgeY + 3.4);

    // 8. Active rig interaction cue with BOTH tilt & bob angle values
    if (isActive) {
      const cueY = -82;
      const bobStr = `${rig.bobAngle >= 0 ? '+' : ''}${rig.bobAngle.toFixed(1)}°`;
      ctx.fillStyle = 'rgba(4, 24, 33, 0.92)';
      ctx.strokeStyle = status.color;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-70, cueY - 10, 140, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 9.2px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = '#eef9f8';
      ctx.textAlign = 'center';
      ctx.fillText(`BOB ${bobStr} · Q/E · SPACE`, 0, cueY + 3.2);
    }

    // Lock progress bar while settling into GREEN BALANCED
    if (rig.lockTimer > 0 && !rig.isLockedBalanced) {
      const ratio = Math.min(1, rig.lockTimer / RIGS.LOCK_DURATION);
      ctx.fillStyle = 'rgba(4, 24, 33, 0.8)';
      ctx.fillRect(-26, -44, 52, 4);
      ctx.fillStyle = RIGS.COLOR_BALANCED;
      ctx.fillRect(-26, -44, 52 * ratio, 4);
    }

    ctx.restore();
  }

  /**
   * Top-right sea-glass panel displaying exact TILT, BOB, and GREEN/RED balance status
   * for every required rig, plus the completion-lock state.
   */
  function drawRigStatusPanel(ctx, state, levelCfg) {
    const rigs = state.entities.rigs;
    if (!rigs || rigs.length === 0 || state.phase === GAME_STATES.MENU) return;

    const summary = getBalanceSummary(rigs);
    const panelW = 242;
    const rowH = 22;
    const headerH = 34;
    const footerH = 24;
    const panelH = headerH + rigs.length * rowH + footerH;
    const x = state.world.width - panelW - 14;
    const y = 14;

    ctx.save();
    ctx.fillStyle = 'rgba(4, 24, 33, 0.82)';
    ctx.strokeStyle = summary.allBalanced
      ? 'rgba(46, 230, 138, 0.85)'
      : 'rgba(255, 90, 95, 0.65)';
    ctx.lineWidth = summary.allBalanced ? 1.6 : 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, panelW, panelH, 10);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.font = '600 10px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = summary.allBalanced ? RIGS.COLOR_BALANCED : COLORS.ACCENT_SEAFOAM;
    ctx.textAlign = 'left';
    ctx.fillText('REQUIRED RIGS', x + 12, y + 19);

    ctx.textAlign = 'right';
    ctx.fillStyle = summary.allBalanced ? RIGS.COLOR_BALANCED : RIGS.COLOR_UNBALANCED;
    ctx.fillText(`${summary.balancedCount}/${summary.totalRequired} BALANCED`, x + panelW - 12, y + 19);

    ctx.strokeStyle = 'rgba(184, 242, 230, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 27);
    ctx.lineTo(x + panelW - 10, y + 27);
    ctx.stroke();

    // Per-rig rows with TILT and BOB angle values
    rigs.forEach((rig, idx) => {
      const ry = y + headerH + idx * rowH + 12;
      const status = getRigStatus(rig);
      const isActive = state.activeRigId === rig.id;

      if (isActive) {
        ctx.fillStyle = 'rgba(92, 225, 230, 0.12)';
        ctx.beginPath();
        ctx.roundRect(x + 6, ry - 11, panelW - 12, 18, 5);
        ctx.fill();
      }

      // Green / Red status dot
      ctx.fillStyle = status.color;
      ctx.beginPath();
      ctx.arc(x + 15, ry - 2, 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Rig name
      ctx.font = '600 10px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = isActive ? '#ffffff' : '#d8efee';
      ctx.textAlign = 'left';
      ctx.fillText(rig.id, x + 24, ry + 1.5);

      // Exact TILT / BOB values + status
      const tStr = `${rig.tiltAngle >= 0 ? '+' : ''}${rig.tiltAngle.toFixed(0)}°`;
      const bStr = `${rig.bobAngle >= 0 ? '+' : ''}${rig.bobAngle.toFixed(0)}°`;
      ctx.textAlign = 'right';
      ctx.font = '500 9.6px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = status.color;
      ctx.fillText(`T:${tStr} B:${bStr} ${status.isBalanced ? 'OK' : 'RED'}`, x + panelW - 10, ry + 1.5);
    });

    // Gate status footer inside the panel
    const footY = y + headerH + rigs.length * rowH + 13;
    ctx.strokeStyle = 'rgba(184, 242, 230, 0.12)';
    ctx.beginPath();
    ctx.moveTo(x + 10, footY - 12);
    ctx.lineTo(x + panelW - 10, footY - 12);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '600 9.4px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = summary.allBalanced ? RIGS.COLOR_BALANCED : '#ffb3b5';
    ctx.fillText(
      summary.allBalanced ? '✓ READY — PRESS ENTER TO FINISH' : '🔒 BALANCE ALL TO FINISH LEVEL',
      x + panelW / 2,
      footY
    );

    // Blocked completion warning toast
    if (state.completionBlockedTimer > 0 && state.completionBlockedMessage) {
      const cx = state.world.centerX;
      const bw = 420;
      const bh = 32;
      const by = 52;
      const fade = Math.min(1, state.completionBlockedTimer * 1.4);

      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(72, 16, 22, 0.92)';
      ctx.strokeStyle = RIGS.COLOR_UNBALANCED;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = '#ffe5e6';
      ctx.textAlign = 'center';
      ctx.fillText(`⚠ ${state.completionBlockedMessage}`, cx, by + 20);
      ctx.globalAlpha = 1;
    } else if (summary.allBalanced && state.phase === GAME_STATES.PLAYING) {
      const cx = state.world.centerX;
      const bw = 344;
      const bh = 28;
      const by = 52;
      ctx.fillStyle = 'rgba(9, 52, 36, 0.9)';
      ctx.strokeStyle = RIGS.COLOR_BALANCED;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 10.6px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = '#d3ffe8';
      ctx.textAlign = 'center';
      ctx.fillText('● ALL RIGS BALANCED — COMPLETE LEVEL UNLOCKED', cx, by + 18);
    }

    ctx.restore();
  }

  Game.Rigs = {
    createRigs,
    evaluateBalance,
    getRigStatus,
    getBalanceSummary,
    findNearestRig,
    updateRigs,
    drawRig,
    drawRigStatusPanel,
  };
})(window.HalcyonGame);
