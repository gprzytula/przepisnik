/**
 * Keeps the screen on while `wanted` says so. The phone drops the lock when the app is left,
 * so it is asked for again on return. Refusal (low battery) is fine.
 * Returns a function to call when the answer of `wanted` changes.
 */
export function keepAwake(wanted: () => boolean): () => void {
  let lock: WakeLockSentinel | undefined;
  let asking = false;

  async function check() {
    if (asking) return;
    if (!wanted()) {
      lock?.release().catch(() => {});
      lock = undefined;
      return;
    }
    if ((lock && !lock.released) || document.visibilityState !== 'visible') return;
    asking = true;
    try {
      lock = await navigator.wakeLock?.request('screen');
    } catch {}
    asking = false;
    // The answer may have changed in the meantime.
    if (!wanted()) check();
  }

  document.addEventListener('visibilitychange', check);
  check();
  return check;
}
