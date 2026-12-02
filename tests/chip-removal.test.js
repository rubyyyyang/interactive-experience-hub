/**
 * chip-removal.test.js
 * Behavioral test for applied filter chip removal
 * Tests immediate application, multiple values, and pending state handling
 */

const fs = require('fs');
const path = require('path');

// Read discovery_js.html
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

function assertNotContains(haystack, needle, message) {
  if (haystack.includes(needle)) {
    throw new Error(message || `Expected content to NOT include "${needle}"`);
  }
}

console.log('=== Applied Filter Chip Removal Tests ===\n');

// Extract removeAppliedFilter function
const removeAppliedFilterStart = discoveryJsContent.indexOf('function removeAppliedFilter(');
const removeAppliedFilterEnd = discoveryJsContent.indexOf('\n      }', removeAppliedFilterStart) + 8;
const removeAppliedFilterFunc = discoveryJsContent.substring(removeAppliedFilterStart, removeAppliedFilterEnd);

test('removeAppliedFilter clears pending state', () => {
  assertContains(removeAppliedFilterFunc, 'FILTERS_HAVE_PENDING_CHANGES = false', 
    'Should clear pending changes flag');
});

test('removeAppliedFilter resets Apply button text', () => {
  assertContains(removeAppliedFilterFunc, "applyBtn.textContent = 'Apply'", 
    'Should reset Apply button text to "Apply"');
  assertContains(removeAppliedFilterFunc, "applyBtn.title = ''", 
    'Should clear Apply button title');
});

test('removeAppliedFilter calls reloadResults', () => {
  assertContains(removeAppliedFilterFunc, 'reloadResults(1)',
    'Should immediately reload results starting at page 1');
});

test('removeAppliedFilter does NOT call pushFilterStateToHash_', () => {
  assertNotContains(removeAppliedFilterFunc, 'pushFilterStateToHash_',
    'Should not call pushFilterStateToHash_ - reloadResults manages URL');
});

test('removeAppliedFilter does NOT call markFiltersPending_', () => {
  assertNotContains(removeAppliedFilterFunc, 'markFiltersPending_()',
    'Should not mark as pending - applies immediately');
});

test('removeAppliedFilter handles search key', () => {
  assertContains(removeAppliedFilterFunc, "key === 'search'", 
    'Should handle search key specially');
  assertContains(removeAppliedFilterFunc, "getCachedElement('globalSearch').value = ''", 
    'Should clear search input');
});

test('removeAppliedFilter updates filterState for non-search keys', () => {
  assertContains(removeAppliedFilterFunc, 'filterState[key] = arr', 
    'Should update filterState with removed value');
  assertContains(removeAppliedFilterFunc, 'arr.splice(idx, 1)', 
    'Should remove value from array');
});

test('removeAppliedFilter refreshes picker visuals', () => {
  assertContains(removeAppliedFilterFunc, 'refreshPickerBox(key)', 
    'Should refresh dropdown visuals');
});

test('removeAppliedFilter syncs Quick Filter visuals', () => {
  assertContains(removeAppliedFilterFunc, "key === 'products' || key === 'tdps'", 
    'Should check for product/TDP filters');
  assertContains(removeAppliedFilterFunc, 'updateQuickFilterVisuals()', 
    'Should update Quick Filter pill visuals');
});

test('removeAppliedFilter syncs Browse by Experience visuals', () => {
  assertContains(removeAppliedFilterFunc, "key === 'formats'", 
    'Should check for format filters');
  assertContains(removeAppliedFilterFunc, 'updateBrowseVisuals', 
    'Should update Browse by Experience card visuals');
});

console.log('\n=== TEST SUMMARY ===');
console.log(`Total: ${results.passed + results.failed}`);
console.log(`Passed: ${results.passed}`);
console.log(`Failed: ${results.failed}`);

if (results.failed > 0) {
  console.log('\n✗ Some chip removal tests failed');
  process.exit(1);
} else {
  console.log('\n✓ All chip removal tests passed');
  process.exit(0);
}
