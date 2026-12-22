/** iPhones have no page-level full screen; there the option is simply not offered. */
export const canFullscreen = (): boolean => document.fullscreenEnabled === true && 'requestFullscreen' in document.documentElement;
export const isFullscreen = (): boolean => document.fullscreenElement !== null;

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };
/** Chrome, Edge and Opera only. */
type LockableKeyboard = { lock(codes: string[]): Promise<void>; unlock(): void };
const keyboard = (navigator as Navigator & { keyboard?: Partial<LockableKeyboard> }).keyboard;

/** Keys whose browser shortcuts would interrupt play (Ctrl+W closes the page). Alt+Tab and the Windows key stay with the system. */
const GAME_KEYS = ['Escape', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (c) => `Key${c}`)];
let keysHeld = false;

/** Whether the game, not the browser, receives combinations such as Ctrl+W. Only possible in full screen. */
export const shortcutsHeld = (): boolean => keysHeld && isFullscreen();

export const enterFullscreen = async (landscape: boolean): Promise<void> => {
  if (!canFullscreen() || isFullscreen()) return;
  try {
    if (keyboard?.lock) {
      // Assumed at once, so that the menu is right when it redraws on entering; taken back if refused.
      keysHeld = true;
      keyboard.lock(GAME_KEYS).catch(() => { keysHeld = false; });
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (landscape) await (screen.orientation as LockableOrientation).lock?.('landscape');
  } catch { /* declined by the browser: the game works in a window too */ }
};

export const leaveFullscreen = async (): Promise<void> => {
  if (isFullscreen()) await document.exitFullscreen();
};
