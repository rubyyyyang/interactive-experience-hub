# Package 5A: Discover View with Section-Based Browsing

**Status**: 🔄 Ready for PR Review (DEV deployed: 9d21619)  
**Branch**: feature/package-5a-discover  
**PR**: Pending creation  
**Merged**: ❌ No  
**DEV Verified**: 🔄 Awaiting final human acceptance  
**Production**: No  
**Tests**: ✅ 191 automated tests passing

---

## Objective

Add a new **Discover view** to the Interactive Experience Hub that organizes demos into horizontal scrolling sections based on their `Publish states` tags, complementing the existing Browse Catalog view with a more visually engaging, curated browsing experience.

---

## Frozen Scope

### Final Approved Design (2026-12-02 - Commit f4d4aef)

**Catalog-only search and filters** using Package 4 commit f67c78b as reference:

1. **Discover as Default** - Fresh visits land on Discover view (no search/filter UI)
2. **Segmented Control** - Compact inline control between Discover and Browse Catalog
3. **Catalog Toolbar** - Search, More Filters, Apply, Reset, Quick Filters visible ONLY in Catalog view
4. **Toolbar Position** - Below view switcher (not above)
5. **Manual Apply** - Original behavior: Apply button (not "Search catalog"), Reset always visible
6. **Carousel Navigation** - Previous/Next buttons; all section records accessible
7. **State Preservation** - Search/filter state and expanded/collapsed state preserved across view switches
8. **URL Serialization** - catalog=explicit, discover=implicit (default)

**Supersedes earlier decisions:**
- ~~Shared Search above view switcher~~ → Catalog-only toolbar below switcher
- ~~View-Specific Search Actions~~ → Manual Apply behavior in Catalog only

### Core Requirements (Superseded where noted)

1. **Two-View System**
   - ~~Tab switcher~~ **Segmented control** between "Discover" and "Browse Catalog"
   - ~~Tabs positioned between page subtitle and search toolbar~~ **Positioned below shared search**
   - ~~Browse Catalog as default view~~ **Discover as default view**
   - View state preserved when switching

2. **Discover View Organization**
   - Section-based layout with horizontal scrolling
   - Each distinct `Publish states` tag creates a section automatically
   - Featured section appears first
   - Latest section appears second (displays as "Recently Added")
   - Other sections sorted alphabetically by tag name
   - Empty sections hidden automatically
   - ~~Up to 8 cards per section~~ **All records accessible via carousel**
   - Records with multiple tags appear in multiple sections

3. ~~**View All Functionality**~~ **Carousel Navigation**
   - ~~Each section has "View all" link~~ **Previous/Next buttons**
   - ~~Clicking switches to Browse Catalog with that tag's filter applied~~ **Buttons scroll horizontally within section**
   - ~~Clears other filters to show complete tag results~~ **N/A**
   - ~~Preserves search text if present~~ **N/A**

4. **Search Integration**
   - **Search input positioned above view switcher**
   - Typing marks pending but doesn't switch views
   - **Clicking Search (Discover) or Apply (Catalog) switches to Browse Catalog and executes search**

5. **Filter State Preservation**
   - Option B: Preserve filter state when switching views
   - Discover shows current search query
   - Browse Catalog shows full filter state
   - URL parameters include view state

6. **Data Model Enhancement**
   - Add `publishStateTags` array field to discovery record model
   - Parse comma-separated tags from `Publish states` spreadsheet column
   - Case-insensitive tag matching with canonical display forms
   - Normalize whitespace and deduplicate tags
   - Server-side filtering by publishStateTags via facet map

7. **Cache Invalidation**
   - Increment `DISCOVERY_CACHE_SCHEMA_VERSION` from 3 to 4
   - Invalidate legacy caches containing records without publishStateTags field
   - Cache keys include schema version for automatic rejection

8. **Backend Endpoint**
   - `getDiscoverSections()` returns compact section summaries
   - Each section includes: tag, display label, record count, up to 8 records
   - Response includes expiresAt for cache compatibility
   - Preserves Package 4 compact caching semantics

9. **Implementation Refinements** (Discovered During Development)
   - Restore More Filters panel display state when returning to Browse Catalog
   - Catalog UI guard: prevent renderResults() from rendering during Discover view
   - Safe event binding: data-section-tag attributes with event delegation (not inline onclick)
   - YouTube records added to publishStateTags facet map (corrected during review)

---

## Implementation

### Backend Changes

**DiscoveryWebApp.js**:
- `parsePublishStateTags_()` - Parse and normalize tags with case-insensitive deduplication
  - Canonical map: `{'featured': 'Featured', 'latest': 'Latest'}`
  - Custom tags preserve first-seen capitalization
  - Returns array of unique normalized tags
- `addPublishStateTagToFacetMap_()` - Add tag to facet map with lowercase key for case-insensitive grouping
- `publishStateTags` field added to discovery record model
- `publishStateTags` facet map populated for Request_Master and YouTube records (lowercase keys)
- `publishStates` parameter in `normalizeDiscoveryParams_()`
- Server-side filtering by publishStateTags in `buildDiscoveryListResultFromBundle_()` with case-insensitive mode
- `getDiscoverSections()` endpoint:
  - Groups records by publishStateTags (facet keys are lowercase)
  - Display labels extracted from first record's publishStateTags (preserves original capitalization)
  - Display override map uses lowercase keys: `{'latest': 'Recently Added'}`
  - Sorts: featured first, latest second, others alphabetical (lowercase comparison)
  - Limits to 8 records per section
  - Returns compact section data with expiresAt
- `DISCOVERY_CACHE_SCHEMA_VERSION` incremented from 3 to 5 (4→5 for lowercase facet keys)

**Files Modified**: DiscoveryWebApp.js

**Lines Changed**: ~200 insertions

### Frontend Changes

**discovery.html**:
- View tab switcher between page subtitle and toolbar
- Discover view container for section rendering

**discovery_css.html**:
- View tabs styling with active states and hover effects
- Discover section layouts with horizontal scrolling
- Card container styles (280px fixed width)
- Section header and "View all" link styles

**discovery_js.html**:
- `CURRENT_VIEW` state variable (default: 'catalog')
- `SUPPRESS_HISTORY_PUSH` flag for preventing redundant history entries during restoration
- `switchView(view, suppressHistory)` - Toggle between Discover and Browse Catalog
  - Shows/hides toolbar, filters, pagination, Browse by Experience
  - Restores More Filters panel display state when returning to catalog
  - Calls renderDiscoverView() or reloadResults() as appropriate
  - Pushes history state unless suppressHistory=true (used during restoration)
- `renderDiscoverView()` - Fetch sections and build section-based layout
  - Checks expiresAt before using cached data
  - Populates RECORD_CACHE with section records
  - Renders section headers, cards, and "View all" links
- `renderDiscoverSections_(sections)` - Build section HTML
  - Uses existing card renderer for consistent appearance
  - Binds "View all" links with event delegation (data-section-tag)
- `viewAllForTag_(tag)` - Handle "View all" clicks
  - Receives lowercase tag from section (e.g., 'latest', 'featured', 'custom tag')
  - Clears search text and all other filters
  - Sets `filterState.publishStates = [tag]` (lowercase identity)
  - Switches to Browse Catalog
  - Calls applySearchNow()
  - Maps lowercase tags to display labels for notification: 'latest'→'Recently Added', 'featured'→'Featured'
- `applySearchNow()` - Enhanced to switch from Discover to Catalog when searching
- `renderResults()` - Guard added: return early if `CURRENT_VIEW !== 'catalog'`
- `filterState.publishStates` - Added to filter state management
- `getFilters()` - Returns publishStates filter
- `buildFilterStateObject_()` - Includes publishStates and view state in URL parameters
- `applyStateParams_()` - Restores publishStates and view from URL
  - Sets SUPPRESS_HISTORY_PUSH = true at start to prevent all history mutations during restoration
  - Clears search text when params.q absent
  - Resets page to 1 when params.page absent
  - Clears filters absent from restored state
  - Calls switchView(targetView, true) with suppressHistory=true
  - Calls reloadResults() which checks SUPPRESS_HISTORY_PUSH before pushing/replacing history
  - Resets SUPPRESS_HISTORY_PUSH = false after restoration completes
- `renderAppliedFilters()` - Shows publishStates chips with display labels
  - Maps lowercase filter values to display: 'latest'→'Recently Added', 'featured'→'Featured'
  - Custom tags displayed with original capitalization
- `resetFilters()` - Clears publishStates with "Section:" label and "Recently Added" display

**Files Modified**: discovery.html, discovery_css.html, discovery_js.html

**Lines Changed**: ~400 insertions

### Test Coverage

**tests/package-5a-discover-view.test.js** (55 tests):
- 7 behavioral tests executing actual `parsePublishStateTags_()` function
  - Empty input (null, empty string)
  - Single tag parsing
  - Comma-separated tags
  - Case-insensitive deduplication
  - Canonical form preservation
  - Custom tag capitalization
  - Whitespace handling
- Cache schema version verification (incremented to 5)
- parsePublishStateTags_ function structure tests
- Record model includes publishStateTags field
- Backend filter support (normalizeDiscoveryParams_, facetMaps, filtering)
- Request_Master and YouTube records added to publishStateTags facet map
- addPublishStateTagToFacetMap_() lowercase key tests
- getFacetRecordIds_() case-insensitive mode tests
- getDiscoverSections endpoint tests (lowercase keys, display label extraction)
- Frontend filter integration (filterState, getFilters, URL state, chips)
- View switching tests (suppressHistory parameter)
- History restoration tests (clears absent params, suppresses history push)
- renderDiscoverView function tests
- viewAllForTag_ function tests (safe event binding verified)
- applySearchNow catalog switch test

**tests/package-5a-behavioral.test.js** (2 tests):
- parsePublishStateTags_() - Mixed-case tag parsing with canonical forms
- getFacetRecordIds_() - Case-insensitive filtering for publishStates facet

**Test Execution**: All 57 tests passing (`npm test`)

---

## Out of Scope

Explicitly deferred to future work:

- Repository schema changes
- "Appears in" section showing which sections a record belongs to
- "More like this" recommendations
- Event and Topic filters in Discover view
- Content type reclassification or new content types
- Stable ID migration
- Additional performance optimization beyond cache schema update

---

## Targeted Corrections

### Correction Pass 1 (Commit 15dceee)

**Issues Addressed**:
1. INITIAL_RESULTS.index doesn't exist - Created getDiscoverSections() endpoint
2. getFilters() missing publishStates - Added to return object
3. Inline onclick with incorrect JSON quoting - Replaced with event delegation
4. Missing Discover search-to-catalog transition - Added in applySearchNow()
5. Section filter missing from applied chips - Added publishStates chip rendering
6. View switching doesn't restore catalog state - Explicitly show/hide UI elements
7. DISCOVER_INDEX no expiration - Added expiresAt tracking
8. YouTube records not in publishStateTags facet map - Added loop to populate
9. Placeholder tests - Replaced with 39 real structural tests

**Evidence**: Commit 15dceee "fix(package-5a): Complete Discover View integration corrections"

### Correction Pass 2 (Commit e85908e)

**Issues Addressed**:
1. Restore More Filters panel display state - Explicitly restore moreFiltersPanel.style.display
2. Case-insensitive tag matching - Implemented canonical map with deduplication
3. Safe event binding - Replaced inline onclick with data-section-tag + event delegation
4. Invalidate legacy caches - Added schema version to cache keys
5. Guard catalog UI visibility - Added CURRENT_VIEW check in renderResults()
6. Behavioral tests - Added 7 tests executing actual parsePublishStateTags_() function
7. viewAllForTag tests - Updated for renamed function (viewAllForTag_)
8. Export parsePublishStateTags_ - Added to node-loader.js for test access

**Evidence**: Commit e85908e "Package 5A: Targeted corrections - view state restoration, safe event binding, behavioral tests"

### Correction Pass 3 (Commits 564c9c5, 1402ad6)

**Initial Fix (564c9c5)**:
1. Section display ordering regression - getDiscoverSections() uses lowercase facet keys but was comparing against 'Featured'/'Latest'; fixed to use 'featured'/'latest'; display labels now extracted from first record's publishStateTags to preserve original capitalization
2. History restoration regression - applyStateParams_() called switchView() which unconditionally pushed history; added suppressHistory parameter and SUPPRESS_HISTORY_PUSH flag; restoration now clears absent search/page/filters and suppresses history mutation
3. Behavioral regression tests - Added 5 new tests executing production functions with fixtures

**Final Corrections (1402ad6)**:
1. Frontend section label display - viewAllForTag_() and renderAppliedFilters() now map lowercase 'latest'/'featured' to 'Recently Added'/'Featured'; preserves custom tag capitalization
2. Complete history suppression - applyStateParams_() sets SUPPRESS_HISTORY_PUSH at start, resets after completion; reloadResultsWithCallback() checks flag before both cached and non-cached history calls; prevents both push and replace during restoration
3. Behavioral test correction - Removed 3 simulated tests, replaced with 1 focused test executing getFacetRecordIds_() production function; total 2 behavioral tests (parsePublishStateTags_, getFacetRecordIds_)

**Evidence**: Commits 564c9c5, 1402ad6 "fix(package-5a): Frontend section labels and complete history suppression"

### Correction Pass 4 (Commit f4d4aef - Final Approved Design)

**Product Decision**: Restore Catalog-only search and filters (reference: Package 4 commit f67c78b)

**UX Changes**:
1. Toolbar restructure - Moved search/filter toolbar below view switcher, wrapped in catalogToolbar container
2. Catalog-only visibility - Entire toolbar hidden in Discover, visible only in Browse Catalog
3. Button label restoration - "Search catalog" → "Apply", "Apply*" for pending changes
4. Reset always visible - Removed conditional hide/show logic (always visible in Catalog)
5. Preserve search icon - Keep search icon added in Package 5A

**Loading Performance Fixes**:
1. Cold Discover optimization - Request sections immediately without waiting for bootstrap
2. Initial view synchronization - Set CURRENT_VIEW and DOM visibility before loading
3. Error recovery - Added renderDiscoverError_() to handle failed section requests
4. Apps Script compatibility - Verified google.script.url.getLocation() usage

**Files Modified**:
- discovery.html: Restructured toolbar into catalogToolbar container below view switcher
- discovery_js.html: Updated switchView(), applySearchNow(), markFiltersPending_(), added renderDiscoverError_(), synchronized initial view DOM
- discovery_css.html: Added catalogToolbar styling
- tests/package-5a-discover-view.test.js: Removed obsolete Discover→Catalog switching test

**Test Results**: All 54 Package 5A tests pass, npm test clean

**Evidence**: Commit f4d4aef "Package 5A: Restore Catalog-only search/filter toolbar and fix loading performance"

### Final Polish (Commits 9c0c62b, ad550f1, f3767fa, 9d21619)

**Visual Polish (9c0c62b)**:
1. Toolbar container restoration - Added toolbarWrap + toolbar structure with white background, border, 20px rounded corners, padding, shadow
2. Search icon overlap fix - Fixed padding-left: 38px preserved (removed conflicting .sharedSearchWrap input rule)
3. Compass icon - Replaced clock icon with proper compass SVG for Discover view
4. Page intro simplification - "Discover demos, videos, and hands-on experiences."
5. Focus indicators preserved - outline: 2px solid accent with 2px offset

**Link Update (ad550f1)**:
- AI Assistant link updated to notebook.google.com/preview

**Applied Filter Fix (f3767fa)**:
1. removeAppliedFilter() immediate application - Chip removal now reloads results immediately (consistent with Quick Filters)
2. Clears FILTERS_HAVE_PENDING_CHANGES and resets Apply button
3. Calls reloadResults(1) immediately
4. Added 10 behavioral tests for chip removal

**URL Cleanup (9d21619)**:
- Removed redundant pushFilterStateToHash_(true) call (reloadResults already manages URL)
- Updated test assertion to verify URL delegation

**Evidence**: Commits 9c0c62b, ad550f1, f3767fa, 9d21619

---

## DEV Acceptance Scenarios

**Prerequisites**:
- Package 5A code deployed to DEV Apps Script
- DEV URL accessible
- Test data includes records with Publish states tags (Featured, Latest, custom tags)

### Scenario 1: Section Rendering

**Setup**: Navigate to DEV Discovery page, click Discover tab

**Verify**:
- [ ] Featured section appears first (if records exist with Featured tag)
- [ ] Recently Added section appears second (if records exist with Latest tag)
- [ ] Other sections appear in alphabetical order by tag name
- [ ] Empty sections not rendered
- [ ] Each section shows up to 8 cards
- [ ] Cards use existing compact layout (purple gradient, title-first, Experience Type icon)
- [ ] Horizontal scrolling works if more than 8 cards visible at viewport width

### Scenario 2: Cross-Record Case-Insensitive Tag Matching

**Setup**: Create test records with tags:
- Record A: "Featured, Latest"
- Record B: "featured, Custom Tag"
- Record C: "FEATURED, custom tag"
- Record D: "Latest"

**Verify**:
- [ ] Only one "Featured" section appears (not three separate sections)
- [ ] Records A, B, C all appear in Featured section (case-insensitive grouping)
- [ ] Only one "Recently Added" section appears (Latest tag)
- [ ] Records A and D appear in Recently Added section
- [ ] Only one "Custom Tag" section appears (not two for Custom Tag vs custom tag)
- [ ] Records B and C appear in Custom Tag section
- [ ] Display labels use canonical forms: "Featured", "Recently Added"
- [ ] Custom tags preserve first-seen capitalization ("Custom Tag" if B processed before C)

### Scenario 3: View All Filter Application

**Setup**: In Discover view, click "View all" for Featured section

**Verify**:
- [ ] Switches to Browse Catalog view
- [ ] Applied filters bar shows "Section: Featured" chip
- [ ] Results show only Featured records
- [ ] Other filters cleared (product, format, etc.)
- [ ] Search text cleared (shows complete section)
- [ ] "View all" for Latest shows "Section: Recently Added" chip

### Scenario 4: Filter State Preservation

**Setup**: In Browse Catalog, apply search "demo" + product "OpenShift" + format "Interactive Demo"

**Action**: Switch to Discover tab

**Verify**:
- [ ] Search box shows "demo"
- [ ] Product and format filters remain set (check More Filters panel)
- [ ] No results rendered (Discover shows sections, not filtered results)

**Action**: Switch back to Browse Catalog

**Verify**:
- [ ] Search box still shows "demo"
- [ ] Product "OpenShift" still selected
- [ ] Format "Interactive Demo" still selected
- [ ] Results match filter combination
- [ ] Applied filters bar shows all 3 chips

### Scenario 5: Browser Back/Forward Navigation

**Setup**: 
1. Start at Browse Catalog with no filters
2. Apply filter (product: OpenShift)
3. Switch to Discover tab
4. Click "View all" for Featured section (switches to catalog with Section: Featured)

**Action**: Click browser Back button

**Verify**:
- [ ] Returns to Discover view (not catalog)
- [ ] Featured section visible

**Action**: Click browser Back button again

**Verify**:
- [ ] Returns to Browse Catalog with Product: OpenShift filter
- [ ] Applied filters bar shows "Product: OpenShift" chip

**Action**: Click browser Back button again

**Verify**:
- [ ] Returns to Browse Catalog with no filters (initial state)

**Action**: Click browser Forward button twice

**Verify**:
- [ ] Returns to Discover view after two forward clicks

**Status**: ⚠️ Browser history navigation unverified - requires DEV testing

### Scenario 6: URL State

**Setup**: In Discover view, copy URL from address bar

**Action**: Open URL in new browser tab/window

**Verify**:
- [ ] Page loads with Discover view active (not Browse Catalog)
- [ ] Tab indicator shows Discover as selected

**Setup**: In Browse Catalog with Section: Featured filter, copy URL

**Action**: Open URL in new tab

**Verify**:
- [ ] Page loads with Browse Catalog view active
- [ ] Section: Featured filter applied
- [ ] Applied filters bar shows chip
- [ ] Results show only Featured records

**Status**: ⚠️ URL view state restoration unverified - requires DEV testing

### Scenario 7: More Filters Panel State

**Setup**: In Browse Catalog, expand More Filters panel

**Action**: Switch to Discover tab

**Verify**:
- [ ] More Filters panel hidden (Discover doesn't show advanced filters)

**Action**: Switch back to Browse Catalog

**Verify**:
- [ ] More Filters panel restored to expanded state
- [ ] All dropdown selections preserved

**Setup**: In Browse Catalog, keep More Filters panel collapsed

**Action**: Switch to Discover and back

**Verify**:
- [ ] More Filters panel remains collapsed

### Scenario 8: Selection Mode Compatibility

**Setup**: In Browse Catalog, activate Selection Mode by checking 3 demo cards

**Action**: Switch to Discover tab

**Verify**:
- [ ] Selection toolbar hidden in Discover
- [ ] Selection count preserved (internal state)

**Action**: Switch back to Browse Catalog

**Verify**:
- [ ] Selection toolbar visible
- [ ] 3 demos still selected (checkboxes checked, cards have selectable class)
- [ ] Selection count shows "3 selected"
- [ ] Export button enabled

**Status**: ⚠️ Selection Mode state preservation unverified - requires DEV testing

### Scenario 9: Existing Card and Drawer Actions

**Setup**: In Discover view, click card to open Detail Drawer

**Verify**:
- [ ] Drawer opens with same layout as Browse Catalog cards
- [ ] Launch/Watch button works
- [ ] Save button works (bookmark state syncs)
- [ ] Copy Link button works
- [ ] Add to selection button works (if Selection Mode active)
- [ ] Edit in Arcade action visible for Interactive Demo only
- [ ] Closing drawer returns to Discover view (not catalog)

### Scenario 10: YouTube Records in Discover

**Setup**: Ensure test data includes YouTube records with Publish states tags

**Verify**:
- [ ] YouTube records appear in appropriate sections
- [ ] YouTube cards show "Watch Video" or "Watch on YouTube" button
- [ ] YouTube cards do NOT show "Edit in Arcade" action
- [ ] Clicking YouTube card opens Drawer successfully (tests record resolution)
- [ ] YouTube record IDs follow "yt-{rowNumber}" format

### Scenario 11: Cache Regression Prevention

**Setup**: Clear browser cache, navigate to Discovery page

**Action**: Check browser DevTools Network tab for getDiscoveryBootstrap call

**Verify**:
- [ ] Response includes records with publishStateTags array field
- [ ] Response includes expiresAt timestamp
- [ ] Cache version in response is 4 (or current)

**Action**: Refresh page (should use cached data)

**Verify**:
- [ ] Console shows "⚡ Using cached bootstrap" or similar
- [ ] Records still display correctly
- [ ] Discover view sections render

**Action**: Delete discovery_bootstrap_cache from LocalStorage, refresh

**Verify**:
- [ ] Records reload correctly
- [ ] New cache entry has valid expiresAt
- [ ] Package 4 compact caching still functional

---

## Browser Test Execution Status

**Automated Tests**: ✅ All 57 tests passing (55 structural + 2 behavioral)  
**Manual DEV Scenarios**: ⏸️ Pending execution

**Execution Procedure**:
1. Deploy Package 5A to DEV Apps Script
2. Execute 11 DEV acceptance scenarios above
3. Record results (pass/fail) for each scenario
4. Document any issues found
5. Fix issues and re-verify
6. Update this document with verification date and sign-off

**Verification Record** (to be completed):
- Executed By: _____________
- Date: _____________
- Result: ⬜ PASS | ⬜ PASS with Notes | ⬜ FAIL
- Notes: _____________

---

## Dependencies

**Required Packages**:
- Package 1: Content type classification (format field)
- Package 2A: Global Header (layout foundation)
- Package 3A: Filter UI (filterState architecture, applySearchNow)
- Package 3B: Compact cards (card renderer used in sections)
- Package 4: Performance caching (cache schema version 3, expiresAt semantics)

**Concurrent Packages**: None (Package 5A is current development head)

---

## Deployment Notes

**Pre-Deployment**:
- ✅ All automated tests passing (57/57)
- ✅ All targeted fixes complete (commit 1402ad6)
- ⏸️ DEV deployment pending
- ⏸️ Manual browser scenarios pending (11 scenarios)
- ❌ PR not yet created

**Post-Deployment**:
- Verify cache invalidation (old version 3 caches rejected)
- Monitor for JavaScript errors in browser console
- Verify section rendering with live data
- Test view switching and filter preservation
- Verify YouTube record display in sections

**Rollback Plan**:
- Revert cache schema version from 4 to 3
- Remove getDiscoverSections() call from frontend
- Hide Discover tab in discovery.html
- Re-deploy previous main commit

---

## Related Documentation

- Original commit: 480314a "Package 5A: Discover View with Section-Based Browsing"
- Correction commit 1: 15dceee "fix(package-5a): Complete Discover View integration corrections"
- Correction commit 2: e85908e "Package 5A: Targeted corrections - view state restoration, safe event binding, behavioral tests"
- Correction commit 3 (initial): 3fd0afd "fix(package-5a): Cross-record tag normalization and URL/browser history state"
- Correction commit 3 (backend regression fix): 564c9c5 "fix(package-5a): Section display ordering and history restoration regressions"
- Correction commit 3 (frontend completion): 1402ad6 "fix(package-5a): Frontend section labels and complete history suppression"
- Roadmap: [docs/roadmap.md](../roadmap.md)
- Product decisions: [docs/product-decisions.md](../product-decisions.md)
- Deployment log: [docs/deployment-log.md](../deployment-log.md)
