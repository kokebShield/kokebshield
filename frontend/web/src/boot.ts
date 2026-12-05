// OWNER: Elsa & Sosi | TASK: B2
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

let sharedRoot: Root | null = null;

export function getAppRoot(rootEl: HTMLElement): Root {
  if (!sharedRoot) sharedRoot = createRoot(rootEl);
  return sharedRoot;
}

export async function loadSecondaryModule(): Promise<void> {
  const { default: App } = await import('./app/index.js');
  const rootEl = document.getElementById('root');
  if (rootEl) getAppRoot(rootEl).render(createElement(App));
}

export async function loadOrganizationModule(onBackToCalendar: () => void): Promise<void> {
  const { mountOrganizationPortal } = await import('./org/mountOrg.js');
  const rootEl = document.getElementById('root');
  if (rootEl) mountOrganizationPortal(rootEl, onBackToCalendar);
}
