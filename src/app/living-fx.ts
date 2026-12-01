export interface SceneWeights {
  s1: number;
  s2: number;
  s3: number;
  s4: number;
  scenePos: number;
}

interface RainDrop {
  u: number;
  v: number;
  len: number;
  speed: number;
  alpha: number;
  width: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  pulseSpeed: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  speedY: number;
  driftX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  tint: number;
  alpha: number;
  ephemeral?: boolean;
  life?: number;
  maxLife?: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  pulsePhase: number;
  pulseSpeed: number;
  isSparkle: boolean;
  warmth: number;
  ephemeral?: boolean;
  life?: number;
  maxLife?: number;
}

interface TouchRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Unified 60fps living-world canvas engine powering:
 * - Scene 1: Real animated raindrops sliding down the rectangular bedroom window + warm bedside lamp dust motes
 * - Scene 2: Soft breathing monitor & warm desk-lamp glow + quiet evening workspace dust motes
 * - Scene 3: Breathing golden garden sunbeams + 3-depth-layer 3D falling pink petals
 * - Scene 4: Radiant sunset rays + twinkling Tbilisi skyline lights + upward golden fireflies
 * - All scenes: Interactive tap & swipe particle bursts + luminous ripples
 */
export class LivingFxEngine {
  private w = 390;
  private h = 844;
  private frameLeft = 0;
  private frameWidth = 390;
  private reducedMotion = false;
  private time = 0;

  private rain: RainDrop[] = [];
  private dust: DustMote[] = [];
  private backPetals: Petal[] = [];
  private midPetals: Petal[] = [];
  private frontPetals: Petal[] = [];
  private burstPetals: Petal[] = [];
  private fireflies: Firefly[] = [];
  private burstSparks: Firefly[] = [];
  private ripples: TouchRipple[] = [];

  private backCtx: CanvasRenderingContext2D | null = null;
  private frontCtx: CanvasRenderingContext2D | null = null;

  init(
    backCanvas: HTMLCanvasElement,
    frontCanvas: HTMLCanvasElement,
    reducedMotion: boolean
  ): void {
    this.reducedMotion = reducedMotion;
    this.backCtx = backCanvas.getContext('2d');
    this.frontCtx = frontCanvas.getContext('2d');
    this.resize(backCanvas, frontCanvas);
    this.seedParticles();
  }

  resize(backCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;

    if (this.w >= 600) {
      this.frameWidth = Math.min(this.w, this.h * 0.58, 540);
      this.frameLeft = (this.w - this.frameWidth) * 0.5;
    } else {
      this.frameWidth = this.w;
      this.frameLeft = 0;
    }

    for (const canvas of [backCanvas, frontCanvas]) {
      canvas.width = Math.round(this.w * dpr);
      canvas.height = Math.round(this.h * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  }

  burstAt(x: number, y: number, scenePos: number, isDrag = false): void {
    if (this.reducedMotion) return;

    const sceneIdx = Math.round(scenePos);

    if (!isDrag) {
      const rippleColor =
        sceneIdx === 1
          ? '255, 224, 196'
          : sceneIdx === 2
            ? '255, 192, 214'
            : sceneIdx === 3
              ? '255, 226, 174'
              : '255, 232, 206';

      this.ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: sceneIdx === 1 ? 115 : 88,
        alpha: 0.72,
        color: rippleColor,
      });

      if (sceneIdx === 1) {
        this.ripples.push({
          x,
          y,
          radius: 1,
          maxRadius: 150,
          alpha: 0.45,
          color: '255, 204, 218',
        });
      }
    }

    if (scenePos >= 1.65) {
      const count = isDrag ? 2 : sceneIdx === 3 ? 11 : 13;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (isDrag ? 28 : 55) + Math.random() * (isDrag ? 45 : 95);
        this.burstPetals.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 36,
          size: 7.5 + Math.random() * 8.5,
          speedY: 26 + Math.random() * 22,
          driftX: (Math.random() - 0.5) * 16,
          swayAmp: 14 + Math.random() * 18,
          swayFreq: 0.9 + Math.random() * 0.8,
          phase: Math.random() * Math.PI * 2,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 3.2,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 1.5 + Math.random() * 1.8,
          tint: Math.random(),
          alpha: 0.88,
          ephemeral: true,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.4,
        });
      }
    }

    const sparkCount = isDrag ? 2 : sceneIdx === 3 ? 16 : 9;
    for (let i = 0; i < sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (isDrag ? 16 : 26) + Math.random() * 58;
      this.burstSparks.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 32,
        radius: 1.5 + Math.random() * 2.5,
        speedY: 24 + Math.random() * 24,
        swayAmp: 10 + Math.random() * 16,
        swayFreq: 1.1 + Math.random() * 1.2,
        phase: Math.random() * Math.PI * 2,
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: 3 + Math.random() * 2.5,
        isSparkle: Math.random() > 0.45,
        warmth: Math.random(),
        ephemeral: true,
        life: 0,
        maxLife: 1.3 + Math.random() * 1.1,
      });
    }

    if (this.burstPetals.length > 64) this.burstPetals.splice(0, this.burstPetals.length - 64);
    if (this.burstSparks.length > 72) this.burstSparks.splice(0, this.burstSparks.length - 72);
    if (this.ripples.length > 10) this.ripples.splice(0, this.ripples.length - 10);
  }

  render(
    dt: number,
    weights: SceneWeights,
    scrollImpulse: number,
    tiltX: number,
    tiltY: number
  ): void {
    const motion = this.reducedMotion ? 0.2 : 1;
    this.time += dt * motion;

    const backCtx = this.backCtx;
    const frontCtx = this.frontCtx;
    if (!backCtx || !frontCtx) return;

    backCtx.clearRect(0, 0, this.w, this.h);
    frontCtx.clearRect(0, 0, this.w, this.h);

    // 1. SCENE 1: Rectangular bedroom window rain + warm bedside lamp dust motes
    if (weights.s1 > 0.01) {
      this.drawScene1Atmosphere(backCtx, dt * motion, weights.s1, tiltX, tiltY);
    }

    // 2. SCENE 2: Subtle home workspace monitor glow + warm desk-lamp dust motes
    if (weights.s2 > 0.01) {
      this.drawScene2Workspace(backCtx, dt * motion, weights.s2, tiltX, tiltY);
    }

    // 3. SCENE 3: Breathing golden sunbeams in the blooming garden
    if (weights.s3 > 0.01) {
      this.drawScene3Sunbeams(backCtx, weights.s3);
    }

    // 4. SCENE 4: Radiant horizon sun glow + twinkling Tbilisi skyline lights
    if (weights.s4 > 0.01) {
      this.drawScene4SkylineGlow(backCtx, weights.s4);
    }

    // 5. SCENES 3 & 4: 3-depth-layer 3D falling pink rose petals
    const petalAlpha = Math.min(1, weights.s3 + weights.s4);
    if (petalAlpha > 0.01) {
      backCtx.save();
      backCtx.globalAlpha = petalAlpha * 0.85;
      this.updateAndDrawPetals(
        backCtx,
        this.backPetals,
        dt * motion,
        scrollImpulse * 28,
        weights.s4,
        tiltX * 8
      );
      backCtx.globalAlpha = petalAlpha;
      this.updateAndDrawPetals(
        backCtx,
        this.midPetals,
        dt * motion,
        scrollImpulse * 78,
        weights.s4,
        tiltX * 16
      );
      backCtx.restore();

      frontCtx.save();
      frontCtx.globalAlpha = petalAlpha * 0.88;
      this.updateAndDrawPetals(
        frontCtx,
        this.frontPetals,
        dt * motion,
        scrollImpulse * 185,
        weights.s4,
        tiltX * 30
      );
      frontCtx.restore();
    }

    // 6. SCENE 4: Upward-drifting glowing golden fireflies & sparkles
    if (weights.s4 > 0.01) {
      frontCtx.save();
      frontCtx.globalAlpha = weights.s4;
      this.updateAndDrawFireflies(frontCtx, this.fireflies, dt * motion, tiltX * 18);
      frontCtx.restore();
    }

    // 7. ALL SCENES: Interactive touch ripples, burst petals & sparkles
    if (this.ripples.length > 0) {
      this.updateAndDrawRipples(frontCtx, dt * motion);
    }
    if (this.burstPetals.length > 0) {
      this.updateAndDrawPetals(frontCtx, this.burstPetals, dt * motion, 0, weights.s4, 0);
    }
    if (this.burstSparks.length > 0) {
      this.updateAndDrawFireflies(frontCtx, this.burstSparks, dt * motion, 0);
    }
  }

  private seedParticles(): void {
    const isMobile = this.w < 768;

    this.rain = Array.from({ length: 46 }, () => ({
      u: Math.random(),
      v: Math.random(),
      len: 14 + Math.random() * 28,
      speed: 0.45 + Math.random() * 0.55,
      alpha: 0.28 + Math.random() * 0.45,
      width: 0.9 + Math.random() * 0.85,
    }));

    this.dust = Array.from({ length: 20 }, () => ({
      x: Math.random(),
      y: 0.16 + Math.random() * 0.58,
      r: 1.1 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.01,
      vy: -(0.005 + Math.random() * 0.012),
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 1.1 + Math.random() * 1.6,
    }));

    this.backPetals = Array.from({ length: isMobile ? 16 : 22 }, () =>
      this.createPetal('back')
    );
    this.midPetals = Array.from({ length: isMobile ? 14 : 18 }, () =>
      this.createPetal('mid')
    );
    this.frontPetals = Array.from({ length: isMobile ? 9 : 12 }, () =>
      this.createPetal('front')
    );
    this.fireflies = Array.from({ length: isMobile ? 32 : 44 }, () =>
      this.createFirefly()
    );
  }

  private createPetal(depth: 'back' | 'mid' | 'front'): Petal {
    const size =
      depth === 'front'
        ? 12 + Math.random() * 6.5
        : depth === 'mid'
          ? 6.5 + Math.random() * 3.2
          : 3.5 + Math.random() * 2.2;

    const speedY =
      depth === 'front'
        ? 38 + Math.random() * 24
        : depth === 'mid'
          ? 22 + Math.random() * 16
          : 12 + Math.random() * 12;

    return {
      x: this.frameLeft + Math.random() * this.frameWidth,
      y: Math.random() * this.h,
      vx: 0,
      vy: 0,
      size,
      speedY,
      driftX: depth === 'front' ? 14 + Math.random() * 16 : 6 + Math.random() * 10,
      swayAmp: depth === 'front' ? 20 + Math.random() * 22 : 10 + Math.random() * 14,
      swayFreq: depth === 'front' ? 0.65 + Math.random() * 0.65 : 0.45 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (depth === 'front' ? 1.25 : 0.85),
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 0.7 + Math.random() * 1.1,
      tint: Math.random(),
      alpha: depth === 'front' ? 0.36 + Math.random() * 0.32 : 0.56 + Math.random() * 0.34,
    };
  }

  private createFirefly(): Firefly {
    return {
      x: this.frameLeft + Math.random() * this.frameWidth,
      y: Math.random() * this.h,
      vx: 0,
      vy: 0,
      radius: 1.4 + Math.random() * 2.5,
      speedY: 11 + Math.random() * 18,
      swayAmp: 9 + Math.random() * 16,
      swayFreq: 0.55 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      pulsePhase: Math.random() * Math.PI * 2,
      pulseSpeed: 1.3 + Math.random() * 2.0,
      isSparkle: Math.random() > 0.58,
      warmth: Math.random(),
    };
  }

  private drawScene1Atmosphere(
    ctx: CanvasRenderingContext2D,
    dt: number,
    opacity: number,
    tiltX: number,
    tiltY: number
  ): void {
    // Crisp rectangular window bounds matching bg-scene-1.jpg
    const winW = this.frameWidth * 0.64;
    const winH = this.h * 0.305;
    const winX = this.frameLeft + this.frameWidth * 0.18 - tiltX * 9;
    const winY = this.h * 0.068 - tiltY * 5;
    const headCenterX = this.frameLeft + this.frameWidth * 0.5 - tiltX * 9;
    const headCenterY = this.h * 0.345 - tiltY * 5;
    const headRx = this.frameWidth * 0.21;
    const headRy = this.h * 0.115;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();

    for (const drop of this.rain) {
      drop.v += drop.speed * dt;
      if (drop.v > 1.14) {
        drop.v = -0.12;
        drop.u = Math.random();
      }
      const x = winX + drop.u * winW;
      const y = winY + drop.v * winH;

      // Skip raindrops overlapping her head/hair silhouette so rain stays behind her
      const nx = (x - headCenterX) / headRx;
      const ny = (y - headCenterY) / headRy;
      if (nx * nx + ny * ny < 1.0) {
        continue;
      }

      const grad = ctx.createLinearGradient(x, y - drop.len, x - 1.5, y);
      grad.addColorStop(0, 'rgba(235, 224, 255, 0)');
      grad.addColorStop(0.75, `rgba(244, 236, 255, ${(drop.alpha * 0.8).toFixed(3)})`);
      grad.addColorStop(1, `rgba(255, 252, 255, ${drop.alpha.toFixed(3)})`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = drop.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y - drop.len);
      ctx.lineTo(x - 1.6, y);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 250, 255, ${(drop.alpha * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x - 1.6, y, drop.width * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Warm golden dust motes drifting lazily near the bedside lamp
    this.drawDustMotes(ctx, dt, opacity * 0.9, 0.2, 0.96);
  }

  private drawScene2Workspace(
    ctx: CanvasRenderingContext2D,
    dt: number,
    opacity: number,
    tiltX: number,
    tiltY: number
  ): void {
    ctx.save();
    ctx.globalAlpha = opacity;

    // Subtle breathing computer monitor ambient glow on the left
    const monX = this.frameLeft + this.frameWidth * 0.2 - tiltX * 9;
    const monY = this.h * 0.37 - tiltY * 5;
    const monPulse = 0.85 + 0.15 * Math.sin(this.time * 1.7);
    const monGrad = ctx.createRadialGradient(monX, monY, 0, monX, monY, this.frameWidth * 0.34);
    monGrad.addColorStop(0, `rgba(196, 214, 255, ${(0.12 * monPulse).toFixed(3)})`);
    monGrad.addColorStop(0.55, `rgba(170, 188, 240, ${(0.05 * monPulse).toFixed(3)})`);
    monGrad.addColorStop(1, 'rgba(170, 188, 240, 0)');
    ctx.fillStyle = monGrad;
    ctx.beginPath();
    ctx.arc(monX, monY, this.frameWidth * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Soft warm breathing desk-lamp glow behind the desk
    const lampX = this.frameLeft + this.frameWidth * 0.43 - tiltX * 9;
    const lampY = this.h * 0.37 - tiltY * 5;
    const lampPulse = 0.84 + 0.16 * Math.sin(this.time * 1.1 + 1.2);
    const lampGrad = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, this.frameWidth * 0.28);
    lampGrad.addColorStop(0, `rgba(255, 214, 150, ${(0.22 * lampPulse).toFixed(3)})`);
    lampGrad.addColorStop(0.5, `rgba(255, 186, 120, ${(0.08 * lampPulse).toFixed(3)})`);
    lampGrad.addColorStop(1, 'rgba(255, 186, 120, 0)');
    ctx.fillStyle = lampGrad;
    ctx.beginPath();
    ctx.arc(lampX, lampY, this.frameWidth * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Quiet warm dust motes drifting softly in the desk-lamp light
    this.drawDustMotes(ctx, dt, opacity * 0.65, 0.1, 0.65);
  }

  private drawDustMotes(
    ctx: CanvasRenderingContext2D,
    dt: number,
    opacity: number,
    minU: number,
    maxU: number
  ): void {
    ctx.save();
    ctx.globalAlpha = opacity;
    for (const m of this.dust) {
      m.phase += m.pulseSpeed * dt;
      m.x += (m.vx + Math.sin(m.phase) * 0.007) * dt;
      m.y += m.vy * dt;
      if (m.y < 0.14) {
        m.y = 0.72;
        m.x = minU + Math.random() * (maxU - minU);
      }
      if (m.x < minU || m.x > maxU) {
        m.x = minU + Math.random() * (maxU - minU);
      }
      const mx = this.frameLeft + m.x * this.frameWidth;
      const my = m.y * this.h;
      const glow = 0.24 + 0.6 * (0.5 + 0.5 * Math.sin(m.phase));

      const halo = ctx.createRadialGradient(mx, my, 0, mx, my, m.r * 3.4);
      halo.addColorStop(0, `rgba(255, 236, 198, ${(glow * 0.78).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255, 210, 154, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawScene3Sunbeams(ctx: CanvasRenderingContext2D, opacity: number): void {
    ctx.save();
    ctx.globalAlpha = opacity;
    const cx = this.frameLeft + this.frameWidth * 0.34;
    const cy = this.h * 0.14;

    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(this.time * 0.55 + i * 1.9) * 0.06;
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 0.8 + i * 2.3);
      const angle = 0.68 + i * 0.26 + sway;
      const len = this.h * 0.72;
      const spread = 0.11;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, `rgba(255, 246, 224, ${(0.22 * pulse).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(255, 222, 206, ${(0.09 * pulse).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 222, 206, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -len * spread);
      ctx.lineTo(len, len * spread);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawScene4SkylineGlow(ctx: CanvasRenderingContext2D, opacity: number): void {
    ctx.save();
    ctx.globalAlpha = opacity;

    const sunX = this.frameLeft + this.frameWidth * 0.34;
    const sunY = this.h * 0.47;
    const breath = 0.86 + 0.14 * Math.sin(this.time * 1.15);
    const sunRad = this.frameWidth * 0.42 * breath;

    const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunRad);
    sunGlow.addColorStop(0, 'rgba(255, 248, 214, 0.42)');
    sunGlow.addColorStop(0.42, 'rgba(255, 198, 146, 0.18)');
    sunGlow.addColorStop(1, 'rgba(255, 160, 130, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRad, 0, Math.PI * 2);
    ctx.fill();

    const beaconPulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.time * 2.4));
    const tx = this.frameLeft + this.frameWidth * 0.755;
    const ty = this.h * 0.205;
    const bGrad = ctx.createRadialGradient(tx, ty, 0, tx, ty, 12);
    bGrad.addColorStop(0, `rgba(255, 232, 246, ${(beaconPulse * 0.9).toFixed(3)})`);
    bGrad.addColorStop(1, 'rgba(255, 170, 214, 0)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private updateAndDrawPetals(
    ctx: CanvasRenderingContext2D,
    petals: Petal[],
    dt: number,
    parallaxPush: number,
    sunsetMix: number,
    windOffsetX: number
  ): void {
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      if (p.ephemeral) {
        p.life = (p.life ?? 0) + dt;
        if (p.life >= (p.maxLife ?? 2)) {
          petals.splice(i, 1);
          continue;
        }
        p.vx *= Math.pow(0.22, dt);
        p.vy = lerp(p.vy, p.speedY, Math.min(1, dt * 2.2));
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.y += p.speedY * dt - parallaxPush;
        p.x += (p.driftX + Math.sin(p.phase) * p.swayAmp) * dt;
      }

      p.phase += p.swayFreq * dt;
      p.rotation += p.rotSpeed * dt;
      p.flipPhase += p.flipSpeed * dt;

      if (!p.ephemeral) {
        if (p.y > this.h + 38) {
          p.y = -28;
          p.x = this.frameLeft + Math.random() * this.frameWidth;
        } else if (p.y < -44) {
          p.y = this.h + 28;
          p.x = this.frameLeft + Math.random() * this.frameWidth;
        }
        if (p.x > this.frameLeft + this.frameWidth + 42) {
          p.x = this.frameLeft - 32;
        } else if (p.x < this.frameLeft - 42) {
          p.x = this.frameLeft + this.frameWidth + 32;
        }
      }

      const lifeFade = p.ephemeral
        ? 1 - Math.pow((p.life ?? 0) / (p.maxLife ?? 2), 1.8)
        : 1;
      const alpha = p.alpha * lifeFade;
      if (alpha <= 0.01) continue;

      const flipScale = 0.35 + 0.65 * Math.abs(Math.cos(p.flipPhase));
      const r = Math.round(lerp(lerp(255, 246, p.tint), 255, sunsetMix * 0.45));
      const g = Math.round(lerp(lerp(196, 148, p.tint), 208, sunsetMix * 0.42));
      const b = Math.round(lerp(lerp(218, 184, p.tint), 192, sunsetMix * 0.3));

      ctx.save();
      ctx.translate(p.x + windOffsetX, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, flipScale);

      const grad = ctx.createRadialGradient(-p.size * 0.2, -p.size * 0.15, 0, 0, 0, p.size * 1.15);
      grad.addColorStop(0, `rgba(255, 246, 250, ${(alpha * 0.95).toFixed(3)})`);
      grad.addColorStop(0.56, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${Math.max(120, g - 24)}, ${Math.max(150, b - 18)}, ${(alpha * 0.7).toFixed(3)})`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 0.55);
      ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.95, p.size * 1.1, p.size * 0.35, 0, p.size * 0.9);
      ctx.bezierCurveTo(-p.size * 1.1, p.size * 0.35, -p.size * 0.85, -p.size * 0.95, 0, -p.size * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private updateAndDrawFireflies(
    ctx: CanvasRenderingContext2D,
    list: Firefly[],
    dt: number,
    parallaxX: number
  ): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i];
      if (f.ephemeral) {
        f.life = (f.life ?? 0) + dt;
        if (f.life >= (f.maxLife ?? 1.5)) {
          list.splice(i, 1);
          continue;
        }
        f.vx *= Math.pow(0.25, dt);
        f.vy = lerp(f.vy, -f.speedY, Math.min(1, dt * 2.5));
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      } else {
        f.y -= f.speedY * dt;
        f.x += Math.sin(f.phase) * f.swayAmp * dt;
        if (f.y < -20) {
          f.y = this.h + 16;
          f.x = this.frameLeft + Math.random() * this.frameWidth;
        }
      }

      f.phase += f.swayFreq * dt;
      f.pulsePhase += f.pulseSpeed * dt;

      const lifeFade = f.ephemeral
        ? 1 - Math.pow((f.life ?? 0) / (f.maxLife ?? 1.5), 1.6)
        : 1;
      const glow = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(f.pulsePhase))) * lifeFade;
      if (glow <= 0.02) continue;

      const gCol = Math.round(lerp(220, 248, f.warmth));
      const bCol = Math.round(lerp(156, 214, f.warmth));
      const drawX = f.x + parallaxX;

      const halo = ctx.createRadialGradient(drawX, f.y, 0, drawX, f.y, f.radius * 4.8);
      halo.addColorStop(0, `rgba(255, ${gCol}, ${bCol}, ${(glow * 0.96).toFixed(3)})`);
      halo.addColorStop(0.42, `rgba(255, 206, 148, ${(glow * 0.44).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255, 186, 134, 0)');

      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(drawX, f.y, f.radius * 4.8, 0, Math.PI * 2);
      ctx.fill();

      if (f.isSparkle && glow > 0.52) {
        const s = f.radius * 2.5 * glow;
        ctx.strokeStyle = `rgba(255, 250, 234, ${(glow * 0.88).toFixed(3)})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(drawX - s, f.y);
        ctx.lineTo(drawX + s, f.y);
        ctx.moveTo(drawX, f.y - s);
        ctx.lineTo(drawX, f.y + s);
        ctx.stroke();
      }
    }
  }

  private updateAndDrawRipples(ctx: CanvasRenderingContext2D, dt: number): void {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 4.2) + 28 * dt;
      r.alpha -= dt * 0.85;
      if (r.alpha <= 0.01 || r.radius >= r.maxRadius) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${r.color}, ${r.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
