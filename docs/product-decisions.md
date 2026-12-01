# Interactive Experience Hub: Product Decisions

**Last Updated**: 2026-12-01  
**Purpose**: Document confirmed product and UI/UX decisions distinct from implementation-derived assumptions

---

## Decision Authority

**Product Decisions**: Design choices about user experience, interaction patterns, and content prioritization  
**Architecture Decisions**: System structure and technical patterns documented in [architecture.md](architecture.md)  
**Implementation Decisions**: Technical choices made during development (documented in package docs)

---

## Confirmed Product Decisions

### Manual Apply Workflow (Package 3A)

**Decision**: Require explicit "Apply" button click to reload results after filter changes  
**Rationale**: Prevents excessive backend requests while users explore filter combinations  
**Supersedes**: SRC-01 "Live autocomplete search" from Q4 Visual Handoff  
**Source**: Package 3A scope accepted November 23, 2026 (PR #11 created 2026-11-23)  
**Evidence**: VERIFICATION_REPORT.md, Package 3A implementation  
**Status**: ✅ Implemented and merged (2026-11-24)

**Original Design (SRC-01)**: Progressive result refinement with live autocomplete as user types  
**Approved Change**: Manual Apply button with pending state indication  
**Trade-off**: Extra click required, but reduces server load and allows filter exploration

**Details**:
- Search typing, Quick Filter clicks, Browse clicks, More Filters changes all mark pending
- Only "Apply" button, "Reset" button, individual filter chip removal, and synonym search trigger reload
- Pending state indicated by "Apply*" button text (simple feedback)
- Applied filters bar shows active filters as removable chips

**Trade-offs**:
- **Pro**: Reduces server load, allows filter exploration without reloading
- **Con**: Extra click required compared to live search
- **Original Design**: Live autocomplete with progressive result refinement

### Simplified Pending Feedback (Package 3A)

**Decision**: Use "Apply*" text change instead of orange border + pulsing animation  
**Rationale**: Cleaner UI, less visual noise  
**Evidence**: VERIFICATION_REPORT.md (Fix 4)  
**Status**: ✅ Implemented and merged

**Original Design**: Orange toolbar shadow + pulsing Apply button  
**Implemented Design**: Apply button text changes to "Apply*" when pending  

### Browse Catalog as Default View (Package 5A)

**Decision**: Browse Catalog is the default view when users arrive at Discovery page  
**Rationale**: Browse Catalog provides comprehensive filtering and search - better for power users and returning visitors  
**Status**: ✅ Implemented (CURRENT_VIEW = 'catalog')

**Details**:
- Tab bar shows "Discover" and "Browse Catalog" options
- Browse Catalog is active by default
- View switching preserves filter state
- Search visible in both views, but Apply in Discover switches to Catalog

**Alternative Considered**: Discover as default (more visually engaging for new users)  
**Decision Rationale**: Not documented - implementation choice or external decision

### Latest Tag Display Name (Package 5A)

**Decision**: "Latest" publish-state tag displays as "Recently Added" in UI  
**Rationale**: More user-friendly, clearer meaning  
**Status**: ✅ Implemented (DiscoveryWebApp.js getDiscoverSections mapping)

**Implementation**:
- Backend: Tag stored as "Latest" in Publish states field
- Display: Section header shows "Recently Added"
- Filter chip: Shows "Recently Added" when viewing all Latest items
- Canonical mapping: `{'Latest': 'Recently Added'}`

### Section Card Limit (Package 5A)

**Decision**: Maximum 8 cards per Discover section with horizontal scrolling  
**Rationale**: Balance content exposure with performance and visual density  
**Status**: ✅ Implemented (hard-coded limit in getDiscoverSections)

**Details**:
- Each section shows up to 8 cards
- Horizontal scrolling if more than 8 visible at viewport width
- "View all" link switches to Browse Catalog with section tag filter applied
- No configuration option (may be added in future)

**Alternative Considered**: Configurable limit or "Load more" pagination  
**Decision Rationale**: Not documented

### Edit in Arcade Placement (Package 3B)

**Decision**: Edit in Arcade moved from primary action area to compact action below secondary buttons  
**Rationale**: De-emphasize editing (not primary user goal), reduce visual clutter  
**Status**: ✅ Implemented and merged (PR #12)

**Details**:
- Drawer layout: Primary CTA (Launch/Watch) → Save/Copy/Selection → Edit in Arcade (compact)
- Only shown for Interactive Demo records with valid Arcade edit links
- Copies edit link to clipboard on click (preserved existing behavior)
- Shows success toast: "Edit link copied to clipboard"

**Original Design**: Not documented - inferred from Package 3B PR description  

### Featured and Latest Section Priority (Package 5A)

**Decision**: Featured section first, Latest section second, all others alphabetical  
**Rationale**: Highlight curated featured content and new additions  
**Status**: ✅ Implemented (getDiscoverSections sort logic)

**Details**:
- Section order: Featured → Latest (Recently Added) → Alphabetical by tag name
- Empty sections automatically hidden
- Multi-tag records appear in multiple sections
- Case-insensitive tag matching with canonical display forms

### Case-Insensitive Tag Matching (Package 5A)

**Decision**: Treat "Featured", "featured", "FEATURED" as same tag, preserve canonical capitalization  
**Rationale**: Prevent duplicate sections from inconsistent capitalization in spreadsheet  
**Status**: ✅ Implemented (parsePublishStateTags_ with canonical map)

**Implementation**:
- Canonical forms: "Featured", "Latest"
- Custom tags preserve first-seen capitalization
- Deduplication uses lowercase comparison
- Display uses canonical or first-seen form

### Content-Specific Button Labels (Package 3B)

**Decision**: Button text reflects content type  
**Status**: ✅ Implemented and merged (PR #12)

**Labels**:
- Interactive Demo: "Launch Demo"
- Video Demo: "Watch Video"
- YouTube with direct YouTube URL: "Watch on YouTube"
- YouTube with landing page (Drupal, RHAC): "Watch Video"

**Implementation**: `getLaunchButtonLabel()` function with hostname validation

---

## Conflicting or Unresolved Decisions

### Live Search vs Manual Apply

**Original Requirement (SRC-01)**: Live autocomplete search with progressive refinement  
**Implemented Solution**: Manual Apply workflow (approved November 23, 2026)  
**Status**: ✅ Superseded by Package 3A product decision

**Implications**:
- Original design expected real-time result updates as user types
- Current design requires explicit Apply action
- No clear record of decision-making process or stakeholder approval

**Recommendation**: Document decision rationale if known, or mark as implementation-driven choice

### Discover View Default

**Decision**: Browse Catalog as default  
**Alternative**: Discover as default  
**Status**: ⚠️ No documented rationale

**Questions**:
- Was this a product decision or implementation choice?
- Were user personas or use cases considered?
- Should this be A/B tested or made configurable?

**Recommendation**: Clarify decision authority and document rationale

### Section Card Limit Configuration

**Current**: Hard-coded 8 cards per section  
**Alternative**: Configurable limit or "Load more" pagination  
**Status**: ⚠️ No documented decision process

**Trade-offs**:
- **Fixed limit**: Simpler implementation, predictable performance, may hide content
- **Configurable**: More flexible, adds complexity, may impact performance
- **Load more**: Better for content discovery, more complex UX

**Recommendation**: Consider making configurable in future if usage data supports it

### View All Behavior (Package 5A)

**Decision**: View all clears search text and all unrelated filters, applies selected section tag, switches to Browse Catalog  
**Rationale**: Shows complete section contents without confusion from other active filters  
**Status**: ✅ Confirmed

**Behavior**:
- Clears search text
- Clears all filters except the selected section tag
- Applies publishStates filter with selected tag
- Switches from Discover to Browse Catalog view
- Shows complete section results

**Alternative Considered**: Preserve search and filters (show filtered subset of section)  
**Decision**: Complete section view provides clearer user experience

### YouTube Record ID Format

**Decision**: Use "yt-{rowNumber}" format for YouTube records  
**Rationale**: Distinguish from Request_Master numeric IDs, enable dual-repository discovery  
**Status**: ✅ Implemented (Package 1)

**Note**: This is both a product decision (ID format visible in URLs) and architecture decision (data model)

---

### Appears In vs Publish States (Package 5A)

**Decision**: "Appears in" is a separate future feature from "Publish states"  
**Status**: ⚠️ Deferred

**Publish States**: Comma-separated tags for section organization (Featured, Latest, custom tags)  
**Appears In** (DRW-04): Manually maintained multi-select field showing where demo was used  
**Distinction**: Publish states are curatorial/editorial; Appears in tracks actual usage context

**Future Implementation**: Manual multi-select field, separate from automated section tagging

## Implementation-Derived Assumptions

**Note**: These are patterns observed in implementation, not confirmed product decisions. May represent developer choices or unrecorded decisions.

### Metadata Display

**Observed**: Empty creator/metadata/links sections hidden in Drawer  
**Rationale (assumed)**: Reduce visual clutter, cleaner UI  
**Package**: 3B  
**Status**: Implemented but not documented as explicit decision

### Lucide Icon Usage

**Observed**: Lucide mouse-pointer-click icon for Interactive Demo  
**Rationale (assumed)**: Visual consistency, modern icon set  
**Package**: 3B  
**Status**: Implemented but not documented as design system decision

### Purple Gradient

**Observed**: Purple gradient header on cards  
**Rationale (assumed)**: Brand alignment, visual hierarchy  
**Package**: 3B  
**Status**: Implemented but not documented as design system decision

### 3-Line Clamps

**Observed**: Title and description both use 3-line clamp  
**Rationale (assumed)**: Content density optimization  
**Package**: 3B  
**Status**: Implemented but not documented as design system decision

---

## Design System Decisions (Deferred)

**Status**: No formal design system documentation exists  
**Recommendation**: Create design system guide if patterns solidify across future packages

**Potential Topics**:
- Color palette (purple accents, gradients)
- Icon library (Lucide vs alternatives)
- Typography (clamps, weights, sizes)
- Spacing system
- Component patterns (cards, drawers, buttons)

---

## Related Documentation

- **Architecture Decisions**: See [architecture.md](architecture.md) for system structure, data flows, and technical patterns
- **Package Requirements**: See [roadmap.md](roadmap.md) for requirement traceability
- **Package Details**: See `docs/packages/` for frozen package scopes
- **Original Design**: Q4 Visual Handoff PDF (recovered externally, not in repository)

---

## Decision-Making Process (Recommended)

For future product decisions:

1. **Document Decision**: Record decision, alternatives, rationale, decision-maker
2. **Link to Requirements**: Map to original requirement IDs from Q4 Visual Handoff
3. **Note Superseded Designs**: Explicitly mark when original design is changed
4. **Update This Document**: Keep product-decisions.md current
5. **Communicate Changes**: Inform stakeholders when user-facing behavior changes

---

## Questions for Stakeholders

1. **Manual Apply**: Should we revisit live search for specific scenarios (e.g., text search only)?
2. **Discover Default**: Should Discover be default for new users, Catalog for returning users?
3. **Section Limits**: Should card limit be configurable? Should we add "Load more" functionality?
4. **Design System**: Should we formalize design patterns (colors, icons, spacing) for future packages?
5. **A/B Testing**: Which decisions should be tested with users before finalizing?
