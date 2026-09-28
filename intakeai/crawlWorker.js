// Runs one prospect crawl in its own process (forked from server.js) so the
// crawler's memory and CPU can never slow down or crash the server that
// answers Rachel's live calls. Talks to the parent over IPC:
//   parent → { type: 'start', location, practices, maxSites } | { type: 'stop' }
//   child  → { type: 'save', firm } | { type: 'log', msg } | { type: 'progress', p }
//            | { type: 'done', result } | { type: 'error', msg }
import { runProspectCrawl } from './prospectCrawler.js';

let stop = false;
const send = m => { try { process.send?.(m); } catch { /* parent gone */ } };

process.on('message', async (m) => {
  if (m?.type === 'stop') { stop = true; return; }
  if (m?.type !== 'start') return;
  try {
    const result = await runProspectCrawl({
      location: m.location, practices: m.practices, maxSites: m.maxSites,
      save: async firm => send({ type: 'save', firm }),
      log: msg => send({ type: 'log', msg }),
      progress: p => send({ type: 'progress', p }),
      shouldStop: () => stop,
    });
    send({ type: 'done', result });
  } catch (e) {
    send({ type: 'error', msg: e.message });
  }
  setTimeout(() => process.exit(0), 200);
});

process.on('disconnect', () => process.exit(0));
