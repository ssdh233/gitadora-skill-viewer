// In-memory cache of server-rendered HTML for pages that are the same for every visitor.
// - top page: static per locale/theme; changes only on deploy (which restarts the process)
// - kasegi pages: data only changes when the kasegi_new job runs
// Rendering them again on every request (mostly crawlers) is wasted CPU.

const TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_BYTES = 30 * 1024 * 1024; // cap total HTML kept in memory

const TOP_PATH = /^\/(en|ja|zh-tw|zh|ko)$/;
// /:locale/:version/kasegi/:type/:scope
const KASEGI_PATH = /^\/(en|ja|zh-tw|zh|ko)\/[a-z_]+\/kasegi\/[dg]\/\d+$/;
const THEME_KEYS = [undefined, "default", "dark"];

const entries = new Map(); // key -> { html, expiresAt }
let totalBytes = 0;

// Returns null for pages that must not be cached. Pages with a query string
// (e.g. kasegi ?c= comparing with a player) are always rendered.
function cacheKey(req) {
  const theme = req.cookies && req.cookies.gsv_theme;
  const cacheable = TOP_PATH.test(req.path) || KASEGI_PATH.test(req.path);
  if (req.url.includes("?") || !cacheable || !THEME_KEYS.includes(theme)) {
    return null;
  }
  return `${req.path}|${theme || ""}`;
}

// Whether a freshly rendered page is fit to be stored.
function shouldStore(req, apolloState) {
  if (KASEGI_PATH.test(req.path)) return hasKasegiData(apolloState);
  return true;
}

function remove(key) {
  const entry = entries.get(key);
  if (entry) {
    totalBytes -= entry.html.length;
    entries.delete(key);
  }
}

function get(key) {
  const entry = entries.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    remove(key);
    return null;
  }
  return entry.html;
}

function set(key, html) {
  if (html.length > MAX_BYTES) return;
  remove(key);
  // Map keeps insertion order: drop the oldest entries until it fits
  while (totalBytes + html.length > MAX_BYTES && entries.size > 0) {
    remove(entries.keys().next().value);
  }
  entries.set(key, { html, expiresAt: Date.now() + TTL_MS });
  totalBytes += html.length;
}

function clear() {
  entries.clear();
  totalBytes = 0;
}

// Only cache pages whose kasegi data was actually found, so error pages and
// made-up scopes are rendered again instead of being stored.
function hasKasegiData(apolloState) {
  const root = apolloState && apolloState.ROOT_QUERY;
  if (!root) return false;
  return Object.keys(root).some(field => {
    if (!field.startsWith("kasegiNew(")) return false;
    const ref = root[field];
    const obj = ref && ref.id ? apolloState[ref.id] : ref;
    return Boolean(obj && obj.count != null);
  });
}

module.exports = { cacheKey, shouldStore, get, set, clear };
