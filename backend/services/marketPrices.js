/**
 * Free Live Market Price Lookup for Indian Assets (Zero API Keys Required)
 * - Mutual Funds / Index Funds / Liquid Funds: Official AMFI data via https://api.mfapi.in
 * - Stocks / Gold ETF / Silver ETF: Yahoo Finance NSE (.NS) / BSE (.BO) chart API
 *
 * Strictly returns real fetched market prices or null (never fabricates prices).
 */

const { fetchWithTimeout, singleFlight } = require('../utils/httpClient');
const { BoundedTtlCache } = require('../utils/boundedCache');

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes (+/- 10% jitter)
const FETCH_TIMEOUT_MS = 7000;
const USER_AGENT = 'Mozilla/5.0 (compatible; LifeOS/1.0)';

const priceCache = new BoundedTtlCache({
  maxSize: 400,
  defaultTtlMs: CACHE_TTL_MS,
  jitterRatio: 0.1,
});

const getCached = (key) => priceCache.get(key);
const setCached = (key, value) => priceCache.set(key, value);

const fetchJson = async (url) => {
  return singleFlight(`json:${url}`, async () => {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'application/json',
          },
        },
        { timeoutMs: FETCH_TIMEOUT_MS, retries: 1 }
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  });
};

const normalizeName = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\b(direct|regular|plan|growth|idcw|dividend|payout|reinvestment|fund|scheme|mutual)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const scoreSchemeMatch = (queryName, candidateName) => {
  const qRaw = String(queryName || '').toLowerCase();
  const cRaw = String(candidateName || '').toLowerCase();
  const qTokens = normalizeName(qRaw).split(/\s+/).filter((t) => t.length >= 2);
  const cTokens = normalizeName(cRaw).split(/\s+/).filter((t) => t.length >= 2);
  const cNorm = normalizeName(cRaw);
  if (qTokens.length === 0) return 0;

  let score = 0;
  for (const tok of qTokens) {
    if (cNorm.includes(tok)) score += 3;
  }
  // Penalize extra non-matching words (prevents "Large and Midcap" or "Nifty Midcap 150 ETF" beating "Midcap")
  for (const tok of cTokens) {
    if (!qTokens.includes(tok) && !['option', 'bonus', 'inst', 'institutional'].includes(tok)) {
      score -= 1.5;
    }
  }
  if (/\betf\b/.test(cRaw) && !/\betf\b/.test(qRaw)) score -= 6;

  // Prefer Direct & Growth plans if requested (Groww default)
  const wantsDirect = /\bdirect\b/.test(qRaw) || !/\bregular\b/.test(qRaw);
  const isDirect = /\bdirect\b/.test(cRaw);
  const isRegular = /\bregular\b/.test(cRaw);
  const isGrowth = /\bgrowth\b/.test(cRaw);
  const isIdcw = /\b(idcw|dividend|payout|reinvestment)\b/.test(cRaw);

  if (wantsDirect && isDirect) score += 3;
  if (wantsDirect && isRegular) score -= 3;
  if (!/\b(idcw|dividend)\b/.test(qRaw)) {
    if (isGrowth) score += 3;
    if (isIdcw) score -= 4;
  }
  return score;
};

// Fetch latest Mutual Fund NAV via AMFI (api.mfapi.in)
const fetchMutualFundNav = async (asset) => {
  const rawCode = String(asset.tickerOrIsin || '').trim();
  const cacheKey = `mf:${rawCode || normalizeName(asset.assetName)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let schemeCode = /^\d{5,7}$/.test(rawCode) ? rawCode : null;

  if (!schemeCode) {
    // Strip noise words so AMFI substring search matches Groww names ("Bandhan Small Cap Fund Direct Growth" -> "Bandhan Small Cap")
    const cleanQuery = String(asset.assetName || '')
      .replace(/-\s*direct\s*plan.*/i, '')
      .replace(/\b(direct|regular|plan|growth|option|fund|scheme|mutual|idcw|dividend)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanQuery || cleanQuery.length < 3) return null;

    const searchData = await fetchJson(
      `https://api.mfapi.in/mf/search?q=${encodeURIComponent(cleanQuery.slice(0, 60))}`
    );
    if (!Array.isArray(searchData) || searchData.length === 0) return null;

    const scored = searchData
      .slice(0, 25)
      .map((item) => ({ item, score: scoreSchemeMatch(asset.assetName, item.schemeName) }))
      .filter((x) => x.score >= 3)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) return null;

    const qTokens = normalizeName(asset.assetName).split(/\s+/).filter((t) => t.length >= 2);
    const topScore = scored[0].score;
    const allTokenMatches = scored.filter((x) => {
      const cNorm = normalizeName(x.item.schemeName);
      return qTokens.every((t) => cNorm.includes(t)) && !/\betf\b/i.test(x.item.schemeName);
    });
    const finalists = (allTokenMatches.length > 1 ? allTokenMatches : scored.filter((x) => topScore - x.score <= 6)).slice(0, 8);
    const impliedNav =
      Number(asset.unitPrice) > 0
        ? Number(asset.unitPrice)
        : (Number(asset.quantity) > 0 && Number(asset.currentValue) > 0
            ? Number(asset.currentValue) / Number(asset.quantity)
            : null);

    // If only 1 clear winner (or no implied NAV to tie-break), pick top scorer directly
    if (finalists.length === 1 || !impliedNav) {
      schemeCode = String(finalists[0].item.schemeCode);
    } else {
      // Disambiguate identically named AMFI variants in parallel (up to 8x faster than serial loop)
      const probes = await Promise.all(
        finalists.map(async (f) => {
          const probe = await fetchJson(`https://api.mfapi.in/mf/${encodeURIComponent(f.item.schemeCode)}/latest`);
          const nav = Number(probe?.data?.[0]?.nav);
          if (!Number.isFinite(nav) || nav <= 0) return null;
          const diffRatio = Math.abs(nav - impliedNav) / impliedNav;
          return {
            diffRatio,
            candidate: {
              price: Math.round(nav * 10000) / 10000,
              source: 'amfi',
              symbol: String(f.item.schemeCode),
              matchedName: probe?.meta?.scheme_name || f.item.schemeName,
              asOf: probe?.data?.[0]?.date || '',
            },
          };
        })
      );
      let bestCandidate = null;
      let bestDiffRatio = Infinity;
      for (const p of probes) {
        if (p && p.diffRatio < bestDiffRatio) {
          bestDiffRatio = p.diffRatio;
          bestCandidate = p.candidate;
        }
      }
      if (bestCandidate && bestDiffRatio <= 0.25) {
        setCached(cacheKey, bestCandidate);
        return bestCandidate;
      }
      schemeCode = String(finalists[0].item.schemeCode);
    }
  }

  const latestData = await fetchJson(`https://api.mfapi.in/mf/${encodeURIComponent(schemeCode)}/latest`);
  const row = latestData?.data?.[0];
  const nav = Number(row?.nav);
  if (!Number.isFinite(nav) || nav <= 0) return null;

  const result = {
    price: Math.round(nav * 10000) / 10000,
    source: 'amfi',
    symbol: schemeCode,
    matchedName: latestData?.meta?.scheme_name || asset.assetName,
    asOf: row?.date || '',
  };
  setCached(cacheKey, result);
  return result;
};

const fetchYahooChartPrice = async (symbol) => {
  const data = await fetchJson(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`
  );
  const meta = data?.chart?.result?.[0]?.meta;
  const price = Number(meta?.regularMarketPrice ?? meta?.chartPreviousClose);
  if (!Number.isFinite(price) || price <= 0) return null;
  const ts = meta?.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString().slice(0, 10) : '';
  return {
    price: Math.round(price * 10000) / 10000,
    source: symbol.endsWith('.BO') ? 'bse' : 'nse',
    symbol,
    matchedName: meta?.longName || meta?.shortName || symbol,
    asOf: ts,
  };
};

const KNOWN_ETF_SYMBOLS = [
  { pattern: /\bnifty\s*bees\b/i, symbol: 'NIFTYBEES.NS' },
  { pattern: /\bjunior\s*bees\b/i, symbol: 'JUNIORBEES.NS' },
  { pattern: /\bgold\s*bees\b/i, symbol: 'GOLDBEES.NS' },
  { pattern: /\bsilver\s*bees\b/i, symbol: 'SILVERBEES.NS' },
  { pattern: /\bliquid\s*bees\b/i, symbol: 'LIQUIDBEES.NS' },
  { pattern: /\bit\s*bees\b/i, symbol: 'ITBEES.NS' },
  { pattern: /\bbank\s*bees\b/i, symbol: 'BANKBEES.NS' },
  { pattern: /icici\s*prudential\s*gold\s*etf|goldietf/i, symbol: 'GOLDIETF.NS' },
  { pattern: /icici\s*prudential\s*silver\s*etf|silverietf/i, symbol: 'SILVERIETF.NS' },
  { pattern: /\bsilvercase\b/i, symbol: 'SILVERCASE.NS' },
  { pattern: /\bgoldcase\b/i, symbol: 'GOLDCASE.NS' },
  { pattern: /\bgrowwrail\b/i, symbol: 'GROWWRAIL.NS' },
  { pattern: /\bgrowwgold\b/i, symbol: 'GROWWGOLD.NS' },
  { pattern: /\bgrowwslvr\b/i, symbol: 'GROWWSSLVR.NS' },
];

const extractDirectEtfSymbol = (name) => {
  const s = String(name || '').trim();
  for (const entry of KNOWN_ETF_SYMBOLS) {
    if (entry.pattern.test(s)) return entry.symbol;
  }
  // Pattern like "GROWWAMC - GROWWRAIL" or "ZERODHAAMC - SILVERCASE"
  const dashMatch = s.match(/^[A-Z0-9\s]+AMC\s*[-–]\s*([A-Z0-9]{3,16})$/i);
  if (dashMatch?.[1]) return `${dashMatch[1].toUpperCase()}.NS`;
  return null;
};

// Fetch latest Indian Stock / ETF price via Yahoo Finance (NSE .NS / BSE .BO)
const fetchEquityPrice = async (asset) => {
  const rawTicker = String(asset.tickerOrIsin || '').trim().toUpperCase();
  const isIsin = /^IN[A-Z0-9]{10}$/.test(rawTicker);
  const cacheKey = `eq:${rawTicker || normalizeName(asset.assetName)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // 1. Direct NSE/BSE ticker symbol (not an ISIN)
  if (rawTicker && !isIsin && /^[A-Z0-9&-]{1,20}(\.(NS|BO))?$/.test(rawTicker)) {
    if (rawTicker.endsWith('.NS') || rawTicker.endsWith('.BO')) {
      const hit = await fetchYahooChartPrice(rawTicker);
      if (hit) {
        setCached(cacheKey, hit);
        return hit;
      }
    } else {
      const nsHit = await fetchYahooChartPrice(`${rawTicker}.NS`);
      if (nsHit) {
        setCached(cacheKey, nsHit);
        return nsHit;
      }
      const boHit = await fetchYahooChartPrice(`${rawTicker}.BO`);
      if (boHit) {
        setCached(cacheKey, boHit);
        return boHit;
      }
    }
  }

  // 2. Known Indian ETF & "AMC - TICKER" direct symbol shortcut
  const etfSym = extractDirectEtfSymbol(asset.assetName);
  if (etfSym) {
    const etfHit = await fetchYahooChartPrice(etfSym);
    if (etfHit) {
      setCached(cacheKey, etfHit);
      return etfHit;
    }
  }

  // 3. Fallback: search Yahoo Finance India by asset name first (more reliable than INF ISINs), then ISIN
  const cleanName = String(asset.assetName || '')
    .replace(/\b(ltd|limited|india|nip|ind|etf|pass\s*veh|corp|corporation)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const queries = [
    ...(cleanName.length >= 2 ? [cleanName] : []),
    ...(isIsin && !rawTicker.startsWith('INF') ? [rawTicker] : []),
  ];

  for (const q of queries) {
    const search = await fetchJson(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q.slice(0, 50))}&quotesCount=8&newsCount=0&region=IN&lang=en-IN`
    );
    const quotes = Array.isArray(search?.quotes) ? search.quotes : [];
    const preferred =
      quotes.find((item) => String(item.symbol || '').endsWith('.NS')) ||
      quotes.find((item) => String(item.symbol || '').endsWith('.BO'));

    if (preferred?.symbol) {
      const hit = await fetchYahooChartPrice(preferred.symbol);
      if (hit) {
        setCached(cacheKey, hit);
        return hit;
      }
    }
  }

  return null;
};

const MF_CLASSES = new Set(['Mutual Fund', 'Index Fund', 'Liquid Fund']);
const EQUITY_CLASSES = new Set(['Equity', 'Gold ETF', 'Silver ETF']);

const fetchLiveAssetPrice = async (asset) => {
  const cls = asset?.assetClass || asset?.category || 'Other';
  if (cls === 'Physical Gold') return null;

  const rawTicker = String(asset?.tickerOrIsin || '').trim();
  const isSchemeCode = /^\d{5,7}$/.test(rawTicker);
  const looksLikeExchangeEtf =
    asset?.unitType === 'shares' ||
    /\b(etf|bees|ietf|silvercase|goldcase|growwrail)\b/i.test(asset?.assetName || '');

  // Exchange-traded ETFs (even with INF* ISINs) MUST go to NSE/BSE, not AMFI!
  if (EQUITY_CLASSES.has(cls) || (cls === 'Index Fund' && looksLikeExchangeEtf)) {
    return fetchEquityPrice(asset);
  }
  if (MF_CLASSES.has(cls) || isSchemeCode) {
    return fetchMutualFundNav(asset);
  }

  // Fallback for "Other"
  return (await fetchEquityPrice(asset)) || (await fetchMutualFundNav(asset));
};

// Simple bounded concurrency runner
const mapWithConcurrency = async (items, limit, worker) => {
  const results = new Array(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
};

module.exports = {
  fetchLiveAssetPrice,
  mapWithConcurrency,
};
