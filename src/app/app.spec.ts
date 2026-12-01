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

  it('should render all 4 scenes with grounded Scenes 1 & 2, floating Scenes 3 & 4, and Georgian copy', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const lines = compiled.querySelectorAll('.story-line');
    const images = compiled.querySelectorAll<HTMLImageElement>('.scene-illustration');

    expect(lines.length).toBe(4);
    expect(images.length).toBe(4);
    expect(scenes[0].integratedInBg).toBe(true);
    expect(scenes[1].integratedInBg).toBe(true);
    expect(scenes[2].integratedInBg).toBe(false);
    expect(scenes[3].integratedInBg).toBe(false);
    expect(scenes[3].text).toBe('');

    scenes.forEach((scene, idx) => {
      const renderedWords = Array.from(lines[idx].querySelectorAll('.story-word')).map((el) =>
        el.textContent?.trim()
      );
      expect(renderedWords).toEqual(scene.words);
      expect(images[idx].getAttribute('src')).toBe(`images/scene-${idx + 1}.png`);
    });

    expect(compiled.querySelector('app-parallax-scenery')).toBeTruthy();
    expect(compiled.querySelector('.fx-back')).toBeTruthy();
    expect(compiled.querySelector('.fx-front')).toBeTruthy();
    expect(compiled.querySelector('.scroll-cue-label')?.textContent?.trim()).toBe('ჩამოსქროლე');
  });
});
