/***************************************
 * Arcade Finder - Enhanced Version
 * Original discovery system + Email & Analytics
 * 
 * INSTRUCTIONS: Add these functions to your existing Google Apps Script
 * Your existing code remains unchanged - these are additional functions
 ***************************************/

// =============================================================================
// YOUR EXISTING CODE STAYS EXACTLY THE SAME
// (Keep all your current functions: doGet, getDiscoveryBootstrap, etc.)
// =============================================================================

/***************************************
 * Arcade Finder
 * Flat paginated results
 * Same spreadsheet, same Request_Master
 ***************************************/

// Discovery cache schema version
// Increment this when cached Discovery payload semantics or dependencies change
// (e.g., changes to filter detection, record normalization, facet structure, or bundle shape)
// to intentionally invalidate existing cache entries.
// Version 4: Added publishStateTags array to record model for Discover view section support
// Version 5: Changed publishStateTags facet map to use lowercase keys for case-insensitive grouping
// Version 6: UX refinement - removed 8-record limit per section, all records now returned in Discover sections
// Version 7: Added placements array to record model from Placement_Registry integration (Package 5B)
// Version 8: Fixed YouTube record placement leakage, enforced Request_Master-only associations
// Version 9: Per-section newest-first sort (all Discover sections) + arcade.software/share/videos classification
const DISCOVERY_CACHE_SCHEMA_VERSION = 9; // v9: per-section newest-first sort + arcade.software/share/videos classification

const DISCOVERY_WEBAPP_CONFIG = {
  MASTER_SHEET: "Request_Master",
  YOUTUBE_SHEET: "YouTube_Responses",
  PLACEMENT_REGISTRY_SHEET: "Placement_Registry",
  HEADER_ROW: 1,
  EDITORS_PROP_KEY: "EDITORS",
  PAGE_SIZE: 20,
  FILTER_OPTIONS_CACHE_SECONDS: 900,
  LIST_CACHE_SECONDS: 300,
  INDEX_CACHE_SECONDS: 1800,
  MAX_EMAIL_TEXT_LENGTH: 4000,
  MAX_SELECTED_RECORDS_EMAIL: 100,
  MAX_REQUESTS_PER_WINDOW: 5,
  RATE_LIMIT_WINDOW_SECONDS: 300,
  ALLOWED_EMAIL_DOMAINS: ["redhat.com"],
};


const DISCOVERY_RUNTIME_MEMO = {
  versionKey: "",
  bundle: null,
};

// Search tuning: keep this small and focused so list/search stays fast.
const DISCOVERY_SEARCH_SYNONYMS = {
  "k8s": ["kubernetes"],
  "kube": ["kubernetes"],
  "ocp": ["openshift", "openshift container platform"],
  "aap": ["ansible automation platform", "ansible"],
  "rhel": ["red hat enterprise linux"],
  "virt": ["virtualization", "openshift virtualization"],
  "multi-layer": ["multilayer", "multilayered", "multi layer"],
  "multi": ["multilayer", "multilayered", "multi layer"],
  "multilayer": ["multi layer", "multi-layer", "multilayered"],
  "multilayered": ["multi layer", "multi-layer", "multilayer"],
};

function getDiscoveryRequiredHeaders_() {
  return [
    ENHANCED_CONFIG.COLUMNS.STATUS,
    ENHANCED_CONFIG.COLUMNS.FINAL_DEMO_TITLE,
    ENHANCED_CONFIG.COLUMNS.SUGGESTED_TITLE,
    ENHANCED_CONFIG.COLUMNS.PRODUCT,
    ENHANCED_CONFIG.COLUMNS.EVENT,
    ENHANCED_CONFIG.COLUMNS.PROD_ARCADE_LINK,
    ENHANCED_CONFIG.COLUMNS.DRUPAL_PAGE_URL,
    ENHANCED_CONFIG.COLUMNS.RHAC_PAGE,
    ENHANCED_CONFIG.COLUMNS.NUMBER,
  ];
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function doGet(e) {
  const baseUrl = ScriptApp.getService().getUrl() || '';
  const isDev = baseUrl.indexOf('/dev') > -1;

  // Environment-aware Intake app URLs
  const intakeBaseUrl = isDev
    ? 'https://script.google.com/a/macros/redhat.com/s/AKfycbyW_N668oLpaWMzrR1OXlYh9hTZ6Av33nCtegYUJAw/dev'
    : 'https://script.google.com/a/macros/redhat.com/s/AKfycby41BSoZbpLqdkdRG5B5hvdr7-c1KT-TaCw9_WV3_Q0ag13oe_CjHt-JUIDeHzdSTAg/exec';

  const template = HtmlService.createTemplateFromFile("discovery");
  template.intakeBaseUrl = intakeBaseUrl;

  return template.evaluate()
    .setTitle("The Interact Hub")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getDiscoveryInitialBootstrap() {
  const me = getActiveEmail_();
  const isEditor = isEditor_(me);

  return {
    me: me || "",
    isEditor,
    initial: listDiscoveryPage_({
      q: "",
      products: [],
      events: [],
      tdps: [],
      marketingPrograms: [],
      salesTactics: [],
      creatorNames: [],
      page: 1,
      pageSize: DISCOVERY_WEBAPP_CONFIG.PAGE_SIZE,
    }),
  };
}

function getDiscoveryFilterOptions() {
  return {
    filterOptions: getDiscoveryFilterOptions_(),
    synonymMap: DISCOVERY_SEARCH_SYNONYMS,
  };
}

function getDiscoveryBootstrap() {
  const me = getActiveEmail_();
  const isEditor = isEditor_(me);

  const sh = getMasterSheet_();
  consumeDiscoveryDirty_(); // Consume DISCOVERY_DIRTY before cache lookups
  const versionKey = getDiscoverySheetVersion_(sh);
  const cacheKey = "bootstrap:v" + DISCOVERY_CACHE_SCHEMA_VERSION + ":" + versionKey;

  let dataPayload = getScriptCacheJson_(cacheKey);
  let expiresAt;

  if (!dataPayload) {
    const normalized = normalizeDiscoveryParams_({
      q: "",
      products: [],
      events: [],
      tdps: [],
      marketingPrograms: [],
      salesTactics: [],
      creatorNames: [],
      page: 1,
      pageSize: DISCOVERY_WEBAPP_CONFIG.PAGE_SIZE,
    });

    const bundle = getDiscoveryIndexBundle_();

    // Use expiration deadline from index bundle (set when bundle was created)
    expiresAt = bundle.expiresAt;

    dataPayload = {
      initial: buildDiscoveryListResultFromBundle_(bundle, normalized),
      filterOptions: buildDiscoveryFilterOptionsFromBundle_(bundle),
      expiresAt: expiresAt, // Store bundle's expiration deadline
    };

    // Cap write TTL to remaining time until expiresAt
    const remainingMs = expiresAt - Date.now();
    const ttl = Math.max(1, Math.floor(remainingMs / 1000));
    putScriptCacheJson_(cacheKey, dataPayload, ttl);
  } else {
    // Reject expired cached payloads
    if (!dataPayload.expiresAt || typeof dataPayload.expiresAt !== 'number' || Date.now() > dataPayload.expiresAt) {
      dataPayload = null;
    }
  }

  // Rebuild if cache rejected
  if (!dataPayload) {
    const normalized = normalizeDiscoveryParams_({
      q: "",
      products: [],
      events: [],
      tdps: [],
      marketingPrograms: [],
      salesTactics: [],
      creatorNames: [],
      page: 1,
      pageSize: DISCOVERY_WEBAPP_CONFIG.PAGE_SIZE,
    });

    const bundle = getDiscoveryIndexBundle_();
    expiresAt = bundle.expiresAt;

    dataPayload = {
      initial: buildDiscoveryListResultFromBundle_(bundle, normalized),
      filterOptions: buildDiscoveryFilterOptionsFromBundle_(bundle),
      expiresAt: expiresAt,
    };

    const remainingMs = expiresAt - Date.now();
    const ttl = Math.max(1, Math.floor(remainingMs / 1000));
    putScriptCacheJson_(cacheKey, dataPayload, ttl);
  } else {
    expiresAt = dataPayload.expiresAt;
  }

  return {
    me: me || "",
    isEditor,
    initial: dataPayload.initial,
    filterOptions: dataPayload.filterOptions,
    synonymMap: DISCOVERY_SEARCH_SYNONYMS,
    expiresAt: expiresAt, // Propagate original expiration deadline
  };
}

function listDiscoveryPage(params) {
  return listDiscoveryPage_(params || {});
}

function getDiscoverSections() {
  const sh = getMasterSheet_();
  consumeDiscoveryDirty_();
  const versionKey = getDiscoverySheetVersion_(sh);
  const cacheKey = "discover-sections:v" + DISCOVERY_CACHE_SCHEMA_VERSION + ":" + versionKey;

  let cached = getScriptCacheJson_(cacheKey);

  // Reject expired cached payloads
  if (cached && (!cached.expiresAt || typeof cached.expiresAt !== 'number' || Date.now() > cached.expiresAt)) {
    cached = null;
  }

  if (cached) return cached;

  const bundle = getDiscoveryIndexBundle_();
  const recordMap = bundle.recordMap || {};
  const facetMap = (bundle.facetMaps && bundle.facetMaps.publishStateTags) || {};

  // Build sections from facet map
  // Facet keys are lowercase for case-insensitive grouping
  // Display labels come from first record's publishStateTags (preserves original capitalization)
  const sections = [];
  const displayLabelOverrides = {
    'latest': 'Recently Added'
  };

  for (const facetKey in facetMap) {
    if (!facetMap.hasOwnProperty(facetKey)) continue;

    const recordIds = facetMap[facetKey] || [];
    const records = [];

    // Get display label from first record's publishStateTags
    // Load all records in section (no 8-record limit - carousel handles overflow)
    let displayLabel = null;
    for (let i = 0; i < recordIds.length; i++) {
      const record = recordMap[String(recordIds[i])];
      if (record && record.isDiscoverable) {
        // Find matching tag from record for display capitalization
        if (!displayLabel && record.publishStateTags) {
          for (let t = 0; t < record.publishStateTags.length; t++) {
            if (normalizeText_(record.publishStateTags[t]).toLowerCase() === facetKey) {
              displayLabel = record.publishStateTags[t];
              break;
            }
          }
        }
        records.push(stripDiscoveryInternalFields_(record));
      }
    }

    if (records.length > 0) {
      // Use override if exists, otherwise first-seen capitalization
      const finalLabel = displayLabelOverrides[facetKey] || displayLabel || facetKey;

      // Sort EVERY section by publication timestamp descending (newest first).
      // sortTs is STATUS_PUBLISHED_TS || STATUS_RECEIVED_TS - reliable publication
      // timestamp. Invalid/missing dates sort last; ties break on Number desc for
      // deterministic ordering (see compareByPublishTsDesc_).
      records.sort(compareByPublishTsDesc_);

      sections.push({
        tag: facetKey, // lowercase for filtering
        displayLabel: finalLabel,
        totalCount: recordIds.length,
        records: records
      });
    }
  }

  // Sort sections: featured first, latest second, others alphabetically (lowercase comparison)
  sections.sort((a, b) => {
    if (a.tag === 'featured') return -1;
    if (b.tag === 'featured') return 1;
    if (a.tag === 'latest') return -1;
    if (b.tag === 'latest') return 1;
    return a.tag.localeCompare(b.tag);
  });

  const result = {
    sections: sections,
    expiresAt: bundle.expiresAt
  };

  const remainingMs = bundle.expiresAt - Date.now();
  const ttl = Math.max(1, Math.floor(remainingMs / 1000));
  putScriptCacheJson_(cacheKey, result, ttl);

  return result;
}

function getDiscoveryRecord(recordId) {
  const id = String(recordId || "");

  // Handle YouTube records (format: "yt-{rowNumber}")
  if (id.indexOf("yt-") === 0) {
    const ytRowNumber = Number(id.slice(3));
    if (!ytRowNumber || ytRowNumber < 2) {
      throw new Error("Record not found.");
    }

    const ytSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("YouTube_Responses");
    if (!ytSheet || ytRowNumber > ytSheet.getLastRow()) {
      throw new Error("Record not found.");
    }

    const ytHeaderMap = getHeaderMapFromSheet(ytSheet, 1);
    const row = ytSheet.getRange(ytRowNumber, 1, 1, ytSheet.getLastColumn()).getValues()[0];
    // YouTube records do NOT receive placementMap - pass null to ensure empty placements
    const ytItem = buildDiscoveryRecordFromRow_(row, ytRowNumber, ytHeaderMap, { linkOverrides: {} }, null);
    ytItem.recordId = id;

    // For YouTube records, fall back to creation link as production link if needed
    // This matches the index-building behavior and allows Published YouTube records
    // with only creation links to be discoverable
    if (!ytItem.productionLink && ytItem.creationLink) {
      ytItem.productionLink = ytItem.creationLink;
      // Recompute readiness with the fallback production link
      ytItem.isReadyToUse = computeIsReadyToUse_(
        normalizeStatusCanonical(row[ytHeaderMap[ENHANCED_CONFIG.COLUMNS.STATUS]] || ''),
        ytItem.productionLink,
        ytItem.drupalPageUrl || '',
        ytItem.rhacPage || ''
      );
      // Recompute discoverability based on status and updated readiness
      ytItem.isDiscoverable = computeIsDiscoverable_(
        normalizeStatusCanonical(row[ytHeaderMap[ENHANCED_CONFIG.COLUMNS.STATUS]] || ''),
        ytItem.isReadyToUse
      );
    }

    // Only return discoverable records - prevents access to unpublished/retired content
    // A Published YouTube with creation link will be discoverable (correct)
    // A Retired YouTube with creation link will NOT be discoverable (correct - status check prevents it)
    if (!ytItem.isDiscoverable) {
      throw new Error("Record not found.");
    }

    return ytItem;
  }

  // Handle Request_Master records (numeric row number)
  const sh = getMasterSheet_();
  const headerMap = getHeaderMapFromSheet(sh, DISCOVERY_WEBAPP_CONFIG.HEADER_ROW);
  validateRequiredHeaders_(headerMap);

  const rowNumber = Number(id);
  if (
    !rowNumber ||
    rowNumber <= DISCOVERY_WEBAPP_CONFIG.HEADER_ROW ||
    rowNumber > sh.getLastRow()
  ) {
    throw new Error("Record not found.");
  }

  // Build placement map only for Request_Master records
  const placementMap = buildPlacementMap_({ spreadsheet: SpreadsheetApp.getActiveSpreadsheet() });

  const row = sh.getRange(rowNumber, 1, 1, sh.getLastColumn()).getValues()[0];
  const item = buildDiscoveryRecordFromRow_(row, rowNumber, headerMap, sh, placementMap);

  // Only return discoverable records - prevents access to unpublished/retired content
  if (!item.isDiscoverable) {
    throw new Error("Record not found.");
  }

  return item;
}

function listDiscoveryPage_(params) {
  const normalized = normalizeDiscoveryParams_(params || {});

  const sh = getMasterSheet_();
  const lastRow = sh.getLastRow();
  if (lastRow <= DISCOVERY_WEBAPP_CONFIG.HEADER_ROW) {
    return {
      totalRows: 0,
      page: normalized.page,
      pageSize: normalized.pageSize,
      totalPages: 0,
      items: [],
      tdpCounts: {},
    };
  }

  consumeDiscoveryDirty_(); // Consume DISCOVERY_DIRTY before cache lookups
  const versionKey = getDiscoverySheetVersion_(sh);
  const cacheKey =
    "list:" +
    versionKey +
    ":" +
    hashString_(JSON.stringify(normalized));

  let cached = getScriptCacheJson_(cacheKey);

  // Reject expired cached payloads
  if (cached && (!cached.expiresAt || typeof cached.expiresAt !== 'number' || Date.now() > cached.expiresAt)) {
    cached = null;
  }

  if (cached) return cached;

  const bundle = getDiscoveryIndexBundle_();
  const result = buildDiscoveryListResultFromBundle_(bundle, normalized);

  // Add bundle's expiration deadline to result
  result.expiresAt = bundle.expiresAt;

  // Cap write TTL to remaining time until expiresAt
  const remainingMs = bundle.expiresAt - Date.now();
  const ttl = Math.max(1, Math.floor(remainingMs / 1000));
  putScriptCacheJson_(cacheKey, result, ttl);
  return result;
}



function normalizeSearchText_(value) {
  if (value == null) return "";
  return String(value)
    .toLowerCase()
    .replace(/\u00A0/g, " ")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/&/g, " and ")
    .replace(/[\-_\/]+/g, " ")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactSearchText_(value) {
  return normalizeSearchText_(value).replace(/[^a-z0-9]+/g, "");
}

function expandSearchTokenGroup_(token) {
  const normalized = normalizeSearchText_(token);
  const group = [];
  const add = function(value) {
    const v = normalizeSearchText_(value);
    if (v && group.indexOf(v) === -1) group.push(v);
  };

  add(normalized);

  const direct = DISCOVERY_SEARCH_SYNONYMS[normalized] || DISCOVERY_SEARCH_SYNONYMS[String(token || "").toLowerCase()];
  if (direct && direct.length) {
    for (let i = 0; i < direct.length; i++) add(direct[i]);
  }

  for (const key in DISCOVERY_SEARCH_SYNONYMS) {
    if (!DISCOVERY_SEARCH_SYNONYMS.hasOwnProperty(key)) continue;
    const values = DISCOVERY_SEARCH_SYNONYMS[key] || [];
    for (let i = 0; i < values.length; i++) {
      if (normalizeSearchText_(values[i]) === normalized) add(key);
    }
  }

  return group;
}

function buildSearchGroups_(tokens) {
  const groups = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;
    groups.push(expandSearchTokenGroup_(token));
  }
  return groups;
}

function searchGroupMatches_(blob, compactBlob, words, group) {
  for (let i = 0; i < group.length; i++) {
    const term = group[i];
    if (!term) continue;

    if (blob.indexOf(term) !== -1) return true;

    const compactTerm = compactSearchText_(term);
    if (compactTerm.length >= 3 && compactBlob.indexOf(compactTerm) !== -1) return true;

    if (term.length >= 3 && words && words.length) {
      for (let w = 0; w < words.length; w++) {
        if (words[w].indexOf(term) === 0) return true;
      }
    }
  }
  return false;
}


function addSearchIndexValue_(map, key, recordId) {
  key = String(key || "");
  if (!key || !recordId) return;
  if (!map[key]) map[key] = [];
  const id = String(recordId);
  if (map[key].indexOf(id) === -1) map[key].push(id);
}

function addSearchIndexToken_(searchIndex, token, recordId) {
  const normalized = normalizeSearchText_(token);
  if (!normalized || normalized.length < 2) return;

  addSearchIndexValue_(searchIndex.terms, normalized, recordId);

  if (normalized.length >= 3) {
    const maxPrefixLen = Math.min(14, normalized.length);
    for (let len = 3; len <= maxPrefixLen; len++) {
      addSearchIndexValue_(searchIndex.prefixes, normalized.slice(0, len), recordId);
    }
  }

  const compact = compactSearchText_(normalized);
  if (compact && compact !== normalized) {
    addSearchIndexValue_(searchIndex.terms, compact, recordId);
    const maxCompactPrefixLen = Math.min(14, compact.length);
    for (let len = 3; len <= maxCompactPrefixLen; len++) {
      addSearchIndexValue_(searchIndex.prefixes, compact.slice(0, len), recordId);
    }
  }
}

function addRecordToSearchIndex_(searchIndex, item, recordId) {
  if (!searchIndex || !item || !recordId) return;
  const seen = new Set();
  const words = [];
  const addWord = function(value) {
    const v = normalizeSearchText_(value);
    if (!v) return;
    const parts = v.split(/\s+/).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      if (!seen.has(parts[i])) {
        seen.add(parts[i]);
        words.push(parts[i]);
      }
    }
  };

  addWord(item.searchBlob);
  addWord(item.titleSearchBlob);
  addWord(item.productSearchBlob);

  for (let i = 0; i < words.length; i++) {
    addSearchIndexToken_(searchIndex, words[i], recordId);
  }
}

function unionIdArrays_(arrays) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < arrays.length; i++) {
    const arr = arrays[i] || [];
    for (let j = 0; j < arr.length; j++) {
      const id = String(arr[j] || "");
      if (id && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out.length ? out : null;
}

function getSearchIndexIdsForSingleToken_(searchIndex, token) {
  if (!searchIndex || !token) return null;
  const normalized = normalizeSearchText_(token);
  if (!normalized) return null;

  const compact = compactSearchText_(normalized);
  const arrays = [];
  if (searchIndex.terms && searchIndex.terms[normalized]) arrays.push(searchIndex.terms[normalized]);
  if (searchIndex.prefixes && searchIndex.prefixes[normalized]) arrays.push(searchIndex.prefixes[normalized]);
  if (compact && compact !== normalized) {
    if (searchIndex.terms && searchIndex.terms[compact]) arrays.push(searchIndex.terms[compact]);
    if (searchIndex.prefixes && searchIndex.prefixes[compact]) arrays.push(searchIndex.prefixes[compact]);
  }
  return unionIdArrays_(arrays);
}

function getSearchIndexIdsForTerm_(searchIndex, term) {
  const normalized = normalizeSearchText_(term);
  if (!normalized) return null;

  const direct = getSearchIndexIdsForSingleToken_(searchIndex, normalized);
  if (direct && direct.length) return direct;

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return null;

  let ids = null;
  let hasAny = false;
  for (let i = 0; i < words.length; i++) {
    const tokenIds = getSearchIndexIdsForSingleToken_(searchIndex, words[i]);
    if (!tokenIds || !tokenIds.length) return null;
    ids = intersectCandidateIds_(ids, tokenIds);
    hasAny = true;
    if (ids && !ids.length) return [];
  }
  return hasAny ? ids : null;
}

function getSearchCandidateIds_(searchIndex, normalized) {
  if (!normalized || !normalized.q || !searchIndex) return null;

  // Fast path for hyphen/space variants: "multi layer" and "multi-layer" both become "multilayer".
  if (normalized.qCompact && normalized.qCompact.length >= 3) {
    const compactIds = getSearchIndexIdsForSingleToken_(searchIndex, normalized.qCompact);
    if (compactIds && compactIds.length) return compactIds;
  }

  const groups = normalized.qGroups || [];
  if (!groups.length) return null;

  let candidateIds = null;
  let usedAnyGroup = false;

  for (let g = 0; g < groups.length; g++) {
    const group = groups[g] || [];
    const groupArrays = [];

    for (let i = 0; i < group.length; i++) {
      const ids = getSearchIndexIdsForTerm_(searchIndex, group[i]);
      if (ids && ids.length) groupArrays.push(ids);
    }

    const groupIds = unionIdArrays_(groupArrays);
    if (!groupIds || !groupIds.length) {
      // Return null instead of [] so the caller can fall back to the full scan.
      // This preserves substring search behavior for unusual queries.
      return null;
    }

    candidateIds = intersectCandidateIds_(candidateIds, groupIds);
    usedAnyGroup = true;
    if (candidateIds && !candidateIds.length) return [];
  }

  return usedAnyGroup ? candidateIds : null;
}

function matchesSearchQuery_(item, normalized) {
  if (!normalized || !normalized.q) return true;

  const blob = String(item.searchBlob || "");
  const compactBlob = String(item.searchCompact || "");
  const words = item.searchWords || [];
  const q = normalized.q;
  const qCompact = normalized.qCompact || "";

  if (blob.indexOf(q) !== -1) return true;
  if (qCompact.length >= 3 && compactBlob.indexOf(qCompact) !== -1) return true;

  const groups = normalized.qGroups || [];
  for (let g = 0; g < groups.length; g++) {
    if (!searchGroupMatches_(blob, compactBlob, words, groups[g])) return false;
  }
  return true;
}

function scoreSearchMatch_(item, normalized) {
  if (!normalized || !normalized.q) return 0;

  const titleBlob = String(item.titleSearchBlob || normalizeSearchText_(item.title || ""));
  const productBlob = String(item.productSearchBlob || normalizeSearchText_(item.product || ""));
  const allBlob = String(item.searchBlob || "");
  const compactTitle = compactSearchText_(titleBlob);
  const compactProduct = compactSearchText_(productBlob);
  const compactAll = String(item.searchCompact || "");
  const groups = normalized.qGroups || [];
  let score = 0;

  for (let g = 0; g < groups.length; g++) {
    const group = groups[g];
    let best = 0;

    for (let i = 0; i < group.length; i++) {
      const term = group[i];
      const compactTerm = compactSearchText_(term);

      if (titleBlob.indexOf(term) !== -1) best = Math.max(best, 20);
      else if (compactTerm.length >= 3 && compactTitle.indexOf(compactTerm) !== -1) best = Math.max(best, 18);

      if (productBlob.indexOf(term) !== -1) best = Math.max(best, 10);
      else if (compactTerm.length >= 3 && compactProduct.indexOf(compactTerm) !== -1) best = Math.max(best, 8);

      if (allBlob.indexOf(term) !== -1) best = Math.max(best, 4);
      else if (compactTerm.length >= 3 && compactAll.indexOf(compactTerm) !== -1) best = Math.max(best, 3);
    }

    score += best;
  }

  if (normalized.q && titleBlob.indexOf(normalized.q) !== -1) score += 25;
  if (normalized.qCompact && normalized.qCompact.length >= 3 && compactTitle.indexOf(normalized.qCompact) !== -1) score += 18;

  return score;
}

function stripDiscoveryInternalFields_(item) {
  const out = {};
  for (const key in item) {
    if (!item.hasOwnProperty(key)) continue;
    if (
      key === "searchBlob" ||
      key === "searchCompact" ||
      key === "searchWords" ||
      key === "titleSearchBlob" ||
      key === "productSearchBlob" ||
      key === "_relevanceScore"
    ) {
      continue;
    }
    out[key] = item[key];
  }
  return out;
}

function buildDiscoveryFilterOptionsFromBundle_(bundle) {
  const index = (bundle && bundle.index) || [];
  const sets = {
    products: new Set(),
    events: new Set(),
    tdps: new Set(),
    marketingPrograms: new Set(),
    salesTactics: new Set(),
    creatorNames: new Set(),
    formats: new Set(),
  };

  for (let i = 0; i < index.length; i++) {
    const item = index[i];
    addIf_(sets.products, item.product);
    addIf_(sets.events, item.event);
    addIf_(sets.tdps, item.tdp);
    addIf_(sets.marketingPrograms, item.marketingProgram);
    addIf_(sets.salesTactics, item.salesTactic);
    addIf_(sets.creatorNames, item.creatorNameClean);
    addIf_(sets.formats, item.format);
  }

  return {
    products: [...sets.products].sort(),
    events: [...sets.events].sort(),
    tdps: [...sets.tdps].sort(),
    marketingPrograms: [...sets.marketingPrograms].sort(),
    salesTactics: [...sets.salesTactics].sort(),
    creatorNames: [...sets.creatorNames].sort(),
    formats: [...sets.formats].sort(),
  };
}

function buildDiscoveryListResultFromBundle_(bundle, normalized) {
  const q = normalized.q;
  const products = normalized.products;
  const events = normalized.events;
  const tdps = normalized.tdps;
  const marketingPrograms = normalized.marketingPrograms;
  const salesTactics = normalized.salesTactics;
  const creatorNames = normalized.creatorNames;
  const formats = normalized.formats;
  const publishStates = normalized.publishStates;
  const page = normalized.page;
  const pageSize = normalized.pageSize;

  const facetMaps = (bundle && bundle.facetMaps) || {};
  const recordMap = (bundle && bundle.recordMap) || {};
  const sortedRecordIds = (bundle && bundle.sortedRecordIds) || [];
  const searchIndex = (bundle && bundle.searchIndex) || null;

  let candidateIds = null;
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.products, products));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.events, events));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.tdps, tdps));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.marketingPrograms, marketingPrograms));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.salesTactics, salesTactics));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.creatorNames, creatorNames));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.formats, formats));
  candidateIds = intersectCandidateIds_(candidateIds, getFacetRecordIds_(facetMaps.publishStateTags, publishStates, true));

  if (q) {
    const searchCandidateIds = getSearchCandidateIds_(searchIndex, normalized);
    candidateIds = intersectCandidateIds_(candidateIds, searchCandidateIds);
  }

  const candidateRecordIds = candidateIds ? candidateIds : sortedRecordIds;
  const matched = [];

  for (let i = 0; i < candidateRecordIds.length; i++) {
    const recordId = String(candidateRecordIds[i] || "");
    if (!recordId) continue;

    const item = recordMap[recordId];
    if (!item) continue;
    if (q && !matchesSearchQuery_(item, normalized)) continue;

    matched.push(item);
  }

  if (q) {
    for (let i = 0; i < matched.length; i++) {
      matched[i]._relevanceScore = scoreSearchMatch_(matched[i], normalized);
    }
    matched.sort(function(a, b) {
      const ar = Number(a._relevanceScore || 0);
      const br = Number(b._relevanceScore || 0);
      if (ar !== br) return br - ar;
      const ap = Number(a.sortPriority || 99);
      const bp = Number(b.sortPriority || 99);
      if (ap !== bp) return ap - bp;
      var ta = a.sortTs ? new Date(a.sortTs).getTime() : 0;
      var tb = b.sortTs ? new Date(b.sortTs).getTime() : 0;
      if (ta || tb) return (tb || 0) - (ta || 0);
      return (Number(b.number) || 0) - (Number(a.number) || 0);
    });
  }

  const tdpCounts = {};
  for (let i = 0; i < matched.length; i++) {
    const key = matched[i].tdp || "Other";
    tdpCounts[key] = (tdpCounts[key] || 0) + 1;
  }

  const totalRows = matched.length;
  const totalPages = Math.ceil(totalRows / pageSize);
  const start = (page - 1) * pageSize;
  const items = matched.slice(start, start + pageSize).map(stripDiscoveryInternalFields_);

  return {
    totalRows,
    page,
    pageSize,
    totalPages,
    items,
    tdpCounts,
  };
}

function getFacetRecordIds_(facetMap, selectedValues, caseInsensitive) {
  if (!selectedValues || !selectedValues.length) return null;
  const merged = new Set();
  for (let i = 0; i < selectedValues.length; i++) {
    const normalized = normalizeText_(selectedValues[i]);
    const key = caseInsensitive ? normalized.toLowerCase() : normalized;
    const ids = facetMap && facetMap[key] ? facetMap[key] : [];
    for (let j = 0; j < ids.length; j++) merged.add(String(ids[j]));
  }
  return [...merged];
}

function intersectCandidateIds_(baseIds, nextIds) {
  if (!nextIds) return baseIds;
  if (!baseIds) return nextIds;
  const nextSet = new Set(nextIds.map(String));
  const out = [];
  for (let i = 0; i < baseIds.length; i++) {
    const id = String(baseIds[i]);
    if (nextSet.has(id)) out.push(id);
  }
  return out;
}

function getDiscoveryFilterOptions_(bundleOpt) {
  const sh = getMasterSheet_();
  consumeDiscoveryDirty_(); // Consume DISCOVERY_DIRTY before cache lookups
  const versionKey = getDiscoverySheetVersion_(sh);
  const cacheKey = "filterOptions:" + versionKey;
  let cached = getScriptCacheJson_(cacheKey);

  // Reject expired cached payloads
  if (cached && (!cached.expiresAt || typeof cached.expiresAt !== 'number' || Date.now() > cached.expiresAt)) {
    cached = null;
  }

  if (cached) return cached;

  const bundle = bundleOpt || getDiscoveryIndexBundle_();
  const result = buildDiscoveryFilterOptionsFromBundle_(bundle);

  // Preserve bundle's expiration deadline
  result.expiresAt = bundle.expiresAt;

  // Cap write TTL to remaining time until expiresAt
  const remainingMs = bundle.expiresAt - Date.now();
  const ttl = Math.max(1, Math.floor(remainingMs / 1000));
  putScriptCacheJson_(cacheKey, result, ttl);
  return result;
}

function combineUniqueProducts_(primaryProduct, relatedProducts) {
  const seen = new Set();
  const merged = [];

  [primaryProduct, relatedProducts]
    .filter(Boolean)
    .forEach(value => {
      String(value)
        .split(",")
        .map(v => v.trim())
        .filter(Boolean)
        .forEach(item => {
          const key = item.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        });
    });

  return merged.join(", ");
}

function combineUniqueTopics_(primaryTopic, relatedTopics) {
  const seen = new Set();
  const merged = [];

  [primaryTopic, relatedTopics]
    .filter(Boolean)
    .forEach(value => {
      String(value)
        .split(",")
        .map(v => v.trim())
        .filter(Boolean)
        .forEach(item => {
          const key = item.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        });
    });

  return merged.join(", ");
}
function buildDiscoveryRecordFromRow_(row, rowNumber, headerMap, sheetOrLinkContext, placementMap) {
  const get = (name) => {
    const idx = headerMap[name];
    return idx == null ? "" : normalizeValueForUi_(row[idx]);
  };

  const getUrl = (name) => {
    const idx = headerMap[name];
    if (idx == null) return "";

    if (sheetOrLinkContext && typeof sheetOrLinkContext.getRange === "function") {
      return extractUrlFromCell_(sheetOrLinkContext.getRange(rowNumber, idx + 1));
    }

    if (sheetOrLinkContext && sheetOrLinkContext.linkOverrides) {
      const override = sheetOrLinkContext.linkOverrides[idx];
      if (override) return ensureHttps_(override);
    }

    return ensureHttps_(normalizeValueForUi_(row[idx]));
  };

  const COL = ENHANCED_CONFIG.COLUMNS;

  const status = normalizeStatusCanonical(get(COL.STATUS));
  const publishStates = get(COL.PUBLISH_STATES);

  const finalTitle = get(COL.FINAL_DEMO_TITLE);
  const suggestedTitle = get(COL.SUGGESTED_TITLE);
  const title = finalTitle || suggestedTitle || get("Video Title") || "Untitled";

  const primaryProduct = get(COL.PRIMARY_PRODUCT);
  const relatedProducts = get(COL.PRODUCT);
  const combinedProducts = combineUniqueProducts_(primaryProduct, relatedProducts);

  const primaryTopic = get(COL.PRIMARY_TOPIC);
  const relatedTopics = get(COL.TOPIC);
  const combinedTopics = combineUniqueTopics_(primaryTopic, relatedTopics);

  const eventName = get(COL.EVENT);
  const tdp = get(COL.TDP);
  const marketingProgram = get(COL.MARKETING_PROGRAM);
  const salesTactic = get(COL.SALES_TACTIC);
  const description = get(COL.DEMO_DESCRIPTION) || get(COL.CONTEXT_DESC);
  const personas = get(COL.PERSONAS);
  const language = get(COL.LANGUAGE);
  const duration = get(COL.DURATION);
  const creatorName = get(COL.CREATOR_NAME);
  const creatorTeam = get(COL.CREATOR_TEAM);
  const creatorEmail = get(COL.CREATOR_EMAIL);
  const globalId = get(COL.GLOBAL_ID);
  const verticals = get(COL.VERTICALS);
  const originType = get(COL.ORIGIN_TYPE);
  const itemNumber = Number(get(COL.NUMBER)) || 0;

  const productionLink = ensureHttps_(extractLastLine_(get(COL.PROD_ARCADE_LINK)));
  const drupalPageUrl = getUrl(COL.DRUPAL_PAGE_URL);
  const rhacPage = getUrl(COL.RHAC_PAGE);
  const ctaLink = getUrl(COL.CTA_LINK);
  const creationLink = ensureHttps_(extractLastLine_(get(COL.CREATION_LINK))) || (get("YouTube Video ID") ? 'https://www.youtube.com/watch?v=' + get("YouTube Video ID") : '');

  // Centralized content-format detection (see RM_ContentClassification.js).
  // Recognizes Arcade video share URLs on interact.redhat.com and arcade.software.
  const format = classifyContentFormat_(productionLink, creationLink);

  const featuredStart = parseDateSafe_(get(COL.FEATURED_START_DATE));
  const featuredEnd = parseDateSafe_(get(COL.FEATURED_END_DATE));
  const latestStart = parseDateSafe_(get(COL.LATEST_START_DATE));
  const latestEnd = parseDateSafe_(get(COL.LATEST_END_DATE));

  const isReadyToUse = computeIsReadyToUse_(
    status,
    productionLink,
    drupalPageUrl,
    rhacPage
  );

  const isDiscoverable = computeIsDiscoverable_(status, isReadyToUse);

  const discoverStatus = computeDiscoverStatus_(
    status,
    publishStates,
    featuredStart,
    featuredEnd,
    latestStart,
    latestEnd,
    new Date()
  );

  const publishStateTags = parsePublishStateTags_(publishStates);

  const searchText = [
    title,
    combinedProducts,
    eventName,
    tdp,
    marketingProgram,
    salesTactic,
    description,
    personas,
    language,
    creatorName,
    creatorTeam,
    globalId,
    verticals,
  ]
    .filter(Boolean)
    .join(" | ");

  const creatorNameClean = cleanCreatorName_(creatorName);
  const rawSearchBlob = [
    title,
    combinedProducts,
    eventName,
    tdp,
    marketingProgram,
    salesTactic,
    description,
    personas,
    language,
    creatorName,
    creatorTeam,
    globalId,
    verticals,
    searchText,
  ]
    .filter(Boolean)
    .join(" ");

  const searchBlob = normalizeSearchText_(rawSearchBlob);
  const searchCompact = compactSearchText_(rawSearchBlob);
  const searchWords = searchBlob.split(/\s+/).filter(Boolean);
  const titleSearchBlob = normalizeSearchText_(title);
  const productSearchBlob = normalizeSearchText_(combinedProducts);

  const sortPriority = getDiscoverySortPriority_(discoverStatus);
  const sortTs = get(COL.STATUS_PUBLISHED_TS) || get(COL.STATUS_RECEIVED_TS) || '';

  // Look up placements for this demo (Package 5B)
  // Only for Request_Master records with valid Number field
  const placements = (placementMap && itemNumber) ? (placementMap[String(itemNumber)] || []) : [];

  return {
    recordId: String(rowNumber),
    number: itemNumber,
    sortTs,
    title,
    discoverStatus,
    publishStateTags,
    placements,
    isDiscoverable,
    isReadyToUse,

    // Keep these for flexibility
    primaryProduct,
    secondaryProduct: relatedProducts,
    primaryTopic,
    secondaryTopic: relatedTopics,

    // Keep "product" as the combined display/search value
    product: combinedProducts,
    topic: combinedTopics,

    event: eventName,
    tdp,
    marketingProgram,
    salesTactic,
    description,
    personas,
    language,
    creatorName,
    creatorNameClean,
    creatorTeam,
    creatorEmail,
    globalId,
    productionLink,
    drupalPageUrl,
    rhacPage,
    ctaLink,
    creationLink,
    verticals,
    duration,
    format,
    searchText,
    searchBlob,
    searchCompact,
    searchWords,
    titleSearchBlob,
    productSearchBlob,
    sortPriority,
  };
}

/* helpers */

function getMasterSheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(
    DISCOVERY_WEBAPP_CONFIG.MASTER_SHEET
  );
  if (!sh) {
    throw new Error(`Sheet "${DISCOVERY_WEBAPP_CONFIG.MASTER_SHEET}" not found.`);
  }
  return sh;
}
function getDiscoveryIndex_() {
  return getDiscoveryIndexBundle_().index;
}

function getDiscoveryFacetMaps_() {
  return getDiscoveryIndexBundle_().facetMaps;
}

/**
 * Builds the unified discovery index from Request_Master + YouTube_Responses.
 * @param {Object} options - Optional configuration
 * @param {boolean} options.bypassCache - Skip all caches and force rebuild (for benchmarks)
 */
function getDiscoveryIndexBundle_(options) {
  options = options || {};
  const bypassCache = options.bypassCache || false;

  const sh = getMasterSheet_();
  const lastRow = sh.getLastRow();
  if (lastRow <= DISCOVERY_WEBAPP_CONFIG.HEADER_ROW) {
    return {
      index: [],
      facetMaps: {
        products: {},
        events: {},
        tdps: {},
        marketingPrograms: {},
        salesTactics: {},
        creatorNames: {},
        formats: {},
      },
      recordMap: {},
      sortedRecordIds: [],
      searchIndex: {
        terms: {},
        prefixes: {},
      },
    };
  }

  // Resolve DISCOVERY_DIRTY BEFORE capturing version key to ensure stale caches invalidated
  consumeDiscoveryDirty_();

  const versionKey = getDiscoverySheetVersion_(sh);

  // Check runtime memo first (execution-scoped cache) - unless bypassing
  if (!bypassCache && DISCOVERY_RUNTIME_MEMO.versionKey === versionKey && DISCOVERY_RUNTIME_MEMO.bundle) {
    return DISCOVERY_RUNTIME_MEMO.bundle;
  }

  // Check persistent compact index cache - unless bypassing
  if (!bypassCache) {
    const t_cacheRead = Date.now();
    const cached = readCompactIndexCache_(versionKey);
    const cacheReadMs = Date.now() - t_cacheRead;

    if (cached) {
      console.log(`📦 Discovery index cache HIT (${cacheReadMs}ms retrieval)`);
      DISCOVERY_RUNTIME_MEMO.versionKey = versionKey;
      DISCOVERY_RUNTIME_MEMO.bundle = cached;
      return cached;
    }

    console.log(`📦 Discovery index cache MISS (${cacheReadMs}ms check) - rebuilding...`);
  } else {
    console.log(`📦 Discovery index cache BYPASSED - forcing rebuild...`);
  }

  const t_coldBuild = Date.now();
  const headerMap = getHeaderMapFromSheet(sh, DISCOVERY_WEBAPP_CONFIG.HEADER_ROW);
  validateRequiredHeaders_(headerMap);
  const lastCol = sh.getLastColumn();
  const rowCount = lastRow - DISCOVERY_WEBAPP_CONFIG.HEADER_ROW;
  const range = sh.getRange(
    DISCOVERY_WEBAPP_CONFIG.HEADER_ROW + 1,
    1,
    rowCount,
    lastCol
  );
  const data = range.getDisplayValues();
  const linkOverridesByRow = getDiscoveryLinkOverridesForRange_(range, headerMap, data);

  // Build placement map from Placement_Registry (Package 5B)
  const placementMap = buildPlacementMap_({ spreadsheet: SpreadsheetApp.getActiveSpreadsheet() });

  var statusColIdx = headerMap[ENHANCED_CONFIG.COLUMNS.STATUS];
  var validRowSet = null;
  if (statusColIdx !== undefined && statusColIdx !== null) {
    validRowSet = new Set();
    for (var si = 0; si < data.length; si++) {
      var rawStatus = String(data[si][statusColIdx] || "").trim().toLowerCase().replace(/\s+/g, " ");
      if (rawStatus === "published" || rawStatus === "demo published" || rawStatus === "ie published" || rawStatus === "demo reviewed" || rawStatus === "ie reviewed") {
        validRowSet.add(si);
      }
    }
  }

  const index = [];
  const recordMap = {};
  const facetMaps = {
    products: {},
    events: {},
    tdps: {},
    marketingPrograms: {},
    salesTactics: {},
    creatorNames: {},
    formats: {},
    publishStateTags: {},
  };
  const searchIndex = {
    terms: {},
    prefixes: {},
  };

  for (let i = 0; i < data.length; i++) {
    if (validRowSet && !validRowSet.has(i)) continue;
    const rowNumber = DISCOVERY_WEBAPP_CONFIG.HEADER_ROW + 1 + i;
    const item = buildDiscoveryRecordFromRow_(data[i], rowNumber, headerMap, {
      linkOverrides: linkOverridesByRow[i] || {},
    }, placementMap);
    if (!item.isDiscoverable) continue;

    index.push(item);
    const recordId = String(item.recordId || "");
    recordMap[recordId] = item;
    addRecordToFacetMap_(facetMaps.products, item.product, recordId);
    addRecordToFacetMap_(facetMaps.events, item.event, recordId);
    addRecordToFacetMap_(facetMaps.tdps, item.tdp, recordId);
    addRecordToFacetMap_(facetMaps.marketingPrograms, item.marketingProgram, recordId);
    addRecordToFacetMap_(facetMaps.salesTactics, item.salesTactic, recordId);
    addRecordToFacetMap_(facetMaps.creatorNames, item.creatorNameClean, recordId);
    addRecordToFacetMap_(facetMaps.formats, item.format, recordId);

    // Add each publishStateTag separately to the facet map (case-insensitive)
    const publishStateTags = item.publishStateTags || [];
    for (let t = 0; t < publishStateTags.length; t++) {
      addPublishStateTagToFacetMap_(facetMaps.publishStateTags, publishStateTags[t], recordId);
    }

    addRecordToSearchIndex_(searchIndex, item, recordId);
  }

  var ytSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("YouTube_Responses");
  if (ytSheet && ytSheet.getLastRow() > 1) {
    var ytHeaderMap = getHeaderMapFromSheet(ytSheet, 1);
    var ytLastRow = ytSheet.getLastRow();
    var ytLastCol = ytSheet.getLastColumn();
    var ytData = ytSheet.getRange(2, 1, ytLastRow - 1, ytLastCol).getDisplayValues();
    var ytStatusIdx = ytHeaderMap[ENHANCED_CONFIG.COLUMNS.STATUS];

    for (var yi = 0; yi < ytData.length; yi++) {
      if (ytStatusIdx != null) {
        var ytStatus = String(ytData[yi][ytStatusIdx] || "").trim().toLowerCase().replace(/\s+/g, " ");
        if (ytStatus !== "published" && ytStatus !== "demo published" && ytStatus !== "demo reviewed") continue;
      }
      var ytRowNumber = 2 + yi;
      // YouTube records do NOT receive placementMap - pass null to ensure empty placements
      var ytItem = buildDiscoveryRecordFromRow_(ytData[yi], ytRowNumber, ytHeaderMap, { linkOverrides: {} }, null);
      if (!ytItem.productionLink && ytItem.creationLink) {
        ytItem.productionLink = ytItem.creationLink;
        ytItem.isReadyToUse = true;
        ytItem.isDiscoverable = true;
      }
      if (!ytItem.isDiscoverable) continue;

      var ytRecordId = "yt-" + ytRowNumber;
      ytItem.recordId = ytRecordId;
      index.push(ytItem);
      recordMap[ytRecordId] = ytItem;
      addRecordToFacetMap_(facetMaps.products, ytItem.product, ytRecordId);
      addRecordToFacetMap_(facetMaps.events, ytItem.event, ytRecordId);
      addRecordToFacetMap_(facetMaps.tdps, ytItem.tdp, ytRecordId);
      addRecordToFacetMap_(facetMaps.marketingPrograms, ytItem.marketingProgram, ytRecordId);
      addRecordToFacetMap_(facetMaps.salesTactics, ytItem.salesTactic, ytRecordId);
      addRecordToFacetMap_(facetMaps.creatorNames, ytItem.creatorNameClean, ytRecordId);
      addRecordToFacetMap_(facetMaps.formats, ytItem.format, ytRecordId);

      // Add each publishStateTag separately to the facet map (YouTube records - case-insensitive)
      var ytPublishStateTags = ytItem.publishStateTags || [];
      for (var yt_t = 0; yt_t < ytPublishStateTags.length; yt_t++) {
        addPublishStateTagToFacetMap_(facetMaps.publishStateTags, ytPublishStateTags[yt_t], ytRecordId);
      }

      addRecordToSearchIndex_(searchIndex, ytItem, ytRecordId);
    }
  }

  index.sort(compareDiscoveryItems_);

  // Calculate expiration deadline once when building index
  const ttlSeconds = calculateDateBoundaryTTL_();
  const expiresAt = Date.now() + (ttlSeconds * 1000);

  const bundle = {
    index,
    facetMaps,
    recordMap,
    sortedRecordIds: index.map(function(item) {
      return String(item.recordId || "");
    }),
    searchIndex,
    expiresAt, // Store original expiration deadline
  };

  const coldBuildMs = Date.now() - t_coldBuild;
  console.log(`🏗️ Discovery index cold build complete (${coldBuildMs}ms, ${index.length} records)`);

  DISCOVERY_RUNTIME_MEMO.versionKey = versionKey;
  DISCOVERY_RUNTIME_MEMO.bundle = bundle;

  // Write to persistent compact index cache (non-blocking)
  const t_cacheWrite = Date.now();
  writeCompactIndexCache_(versionKey, bundle);
  const cacheWriteMs = Date.now() - t_cacheWrite;
  console.log(`💾 Discovery index cache write complete (${cacheWriteMs}ms overhead)`);

  return bundle;
}

function addRecordToFacetMap_(facetMap, rawValue, recordId) {
  const key = normalizeText_(rawValue);
  if (!key || !recordId) return;
  if (!facetMap[key]) facetMap[key] = [];
  facetMap[key].push(String(recordId));
}

function addPublishStateTagToFacetMap_(facetMap, tag, recordId) {
  // Case-insensitive grouping for publishStateTags
  const normalized = normalizeText_(tag);
  if (!normalized || !recordId) return;
  const key = normalized.toLowerCase();
  if (!facetMap[key]) facetMap[key] = [];
  facetMap[key].push(String(recordId));
}

function getDiscoverySheetVersion_(sheet) {
  const props = PropertiesService.getDocumentProperties();
  const version = props.getProperty("DISCOVERY_DATA_VERSION") || "1";
  var ytRows = 0;
  var placementRows = 0;
  try {
    var yt = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DISCOVERY_WEBAPP_CONFIG.YOUTUBE_SHEET);
    if (yt) ytRows = yt.getLastRow();
  } catch (_) {}
  try {
    var placementSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DISCOVERY_WEBAPP_CONFIG.PLACEMENT_REGISTRY_SHEET);
    if (placementSheet) placementRows = placementSheet.getLastRow();
  } catch (_) {}
  return [DISCOVERY_CACHE_SCHEMA_VERSION, sheet.getSheetId(), sheet.getLastRow(), sheet.getLastColumn(), version, ytRows, placementRows].join(":");
}

function bumpDiscoveryDataVersion_() {
  PropertiesService.getDocumentProperties().setProperty(
    "DISCOVERY_DATA_VERSION",
    String(Date.now())
  );
}

/**
 * Consume DISCOVERY_DIRTY flag and invalidate existing versioned cache entries
 * Call this before capturing version key to ensure stale caches are invalidated
 */
function consumeDiscoveryDirty_() {
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get("DISCOVERY_DIRTY")) {
      cache.remove("DISCOVERY_DIRTY");

      // Bump authoritative data version to invalidate existing versioned cache entries
      // This ensures bootstrap, list, filterOptions, and index caches become stale
      bumpDiscoveryDataVersion_();

      // Clear runtime memo
      DISCOVERY_RUNTIME_MEMO.versionKey = "";
      DISCOVERY_RUNTIME_MEMO.bundle = null;
    }
  } catch (err) {
    // Suppress errors - cache access failures don't break Discovery
  }
}

function forceInvalidateDiscoveryCache() {
  bumpDiscoveryDataVersion_();
  try {
    CacheService.getScriptCache().remove("DISCOVERY_DIRTY");
  } catch (_) {}
  DISCOVERY_RUNTIME_MEMO.versionKey = "";
  DISCOVERY_RUNTIME_MEMO.bundle = null;

  // Note: Compact index cache auto-invalidates via version key mismatch
  // No need to enumerate and delete chunks - version bump is sufficient

  console.log("Discovery cache invalidated");
}

/**
 * Verify cached vs uncached search-result parity
 * Reads actual serialized cache directly, compares before search mutation
 * Safe for production use - does not modify records
 */
function verifyDiscoverySearchParity() {
  console.log("=== Discovery Search Parity Verification ===\n");

  // Get version key and clear runtime memo to force cache read
  const sh = getMasterSheet_();
  consumeDiscoveryDirty_();
  const versionKey = getDiscoverySheetVersion_(sh);

  DISCOVERY_RUNTIME_MEMO.versionKey = "";
  DISCOVERY_RUNTIME_MEMO.bundle = null;

  // Read actual serialized cache directly (not runtime memo)
  console.log("1. Reading serialized cache directly...");
  const cachedBundle = readCompactIndexCache_(versionKey);

  if (!cachedBundle) {
    console.log("✗ CACHE MISS - Cannot verify parity without valid cache");
    return {
      allMatch: false,
      bundleMatch: false,
      cacheHit: false,
      queriesTested: 0,
      timestamp: new Date().toISOString()
    };
  }

  console.log(`✓ Cache hit for version ${versionKey}`);

  // Clone cached bundle before search mutation
  const cachedBundleSnapshot = {
    recordMap: JSON.parse(JSON.stringify(cachedBundle.recordMap)),
    facetMaps: JSON.parse(JSON.stringify(cachedBundle.facetMaps)),
    searchIndex: JSON.parse(JSON.stringify(cachedBundle.searchIndex)),
    sortedRecordIds: cachedBundle.sortedRecordIds.slice()
  };

  // Force rebuild to get genuinely uncached results
  console.log("2. Getting uncached results (bypassing all caches)...");
  const uncachedBundle = getDiscoveryIndexBundle_({ bypassCache: true });

  // Clone uncached bundle before search mutation
  const uncachedBundleSnapshot = {
    recordMap: JSON.parse(JSON.stringify(uncachedBundle.recordMap)),
    facetMaps: JSON.parse(JSON.stringify(uncachedBundle.facetMaps)),
    searchIndex: JSON.parse(JSON.stringify(uncachedBundle.searchIndex)),
    sortedRecordIds: uncachedBundle.sortedRecordIds.slice()
  };

  // Compare complete bundles BEFORE search execution
  console.log("\n=== Parity Check Results ===");
  let allMatch = true;

  const bundleMatch = JSON.stringify(uncachedBundleSnapshot.recordMap) === JSON.stringify(cachedBundleSnapshot.recordMap) &&
                      JSON.stringify(uncachedBundleSnapshot.facetMaps) === JSON.stringify(cachedBundleSnapshot.facetMaps) &&
                      JSON.stringify(uncachedBundleSnapshot.searchIndex) === JSON.stringify(cachedBundleSnapshot.searchIndex) &&
                      JSON.stringify(uncachedBundleSnapshot.sortedRecordIds) === JSON.stringify(cachedBundleSnapshot.sortedRecordIds);

  console.log(`Bundle parity: ${bundleMatch ? '✓ MATCH' : '✗ MISMATCH'}`);
  if (!bundleMatch) {
    console.log("  Bundle structure differs between cached and uncached");
    allMatch = false;
  }

  // Now execute normalized searches and compare responses
  const testQueries = [
    { q: "demo", products: [], events: [] },
    { q: "openshift", products: ["OpenShift"], events: [] },
    { q: "", products: [], events: ["Summit"] }
  ];

  console.log("\nSearch result parity:");
  for (let i = 0; i < testQueries.length; i++) {
    const params = testQueries[i];
    const normalized = normalizeDiscoveryParams_(params);

    const uncachedResult = buildDiscoveryListResultFromBundle_(uncachedBundle, normalized);
    const cachedResult = buildDiscoveryListResultFromBundle_(cachedBundle, normalized);

    // Compare normalized search responses
    const responseMatch = JSON.stringify(uncachedResult) === JSON.stringify(cachedResult);

    console.log(`Query ${i + 1}: ${responseMatch ? '✓ MATCH' : '✗ MISMATCH'} (${uncachedResult.totalRows} results)`);
    if (!responseMatch) {
      console.log(`  Uncached: ${uncachedResult.totalRows} total, ${uncachedResult.items.length} items`);
      console.log(`  Cached: ${cachedResult.totalRows} total, ${cachedResult.items.length} items`);

      // Show first record difference if available
      if (uncachedResult.items.length > 0 && cachedResult.items.length > 0) {
        const firstUncached = JSON.stringify(uncachedResult.items[0]);
        const firstCached = JSON.stringify(cachedResult.items[0]);
        if (firstUncached !== firstCached) {
          console.log(`  First record differs`);
        }
      }
      allMatch = false;
    }
  }

  console.log(`\nOverall: ${allMatch ? '✓ ALL QUERIES MATCH' : '✗ PARITY ISSUES DETECTED'}`);

  return {
    allMatch: allMatch,
    bundleMatch: bundleMatch,
    cacheHit: true,
    queriesTested: testQueries.length,
    timestamp: new Date().toISOString()
  };
}

/**
 * Cold-path benchmark - bypasses all caches to measure rebuild + write overhead
 * Safe for production use - does not modify records
 */
function benchmarkDiscoveryColdPath() {
  console.log("=== Discovery Cold-Path Benchmark ===\n");
  console.log("Bypassing all caches to force genuine rebuild...");

  // Measure index rebuild + cache write (bypasses all caches)
  const t_total = Date.now();
  const bundle = getDiscoveryIndexBundle_({ bypassCache: true });
  const totalMs = Date.now() - t_total;

  console.log("\n=== Cold-Path Results ===");
  console.log(`Total time: ${totalMs}ms`);
  console.log(`Total records: ${bundle.index.length}`);
  console.log("(Check console logs above for rebuild and cache-write timing)");

  return {
    totalMs: totalMs,
    totalRecords: bundle.index.length,
    timestamp: new Date().toISOString()
  };
}

/**
 * Performance benchmark entry point
 * Bypasses bootstrap/list-result caches to measure index cache performance
 * Safe for production use - does not modify records
 */
function benchmarkDiscoveryIndexPerformance() {
  console.log("=== Discovery Index Performance Benchmark ===\n");

  // Measure index retrieval (may hit shared cache or rebuild)
  const t_index = Date.now();
  const bundle = getDiscoveryIndexBundle_();
  const indexMs = Date.now() - t_index;

  // Measure backend search with the retrieved index (normalized params)
  const t_search = Date.now();
  const rawParams = {
    q: "demo",
    products: [],
    events: [],
    page: 1,
    pageSize: 20
  };
  const normalizedParams = normalizeDiscoveryParams_(rawParams);
  const searchResult = buildDiscoveryListResultFromBundle_(bundle, normalizedParams);
  const searchMs = Date.now() - t_search;

  console.log("\n=== Benchmark Results ===");
  console.log(`Index retrieval: ${indexMs}ms`);
  console.log(`Backend search: ${searchMs}ms`);
  console.log(`Total records: ${bundle.index.length}`);
  console.log(`Search results: ${searchResult.totalRows} matches`);

  return {
    indexRetrievalMs: indexMs,
    backendSearchMs: searchMs,
    totalRecords: bundle.index.length,
    searchResults: searchResult.totalRows,
    timestamp: new Date().toISOString()
  };
}

function getDiscoveryLinkOverridesForRange_(range, headerMap, displayData) {
  const rowCount = range.getNumRows();
  const overrides = Array.from({ length: rowCount }, () => ({}));
  const linkHeaders = [
    ENHANCED_CONFIG.COLUMNS.PROD_ARCADE_LINK,
    ENHANCED_CONFIG.COLUMNS.DRUPAL_PAGE_URL,
    ENHANCED_CONFIG.COLUMNS.RHAC_PAGE,
    ENHANCED_CONFIG.COLUMNS.CTA_LINK,
  ];

  const linkCols = [];
  for (const header of linkHeaders) {
    const idx = headerMap[header];
    if (idx != null) linkCols.push(idx);
  }
  if (!linkCols.length) return overrides;

  const allFormulas = range.getFormulas();

  for (let r = 0; r < rowCount; r++) {
    for (const idx of linkCols) {
      const formula = allFormulas[r][idx] || "";
      const displayValue = displayData[r][idx] || "";
      let url = "";

      if (formula && /^=HYPERLINK\(/i.test(formula)) {
        const m = formula.match(/^=HYPERLINK\(\s*"([^"]+)"\s*[,;]\s*/i);
        if (m && m[1]) url = m[1];
      } else if (/^https?:\/\//i.test(displayValue) || (!/\s/.test(displayValue) && /\./.test(displayValue))) {
        url = displayValue;
      }

      overrides[r][idx] = ensureHttps_(url);
    }
  }

  return overrides;
}

function normalizeDiscoveryParams_(params) {
  const q = normalizeSearchText_(params.q || "");
  const qTokens = q ? q.split(/\s+/).filter(Boolean) : [];

  return {
    q: q,
    qTokens: qTokens,
    qGroups: buildSearchGroups_(qTokens),
    qCompact: compactSearchText_(q),
    products: normalizeArray_(params.products).sort(),
    events: normalizeArray_(params.events).sort(),
    tdps: normalizeArray_(params.tdps).sort(),
    marketingPrograms: normalizeArray_(params.marketingPrograms).sort(),
    salesTactics: normalizeArray_(params.salesTactics).sort(),
    creatorNames: normalizeArray_(params.creatorNames).sort(),
    formats: normalizeArray_(params.formats).sort(),
    publishStates: normalizeArray_(params.publishStates).sort(),
    page: Math.max(1, Number(params.page || 1)),
    pageSize: Math.max(1, Number(params.pageSize || DISCOVERY_WEBAPP_CONFIG.PAGE_SIZE)),
  };
}

function getScriptCacheJson_(key) {
  try {
    const raw = CacheService.getScriptCache().get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function putScriptCacheJson_(key, value, seconds) {
  try {
    CacheService.getScriptCache().put(key, JSON.stringify(value), seconds);
  } catch (e) {}
}

function hashString_(input) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.MD5,
    String(input),
    Utilities.Charset.UTF_8
  );
  return bytes
    .map(function(b) {
      const v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? "0" + v : v;
    })
    .join("");
}

function normalizeArray_(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map(normalizeText_).filter(Boolean);
}

function matchesMultiSelect_(value, selectedValues) {
  if (!selectedValues || !selectedValues.length) return true;
  return selectedValues.includes(normalizeText_(value));
}

function addIf_(setObj, value) {
  const v = normalizeText_(value);
  if (v) setObj.add(v);
}

function normalizeValueForUi_(v) {
  if (v == null) return "";
  if (v instanceof Date) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(v).trim();
}

function normalizeText_(value) {
  if (value == null) return "";
  return String(value).replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();
}

function cleanCreatorName_(value) {
  return normalizeText_(value).replace(/[\n\r\t]+/g, " ").trim();
}


function validateRequiredHeaders_(headerMap) {
  const missing = getDiscoveryRequiredHeaders_().filter((name) => headerMap[name] == null);
  if (missing.length) {
    throw new Error("Missing required sheet columns: " + missing.join(", "));
  }
}

function extractUrlFromCell_(range) {
  if (!range) return "";

  try {
    const rt = range.getRichTextValue();
    if (rt) {
      const whole = rt.getLinkUrl();
      if (whole) return ensureHttps_(whole);

      const runs = rt.getRuns ? rt.getRuns() : [];
      for (const run of runs) {
        const u = run.getLinkUrl && run.getLinkUrl();
        if (u) return ensureHttps_(u);
      }
    }
  } catch (e) {}

  try {
    const formula = range.getFormula();
    if (formula && /^=HYPERLINK\(/i.test(formula)) {
      const m = formula.match(/^=HYPERLINK\(\s*"([^"]+)"\s*[,;]\s*/i);
      if (m && m[1]) return ensureHttps_(m[1]);
    }
  } catch (e) {}

  try {
    const v = range.getValue();
    if (typeof v === "string" && v.trim()) return ensureHttps_(v);
  } catch (e) {}

  try {
    return ensureHttps_(range.getDisplayValue());
  } catch (e) {
    return "";
  }
}

function ensureHttps_(s) {
  const t = normalizeText_(s);
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  if (!/\s/.test(t) && t.includes(".")) return "https://" + t;
  return t;
}



function computeIsReadyToUse_(status, productionLink, drupalPageUrl, rhacPage) {
  const canonical = normalizeStatusCanonical(status);
  if (canonical !== ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED && canonical !== ENHANCED_CONFIG.STATUS.DEMO_REVIEWED) return false;
  return !!(productionLink || drupalPageUrl || rhacPage);
}

function computeIsDiscoverable_(status, isReadyToUse) {
  const canonical = normalizeStatusCanonical(status);
  return (canonical === ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED || canonical === ENHANCED_CONFIG.STATUS.DEMO_REVIEWED) && !!isReadyToUse;
}

function compareDiscoveryItems_(a, b) {
  const sa = Number(a.sortPriority || 99);
  const sb = Number(b.sortPriority || 99);

  if (sa !== sb) return sa - sb;

  var ta = a.sortTs ? new Date(a.sortTs).getTime() : 0;
  var tb = b.sortTs ? new Date(b.sortTs).getTime() : 0;
  if (ta || tb) return (tb || 0) - (ta || 0);

  return (Number(b.number) || 0) - (Number(a.number) || 0);
}

/**
 * Numeric publication-timestamp value for sorting Discover section members.
 * sortTs is STATUS_PUBLISHED_TS || STATUS_RECEIVED_TS. Missing or invalid
 * (unparseable) dates return 0 so they sort last in a descending sort.
 */
function discoveryPublishTsValue_(item) {
  if (!item || !item.sortTs) return 0;
  var t = new Date(item.sortTs).getTime();
  return isNaN(t) ? 0 : t;
}

/**
 * Compare two Discover records newest-first by publication timestamp.
 * Deterministic tie-break on Number (desc) so equal/invalid timestamps keep a
 * stable, repeatable order.
 */
function compareByPublishTsDesc_(a, b) {
  var diff = discoveryPublishTsValue_(b) - discoveryPublishTsValue_(a);
  if (diff !== 0) return diff;
  return (Number(b && b.number) || 0) - (Number(a && a.number) || 0);
}

function getDiscoverySortPriority_(discoverStatus) {
  const order = {
    "Featured + Latest": 1,
    "Featured": 1,
  };
  return order[discoverStatus] || 99;
}

function parsePublishStateTags_(publishStates) {
  if (!publishStates) return [];

  const normalized = normalizeText_(publishStates);
  if (!normalized) return [];

  // Split by comma and trim each tag
  const tags = normalized
    .split(',')
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0);

  // Case-insensitive deduplication with canonical display labels
  const canonicalMap = {
    'featured': 'Featured',
    'latest': 'Latest'
  };

  const seen = new Map(); // lowercase -> canonical form
  const unique = [];

  for (let i = 0; i < tags.length; i++) {
    const tag = tags[i];
    const lowerTag = tag.toLowerCase();

    if (!seen.has(lowerTag)) {
      // Use canonical form if known, otherwise preserve original capitalization
      const canonical = canonicalMap[lowerTag] || tag;
      seen.set(lowerTag, canonical);
      unique.push(canonical);
    }
  }

  return unique;
}

/**
 * Build placement lookup map from Placement_Registry sheet
 * Maps Request_Master Number values to placement records
 * @param {Object} options - { spreadsheet, bypassCache }
 * @returns {Object} Map of demoNumber -> [placement objects]
 */
function buildPlacementMap_(options) {
  options = options || {};
  const ss = options.spreadsheet || SpreadsheetApp.getActiveSpreadsheet();

  try {
    const placementSheet = ss.getSheetByName(DISCOVERY_WEBAPP_CONFIG.PLACEMENT_REGISTRY_SHEET);

    if (!placementSheet || placementSheet.getLastRow() <= 1) {
      // Sheet doesn't exist or has only header - return empty map (graceful degradation)
      return {};
    }

    const headerMap = getHeaderMapFromSheet(placementSheet, 1);
    const lastRow = placementSheet.getLastRow();
    const lastCol = placementSheet.getLastColumn();
    const data = placementSheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();

    const map = {}; // { demoNumber: [placement objects] }
    const seenPlacements = new Set(); // Track Placement_ID to prevent duplicates

    for (let i = 0; i < data.length; i++) {
      const row = data[i];

      // Extract fields safely
      const placementId = normalizeText_(row[headerMap["Placement_ID"]] || "");
      const requestIds = normalizeText_(row[headerMap["Request_IDs"]] || "");

      // Skip if no Placement_ID or no Request_IDs
      if (!placementId || !requestIds) continue;

      // Skip if Request_IDs contains non-numeric values (URL_MATCH, MANUAL, etc.)
      if (!/^\d+(\s*,\s*\d+)*$/.test(requestIds)) continue;

      // Parse comma-separated Request_IDs
      const ids = requestIds.split(",").map(function(id) {
        return id.trim();
      }).filter(function(id) {
        return id.length > 0 && /^\d+$/.test(id);
      });

      if (ids.length === 0) continue;

      // Build placement object (only fields needed for display)
      const rawUrl = normalizeText_(row[headerMap["Destination_URL"]] || "");
      // Validate URL structure: reject placeholders, malformed URLs, missing hostnames
      // Apps Script V8 runtime does not support URL constructor, use regex validation
      let validUrl = "";
      if (rawUrl && !rawUrl.match(/\[link removed\]/i) && rawUrl.match(/^https?:\/\//i)) {
        // Regex pattern: protocol + hostname with TLD (domain.tld format minimum)
        // Accepts: https://example.com, http://example.com/path, https://example.com?query, https://example.com#fragment
        // Rejects: http://, https://, http:///, http://?query, http://#fragment, http://localhost
        const hostnamePattern = /^https?:\/\/([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}/;
        if (hostnamePattern.test(rawUrl)) {
          validUrl = ensureHttps_(rawUrl);
        }
      }

      const placement = {
        placementId: placementId,
        placementName: normalizeText_(row[headerMap["Placement_Name"]] || ""),
        placementType: normalizeText_(row[headerMap["Placement_Type"]] || ""),
        destinationUrl: validUrl
      };

      // Add placement to each referenced demo (deduplicate by Placement_ID per demo)
      for (let j = 0; j < ids.length; j++) {
        const demoNumber = ids[j];
        const dedupeKey = demoNumber + ":" + placementId;

        if (seenPlacements.has(dedupeKey)) continue; // Skip duplicate
        seenPlacements.add(dedupeKey);

        if (!map[demoNumber]) {
          map[demoNumber] = [];
        }
        map[demoNumber].push(placement);
      }
    }

    return map;

  } catch (err) {
    // Log error but don't break discovery if Placement_Registry has issues
    console.error("Error building placement map:", err);
    return {};
  }
}

function computeDiscoverStatus_(
  status,
  publishStates,
  featuredStart,
  featuredEnd,
  latestStart,
  latestEnd,
  todayRaw
) {
  const canonical = normalizeStatusCanonical(status);
  if (canonical !== ENHANCED_CONFIG.STATUS.DEMO_PUBLISHED && canonical !== ENHANCED_CONFIG.STATUS.DEMO_REVIEWED) return "";

  const today = stripTime_(todayRaw);
  const inFeatured = isDateInWindow_(today, featuredStart, featuredEnd);
  const inLatest = isDateInWindow_(today, latestStart, latestEnd);

  if (inFeatured && inLatest) return "Featured + Latest";
  if (inFeatured) return "Featured";
  if (inLatest) return "Latest";

  const p = normalizeText_(publishStates).toLowerCase();
  if (p.includes("featured") && p.includes("latest")) return "Featured + Latest";
  if (p.includes("featured")) return "Featured";
  if (p.includes("latest")) return "Latest";

  return "";
}
function parseDateSafe_(value) {
  if (!value) return null;
  if (value instanceof Date && !isNaN(value.getTime())) return stripTime_(value);

  const text = normalizeText_(value);
  if (!text) return null;

  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]) - 1;
    const d = Number(ymd[3]);
    const dt = new Date(y, m, d);

    if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
      return dt;
    }
  }

  const parsed = new Date(text);
  if (isNaN(parsed.getTime())) return null;
  return stripTime_(parsed);
}

function stripTime_(dateObj) {
  return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
}

function isDateInWindow_(dateValue, startDate, endDate) {
  if (!startDate || !endDate) return false;
  return startDate.getTime() <= dateValue.getTime() && dateValue.getTime() <= endDate.getTime();
}

function getActiveEmail_() {
  try {
    return Session.getActiveUser().getEmail() || "";
  } catch (e) {
    return "";
  }
}

function isEditor_(email) {
  const prop =
    PropertiesService.getScriptProperties().getProperty(
      DISCOVERY_WEBAPP_CONFIG.EDITORS_PROP_KEY
    ) || "";

  const allowed = prop
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return !!email && allowed.includes(email.toLowerCase());
}

// =============================================================================
// 🆕 NEW EMAIL & ANALYTICS FUNCTIONS (ADD THESE TO YOUR EXISTING SCRIPT)
// =============================================================================

/**
 * Records analytics events to a Google Sheets analytics sheet
 * Called when users search, select cards, export, etc.
 */
function recordAnalyticsEvent(eventData) {
  try {
    const sheet = getAnalyticsSheet();
    const user = eventData.user || Session.getActiveUser().getEmail() || "";

    var KNOWN_KEYS = {
      timestamp:1, type:1, recordId:1, title:1, product:1,
      tdp:1, creator:1, query:1, sessionId:1, user:1
    };
    var extra = {};
    Object.keys(eventData).forEach(function(k) {
      if (!KNOWN_KEYS[k] && eventData[k] !== "" && eventData[k] !== undefined) {
        extra[k] = eventData[k];
      }
    });
    var details = Object.keys(extra).length ? JSON.stringify(extra) : "";

    sheet.appendRow([
      eventData.timestamp || new Date().toISOString(),
      eventData.type || "unknown",
      eventData.recordId || "",
      eventData.title || "",
      eventData.product || "",
      eventData.tdp || "",
      eventData.creator || "",
      eventData.query || "",
      eventData.sessionId || "",
      user,
      details
    ]);

    return { success: true };
  } catch (error) {
    console.error("Analytics recording failed:", error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Gets or creates the Analytics sheet in the connected spreadsheet
 * Creates headers automatically if sheet doesn't exist
 */
function getAnalyticsSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName("Analytics");
  
  if (!sheet) {
    sheet = spreadsheet.insertSheet("Analytics");
    // Add enhanced headers
    sheet.getRange(1, 1, 1, 11).setValues([[
      "Timestamp", "Event Type", "Record ID", "Arcade Name", "Product",
      "TDP", "Creator", "Search Query",
      "Session ID", "User Email", "Details"
    ]]);

    // Format the header row
    const headerRange = sheet.getRange(1, 1, 1, 11);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#4285f4");
    headerRange.setFontColor("white");
  }
  
  return sheet;
}
function sanitizeEmailText_(value, maxLen) {
  const text = normalizeText_(value);
  return text ? text.slice(0, maxLen || DISCOVERY_WEBAPP_CONFIG.MAX_EMAIL_TEXT_LENGTH) : "";
}

function sanitizeEmailAddress_(value, { allowBlank = false } = {}) {
  const email = normalizeText_(value).toLowerCase();
  if (!email) {
    if (allowBlank) return "";
    throw new Error("Email is required.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Invalid email format.");
  }

  if (DISCOVERY_WEBAPP_CONFIG.ALLOWED_EMAIL_DOMAINS.length) {
    const domain = email.split("@")[1] || "";
    if (!DISCOVERY_WEBAPP_CONFIG.ALLOWED_EMAIL_DOMAINS.includes(domain)) {
      throw new Error("Email domain is not allowed.");
    }
  }

  return email;
}

function sanitizeRecordsForEmail_(records) {
  const list = Array.isArray(records)
    ? records.slice(0, DISCOVERY_WEBAPP_CONFIG.MAX_SELECTED_RECORDS_EMAIL)
    : [];
  return list.map((record) => ({
    title: sanitizeEmailText_(record && record.title, 200),
    product: sanitizeEmailText_(record && record.product, 120),
    tdp: sanitizeEmailText_(record && record.tdp, 160),
    marketingProgram: sanitizeEmailText_(record && record.marketingProgram, 160),
    salesTactic: sanitizeEmailText_(record && record.salesTactic, 160),
    creatorName: sanitizeEmailText_(record && record.creatorName, 120),
    rhacPage: ensureHttps_(record && record.rhacPage),
    drupalPageUrl: ensureHttps_(record && record.drupalPageUrl),
    productionLink: ensureHttps_(record && record.productionLink),
  }));
}

function enforceRateLimit_(bucket) {
  const cache = CacheService.getScriptCache();
  const email = sanitizeEmailAddress_(getActiveEmail_(), { allowBlank: true }) || "anonymous";
  const key = "ratelimit:" + bucket + ":" + hashString_(email);
  const current = Number(cache.get(key) || 0);
  if (current >= DISCOVERY_WEBAPP_CONFIG.MAX_REQUESTS_PER_WINDOW) {
    throw new Error("Too many requests. Please wait a few minutes and try again.");
  }
  cache.put(key, String(current + 1), DISCOVERY_WEBAPP_CONFIG.RATE_LIMIT_WINDOW_SECONDS);
}


/**
 * Sends event package requests with selected arcades to yunjyang@redhat.com
 * Called when users request an event package with their selected arcades
 */
function sendEventPackageRequest(emailData) {
  try {
    enforceRateLimit_("event_request");

    const eventName = sanitizeEmailText_(emailData && emailData.eventName, 160);
    const eventDateRange = sanitizeEmailText_(emailData && emailData.eventDateRange, 120);
    const contactEmail = sanitizeEmailAddress_(emailData && emailData.contactEmail);
    const contactName = sanitizeEmailText_(emailData && emailData.contactName, 120);
    const eventNotes = sanitizeEmailText_(emailData && emailData.eventNotes, 2000);
    const ccEmail = sanitizeEmailAddress_(emailData && emailData.ccEmail, { allowBlank: true });
    const selectedRecords = sanitizeRecordsForEmail_(emailData && emailData.selectedRecords);

    if (!eventName) throw new Error("Event name is required.");
    if (!eventDateRange) throw new Error("Event date range is required.");
    if (!contactName) throw new Error("Contact name is required.");
    if (!selectedRecords.length) throw new Error("Please select at least one arcade.");

    const subject = `Event Package Request - ${eventName} (${selectedRecords.length} Arcade${selectedRecords.length !== 1 ? "s" : ""})`;
    const arcadeList = selectedRecords.map((record, index) => {
      const primaryLink = record.drupalPageUrl || record.rhacPage || record.productionLink || "";
      return `${index + 1}. ${record.title || "Untitled"}
   Product: ${record.product || "N/A"}
   TDP: ${record.tdp || "N/A"}
   Marketing Program: ${record.marketingProgram || "N/A"}
   Sales Tactic: ${record.salesTactic || "N/A"}
   Creator: ${record.creatorName || "N/A"}
   ${primaryLink ? "Link: " + primaryLink : ""}
`;
    }).join("\n");

    const emailBody = `Hello,

I would like to request an event package with the following details:

Event Information:
- Name: ${eventName}
- Date Range: ${eventDateRange}
- Contact Name: ${contactName}
- Contact Email: ${contactEmail}

Selected Arcades (${selectedRecords.length} total):
${arcadeList}${eventNotes ? `
Additional Notes:
${eventNotes}` : ""}

Thank you for your assistance in creating this event package.

Best regards,
${contactName}

---
Sent via Interactive Demo / Arcade Finder`;

    GmailApp.sendEmail("interactive-experiences@redhat.com", subject, emailBody, {
      cc: ccEmail,
      name: `${contactName} via Event Arcade Finder`,
      replyTo: contactEmail,
    });

    return { success: true };
  } catch (error) {
    console.error("Event request email failed:", error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Shares arcade collections via email
 * Called when users share their saved arcade collections with others
 */
function shareArcadeCollection(emailData) {
  try {
    enforceRateLimit_("share_arcades");

    const toEmail = sanitizeEmailAddress_(emailData && emailData.toEmail);
    const fromName = sanitizeEmailText_(emailData && emailData.fromName, 120);
    const fromEmail = sanitizeEmailAddress_(emailData && emailData.fromEmail);
    const message = sanitizeEmailText_(emailData && emailData.message, 2000);
    const ccEmail = sanitizeEmailAddress_(emailData && emailData.ccEmail, { allowBlank: true });
    const savedRecords = sanitizeRecordsForEmail_(emailData && emailData.savedRecords);

    if (!fromName) throw new Error("Sender name is required.");
    if (!savedRecords.length) throw new Error("No saved arcades to share.");

    const subject = `${fromName} shared arcade demos with you (${savedRecords.length} item${savedRecords.length !== 1 ? "s" : ""})`;
    const arcadeList = savedRecords.map((record, index) => {
      const primaryLink = record.drupalPageUrl || record.rhacPage || record.productionLink || "";
      return `${index + 1}. ${record.title || "Untitled"}
   Product: ${record.product || "N/A"}
   TDP: ${record.tdp || "N/A"}
   Creator: ${record.creatorName || "N/A"}
   ${primaryLink ? "Link: " + primaryLink : ""}
`;
    }).join("\n");

    const emailBody = `Hello,

${fromName} has shared ${savedRecords.length} arcade demo${savedRecords.length !== 1 ? "s" : ""} with you from the Interactive Demo / Arcade Finder.

${message || "I wanted to share these helpful arcade demos with you!"}

Shared Arcade Demos:
${arcadeList}
Best regards,
${fromName}

---
Shared via Interactive Demo / Arcade Finder`;

    GmailApp.sendEmail(toEmail, subject, emailBody, {
      cc: ccEmail,
      name: `${fromName} via Event Arcade Finder`,
      replyTo: fromEmail,
    });

    return { success: true };
  } catch (error) {
    console.error("Share email failed:", error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Submits user feedback via email
 * Called when users submit feedback about the application
 */
function submitFeedback(emailData) {
  try {
    enforceRateLimit_("feedback");

    const feedbackType = sanitizeEmailText_(emailData && emailData.feedbackType, 80);
    const feedbackSubject = sanitizeEmailText_(emailData && emailData.subject, 160);
    const message = sanitizeEmailText_(emailData && emailData.message, 3000);
    const userEmail = sanitizeEmailAddress_(emailData && emailData.email, { allowBlank: true });
    const timestamp = sanitizeEmailText_(emailData && emailData.timestamp, 80);
    const userAgent = sanitizeEmailText_(emailData && emailData.userAgent, 400);
    const url = sanitizeEmailText_(emailData && emailData.url, 400);

    if (!feedbackType) throw new Error("Feedback type is required.");
    if (!feedbackSubject) throw new Error("Feedback subject is required.");
    if (!message) throw new Error("Feedback message is required.");

    const subject = `Feedback: ${feedbackType} - ${feedbackSubject}`;
    const emailBody = `New feedback received from the Interactive Demo / Arcade Finder:

Feedback Type: ${feedbackType}
Subject: ${feedbackSubject}
Contact Email: ${userEmail || "Not provided"}
Submitted: ${timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString()}

Message:
${message}

---
Technical Details:
URL: ${url}
User Agent: ${userAgent}
Timestamp: ${timestamp}

---
Sent via Interactive Demo / Arcade Finder`;

    GmailApp.sendEmail("interactive-experiences@redhat.com", subject, emailBody, {
      replyTo: userEmail || undefined,
      name: "Event Arcade Finder Feedback",
    });

    return { success: true };
  } catch (error) {
    console.error("Feedback submission failed:", error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Test function to verify Google Apps Script setup is working
 * Run this function in Apps Script to test permissions and connectivity
 */
function testSetup() {
  try {
    // Test analytics sheet creation
    const sheet = getAnalyticsSheet();
    console.log("✅ Analytics sheet created/accessed successfully");
    
    // Test email permissions
    const testEmail = GmailApp.getInboxThreads(0, 1);
    console.log("✅ Gmail permissions working");
    
    // Test existing spreadsheet access
    const masterSheet = getMasterSheet_();
    console.log("✅ Master sheet access working");
    
    return { 
      success: true, 
      message: "Setup test completed successfully! All permissions are working.",
      analyticsSheet: sheet.getName(),
      masterSheet: masterSheet.getName(),
      emailPermissions: "OK"
    };
  } catch (error) {
    console.error("❌ Setup test failed:", error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Function to get analytics summary
 * Returns a summary of recent analytics data
 */
function getAnalyticsSummary(days = 7) {
  try {
    const sheet = getAnalyticsSheet();
    const data = sheet.getDataRange().getValues();
    
    if (data.length <= 1) {
      return { totalEvents: 0, summary: "No analytics data yet" };
    }
    
    const headers = data[0];
    const rows = data.slice(1);
    
    // Filter for recent data
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    const recentEvents = rows.filter(row => {
      const timestamp = new Date(row[0]);
      return timestamp >= cutoffDate;
    });
    
    const eventTypes = {};
    recentEvents.forEach(row => {
      const eventType = row[1];
      eventTypes[eventType] = (eventTypes[eventType] || 0) + 1;
    });
    
    return {
      totalEvents: recentEvents.length,
      totalAllTime: rows.length,
      eventTypes: eventTypes,
      daysAnalyzed: days
    };
  } catch (error) {
    console.error("Analytics summary failed:", error);
    return { error: error.toString() };
  }
}

/**
 * Tests email sending functionality specifically
 * Sends a test feedback email to debug delivery issues
 */
function testEmailSending() {
  try {
    console.log("🧪 Testing email sending functionality...");
    
    // Test basic Gmail permissions
    GmailApp.getInboxThreads(0, 1);
    console.log("✅ Gmail API access confirmed");
    
    // Send a test feedback email
    const testEmailData = {
      feedbackType: "test",
      subject: "Test Email from Event Arcade Finder",
      message: "This is a test email to verify email delivery is working correctly.",
      email: "test-user@example.com",
      timestamp: new Date().toISOString(),
      userAgent: "Test Browser",
      url: "https://test.example.com"
    };
    
    console.log("📧 Attempting to send test email...");
    const result = submitFeedback(testEmailData);
    console.log("✅ Test email sent successfully:", result);
    
    return { 
      success: true, 
      message: "Test email sent successfully to yunjyang@redhat.com! Check your inbox.",
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error("❌ Email sending test failed:", error);
    return { success: false, error: error.toString(), message: "Email sending failed - check permissions" };
  }
}

/**
 * Compact Index Cache - Strategy B Implementation
 * Caches recordMap + facetMaps + sortedRecordIds + searchIndex
 * Reconstructs index array on retrieval
 *
 * Featured/Latest Date-Boundary Safeguard:
 * 5-minute TTL ensures time-based features (Featured/Latest) refresh appropriately.
 * Cache expiration prevents stale date boundaries from persisting beyond intended freshness.
 * Short TTL balances performance gain with time-sensitive data accuracy.
 */

const COMPACT_CACHE_MANIFEST_SCHEMA = 1;
const COMPACT_CACHE_TTL_SECONDS = 300; // 5 minutes - balances performance with time-based feature freshness
const COMPACT_CACHE_CHUNK_SIZE = 92160; // 90KB in bytes

/**
 * Compact bundle by removing redundant index array
 */
function compactBundle_(bundle) {
  return {
    r: bundle.recordMap,
    f: bundle.facetMaps,
    s: bundle.searchIndex,
    o: bundle.sortedRecordIds,
    e: bundle.expiresAt // Preserve expiration deadline
  };
}

/**
 * Reconstruct full bundle from compact format
 */
function reconstructBundle_(compact) {
  return {
    index: compact.o.map(function(id) { return compact.r[id]; }),
    recordMap: compact.r,
    facetMaps: compact.f,
    sortedRecordIds: compact.o,
    searchIndex: compact.s,
    expiresAt: compact.e // Restore expiration deadline
  };
}

/**
 * Read compact index cache
 * Returns full bundle or null on any failure
 */
function readCompactIndexCache_(versionKey) {
  try {
    const cache = CacheService.getScriptCache();
    const manifestKey = "idx_manifest:" + versionKey;

    // Read and validate manifest
    const manifestRaw = cache.get(manifestKey);
    if (!manifestRaw) return null;

    const manifest = JSON.parse(manifestRaw);
    if (!manifest || manifest.schema !== COMPACT_CACHE_MANIFEST_SCHEMA) return null;
    if (manifest.v !== versionKey) return null;
    if (!manifest.gen) return null; // Generation ID required
    if (!manifest.chunks || manifest.chunks < 1) return null;

    // Read all generation-specific chunks with missing chunk detection
    const chunks = [];
    const missingChunks = [];
    for (var i = 0; i < manifest.chunks; i++) {
      // Use generation-specific chunk key to prevent concurrent write mixing
      const chunkKey = "idx_chunk:" + manifest.gen + "_" + i;
      const chunk = cache.get(chunkKey);
      if (!chunk) {
        missingChunks.push(i);
      }
      chunks.push(chunk || "");
    }

    // Fail if any chunks missing
    if (missingChunks.length > 0) {
      return null;
    }

    // Reassemble compressed payload
    const compressedPayload = chunks.join("");
    if (!compressedPayload) return null;

    // Base64 decode
    const compressedBytes = Utilities.base64Decode(compressedPayload);

    // Gzip decompress
    const decompressed = Utilities.ungzip(Utilities.newBlob(compressedBytes, 'application/gzip'));
    const json = decompressed.getDataAsString();

    // JSON parse
    const compact = JSON.parse(json);
    if (!compact || !compact.r || !compact.f || !compact.s || !compact.o) {
      return null;
    }

    // Reconstruct full bundle
    const bundle = reconstructBundle_(compact);

    // Validate reconstruction - check that all sortedRecordIds exist in recordMap
    if (!bundle.index || bundle.index.length !== bundle.sortedRecordIds.length) {
      return null;
    }

    // Validate that all referenced records exist and are valid
    for (var i = 0; i < bundle.sortedRecordIds.length; i++) {
      const recordId = bundle.sortedRecordIds[i];
      const record = bundle.recordMap[recordId];
      if (!record || !record.recordId) {
        return null; // Invalid or missing record
      }
    }

    // Reject missing, invalid, or expired expiresAt
    if (!bundle.expiresAt || typeof bundle.expiresAt !== 'number' || bundle.expiresAt <= 0) {
      return null;
    }

    if (Date.now() > bundle.expiresAt) {
      return null; // Expired
    }

    return bundle;

  } catch (e) {
    // All failures fall back to index rebuild
    return null;
  }
}

/**
 * Write compact index cache with Featured/Latest date-boundary awareness
 * Suppresses all errors (write failures don't break read path)
 */
function writeCompactIndexCache_(versionKey, bundle) {
  try {
    const cache = CacheService.getScriptCache();

    // Check if version changed during build (skip write if stale)
    const sh = getMasterSheet_();
    const currentVersion = getDiscoverySheetVersion_(sh);
    if (currentVersion !== versionKey) {
      return; // Skip write - data changed during build
    }

    // Skip if already expired
    if (!bundle.expiresAt || Date.now() > bundle.expiresAt) {
      return;
    }

    // Use remaining time until bundle.expiresAt
    const remainingMs = bundle.expiresAt - Date.now();
    const ttlSeconds = Math.max(1, Math.floor(remainingMs / 1000));

    // Generate unique generation ID to prevent concurrent write mixing
    const generationId = versionKey + ":" + Utilities.getUuid();

    // Compact bundle (remove index array)
    const compact = compactBundle_(bundle);

    // Serialize and compress
    const json = JSON.stringify(compact);
    const compressed = Utilities.gzip(Utilities.newBlob(json, 'text/plain', 'UTF-8'));
    const compressedPayload = Utilities.base64Encode(compressed.getBytes());

    // Calculate chunk count
    const payloadBytes = Utilities.newBlob(compressedPayload, 'text/plain', 'UTF-8').getBytes().length;
    const chunksNeeded = Math.ceil(payloadBytes / COMPACT_CACHE_CHUNK_SIZE);

    // Write all generation-specific chunks BEFORE publishing manifest
    for (var i = 0; i < chunksNeeded; i++) {
      const start = i * COMPACT_CACHE_CHUNK_SIZE;
      const end = Math.min(start + COMPACT_CACHE_CHUNK_SIZE, compressedPayload.length);
      const chunk = compressedPayload.substring(start, end);
      // Use generation-specific chunk key to prevent concurrent write mixing
      const chunkKey = "idx_chunk:" + generationId + "_" + i;
      cache.put(chunkKey, chunk, ttlSeconds);
    }

    // Publish manifest AFTER all chunks written (atomic publication)
    // Manifest references generation-specific chunks
    const manifest = {
      v: versionKey,
      gen: generationId, // Generation ID for chunk lookup
      chunks: chunksNeeded,
      ts: Date.now(),
      schema: COMPACT_CACHE_MANIFEST_SCHEMA
    };
    const manifestKey = "idx_manifest:" + versionKey;
    cache.put(manifestKey, JSON.stringify(manifest), ttlSeconds);

  } catch (e) {
    // Suppress all errors - cache write failures don't break read path
  }
}

/**
 * Calculate TTL that respects Featured/Latest date boundaries
 * Returns seconds until next midnight (capped at 5 minutes)
 */
function calculateDateBoundaryTTL_() {
  try {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setHours(24, 0, 0, 0); // Next midnight

    const secondsUntilMidnight = Math.floor((tomorrow.getTime() - now.getTime()) / 1000);

    // Cap at 5 minutes to balance performance and freshness
    return Math.min(secondsUntilMidnight, COMPACT_CACHE_TTL_SECONDS);
  } catch (e) {
    // Fall back to default TTL on error
    return COMPACT_CACHE_TTL_SECONDS;
  }
}