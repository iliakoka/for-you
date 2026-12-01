import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ParallaxScenery } from './parallax-scenery/parallax-scenery';

export interface StoryScene {
  id: number;
  image: string;
  alt: string;
  text: string;
}

/**
 * Editable Georgian story copy & relative scene image paths.
 * Keep image paths relative (no leading slash) for GitHub Pages subpath hosting.
 */
export const scenes: StoryScene[] = [
  {
    id: 1,
    image: 'images/scene-1.png',
    alt: 'Cozy indoor scene with blanket and warm tea',
    text: 'გაბრაზებულიც ყველაზე საყვარელი ხარ',
  },
  {
    id: 2,
    image: 'images/scene-2.png',
    alt: 'Concerned phone call under evening city lights',
    text: 'შენი ოდნავი ხასიათის ცვლილებასაც ჩემზე დიდი გავლენა აქვს',
  },
  {
    id: 3,
    image: 'images/scene-3.png',
    alt: 'Warm smile holding a bouquet of pink flowers',
    text: 'თან ძალიან ჭკვიანი ხარ, თან როცა იღიმი — უბრალოდ ულამაზესი',
  },
  {
    id: 4,
    image: 'images/scene-4.png',
    alt: 'Holding hands surrounded by pink flowers at sunset over Tbilisi',
    text: '',
  },
];

type Rgb = readonly [number, number, number];

// 4-stop vertical background gradients for Scenes 1 -> 4
const BG_PALETTES: readonly (readonly [Rgb, Rgb, Rgb, Rgb])[] = [
  // Scene 1: Soft, quiet dusk-lavender & pale blush (#ece6f2 -> #f5e9ee)
  [
    [236, 230, 242],
    [239, 231, 241],
    [242, 232, 240],
    [245, 233, 238],
  ],
  // Scene 2: Warm blush pink (#f7dce6 -> #fbe8ef)
  [
    [247, 220, 230],
    [248, 224, 233],
    [250, 228, 236],
    [251, 232, 239],
  ],
  // Scene 3: Richer rose pink (#f9c6d8 -> #fde2e8)
  [
    [249, 198, 216],
    [250, 207, 220],
    [252, 216, 226],
    [253, 226, 232],
  ],
  // Scene 4: GTA 6 Pastel Sunset (#6a3b7c -> #e86f9a -> #ff9a76 -> #ffd08a)
  [
    [106, 59, 124],
    [232, 111, 154],
    [255, 154, 118],
    [255, 208, 138],
  ],
];

interface Petal {
  x: number;
  y: number;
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
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: Rgb, b: Rgb, t: number): string {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return `rgb(${r}, ${g}, ${bl})`;
}

@Component({
  selector: 'app-root',
  imports: [ParallaxScenery],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App implements AfterViewInit, OnDestroy {
  readonly scenes = scenes;
  readonly scrollCueText = 'ნელა ჩამოსქროლე';

  @ViewChild('bgLayer') private bgLayer?: ElementRef<HTMLDivElement>;
  @ViewChild('scenery') private scenery?: ParallaxScenery;
  @ViewChild('storyStage') private storyStage?: ElementRef<HTMLDivElement>;
  @ViewChild('teaSteam') private teaSteam?: ElementRef<HTMLDivElement>;
  @ViewChild('phoneWaves') private phoneWaves?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollCue') private scrollCue?: ElementRef<HTMLDivElement>;
  @ViewChild('petalBackCanvas') private petalBackCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('petalFrontCanvas') private petalFrontCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChildren('sceneImg') private sceneImgs?: QueryList<ElementRef<HTMLImageElement>>;
  @ViewChildren('sceneText') private sceneTexts?: QueryList<ElementRef<HTMLParagraphElement>>;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private scrollRafId: number | null = null;
  private petalRafId: number | null = null;
  private backPetals: Petal[] = [];
  private frontPetals: Petal[] = [];
  private petalOpacity = 0;
  private sunsetFactor = 0;
  private lastScenePos = 0;
  private scrollParallaxDelta = 0;
  private canvasW = 0;
  private canvasH = 0;
  private lastFrameTime = 0;
  private reducedMotion = false;
  private themeMetaEl: HTMLMetaElement | null = null;

  private readonly onScroll = (): void => {
    if (this.scrollRafId === null) {
      this.scrollRafId = window.requestAnimationFrame(() => {
        this.scrollRafId = null;
        this.syncToScroll();
      });
    }
  };

  private readonly onResize = (): void => {
    this.resizeCanvases();
    this.syncToScroll();
  };

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    this.reducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    this.themeMetaEl = document.querySelector('meta[name="theme-color"]');

    this.resizeCanvases();
    this.initPetals();
    this.syncToScroll();

    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  ngOnDestroy(): void {
    if (!this.isBrowser) {
      return;
    }

    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onResize);

    if (this.scrollRafId !== null) {
      window.cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    if (this.petalRafId !== null) {
      window.cancelAnimationFrame(this.petalRafId);
      this.petalRafId = null;
    }
  }

  private syncToScroll(): void {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const progress = clamp(window.scrollY / maxScroll, 0, 1);
    const scenePos = progress * (this.scenes.length - 1); // 0..3

    this.scrollParallaxDelta += scenePos - this.lastScenePos;
    this.lastScenePos = scenePos;

    this.updateBackground(scenePos);
    this.scenery?.update(scenePos);
    this.updateIllustrations(scenePos);
    this.updateFinaleCentering(scenePos);
    this.updateStoryTexts(scenePos);
    this.updateScrollCue(scenePos);
    this.updatePetalVisibility(scenePos);
  }

  private updateBackground(scenePos: number): void {
    const lowerIdx = Math.min(Math.floor(scenePos), BG_PALETTES.length - 2);
    const upperIdx = lowerIdx + 1;
    const localT = clamp(scenePos - lowerIdx, 0, 1);

    const from = BG_PALETTES[lowerIdx];
    const to = BG_PALETTES[upperIdx];

    const c0 = lerpRgb(from[0], to[0], localT);
    const c1 = lerpRgb(from[1], to[1], localT);
    const c2 = lerpRgb(from[2], to[2], localT);
    const c3 = lerpRgb(from[3], to[3], localT);

    if (this.bgLayer) {
      this.bgLayer.nativeElement.style.background =
        `linear-gradient(180deg, ${c0} 0%, ${c1} 34%, ${c2} 66%, ${c3} 100%)`;
    }

    document.documentElement.style.backgroundColor = c0;
    document.body.style.backgroundColor = c3;
    if (this.themeMetaEl) {
      this.themeMetaEl.content = c0;
    }

    this.sunsetFactor = smoothstep(2.15, 2.95, scenePos);
  }

  private updateFinaleCentering(scenePos: number): void {
    const finale = smoothstep(2.15, 2.95, scenePos);
    if (this.storyStage) {
      this.storyStage.nativeElement.style.setProperty('--finale', finale.toFixed(4));
    }
  }

  private updateIllustrations(scenePos: number): void {
    if (!this.sceneImgs) {
      return;
    }

    const lastIdx = this.scenes.length - 1;
    let scene1Op = 0;
    let scene2Op = 0;

    this.sceneImgs.forEach((imgRef, i) => {
      let opacity = 0;
      let driftY = 0;

      if (i === 0) {
        const outT = smoothstep(0.14, 0.86, scenePos);
        opacity = 1 - outT;
        driftY = -16 * outT;
        scene1Op = opacity;
      } else if (i === lastIdx) {
        const inT = smoothstep(0.14, 0.86, scenePos - (i - 1));
        opacity = inT;
        driftY = 16 * (1 - inT);
      } else if (scenePos <= i) {
        const inT = smoothstep(0.14, 0.86, scenePos - (i - 1));
        opacity = inT;
        driftY = 16 * (1 - inT);
      } else {
        const outT = smoothstep(0.14, 0.86, scenePos - i);
        opacity = 1 - outT;
        driftY = -16 * outT;
      }

      if (i === 1) {
        scene2Op = opacity;
      }

      const scale = 0.97 + 0.03 * opacity;
      const el = imgRef.nativeElement;
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate3d(0, ${driftY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    });

    // Character-anchored Scene 1 tea steam & Scene 2 live phone waves
    if (this.teaSteam) {
      this.teaSteam.nativeElement.style.opacity = (scene1Op * scene1Op).toFixed(3);
    }
    if (this.phoneWaves) {
      this.phoneWaves.nativeElement.style.opacity = (scene2Op * scene2Op).toFixed(3);
    }
  }

  private updateStoryTexts(scenePos: number): void {
    if (!this.sceneTexts) {
      return;
    }

    this.sceneTexts.forEach((textRef, i) => {
      const hasText = this.scenes[i]?.text.trim().length > 0;
      const el = textRef.nativeElement;

      if (!hasText) {
        el.style.opacity = '0';
        el.setAttribute('aria-hidden', 'true');
        return;
      }

      const delta = scenePos - i;
      const dist = Math.abs(delta);
      const visibility = 1 - smoothstep(0.16, 0.56, dist);
      const blurPx = (1 - visibility) * 9.5;
      const shiftY = delta < 0 ? (1 - visibility) * 22 : -(1 - visibility) * 18;

      el.style.opacity = visibility.toFixed(3);
      el.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
      el.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      el.setAttribute('aria-hidden', visibility < 0.25 ? 'true' : 'false');
    });
  }

  private updateScrollCue(scenePos: number): void {
    if (!this.scrollCue) {
      return;
    }

    const fade = 1 - smoothstep(0.015, 0.14, scenePos);
    const el = this.scrollCue.nativeElement;
    el.style.opacity = fade.toFixed(3);
    el.style.setProperty('--cue-y', `${((1 - fade) * 10).toFixed(1)}px`);
  }

  private updatePetalVisibility(scenePos: number): void {
    this.petalOpacity = smoothstep(1.32, 2.02, scenePos);

    if (this.petalBackCanvas) {
      this.petalBackCanvas.nativeElement.style.opacity = this.petalOpacity.toFixed(3);
    }
    if (this.petalFrontCanvas) {
      this.petalFrontCanvas.nativeElement.style.opacity = (this.petalOpacity * 0.92).toFixed(3);
    }

    if (this.petalOpacity > 0.005 && this.petalRafId === null) {
      this.lastFrameTime = performance.now();
      this.petalRafId = window.requestAnimationFrame(this.renderPetals);
    } else if (this.petalOpacity <= 0.005 && this.petalRafId !== null) {
      window.cancelAnimationFrame(this.petalRafId);
      this.petalRafId = null;
    }
  }

  private resizeCanvases(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvasW = window.innerWidth;
    this.canvasH = window.innerHeight;

    for (const ref of [this.petalBackCanvas, this.petalFrontCanvas]) {
      if (!ref) continue;
      const canvas = ref.nativeElement;
      canvas.width = Math.round(this.canvasW * dpr);
      canvas.height = Math.round(this.canvasH * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  }

  private initPetals(): void {
    const isMobile = this.canvasW < 768;
    const backCount = isMobile ? 22 : 32;
    const frontCount = isMobile ? 9 : 13;

    this.backPetals = Array.from({ length: backCount }, () =>
      this.createPetal(true, 'back')
    );
    this.frontPetals = Array.from({ length: frontCount }, () =>
      this.createPetal(true, 'front')
    );
  }

  private createPetal(randomY: boolean, depth: 'back' | 'front'): Petal {
    const w = this.canvasW || 390;
    const h = this.canvasH || 844;
    const isFront = depth === 'front';

    return {
      x: Math.random() * (w + 60) - 30,
      y: randomY ? Math.random() * h : -28 - Math.random() * 60,
      size: isFront ? 10.5 + Math.random() * 7 : 4.5 + Math.random() * 3.5,
      speedY: isFront ? 32 + Math.random() * 26 : 15 + Math.random() * 16,
      driftX: isFront ? 14 + Math.random() * 18 : 5 + Math.random() * 10,
      swayAmp: isFront ? 20 + Math.random() * 24 : 9 + Math.random() * 14,
      swayFreq: isFront ? 0.65 + Math.random() * 0.7 : 0.45 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (isFront ? 1.15 : 0.75),
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 0.65 + Math.random() * 1.05,
      tint: Math.random(),
      alpha: isFront ? 0.36 + Math.random() * 0.32 : 0.48 + Math.random() * 0.38,
    };
  }

  private drawPetalLayer(
    ctx: CanvasRenderingContext2D,
    petals: Petal[],
    dt: number,
    motionScale: number,
    parallaxPush: number
  ): void {
    ctx.clearRect(0, 0, this.canvasW, this.canvasH);
    const warmShift = this.sunsetFactor;

    for (const p of petals) {
      p.y += p.speedY * dt * motionScale - parallaxPush;
      p.phase += p.swayFreq * dt * motionScale;
      p.x += (p.driftX + Math.sin(p.phase) * p.swayAmp) * dt * motionScale;
      p.rotation += p.rotSpeed * dt * motionScale;
      p.flipPhase += p.flipSpeed * dt * motionScale;

      if (p.y > this.canvasH + 36) {
        p.y = -28;
        p.x = Math.random() * (this.canvasW + 40) - 20;
      } else if (p.y < -42) {
        p.y = this.canvasH + 28;
        p.x = Math.random() * (this.canvasW + 40) - 20;
      }
      if (p.x > this.canvasW + 40) {
        p.x = -30;
      } else if (p.x < -40) {
        p.x = this.canvasW + 30;
      }

      const flipScale = 0.38 + 0.62 * Math.abs(Math.cos(p.flipPhase));
      const r = Math.round(lerp(lerp(255, 246, p.tint), 255, warmShift * 0.5));
      const g = Math.round(lerp(lerp(196, 152, p.tint), 206, warmShift * 0.45));
      const b = Math.round(lerp(lerp(216, 184, p.tint), 192, warmShift * 0.35));

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, flipScale);

      const grad = ctx.createRadialGradient(
        -p.size * 0.2,
        -p.size * 0.15,
        0,
        0,
        0,
        p.size * 1.15
      );
      grad.addColorStop(0, `rgba(255, 244, 248, ${(p.alpha * 0.95).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${p.alpha.toFixed(3)})`);
      grad.addColorStop(
        1,
        `rgba(${r}, ${Math.max(120, g - 24)}, ${Math.max(150, b - 18)}, ${(p.alpha * 0.72).toFixed(3)})`
      );

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 0.55);
      ctx.bezierCurveTo(
        p.size * 0.85,
        -p.size * 0.95,
        p.size * 1.1,
        p.size * 0.35,
        0,
        p.size * 0.9
      );
      ctx.bezierCurveTo(
        -p.size * 1.1,
        p.size * 0.35,
        -p.size * 0.85,
        -p.size * 0.95,
        0,
        -p.size * 0.55
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private readonly renderPetals = (now: number): void => {
    if (this.petalOpacity <= 0.005) {
      this.petalRafId = null;
      return;
    }

    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;

    const motionScale = this.reducedMotion ? 0.18 : 1;
    const scrollImpulse = this.reducedMotion ? 0 : this.scrollParallaxDelta;
    this.scrollParallaxDelta = 0;

    const backCtx = this.petalBackCanvas?.nativeElement.getContext('2d');
    if (backCtx) {
      this.drawPetalLayer(backCtx, this.backPetals, dt, motionScale, scrollImpulse * 36);
    }

    const frontCtx = this.petalFrontCanvas?.nativeElement.getContext('2d');
    if (frontCtx) {
      this.drawPetalLayer(frontCtx, this.frontPetals, dt, motionScale, scrollImpulse * 145);
    }

    this.petalRafId = window.requestAnimationFrame(this.renderPetals);
  };
}
