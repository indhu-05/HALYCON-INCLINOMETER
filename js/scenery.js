/**
 * js/scenery.js
 * Procedural sheltered cove environment renderer with offscreen static caching
 * and smooth per-frame animated water, tidepools, foam, sea grass, and birds.
 */
window.HalcyonGame = window.HalcyonGame || {};

(function (Game) {
  'use strict';

  const { CANVAS } = Game.Config;

  // Deterministic PRNG so rocks, pebbles, and grain never flicker across frames
  function createRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Reusable cove geometry (logical 960x540 coordinates)
  const TIDEPOOLS = [
    { x: 162, y: 454, rx: 98, ry: 34, rot: -0.1, depthScale: 1.0 },
    { x: 350, y: 486, rx: 64, ry: 22, rot: 0.08, depthScale: 0.85 },
    { x: 742, y: 456, rx: 112, ry: 36, rot: 0.12, depthScale: 1.0 },
    { x: 582, y: 494, rx: 56, ry: 20, rot: -0.06, depthScale: 0.8 },
  ];

  const GRASS_CLUSTERS = [
    { x: 52, y: 294, count: 9, scale: 1.05 },
    { x: 126, y: 318, count: 7, scale: 0.9 },
    { x: 208, y: 306, count: 6, scale: 0.78 },
    { x: 758, y: 256, count: 8, scale: 0.92 },
    { x: 836, y: 274, count: 10, scale: 1.1 },
    { x: 910, y: 292, count: 8, scale: 1.0 },
    { x: 88, y: 410, count: 6, scale: 0.85 },
    { x: 866, y: 398, count: 7, scale: 0.9 },
  ];

  const GULLS = [
    { baseX: 290, baseY: 88, span: 12, speed: 12, flapRate: 3.4, phase: 0.2 },
    { baseX: 332, baseY: 104, span: 9, speed: 10, flapRate: 4.1, phase: 1.7 },
    { baseX: 640, baseY: 74, span: 10, speed: -9, flapRate: 3.8, phase: 2.9 },
  ];

  class CoveScenery {
    constructor() {
      this.width = CANVAS.WIDTH;
      this.height = CANVAS.HEIGHT;
      this.cache = new Map();
    }

    /**
     * Returns a cached offscreen canvas containing all static layered cove art
     * for the given level config.
     */
    getStaticLayer(levelCfg) {
      if (this.cache.has(levelCfg.id)) {
        return this.cache.get(levelCfg.id);
      }

      const offscreen = document.createElement('canvas');
      offscreen.width = this.width;
      offscreen.height = this.height;
      const ctx = offscreen.getContext('2d');
      const rng = createRng(104729 + levelCfg.id * 9973);

      this._drawSky(ctx, levelCfg, rng);
      this._drawDistantHeadlands(ctx, levelCfg);
      this._drawOceanBase(ctx, levelCfg);
      this._drawMidCliffs(ctx, levelCfg, rng);
      this._drawCoveBeach(ctx, levelCfg, rng);
      this._drawCoastalPath(ctx, levelCfg, rng);
      this._drawForegroundRocksAndShelf(ctx, levelCfg, rng);
      this._drawStaticTidepools(ctx, levelCfg, rng);
      this._drawAtmosphericTextureOverlay(ctx, rng);

      this.cache.set(levelCfg.id, offscreen);
      return offscreen;
    }

    /**
     * Draws the full cove (static cached backdrop + animated water/life) in order.
     */
    render(ctx, state, levelCfg) {
      const staticLayer = this.getStaticLayer(levelCfg);
      ctx.drawImage(staticLayer, 0, 0, this.width, this.height);

      const t = state.totalTime;
      const swellFactor = 0.65 + levelCfg.id * 0.14;

      this._drawOceanAnimation(ctx, t, levelCfg, swellFactor);
      this._drawShorelineFoam(ctx, t, levelCfg, swellFactor);
      this._drawTidepoolAnimation(ctx, t, levelCfg);
      this._drawSwayingSeaGrass(ctx, t, levelCfg);
      this._drawGulls(ctx, t, levelCfg);
    }

    /* ---------------- STATIC LAYERS ---------------- */

    _drawSky(ctx, levelCfg, rng) {
      const p = levelCfg.palette;
      const w = this.width;
      const horizonY = 196;

      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, p.skyTop);
      skyGrad.addColorStop(0.58, p.skyMid);
      skyGrad.addColorStop(1, p.skyHorizon);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 8);

      // Soft sun / moon disc positioned over the cove mouth
      const sunX = 486;
      const sunY = levelCfg.id === 4 ? 86 : 118;
      const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
      halo.addColorStop(0, p.sunColor);
      halo.addColorStop(0.18, `${p.sunColor}aa`);
      halo.addColorStop(0.55, `${p.sunColor}26`);
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, horizonY + 20);

      // Crisp small celestial disc
      ctx.save();
      ctx.globalAlpha = levelCfg.id === 4 ? 0.78 : 0.85;
      ctx.beginPath();
      ctx.arc(sunX, sunY, levelCfg.id === 4 ? 14 : 20, 0, Math.PI * 2);
      ctx.fillStyle = p.sunColor;
      ctx.fill();
      ctx.restore();

      // Subtle stars for the twilight Abyssal Trench zone
      if (levelCfg.id === 4) {
        ctx.save();
        for (let i = 0; i < 42; i += 1) {
          const sx = rng() * w;
          const sy = rng() * 115;
          const sr = 0.6 + rng() * 1.1;
          ctx.fillStyle = `rgba(210, 245, 244, ${(0.25 + rng() * 0.55).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Layered soft coastal clouds
      ctx.save();
      const cloudDefs = [
        { x: 170, y: 66, w: 180, h: 28, a: 0.2 },
        { x: 420, y: 50, w: 220, h: 24, a: 0.16 },
        { x: 740, y: 72, w: 195, h: 30, a: 0.19 },
      ];
      cloudDefs.forEach((c) => {
        ctx.fillStyle = levelCfg.id === 4 ? `rgba(110, 175, 185, ${c.a * 0.45})` : `rgba(244, 250, 248, ${c.a})`;
        for (let k = 0; k < 5; k += 1) {
          const ox = (k - 2) * (c.w * 0.18);
          const oy = Math.sin(k * 1.3) * 5;
          const rx = c.w * (0.22 - Math.abs(k - 2) * 0.03);
          const ry = c.h * (0.56 - Math.abs(k - 2) * 0.08);
          ctx.beginPath();
          ctx.ellipse(c.x + ox, c.y + oy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
    }

    _drawDistantHeadlands(ctx, levelCfg) {
      const p = levelCfg.palette;
      const w = this.width;

      // Far misty ridge framing the sheltered cove opening
      ctx.save();
      ctx.fillStyle = p.farCliff;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.moveTo(0, 196);
      ctx.lineTo(0, 126);
      ctx.bezierCurveTo(95, 118, 175, 132, 265, 162);
      ctx.quadraticCurveTo(320, 178, 358, 196);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, 196);
      ctx.lineTo(w, 118);
      ctx.bezierCurveTo(855, 108, 760, 130, 675, 160);
      ctx.quadraticCurveTo(618, 178, 590, 196);
      ctx.closePath();
      ctx.fill();

      // Subtle atmospheric sea-stack silhouette off the cove mouth
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.moveTo(612, 196);
      ctx.lineTo(622, 164);
      ctx.lineTo(638, 152);
      ctx.lineTo(656, 162);
      ctx.lineTo(668, 196);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawOceanBase(ctx, levelCfg) {
      const p = levelCfg.palette;
      const w = this.width;
      const oceanTop = 194;
      const oceanBottom = 398;

      const seaGrad = ctx.createLinearGradient(0, oceanTop, 0, oceanBottom);
      seaGrad.addColorStop(0, p.oceanFar);
      seaGrad.addColorStop(0.5, p.oceanMid);
      seaGrad.addColorStop(1, p.oceanShallow);
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, oceanTop, w, oceanBottom - oceanTop);

      // Subtle sunlit shimmer path from horizon into the cove center
      const glint = ctx.createLinearGradient(486, oceanTop, 486, 360);
      glint.addColorStop(0, `${p.sunColor}55`);
      glint.addColorStop(0.45, `${p.sunColor}1f`);
      glint.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.moveTo(426, oceanTop);
      ctx.lineTo(546, oceanTop);
      ctx.lineTo(650, 360);
      ctx.lineTo(320, 360);
      ctx.closePath();
      ctx.fill();
    }

    _drawMidCliffs(ctx, levelCfg, rng) {
      const p = levelCfg.palette;
      const w = this.width;

      // Left sheltering cliff wall
      this._drawCliffMass(
        ctx,
        [
          [0, 392],
          [0, 152],
          [58, 156],
          [116, 184],
          [166, 206],
          [212, 240],
          [242, 266],
          [294, 290],
          [322, 314],
          [258, 344],
          [156, 376],
        ],
        p.midCliff,
        p.cliffHighlight,
        p.cliffShadow,
        rng,
        1
      );

      // Right sheltering cliff wall (hosts the upper coastal path)
      this._drawCliffMass(
        ctx,
        [
          [w, 392],
          [w, 136],
          [894, 142],
          [822, 168],
          [758, 196],
          [712, 224],
          [674, 252],
          [654, 276],
          [694, 296],
          [766, 326],
          [858, 364],
        ],
        p.midCliff,
        p.cliffHighlight,
        p.cliffShadow,
        rng,
        -1
      );
    }

    _drawCliffMass(ctx, points, baseColor, lightColor, darkColor, rng, lightDir) {
      ctx.save();
      ctx.beginPath();
      points.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = baseColor;
      ctx.fill();

      // Clip inside cliff silhouette for rock strata, facets, and grain
      ctx.clip();

      // Angled strata bands
      for (let i = 0; i < 14; i += 1) {
        const y0 = 140 + i * 22 + rng() * 8;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.lineTo(this.width, y0 + lightDir * (26 + rng() * 30));
        ctx.lineTo(this.width, y0 + lightDir * (26 + rng() * 30) + 10 + rng() * 12);
        ctx.lineTo(0, y0 + 10 + rng() * 10);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? lightColor : darkColor;
        ctx.globalAlpha = i % 2 === 0 ? 0.2 : 0.28;
        ctx.fill();
      }

      // Faceted vertical crevices
      ctx.strokeStyle = darkColor;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 18; i += 1) {
        const x0 = lightDir > 0 ? rng() * 310 : 650 + rng() * 310;
        const y0 = 150 + rng() * 200;
        ctx.globalAlpha = 0.22 + rng() * 0.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + (rng() - 0.5) * 26, y0 + 38 + rng() * 44);
        ctx.stroke();
      }

      // Sunlit rim highlight along top ridge
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = lightColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      points.slice(1, 7).forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      // Fine rock noise speckles
      for (let i = 0; i < 160; i += 1) {
        const nx = lightDir > 0 ? rng() * 330 : 640 + rng() * 320;
        const ny = 140 + rng() * 255;
        ctx.globalAlpha = 0.1 + rng() * 0.14;
        ctx.fillStyle = rng() > 0.5 ? lightColor : darkColor;
        ctx.fillRect(nx, ny, 2 + rng() * 3, 1.5 + rng() * 2);
      }

      ctx.restore();
    }

    _drawCoveBeach(ctx, levelCfg, rng) {
      const p = levelCfg.palette;
      const w = this.width;

      // Wet shoreline curving crescent around the sheltered cove
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 356);
      ctx.bezierCurveTo(180, 318, 330, 336, 480, 344);
      ctx.bezierCurveTo(645, 352, 795, 318, w, 348);
      ctx.lineTo(w, this.height);
      ctx.lineTo(0, this.height);
      ctx.closePath();

      const sandGrad = ctx.createLinearGradient(0, 326, 0, 460);
      sandGrad.addColorStop(0, p.sandWet);
      sandGrad.addColorStop(0.42, p.sandLight);
      sandGrad.addColorStop(1, p.rockDark);
      ctx.fillStyle = sandGrad;
      ctx.fill();

      ctx.clip();

      // Soft dry-sand mound highlight inside cove center
      ctx.beginPath();
      ctx.ellipse(485, 392, 340, 42, 0, 0, Math.PI * 2);
      ctx.fillStyle = p.sandLight;
      ctx.globalAlpha = 0.35;
      ctx.fill();

      // Scattered natural beach pebbles & sand grain texture
      for (let i = 0; i < 340; i += 1) {
        const px = rng() * w;
        const py = 334 + rng() * 120;
        const pr = 0.8 + rng() * 2.2;
        ctx.globalAlpha = 0.14 + rng() * 0.22;
        ctx.fillStyle = rng() > 0.45 ? p.rockLight : p.rockDark;
        ctx.beginPath();
        ctx.ellipse(px, py, pr * 1.4, pr, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Weathered driftwood log resting on the sandy cove floor
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#5c4b3b';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(418, 392);
      ctx.quadraticCurveTo(468, 386, 514, 395);
      ctx.stroke();
      ctx.strokeStyle = '#8d7862';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(426, 390);
      ctx.quadraticCurveTo(468, 384, 504, 392);
      ctx.stroke();

      ctx.restore();
    }

    _drawCoastalPath(ctx, levelCfg, rng) {
      const p = levelCfg.palette;
      const isBeginner = levelCfg.id === 1;
      const isRocky = levelCfg.id === 2 || levelCfg.id === 6;
      const isSteep = levelCfg.id === 5;

      // Left winding sandy trail (steepest on Level 5, wide on Level 1, narrow on Level 2)
      this._drawTrailRibbon(
        ctx,
        isSteep
          ? [
              [0, 260],
              [110, 290],
              [210, 326],
              [320, 368],
            ]
          : [
              [0, 294],
              [88, 306],
              [176, 324],
              [266, 344],
              [340, 366],
            ],
        isBeginner ? 34 : isRocky ? 15 : 20,
        isBeginner ? 24 : isRocky ? 10 : 13,
        p,
        rng,
        true
      );

      // Right elevated cliff coastal path
      this._drawTrailRibbon(
        ctx,
        isSteep
          ? [
              [960, 242],
              [850, 274],
              [740, 314],
              [620, 364],
            ]
          : [
              [960, 276],
              [866, 286],
              [780, 304],
              [696, 330],
              [616, 362],
            ],
        isBeginner ? 36 : isRocky ? 16 : 22,
        isBeginner ? 24 : isRocky ? 10 : 13,
        p,
        rng,
        false
      );
    }

    _drawTrailRibbon(ctx, pts, startWidth, endWidth, p, rng, isLeft) {
      ctx.save();

      // Base path bed
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.strokeStyle = p.cliffShadow;
      ctx.lineWidth = startWidth + 5;
      ctx.globalAlpha = 0.45;
      ctx.stroke();

      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.strokeStyle = p.pathBase;
      ctx.lineWidth = (startWidth + endWidth) * 0.58;
      ctx.globalAlpha = 0.92;
      ctx.stroke();

      // Individual stepping flagstones along the curve
      const stoneCount = 12;
      for (let i = 0; i < stoneCount; i += 1) {
        const u = i / (stoneCount - 1);
        const seg = Math.min(Math.floor(u * (pts.length - 1)), pts.length - 2);
        const localT = u * (pts.length - 1) - seg;
        const x = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * localT;
        const y = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * localT;
        const sw = 8 + (1 - u) * 7 + rng() * 3;
        const sh = 3.5 + (1 - u) * 2.5;

        ctx.fillStyle = p.pathStone;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(x + (rng() - 0.5) * 4, y + (rng() - 0.5) * 2, sw, sh, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = p.sandLight;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.ellipse(x - 1, y - 1, sw * 0.65, sh * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Weathered timber trail posts & subtle rope guide along the seaward edge
      const posts = [];
      for (let i = 1; i < pts.length - 1; i += 1) {
        const [x, y] = pts[i];
        const postX = x + (isLeft ? 8 : -8);
        const postY = y - 10;
        posts.push([postX, postY]);

        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#4e4135';
        ctx.fillRect(postX - 2, postY, 4, 15);
        ctx.fillStyle = '#7f6c58';
        ctx.fillRect(postX - 2, postY, 1.5, 14);
      }

      if (posts.length >= 2) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#b9a68a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        posts.forEach(([x, y], idx) => {
          if (idx === 0) ctx.moveTo(x, y + 4);
          else {
            const [px, py] = posts[idx - 1];
            ctx.quadraticCurveTo((px + x) / 2, (py + y) / 2 + 10, x, y + 4);
          }
        });
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawForegroundRocksAndShelf(ctx, levelCfg, rng) {
      const p = levelCfg.palette;
      const w = this.width;
      const h = this.height;

      // Sweeping dark coastal basalt shelf anchoring the foreground tidepools
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 412);
      ctx.bezierCurveTo(110, 388, 225, 414, 305, 434);
      ctx.bezierCurveTo(382, 454, 430, 438, 490, 444);
      ctx.bezierCurveTo(568, 452, 622, 424, 720, 404);
      ctx.bezierCurveTo(815, 384, 895, 396, w, 392);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      const shelfGrad = ctx.createLinearGradient(0, 392, 0, h);
      shelfGrad.addColorStop(0, p.rockLight);
      shelfGrad.addColorStop(0.28, p.rockBase);
      shelfGrad.addColorStop(1, p.rockDark);
      ctx.fillStyle = shelfGrad;
      ctx.fill();

      ctx.clip();

      // Natural rocky ridges & wet highlights across the shelf
      for (let i = 0; i < 24; i += 1) {
        const bx = rng() * w;
        const by = 406 + rng() * 130;
        const rx = 28 + rng() * 58;
        const ry = 10 + rng() * 20;
        ctx.globalAlpha = 0.2 + rng() * 0.22;
        ctx.fillStyle = i % 2 === 0 ? p.rockDark : p.rockLight;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine basalt speckles & barnacle dots
      for (let i = 0; i < 280; i += 1) {
        const sx = rng() * w;
        const sy = 398 + rng() * 140;
        ctx.globalAlpha = 0.14 + rng() * 0.18;
        ctx.fillStyle = rng() > 0.7 ? '#d7e2df' : p.rockDark;
        ctx.fillRect(sx, sy, 1.5 + rng() * 2, 1 + rng() * 1.6);
      }

      ctx.restore();

      // Sculpted foreground boulders framing the left, right, and center corners
      this._drawBoulder(ctx, 48, 434, 62, 34, p, -0.18);
      this._drawBoulder(ctx, 290, 444, 40, 20, p, 0.12);
      this._drawBoulder(ctx, 456, 448, 36, 17, p, -0.06);
      this._drawBoulder(ctx, 646, 438, 42, 22, p, 0.16);
      this._drawBoulder(ctx, 904, 424, 72, 38, p, 0.15);
      this._drawBoulder(ctx, 26, 514, 78, 34, p, -0.08);
      this._drawBoulder(ctx, 926, 512, 86, 36, p, 0.09);
    }

    _drawBoulder(ctx, cx, cy, rx, ry, p, rot) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(2, ry * 0.45, rx * 1.04, ry * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Body
      const grad = ctx.createLinearGradient(-rx * 0.4, -ry, rx * 0.4, ry);
      grad.addColorStop(0, p.rockLight);
      grad.addColorStop(0.55, p.rockBase);
      grad.addColorStop(1, p.rockDark);
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(-rx, ry * 0.25);
      ctx.quadraticCurveTo(-rx * 0.85, -ry * 0.9, -rx * 0.15, -ry);
      ctx.quadraticCurveTo(rx * 0.72, -ry * 0.95, rx, ry * 0.18);
      ctx.quadraticCurveTo(rx * 0.65, ry * 0.78, 0, ry * 0.72);
      ctx.quadraticCurveTo(-rx * 0.7, ry * 0.78, -rx, ry * 0.25);
      ctx.closePath();
      ctx.fill();

      // Wet sunlit top rim
      ctx.strokeStyle = 'rgba(220, 246, 244, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.68, -ry * 0.32);
      ctx.quadraticCurveTo(-rx * 0.1, -ry * 0.92, rx * 0.56, -ry * 0.48);
      ctx.stroke();

      ctx.restore();
    }

    _drawStaticTidepools(ctx, levelCfg, rng) {
      const p = levelCfg.palette;

      TIDEPOOLS.forEach((pool, idx) => {
        ctx.save();
        ctx.translate(pool.x, pool.y);
        ctx.rotate(pool.rot);

        // Recessed stone rim
        ctx.beginPath();
        ctx.ellipse(0, 0, pool.rx + 8, pool.ry + 6, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.rockDark;
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 248, 245, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Pool water gradient
        const waterGrad = ctx.createRadialGradient(-pool.rx * 0.22, -pool.ry * 0.22, 4, 0, 0, pool.rx);
        waterGrad.addColorStop(0, p.poolShallow);
        waterGrad.addColorStop(0.75, p.poolDeep);
        waterGrad.addColorStop(1, p.rockDark);

        ctx.beginPath();
        ctx.ellipse(0, 0, pool.rx, pool.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = waterGrad;
        ctx.fill();

        ctx.clip();

        // Submerged smooth pebbles
        for (let k = 0; k < 18; k += 1) {
          const px = (rng() - 0.5) * pool.rx * 1.65;
          const py = (rng() - 0.5) * pool.ry * 1.5;
          ctx.fillStyle = k % 3 === 0 ? p.sandLight : p.rockBase;
          ctx.globalAlpha = 0.28 + rng() * 0.22;
          ctx.beginPath();
          ctx.ellipse(px, py, 3 + rng() * 5, 2 + rng() * 2.5, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tiny sea anemone / coral starfish accent in the main tidepools
        if (idx === 0 || idx === 2) {
          const sx = idx === 0 ? -pool.rx * 0.42 : pool.rx * 0.36;
          const sy = idx === 0 ? pool.ry * 0.16 : -pool.ry * 0.1;
          this._drawMiniStarfish(ctx, sx, sy, 6.5, idx === 0 ? '#f4a261' : '#ff7b6b');
          this._drawMiniAnemone(ctx, -sx * 0.72, -sy * 0.5, 5.5, '#5ce1e6');
        }

        // Sky reflection band inside the water
        const refl = ctx.createLinearGradient(0, -pool.ry, 0, pool.ry * 0.4);
        refl.addColorStop(0, `${p.skyHorizon}44`);
        refl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = refl;
        ctx.fillRect(-pool.rx, -pool.ry, pool.rx * 2, pool.ry * 1.4);

        ctx.restore();
      });
    }

    _drawMiniStarfish(ctx, x, y, r, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.38;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawMiniAnemone(ctx, x, y, r, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i += 1) {
        const ang = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * (r * 0.7));
        ctx.stroke();
      }
      ctx.fillStyle = '#eef9f8';
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawAtmosphericTextureOverlay(ctx, rng) {
      // Very subtle film-grain texture for an illustrated coastal look
      ctx.save();
      for (let i = 0; i < 650; i += 1) {
        const x = rng() * this.width;
        const y = rng() * this.height;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.restore();
    }

    /* ---------------- ANIMATED LAYERS ---------------- */

    _drawOceanAnimation(ctx, t, levelCfg, swellFactor) {
      const p = levelCfg.palette;
      ctx.save();

      // Gentle shimmering horizon wave sparkles entering the cove
      for (let row = 0; row < 6; row += 1) {
        const yBase = 212 + row * 22;
        const amp = (1.5 + row * 0.45) * swellFactor;
        const speed = (0.55 + row * 0.18) * (row % 2 === 0 ? 1 : -1);

        ctx.strokeStyle = row < 2 ? `${p.sunColor}33` : `${p.foam}`;
        ctx.globalAlpha = row < 2 ? 0.5 : 0.14 + row * 0.025;
        ctx.lineWidth = 1.2 + row * 0.2;

        ctx.beginPath();
        const xStart = 210 + row * 12;
        const xEnd = 750 - row * 12;
        for (let x = xStart; x <= xEnd; x += 26) {
          const drift = Math.sin(x * 0.028 + t * speed + row * 1.1) * amp;
          const dashLen = 18 + Math.sin(x * 0.04 + t * 0.7) * 8;
          ctx.moveTo(x, yBase + drift);
          ctx.lineTo(x + dashLen, yBase + drift * 0.9);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawShorelineFoam(ctx, t, levelCfg, swellFactor) {
      const p = levelCfg.palette;
      const surge = Math.sin(t * (1.15 * swellFactor)) * 5.5;

      ctx.save();
      ctx.strokeStyle = p.foam;
      ctx.lineCap = 'round';

      // Primary lapping surf line along the sheltered sandy crescent
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(118, 358 + surge * 0.4);
      ctx.bezierCurveTo(255, 326 + surge, 375, 336 + surge, 482, 344 + surge);
      ctx.bezierCurveTo(605, 352 + surge, 735, 328 + surge, 842, 352 + surge * 0.4);
      ctx.stroke();

      // Secondary trailing seafoam ribbon
      const lag = Math.sin(t * (1.15 * swellFactor) - 1.1) * 4.5;
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      ctx.moveTo(165, 366 + lag * 0.5);
      ctx.bezierCurveTo(285, 338 + lag, 395, 348 + lag, 485, 356 + lag);
      ctx.bezierCurveTo(590, 364 + lag, 705, 340 + lag, 800, 362 + lag * 0.5);
      ctx.stroke();

      ctx.restore();
    }

    _drawTidepoolAnimation(ctx, t, levelCfg) {
      const p = levelCfg.palette;

      TIDEPOOLS.forEach((pool, idx) => {
        ctx.save();
        ctx.translate(pool.x, pool.y);
        ctx.rotate(pool.rot);

        // Clip ripples strictly inside the tidepool basin
        ctx.beginPath();
        ctx.ellipse(0, 0, pool.rx - 2, pool.ry - 2, 0, 0, Math.PI * 2);
        ctx.clip();

        // Expanding gentle concentric ripple
        const phase = (t * 0.45 + idx * 0.37) % 1;
        ctx.strokeStyle = p.foam;
        ctx.globalAlpha = (1 - phase) * 0.42;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(
          Math.sin(t * 0.3 + idx) * 8,
          0,
          pool.rx * (0.18 + phase * 0.65),
          pool.ry * (0.18 + phase * 0.65),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Soft drifting sunlight glints across the tidepool surface
        ctx.fillStyle = p.sunColor;
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 2.1 + idx);
        ctx.beginPath();
        ctx.ellipse(
          -pool.rx * 0.28 + Math.sin(t * 0.8 + idx) * 10,
          -pool.ry * 0.26,
          12,
          2.2,
          -0.08,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.restore();
      });
    }

    _drawSwayingSeaGrass(ctx, t, levelCfg) {
      const p = levelCfg.palette;
      ctx.save();
      ctx.lineCap = 'round';

      GRASS_CLUSTERS.forEach((cluster, cIdx) => {
        for (let i = 0; i < cluster.count; i += 1) {
          const offset = (i - cluster.count / 2) * 5.2 * cluster.scale;
          const baseX = cluster.x + offset;
          const baseY = cluster.y + Math.abs(i - cluster.count / 2) * 1.4;
          const h = (14 + (i % 4) * 6) * cluster.scale;
          const sway = Math.sin(t * 1.8 + cIdx * 0.9 + i * 0.45) * 4.5 * cluster.scale;

          ctx.strokeStyle = i % 2 === 0 ? p.grass : p.grassTip;
          ctx.lineWidth = 1.6 * cluster.scale;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.quadraticCurveTo(baseX + sway * 0.45, baseY - h * 0.6, baseX + sway, baseY - h);
          ctx.stroke();
        }
      });

      ctx.restore();
    }

    _drawGulls(ctx, t, levelCfg) {
      if (levelCfg.id === 4) return; // Night sky rests quietly without gulls

      ctx.save();
      ctx.strokeStyle = 'rgba(240, 250, 248, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';

      GULLS.forEach((g) => {
        const range = this.width + 120;
        const x = (((g.baseX + t * g.speed) % range) + range) % range - 60;
        const y = g.baseY + Math.sin(t * 1.1 + g.phase) * 5;
        const flap = Math.sin(t * g.flapRate + g.phase) * 4.2;

        ctx.beginPath();
        ctx.moveTo(x - g.span, y - flap);
        ctx.quadraticCurveTo(x - g.span * 0.45, y - 4, x, y);
        ctx.quadraticCurveTo(x + g.span * 0.45, y - 4, x + g.span, y - flap);
        ctx.stroke();
      });

      ctx.restore();
    }
  }

  Game.CoveScenery = CoveScenery;
})(window.HalcyonGame);
