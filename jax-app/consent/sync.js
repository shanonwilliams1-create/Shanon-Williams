// One consent text for every app. Edit consent-v2.json, then run: node jax-app/consent/sync.js
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, 'consent-v2.json');
const json = JSON.parse(fs.readFileSync(src, 'utf8'));
const text = JSON.stringify(json, null, 2);
const root = path.join(__dirname, '..', '..');
const targets = {
  'jax-app/mobile/src/consentText.ts': `// Generated from jax-app/consent/consent-v2.json by sync.js. Do not edit here.\nexport const CONSENT_TEXT = ${text} as const;\n`,
  'jax-app/desktop/src/consent-text.json': text + '\n',
  'intakeai/src/data/jaxConsentText.json': text + '\n',
};
for (const [rel, body] of Object.entries(targets)) {
  fs.writeFileSync(path.join(root, rel), body);
  console.log('wrote', rel);
}
