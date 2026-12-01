import { TestBed } from '@angular/core/testing';
import { App, scenes, welcome } from './app';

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

  it('should render the welcome page followed by all 4 scenes and Georgian copy', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.welcome-title')?.textContent?.trim()).toBe(welcome.title);
    expect(compiled.querySelector('.welcome-subtitle')?.textContent?.trim()).toBe(welcome.subtitle);
    expect(compiled.querySelector('.scroll-cue-label')?.textContent?.trim()).toBe('ჩამოსქროლე');

    const lines = compiled.querySelectorAll('.story-line');
    const images = compiled.querySelectorAll<HTMLImageElement>('.scene-illustration');

    expect(lines.length).toBe(4);
    expect(images.length).toBe(4);
    expect(scenes[3].text).toBe('');

    scenes.forEach((scene, idx) => {
      const renderedWords = Array.from(lines[idx].querySelectorAll('.story-word')).map((el) =>
        el.textContent?.trim()
      );
      expect(renderedWords).toEqual(scene.words);
      expect(images[idx].getAttribute('src')).toBe(`images/scene-${idx + 1}.png`);
    });
  });
});
