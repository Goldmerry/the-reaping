import './ui/styles.css';
import { openStore } from './io/persist';
import { mountApp } from './ui/app';
import './ui/sessionScreens';

const root = document.getElementById('app');
if (root) void openStore().then(store => mountApp(root, store));

// The hosted build registers a service worker for offline use; the single-file build does not.
if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
