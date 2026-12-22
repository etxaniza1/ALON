import { LETTER_LINES, t, type StringId } from '../config/strings.ts';
import { h } from './dom.ts';

/** What is drawn over the game while playing: almost nothing. */
export class Hud {
  private readonly dot: HTMLElement;
  private readonly verb: HTMLElement;
  private readonly lids: HTMLElement;
  private readonly fade: HTMLElement;
  private readonly letter: HTMLElement;
  private label: StringId | null = null;
  private open = 1;

  private readonly touch: boolean;

  constructor(host: HTMLElement, touch: boolean) {
    this.touch = touch;
    this.dot = h('div', { class: 'dot' });
    this.verb = h('div', { class: 'verb' });
    this.lids = h('div', { class: 'lids' }, h('i', {}), h('i', {}));
    this.fade = h('div', { class: 'fade' });
    this.letter = h('div', { class: 'letter' }, h('div', { class: 'sheet' }, ...LETTER_LINES.map((l) => h('p', {}, l))));
    host.append(this.dot, this.verb, this.lids, this.fade, this.letter);
  }

  /** Name the thing being looked at. Touch players get a button instead of this. */
  setFocus(label: StringId | null): void {
    if (label === this.label) return;
    this.label = label;
    this.dot.classList.toggle('on', label !== null);
    this.verb.classList.toggle('on', label !== null && !this.touch);
    if (label && !this.touch) this.verb.replaceChildren(h('kbd', {}, 'E'), t(label));
  }

  setVisible(v: boolean): void { this.dot.classList.toggle('live', v); if (!v) this.setFocus(null); }

  /** 0 shut, 1 fully open. */
  setEyelids(v: number): void {
    if (v === this.open) return;
    this.open = v;
    this.lids.style.setProperty('--open', String(v));
    this.lids.classList.toggle('on', v < 1);
  }

  setFade(v: number, seconds: number): void {
    this.fade.style.transitionDuration = `${seconds}s`;
    this.fade.style.opacity = String(v);
  }

  showLetter(v: boolean): void { this.letter.classList.toggle('on', v); }
}
