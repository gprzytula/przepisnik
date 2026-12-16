import { homeUrl } from './site.ts';

type State = 'saving' | 'ok' | 'failed' | 'unsupported';

/** Says on the home page whether the app will work without internet. */
function show(state: State, detail = '') {
  const line = document.querySelector<HTMLElement>('#saved');
  if (!line) return;
  line.hidden = false;
  for (const text of line.querySelectorAll<HTMLElement>('[data-state]')) {
    text.hidden = text.dataset.state !== state;
  }
  line.querySelector('small')!.textContent = detail;
}

/** Asks the worker to count the saved files, as the phone may have dropped some. */
function count(worker: ServiceWorker) {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = ({ data }) => {
    if (data.saved === data.total) show('ok');
    else show('failed', `${data.saved}/${data.total}`);
  };
  worker.postMessage('status', [port2]);
}

/** Saves the app on the phone and offers a newer version when there is one. */
export async function offline() {
  if (!('serviceWorker' in navigator)) return show('unsupported');
  const { serviceWorker } = navigator;
  const banner = document.querySelector<HTMLElement>('#update')!;

  let asked = false;
  serviceWorker.addEventListener('controllerchange', () => {
    // Also fires on the first visit, when there is nothing to reload.
    if (asked) location.reload();
  });

  let registration: ServiceWorkerRegistration;
  try {
    registration = await serviceWorker.register(`${homeUrl}sw.js`, { updateViaCache: 'none' });
  } catch (error) {
    return show('failed', (error as Error).message);
  }
  // Resolves only once a version has been saved completely.
  serviceWorker.ready.then(({ active }) => count(active!));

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
  const follow = () => {
    const worker = registration.installing;
    if (!worker) return;
    if (!registration.active) show('saving');
    worker.addEventListener('statechange', () => {
      // A first save that is thrown away leaves nothing for offline use.
      if (worker.state === 'redundant' && !registration.active) show('failed');
      offer();
    });
  };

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
