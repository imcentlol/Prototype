import { PrototypeSelector } from './launcher/PrototypeSelector';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Root element #app not found');
}

const selector = new PrototypeSelector(root);
void selector.start();
