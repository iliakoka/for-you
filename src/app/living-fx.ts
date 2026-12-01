export interface SceneWeights {
  w0: number;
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
  variant: number;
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
 * 60fps iOS-Safari-optimized canvas FX engine:
 * - Caps DPR at 1.5 to reduce retina fill rate
 * - Pre-renders glow & petal sprites once onto tiny offscreen canvases (zero per-frame gradient allocations)
 * - Only renders active scenes (skips off-screen scenes and skips front canvas completely when idle)
 */
export class LivingFxEngine {
  private w = 390;
  private h = 844;
  private frameLeft = 0;
  private frameWidth = 390;
  private reducedMotion = false;
  private time = 0;
  private frontWasDirty = false;
  private backWasDirty = false;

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

  // Cached offscreen sprite stamps (avoid per-frame createRadialGradient on mobile Safari)
  private glowSprite: HTMLCanvasElement | null = null;
  private petalSprites: HTMLCanvasElement[] = [];

  init(
    backCanvas: HTMLCanvasElement,
    frontCanvas: HTMLCanvasElement,
    reducedMotion: boolean
  ): void {
    this.reducedMotion = reducedMotion;
    this.backCtx = backCanvas.getContext('2d');
    this.frontCtx = frontCanvas.getContext('2d');
    this.buildSprites();
    this.resize(backCanvas, frontCanvas);
    this.seedParticles();
  }

  resize(backCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
        maxRadius: sceneIdx === 1 ? 105 : 82,
        alpha: 0.7,
        color: rippleColor,
      });

      if (sceneIdx === 1) {
        this.ripples.push({
          x,
          y,
          radius: 1,
          maxRadius: 138,
          alpha: 0.42,
          color: '255, 204, 218',
        });
      }
    }

    if (scenePos >= 1.65) {
      const count = isDrag ? 2 : 9;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (isDrag ? 28 : 50) + Math.random() * (isDrag ? 40 : 85);
        this.burstPetals.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 34,
          size: 7 + Math.random() * 8,
          speedY: 26 + Math.random() * 20,
          driftX: (Math.random() - 0.5) * 16,
          swayAmp: 14 + Math.random() * 16,
          swayFreq: 0.9 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 3,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 1.5 + Math.random() * 1.6,
          variant: i % 3,
          alpha: 0.86,
          ephemeral: true,
          life: 0,
          maxLife: 2.0 + Math.random() * 1.2,
        });
      }
    }

    const sparkCount = isDrag ? 2 : sceneIdx === 3 ? 11 : 7;
    for (let i = 0; i < sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (isDrag ? 16 : 24) + Math.random() * 52;
      this.burstSparks.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        radius: 1.5 + Math.random() * 2.2,
        speedY: 22 + Math.random() * 22,
        swayAmp: 9 + Math.random() * 14,
        swayFreq: 1.1 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: 3 + Math.random() * 2.2,
        isSparkle: Math.random() > 0.5,
        ephemeral: true,
        life: 0,
        maxLife: 1.2 + Math.random() * 1.0,
      });
    }

    if (this.burstPetals.length > 36) this.burstPetals.splice(0, this.burstPetals.length - 36);
    if (this.burstSparks.length > 40) this.burstSparks.splice(0, this.burstSparks.length - 40);
    if (this.ripples.length > 6) this.ripples.splice(0, this.ripples.length - 6);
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

    const petalAlpha = Math.min(1, weights.s3 + weights.s4);

    // Back canvas: only draw currently visible scenes
    const hasBackWork =
      weights.w0 > 0.005 ||
      weights.s1 > 0.005 ||
      weights.s2 > 0.005 ||
      weights.s3 > 0.005 ||
      weights.s4 > 0.005;

    if (hasBackWork) {
      backCtx.clearRect(0, 0, this.w, this.h);
      this.backWasDirty = true;

      if (weights.w0 > 0.005) {
        this.drawDustMotes(backCtx, dt * motion, weights.w0 * 0.65, 0.12, 0.88);
      }
      if (weights.s1 > 0.005) {
        this.drawScene1Atmosphere(backCtx, dt * motion, weights.s1, tiltX, tiltY);
      }
      if (weights.s2 > 0.005) {
        this.drawScene2Workspace(backCtx, dt * motion, weights.s2, tiltX, tiltY);
      }
      if (weights.s3 > 0.005) {
        this.drawScene3Sunbeams(backCtx, weights.s3);
      }
      if (weights.s4 > 0.005) {
        this.drawScene4SkylineGlow(backCtx, weights.s4);
      }
      if (petalAlpha > 0.005) {
        backCtx.save();
        backCtx.globalAlpha = petalAlpha * 0.84;
        this.updateAndDrawPetals(backCtx, this.backPetals, dt * motion, scrollImpulse * 26, tiltX * 6);
        backCtx.globalAlpha = petalAlpha;
        this.updateAndDrawPetals(backCtx, this.midPetals, dt * motion, scrollImpulse * 68, tiltX * 12);
        backCtx.restore();
      }
    } else if (this.backWasDirty) {
      backCtx.clearRect(0, 0, this.w, this.h);
      this.backWasDirty = false;
    }

    // Front canvas: skip entirely when Scenes 1 & 2 have no active bursts/ripples
    const hasFrontWork =
      petalAlpha > 0.005 ||
      weights.s4 > 0.005 ||
      this.ripples.length > 0 ||
      this.burstPetals.length > 0 ||
      this.burstSparks.length > 0;

    if (hasFrontWork) {
      frontCtx.clearRect(0, 0, this.w, this.h);
      this.frontWasDirty = true;

      if (petalAlpha > 0.005) {
        frontCtx.save();
        frontCtx.globalAlpha = petalAlpha * 0.85;
        this.updateAndDrawPetals(frontCtx, this.frontPetals, dt * motion, scrollImpulse * 155, tiltX * 22);
        frontCtx.restore();
      }
      if (weights.s4 > 0.005) {
        frontCtx.save();
        frontCtx.globalAlpha = weights.s4;
        this.updateAndDrawFireflies(frontCtx, this.fireflies, dt * motion, tiltX * 14);
        frontCtx.restore();
      }
      if (this.ripples.length > 0) {
        this.updateAndDrawRipples(frontCtx, dt * motion);
      }
      if (this.burstPetals.length > 0) {
        this.updateAndDrawPetals(frontCtx, this.burstPetals, dt * motion, 0, 0);
      }
      if (this.burstSparks.length > 0) {
        this.updateAndDrawFireflies(frontCtx, this.burstSparks, dt * motion, 0);
      }
    } else if (this.frontWasDirty) {
      frontCtx.clearRect(0, 0, this.w, this.h);
      this.frontWasDirty = false;
    }
  }

  private buildSprites(): void {
    if (typeof document === 'undefined') return;

    // 1. Pre-rendered golden glow halo sprite (replaces per-particle createRadialGradient)
    const glow = document.createElement('canvas');
    glow.width = 40;
    glow.height = 40;
    const gctx = glow.getContext('2d');
    if (gctx) {
      const grad = gctx.createRadialGradient(20, 20, 0, 20, 20, 20);
      grad.addColorStop(0, 'rgba(255, 246, 212, 1)');
      grad.addColorStop(0.38, 'rgba(255, 212, 154, 0.5)');
      grad.addColorStop(1, 'rgba(255, 186, 134, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 40, 40);
      this.glowSprite = glow;
    }

    // 2. Three pre-rendered rose-pink petal variants (drawn via fast drawImage)
    const palettes: [string, string, string][] = [
      ['#fff5f8', '#ffc4d8', '#f29eb9'],
      ['#fff2f6', '#f9a8c4', '#e882a6'],
      ['#fff7f2', '#ffcca8', '#f49cb2'],
    ];
    this.petalSprites = [];
    for (const [c0, c1, c2] of palettes) {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 36;
      const pctx = c.getContext('2d');
      if (pctx) {
        pctx.translate(18, 18);
        const grad = pctx.createRadialGradient(-3, -2, 0, 0, 0, 15);
        grad.addColorStop(0, c0);
        grad.addColorStop(0.55, c1);
        grad.addColorStop(1, c2);
        pctx.fillStyle = grad;
        pctx.beginPath();
        pctx.moveTo(0, -8);
        pctx.bezierCurveTo(12, -13, 15, 5, 0, 13);
        pctx.bezierCurveTo(-15, 5, -12, -13, 0, -8);
        pctx.closePath();
        pctx.fill();
        this.petalSprites.push(c);
      }
    }
  }

  private seedParticles(): void {
    const isMobile = this.w < 768;

    this.rain = Array.from({ length: isMobile ? 28 : 38 }, () => ({
      u: Math.random(),
      v: Math.random(),
      len: 14 + Math.random() * 26,
      speed: 0.45 + Math.random() * 0.55,
      alpha: 0.28 + Math.random() * 0.42,
      width: 1.0 + Math.random() * 0.75,
    }));

    this.dust = Array.from({ length: isMobile ? 12 : 18 }, () => ({
      x: Math.random(),
      y: 0.16 + Math.random() * 0.58,
      r: 1.1 + Math.random() * 2.0,
      vx: (Math.random() - 0.5) * 0.01,
      vy: -(0.005 + Math.random() * 0.012),
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: 1.1 + Math.random() * 1.5,
    }));

    this.backPetals = Array.from({ length: isMobile ? 10 : 16 }, () =>
      this.createPetal('back')
    );
    this.midPetals = Array.from({ length: isMobile ? 9 : 14 }, () =>
      this.createPetal('mid')
    );
    this.frontPetals = Array.from({ length: isMobile ? 6 : 9 }, () =>
      this.createPetal('front')
    );
    this.fireflies = Array.from({ length: isMobile ? 18 : 28 }, () =>
      this.createFirefly()
    );
  }

  private createPetal(depth: 'back' | 'mid' | 'front'): Petal {
    const size =
      depth === 'front'
        ? 11.5 + Math.random() * 6
        : depth === 'mid'
          ? 6.5 + Math.random() * 3
          : 3.8 + Math.random() * 2;

    const speedY =
      depth === 'front'
        ? 36 + Math.random() * 22
        : depth === 'mid'
          ? 22 + Math.random() * 15
          : 12 + Math.random() * 11;

    return {
      x: this.frameLeft + Math.random() * this.frameWidth,
      y: Math.random() * this.h,
      vx: 0,
      vy: 0,
      size,
      speedY,
      driftX: depth === 'front' ? 14 + Math.random() * 14 : 6 + Math.random() * 9,
      swayAmp: depth === 'front' ? 18 + Math.random() * 20 : 10 + Math.random() * 12,
      swayFreq: depth === 'front' ? 0.65 + Math.random() * 0.6 : 0.45 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (depth === 'front' ? 1.2 : 0.8),
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 0.7 + Math.random() * 1.0,
      variant: Math.floor(Math.random() * 3),
      alpha: depth === 'front' ? 0.34 + Math.random() * 0.28 : 0.54 + Math.random() * 0.34,
    };
  }

  private createFirefly(): Firefly {
    return {
      x: this.frameLeft + Math.random() * this.frameWidth,
      y: Math.random() * this.h,
      vx: 0,
      vy: 0,
      radius: 1.5 + Math.random() * 2.4,
      speedY: 11 + Math.random() * 16,
      swayAmp: 8 + Math.random() * 14,
      swayFreq: 0.55 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      pulsePhase: Math.random() * Math.PI * 2,
      pulseSpeed: 1.3 + Math.random() * 1.8,
      isSparkle: Math.random() > 0.6,
    };
  }

  private drawScene1Atmosphere(
    ctx: CanvasRenderingContext2D,
    dt: number,
    opacity: number,
    tiltX: number,
    tiltY: number
  ): void {
    const winW = this.frameWidth * 0.64;
    const winH = this.h * 0.305;
    const winX = this.frameLeft + this.frameWidth * 0.18 - tiltX * 7;
    const winY = this.h * 0.068 - tiltY * 4;
    const headCenterX = this.frameLeft + this.frameWidth * 0.5 - tiltX * 7;
    const headCenterY = this.h * 0.345 - tiltY * 4;
    const headRx = this.frameWidth * 0.21;
    const headRy = this.h * 0.115;

    ctx.save();
    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();
    ctx.strokeStyle = 'rgba(246, 238, 255, 0.78)';
    ctx.lineCap = 'round';

    for (const drop of this.rain) {
      drop.v += drop.speed * dt;
      if (drop.v > 1.14) {
        drop.v = -0.12;
        drop.u = Math.random();
      }
      const x = winX + drop.u * winW;
      const y = winY + drop.v * winH;

      const nx = (x - headCenterX) / headRx;
      const ny = (y - headCenterY) / headRy;
      if (nx * nx + ny * ny < 1.0) continue;

      ctx.globalAlpha = opacity * drop.alpha;
      ctx.lineWidth = drop.width;
      ctx.beginPath();
      ctx.moveTo(x, y - drop.len);
      ctx.lineTo(x - 1.5, y);
      ctx.stroke();
    }
    ctx.restore();

    this.drawDustMotes(ctx, dt, opacity * 0.85, 0.2, 0.96);
  }

  private drawScene2Workspace(
    ctx: CanvasRenderingContext2D,
    dt: number,
    opacity: number,
    tiltX: number,
    tiltY: number
  ): void {
    if (this.glowSprite) {
      ctx.save();
      const lampPulse = 0.82 + 0.18 * Math.sin(this.time * 1.1 + 1.2);
      const lampX = this.frameLeft + this.frameWidth * 0.43 - tiltX * 7;
      const lampY = this.h * 0.37 - tiltY * 4;
      const size = this.frameWidth * 0.56;
      ctx.globalAlpha = opacity * 0.26 * lampPulse;
      ctx.drawImage(this.glowSprite, lampX - size * 0.5, lampY - size * 0.5, size, size);
      ctx.restore();
    }

    this.drawDustMotes(ctx, dt, opacity * 0.6, 0.1, 0.65);
  }

  private drawDustMotes(
    ctx: CanvasRenderingContext2D,
    dt: number,
    opacity: number,
    minU: number,
    maxU: number
  ): void {
    const sprite = this.glowSprite;
    if (!sprite) return;

    ctx.save();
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
      const glow = 0.24 + 0.58 * (0.5 + 0.5 * Math.sin(m.phase));
      const d = m.r * 6.5;

      ctx.globalAlpha = opacity * glow * 0.8;
      ctx.drawImage(sprite, mx - d * 0.5, my - d * 0.5, d, d);
    }
    ctx.restore();
  }

  private drawScene3Sunbeams(ctx: CanvasRenderingContext2D, opacity: number): void {
    ctx.save();
    const cx = this.frameLeft + this.frameWidth * 0.34;
    const cy = this.h * 0.14;
    const len = this.h * 0.68;

    for (let i = 0; i < 2; i++) {
      const sway = Math.sin(this.time * 0.55 + i * 2.1) * 0.05;
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 0.8 + i * 2.4);
      const angle = 0.72 + i * 0.32 + sway;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.globalAlpha = opacity * 0.11 * pulse;
      ctx.fillStyle = '#fff3dc';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -len * 0.1);
      ctx.lineTo(len, len * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawScene4SkylineGlow(ctx: CanvasRenderingContext2D, opacity: number): void {
    const sprite = this.glowSprite;
    if (!sprite) return;

    ctx.save();
    const sunX = this.frameLeft + this.frameWidth * 0.34;
    const sunY = this.h * 0.47;
    const breath = 0.88 + 0.12 * Math.sin(this.time * 1.15);
    const sunSize = this.frameWidth * 0.78 * breath;
    ctx.globalAlpha = opacity * 0.42;
    ctx.drawImage(sprite, sunX - sunSize * 0.5, sunY - sunSize * 0.5, sunSize, sunSize);

    // Twinkling Mtatsminda TV Tower spire beacon
    const beaconPulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.time * 2.4));
    const tx = this.frameLeft + this.frameWidth * 0.755;
    const ty = this.h * 0.205;
    ctx.globalAlpha = opacity * beaconPulse * 0.9;
    ctx.drawImage(sprite, tx - 11, ty - 11, 22, 22);
    ctx.restore();
  }

  private updateAndDrawPetals(
    ctx: CanvasRenderingContext2D,
    petals: Petal[],
    dt: number,
    parallaxPush: number,
    windOffsetX: number
  ): void {
    const sprites = this.petalSprites;
    if (sprites.length === 0) return;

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
        if (p.y > this.h + 36) {
          p.y = -26;
          p.x = this.frameLeft + Math.random() * this.frameWidth;
        } else if (p.y < -42) {
          p.y = this.h + 26;
          p.x = this.frameLeft + Math.random() * this.frameWidth;
        }
        if (p.x > this.frameLeft + this.frameWidth + 40) {
          p.x = this.frameLeft - 30;
        } else if (p.x < this.frameLeft - 40) {
          p.x = this.frameLeft + this.frameWidth + 30;
        }
      }

      const lifeFade = p.ephemeral
        ? 1 - Math.pow((p.life ?? 0) / (p.maxLife ?? 2), 1.8)
        : 1;
      const alpha = p.alpha * lifeFade;
      if (alpha <= 0.01) continue;

      const flipScale = 0.36 + 0.64 * Math.abs(Math.cos(p.flipPhase));
      const d = p.size * 2.2;
      const sprite = sprites[p.variant % sprites.length];

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(p.x + windOffsetX, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, flipScale);
      ctx.drawImage(sprite, -d * 0.5, -d * 0.5, d, d);
      ctx.restore();
    }
  }

  private updateAndDrawFireflies(
    ctx: CanvasRenderingContext2D,
    list: Firefly[],
    dt: number,
    parallaxX: number
  ): void {
    const sprite = this.glowSprite;
    if (!sprite) return;

    ctx.strokeStyle = 'rgba(255, 250, 234, 0.85)';
    ctx.lineWidth = 0.9;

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

      const drawX = f.x + parallaxX;
      const d = f.radius * 8.5;

      ctx.save();
      ctx.globalAlpha *= glow;
      ctx.drawImage(sprite, drawX - d * 0.5, f.y - d * 0.5, d, d);

      if (f.isSparkle && glow > 0.56) {
        const s = f.radius * 2.4 * glow;
        ctx.beginPath();
        ctx.moveTo(drawX - s, f.y);
        ctx.lineTo(drawX + s, f.y);
        ctx.moveTo(drawX, f.y - s);
        ctx.lineTo(drawX, f.y + s);
        ctx.stroke();
      }
      ctx.restore();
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
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
