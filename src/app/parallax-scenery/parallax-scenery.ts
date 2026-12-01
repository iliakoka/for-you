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
  @ViewChild('scene1Fx') private scene1Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('scene2Fx') private scene2Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('scene3Fx') private scene3Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('bloomHalo') private bloomHalo?: ElementRef<HTMLDivElement>;
  @ViewChild('scene4Fx') private scene4Fx?: ElementRef<HTMLDivElement>;
  @ViewChild('sunsetClouds') private sunsetClouds?: ElementRef<HTMLDivElement>;
  @ViewChild('scrim1') private scrim1?: ElementRef<HTMLDivElement>;
  @ViewChild('scrim2') private scrim2?: ElementRef<HTMLDivElement>;
  @ViewChild('scrim3') private scrim3?: ElementRef<HTMLDivElement>;

  update(weights: SceneWeights, tiltX: number, tiltY: number): void {
    const ops = [weights.s1, weights.s2, weights.s3, weights.s4];
    const scenePos = weights.scenePos;

    // Parallax scroll drift + subtle 3D spatial tilt + rack-focus softness on transition
    this.envImgs?.forEach((imgRef, i) => {
      const el = imgRef.nativeElement;
      const delta = scenePos - i;
      const yShift = clamp(-delta * 26, -34, 34) - tiltY * 5;
      const xShift = -tiltX * 9;
      const zoom = 1.09 - ops[i] * 0.03;
      const blur = (1 - ops[i]) * 4.5;
      el.style.opacity = ops[i].toFixed(3);
      el.style.transform = `translate3d(${xShift.toFixed(1)}px, ${yShift.toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
      el.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : 'none';
    });

    this.ambientImgs?.forEach((imgRef, i) => {
      imgRef.nativeElement.style.opacity = ops[i].toFixed(3);
    });

    if (this.scene1Fx) this.scene1Fx.nativeElement.style.opacity = ops[0].toFixed(3);
    if (this.scene2Fx) this.scene2Fx.nativeElement.style.opacity = ops[1].toFixed(3);

    if (this.scene3Fx) this.scene3Fx.nativeElement.style.opacity = ops[2].toFixed(3);
    if (this.bloomHalo) {
      const d3 = scenePos - 2;
      const scale = 0.92 + ops[2] * 0.14;
      this.bloomHalo.nativeElement.style.transform = `translate3d(calc(-50% + ${(tiltX * -10).toFixed(1)}px), ${(-d3 * 18).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    }

    if (this.scene4Fx) this.scene4Fx.nativeElement.style.opacity = ops[3].toFixed(3);
    if (this.sunsetClouds) {
      const rem4 = 1 - ops[3];
      this.sunsetClouds.nativeElement.style.transform = `translate3d(${(-tiltX * 10).toFixed(1)}px, ${(rem4 * 24).toFixed(1)}px, 0)`;
    }

    if (this.scrim1) this.scrim1.nativeElement.style.opacity = ops[0].toFixed(3);
    if (this.scrim2) this.scrim2.nativeElement.style.opacity = ops[1].toFixed(3);
    if (this.scrim3) this.scrim3.nativeElement.style.opacity = ops[2].toFixed(3);
  }
}
