# Package 5A: DEV Verification Checklist

**Deployment**: 2026-12-02  
**Commit**: 1df5f91  
**Branch**: feature/package-5a-discover  
**DEV URL**: https://script.google.com/a/macros/redhat.com/s/AKfycbxvHiD1Xab3gsf0pYA-k5ZejnRyabPupv6gULcY4m21/dev  
**Script ID**: 1j9kP2ZqJpQoUdszg4-X1Nvc0BaMG23KB2uMKLvf3T35k4KfpoZac_xpQ

---

## Verification Status

**Browser Access**: ⚠️ Automated browser testing unavailable  
**Execution Method**: Manual browser testing required  
**Test Data**: Live spreadsheet data (read-only inspection)

---

## Pre-Validation Checks

- [x] Commit 1df5f91 tested locally (57/57 automated tests passing)
- [x] DEV Apps Script deployment successful (clasp push completed)
- [x] Deployment source matches tested commit
- [ ] DEV page loads without JavaScript errors (check browser console)
- [ ] Discover and Browse Catalog tabs visible between subtitle and search toolbar
- [ ] Browse Catalog is default active view

---

## Priority Scenarios

### Scenario 1: Section Rendering and Ordering

**Setup**: Navigate to DEV URL, click Discover tab

**Verify**:
- [ ] Featured section appears first (if records exist with Featured tag)
- [ ] "Recently Added" section appears second (if records exist with Latest tag)
- [ ] Other sections appear in alphabetical order by tag name
- [ ] Empty sections not rendered
- [ ] Each section shows up to 8 cards
- [ ] Cards use existing compact layout (purple gradient, title-first, Experience Type icon)
- [ ] Horizontal scrolling works if more than viewport width

**Evidence**: Screenshot or description of section order

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 2: Cross-Record Case-Insensitive Tag Matching

**Prerequisites**: 
- Requires test data with mixed-case Publish states tags
- Example: Record A "Featured, Latest", Record B "featured, Custom Tag", Record C "FEATURED, custom tag"

**Verify**:
- [ ] Only one "Featured" section appears (not three separate sections)
- [ ] Records A, B, C all appear in Featured section (case-insensitive grouping)
- [ ] Only one "Recently Added" section appears (Latest tag)
- [ ] Only one "Custom Tag" section appears (not two for Custom Tag vs custom tag)
- [ ] Display labels use canonical forms: "Featured", "Recently Added"
- [ ] Custom tags preserve first-seen capitalization from actual records

**Test Data Availability**: ⬜ Available | ⬜ Not Available

**If test data unavailable**: Mark as NOT TESTED, note that automated behavioral tests verify this logic with fixtures

**Evidence**: Screenshot of sections with mixed-case tags or note if test data unavailable

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 3: View All Filter Application and Display Labels

**Setup**: In Discover view, click "View all" for Featured section

**Verify**:
- [ ] Switches to Browse Catalog view
- [ ] Applied filters bar shows "Section: Featured" chip
- [ ] Results show only Featured records
- [ ] Other filters cleared (product, format, etc.)
- [ ] Search text cleared

**Setup**: Click "View all" for Latest section

**Verify**:
- [ ] Applied filters bar shows "Section: Recently Added" chip (not "Section: Latest")
- [ ] Results show only Latest records

**Setup**: Click "View all" for a custom tag section (e.g., "Custom Tag")

**Verify**:
- [ ] Applied filters bar shows "Section: Custom Tag" chip with original capitalization
- [ ] Notification shows correct capitalization: 'Viewing all "Custom Tag" demos'

**Evidence**: Screenshot of filter chips with correct display labels

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 4: Browser Back/Forward Navigation

**Setup**: 
1. Start at Browse Catalog with no filters (initial empty state)
2. Apply filter: Product: OpenShift
3. Switch to Discover tab
4. Click "View all" for Featured section (switches to catalog with Section: Featured)

**Action**: Click browser Back button

**Verify**:
- [ ] Returns to Discover view (not Browse Catalog)
- [ ] Featured section visible

**Action**: Click browser Back button again

**Verify**:
- [ ] Returns to Browse Catalog with Product: OpenShift filter
- [ ] Applied filters bar shows "Product: OpenShift" chip

**Action**: Click browser Back button again

**Verify**:
- [ ] Returns to Browse Catalog with no filters (initial empty state)
- [ ] No applied filters bar (or hidden)
- [ ] Results show all demos

**Action**: Click browser Forward button twice

**Verify**:
- [ ] Returns to Discover view after two forward clicks

**Evidence**: Description of navigation sequence success/failure

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 5: URL State Restoration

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
- [ ] Applied filters bar shows "Section: Featured" chip
- [ ] Results show only Featured records

**Evidence**: Copied URLs and restoration results

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 6: Filter State Preservation Across View Switches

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

**Evidence**: Filter preservation verification

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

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

**Evidence**: Panel state preservation verification

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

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

**Evidence**: Selection Mode state preservation

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 9: Existing Card and Drawer Actions

**Setup**: In Discover view, click card to open Detail Drawer

**Verify**:
- [ ] Drawer opens with same layout as Browse Catalog cards
- [ ] Launch/Watch button works
- [ ] Save button works (bookmark state syncs)
- [ ] Copy Link button works
- [ ] Add to selection button works (if Selection Mode active)
- [ ] "Edit in Arcade" action visible for Interactive Demo only
- [ ] Closing drawer returns to Discover view (not catalog)

**Evidence**: Drawer functionality verification

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 10: YouTube Records in Discover

**Setup**: Ensure test data includes YouTube records with Publish states tags

**Verify**:
- [ ] YouTube records appear in appropriate sections
- [ ] YouTube cards show "Watch Video" or "Watch on YouTube" button
- [ ] YouTube cards do NOT show "Edit in Arcade" action
- [ ] Clicking YouTube card opens Drawer successfully (tests record resolution)
- [ ] YouTube record IDs follow "yt-{rowNumber}" format

**Test Data Availability**: ⬜ Available | ⬜ Not Available

**Evidence**: YouTube record display verification

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

### Scenario 11: Cache Regression Prevention

**Setup**: Clear browser cache, navigate to Discovery page

**Action**: Check browser DevTools Network tab for getDiscoveryBootstrap call

**Verify**:
- [ ] Response includes records with publishStateTags array field
- [ ] Response includes expiresAt timestamp
- [ ] Cache version in response is 5 (or current)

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

**Evidence**: Cache version and functionality verification

**Result**: ⬜ PASS | ⬜ FAIL | ⬜ NOT TESTED

---

## Additional Checks

### JavaScript Errors
- [ ] No JavaScript errors in browser console on page load
- [ ] No errors when switching between views
- [ ] No errors when applying filters
- [ ] No errors when navigating back/forward

### Performance
- [ ] Page load time acceptable (< 3 seconds)
- [ ] View switching responsive (< 500ms)
- [ ] Section rendering smooth (no visible lag)

### Accessibility
- [ ] Tab switcher keyboard navigable
- [ ] View all links keyboard accessible
- [ ] Filter chips have remove buttons
- [ ] ARIA labels present for interactive elements

---

## Test Data Inspection

**Publish States Values** (read-only inspection):

To verify mixed-case test data availability without modifying production data:

```
1. Open Request_Master sheet in browser
2. Find "Publish states" column
3. Sample first 20 visible records
4. Record distinct capitalization patterns found
```

**Findings**: _[To be filled during verification]_

---

## Verification Summary

**Total Scenarios**: 11  
**Passed**: ___ / 11  
**Failed**: ___ / 11  
**Not Tested**: ___ / 11

**Critical Issues Found**: _[List any blocking issues]_

**Non-Critical Issues Found**: _[List minor issues]_

**Verification Date**: _______________  
**Verified By**: _______________  
**Browser**: _______________  
**Notes**: _[Any additional observations]_

---

## Next Steps

After verification completion:

1. If all scenarios PASS: Proceed to PR creation
2. If scenarios FAIL: Document failures, fix, redeploy, re-verify
3. If scenarios NOT TESTED due to test data: Note in PR description, verify with fixtures

**Do NOT merge to main or deploy to Production without approval.**
