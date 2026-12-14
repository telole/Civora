import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import L from 'leaflet';
import data from './data';
import { browserStorage } from "./browser-storage";
import { PortalShell } from './shell';
import * as reportTransfers from "./report-transfers";
import * as navigation from './router';
import { bootPortal } from './bootstrap';
import { bindPortalChrome } from './pages/account-workspaces';

const root = document.getElementById('portal-root');
if (!root) throw new Error('CIVORA shell cannot mount');
flushSync(() => createRoot(root).render(<PortalShell />));

// Keep the mature mock workflow and UI adapters as the single source of
// truth while the shell, routes and screens are rendered by React.
Object.assign(window, { L, CIVORA_DATA: data, CivoraStorage: browserStorage }, navigation, reportTransfers);
const adapters = ['state', 'ui', 'report-workflow', 'map', 'demo', 'intro'] as const;

function loadAdapter(name: typeof adapters[number]): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(`assets/app/${name}.js`, document.baseURI).href;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`CIVORA adapter could not load: ${name}`));
    document.head.append(script);
  });
}
async function start() {
  for (const adapter of adapters) await loadAdapter(adapter);
  bindPortalChrome();
  bootPortal();
}
void start().catch((error: unknown) => console.error(error));
