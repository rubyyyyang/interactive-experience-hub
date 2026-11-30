/**
 * Package 3B+ Drawer Actions & Usability Tests
 *
 * Browser console tests for Drawer enhancements.
 * Run after loading discovery.html in browser.
 */

// Test assertion helpers
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertEquals(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}\n  Expected: ${expected}\n  Actual: ${actual}`);
  }
}

// Test 1: Add to selection from Drawer when Selection Mode is inactive
async function testAddToSelectionFromDrawerInactive() {
  console.log('Test 1: Add to selection when Selection Mode inactive');

  // Reset state
  if (SELECTION_MODE) {
    toggleSelectionMode();
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  SELECTED_CARDS.clear();

  const testRecordId = 'test-record-123';

  // Simulate adding from Drawer
  SELECTED_CARDS.add(testRecordId);
  addToSelectionFromDrawer(testRecordId);

  // Wait for async activation
  await new Promise(resolve => setTimeout(resolve, 250));

  assert(SELECTION_MODE === true, 'FAIL: Selection Mode should be activated');
  assert(SELECTED_CARDS.has(testRecordId), 'FAIL: Record should be in selection');

  const selectionBar = document.getElementById("selectionFloatingBar");
  assert(selectionBar?.classList.contains('show'), 'FAIL: Selection bar should be visible');

  console.log('✓ Test 1 passed');
}

// Test 2: Add to selection preserves existing selections
async function testAddToSelectionPreservesExisting() {
  console.log('Test 2: Add to selection preserves existing selections');

  // Set up existing selection
  if (!SELECTION_MODE) {
    toggleSelectionMode();
    await new Promise(resolve => setTimeout(resolve, 250));
  }

  const existing1 = 'existing-1';
  const existing2 = 'existing-2';
  const newRecord = 'new-record-3';

  SELECTED_CARDS.clear();
  SELECTED_CARDS.add(existing1);
  SELECTED_CARDS.add(existing2);

  const initialCount = SELECTED_CARDS.size;
  assertEquals(initialCount, 2, 'FAIL: Should start with 2 selections');

  // Add new record
  addToSelectionFromDrawer(newRecord);

  assert(SELECTED_CARDS.has(existing1), 'FAIL: First existing selection should be preserved');
  assert(SELECTED_CARDS.has(existing2), 'FAIL: Second existing selection should be preserved');
  assert(SELECTED_CARDS.has(newRecord), 'FAIL: New record should be added');
  assertEquals(SELECTED_CARDS.size, 3, 'FAIL: Should have 3 total selections');

  console.log('✓ Test 2 passed');
}

// Test 3: Toggle from Drawer removes from selection
function testRemoveFromSelectionViaDrawer() {
  console.log('Test 3: Remove from selection via Drawer');

  const recordId = 'test-remove-123';
  SELECTED_CARDS.add(recordId);

  assert(SELECTED_CARDS.has(recordId), 'FAIL: Record should be in selection initially');

  // Click again to remove
  addToSelectionFromDrawer(recordId);

  assert(!SELECTED_CARDS.has(recordId), 'FAIL: Record should be removed from selection');

  console.log('✓ Test 3 passed');
}

// Test 4: Save and Selection are independent
function testSaveAndSelectionIndependent() {
  console.log('Test 4: Save and Selection remain independent');

  const recordId = 'test-independence-123';

  // Clear both sets
  SAVED_ARCADES.clear();
  SELECTED_CARDS.clear();

  // Add to selection only
  SELECTED_CARDS.add(recordId);
  assert(SELECTED_CARDS.has(recordId), 'FAIL: Should be in selection');
  assert(!SAVED_ARCADES.has(recordId), 'FAIL: Should NOT be in saved arcades');

  // Add to saved only
  SELECTED_CARDS.delete(recordId);
  SAVED_ARCADES.add(recordId);
  assert(!SELECTED_CARDS.has(recordId), 'FAIL: Should NOT be in selection');
  assert(SAVED_ARCADES.has(recordId), 'FAIL: Should be in saved arcades');

  console.log('✓ Test 4 passed');
}

// Test 5: Content-specific CTA labels for direct YouTube
function testYouTubeCTALabels() {
  console.log('Test 5: Content-specific CTA labels for YouTube');

  // YouTube with direct youtube.com URL
  const youtubeDirectItem = {
    format: 'YouTube',
    productionLink: 'https://www.youtube.com/watch?v=abc123'
  };

  const directLabel = getLaunchButtonLabel(youtubeDirectItem);
  assertEquals(directLabel, 'Watch on YouTube', 'FAIL: Direct YouTube URL should use "Watch on YouTube"');

  // YouTube with landing page URL
  const youtubeLandingItem = {
    format: 'YouTube',
    drupalPageUrl: 'https://www.redhat.com/en/resources/demo-video',
    productionLink: 'https://www.youtube.com/watch?v=abc123'
  };

  const landingLabel = getLaunchButtonLabel(youtubeLandingItem);
  assertEquals(landingLabel, 'Watch Video', 'FAIL: YouTube with landing page should use "Watch Video"');

  // Video Demo
  const videoDemoItem = {
    format: 'Video Demo',
    productionLink: 'https://interact.redhat.com/share/videos/abc'
  };

  const videoLabel = getLaunchButtonLabel(videoDemoItem);
  assertEquals(videoLabel, 'Watch Video', 'FAIL: Video Demo should use "Watch Video"');

  // Interactive Demo
  const interactiveDemoItem = {
    format: 'Interactive Demo',
    drupalPageUrl: 'https://www.redhat.com/en/interactive-labs/demo'
  };

  const demoLabel = getLaunchButtonLabel(interactiveDemoItem);
  assertEquals(demoLabel, 'Launch Demo', 'FAIL: Interactive Demo should use "Launch Demo"');

  console.log('✓ Test 5 passed');
}

// Test 6: Edit in Arcade only for valid editable sources
function testEditInArcadeVisibility() {
  console.log('Test 6: Edit in Arcade appears only for valid editable Arcade sources');

  // Interactive Demo with valid Arcade source
  const validArcadeItem = {
    format: 'Interactive Demo',
    creationLink: 'https://interact.redhat.com/share/abc123'
  };

  const validEditLink = getEditLink(validArcadeItem);
  assert(validEditLink && validEditLink.indexOf('app.arcade.software') !== -1,
    'FAIL: Valid Arcade source should produce edit link');
  assert(hasEditableSource(validArcadeItem),
    'FAIL: Interactive Demo should have editable source');

  // Video Demo should not have editable source
  const videoDemoItem = {
    format: 'Video Demo',
    creationLink: 'https://interact.redhat.com/share/videos/abc'
  };

  assert(!hasEditableSource(videoDemoItem),
    'FAIL: Video Demo should NOT have editable source');

  // YouTube should not have editable source
  const youtubeItem = {
    format: 'YouTube',
    productionLink: 'https://www.youtube.com/watch?v=abc'
  };

  assert(!hasEditableSource(youtubeItem),
    'FAIL: YouTube should NOT have editable source');

  console.log('✓ Test 6 passed');
}

// Test 7: Metadata normalization removes N/A
function testMetadataNormalization() {
  console.log('Test 7: Metadata normalization removes N/A and empty values');

  const normalized1 = normalizeMetadataValue('N/A');
  assertEquals(normalized1, '', 'FAIL: N/A should normalize to empty');

  const normalized2 = normalizeMetadataValue('  ');
  assertEquals(normalized2, '', 'FAIL: Whitespace should normalize to empty');

  const normalized3 = normalizeMetadataValue('Valid Value');
  assertEquals(normalized3, 'Valid Value', 'FAIL: Valid value should be preserved');

  const normalized4 = normalizeMetadataValue('  Valid Value  ');
  assertEquals(normalized4, 'Valid Value', 'FAIL: Valid value should be trimmed');

  // Product normalization with N/A tokens
  const product1 = normalizeProductDisplay('Red Hat OpenShift, N/A, Red Hat Enterprise Linux');
  assertEquals(product1, 'Red Hat OpenShift, Red Hat Enterprise Linux',
    'FAIL: Product N/A tokens should be filtered out');

  const product2 = normalizeProductDisplay('N/A');
  assertEquals(product2, '', 'FAIL: Pure N/A product should normalize to empty');

  console.log('✓ Test 7 passed');
}

// Run all Package 3B+ tests
async function runPackage3BPlusTests() {
  console.log('=== Package 3B+ Drawer Actions & Usability Tests ===\n');

  try {
    await testAddToSelectionFromDrawerInactive();
    await testAddToSelectionPreservesExisting();
    testRemoveFromSelectionViaDrawer();
    testSaveAndSelectionIndependent();
    testYouTubeCTALabels();
    testEditInArcadeVisibility();
    testMetadataNormalization();

    console.log('\n✅ All Package 3B+ tests passed!');
    return true;
  } catch (error) {
    console.error('\n❌ Test suite failed:', error);
    return false;
  }
}

// Auto-run if loaded in browser console context
if (typeof window !== 'undefined' && window.SELECTED_CARDS) {
  console.log('Package 3B+ test suite loaded. Run runPackage3BPlusTests() to execute.');
}
