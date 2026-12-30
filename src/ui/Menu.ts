import type { Clothes, QualityLevel, Settings } from '../config/settings.ts';
import { setLanguage, t, type StringId } from '../config/strings.ts';
import { h } from './dom.ts';
import { canFullscreen, isFullscreen, shortcutsHeld } from './fullscreen.ts';
import { LOGO } from './logo.ts';

export interface MenuActions {
  begin(): void;
  resume(): void;
  leave(): void;
  erase(): Promise<void>;
  changed(s: Settings): void;
  fullscreen(on: boolean): void;
}

type Page = 'main' | 'settings' | 'erase';

/** Title screen, pause screen and settings: one panel, three pages. */
export class Menu {
  readonly root: HTMLElement;
  private readonly settings: Settings;
  private readonly actions: MenuActions;
  /** Fingers rather than keys. Shows the next time a page is drawn. */
  touch: boolean;
  /** There is one more key worth telling of. */
  power = false;
  cuts = false;
  private page: Page = 'main';
  private paused = false;
  private canResume = false;

  constructor(host: HTMLElement, settings: Settings, actions: MenuActions, touch: boolean) {
    this.settings = settings;
    this.actions = actions;
    this.touch = touch;
    this.root = h('div', { class: 'menu' });
    host.append(this.root);
    document.addEventListener('fullscreenchange', () => { if (this.visible) this.draw(); });
  }

  get visible(): boolean { return this.root.classList.contains('on'); }

  showTitle(canResume: boolean): void { this.paused = false; this.canResume = canResume; this.open(); }
  showPause(): void { this.paused = true; this.open(); }

  private open(): void {
    this.page = 'main';
    this.root.classList.toggle('paused', this.paused);
    this.root.classList.add('on');
    this.draw();
  }

  hide(): void { this.root.classList.remove('on'); }

  /** Escape: step back a page. Returns false when already on the first. */
  back(): boolean {
    if (this.page === 'main') return false;
    this.go('main');
    return true;
  }

  private go(p: Page): void { this.page = p; this.draw(); }

  private item(id: StringId, onclick: () => void, cls = ''): HTMLElement {
    return h('button', { class: `item ${cls}`, type: 'button', onclick }, t(id));
  }

  private draw(): void {
    const head = h('header', {});
    head.innerHTML = LOGO;
    const body = this.page === 'main' ? this.main() : this.page === 'settings' ? this.settingsPage() : this.erasePage();
    this.root.replaceChildren(head, body);
  }

  private main(): HTMLElement {
    const nav = h('nav', {});
    if (this.paused) nav.append(this.item('resume', () => this.actions.resume()), this.item('settings', () => this.go('settings')), this.item('leave', () => this.actions.leave()));
    else {
      if (this.canResume) nav.append(this.item('resume', () => this.actions.resume()));
      nav.append(this.item(this.canResume ? 'restart' : 'start', () => this.actions.begin()), this.item('settings', () => this.go('settings')));
    }
    if (canFullscreen()) nav.append(this.item(isFullscreen() ? 'leaveFullscreen' : 'fullscreen', () => this.actions.fullscreen(!isFullscreen())));
    const keys = t('keys').replace('{crouch}', shortcutsHeld() ? t('crouchKeys') : 'C');
    nav.append(h('p', { class: 'hint' }, this.touch ? (this.paused ? t('thumbs') : `${t('headphones')}. ${t('thumbs')}`) : this.paused ? (this.power ? `${keys} · ${t('powerKeys')}${this.cuts ? ` · ${t('cutKeys')}` : ''}` : keys) : `${t('headphones')}. ${keys}`));
    if (!this.paused) nav.append(h('p', { class: 'hint credits' }, t('credits')));
    return nav;
  }

  private settingsPage(): HTMLElement {
    const s = this.settings, page = h('div', { class: 'page' });
    const changed = (): void => this.actions.changed(s);
    const row = (id: StringId, control: HTMLElement): void => { page.append(h('label', { class: 'row' }, h('span', {}, t(id)), control)); };
    const choice = <T extends string>(id: StringId, options: [T, string][], value: T, set: (v: T) => void): void => {
      const group = h('div', { class: 'choice' });
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', t(id));
      for (const [v, label] of options) {
        const b = h('button', { type: 'button', class: v === value ? 'on' : '', onclick: () => { set(v); changed(); this.draw(); } }, label);
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(v === value));
        group.append(b);
      }
      page.append(h('div', { class: 'row' }, h('span', {}, t(id)), group));
    };
    const slider = (id: StringId, key: 'sensitivity' | 'headBob' | 'fieldOfView' | 'volume' | 'ambienceVolume' | 'effectsVolume' | 'stepsVolume' | 'voiceVolume', min: number, max: number, step: number, show: (v: number) => string): void => {
      const out = h('output', {}, show(s[key]));
      const input = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), oninput: () => { s[key] = Number(input.value); out.textContent = show(s[key]); changed(); } });
      input.value = String(s[key]);
      row(id, h('div', { class: 'slider' }, input, out));
    };
    const percent = (v: number): string => `${Math.round(v * 100)}%`;
    choice<QualityLevel>('graphics', [['low', t('low')], ['medium', t('medium')], ['high', t('high')]], s.quality, (v) => { s.quality = v; });
    choice<Clothes>('clothes', [['uniform', t('uniform')], ['trial', t('trial')]], s.clothes, (v) => { s.clothes = v; });
    slider('sensitivity', 'sensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2));
    choice('invertY', [['no', t('off')], ['yes', t('on')]], s.invertY ? 'yes' : 'no', (v) => { s.invertY = v === 'yes'; });
    slider('headBob', 'headBob', 0, 1, 0.05, percent);
    slider('fieldOfView', 'fieldOfView', 55, 95, 1, (v) => `${v}°`);
    for (const key of ['volume', 'ambienceVolume', 'effectsVolume', 'stepsVolume', 'voiceVolume'] as const) slider(key, key, 0, 1, 0.02, percent);
    for (const key of ['reduceMotion', 'reduceFlashes', 'calmVisuals'] as const) choice(key, [['no', t('off')], ['yes', t('on')]], s[key] ? 'yes' : 'no', (v) => { s[key] = v === 'yes'; });
    choice('subtitles', [['no', t('off')], ['yes', t('on')]], s.subtitles ? 'yes' : 'no', (v) => { s.subtitles = v === 'yes'; });
    choice('language', [['en', 'English'], ['es', 'Español']], s.language, (v) => { s.language = v; setLanguage(v); });
    if (canFullscreen()) choice('fullscreen', [['no', t('off')], ['yes', t('on')]], isFullscreen() ? 'yes' : 'no', (v) => this.actions.fullscreen(v === 'yes'));
    page.append(h('div', { class: 'foot' }, this.item('back', () => this.go('main')), this.paused ? null : this.item('erase', () => this.go('erase'), 'quiet')));
    return page;
  }

  private erasePage(): HTMLElement {
    return h('div', { class: 'page' }, h('p', {}, t('eraseSure')),
      h('div', { class: 'foot' }, this.item('eraseNo', () => this.go('settings')),
        this.item('eraseYes', () => { void this.actions.erase().then(() => { this.canResume = false; this.go('main'); }); }, 'danger')));
  }
}
