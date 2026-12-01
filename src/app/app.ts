import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ParallaxScenery } from './parallax-scenery/parallax-scenery';
import { LivingFxEngine, SceneWeights } from './living-fx';

export interface StoryScene {
  id: number;
  image: string;
  alt: string;
  text: string;
  words: string[];
  ink: string;
  textShadow: string;
  /** True when the character is rendered grounded inside the full-bleed scene backdrop */
  integratedInBg: boolean;
}

/**
 * Editable Welcome page text.
 */
export const welcome = {
  title: 'ნატა',
  subtitle: 'ვიფიქრე ამით ცოტა გახალისდებოდი',
};

/**
 * Editable Georgian story copy & relative scene image paths.
 * Keep image paths relative (no leading slash) for GitHub Pages subpath hosting.
 */
const RAW_SCENES = [
  {
    id: 1,
    image: 'images/scene-1.png',
    alt: 'Cozy bedroom scene sitting on the bed with blanket and warm tea',
    text: 'გაბრაზებულიც და სახლში ჩაკეტილიც ყველაზე საყვარელი ხარ — უბრალოდ მალე მინდა კარგად იყო',
    ink: '#321c2c',
    textShadow: '0 1px 12px rgba(255, 244, 246, 0.72)',
    integratedInBg: true,
  },
  {
    id: 2,
    image: 'images/scene-2.png',
    alt: 'Worried phone call while sitting at a minimalist home computer setup',
    text: 'შენი ხასიათის ოდნავ ცვლილებასაც კი ჩემზე დიდი გავლენა აქვს, იმიტომ რომ შენი განწყობა ჩემთვის ყველაზე მნიშვნელოვანია',
    ink: '#fff7f2',
    textShadow: '0 2px 14px rgba(10, 10, 16, 0.78)',
    integratedInBg: true,
  },
  {
    id: 3,
    image: 'images/scene-3.png',
    alt: 'Warm smile holding a bouquet of pink roses in a blooming garden',
    text: 'ყველაზე მეტად ის მიყვარს, თან ასეთი ჭკვიანი რომ ხარ და თან როცა იღიმი უბრალოდ ულამაზესი. ამიტომ მეტად გაიღიმე!',
    ink: '#3c1d30',
    textShadow: '0 1px 12px rgba(255, 246, 244, 0.74)',
    integratedInBg: false,
  },
  {
    id: 4,
    image: 'images/scene-4.png',
    alt: 'Holding hands at sunset over Tbilisi',
    text: '',
    ink: '#fff7f2',
    textShadow: 'none',
    integratedInBg: false,
  },
];

export const scenes: StoryScene[] = RAW_SCENES.map((s) => ({
  ...s,
  words: s.text ? s.text.split(' ') : [],
}));

// Index 0 = Welcome page, 1..4 = Story Scenes 1..4
const TOTAL_STEPS = scenes.length + 1;
const THEME_COLORS = ['#e5d8e9', '#47384d', '#1b1b22', '#f4cdd8', '#6a3b7c'];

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

@Component({
  selector: 'app-root',
  imports: [ParallaxScenery],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App implements AfterViewInit, OnDestroy {
  readonly welcome = welcome;
  readonly scenes = scenes;
  readonly railSteps = Array.from({ length: TOTAL_STEPS }, (_, i) => i);
  readonly scrollCueText = 'ჩამოსქროლე';

  @ViewChild('scenery') private scenery?: ParallaxScenery;
  @ViewChild('storyStage') private storyStage?: ElementRef<HTMLDivElement>;
  @ViewChild('welcomeLayer') private welcomeLayer?: ElementRef<HTMLElement>;
  @ViewChild('characterTilt') private characterTilt?: ElementRef<HTMLDivElement>;
  @ViewChild('groundShadow') private groundShadow?: ElementRef<HTMLDivElement>;
  @ViewChild('teaSteam') private teaSteam?: ElementRef<HTMLDivElement>;
  @ViewChild('phoneWaves') private phoneWaves?: ElementRef<HTMLDivElement>;
  @ViewChild('scrollCue') private scrollCue?: ElementRef<HTMLDivElement>;
  @ViewChild('progressRail') private progressRail?: ElementRef<HTMLDivElement>;
  @ViewChild('backCanvas') private backCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('frontCanvas') private frontCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChildren('sceneImg') private sceneImgs?: QueryList<ElementRef<HTMLImageElement>>;
  @ViewChildren('sceneText') private sceneTexts?: QueryList<ElementRef<HTMLParagraphElement>>;
  @ViewChildren('railDot') private railDots?: QueryList<ElementRef<HTMLSpanElement>>;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly ngZone = inject(NgZone);
  private readonly fx = new LivingFxEngine();

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsed = 0;
  private reducedMotion = false;
  private isDesktop = false;
  private maxScroll = 1;
  private lastThemeIdx = -1;
  private themeMetaEl: HTMLMetaElement | null = null;

  // Continuous position 0..4 (0 = Welcome, 1..4 = Scenes 1..4)
  private targetPos = 0;
  private smoothPos = 0;
  private lastSmoothPos = 0;

  private pointerTargetX = 0;
  private pointerTargetY = 0;
  private tiltX = 0;
  private tiltY = 0;
  private tapBounce = 0;
  private lastDragBurst = 0;

  private readonly onScroll = (): void => {
    const progress = clamp(window.scrollY / this.maxScroll, 0, 1);
    this.targetPos = progress * (TOTAL_STEPS - 1);
  };

  private readonly onResize = (): void => {
    this.measureViewport();
    if (this.backCanvas && this.frontCanvas) {
      this.fx.resize(this.backCanvas.nativeElement, this.frontCanvas.nativeElement);
    }
    this.onScroll();
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.pointerTargetX = clamp((e.clientX / w) * 2 - 1, -1, 1);
    this.pointerTargetY = clamp((e.clientY / h) * 2 - 1, -1, 1);

    if (e.buttons > 0) {
      const now = performance.now();
      if (now - this.lastDragBurst > 110) {
        this.lastDragBurst = now;
        this.fx.burstAt(e.clientX, e.clientY, Math.max(0, this.smoothPos - 1), true);
      }
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.pointerTargetX = clamp((e.clientX / w) * 2 - 1, -1, 1);
    this.pointerTargetY = clamp((e.clientY / h) * 2 - 1, -1, 1);

    const storyPos = this.smoothPos - 1;
    this.fx.burstAt(e.clientX, e.clientY, Math.max(0, storyPos), false);

    if (this.characterTilt && storyPos > 1.5) {
      const rect = this.characterTilt.nativeElement.getBoundingClientRect();
      const nearChar =
        e.clientX >= rect.left - 30 &&
        e.clientX <= rect.right + 30 &&
        e.clientY >= rect.top - 20 &&
        e.clientY <= rect.bottom + 20;
      if (nearChar) {
        this.tapBounce = 1;
        if (storyPos > 2.4) {
          this.fx.burstAt(
            rect.left + rect.width * 0.5,
            rect.top + rect.height * 0.54,
            storyPos,
            false
          );
        }
      }
    }
  };

  private readonly onPointerLeave = (): void => {
    this.pointerTargetX = 0;
    this.pointerTargetY = 0;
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

    this.ngZone.runOutsideAngular(() => {
      this.measureViewport();
      this.preloadImages();

      if (this.backCanvas && this.frontCanvas) {
        this.fx.init(
          this.backCanvas.nativeElement,
          this.frontCanvas.nativeElement,
          this.reducedMotion
        );
      }

      this.onScroll();
      this.smoothPos = this.targetPos;
      this.lastSmoothPos = this.targetPos;
      this.applySceneFrame(0.016, 0);

      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onResize, { passive: true });
      window.addEventListener('pointermove', this.onPointerMove, { passive: true });
      window.addEventListener('pointerdown', this.onPointerDown, { passive: true });
      window.addEventListener('pointerleave', this.onPointerLeave, { passive: true });

      this.lastFrameTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.tick);
    });
  }

  ngOnDestroy(): void {
    if (!this.isBrowser) {
      return;
    }

    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerleave', this.onPointerLeave);

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private measureViewport(): void {
    this.isDesktop = window.innerWidth >= 600;
    this.maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
  }

  private preloadImages(): void {
    const urls = [
      'images/bg-scene-1.jpg',
      'images/bg-scene-2.jpg',
      'images/bg-scene-3.jpg',
      'images/bg-scene-4.jpg',
      'images/scene-3.png',
      'images/scene-4.png',
    ];
    for (const url of urls) {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      img.decode?.().catch(() => {});
    }
  }

  private readonly tick = (now: number): void => {
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;
    this.elapsed += dt;

    const lerpRate = this.reducedMotion ? 1 : Math.min(1, dt * 14);
    this.smoothPos = lerp(this.smoothPos, this.targetPos, lerpRate);
    if (Math.abs(this.smoothPos - this.targetPos) < 0.0004) {
      this.smoothPos = this.targetPos;
    }

    const scrollImpulse = this.smoothPos - this.lastSmoothPos;
    this.lastSmoothPos = this.smoothPos;

    const idleX = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.45) * 0.18;
    const idleY = this.reducedMotion ? 0 : Math.cos(this.elapsed * 0.35) * 0.12;
    const tiltLerp = Math.min(1, dt * 4.5);
    this.tiltX = lerp(this.tiltX, this.pointerTargetX * 0.65 + idleX, tiltLerp);
    this.tiltY = lerp(this.tiltY, this.pointerTargetY * 0.45 + idleY, tiltLerp);

    if (this.tapBounce > 0.001) {
      this.tapBounce *= Math.pow(0.015, dt);
    } else {
      this.tapBounce = 0;
    }

    this.applySceneFrame(dt, scrollImpulse);
    this.rafId = window.requestAnimationFrame(this.tick);
  };

  private computeWeights(pos: number): SceneWeights {
    const w0 = 1 - smoothstep(0.12, 0.84, pos);
    const s1 = pos <= 1 ? smoothstep(0.14, 0.86, pos) : 1 - smoothstep(0.14, 0.86, pos - 1);
    const s2 = pos <= 2 ? smoothstep(0.14, 0.86, pos - 1) : 1 - smoothstep(0.14, 0.86, pos - 2);
    const s3 = pos <= 3 ? smoothstep(0.14, 0.86, pos - 2) : 1 - smoothstep(0.14, 0.86, pos - 3);
    const s4 = smoothstep(0.14, 0.86, pos - 3);
    // storyPos maps Scene 1 -> 0, Scene 2 -> 1, Scene 3 -> 2, Scene 4 -> 3
    return { w0, s1, s2, s3, s4, scenePos: pos - 1 };
  }

  private applySceneFrame(dt: number, scrollImpulse: number): void {
    const pos = this.smoothPos;
    const weights = this.computeWeights(pos);

    const activeIdx = Math.round(pos);
    if (this.themeMetaEl && activeIdx !== this.lastThemeIdx) {
      this.lastThemeIdx = activeIdx;
      this.themeMetaEl.content = THEME_COLORS[activeIdx] ?? THEME_COLORS[0];
    }

    this.scenery?.update(weights, this.tiltX, this.tiltY, this.isDesktop);
    this.updateWelcome(weights.w0);
    this.updateCharacters(weights);
    this.updateStoryTexts(weights.scenePos);
    this.updateIndicators(pos, weights.s4);

    if (this.storyStage) {
      this.storyStage.nativeElement.style.setProperty('--finale', weights.s4.toFixed(4));
    }

    this.fx.render(dt, weights, scrollImpulse, this.tiltX, this.tiltY);
  }

  private updateWelcome(w0: number): void {
    if (!this.welcomeLayer) return;
    const el = this.welcomeLayer.nativeElement;
    const hidden = w0 <= 0.004;
    el.style.visibility = hidden ? 'hidden' : 'visible';
    el.setAttribute('aria-hidden', hidden ? 'true' : 'false');
    if (hidden) {
      el.style.opacity = '0';
      return;
    }

    const shiftY = -(1 - w0) * 28;
    const scale = 0.96 + 0.04 * w0;
    el.style.opacity = w0.toFixed(3);
    el.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  }

  private updateCharacters(w: SceneWeights): void {
    const ops = [w.s1, w.s2, w.s3, w.s4];
    const hasChar = w.s3 + w.s4 > 0.004;

    if (this.characterTilt) {
      const el = this.characterTilt.nativeElement;
      el.style.visibility = hasChar ? 'visible' : 'hidden';
      if (hasChar) {
        const bounceScale = 1 + Math.sin(this.tapBounce * Math.PI) * 0.045;
        const cx = this.tiltX * 5;
        const cy = this.tiltY * 3;
        el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${bounceScale.toFixed(4)})`;
      }
    }

    this.sceneImgs?.forEach((imgRef, i) => {
      const scene = this.scenes[i];
      const el = imgRef.nativeElement;
      if (scene?.integratedInBg) {
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        return;
      }

      const op = ops[i];
      const hidden = op <= 0.004;
      el.style.visibility = hidden ? 'hidden' : 'visible';
      el.style.willChange = !hidden && op < 0.996 ? 'transform, opacity' : 'auto';
      if (hidden) return;

      const delta = w.scenePos - i;
      const driftY = clamp(-delta * 16, -20, 20);
      const scale = 0.94 + 0.06 * op;
      el.style.opacity = op.toFixed(3);
      el.style.transform = `translate3d(0, ${driftY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    });

    if (this.groundShadow) {
      const gsEl = this.groundShadow.nativeElement;
      const gsOp = clamp(w.s3 + w.s4, 0, 1);
      gsEl.style.visibility = gsOp <= 0.004 ? 'hidden' : 'visible';
      if (gsOp > 0.004) gsEl.style.opacity = gsOp.toFixed(3);
    }

    const bgX = -this.tiltX * 7;
    if (this.teaSteam) {
      const el = this.teaSteam.nativeElement;
      const op = w.s1 * w.s1;
      el.style.visibility = op <= 0.004 ? 'hidden' : 'visible';
      if (op > 0.004) {
        const bgY1 = clamp(-w.scenePos * 24, -32, 32) - this.tiltY * 4;
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(calc(-50% + ${bgX.toFixed(1)}px), ${bgY1.toFixed(1)}px, 0)`;
      }
    }
    if (this.phoneWaves) {
      const el = this.phoneWaves.nativeElement;
      const op = w.s2 * w.s2;
      el.style.visibility = op <= 0.004 ? 'hidden' : 'visible';
      if (op > 0.004) {
        const bgY2 = clamp(-(w.scenePos - 1) * 24, -32, 32) - this.tiltY * 4;
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(${bgX.toFixed(1)}px, ${bgY2.toFixed(1)}px, 0)`;
      }
    }
  }

  private updateStoryTexts(storyPos: number): void {
    this.sceneTexts?.forEach((textRef, i) => {
      const scene = this.scenes[i];
      const el = textRef.nativeElement;
      if (!scene || scene.words.length === 0) {
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        el.setAttribute('aria-hidden', 'true');
        return;
      }

      const delta = storyPos - i;
      const dist = Math.abs(delta);
      const lineVis = 1 - smoothstep(0.18, 0.56, dist);
      const hidden = lineVis <= 0.004;

      el.style.visibility = hidden ? 'hidden' : 'visible';
      el.setAttribute('aria-hidden', lineVis < 0.25 ? 'true' : 'false');
      if (hidden) {
        el.style.opacity = '0';
        return;
      }

      el.style.opacity = lineVis.toFixed(3);
      el.style.color = scene.ink;
      el.style.textShadow = scene.textShadow;

      const wordEls = el.children;
      const total = wordEls.length;
      for (let w = 0; w < total; w++) {
        const span = wordEls[w] as HTMLElement;
        const stagger = total > 1 ? (w / (total - 1)) * 0.22 : 0;
        const wordVis = clamp((lineVis - stagger) / (1 - stagger * 0.85), 0, 1);
        const shiftY = delta < 0 ? (1 - wordVis) * 14 : -(1 - wordVis) * 10;
        const sc = 0.96 + 0.04 * wordVis;
        span.style.opacity = wordVis.toFixed(3);
        span.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
      }
    });
  }

  private updateIndicators(pos: number, finaleMix: number): void {
    if (this.scrollCue) {
      const fade = 1 - smoothstep(0.015, 0.16, pos);
      const el = this.scrollCue.nativeElement;
      el.style.visibility = fade <= 0.004 ? 'hidden' : 'visible';
      if (fade > 0.004) {
        el.style.opacity = fade.toFixed(3);
        el.style.setProperty('--cue-y', `${((1 - fade) * 10).toFixed(1)}px`);
      }
    }

    if (this.progressRail) {
      this.progressRail.nativeElement.style.opacity = (1 - finaleMix * 0.72).toFixed(3);
    }

    this.railDots?.forEach((dotRef, i) => {
      const active = 1 - clamp(Math.abs(pos - i), 0, 1);
      const dot = dotRef.nativeElement;
      dot.style.transform = `scale(${(0.85 + active * 0.55).toFixed(2)})`;
      dot.style.opacity = (0.32 + active * 0.68).toFixed(3);
    });
  }
}
