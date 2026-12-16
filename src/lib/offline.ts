import { homeUrl } from './site.ts';

/** Saves the app on the phone and offers a newer version when there is one. */
export async function offline() {
  if (!('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  const banner = document.querySelector<HTMLElement>('#update')!;

  let asked = false;
  serviceWorker.addEventListener('controllerchange', () => {
    // Also fires on the first visit, when there is nothing to reload.
    if (asked) location.reload();
  });

  const registration = await serviceWorker.register(`${homeUrl}sw.js`, { updateViaCache: 'none' });

  /** Shows the banner once a newer version has been downloaded completely. */
  const offer = () => {
    const { waiting } = registration;
    if (!waiting || !serviceWorker.controller) return;
    banner.hidden = false;
    banner.querySelector('button')!.onclick = () => {
      asked = true;
      waiting.postMessage('update');
    };
  };
  const follow = () => registration.installing?.addEventListener('statechange', offer);

  registration.addEventListener('updatefound', follow);
  follow();
  offer();

  // An installed app is often resumed rather than opened, so look then too.
  const check = () => registration.update().catch(() => {}); // fails offline
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  check();
}
