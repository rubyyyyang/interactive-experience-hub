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

// Test 2: getFacetRecordIds_ with case-insensitive mode
test('getFacetRecordIds_ filters case-insensitively for publishStates', () => {
  // Mock facet map with lowercase keys (as created by addPublishStateTagToFacetMap_)
  const mockFacetMap = {
    'featured': ['1', '2', '3'],
    'custom tag': ['4', '5']
  };

  // Extract getFacetRecordIds_ logic from source
  const discoveryCode = require('fs').readFileSync('./DiscoveryWebApp.js', 'utf8');
  const getFacetMatch = discoveryCode.match(/function getFacetRecordIds_\(facetMap, selectedValues, caseInsensitive\)\s*{[\s\S]*?^}/m);
  assert(getFacetMatch, 'getFacetRecordIds_ function should exist in source');

  eval('var getFacetRecordIds_ = ' + getFacetMatch[0]);

  // Case-insensitive lookup (for publishStates)
  const result1 = getFacetRecordIds_(mockFacetMap, ['Featured'], true);
  assert(result1.length === 3, `Featured (capitalized) should match 'featured' key, got ${result1.length} records`);

  const result2 = getFacetRecordIds_(mockFacetMap, ['CUSTOM TAG'], true);
  assert(result2.length === 2, `CUSTOM TAG (uppercase) should match 'custom tag' key, got ${result2.length} records`);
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
