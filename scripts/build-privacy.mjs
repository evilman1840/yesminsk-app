import { writeFileSync } from 'node:fs';
import { renderPrivacyHtml } from '../api/bridge.js';

// Serve the policy without invoking the Telegram redirect or analytics.
writeFileSync(new URL('../dist/privacy.html', import.meta.url), renderPrivacyHtml());
