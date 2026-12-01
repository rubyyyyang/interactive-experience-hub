# Package 5A: Discover View with Section-Based Browsing

Implements the Discover tab in the Interact Hub with section-based content organization using publish-state tags.

## Summary

This PR adds a new **Discover view** to the Interact Hub that organizes demos into horizontal scrolling sections based on their `Publish states` tags. Users can switch between the new Discover view and the existing Browse Catalog view via a tab bar.

## Key Features

### 🎯 View Switching
- Tab bar placed between page subtitle and search toolbar
- **Browse Catalog** (default): Existing catalog experience with filters and search
- **Discover**: Section-based browsing organized by publish-state tags
- Filter and search state preserved when switching views

### 📂 Section-Based Organization
- Each distinct `Publish states` tag automatically creates a section
- **Featured** and **Latest** sections appear first
- Other sections sorted alphabetically
- Records with multiple tags appear in multiple sections
- Empty sections automatically hidden
- Up to 8 cards per section with horizontal scrolling

### 🔗 View All Functionality
- Each section has a "View all" link
- Clicking switches to Browse Catalog with that tag's filter applied
- Clears other filters to show complete tag results
- Preserves search text if present

### 🔄 Data Model Enhancement
- Added `publishStateTags` array field to discovery record model
- Server-side filtering by publish-state tags via facet map
- Incremented cache schema version to 4 (invalidates legacy caches)
- Comma-separated tag parsing with normalization and deduplication

## Technical Implementation

### Backend (DiscoveryWebApp.js)
- `parsePublishStateTags_()` - Parse and normalize tags from Publish states field
- `publishStateTags` facet map in index bundle for efficient filtering
- `publishStates` parameter in discovery params and filtering logic
- Cache schema version 4 for new record structure

### Frontend (discovery.html, discovery_css.html, discovery_js.html)
- Tab switcher component with active states
- `switchView()` function for view management
- `renderDiscoverView()` for section-based layout generation
- `viewAllForTag()` for filter application and view transition
- URL state management for publishStates filter

## Testing

- ✅ All existing tests pass (no regressions)
- ✅ New test suite: `tests/package-5a-discover-view.test.js`
- ✅ Coverage: tag parsing, view switching, section rendering, filtering, URL state

## Product Decisions

### In Scope
- ✅ Two-view system with tab switcher
- ✅ Publish states as single source of truth
- ✅ Automatic section creation for new tags
- ✅ Multi-section record membership
- ✅ Featured/Latest priority ordering
- ✅ 8 cards per section with View all
- ✅ Filter preservation across view switches
- ✅ Manual search Apply behavior
- ✅ Content-type icons preserved on cards
- ✅ Existing card renderer and detail drawer reused

### Out of Scope (Future Work)
- Repository schema changes
- "Appears in" and "More like this" features
- Event and Topic filters in Discover view
- Content type reclassification
- Stable ID migration
- Additional performance optimization

## Deployment Notes

### Pre-Deployment
- ✅ Code ready for review
- ✅ Tests passing
- ⚠️ **DO NOT** deploy to Apps Script yet (concurrent development in progress)
- ⚠️ **DO NOT** modify live spreadsheet data

### Post-Approval Deployment
1. Coordinate with other development sessions
2. Deploy to DEV environment following runbook
3. Verify cache invalidation (old caches will be rejected)
4. Test section rendering with live data
5. Verify View all filter application
6. Test view switching and URL state

### Cache Behavior
- Cache schema version incremented from 3 to 4
- Legacy caches (version 3) will be automatically invalidated
- New caches include `publishStateTags` array in each record
- No manual cache clearing needed (automatic version check)

## Screenshots / Demo

_To be added after review - DEV deployment required for screenshots_

## Verification Checklist

Before merging:
- [ ] Code review approved
- [ ] All tests passing
- [ ] Concurrent development sessions coordinated
- [ ] DEV deployment verified
- [ ] Section rendering tested with live data
- [ ] View switching and filter preservation confirmed
- [ ] URL state restoration working
- [ ] Cache invalidation verified
- [ ] No unintended side effects on Browse Catalog

## Related Issues

- Package 5A scope document
- Package 4 (Performance) - cache schema dependency

## Questions for Reviewers

1. Should we add analytics tracking for Discover view usage?
2. Should "View all" preserve other active filters, or clear them (current: clear)?
3. Should we add a visual indicator when viewing filtered results from Discover?

---

**Ready for Review** - Implementation complete, all tests passing, waiting for concurrent development coordination before DEV deployment.
