/**
 * package-5a-discover-view.test.js
 * Tests for Package 5A: Discover View
 * Run with: npm test
 */

const fs = require('fs');
const path = require('path');

// Read source files
const discoveryWebAppPath = path.join(__dirname, '..', 'DiscoveryWebApp.js');
const discoveryWebAppContent = fs.readFileSync(discoveryWebAppPath, 'utf8');

const discoveryJsPath = path.join(__dirname, '..', 'discovery_js.html');
const discoveryJsContent = fs.readFileSync(discoveryJsPath, 'utf8');

// Test results
const results = {
  passed: 0,
  failed: 0,
  tests: []
};

function test(name, fn) {
  try {
    fn();
    results.passed++;
    results.tests.push({ name, status: 'PASS' });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.failed++;
    results.tests.push({ name, status: 'FAIL', error: e.message });
    console.log(`✗ ${name}`);
    console.log(`  Error: ${e.message}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertContains(haystack, needle, message) {
  if (!haystack.includes(needle)) {
    throw new Error(message || `Expected content to include "${needle}"`);
  }
}

function assertMatches(haystack, regex, message) {
  if (!regex.test(haystack)) {
    throw new Error(message || `Expected content to match ${regex}`);
  }
}

// Load production functions for behavioral tests
const { loadAppsScriptFile } = require('./node-loader.js');
const config = loadAppsScriptFile('./RM_Config.js');
global.ENHANCED_CONFIG = config.ENHANCED_CONFIG;
const utils = loadAppsScriptFile('./RM_Utils.js');
global.normalizeText_ = utils.normalizeText_;
const webapp = loadAppsScriptFile('./DiscoveryWebApp.js');

console.log('\n=== Package 5A: Discover View Tests ===\n');

// Behavioral tests - execute actual production functions
test('parsePublishStateTags_() handles empty input', () => {
  const result = webapp.parsePublishStateTags_(null);
  assert(Array.isArray(result), 'Should return array');
  assert(result.length === 0, 'Should return empty array for null');

  const result2 = webapp.parsePublishStateTags_('');
  assert(result2.length === 0, 'Should return empty array for empty string');
});

test('parsePublishStateTags_() parses single tag', () => {
  const result = webapp.parsePublishStateTags_('Featured');
  assert(Array.isArray(result), 'Should return array');
  assert(result.length === 1, 'Should have one tag');
  assert(result[0] === 'Featured', 'Should preserve Featured capitalization');
});

test('parsePublishStateTags_() parses comma-separated tags', () => {
  const result = webapp.parsePublishStateTags_('Featured, Latest');
  assert(result.length === 2, 'Should have two tags');
  assert(result[0] === 'Featured', 'First tag should be Featured');
  assert(result[1] === 'Latest', 'Second tag should be Latest');
});

test('parsePublishStateTags_() deduplicates case-insensitively', () => {
  const result = webapp.parsePublishStateTags_('Featured, featured, FEATURED');
  assert(result.length === 1, `Should deduplicate to one tag, got ${result.length}: ${JSON.stringify(result)}`);
  assert(result[0] === 'Featured', `Should use canonical capitalization, got ${result[0]}`);
});

test('parsePublishStateTags_() preserves canonical forms', () => {
  const result = webapp.parsePublishStateTags_('latest, Featured');
  assert(result.length === 2, 'Should have two tags');
  assert(result[0] === 'Latest', 'latest should become Latest');
  assert(result[1] === 'Featured', 'Featured should stay Featured');
});

test('parsePublishStateTags_() preserves custom tag capitalization', () => {
  const result = webapp.parsePublishStateTags_('Summit 2026, Custom Tag');
  assert(result.length === 2, 'Should have two tags');
  assert(result[0] === 'Summit 2026', 'Should preserve custom tag capitalization');
  assert(result[1] === 'Custom Tag', 'Should preserve second custom tag');
});

test('parsePublishStateTags_() handles whitespace', () => {
  const result = webapp.parsePublishStateTags_('  Featured  ,  Latest  ');
  assert(result.length === 2, 'Should handle whitespace around tags');
  assert(result[0] === 'Featured', 'Should trim whitespace');
  assert(result[1] === 'Latest', 'Should trim second tag');
});

// Cross-record tag normalization tests
test('addPublishStateTagToFacetMap_() uses lowercase keys', () => {
  assertContains(
    discoveryWebAppContent,
    'function addPublishStateTagToFacetMap_',
    'addPublishStateTagToFacetMap_ function should exist'
  );
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function addPublishStateTagToFacetMap_'),
    discoveryWebAppContent.indexOf('function addPublishStateTagToFacetMap_') + 300
  );
  assertContains(funcBody, '.toLowerCase()', 'Should use lowercase for facet map key');
});

test('publishStateTags facet uses case-insensitive grouping', () => {
  assertContains(
    discoveryWebAppContent,
    'addPublishStateTagToFacetMap_(facetMaps.publishStateTags',
    'Should use addPublishStateTagToFacetMap_ for publishStateTags facet'
  );
});

test('getFacetRecordIds_() supports case-insensitive mode', () => {
  const funcDef = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function getFacetRecordIds_'),
    discoveryWebAppContent.indexOf('function getFacetRecordIds_') + 500
  );
  assertContains(funcDef, 'caseInsensitive', 'Should have caseInsensitive parameter');
  assertContains(funcDef, '.toLowerCase()', 'Should use lowercase when case-insensitive');
});

test('publishStates filter uses case-insensitive lookup', () => {
  assertMatches(
    discoveryWebAppContent,
    /getFacetRecordIds_\(facetMaps\.publishStateTags.*true\)/,
    'Should pass true for case-insensitive flag when filtering publishStateTags'
  );
});

// Cache schema version tests
test('Cache schema version incremented to 6', () => {
  const versionMatch = discoveryWebAppContent.match(/const DISCOVERY_CACHE_SCHEMA_VERSION = (\d+)/);
  assert(versionMatch, 'DISCOVERY_CACHE_SCHEMA_VERSION constant should exist');
  const version = parseInt(versionMatch[1], 10);
  assert(version === 6, `Cache schema version should be 6 (UX refinement removed 8-record limit), got ${version}`);
});

test('Cache version comment documents version history', () => {
  assertContains(
    discoveryWebAppContent,
    'Version 4',
    'Version 4 comment should exist'
  );
  assertContains(
    discoveryWebAppContent,
    'Version 5',
    'Version 5 comment should exist'
  );
  assertContains(
    discoveryWebAppContent,
    'Version 6',
    'Version 6 comment should exist'
  );
  assertContains(
    discoveryWebAppContent,
    '8-record limit',
    'Version 6 comment should mention 8-record limit removal'
  );
});

// parsePublishStateTags_ function tests
test('parsePublishStateTags_ function exists', () => {
  assertContains(
    discoveryWebAppContent,
    'function parsePublishStateTags_',
    'parsePublishStateTags_ function should be defined'
  );
});

test('parsePublishStateTags_ handles empty input', () => {
  assertContains(
    discoveryWebAppContent,
    'if (!publishStates) return []',
    'Should return empty array for falsy input'
  );
});

test('parsePublishStateTags_ splits by comma', () => {
  assertContains(
    discoveryWebAppContent,
    ".split(',')",
    'Should split tags by comma'
  );
});

test('parsePublishStateTags_ normalizes tags', () => {
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function parsePublishStateTags_'),
    discoveryWebAppContent.indexOf('function parsePublishStateTags_') + 600
  );
  assertContains(funcBody, '.trim()', 'Should trim whitespace from tags');
  assertContains(funcBody, 'normalizeText_', 'Should normalize tag text');
});

test('parsePublishStateTags_ deduplicates tags', () => {
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function parsePublishStateTags_'),
    discoveryWebAppContent.indexOf('function parsePublishStateTags_') + 600
  );
  assertContains(funcBody, 'seen', 'Should use Set for deduplication');
  assertContains(funcBody, 'unique', 'Should build unique array');
});

// Record model tests
test('Record includes publishStateTags field', () => {
  assertMatches(
    discoveryWebAppContent,
    /publishStateTags[,\s]/,
    'Record object should include publishStateTags field'
  );
});

test('parsePublishStateTags_ called for each record', () => {
  assertContains(
    discoveryWebAppContent,
    'parsePublishStateTags_(publishStates)',
    'Should call parsePublishStateTags_ with publishStates value'
  );
});

// Backend filter support tests
test('normalizeDiscoveryParams_ includes publishStates', () => {
  const normalizeFunc = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function normalizeDiscoveryParams_'),
    discoveryWebAppContent.indexOf('function normalizeDiscoveryParams_') + 1000
  );
  assertContains(normalizeFunc, 'publishStates:', 'Should include publishStates in normalized params');
  assertContains(normalizeFunc, 'normalizeArray_(params.publishStates)', 'Should normalize publishStates array');
});

test('facetMaps includes publishStateTags', () => {
  const facetMapsDeclaration = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('const facetMaps = {'),
    discoveryWebAppContent.indexOf('const facetMaps = {') + 300
  );
  assertContains(facetMapsDeclaration, 'publishStateTags:', 'facetMaps should include publishStateTags');
});

test('Request_Master records added to publishStateTags facet map', () => {
  assertContains(
    discoveryWebAppContent,
    'const publishStateTags = item.publishStateTags',
    'Should extract publishStateTags from item'
  );
  assertMatches(
    discoveryWebAppContent,
    /addPublishStateTagToFacetMap_\(facetMaps\.publishStateTags.*publishStateTags\[t\]/,
    'Should add each tag to facet map'
  );
});

test('YouTube records added to publishStateTags facet map', () => {
  const ytSection = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('var ytSheet ='),
    discoveryWebAppContent.indexOf('var ytSheet =') + 2500
  );
  assertContains(ytSection, 'ytPublishStateTags', 'Should handle YouTube publishStateTags');
  assertMatches(
    ytSection,
    /addPublishStateTagToFacetMap_\(facetMaps\.publishStateTags.*ytPublishStateTags/,
    'Should add YouTube tags to facet map'
  );
});

test('buildDiscoveryListResultFromBundle_ filters by publishStateTags', () => {
  const buildFunc = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function buildDiscoveryListResultFromBundle_'),
    discoveryWebAppContent.indexOf('function buildDiscoveryListResultFromBundle_') + 2000
  );
  assertContains(buildFunc, 'const publishStates = normalized.publishStates', 'Should extract publishStates');
  assertContains(buildFunc, 'facetMaps.publishStateTags, publishStates', 'Should apply publishStateTags filtering');
});

// getDiscoverSections endpoint tests
test('getDiscoverSections function defined', () => {
  assertContains(
    discoveryWebAppContent,
    'function getDiscoverSections()',
    'getDiscoverSections function should exist'
  );
});

test('getDiscoverSections uses cache with expiresAt', () => {
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function getDiscoverSections()'),
    discoveryWebAppContent.indexOf('function getDiscoverSections()') + 3500
  );
  assertContains(funcBody, 'expiresAt', 'Should include expiresAt tracking');
  assertContains(funcBody, 'getScriptCacheJson_', 'Should read from cache');
  assertContains(funcBody, 'putScriptCacheJson_', 'Should write to cache');
});

test('getDiscoverSections maps Latest to Recently Added', () => {
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function getDiscoverSections()'),
    discoveryWebAppContent.indexOf('function getDiscoverSections()') + 3500
  );
  assertContains(funcBody, "'latest': 'Recently Added'", 'Should map latest to Recently Added display label');
});

test('getDiscoverSections loads all section records', () => {
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function getDiscoverSections()'),
    discoveryWebAppContent.indexOf('function getDiscoverSections()') + 3500
  );
  assertContains(funcBody, 'recordIds.length', 'Should iterate through all recordIds (UX refinement removed 8-record limit)');
});

test('getDiscoverSections sorts Featured first, Latest second', () => {
  const funcBody = discoveryWebAppContent.substring(
    discoveryWebAppContent.indexOf('function getDiscoverSections()'),
    discoveryWebAppContent.indexOf('function getDiscoverSections()') + 3500
  );
  assertContains(funcBody, "tag === 'featured'", 'Should check for featured tag');
  assertContains(funcBody, "tag === 'latest'", 'Should check for latest tag');
  assertContains(funcBody, 'localeCompare', 'Should sort other tags alphabetically');
});

// Frontend filter integration tests
test('filterState includes publishStates', () => {
  assertContains(
    discoveryJsContent,
    'publishStates: []',
    'filterState should include publishStates array'
  );
});

test('getFilters() includes publishStates', () => {
  const getFiltersFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function getFilters('),
    discoveryJsContent.indexOf('function getFilters(') + 500
  );
  assertContains(getFiltersFunc, 'publishStates: filterState.publishStates', 'getFilters should return publishStates');
});

test('buildFilterStateObject_() includes publishStates', () => {
  const buildFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function buildFilterStateObject_()'),
    discoveryJsContent.indexOf('function buildFilterStateObject_()') + 800
  );
  assertContains(buildFunc, 'publishStates', 'buildFilterStateObject_ should handle publishStates');
});

test('applyStateParams_() restores publishStates', () => {
  const applyFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function applyStateParams_('),
    discoveryJsContent.indexOf('function applyStateParams_(') + 2500
  );
  assertContains(applyFunc, 'params.publishStates', 'applyStateParams_ should restore publishStates from URL');
  assertContains(applyFunc, 'filterState.publishStates', 'Should set filterState.publishStates');
});

test('resetFilters() clears publishStates', () => {
  const resetFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function resetFilters()'),
    discoveryJsContent.indexOf('function resetFilters()') + 600
  );
  assertContains(resetFunc, 'filterState.publishStates = []', 'resetFilters should clear publishStates');
});

test('renderAppliedFilters() shows publishStates chips', () => {
  const renderFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function renderAppliedFilters()'),
    discoveryJsContent.indexOf('function renderAppliedFilters()') + 1800
  );
  assertContains(renderFunc, 'filterState.publishStates', 'renderAppliedFilters should handle publishStates');
  assertContains(renderFunc, 'Section:', 'Should label publishStates chips as Section');
  assertContains(renderFunc, 'getPublishStateDisplayLabel_', 'Should use helper to get display labels');
});

// View switching tests
test('switchView function defined', () => {
  assertContains(
    discoveryJsContent,
    'function switchView(view, suppressHistory)',
    'switchView function should exist with suppressHistory parameter'
  );
});

test('CURRENT_VIEW defaults to discover', () => {
  assertContains(
    discoveryJsContent,
    "let CURRENT_VIEW = 'discover'",
    'CURRENT_VIEW should default to discover (UX refinement)'
  );
});

test('switchView calls renderDiscoverView for discover', () => {
  const switchFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function switchView(view, suppressHistory)'),
    discoveryJsContent.indexOf('function switchView(view, suppressHistory)') + 4500
  );
  assertContains(switchFunc, 'renderDiscoverView()', 'Should call renderDiscoverView for discover view');
});

// Discover view rendering tests
test('renderDiscoverView function defined', () => {
  assertContains(
    discoveryJsContent,
    'function renderDiscoverView()',
    'renderDiscoverView function should exist'
  );
});

test('renderDiscoverView uses requestDiscoverSectionsInBackground_', () => {
  const renderFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function renderDiscoverView()'),
    discoveryJsContent.indexOf('function renderDiscoverView()') + 1500
  );
  assertContains(renderFunc, 'requestDiscoverSectionsInBackground_', 'Should use requestDiscoverSectionsInBackground_ for fetching');
  assertContains(renderFunc, 'getCachedDiscoverSections_', 'Should check client cache');
});

test('renderDiscoverView checks expiration', () => {
  const renderFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function renderDiscoverView()'),
    discoveryJsContent.indexOf('function renderDiscoverView()') + 1200
  );
  assertContains(renderFunc, 'expiresAt', 'Should check expiresAt');
  assertContains(renderFunc, 'Date.now()', 'Should compare with current time');
});

test('renderDiscoverSections_ populates RECORD_CACHE', () => {
  const renderFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function renderDiscoverSections_'),
    discoveryJsContent.indexOf('function renderDiscoverSections_') + 4500
  );
  assertContains(renderFunc, 'RECORD_CACHE.set', 'Should populate RECORD_CACHE with records');
});

// View all functionality tests
test('viewAllForTag_ function defined', () => {
  assertContains(
    discoveryJsContent,
    'function viewAllForTag_(tag)',
    'viewAllForTag_ function should exist'
  );
});

test('Carousel navigation uses data attributes', () => {
  assertContains(
    discoveryJsContent,
    'data-section',
    'Should use data-section attribute for carousel'
  );
  assertContains(
    discoveryJsContent,
    "getAttribute('data-section')",
    'Should read section from data attribute'
  );
  assertContains(
    discoveryJsContent,
    'carouselBtn',
    'Should have carousel button class'
  );
});

test('viewAllForTag_ clears search text', () => {
  const funcBody = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function viewAllForTag_('),
    discoveryJsContent.indexOf('function viewAllForTag_(') + 900
  );
  assertContains(funcBody, ".value = ''", 'Should clear search input');
});

test('viewAllForTag_ clears all other filters', () => {
  const funcBody = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function viewAllForTag_('),
    discoveryJsContent.indexOf('function viewAllForTag_(') + 900
  );
  assertContains(funcBody, 'FILTER_DEFS.forEach', 'Should iterate through filter definitions');
  assertContains(funcBody, '= []', 'Should clear filter arrays');
});

test('viewAllForTag_ applies publishStates filter', () => {
  const funcBody = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function viewAllForTag_('),
    discoveryJsContent.indexOf('function viewAllForTag_(') + 900
  );
  assertContains(funcBody, 'filterState.publishStates = [tag]', 'Should set publishStates filter to clicked tag');
});

test('viewAllForTag_ switches to catalog', () => {
  const funcBody = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function viewAllForTag_('),
    discoveryJsContent.indexOf('function viewAllForTag_(') + 900
  );
  assertContains(funcBody, "switchView('catalog')", 'Should switch to catalog view');
});

test('viewAllForTag_ calls applySearchNow', () => {
  const funcBody = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function viewAllForTag_('),
    discoveryJsContent.indexOf('function viewAllForTag_(') + 900
  );
  assertContains(funcBody, 'applySearchNow()', 'Should apply the search/filter');
});

// Search from Discover tests
test('applySearchNow switches to catalog from Discover', () => {
  const applyFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function applySearchNow()'),
    discoveryJsContent.indexOf('function applySearchNow()') + 600
  );
  assertContains(applyFunc, "CURRENT_VIEW === 'discover'", 'Should check if in discover view');
  assertContains(applyFunc, "switchView('catalog')", 'Should switch to catalog before searching');
});

// URL and browser history state tests
test('buildFilterStateObject_() includes view state', () => {
  const buildFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function buildFilterStateObject_()'),
    discoveryJsContent.indexOf('function buildFilterStateObject_()') + 1200
  );
  assertContains(buildFunc, "CURRENT_VIEW === 'catalog'", 'Should check current view (catalog explicit)');
  assertContains(buildFunc, "state.view = 'catalog'", 'Should set view in state when catalog');
  assertContains(buildFunc, "CURRENT_VIEW === 'discover'", 'Should check for discover with filters');
});

test('applyStateParams_() restores view state', () => {
  const applyFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function applyStateParams_(params)'),
    discoveryJsContent.indexOf('function applyStateParams_(params)') + 1800
  );
  assertContains(applyFunc, "params.view", 'Should check view parameter');
  assertContains(applyFunc, "switchView(targetView, true)", 'Should call switchView with suppressHistory=true to restore view');
});

test('applyStateParams_() clears stale filters', () => {
  const applyFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function applyStateParams_(params)'),
    discoveryJsContent.indexOf('function applyStateParams_(params)') + 2500
  );
  assertContains(applyFunc, 'filterState[def.key] = []', 'Should clear filters not in restored state');
});

test('switchView() pushes history state', () => {
  const switchFunc = discoveryJsContent.substring(
    discoveryJsContent.indexOf('function switchView(view, suppressHistory)'),
    discoveryJsContent.indexOf('function switchView(view, suppressHistory)') + 4500
  );
  assertContains(switchFunc, 'pushFilterStateToHash_', 'Should push history state after view change');
  assertContains(switchFunc, '!SUPPRESS_HISTORY_PUSH', 'Should check suppression flag');
  assertContains(switchFunc, 'flagSetByUs', 'Should track if flag was set by this call');
});

// Summary
console.log(`\n=== TEST SUMMARY ===`);
console.log(`Total: ${results.passed + results.failed}`);
console.log(`Passed: ${results.passed}`);
console.log(`Failed: ${results.failed}`);

if (results.failed > 0) {
  console.log(`\n✗ Some Package 5A tests failed`);
  process.exit(1);
} else {
  console.log(`\n✓ All Package 5A tests passed`);
}
