import './ui/styles.css';
import { openStore } from './io/persist';
import { mountApp } from './ui/app';
import './ui/sessionScreens';

const root = document.getElementById('app');
if (root) void openStore().then(store => mountApp(root, store));
