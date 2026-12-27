import { CONFIG } from '../config/gameConfig.ts';
import { JOKER_ICON, TOOL_ICONS } from '../ui/toolIcons.ts';
import type { ToolId } from '../tools/catalogue.ts';
import type { InputState } from './InputState.ts';

const el = (cls: string, parent: HTMLElement): HTMLElement => {
  const e = document.createElement('div');
  e.className = cls;
  parent.append(e);
  return e;
};

const ICONS = {
  jump: '<path d="M12 19V6M6 11.5 12 5l6 6.5"/>',
  crouch: '<path d="M12 5v13M6 12.5 12 19l6-6.5"/>',
  swap: '<path d="M6 9h11l-3-3M18 15H7l3 3"/>',
  act: '<circle cx="12" cy="12" r="4.5"/>',
  pause: '<path d="M9 6v12M15 6v12"/>',
};
const icon = (k: keyof typeof ICONS): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;

/**
 * Left half: a stick, always in sight, that goes to wherever the thumb lands; pushed past its rim, it runs.
 * Right half: look. Buttons: jump, crouch, pause, what is carried, and one that only exists when there is something to do.
 */
export class TouchControls {
  readonly root: HTMLElement;
  private readonly input: InputState;
  private readonly base: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly act: HTMLButtonElement;
  private readonly crouchButton: HTMLButtonElement;
  private readonly tool: HTMLButtonElement;
  private readonly bag: HTMLButtonElement;
  private stick: { id: number; x: number; y: number } | null = null;
  private enabled = true;
  private shown = false;
  private scale = 1;
  private look: { id: number; x: number; y: number } | null = null;

  constructor(host: HTMLElement, input: InputState, onPause: () => void) {
    this.input = input;
    this.root = el('touch', host);
    const area = el('touch-area', this.root);
    this.base = el('stick', this.root);
    this.knob = el('stick-knob', this.base);
    const button = (cls: string, html: string, label: string, press: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.className = `touch-button ${cls}`;
      b.innerHTML = html;
      b.setAttribute('aria-label', label);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); input.pressAny(); press(); });
      this.root.append(b);
      return b;
    };
    button('jump', icon('jump'), 'Jump', () => input.pressJump());
    this.crouchButton = button('crouch', icon('crouch'), 'Crouch', () => {
      input.crouch = !input.crouch;
      this.crouchButton.classList.toggle('on', input.crouch);
    });
    button('pause', icon('pause'), 'Pause', onPause);
    this.act = button('act', '', 'Interact', () => input.pressInteract());
    this.tool = button('tool', '', 'Use', () => input.pressUse());
    button('power', JOKER_ICON, 'Hand', () => input.pressPower());
    this.bag = button('swap', icon('swap'), 'Change', () => input.cycle(1));
    this.setAction(null);

    area.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.pressAny();
      area.setPointerCapture(e.pointerId);
      if (e.clientX < window.innerWidth * 0.45 && !this.stick) {
        this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
        this.base.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        this.base.classList.add('on');
        this.moveStick(e.clientX, e.clientY);
      } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    area.addEventListener('pointermove', (e) => {
      if (this.stick?.id === e.pointerId) this.moveStick(e.clientX, e.clientY);
      else if (this.look?.id === e.pointerId) {
        input.lookX += (e.clientX - this.look.x) * CONFIG.camera.touch;
        input.lookY += (e.clientY - this.look.y) * CONFIG.camera.touch;
        this.look.x = e.clientX;
        this.look.y = e.clientY;
      }
    });
    const end = (e: PointerEvent): void => {
      if (this.stick?.id === e.pointerId) this.releaseStick();
      if (this.look?.id === e.pointerId) this.look = null;
    };
    area.addEventListener('pointerup', end);
    area.addEventListener('pointercancel', end);
    area.addEventListener('lostpointercapture', end);
    window.addEventListener('blur', () => this.letGo());
    window.addEventListener('resize', this.fit);
    this.fit();
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** The same size under the thumb when the browser pretends to be a wide desktop window. */
  private readonly fit = (): void => {
    this.scale = Math.min(2, Math.max(1, Math.min(window.innerWidth, window.innerHeight) / 560));
    this.root.style.setProperty('--s', String(this.scale));
    this.letGo();
  };

  private letGo(): void {
    if (this.stick) this.releaseStick();
    this.look = null;
  }

  private moveStick(x: number, y: number): void {
    if (!this.stick) return;
    const R = 56 * this.scale;
    let dx = (x - this.stick.x) / R, dy = (y - this.stick.y) / R;
    const l = Math.hypot(dx, dy), over = l;
    if (l > 1) { dx /= l; dy /= l; }
    this.knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
    // A small dead zone, then an even ramp up to full walking speed at the rim.
    const m = Math.min(1, l), scale = m < 0.14 ? 0 : (m - 0.14) / 0.86 / m;
    this.input.moveX = dx * scale;
    this.input.moveY = -dy * scale;
    this.input.run = over > 1.35;
    this.base.classList.toggle('run', this.input.run);
  }

  private releaseStick(): void {
    this.stick = null;
    this.base.style.transform = this.knob.style.transform = '';
    this.input.moveX = this.input.moveY = 0;
    this.input.run = false;
    this.base.classList.remove('on', 'run');
  }

  /** Show the context button with a verb, or hide it. */
  setAction(label: string | null): void {
    this.act.classList.toggle('on', label !== null);
    if (label !== null && this.act.textContent !== label) this.act.textContent = label;
  }

  /** What the hand holds, and whether there is anything to change it for. */
  setTool(held: ToolId | null, any: boolean): void {
    this.bag.classList.toggle('on', any);
    this.tool.classList.toggle('on', held !== null);
    this.tool.innerHTML = held ? TOOL_ICONS[held] : '';
  }

  /** What their own hand can do has a button of its own, and the others make room for it. */
  setPower(has: boolean): void { this.root.classList.toggle('able', has); }

  /** Nothing but that button, and it asks to be pressed. */
  setAlone(v: boolean): void {
    const was = this.root.classList.contains('alone');
    if (v || was) this.setVisible(v);
    if (v !== was) this.root.classList.toggle('alone', v);
  }

  setVisible(v: boolean): void {
    this.shown = v;
    this.show();
  }

  /** Whether fingers are what is being used. */
  setEnabled(v: boolean): void {
    this.enabled = v;
    this.show();
  }

  private show(): void {
    const v = this.shown && this.enabled;
    this.root.classList.toggle('on', v);
    if (!v) this.letGo();
  }

  resetCrouch(): void {
    this.crouchButton.classList.remove('on');
  }
}
