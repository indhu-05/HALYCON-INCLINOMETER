/**
 * js/player.js
 * Coastal cove explorer character with smooth 4-directional movement,
 * water ripples / sand footprints, scarf sway, and collision feedback.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { PLAYER } = Game.Config;

  function createPlayer(world) {
    return {
      x: world ? world.centerX : PLAYER.SPAWN_X,
      y: PLAYER.SPAWN_Y,
      vx: 0,
      vy: 0,
      radius: PLAYER.RADIUS,
      maxSpeed: PLAYER.MAX_SPEED,
      acceleration: PLAYER.ACCELERATION,
      friction: PLAYER.FRICTION,

      // Animation & facing
      facingAngle: Math.PI / 2, // Facing slightly toward viewer
      bobPhase: 0,
      speedRatio: 0,
      inWater: false,

      // Collision detection & feedback
      isColliding: false,
      wasColliding: false,
      collisionCount: 0,
      hitFlash: 0,
      collisionRing: null, // { x, y, life, maxLife }
      lastCollision: null,

      // Subtle footprints / water ripples trailing behind player
      trail: [],
      trailTimer: 0,
    };
  }

  function lerpAngle(current, target, factor) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * Math.min(1, factor);
  }

  /**
   * Updates smooth velocity-based 4-way movement and runs collision detection.
   */
  function updatePlayer(player, input, dt) {
    if (!player) return;

    const move = input.getMovementVector();
    player.inWater = Game.Collision.isPointInWater(player.x, player.y);

    const speedCap = player.maxSpeed * (player.inWater ? PLAYER.WATER_SPEED_FACTOR : 1);

    // Smooth acceleration when pressing movement keys, natural damping when released
    if (move.x !== 0 || move.y !== 0) {
      player.vx += move.x * player.acceleration * dt;
      player.vy += move.y * player.acceleration * dt;

      // Smoothly clamp total speed (prevents faster diagonal movement)
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > speedCap) {
        const scale = speedCap / speed;
        player.vx *= scale;
        player.vy *= scale;
      }

      const targetAngle = Math.atan2(move.y, move.x);
      player.facingAngle = lerpAngle(player.facingAngle, targetAngle, dt * 12);
    } else {
      const damping = Math.exp(-player.friction * dt);
      player.vx *= damping;
      player.vy *= damping;
      if (Math.abs(player.vx) < 2) player.vx = 0;
      if (Math.abs(player.vy) < 2) player.vy = 0;
    }

    // Integrate position
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Collision detection & smooth sliding resolution
    const report = Game.Collision.resolvePlayerEnvironment(player);
    player.wasColliding = player.isColliding;
    player.isColliding = report.collided;

    if (report.collided && report.hitInfo) {
      player.lastCollision = report.hitInfo;
      // Count new collision events and trigger tactile visual feedback
      if (!player.wasColliding) {
        player.collisionCount += 1;
        player.hitFlash = 1.0;
        player.collisionRing = {
          x: report.hitInfo.x,
          y: report.hitInfo.y,
          life: 0,
          maxLife: 0.38,
        };
      }
    }

    // Decay collision flash & expanding impact ring
    player.hitFlash = Math.max(0, player.hitFlash - dt * 4.5);
    if (player.collisionRing) {
      player.collisionRing.life += dt;
      if (player.collisionRing.life >= player.collisionRing.maxLife) {
        player.collisionRing = null;
      }
    }

    // Movement bob & subtle footprint / water ripple spawning
    const speed = Math.hypot(player.vx, player.vy);
    player.speedRatio = Math.min(1, speed / player.maxSpeed);
    player.bobPhase += dt * (2.6 + player.speedRatio * 9.5);

    player.trailTimer += dt;
    const spawnInterval = player.inWater ? 0.14 : 0.16;
    if (player.speedRatio > 0.16 && player.trailTimer >= spawnInterval) {
      player.trailTimer = 0;
      player.trail.push({
        x: player.x,
        y: player.y + 8,
        inWater: player.inWater,
        life: 0,
        maxLife: player.inWater ? 0.85 : 0.9,
      });
      if (player.trail.length > 18) {
        player.trail.shift();
      }
    }

    // Update trail marks
    for (let i = player.trail.length - 1; i >= 0; i -= 1) {
      player.trail[i].life += dt;
      if (player.trail[i].life >= player.trail[i].maxLife) {
        player.trail.splice(i, 1);
      }
    }
  }

  /**
   * Draws the charming illustrated Halcyon Cove Explorer + ripples & collision ring.
   */
  function drawPlayer(ctx, player, totalTime, levelCfg) {
    if (!player) return;

    // 1. Trailing sand footprints or expanding water ripples
    _drawTrail(ctx, player);

    // 2. Active collision impact ring
    if (player.collisionRing) {
      const ring = player.collisionRing;
      const progress = ring.life / ring.maxLife;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 5 + progress * 22, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 140, 110, ${(1 - progress) * 0.9})`;
      ctx.lineWidth = 2.4 * (1 - progress * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    const bob = Math.sin(player.bobPhase) * (player.speedRatio > 0.1 ? 2.4 : 1.0);
    const leanX = (player.vx / player.maxSpeed) * 0.16;
    const faceX = Math.cos(player.facingAngle);
    const faceY = Math.sin(player.facingAngle);

    ctx.save();
    ctx.translate(player.x, player.y);

    // Soft contact shadow or shallow-water ring at feet
    if (player.inWater) {
      const ripple = 0.5 + 0.5 * Math.sin(totalTime * 4.0);
      ctx.beginPath();
      ctx.ellipse(0, 9, player.radius + 3 + ripple * 4, 7 + ripple * 1.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(220, 252, 248, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 11, player.radius * 0.92, 6.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 16, 22, 0.34)';
      ctx.fill();
    }

    // Apply subtle bounce & directional lean
    ctx.translate(0, bob - 2);
    ctx.rotate(leanX);

    // Flowing seafoam scarf trailing opposite to velocity/facing
    const scarfDx = -faceX * (9 + player.speedRatio * 6);
    const scarfDy = -faceY * (6 + player.speedRatio * 4) + Math.sin(totalTime * 7) * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(scarfDx * 0.6, scarfDy * 0.5 + 3, scarfDx, scarfDy + 5);
    ctx.strokeStyle = '#5ce1e6';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Little animated feet when walking on dry sand/path
    if (!player.inWater) {
      const step = Math.sin(player.bobPhase) * 3.5 * player.speedRatio;
      ctx.fillStyle = '#24373d';
      ctx.beginPath();
      ctx.ellipse(-4.5, 9 + step, 3.6, 2.6, 0, 0, Math.PI * 2);
      ctx.ellipse(4.5, 9 - step, 3.6, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Explorer coastal coat body (teal with sunlit-gold trim)
    const coatGrad = ctx.createRadialGradient(-3, -2, 2, 0, 2, 13);
    coatGrad.addColorStop(0, '#36cfc4');
    coatGrad.addColorStop(1, '#0d5f6e');
    ctx.fillStyle = player.hitFlash > 0.25 ? '#ff9f8e' : coatGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 11, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#062834';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Warm brass shoulder collar
    ctx.beginPath();
    ctx.ellipse(0, -3, 7.8, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f6d28b';
    ctx.fill();

    // Pearl explorer hat / sea-glass dome helmet
    const headGrad = ctx.createRadialGradient(-3, -10, 2, 0, -7, 10);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.7, '#d9f2ef');
    headGrad.addColorStop(1, '#8bc3c7');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, -7, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18444f';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Tiny visor/eyes facing movement direction
    const eyeBaseX = faceX * 3.8;
    const eyeBaseY = -6.5 + faceY * 2.2;
    ctx.fillStyle = '#0c2c38';
    ctx.beginPath();
    ctx.arc(eyeBaseX - 2.3, eyeBaseY, 1.35, 0, Math.PI * 2);
    ctx.arc(eyeBaseX + 2.3, eyeBaseY, 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Glowing brass-rimmed handheld lantern / mini inclinometer orb pointing forward
    const orbX = faceX * 14.5;
    const orbY = -1 + faceY * 10.5;
    const orbGlow = ctx.createRadialGradient(orbX, orbY, 1, orbX, orbY, 11);
    orbGlow.addColorStop(0, 'rgba(246, 210, 139, 0.95)');
    orbGlow.addColorStop(0.5, `${levelCfg.accent}55`);
    orbGlow.addColorStop(1, 'rgba(246, 210, 139, 0)');
    ctx.fillStyle = orbGlow;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5cf';
    ctx.strokeStyle = '#c88c42';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function _drawTrail(ctx, player) {
    ctx.save();
    for (let i = 0; i < player.trail.length; i += 1) {
      const m = player.trail[i];
      const alpha = 1 - m.life / m.maxLife;
      if (m.inWater) {
        ctx.strokeStyle = `rgba(220, 252, 248, ${(alpha * 0.45).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, 4 + (1 - alpha) * 14, 2 + (1 - alpha) * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(34, 48, 52, ${(alpha * 0.25).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, 3.2, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  Game.Player = {
    createPlayer,
    updatePlayer,
    drawPlayer,
  };
})(window.HalcyonGame);
