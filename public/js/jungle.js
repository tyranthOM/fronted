(() => {
  "use strict";

  const canvas = document.getElementById("jungle-canvas");
  const hero = document.getElementById("main-stage");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  const MAX_DPR = 2;
  const MAX_LEAVES = 90;
  const MAX_RIPPLES = 6;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let active = false;
  let lastTimestamp = 0;
  let elapsed = 0;

  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let breezeTarget = 0;
  let breezeCurrent = 0;
  let pointerDown = false;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerLastX = 0;
  let pointerDragged = false;

  let backRidge = [];
  let midTrees = [];
  let edgeFronds = [];
  let vines = [];
  let sunbeams = [];
  let mistBands = [];
  let fireflies = [];
  let pollen = [];
  const fallingLeaves = [];
  const ripples = [];

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function isJungleActive() {
    return document.body.dataset.theme === "jungle";
  }

  function buildScene() {
    const rand = mulberry32(0x5a7f31c9);
    const isNarrow = width < 768;

    // Far misty ridge line + emergent canopy crowns
    backRidge = [];
    const ridgeSteps = Math.max(14, Math.ceil(width / 80));
    for (let i = 0; i <= ridgeSteps; i += 1) {
      const t = i / ridgeSteps;
      const bowl = Math.pow(Math.abs(t - 0.5) * 2, 1.3);
      const baseH = height * (0.76 - bowl * 0.2);
      const crownWave =
        Math.sin(t * Math.PI * 7 + 0.4) * 22 +
        Math.sin(t * Math.PI * 13 + 1.8) * 14 +
        (rand() - 0.5) * 24;
      backRidge.push({ x: t * (width + 120) - 60, y: baseH + crownWave });
    }

    // Mid-ground trunks and layered palm/fern fans framing the edges
    midTrees = [];
    const treeCount = isNarrow ? 6 : 10;
    for (let i = 0; i < treeCount; i += 1) {
      const leftSide = i % 2 === 0;
      const sideIdx = Math.floor(i / 2);
      const band = sideIdx / Math.max(1, Math.ceil(treeCount / 2));
      const xFrac = leftSide ? 0.01 + band * 0.24 : 0.99 - band * 0.24;
      const lean = (leftSide ? 1 : -1) * (0.1 + rand() * 0.22);
      const trunkW = (isNarrow ? 10 : 14) + rand() * 14;
      const topY = height * (0.12 + rand() * 0.34);
      const frondCount = 6 + Math.floor(rand() * 4);
      const fronds = [];
      for (let f = 0; f < frondCount; f += 1) {
        const angleSpread = (f / (frondCount - 1)) * Math.PI * 1.45 - Math.PI * 1.22;
        fronds.push({
          angle: angleSpread + (rand() - 0.5) * 0.22,
          len: (isNarrow ? 68 : 112) + rand() * (isNarrow ? 46 : 74),
          droop: 0.26 + rand() * 0.34,
          phase: rand() * Math.PI * 2,
          leaflets: 7 + Math.floor(rand() * 4),
          width: 9 + rand() * 5
        });
      }
      midTrees.push({
        x: xFrac * width,
        baseY: height + 30,
        topY,
        lean,
        trunkW,
        fronds,
        phase: rand() * Math.PI * 2,
        depth: 0.42 + rand() * 0.25,
        tone: rand()
      });
    }

    // Foreground oversized botanical edge fronds (corners only, center stays clean)
    edgeFronds = [];
    const fgPerSide = isNarrow ? 5 : 8;
    for (let side = 0; side < 2; side += 1) {
      const sign = side === 0 ? 1 : -1;
      const anchorX = side === 0 ? -18 : width + 18;
      for (let i = 0; i < fgPerSide; i += 1) {
        const frac = i / Math.max(1, fgPerSide - 1);
        const anchorY = height * (0.58 + frac * 0.48);
        const len = (isNarrow ? 115 : 190) + rand() * (isNarrow ? 75 : 140);
        const baseAngle = side === 0
          ? -0.95 + frac * 0.85
          : Math.PI + 0.95 - frac * 0.85;
        edgeFronds.push({
          x: anchorX,
          y: anchorY,
          len,
          angle: baseAngle + (rand() - 0.5) * 0.16,
          curve: sign * (0.28 + rand() * 0.36),
          kind: rand() < 0.42 ? "broad" : "fern",
          phase: rand() * Math.PI * 2,
          speed: 0.55 + rand() * 0.45,
          depth: 0.85 + rand() * 0.35,
          shade: rand()
        });
      }
    }

    // Hanging liana vines draped along upper perimeter (leaving center open)
    vines = [];
    const vineCount = isNarrow ? 6 : 11;
    for (let i = 0; i < vineCount; i += 1) {
      const leftZone = i < Math.ceil(vineCount / 2);
      const t = leftZone
        ? (i + 0.35) / Math.ceil(vineCount / 2)
        : (i - Math.ceil(vineCount / 2) + 0.35) / Math.max(1, Math.floor(vineCount / 2));
      const x = leftZone
        ? width * (0.02 + t * 0.27)
        : width * (0.71 + t * 0.27);
      const len = height * (0.14 + rand() * 0.28);
      const segs = 7 + Math.floor(rand() * 5);
      const leaves = [];
      for (let s = 1; s <= segs; s += 1) {
        if (rand() < 0.82) {
          leaves.push({
            at: s / (segs + 0.6),
            side: s % 2 === 0 ? 1 : -1,
            size: 7 + rand() * 8,
            tilt: 0.3 + rand() * 0.45
          });
        }
      }
      vines.push({
        x,
        len,
        swayAmp: 12 + rand() * 18,
        speed: 0.48 + rand() * 0.42,
        phase: rand() * Math.PI * 2,
        depth: 0.6 + rand() * 0.45,
        leaves,
        thickness: 1.2 + rand() * 1.4
      });
    }

    // Volumetric golden-jade sunbeams piercing the upper canopy
    sunbeams = [];
    const beamCount = isNarrow ? 4 : 6;
    for (let i = 0; i < beamCount; i += 1) {
      sunbeams.push({
        xFrac: 0.14 + (i / (beamCount - 1)) * 0.72 + (rand() - 0.5) * 0.08,
        topW: 40 + rand() * 75,
        botW: 150 + rand() * 190,
        slant: 0.26 + rand() * 0.18,
        alpha: 0.045 + rand() * 0.055,
        phase: rand() * Math.PI * 2,
        speed: 0.22 + rand() * 0.24
      });
    }

    // Low drifting mist bands separating depth planes
    mistBands = [];
    for (let i = 0; i < 4; i += 1) {
      mistBands.push({
        yFrac: 0.58 + i * 0.11,
        radiusX: width * (0.28 + rand() * 0.18),
        radiusY: height * (0.09 + rand() * 0.06),
        x: rand() * width,
        speed: (8 + rand() * 10) * (i % 2 === 0 ? 1 : -1),
        alpha: 0.07 + rand() * 0.05
      });
    }

    // Natural golden-chartreuse rainforest fireflies
    fireflies = [];
    const flyCount = isNarrow ? 24 : 44;
    for (let i = 0; i < flyCount; i += 1) {
      fireflies.push({
        x: rand() * width,
        y: height * (0.14 + rand() * 0.8),
        vx: (rand() - 0.5) * 14,
        vy: (rand() - 0.5) * 10,
        size: 1.5 + rand() * 2.4,
        phase: rand() * Math.PI * 2,
        pulseSpeed: 1.1 + rand() * 1.6,
        warmth: rand()
      });
    }

    // Drifting sunlit canopy pollen motes
    pollen = [];
    const moteCount = isNarrow ? 28 : 54;
    for (let i = 0; i < moteCount; i += 1) {
      pollen.push({
        x: rand() * width,
        y: rand() * height,
        r: 0.7 + rand() * 1.4,
        vy: -5 - rand() * 9,
        swayPhase: rand() * Math.PI * 2,
        swayAmp: 8 + rand() * 16,
        alpha: 0.18 + rand() * 0.32
      });
    }
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildScene();
  }

  function drawSkyAndSunbeams(t) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, "#051910");
    skyGrad.addColorStop(0.32, "#0b2c1b");
    skyGrad.addColorStop(0.68, "#124228");
    skyGrad.addColorStop(1, "#071c11");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Warm sunlit clearing glow high behind the center canopy gap
    const glowX = width * 0.52 + parallaxX * -10;
    const glowY = height * 0.12 + parallaxY * -6;
    const clearing = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(width, height) * 0.62);
    clearing.addColorStop(0, "rgba(218, 232, 146, 0.22)");
    clearing.addColorStop(0.35, "rgba(98, 168, 96, 0.11)");
    clearing.addColorStop(1, "rgba(6, 26, 17, 0)");
    ctx.fillStyle = clearing;
    ctx.fillRect(0, 0, width, height);

    // Volumetric sunbeams filtering diagonally through leaves
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < sunbeams.length; i += 1) {
      const b = sunbeams[i];
      const breathe = 0.72 + 0.28 * Math.sin(t * b.speed + b.phase);
      const topX = b.xFrac * width + parallaxX * -18 + Math.sin(t * 0.16 + b.phase) * 14;
      const botX = topX + height * b.slant;
      const grad = ctx.createLinearGradient(topX, 0, botX, height * 0.96);
      grad.addColorStop(0, `rgba(232, 240, 166, ${(b.alpha * 1.45 * breathe).toFixed(4)})`);
      grad.addColorStop(0.45, `rgba(176, 219, 134, ${(b.alpha * breathe).toFixed(4)})`);
      grad.addColorStop(1, "rgba(90, 158, 94, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX - b.topW * 0.5, -10);
      ctx.lineTo(topX + b.topW * 0.5, -10);
      ctx.lineTo(botX + b.botW * 0.5, height + 10);
      ctx.lineTo(botX - b.botW * 0.5, height + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackRidge(t) {
    if (backRidge.length < 2) return;
    ctx.save();
    const ox = parallaxX * -14;
    const oy = parallaxY * -6;
    ctx.translate(ox, oy);

    const grad = ctx.createLinearGradient(0, height * 0.48, 0, height);
    grad.addColorStop(0, "#103a24");
    grad.addColorStop(0.55, "#0a2718");
    grad.addColorStop(1, "#05140c");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(backRidge[0].x, height + 40);
    for (let i = 0; i < backRidge.length; i += 1) {
      const p = backRidge[i];
      const sway = Math.sin(t * 0.35 + i * 0.7) * 2.5;
      ctx.lineTo(p.x, p.y + sway);
    }
    ctx.lineTo(backRidge[backRidge.length - 1].x, height + 40);
    ctx.closePath();
    ctx.fill();

    // Misty layer over far ridge
    for (let i = 0; i < 2; i += 1) {
      const m = mistBands[i];
      const mg = ctx.createRadialGradient(m.x, height * m.yFrac, 8, m.x, height * m.yFrac, m.radiusX);
      mg.addColorStop(0, `rgba(182, 224, 174, ${m.alpha.toFixed(4)})`);
      mg.addColorStop(1, "rgba(182, 224, 174, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(m.x, height * m.yFrac, m.radiusX, m.radiusY, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFernFrond(originX, originY, len, angle, curve, leaflets, baseW, color, veinColor) {
    ctx.save();
    ctx.translate(originX, originY);
    ctx.rotate(angle);

    // Stem curve
    ctx.strokeStyle = veinColor;
    ctx.lineWidth = Math.max(1.2, baseW * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, len * curve * 0.45, len, len * curve);
    ctx.stroke();

    ctx.fillStyle = color;
    for (let i = 1; i <= leaflets; i += 1) {
      const s = i / (leaflets + 0.4);
      const inv = 1 - s;
      const sx = inv * inv * 0 + 2 * inv * s * (len * 0.5) + s * s * len;
      const sy = 2 * inv * s * (len * curve * 0.45) + s * s * (len * curve);
      const tx = 2 * inv * (len * 0.5) + 2 * s * (len * 0.5);
      const ty = 2 * inv * (len * curve * 0.45) + 2 * s * (len * curve * 0.55);
      const segAngle = Math.atan2(ty, tx);
      const bladeLen = baseW * 3.1 * Math.sin(s * Math.PI * 0.92 + 0.18);
      const bladeW = bladeLen * 0.24;

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(segAngle + side * (1.02 - s * 0.32));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(bladeLen * 0.48, -bladeW * side, bladeLen, 0);
        ctx.quadraticCurveTo(bladeLen * 0.48, bladeW * 0.48 * side, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawBroadLeaf(originX, originY, len, angle, curve, color, veinColor) {
    ctx.save();
    ctx.translate(originX, originY);
    ctx.rotate(angle);

    const w = len * 0.28;
    const tipX = len;
    const tipY = len * curve;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.22, -w + tipY * 0.18, len * 0.72, -w * 0.85 + tipY * 0.72, tipX, tipY);
    ctx.bezierCurveTo(len * 0.68, w * 0.82 + tipY * 0.62, len * 0.22, w * 0.9 + tipY * 0.15, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = veinColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, tipY * 0.42, tipX * 0.95, tipY * 0.95);
    ctx.stroke();

    // Subtle botanical side veins
    ctx.lineWidth = 0.75;
    for (let v = 1; v <= 4; v += 1) {
      const s = v / 5.2;
      const vx = len * s;
      const vy = tipY * s * s * 0.85;
      const spread = w * 0.62 * Math.sin(s * Math.PI);
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + len * 0.08, vy - spread * 0.75);
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + len * 0.08, vy + spread * 0.7);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawMidTrees(t) {
    for (let i = 0; i < midTrees.length; i += 1) {
      const tree = midTrees[i];
      const sway = Math.sin(t * 0.5 + tree.phase) * 0.025 + breezeCurrent * 0.0022 * tree.depth;
      const ox = parallaxX * -26 * tree.depth;
      const oy = parallaxY * -10 * tree.depth;
      const baseX = tree.x + ox;
      const baseY = tree.baseY + oy;
      const topX = baseX + (height - tree.topY) * (tree.lean + sway * 1.4);
      const topY = tree.topY + oy;
      const ctrlX = (baseX + topX) * 0.5 + (tree.lean > 0 ? -18 : 18);
      const ctrlY = (baseY + topY) * 0.5;

      const shade = tree.tone;
      const trunkColor = shade > 0.5 ? "#082014" : "#0b291a";
      const leafColor = shade > 0.5 ? "#0f3722" : "#14422a";
      const veinColor = "rgba(130, 186, 118, 0.2)";

      // Tapered curved palm trunk (wider at roots, slim at crown)
      const baseHalf = tree.trunkW * 0.62;
      const topHalf = tree.trunkW * 0.24;
      const midHalf = (baseHalf + topHalf) * 0.5;
      ctx.fillStyle = trunkColor;
      ctx.beginPath();
      ctx.moveTo(baseX - baseHalf, baseY);
      ctx.quadraticCurveTo(ctrlX - midHalf, ctrlY, topX - topHalf, topY);
      ctx.lineTo(topX + topHalf, topY);
      ctx.quadraticCurveTo(ctrlX + midHalf, ctrlY, baseX + baseHalf, baseY);
      ctx.closePath();
      ctx.fill();

      for (let f = 0; f < tree.fronds.length; f += 1) {
        const fr = tree.fronds[f];
        const fSway = Math.sin(t * 0.72 + fr.phase) * 0.05 + breezeCurrent * 0.004 * tree.depth;
        drawFernFrond(topX, topY, fr.len, fr.angle + fSway, fr.droop, fr.leaflets, fr.width, leafColor, veinColor);
      }

      // Soft rounded crown hub where fronds meet the trunk
      ctx.fillStyle = trunkColor;
      ctx.beginPath();
      ctx.arc(topX, topY + 2, tree.trunkW * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMidMist() {
    ctx.save();
    for (let i = 2; i < mistBands.length; i += 1) {
      const m = mistBands[i];
      const mg = ctx.createRadialGradient(m.x, height * m.yFrac, 12, m.x, height * m.yFrac, m.radiusX);
      mg.addColorStop(0, `rgba(170, 218, 158, ${(m.alpha * 0.78).toFixed(4)})`);
      mg.addColorStop(1, "rgba(170, 218, 158, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(m.x, height * m.yFrac, m.radiusX, m.radiusY, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawVines(t) {
    for (let i = 0; i < vines.length; i += 1) {
      const v = vines[i];
      const ox = parallaxX * -32 * v.depth;
      const sway = Math.sin(t * v.speed + v.phase) * v.swayAmp + breezeCurrent * 0.45 * v.depth;
      const x0 = v.x + ox;
      const y0 = -6;
      const x1 = x0 + sway * 0.55;
      const y1 = v.len * 0.48;
      const x2 = x0 + sway;
      const y2 = v.len;

      ctx.strokeStyle = "#082213";
      ctx.lineWidth = v.thickness;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1, y1, x2, y2);
      ctx.stroke();

      for (let l = 0; l < v.leaves.length; l += 1) {
        const lf = v.leaves[l];
        const s = lf.at;
        const inv = 1 - s;
        const lx = inv * inv * x0 + 2 * inv * s * x1 + s * s * x2;
        const ly = inv * inv * y0 + 2 * inv * s * y1 + s * s * y2;
        const angle = (lf.side > 0 ? 0.55 : Math.PI - 0.55) + Math.sin(t * 1.1 + v.phase + l) * 0.14;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(angle);
        ctx.fillStyle = l % 2 === 0 ? "#184f2f" : "#22633b";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(lf.size * 0.5, -lf.size * lf.tilt, lf.size, 0);
        ctx.quadraticCurveTo(lf.size * 0.5, lf.size * lf.tilt, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawForegroundFronds(t) {
    for (let i = 0; i < edgeFronds.length; i += 1) {
      const f = edgeFronds[i];
      const ox = parallaxX * -42 * f.depth;
      const oy = parallaxY * -16 * f.depth;
      const sway = Math.sin(t * f.speed + f.phase) * 0.045 + breezeCurrent * 0.005 * f.depth;
      const color = f.shade > 0.55 ? "#071f13" : "#04140b";
      const veinColor = "rgba(164, 210, 126, 0.2)";

      if (f.kind === "broad") {
        drawBroadLeaf(f.x + ox, f.y + oy, f.len, f.angle + sway, f.curve, color, veinColor);
      } else {
        drawFernFrond(f.x + ox, f.y + oy, f.len, f.angle + sway, f.curve * 0.7, 9, 12, color, veinColor);
      }
    }
  }

  function drawPollenAndFireflies(t) {
    // Sunlit floating pollen motes
    for (let i = 0; i < pollen.length; i += 1) {
      const m = pollen[i];
      const mx = m.x + Math.sin(t * 0.7 + m.swayPhase) * m.swayAmp + parallaxX * -20;
      const my = m.y + parallaxY * -8;
      ctx.fillStyle = `rgba(232, 240, 178, ${m.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Natural rainforest fireflies
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < fireflies.length; i += 1) {
      const f = fireflies[i];
      const pulse = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * f.pulseSpeed + f.phase), 1.6);
      const r = f.size * (2.6 + pulse * 2.2);
      const fx = f.x + parallaxX * -28;
      const fy = f.y + parallaxY * -12;
      const innerCol = f.warmth > 0.5 ? "rgba(248, 224, 120," : "rgba(216, 240, 126,";
      const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      grad.addColorStop(0, `${innerCol} ${(0.9 * pulse).toFixed(3)})`);
      grad.addColorStop(0.32, `${innerCol} ${(0.34 * pulse).toFixed(3)})`);
      grad.addColorStop(1, "rgba(180, 210, 90, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRipples() {
    for (let i = 0; i < ripples.length; i += 1) {
      const rp = ripples[i];
      const progress = rp.age / rp.life;
      const alpha = (1 - progress) * 0.48;
      const radius = 14 + progress * 150;
      ctx.strokeStyle = `rgba(208, 232, 134, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, (1 - progress) * 2.2);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (progress > 0.14) {
        const innerR = Math.max(4, radius - 26);
        ctx.strokeStyle = `rgba(240, 218, 126, ${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, innerR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawFallingLeaves() {
    for (let i = 0; i < fallingLeaves.length; i += 1) {
      const lf = fallingLeaves[i];
      const lifeRatio = clamp(1 - lf.age / lf.maxAge, 0, 1);
      const flip = 0.25 + 0.75 * Math.abs(Math.cos(lf.tumble));
      ctx.save();
      ctx.globalAlpha = lifeRatio * 0.94;
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.scale(1, flip);

      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.moveTo(-lf.size, 0);
      ctx.quadraticCurveTo(0, -lf.size * 0.56, lf.size, 0);
      ctx.quadraticCurveTo(0, lf.size * 0.56, -lf.size, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(232, 240, 168, 0.36)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-lf.size * 0.85, 0);
      ctx.lineTo(lf.size * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function updateSimulation(dt) {
    elapsed += dt;
    parallaxX += (parallaxTargetX - parallaxX) * Math.min(1, dt * 4.5);
    parallaxY += (parallaxTargetY - parallaxY) * Math.min(1, dt * 4.5);
    breezeCurrent += (breezeTarget - breezeCurrent) * Math.min(1, dt * 3.8);
    breezeTarget *= Math.pow(0.28, dt);

    for (let i = 0; i < mistBands.length; i += 1) {
      const m = mistBands[i];
      m.x += m.speed * dt;
      if (m.x > width + m.radiusX) m.x = -m.radiusX;
      if (m.x < -m.radiusX) m.x = width + m.radiusX;
    }

    for (let i = 0; i < pollen.length; i += 1) {
      const m = pollen[i];
      m.y += m.vy * dt;
      m.x += breezeCurrent * dt * 0.28;
      if (m.y < -12) {
        m.y = height + 12;
        m.x = Math.random() * width;
      }
      if (m.x > width + 18) m.x = -18;
      if (m.x < -18) m.x = width + 18;
    }

    for (let i = 0; i < fireflies.length; i += 1) {
      const f = fireflies[i];
      f.vx += Math.sin(elapsed * 0.8 + f.phase) * 5.2 * dt;
      f.vy += Math.cos(elapsed * 0.65 + f.phase * 1.3) * 4.4 * dt;
      f.vx *= Math.pow(0.55, dt);
      f.vy *= Math.pow(0.55, dt);
      f.x += (f.vx + breezeCurrent * 0.16) * dt;
      f.y += f.vy * dt;
      if (f.x < -20) f.x = width + 20;
      if (f.x > width + 20) f.x = -20;
      if (f.y < height * 0.08) f.vy += 18 * dt;
      if (f.y > height * 0.96) f.vy -= 18 * dt;
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      ripples[i].age += dt;
      if (ripples[i].age >= ripples[i].life) ripples.splice(i, 1);
    }

    for (let i = fallingLeaves.length - 1; i >= 0; i -= 1) {
      const lf = fallingLeaves[i];
      lf.age += dt;
      lf.vy += 42 * dt;
      lf.vx += Math.sin(elapsed * 3.1 + lf.phase) * 28 * dt + breezeCurrent * dt * 0.55;
      lf.vx *= Math.pow(0.4, dt);
      lf.vy = Math.min(lf.vy, 95);
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.rotSpeed * dt;
      lf.tumble += lf.tumbleSpeed * dt;
      if (lf.age >= lf.maxAge || lf.y > height + 40) {
        fallingLeaves.splice(i, 1);
      }
    }
  }

  function renderFrame() {
    drawSkyAndSunbeams(elapsed);
    drawBackRidge(elapsed);
    drawMidTrees(elapsed);
    drawMidMist();
    drawRipples();
    drawPollenAndFireflies(elapsed);
    drawFallingLeaves();
    drawVines(elapsed);
    drawForegroundFronds(elapsed);
  }

  function loop(timestamp) {
    if (!active || document.hidden || prefersReducedMotion()) {
      rafId = 0;
      return;
    }
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = clamp((timestamp - lastTimestamp) / 1000, 0.001, 0.05);
    lastTimestamp = timestamp;

    updateSimulation(dt);
    renderFrame();
    rafId = window.requestAnimationFrame(loop);
  }

  const LEAF_COLORS = ["#4f8d4e", "#6da653", "#8cb558", "#c8a94a", "#356e3f"];

  function spawnCanopyRustle(clientX, clientY) {
    if (!active || prefersReducedMotion()) return;
    const rect = hero.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || x > width || y < 0 || y > height) return;

    if (ripples.length >= MAX_RIPPLES) ripples.shift();
    ripples.push({ x, y, age: 0, life: 1.4 });

    for (let i = 0; i < 14; i += 1) {
      if (fallingLeaves.length >= MAX_LEAVES) fallingLeaves.shift();
      const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.45;
      const speed = 38 + Math.random() * 88;
      fallingLeaves.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.65 - 30,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3.8,
        tumble: Math.random() * Math.PI * 2,
        tumbleSpeed: 2.2 + Math.random() * 2.8,
        phase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 2.6 + Math.random() * 1.4,
        color: LEAF_COLORS[i % LEAF_COLORS.length]
      });
    }

    // Gently scatter nearby fireflies outward
    for (let i = 0; i < fireflies.length; i += 1) {
      const f = fireflies[i];
      const dx = f.x - x;
      const dy = f.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 240) {
        const push = (1 - dist / 240) * 120;
        f.vx += (dx / dist) * push;
        f.vy += (dy / dist) * push;
      }
    }
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(
      target.closest("a, button, dialog, input, select, textarea, .bar, .quick, .pillars-strip, .site-footer")
    );
  }

  hero.addEventListener("pointerdown", (event) => {
    if (!active || prefersReducedMotion()) return;
    if (event.button !== undefined && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;
    pointerDown = true;
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    pointerLastX = event.clientX;
    pointerDragged = false;
  });

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!active) return;
      const rect = hero.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && event.pointerType !== "touch") {
        parallaxTargetX = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
        parallaxTargetY = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
      }

      if (pointerDown && event.pointerId === pointerId) {
        const dx = event.clientX - pointerLastX;
        pointerLastX = event.clientX;
        if (Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) >= 8) {
          pointerDragged = true;
        }
        breezeTarget = clamp(breezeTarget + dx * 0.45, -45, 45);
      }
    },
    { passive: true }
  );

  function finishPointer(event) {
    if (!pointerDown || event.pointerId !== pointerId) return;
    const wasDrag = pointerDragged;
    pointerDown = false;
    pointerId = null;
    if (event.type === "pointerup" && !wasDrag && !isInteractiveTarget(event.target)) {
      spawnCanopyRustle(event.clientX, event.clientY);
    }
  }

  window.addEventListener("pointerup", finishPointer, { passive: true });
  window.addEventListener("pointercancel", finishPointer, { passive: true });

  function start() {
    if (active) return;
    active = true;
    resize();
    renderFrame();
    if (!prefersReducedMotion() && !document.hidden) {
      lastTimestamp = 0;
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function stop() {
    if (!active) return;
    active = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    fallingLeaves.length = 0;
    ripples.length = 0;
    pointerDown = false;
    pointerId = null;
    pointerDragged = false;
    lastTimestamp = 0;
  }

  function syncLifecycle() {
    if (isJungleActive() && !document.hidden) {
      if (!active) {
        start();
      } else if (!rafId && !prefersReducedMotion()) {
        lastTimestamp = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    } else if (isJungleActive() && document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTimestamp = 0;
    } else {
      stop();
    }
  }

  let resizeTimer = 0;
  window.addEventListener(
    "resize",
    () => {
      if (!active) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!active) return;
        resize();
        if (prefersReducedMotion()) renderFrame();
      }, 90);
    },
    { passive: true }
  );

  document.addEventListener("festival-theme-change", syncLifecycle);
  document.addEventListener("visibilitychange", syncLifecycle);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", () => {
      if (!active) return;
      if (prefersReducedMotion()) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        fallingLeaves.length = 0;
        ripples.length = 0;
        if (!document.hidden) renderFrame();
      } else if (!document.hidden && !rafId) {
        lastTimestamp = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    });
  }

  if (isJungleActive()) {
    start();
  }
})();
