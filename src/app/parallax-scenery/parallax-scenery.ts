import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
} from '@angular/core';

interface BokehOrb {
  left: string;
  top: string;
  size: number;
  color: string;
  opacity: number;
  duration: string;
  delay: string;
  layer: 'far' | 'near';
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  delay: string;
  duration: string;
  opacity: number;
}

interface CityLight {
  cx: number;
  cy: number;
  r: number;
  delay: string;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

@Component({
  selector: 'app-parallax-scenery',
  standalone: true,
  templateUrl: './parallax-scenery.html',
  styleUrl: './parallax-scenery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParallaxScenery {
  @ViewChild('scene1Layer') private scene1Layer?: ElementRef<HTMLDivElement>;
  @ViewChild('windowGroup') private windowGroup?: ElementRef<HTMLDivElement>;
  @ViewChild('scene2Layer') private scene2Layer?: ElementRef<HTMLDivElement>;
  @ViewChild('bokehFar') private bokehFar?: ElementRef<HTMLDivElement>;
  @ViewChild('bokehNear') private bokehNear?: ElementRef<HTMLDivElement>;
  @ViewChild('scene3Layer') private scene3Layer?: ElementRef<HTMLDivElement>;
  @ViewChild('bloomHalo') private bloomHalo?: ElementRef<HTMLDivElement>;
  @ViewChild('scene4Layer') private scene4Layer?: ElementRef<HTMLDivElement>;
  @ViewChild('sunsetClouds') private sunsetClouds?: ElementRef<HTMLDivElement>;
  @ViewChild('sunsetSun') private sunsetSun?: ElementRef<HTMLDivElement>;
  @ViewChild('skylineFar') private skylineFar?: ElementRef<HTMLDivElement>;
  @ViewChild('skylineNear') private skylineNear?: ElementRef<HTMLDivElement>;

  readonly rainDrops: RainDrop[] = [
    { x: 38, y: 18, len: 34, delay: '0s', duration: '2.6s', opacity: 0.45 },
    { x: 64, y: 46, len: 28, delay: '-0.9s', duration: '2.3s', opacity: 0.35 },
    { x: 92, y: 10, len: 40, delay: '-1.5s', duration: '2.9s', opacity: 0.48 },
    { x: 118, y: 58, len: 30, delay: '-0.4s', duration: '2.4s', opacity: 0.36 },
    { x: 146, y: 24, len: 36, delay: '-1.9s', duration: '2.7s', opacity: 0.44 },
    { x: 174, y: 40, len: 26, delay: '-0.7s', duration: '2.2s', opacity: 0.34 },
    { x: 202, y: 16, len: 38, delay: '-1.2s', duration: '2.8s', opacity: 0.46 },
    { x: 226, y: 52, len: 30, delay: '-2.1s', duration: '2.5s', opacity: 0.38 },
    { x: 52, y: 98, len: 32, delay: '-1.3s', duration: '2.6s', opacity: 0.34 },
    { x: 108, y: 116, len: 36, delay: '-0.2s', duration: '2.9s', opacity: 0.4 },
    { x: 162, y: 94, len: 28, delay: '-1.7s', duration: '2.4s', opacity: 0.32 },
    { x: 214, y: 110, len: 34, delay: '-0.6s', duration: '2.7s', opacity: 0.38 },
  ];

  readonly farBokeh: BokehOrb[] = [
    { left: '10%', top: '14%', size: 78, color: 'rgba(255, 214, 170, 0.44)', opacity: 0.85, duration: '8.5s', delay: '0s', layer: 'far' },
    { left: '78%', top: '12%', size: 96, color: 'rgba(232, 162, 198, 0.4)', opacity: 0.8, duration: '9.6s', delay: '-2.1s', layer: 'far' },
    { left: '24%', top: '38%', size: 64, color: 'rgba(182, 152, 214, 0.36)', opacity: 0.78, duration: '7.8s', delay: '-1.4s', layer: 'far' },
    { left: '84%', top: '42%', size: 74, color: 'rgba(255, 206, 178, 0.42)', opacity: 0.82, duration: '8.9s', delay: '-3.5s', layer: 'far' },
    { left: '14%', top: '66%', size: 88, color: 'rgba(246, 178, 206, 0.38)', opacity: 0.75, duration: '10.2s', delay: '-4.2s', layer: 'far' },
    { left: '68%', top: '68%', size: 68, color: 'rgba(255, 224, 186, 0.38)', opacity: 0.76, duration: '8.2s', delay: '-0.8s', layer: 'far' },
  ];

  readonly nearBokeh: BokehOrb[] = [
    { left: '6%', top: '26%', size: 42, color: 'rgba(255, 232, 196, 0.62)', opacity: 0.9, duration: '6.8s', delay: '-1.1s', layer: 'near' },
    { left: '62%', top: '20%', size: 36, color: 'rgba(255, 196, 214, 0.56)', opacity: 0.85, duration: '7.4s', delay: '-2.6s', layer: 'near' },
    { left: '88%', top: '28%', size: 48, color: 'rgba(255, 220, 174, 0.55)', opacity: 0.88, duration: '6.5s', delay: '-0.5s', layer: 'near' },
    { left: '34%', top: '16%', size: 30, color: 'rgba(255, 240, 214, 0.62)', opacity: 0.82, duration: '7.9s', delay: '-3.1s', layer: 'near' },
    { left: '76%', top: '56%', size: 40, color: 'rgba(244, 172, 204, 0.52)', opacity: 0.84, duration: '7.1s', delay: '-1.9s', layer: 'near' },
    { left: '22%', top: '54%', size: 34, color: 'rgba(255, 226, 186, 0.56)', opacity: 0.82, duration: '6.9s', delay: '-2.3s', layer: 'near' },
    { left: '48%', top: '76%', size: 44, color: 'rgba(255, 204, 218, 0.48)', opacity: 0.78, duration: '8.1s', delay: '-0.9s', layer: 'near' },
  ];

  readonly cityLights: CityLight[] = [
    { cx: 145, cy: 256, r: 1.5, delay: '0s' },
    { cx: 192, cy: 252, r: 1.3, delay: '-1.1s' },
    { cx: 248, cy: 248, r: 1.6, delay: '-0.5s' },
    { cx: 312, cy: 244, r: 1.4, delay: '-2.0s' },
    { cx: 368, cy: 247, r: 1.5, delay: '-0.8s' },
    { cx: 430, cy: 243, r: 1.7, delay: '-1.6s' },
    { cx: 488, cy: 249, r: 1.4, delay: '-0.3s' },
    { cx: 562, cy: 244, r: 1.5, delay: '-2.3s' },
    { cx: 628, cy: 251, r: 1.3, delay: '-1.2s' },
    { cx: 705, cy: 247, r: 1.6, delay: '-0.7s' },
    { cx: 768, cy: 243, r: 1.4, delay: '-1.9s' },
    { cx: 834, cy: 249, r: 1.5, delay: '-0.4s' },
    { cx: 902, cy: 253, r: 1.3, delay: '-1.5s' },
    { cx: 974, cy: 250, r: 1.6, delay: '-2.1s' },
    { cx: 1042, cy: 255, r: 1.4, delay: '-0.9s' },
  ];

  update(scenePos: number): void {
    // Scene 1: Cozy indoor window + rain + warm lamp glow
    const s1Op = 1 - smoothstep(0.18, 0.88, scenePos);
    if (this.scene1Layer) {
      this.scene1Layer.nativeElement.style.opacity = s1Op.toFixed(3);
    }
    if (this.windowGroup) {
      const y1 = -scenePos * 28;
      this.windowGroup.nativeElement.style.transform = `translate3d(0, ${y1.toFixed(1)}px, 0)`;
    }

    // Scene 2: Night city bokeh at 2 parallax speeds
    const s2In = smoothstep(0.22, 0.88, scenePos);
    const s2Out = 1 - smoothstep(1.18, 1.88, scenePos);
    const s2Op = s2In * s2Out;
    if (this.scene2Layer) {
      this.scene2Layer.nativeElement.style.opacity = s2Op.toFixed(3);
    }
    const d2 = scenePos - 1;
    if (this.bokehFar) {
      this.bokehFar.nativeElement.style.transform = `translate3d(0, ${(-d2 * 24).toFixed(1)}px, 0)`;
    }
    if (this.bokehNear) {
      this.bokehNear.nativeElement.style.transform = `translate3d(0, ${(-d2 * 56).toFixed(1)}px, 0)`;
    }

    // Scene 3: Blooming rose-ivory halo behind her
    const s3In = smoothstep(1.22, 1.88, scenePos);
    const s3Out = 1 - smoothstep(2.18, 2.86, scenePos);
    const s3Op = s3In * s3Out;
    if (this.scene3Layer) {
      this.scene3Layer.nativeElement.style.opacity = s3Op.toFixed(3);
    }
    if (this.bloomHalo) {
      const d3 = scenePos - 2;
      const haloScale = 0.9 + s3Op * 0.14;
      this.bloomHalo.nativeElement.style.transform = `translate3d(0, ${(-d3 * 20).toFixed(1)}px, 0) scale(${haloScale.toFixed(3)})`;
    }

    // Scene 4: GTA 6 Sunset, glowing low sun, pastel clouds & Tbilisi Mtatsminda skyline
    const s4Op = smoothstep(2.12, 2.92, scenePos);
    if (this.scene4Layer) {
      this.scene4Layer.nativeElement.style.opacity = s4Op.toFixed(3);
    }
    const rem4 = 1 - s4Op;
    if (this.sunsetClouds) {
      this.sunsetClouds.nativeElement.style.transform = `translate3d(0, ${(rem4 * 26).toFixed(1)}px, 0)`;
    }
    if (this.sunsetSun) {
      const sunScale = 0.88 + s4Op * 0.12;
      this.sunsetSun.nativeElement.style.transform = `translate3d(-50%, ${(rem4 * 46).toFixed(1)}px, 0) scale(${sunScale.toFixed(3)})`;
    }
    if (this.skylineFar) {
      this.skylineFar.nativeElement.style.transform = `translate3d(0, ${(rem4 * 34).toFixed(1)}px, 0)`;
    }
    if (this.skylineNear) {
      this.skylineNear.nativeElement.style.transform = `translate3d(0, ${(rem4 * 62).toFixed(1)}px, 0)`;
    }
  }
}
