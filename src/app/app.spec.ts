import { TestBed } from '@angular/core/testing';
import { App, scenes } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render all 4 scenes with relative paths, updated Georgian copy, and parallax layers', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const lines = compiled.querySelectorAll('.story-line');
    const images = compiled.querySelectorAll<HTMLImageElement>('.scene-illustration');

    expect(lines.length).toBe(4);
    expect(images.length).toBe(4);
    expect(scenes[3].text).toBe('');

    scenes.forEach((scene, idx) => {
      expect(lines[idx].textContent?.trim()).toBe(scene.text);
      expect(images[idx].getAttribute('src')).toBe(`images/scene-${idx + 1}.png`);
    });

    expect(compiled.querySelector('app-parallax-scenery')).toBeTruthy();
    expect(compiled.querySelector('.petal-back')).toBeTruthy();
    expect(compiled.querySelector('.petal-front')).toBeTruthy();
    expect(compiled.querySelector('.tea-steam')).toBeTruthy();
    expect(compiled.querySelector('.phone-waves')).toBeTruthy();
  });
});
