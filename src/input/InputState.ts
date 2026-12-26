/** What the player wants to do, no matter which device said so. Devices write, the game reads. */
export class InputState {
  /** Strafe and forward, each -1..1, already limited to a circle. */
  moveX = 0;
  moveY = 0;
  run = false;
  crouch = false;
  /** Look movement accumulated since the last frame, in radians before sensitivity. */
  lookX = 0;
  lookY = 0;
  private jumpQueued = false;
  private interactQueued = false;
  private useQueued = false;
  private powerQueued = false;
  private primaryQueued = false;
  private cycled = 0;
  private slot: number | null = null;
  /** Any deliberate press, used for skipping and for closing the letter. */
  private anyQueued = false;

  pressJump(): void { this.jumpQueued = true; }
  pressInteract(): void { this.interactQueued = true; }
  /** Use what is in the hand. */
  pressUse(): void { this.useQueued = true; }
  /** Up with that finger, whatever is in the hand. */
  pressPower(): void { this.powerQueued = true; }
  /** The main button: whatever is being looked at, or else what is in the hand. */
  pressPrimary(): void { this.primaryQueued = true; }
  /** Take out the next thing, or the one before; or a particular one, by its place. */
  cycle(by: number): void { this.cycled += by; }
  pick(slot: number): void { this.slot = slot; }
  pressAny(): void { this.anyQueued = true; }

  takeJump(): boolean { const v = this.jumpQueued; this.jumpQueued = false; return v; }
  takeInteract(): boolean { const v = this.interactQueued; this.interactQueued = false; return v; }
  takeUse(): boolean { const v = this.useQueued; this.useQueued = false; return v; }
  takePower(): boolean { const v = this.powerQueued; this.powerQueued = false; return v; }
  takePrimary(): boolean { const v = this.primaryQueued; this.primaryQueued = false; return v; }
  takeCycle(): number { const v = Math.sign(this.cycled); this.cycled = 0; return v; }
  takeSlot(): number | null { const v = this.slot; this.slot = null; return v; }
  takeAny(): boolean { const v = this.anyQueued; this.anyQueued = false; return v; }
  takeLook(): [number, number] { const v: [number, number] = [this.lookX, this.lookY]; this.lookX = this.lookY = 0; return v; }

  reset(): void {
    this.moveX = this.moveY = this.lookX = this.lookY = 0;
    this.run = this.crouch = false;
    this.jumpQueued = this.interactQueued = this.anyQueued = this.useQueued = this.powerQueued = this.primaryQueued = false;
    this.cycled = 0;
    this.slot = null;
  }
}
