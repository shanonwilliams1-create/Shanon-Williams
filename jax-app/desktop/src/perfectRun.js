// Brantvale Jax desktop — dataset 21: perfectRun.
//
// Dataset 21 is a container. It holds the perfect run inside it.
// It is not part of the run itself.
//
// Datasets 1–20 are the run. run() reads each of them in any order,
// packages what came out, and places the result into this container.
// Dataset 21 never gets read during the run — it only receives the output.
//
// Usage:
//   const pr = require('./perfectRun');
//
//   const record = await pr.run();   // read 1-20, place result in 21
//   record.ranAt                     // when it ran (epoch ms)
//   record.durationMs                // how long the read took
//   record.datasets                  // { name: value } for datasets 1-20
//
//   pr.last()     // what is inside the container right now (most recent)
//   pr.history()  // everything stored in the container (up to 100)
//   pr.clear()    // empty the container

const store = require('./store');
const hub   = require('./hub');

// ---------------------------------------------------------------------------
// Container access (dataset 21)
// ---------------------------------------------------------------------------

const history = store.getPerfectRunLog;
const last    = () => { const h = history(); return h.length ? h[h.length - 1] : null; };
const clear   = () => store.clearPerfectRunLog();

// ---------------------------------------------------------------------------
// The run — datasets 1 through 20 only.
// Dataset 21 (perfectRun) is excluded: it is the container, not the run.
// The result goes into the container when done.
// ---------------------------------------------------------------------------

async function run() {
  const ranAt    = Date.now();
  const datasets = {};
  // Exclude the container itself and all Max Series content datasets — not operational data.
  const EXCLUDED = new Set(['perfectRun', 'DS1', 'DS2', 'DS3', 'DS4', 'DS5']);
  const runNames = hub.names().filter((n) => !EXCLUDED.has(n));

  for (const name of runNames) {
    datasets[name] = hub.get(name);
  }

  const record = {
    ranAt,
    durationMs:   Date.now() - ranAt,
    datasetCount: runNames.length,
    datasets,
  };

  store.appendPerfectRun(record);
  return record;
}

module.exports = { run, history, last, clear };
