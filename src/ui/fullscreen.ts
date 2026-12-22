/** iPhones have no page-level full screen; there the option is simply not offered. */
export const canFullscreen = (): boolean => document.fullscreenEnabled === true && 'requestFullscreen' in document.documentElement;
export const isFullscreen = (): boolean => document.fullscreenElement !== null;

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

export const enterFullscreen = async (landscape: boolean): Promise<void> => {
  if (!canFullscreen() || isFullscreen()) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (landscape) await (screen.orientation as LockableOrientation).lock?.('landscape');
  } catch { /* declined by the browser: the game works in a window too */ }
};

export const toggleFullscreen = async (): Promise<void> => {
  if (isFullscreen()) await document.exitFullscreen();
  else await enterFullscreen(false);
};
