/**
 * js/rigs.js
 * Coastal inclinometer rigs with brass protractor arcs, physically swinging
 * plumb-bobs, player interaction (Q/E tilt, Space auto-level, click/hold),
 * and live balance status displays.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { RIGS, COLORS, GAME_STATES } = Game.Config;

  // Positions verified clear of all cove boulders & cliff colliders
  const RIG_BLUEPRINTS = Object.freeze([
    Object.freeze({ id: 'ALPHA', x: 224, y: 368, baseTilt: -17.5, minLevel: 1, surface: 'shore' }),
    Object.freeze({ id: 'BETA', x: 480, y: 304, baseTilt: 14.0, minLevel: 1, surface: 'water' }),
    Object.freeze({ id: 'GAMMA', x: 734, y: 362, baseTilt: -21.0, minLevel: 1, surface: 'path' }),
    Object.freeze({ id: 'DELTA', x: 378, y: 404, baseTilt: 19.5, minLevel: 3, surface: 'shore' }),
  ]);

  function getRigStatus(rig) {
    const absTilt = Math.abs(rig.tiltAngle);
    if (absTilt <= RIGS.BALANCED_THRESHOLD_DEG) {
      return { key: 'balanced', label: 'BALANCED', color: '#4cd996' };
    }
    if (absTilt <= RIGS.TILTING_THRESHOLD_DEG) {
      return { key: 'tilting', label: 'TILTING', color: '#f6d28b' };
    }
    return { key: 'unbalanced', label: 'UNBALANCED', color: '#ff7b6b' };
  }

  /**
   * Builds the level's inclinometer rigs with initial off-balance tilts.
   */
  function createRigs(levelCfg) {
    const lvlId = levelCfg ? levelCfg.id : 1;
    const tiltMultiplier = 0.85 + lvlId * 0.12;

    return RIG_BLUEPRINTS
      .filter((bp) => lvlId >= bp.minLevel)
      .map((bp, index) => {
        const rawTilt = bp.baseTilt * tiltMultiplier;
        const clampedTilt = Math.max(-RIGS.MAX_TILT_DEG + 2, Math.min(RIGS.MAX_TILT_DEG - 2, rawTilt));
        return {
          id: bp.id,
          name: `Rig ${bp.id}`,
          x: bp.x,
          y: bp.y,
          surface: bp.surface,
          tiltAngle: clampedTilt,   // Frame angle in degrees (-28 to +28)
          tiltVel: 0,               // Degrees/sec for plumb-bob inertial kick
          bobAngle: clampedTilt * 0.35, // Plumb-bob swing offset from gravity vertical (deg)
          bobVel: 0,                // Pendulum angular velocity (deg/sec)
          lockTimer: 0,             // Progress inside ±3.5° to lock balanced
          isLockedBalanced: false,  // Scored & calmed once stabilized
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
   * Updates rig balance angles, player interactions, plumb-bob pendulum physics,
   * and awards score when rigs stabilize into BALANCED.
   */
  function updateRigs(state, input, dt, levelCfg) {
    const rigs = state.entities.rigs;
    if (!rigs || rigs.length === 0) return;

    const player = state.entities.player;
    const isPlaying = state.phase === GAME_STATES.PLAYING;

    // Determine active rig by player proximity or direct pointer click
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

    let balancedCount = 0;

    for (let i = 0; i < rigs.length; i += 1) {
      const rig = rigs[i];
      const prevTilt = rig.tiltAngle;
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
            const step = RIGS.AUTO_LEVEL_RATE * dt;
            if (Math.abs(rig.tiltAngle) <= step) {
              rig.tiltAngle = 0;
            } else {
              rig.tiltAngle -= Math.sign(rig.tiltAngle) * step;
            }
            rig.isInteracting = true;
          }
        }

        // Subtle living ocean swell gently nudges uncalibrated rigs (stronger in deeper zones)
        if (!rig.isInteracting && !rig.isLockedBalanced) {
          const swellForce = Math.sin(state.totalTime * levelCfg.swellFreq * 0.7 + rig.swellPhase);
          const nudge = swellForce * (0.6 + levelCfg.id * 0.42) * dt;
          rig.tiltAngle += nudge;
        }
      }

      // Clamp rig tilt within physical arc range
      rig.tiltAngle = Math.max(-RIGS.MAX_TILT_DEG, Math.min(RIGS.MAX_TILT_DEG, rig.tiltAngle));
      rig.tiltVel = dt > 0 ? (rig.tiltAngle - prevTilt) / dt : 0;

      // Physically damped pendulum for the hanging plumb-bob
      // Gravity pulls bob toward vertical (0° world angle); sudden frame tilt kicks it!
      const gravityK = 28;
      const damping = 3.2;
      const inertialKick = -rig.tiltVel * 1.15;
      const ambientWave = Math.sin(state.totalTime * levelCfg.swellFreq * 1.15 + rig.swellPhase) *
        (rig.isLockedBalanced ? 1.8 : 4.2 + levelCfg.id * 0.8);

      const bobAccel = -gravityK * rig.bobAngle - damping * rig.bobVel + inertialKick + ambientWave;
      rig.bobVel += bobAccel * dt;
      rig.bobAngle += rig.bobVel * dt;
      rig.bobAngle = Math.max(-32, Math.min(32, rig.bobAngle));

      // Check balance status & stability lock
      const status = getRigStatus(rig);
      if (isPlaying) {
        if (status.key === 'balanced') {
          if (!rig.isLockedBalanced) {
            rig.lockTimer += dt;
            if (rig.lockTimer >= RIGS.LOCK_DURATION) {
              rig.isLockedBalanced = true;
              rig.celebratePulse = 1.0;
              Game.State.addScore(state, RIGS.BALANCE_SCORE);
            }
          }
        } else {
          rig.lockTimer = 0;
          if (rig.isLockedBalanced) {
            rig.isLockedBalanced = false;
          }
        }
      }

      if (rig.celebratePulse > 0) {
        rig.celebratePulse = Math.max(0, rig.celebratePulse - dt * 1.6);
      }

      if (status.key === 'balanced') {
        balancedCount += 1;
      }
    }

    // One-time celebration bonus when every rig in the cove is balanced
    const allNowBalanced = rigs.length > 0 && balancedCount === rigs.length;
    if (isPlaying && allNowBalanced && !state.allRigsBalanced) {
      state.allRigsBalanced = true;
      Game.State.addScore(state, RIGS.ALL_BALANCED_BONUS);
    } else if (!allNowBalanced) {
      state.allRigsBalanced = false;
    }
  }

  /**
   * Renders a single inclinometer rig with timber A-frame, brass degree arc,
   * visible hanging plumb-bob, balance glow, and floating status label.
   */
  function drawRig(ctx, rig, isActive, totalTime, levelCfg) {
    const status = getRigStatus(rig);
    const pulse = 0.5 + 0.5 * Math.sin(totalTime * 3.6 + rig.swellPhase);

    ctx.save();
    ctx.translate(rig.x, rig.y);

    // 1. Interaction range highlight halo when player is near
    if (isActive) {
      ctx.beginPath();
      ctx.ellipse(0, 8, 36 + pulse * 4, 15 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `${levelCfg.accent}`;
      ctx.globalAlpha = 0.55 + pulse * 0.25;
      ctx.lineWidth = 1.8;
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
      ctx.strokeStyle = `rgba(76, 217, 150, ${(rig.celebratePulse * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // 2. Contact shadow or shallow-water base ring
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

    // 3. Sturdy fixed ground timber tripod feet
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

    // 4. Tilting brass protractor instrument assembly (pivots around apex)
    const pivotY = -28;
    const tiltRad = (rig.tiltAngle * Math.PI) / 180;
    const arcRadius = 30;

    ctx.save();
    ctx.translate(0, pivotY);

    // Tilting instrument crossbeam & degree arc
    ctx.save();
    ctx.rotate(tiltRad);

    // Crossbar
    ctx.strokeStyle = '#c99b52';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-arcRadius - 4, 0);
    ctx.lineTo(arcRadius + 4, 0);
    ctx.stroke();

    // Supporting struts down to curved brass arc
    ctx.strokeStyle = 'rgba(201, 155, 82, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-arcRadius * 0.74, arcRadius * 0.67);
    ctx.moveTo(0, 0);
    ctx.lineTo(arcRadius * 0.74, arcRadius * 0.67);
    ctx.stroke();

    // Curved brass degree scale arc (centered around bottom 90° / PI/2)
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, Math.PI * 0.5 - 0.62, Math.PI * 0.5 + 0.62);
    ctx.strokeStyle = '#32484f';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, Math.PI * 0.5 - 0.62, Math.PI * 0.5 + 0.62);
    ctx.strokeStyle = '#d7b06d';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Emerald center target balance zone (±3.5° ≈ ±0.061 rad, drawn slightly wider for readability)
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, Math.PI * 0.5 - 0.11, Math.PI * 0.5 + 0.11);
    ctx.strokeStyle = '#4cd996';
    ctx.lineWidth = 4.6;
    ctx.stroke();

    // Degree ticks along the protractor arc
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

    // 5. VISIBLE HANGING PLUMB-BOB (always hangs toward gravity vertical + swing!)
    const bobRad = (rig.bobAngle * Math.PI) / 180;
    const cordLen = arcRadius + 3;
    const bobX = Math.sin(bobRad) * cordLen;
    const bobY = Math.cos(bobRad) * cordLen;

    // Fine taught plumb cord
    ctx.strokeStyle = '#eef9f8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Plumb-bob status glow halo
    const glow = ctx.createRadialGradient(bobX, bobY + 3, 1, bobX, bobY + 3, 13);
    glow.addColorStop(0, `${status.color}bb`);
    glow.addColorStop(1, `${status.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bobX, bobY + 3, 13, 0, Math.PI * 2);
    ctx.fill();

    // Teardrop brass plumb-bob weight with pointed bottom tip
    ctx.save();
    ctx.translate(bobX, bobY);
    ctx.rotate(-bobRad);

    ctx.fillStyle = status.color;
    ctx.strokeStyle = '#18242b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, 10);       // Sharp plumb tip
    ctx.lineTo(-5.2, 0.5);
    ctx.quadraticCurveTo(0, -4.5, 5.2, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular brass gleam
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-1.4, 0.8, 1.3, 2.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Top apex pivot brass cap
    ctx.fillStyle = '#f6d28b';
    ctx.strokeStyle = '#2e2418';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // End pivot transform

    // 6. Floating balance status badge above the rig
    const badgeY = -58;
    const angleText = `${rig.tiltAngle >= 0 ? '+' : ''}${rig.tiltAngle.toFixed(1)}°`;
    const badgeW = 92;
    const badgeH = 21;

    ctx.fillStyle = 'rgba(4, 24, 33, 0.82)';
    ctx.strokeStyle = isActive ? levelCfg.accent : `${status.color}aa`;
    ctx.lineWidth = isActive ? 1.6 : 1;
    ctx.beginPath();
    ctx.roundRect(-badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 999);
    ctx.fill();
    ctx.stroke();

    // Status indicator dot
    ctx.fillStyle = status.color;
    ctx.beginPath();
    ctx.arc(-badgeW / 2 + 10, badgeY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Label + angle
    ctx.font = '600 10px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = '#eef9f8';
    ctx.textAlign = 'left';
    ctx.fillText(rig.id, -badgeW / 2 + 18, badgeY + 3.5);
    ctx.textAlign = 'right';
    ctx.fillStyle = status.color;
    ctx.fillText(angleText, badgeW / 2 - 8, badgeY + 3.5);

    // 7. Contextual interact cue when player is near
    if (isActive) {
      const cueY = -79;
      ctx.fillStyle = 'rgba(6, 38, 49, 0.9)';
      ctx.strokeStyle = `${levelCfg.accent}bb`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-58, cueY - 9, 116, 18, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 9.5px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = '#eef9f8';
      ctx.textAlign = 'center';
      ctx.fillText('Q/E TILT · SPACE FIX', 0, cueY + 3.2);
    }

    // Stabilization progress bar beneath badge while locking into BALANCED
    if (rig.lockTimer > 0 && !rig.isLockedBalanced) {
      const ratio = Math.min(1, rig.lockTimer / RIGS.LOCK_DURATION);
      ctx.fillStyle = 'rgba(4, 24, 33, 0.8)';
      ctx.fillRect(-26, -44, 52, 4);
      ctx.fillStyle = '#4cd996';
      ctx.fillRect(-26, -44, 52 * ratio, 4);
    }

    ctx.restore();
  }

  /**
   * Compact top-right sea-glass panel clearly displaying balance status of all rigs.
   */
  function drawRigStatusPanel(ctx, state, levelCfg) {
    const rigs = state.entities.rigs;
    if (!rigs || rigs.length === 0 || state.phase === GAME_STATES.MENU) return;

    const balancedCount = rigs.filter((r) => getRigStatus(r).key === 'balanced').length;
    const allBalanced = balancedCount === rigs.length;

    const panelW = 196;
    const rowH = 22;
    const headerH = 34;
    const footerH = 12;
    const panelH = headerH + rigs.length * rowH + footerH;
    const x = state.world.width - panelW - 14;
    const y = 14;

    ctx.save();
    ctx.fillStyle = 'rgba(4, 24, 33, 0.78)';
    ctx.strokeStyle = allBalanced ? 'rgba(76, 217, 150, 0.75)' : `${levelCfg.accent}55`;
    ctx.lineWidth = allBalanced ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(x, y, panelW, panelH, 10);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.font = '600 10px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = allBalanced ? '#4cd996' : COLORS.ACCENT_SEAFOAM;
    ctx.textAlign = 'left';
    ctx.fillText('RIG BALANCE', x + 12, y + 19);

    ctx.textAlign = 'right';
    ctx.fillStyle = allBalanced ? '#4cd996' : '#eef9f8';
    ctx.fillText(`${balancedCount}/${rigs.length} LEVEL`, x + panelW - 12, y + 19);

    // Divider line
    ctx.strokeStyle = 'rgba(184, 242, 230, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 27);
    ctx.lineTo(x + panelW - 10, y + 27);
    ctx.stroke();

    // Per-rig rows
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

      // Status dot
      ctx.fillStyle = status.color;
      ctx.beginPath();
      ctx.arc(x + 16, ry - 2, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Rig ID
      ctx.font = '600 10.5px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = isActive ? '#ffffff' : '#d5eceb';
      ctx.textAlign = 'left';
      ctx.fillText(rig.id, x + 26, ry + 1.5);

      // Angle & status word
      ctx.textAlign = 'right';
      ctx.font = '500 10px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = status.color;
      const shortStatus = status.key === 'balanced' ? 'LEVEL' : status.key === 'tilting' ? 'TILT' : 'OFF';
      const angStr = `${rig.tiltAngle >= 0 ? '+' : ''}${rig.tiltAngle.toFixed(1)}°`;
      ctx.fillText(`${angStr}  ${shortStatus}`, x + panelW - 12, ry + 1.5);
    });

    // Celebration banner near bottom center when all rigs are balanced
    if (allBalanced) {
      const cx = state.world.centerX;
      const bannerW = 308;
      const bannerH = 28;
      const by = 52;
      ctx.fillStyle = 'rgba(10, 56, 46, 0.88)';
      ctx.strokeStyle = 'rgba(76, 217, 150, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - bannerW / 2, by, bannerW, bannerH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 11px "JetBrains Mono", "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = '#b8f2e6';
      ctx.textAlign = 'center';
      ctx.fillText('● ALL INCLINOMETER RIGS BALANCED', cx, by + 18);
    }

    ctx.restore();
  }

  Game.Rigs = {
    createRigs,
    getRigStatus,
    findNearestRig,
    updateRigs,
    drawRig,
    drawRigStatusPanel,
  };
})(window.HalcyonGame);
