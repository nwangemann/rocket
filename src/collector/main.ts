// The bookmarklet's entry: wires `collect` to the real page and shows progress in a corner box.

import { collect, type CollectEnv, type FetchResponse } from './collector.ts';

declare const ROCKET_API_BASE: string;

function makeBox(): HTMLElement {
  document.getElementById('rocket-sync-box')?.remove();
  const box = document.createElement('div');
  box.id = 'rocket-sync-box';
  box.setAttribute('role', 'status');
  box.style.cssText =
    'position:fixed;right:16px;bottom:16px;z-index:2147483647;max-width:340px;padding:12px 14px;' +
    'background:#0e1526;color:#eaf1ff;border:1px solid #2f9bff;font:14px/1.4 system-ui,sans-serif;';
  document.body.append(box);
  return box;
}

function saveFile(filename: string, text: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

async function run(): Promise<void> {
  const box = makeBox();
  const show = (message: string) => {
    box.textContent = `Rocket Sync: ${message}`;
  };
  show('starting…');
  const env: CollectEnv = {
    fetch: (url, init) => fetch(url, init) as Promise<FetchResponse>,
    location: { pathname: location.pathname },
    apiBase: ROCKET_API_BASE,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => new Date(),
    download: saveFile,
    progress: show,
  };
  try {
    const result = await collect(env);
    show(result.message);
    if (result.status === 'failed' || result.status === 'refused')
      alert(`Rocket Sync: ${result.message}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    show(`stopped (${message}).`);
    alert(`Rocket Sync stopped: ${message}`);
  }
}

void run();
