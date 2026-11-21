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

// "Why we ask for your health information" (a note from Shanon) for the Health
// screens. Edit why-health-data.md, then run this script.
const md = fs.readFileSync(path.join(__dirname, 'why-health-data.md'), 'utf8');
const plain = (t) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').trim();
const blocks = [];
for (const line of md.split('\n')) {
  if (!line.trim()) continue;
  if (line.startsWith('# ')) blocks.push({ t: 'title', text: plain(line.slice(2)) });
  else if (line.startsWith('## ')) blocks.push({ t: 'h', text: plain(line.slice(3)) });
  else if (line.startsWith('- ')) blocks.push({ t: 'li', text: plain(line.slice(2)) });
  else if (/^\*[^*].*\*$/.test(line.trim())) blocks.push({ t: 'note', text: plain(line) });
  else blocks.push({ t: 'p', text: plain(line) });
}
const letter = JSON.stringify(blocks, null, 2);
fs.writeFileSync(path.join(root, 'jax-app/mobile/src/whyHealth.ts'),
  `// Generated from jax-app/consent/why-health-data.md by sync.js. Do not edit here.\nexport const WHY_HEALTH: readonly { t: 'title' | 'h' | 'p' | 'li' | 'note'; text: string }[] = ${letter};\n`);
fs.writeFileSync(path.join(root, 'jax-app/desktop/src/why-health.json'), letter + '\n');
fs.writeFileSync(path.join(root, 'intakeai/src/data/whyHealth.json'), letter + '\n');
console.log('wrote health letter for phone, computer and website');
