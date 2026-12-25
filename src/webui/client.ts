import type { WebUiClientBundle } from 'cortico/web/shared/client-panel.ts';
import { connectionPanel } from './connection-panel.ts';
import { modelPanel } from './model-panel.ts';
import { allowancePanel } from './allowance-panel.ts';
import './style.css';

export default {
  panels: {
    connection: connectionPanel,
    allowance: allowancePanel,
    'model-settings': modelPanel,
  },
} satisfies WebUiClientBundle;
