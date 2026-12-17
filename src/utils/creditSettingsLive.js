import { connectAppSocket } from './socketServerUrl';

const listeners = new Set();
let started = false;
let socket = null;

function notify() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      /* keep other listeners running */
    }
  });
}

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;

  window.addEventListener('focus', notify);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') notify();
  });
  window.setInterval(notify, 10000);

  try {
    socket = connectAppSocket();
    socket.on('credit-settings-updated', notify);
  } catch {
    socket = null;
  }
}

export function subscribeCreditSettingsRefresh(listener) {
  if (typeof listener !== 'function') return () => {};
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function liveCreditSettingsRequest() {
  return {
    params: { _ts: Date.now() },
    headers: { 'Cache-Control': 'no-cache' },
  };
}
