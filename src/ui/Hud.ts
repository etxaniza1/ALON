import { LIFE } from '../config/life.ts';
import { t, type StringId } from '../config/strings.ts';
import type { ToolId } from '../tools/catalogue.ts';
import { h } from './dom.ts';
import { KEY_ICON, JOKER_ICON, MOUSE_ICON, TOOL_ICONS } from './toolIcons.ts';

/** What is drawn over the game while playing: almost nothing. */
export class Hud {
  private readonly dot: HTMLElement;
  private readonly verb: HTMLElement;
  private readonly lids: HTMLElement;
  private readonly fade: HTMLElement;
  private readonly letter: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly picture: HTMLCanvasElement;
  private readonly glass: HTMLElement;
  private readonly bag: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly words: HTMLElement;
  private readonly life: HTMLElement;
  private readonly asked: HTMLElement;
  private left: number | null = null;
  private notice: HTMLElement | null = null;
  private readonly host: HTMLElement;
  private bagTimer = 0;
  private label: StringId | null = null;
  private open = 1;

  private touch: boolean;

  constructor(host: HTMLElement, touch: boolean) {
    this.touch = touch;
    this.host = host;
    this.dot = h('div', { class: 'dot' });
    this.verb = h('div', { class: 'verb' });
    this.lids = h('div', { class: 'lids' }, h('i', {}), h('i', {}));
    this.fade = h('div', { class: 'fade' });
    this.sheet = h('div', { class: 'sheet' });
    this.picture = document.createElement('canvas');
    this.picture.className = 'picture';
    this.letter = h('div', { class: 'letter' }, this.sheet, this.picture);
    this.glass = h('div', { class: 'glass' });
    this.bag = h('div', { class: 'bag' });
    this.flash = h('div', { class: 'flash' });
    this.words = h('div', { class: 'caption' });
    this.life = h('div', { class: 'life' }, ...Array.from({ length: LIFE.cards }, () => h('i', {}, h('b', {}))));
    for (const b of this.life.querySelectorAll('b')) b.innerHTML = JOKER_ICON;
    this.asked = h('div', { class: 'asked' });
    this.asked.innerHTML = MOUSE_ICON;
    host.append(this.asked, this.life, this.words, this.glass, this.flash, this.bag, this.dot, this.verb, this.lids, this.fade, this.letter);
  }

  /** Name the thing being looked at. Touch players get a button instead of this. */
  setFocus(label: StringId | null): void {
    if (label === this.label) return;
    this.label = label;
    this.dot.classList.toggle('on', label !== null);
    this.verb.classList.toggle('on', label !== null && !this.touch);
    if (label && !this.touch) this.verb.replaceChildren(h('kbd', {}, 'E'), t(label));
  }

  setTouch(on: boolean): void {
    const label = this.label;
    this.touch = on;
    this.label = null;
    this.verb.classList.remove('on');
    this.setFocus(label);
  }

  /** What is carried, shown for a moment after it changes. */
  showBag(owned: readonly ToolId[], held: ToolId | null, key: boolean, power = false): void {
    this.bag.innerHTML = owned.map((id) => `<i class="${id === held ? 'on' : ''}">${TOOL_ICONS[id]}</i>`).join('') + (power ? `<i class="${held ? '' : 'on'}">${JOKER_ICON}</i>` : '') + (key ? `<i>${KEY_ICON}</i>` : '');
    this.bag.classList.add('on');
    clearTimeout(this.bagTimer);
    this.bagTimer = window.setTimeout(() => this.bag.classList.remove('on'), 2200);
  }

  /** How much they can still take, in cards that burn down from the top, or null while there is nothing to fear. */
  setLife(v: number | null): void {
    if (v === this.left) return;
    const lost = v !== null && v < (this.left ?? 1);
    this.left = v;
    this.life.classList.toggle('on', v !== null);
    if (v === null) return;
    this.life.classList.toggle('low', v <= LIFE.low);
    // From the last one to the first.
    this.life.querySelectorAll('i').forEach((card, i) => { const f = Math.min(1, Math.max(0, v * LIFE.cards - i)); card.style.setProperty('--left', f.toFixed(3)); card.classList.toggle('burning', f > 0 && f < 1); });
    if (!lost) return;
    this.life.classList.remove('hit');
    void this.life.offsetWidth;
    this.life.classList.add('hit');
  }

  /** What is being said, or null for nothing. */
  setCaption(id: StringId | null, him = false): void {
    if (id) { this.words.textContent = t(id); this.words.classList.toggle('him', him); }
    this.words.classList.toggle('on', id !== null);
  }

  /** Which side of the mouse there is to press, with nothing said about what for. */
  setAsked(what: 'raise' | 'cut' | null): void {
    this.asked.classList.toggle('on', what !== null);
    if (what) this.asked.classList.toggle('right', what === 'cut');
  }

  /** The bulb of the camera. */
  showFlash(): void {
    this.flash.classList.remove('on');
    void this.flash.offsetWidth;
    this.flash.classList.add('on');
  }

  setVisible(v: boolean): void { this.life.classList.toggle('live', v); if (!v) this.bag.classList.remove('on'); this.dot.classList.toggle('live', v); if (!v) this.setFocus(null); }

  /** 0 shut, 1 fully open. */
  setEyelids(v: number): void {
    if (v === this.open) return;
    this.open = v;
    this.lids.style.setProperty('--open', String(v));
    this.lids.classList.toggle('on', v < 1);
  }

  /** Something they have to know before the game can go on, over everything. */
  setNotice(text: string | null): void {
    this.notice?.remove();
    this.notice = text === null ? null : h('div', { class: 'loading' }, h('p', {}, text));
    if (this.notice) this.host.append(this.notice);
  }

  setFade(v: number, seconds: number): void {
    this.fade.style.transitionDuration = `${seconds}s`;
    this.fade.style.opacity = String(v);
  }

  /** A sheet of paper with these lines on it, held up to read. */
  showLetter(lines: readonly string[]): void {
    this.sheet.replaceChildren(...lines.map((l) => h('p', {}, l)));
    this.letter.classList.remove('photo');
    this.letter.classList.add('on');
  }

  /** `bare`: a thing with a shape of its own, and not a sheet. */
  showPicture(source: HTMLCanvasElement, bare = false): void {
    this.picture.width = source.width;
    this.picture.height = source.height;
    this.picture.getContext('2d')?.drawImage(source, 0, 0);
    this.letter.classList.toggle('bare', bare);
    this.letter.classList.add('photo', 'on');
  }

  putDown(): void { this.letter.classList.remove('on'); }

  /** Two round windows with nothing outside them. */
  setGlass(on: boolean): void { this.glass.classList.toggle('on', on); }
}
