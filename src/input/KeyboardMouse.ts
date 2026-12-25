import { CONFIG } from '../config/gameConfig.ts';
import { shortcutsHeld } from '../ui/fullscreen.ts';
import type { InputState } from './InputState.ts';

/** Keyboard by physical position (so WASD works on any layout) and mouse through pointer lock. */
export class KeyboardMouse {
  enabled = false;
  /** Whether there is a mouse to take. Phones accept the request too, and then drop it. */
  mouse = true;
  private readonly held = new Set<string>();
  private readonly input: InputState;
  private readonly view: HTMLElement;
  private crouchToggle = false;
  private dragging = false;
  private wheeled = 0;

  constructor(input: InputState, view: HTMLElement, onRelease: () => void, onEscape: () => void, onFullscreen: () => void) {
    this.input = input;
    this.view = view;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { if (!e.repeat) onEscape(); return; }
      if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) onFullscreen();
      if (!this.enabled) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || (e.ctrlKey && e.code !== 'KeyR')) e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      input.pressAny();
      if (e.code === 'Space') input.pressJump();
      if (e.code === 'KeyE' || e.code === 'Enter') input.pressInteract();
      if (e.code === 'KeyQ') { input.pressUse(); input.using = true; }
      const digit = /^(?:Digit|Numpad)([1-7])$/.exec(e.code);
      if (digit) input.pick(Number(digit[1]) - 1);
      if (e.code === 'KeyC') this.crouchToggle = !this.crouchToggle;
      this.apply();
    });
    window.addEventListener('keyup', (e) => { this.held.delete(e.code); if (e.code === 'KeyQ') input.using = false; this.apply(); });
    window.addEventListener('blur', () => { this.held.clear(); input.using = false; this.apply(); });
    // In a window the browser keeps Ctrl+W for itself and closes the page. Ask first if that is what is happening.
    window.addEventListener('beforeunload', (e) => { if (this.enabled && this.control) e.preventDefault(); });
    view.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      input.pressAny();
      if (!this.locked) { this.dragging = true; this.capture(); }
      else if (e.button === 0) { input.pressPrimary(); input.using = true; }
      else if (e.button === 2) { input.pressUse(); input.using = true; }
    });
    view.addEventListener('contextmenu', (e) => e.preventDefault());
    view.addEventListener('wheel', (e) => { if (this.enabled && Math.abs(e.deltaY) > 3 && e.timeStamp - this.wheeled > 140) { this.wheeled = e.timeStamp; input.cycle(Math.sign(e.deltaY)); } }, { passive: true });
    window.addEventListener('mouseup', (e) => { this.dragging = false; if (e.button !== 1) input.using = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || (!this.locked && !this.dragging)) return;
      // Some browsers report a single huge jump when the lock is taken.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      input.lookX += e.movementX * CONFIG.camera.mouse;
      input.lookY += e.movementY * CONFIG.camera.mouse;
    });
    document.addEventListener('pointerlockchange', () => { if (!this.locked && this.enabled) onRelease(); });
  }

  get locked(): boolean {
    return document.pointerLockElement === this.view;
  }

  private get control(): boolean {
    return this.held.has('ControlLeft') || this.held.has('ControlRight');
  }

  /** Ask for the mouse. If the browser refuses, dragging still looks around. */
  capture(): void {
    if (!this.mouse || this.locked || !('requestPointerLock' in this.view)) return;
    try {
      const p = this.view.requestPointerLock() as unknown;
      if (p instanceof Promise) p.catch(() => { /* refused: drag to look instead */ });
    } catch { /* refused: drag to look instead */ }
  }

  release(): void {
    if (this.locked) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.crouchToggle = false;
    this.apply();
  }

  private apply(): void {
    const on = (...codes: string[]): number => (codes.some((c) => this.held.has(c)) ? 1 : 0);
    const x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
    const l = Math.max(1, Math.hypot(x, y));
    this.input.moveX = x / l;
    this.input.moveY = y / l;
    this.input.run = on('ShiftLeft', 'ShiftRight') === 1;
    this.input.crouch = this.crouchToggle || (this.control && shortcutsHeld());
  }
}
