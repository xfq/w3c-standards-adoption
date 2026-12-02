import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDataset, updateHistory, validateDataset, WEB_SPECS_MAPPING_URL } from './lib/pipeline.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DATA_DIR = resolve(ROOT, 'public/data');
const LATEST_PATH = resolve(DATA_DIR, 'latest.json');
const HISTORY_PATH = resolve(DATA_DIR, 'history.json');

// Pin upstream package versions so a daily rebuild is reproducible. Bump these
// deliberately together with a data-source review.
const WEB_SPECS_VERSION = '4.23.0';
const WEB_FEATURES_VERSION = '3.48.0';
const WEB_SPECS_URL = `https://unpkg.com/web-specs@${WEB_SPECS_VERSION}/index.json`;
const WEB_FEATURES_URL = `https://unpkg.com/web-features@${WEB_FEATURES_VERSION}/data.json`;
const WEBSTATUS_API_BASE = 'https://api.webstatus.dev/v1/features';

const FETCH_TIMEOUT_MS = 30_000;
const FETCH_ATTEMPTS = 3;
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

function retryDelayMs(response, attempt) {
  const retryAfter = response?.headers?.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(30_000, Math.max(0, seconds * 1000));
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.min(30_000, Math.max(0, date - Date.now()));
  }
  return 500 * 2 ** (attempt - 1);
}

async function fetchJson(url) {
  let lastError = null;

  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    let response;
    try {
      response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (err) {
      lastError = err;
      if (attempt === FETCH_ATTEMPTS) break;
      await sleep(500 * 2 ** (attempt - 1));
      continue;
    }

    if (!response.ok) {
      const error = new Error(`HTTP ${response.status} fetching ${url}`);
      if (!RETRYABLE_STATUS.has(response.status) || attempt === FETCH_ATTEMPTS) {
        throw error;
      }
      lastError = error;
      await sleep(retryDelayMs(response, attempt));
      continue;
    }

    try {
      return await response.json();
    } catch (err) {
      lastError = err;
      if (attempt === FETCH_ATTEMPTS) break;
      await sleep(500 * 2 ** (attempt - 1));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Unable to fetch JSON from ${url}`);
}

async function fetchAllWebstatusFeatures() {
  /** @type {Map<string, any>} */
  const byId = new Map();
  let duplicateCount = 0;
  let pageToken = '';
  let page = 0;

  while (true) {
    const url = new URL(WEBSTATUS_API_BASE);
    url.searchParams.set('page_size', '100');
    if (pageToken) url.searchParams.set('page_token', pageToken);

    const payload = await fetchJson(url.toString());
    const items = Array.isArray(payload.data) ? payload.data : [];
    for (const item of items) {
      if (!item?.feature_id) continue;
      if (byId.has(item.feature_id)) {
        duplicateCount += 1;
        continue;
      }
      byId.set(item.feature_id, item);
    }
    page += 1;

    pageToken = payload.metadata?.next_page_token || '';
    if (!pageToken || items.length === 0) break;
    if (page > 50) throw new Error('Pagination safety limit exceeded on webstatus.dev API');
  }

  if (duplicateCount > 0) {
    console.warn(`Ignored ${duplicateCount} duplicate webstatus feature record(s).`);
  }
  return [...byId.values()];
}

/**
 * Read a JSON file, treating only ENOENT as "not created yet". Corrupt files
 * are moved aside instead of being silently replaced.
 * @param {string} filePath
 * @param {string} label
 * @param {boolean} failOnParse
 */
async function readJsonFile(filePath, label, failOnParse) {
  try {
    return JSON.parse(await readFile(filePath, 'utf8'));
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    if (err instanceof SyntaxError) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = `${filePath}.corrupt-${stamp}`;
      try {
        await rename(filePath, backupPath);
        console.error(`Moved corrupt ${label} to ${backupPath}`);
      } catch (renameError) {
        console.error(`Could not back up corrupt ${label}:`, renameError);
      }
      if (failOnParse) {
        throw new Error(`${label} is not valid JSON; refusing to overwrite it.`);
      }
      console.warn(`${label} is corrupt; continuing without it.`);
      return null;
    }
    throw err;
  }
}

async function writeJsonAtomic(filePath, value) {
  const tempPath = `${filePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(tempPath, filePath);
}

async function main() {
  console.log(
    `Fetching web-specs@${WEB_SPECS_VERSION}, web-features@${WEB_FEATURES_VERSION}, the WebDX spec mapping, and webstatus.dev telemetry...`
  );
  const [allSpecs, webFeaturesMeta, webSpecsMapping, webstatusFeatures] = await Promise.all([
    fetchJson(WEB_SPECS_URL),
    fetchJson(WEB_FEATURES_URL),
    fetchJson(WEB_SPECS_MAPPING_URL),
    fetchAllWebstatusFeatures(),
  ]);

  if (!Array.isArray(allSpecs)) {
    throw new Error('web-specs index.json did not return an array.');
  }

  console.log(
    `Loaded ${allSpecs.length} specs, ${Object.keys(webFeaturesMeta.features || {}).length} web-features, ${webstatusFeatures.length} webstatus records.`
  );

  const dataset = buildDataset({
    allSpecs,
    webstatusFeatures,
    webFeaturesMeta,
    webSpecsMapping,
    generatedAt: new Date().toISOString(),
    sources: {
      webSpecs: WEB_SPECS_URL,
      webstatusApi: WEBSTATUS_API_BASE,
      webFeatures: WEB_FEATURES_URL,
      webSpecsMapping: WEB_SPECS_MAPPING_URL,
    },
  });

  const previousLatest = await readJsonFile(LATEST_PATH, 'latest.json', false);
  validateDataset(dataset, {
    previous: previousLatest,
    minRawSpecs: 500,
    minMappedSpecs: 200,
    minMappedFeatures: 500,
  });

  const existingHistory = await readJsonFile(HISTORY_PATH, 'history.json', true);
  const nextHistory = updateHistory(existingHistory || { snapshots: [] }, dataset);

  await mkdir(DATA_DIR, { recursive: true });
  await Promise.all([
    writeJsonAtomic(LATEST_PATH, dataset),
    writeJsonAtomic(HISTORY_PATH, nextHistory),
  ]);

  console.log('Saved data snapshots:');
  console.log(`  - ${LATEST_PATH}`);
  console.log(`  - ${HISTORY_PATH} (${nextHistory.snapshots.length} daily snapshot(s))`);
  console.log('Summary:', JSON.stringify(dataset.summary, null, 2));
}

main().catch((err) => {
  console.error('Data pipeline failed:', err);
  process.exitCode = 1;
});
