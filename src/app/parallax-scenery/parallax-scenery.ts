import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';
import { SceneWeights } from '../living-fx';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function setLayerState(el: HTMLElement, op: number, transitioning: boolean): void {
  const hidden = op <= 0.004;
  el.style.visibility = hidden ? 'hidden' : 'visible';
  if (!hidden) {
    el.style.opacity = op.toFixed(3);
  }
  el.style.willChange = transitioning ? 'transform, opacity' : 'auto';
}

@Component({
  selector: 'app-parallax-scenery',
  standalone: true,
  templateUrl: './parallax-scenery.html',
  styleUrl: './parallax-scenery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParallaxScenery {
  readonly bgImages = [
    'images/bg-scene-1.jpg',
    'images/bg-scene-2.jpg',
    'images/bg-scene-3.jpg',
    'images/bg-scene-4.jpg',
  ];

  @ViewChildren('ambientImg') private ambientImgs?: QueryList<ElementRef<HTMLImageElement>>;
  @ViewChildren('envImg') private envImgs?: QueryList<ElementRef<HTMLImageElement>>;
  @ViewChild('welcomeBg') private welcomeBg?: ElementRef<HTMLDivElement>;
  @ViewChild('scene1Fx') private scene1Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('scene2Fx') private scene2Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('scene3Fx') private scene3Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('bloomHalo') private bloomHalo?: ElementRef<HTMLDivElement>;
  @ViewChild('scene4Fx') private scene4Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('sunsetClouds') private sunsetClouds?: ElementRef<HTMLDivElement>;
  @ViewChild('scrim1') private scrim1?: ElementRef<HTMLDivElement>;
  @ViewChild('scrim2') private scrim2?: ElementRef<HTMLDivElement>;
  @ViewChild('scrim3') private scrim3?: ElementRef<HTMLDivElement>;

  update(weights: SceneWeights, tiltX: number, tiltY: number, isDesktop: boolean): void {
    const ops = [weights.s1, weights.s2, weights.s3, weights.s4];
    const scenePos = weights.scenePos;

    if (this.welcomeBg) {
      setLayerState(this.welcomeBg.nativeElement, weights.w0, weights.w0 > 0.004 && weights.w0 < 0.996);
    }

    // Pure GPU opacity + translate3d/scale (ZERO animated filter: blur!)
    this.envImgs?.forEach((imgRef, i) => {
      const el = imgRef.nativeElement;
      const op = ops[i];
      const transitioning = op > 0.004 && op < 0.996;
      setLayerState(el, op, transitioning);
      if (op <= 0.004) return;

      const delta = scenePos - i;
      const yShift = clamp(-delta * 24, -32, 32) - tiltY * 4;
      const xShift = -tiltX * 7;
      const zoom = 1.07 - op * 0.02;
      el.style.transform = `translate3d(${xShift.toFixed(1)}px, ${yShift.toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
    });

    // Only update ambient desktop backdrop on screens >= 600px
    if (isDesktop) {
      this.ambientImgs?.forEach((imgRef, i) => {
        const el = imgRef.nativeElement;
        const op = ops[i];
        el.style.visibility = op <= 0.004 ? 'hidden' : 'visible';
        if (op > 0.004) el.style.opacity = op.toFixed(3);
      });
    }

    if (this.scene1Fx) setLayerState(this.scene1Fx.nativeElement, ops[0], false);
    if (this.scene2Fx) setLayerState(this.scene2Fx.nativeElement, ops[1], false);

    if (this.scene3Fx) {
      setLayerState(this.scene3Fx.nativeElement, ops[2], false);
      if (ops[2] > 0.004 && this.bloomHalo) {
        const d3 = scenePos - 2;
        const scale = 0.92 + ops[2] * 0.12;
        this.bloomHalo.nativeElement.style.transform =
          `translate3d(calc(-50% + ${(tiltX * -8).toFixed(1)}px), ${(-d3 * 16).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }
    }

    if (this.scene4Fx) {
      setLayerState(this.scene4Fx.nativeElement, ops[3], false);
      if (ops[3] > 0.004 && this.sunsetClouds) {
        const rem4 = 1 - ops[3];
        this.sunsetClouds.nativeElement.style.transform =
          `translate3d(${(-tiltX * 8).toFixed(1)}px, ${(rem4 * 22).toFixed(1)}px, 0)`;
      }
    }

    if (this.scrim1) setLayerState(this.scrim1.nativeElement, ops[0], false);
    if (this.scrim2) setLayerState(this.scrim2.nativeElement, ops[1], false);
    if (this.scrim3) setLayerState(this.scrim3.nativeElement, ops[2], false);
  }
}
