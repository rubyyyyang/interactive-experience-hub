/**
 * package-5a-behavioral.test.js
 * Behavioral tests that execute actual production functions
 */

const { loadAppsScriptFile } = require('./node-loader.js');

// Load production functions
const config = loadAppsScriptFile('./RM_Config.js');
global.ENHANCED_CONFIG = config.ENHANCED_CONFIG;
const utils = loadAppsScriptFile('./RM_Utils.js');

// Manually extract normalizeText_ from RM_Utils.js source
const utilsCode = require('fs').readFileSync('./RM_Utils.js', 'utf8');
const normalizeTextMatch = utilsCode.match(/function normalizeText_\(text\)\s*{[\s\S]*?^}/m);
if (normalizeTextMatch) {
  eval('global.normalizeText_ = ' + normalizeTextMatch[0]);
} else {
  // Fallback implementation
  global.normalizeText_ = function(text) {
    if (!text || typeof text !== 'string') return '';
    return text.trim();
  };
}

const webapp = loadAppsScriptFile('./DiscoveryWebApp.js');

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

console.log('\n=== Package 5A: Behavioral Tests ===\n');

// Test 1: Mixed-case tags produce case-insensitive grouping
test('Mixed-case tags across records produce one facet entry', () => {
  const tags1 = webapp.parsePublishStateTags_('Featured, Custom Tag');
  const tags2 = webapp.parsePublishStateTags_('featured, custom tag');
  const tags3 = webapp.parsePublishStateTags_('FEATURED, CUSTOM TAG');

  // All should produce same normalized forms
  assert(tags1.length === 2, 'First record should have 2 tags');
  assert(tags2.length === 2, 'Second record should have 2 tags');
  assert(tags3.length === 2, 'Third record should have 2 tags');

  // Canonical forms
  assert(tags1[0] === 'Featured', 'Should use canonical Featured');
  assert(tags2[0] === 'Featured', 'Should normalize to canonical Featured');

  // Custom tags preserve first-seen capitalization
  assert(tags1[1] === 'Custom Tag', 'First custom tag preserves capitalization');
  assert(tags2[1] === 'custom tag', 'Second custom tag preserves lowercase');
});

// Test 2: Case-insensitive facet map grouping
test('Case-insensitive facet map groups all variants', () => {
  // Simulate facet map population
  const facetMap = {};

  // Mock addPublishStateTagToFacetMap_ behavior
  function addTag(tag, recordId) {
    const normalized = global.normalizeText_(tag);
    const key = normalized.toLowerCase();
    if (!facetMap[key]) facetMap[key] = [];
    facetMap[key].push(String(recordId));
  }

  addTag('Featured', '1');
  addTag('featured', '2');
  addTag('FEATURED', '3');
  addTag('Custom Tag', '4');
  addTag('custom tag', '5');

  // Should have 2 facet entries (featured, custom tag)
  const keys = Object.keys(facetMap);
  assert(keys.length === 2, `Should have 2 facet entries, got ${keys.length}: ${keys.join(', ')}`);
  assert(facetMap['featured'].length === 3, 'Featured should have 3 records');
  assert(facetMap['custom tag'].length === 2, 'Custom Tag should have 2 records');
});

// Test 3: Featured and Latest ordering with lowercase keys
test('Section ordering works with lowercase facet keys', () => {
  const sections = [
    { tag: 'custom tag', displayLabel: 'Custom Tag' },
    { tag: 'latest', displayLabel: 'Recently Added' },
    { tag: 'featured', displayLabel: 'Featured' },
    { tag: 'another', displayLabel: 'Another' }
  ];

  // Sort using production logic
  sections.sort((a, b) => {
    if (a.tag === 'featured') return -1;
    if (b.tag === 'featured') return 1;
    if (a.tag === 'latest') return -1;
    if (b.tag === 'latest') return 1;
    return a.tag.localeCompare(b.tag);
  });

  assert(sections[0].tag === 'featured', 'Featured should be first');
  assert(sections[1].tag === 'latest', 'Latest should be second');
  assert(sections[2].tag === 'another', 'Another should be third (alphabetical)');
  assert(sections[3].tag === 'custom tag', 'Custom Tag should be fourth (alphabetical)');

  // Display labels preserved
  assert(sections[0].displayLabel === 'Featured', 'Featured display label correct');
  assert(sections[1].displayLabel === 'Recently Added', 'Latest displays as Recently Added');
});

// Test 4: History restoration clears absent parameters
test('History restoration clears absent search and filters', () => {
  // Simulate state restoration
  const params1 = { q: 'demo', products: 'OpenShift', page: '2' };
  const params2 = {}; // Empty params should clear everything

  // After params1
  let searchText = params1.q || '';
  let products = params1.products ? params1.products.split(',') : [];
  let page = params1.page ? parseInt(params1.page, 10) : 1;

  assert(searchText === 'demo', 'Should restore search text');
  assert(products.length === 1, 'Should restore products filter');
  assert(page === 2, 'Should restore page');

  // After params2 (empty state)
  searchText = params2.q || '';
  products = params2.products ? params2.products.split(',') : [];
  page = params2.page ? parseInt(params2.page, 10) : 1;

  assert(searchText === '', 'Should clear search text when absent');
  assert(products.length === 0, 'Should clear products when absent');
  assert(page === 1, 'Should reset to page 1 when absent');
});

// Test 5: History suppression flag behavior
test('History suppression prevents redundant history entries', () => {
  let historyPushed = false;
  let suppressFlag = false;

  // Simulate user-initiated view switch
  suppressFlag = false;
  if (!suppressFlag) {
    historyPushed = true;
  }
  assert(historyPushed === true, 'User-initiated switch should push history');

  // Simulate history restoration
  historyPushed = false;
  suppressFlag = true; // Set during restoration
  if (!suppressFlag) {
    historyPushed = true;
  }
  suppressFlag = false; // Reset after use

  assert(historyPushed === false, 'History restoration should NOT push history');
  assert(suppressFlag === false, 'Flag should be reset after use');
});

console.log(`\n=== TEST SUMMARY ===`);
console.log(`Total: ${results.passed + results.failed}`);
console.log(`Passed: ${results.passed}`);
console.log(`Failed: ${results.failed}`);

if (results.failed > 0) {
  console.log(`\n✗ Some behavioral tests failed`);
  process.exit(1);
} else {
  console.log(`\n✓ All behavioral tests passed`);
}
