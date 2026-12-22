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
  /** Any deliberate press, used for skipping and for closing the letter. */
  private anyQueued = false;

  pressJump(): void { this.jumpQueued = true; }
  pressInteract(): void { this.interactQueued = true; }
  pressAny(): void { this.anyQueued = true; }

  takeJump(): boolean { const v = this.jumpQueued; this.jumpQueued = false; return v; }
  takeInteract(): boolean { const v = this.interactQueued; this.interactQueued = false; return v; }
  takeAny(): boolean { const v = this.anyQueued; this.anyQueued = false; return v; }
  takeLook(): [number, number] { const v: [number, number] = [this.lookX, this.lookY]; this.lookX = this.lookY = 0; return v; }

  reset(): void {
    this.moveX = this.moveY = this.lookX = this.lookY = 0;
    this.run = this.crouch = false;
    this.jumpQueued = this.interactQueued = this.anyQueued = false;
  }
}
