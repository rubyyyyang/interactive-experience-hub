# Interactive Experience Hub: Development Roadmap

**Last Updated**: 2026-12-08  
**Status**: Package 5A merged, Package 5B ready for final review

---

## Package Overview

| Package | Status | Branch | PR | Merged | DEV Verified | Production | Evidence |
|---------|--------|--------|-----|--------|--------------|------------|----------|
| Package 1: Content Type Foundation | ✅ Merged | main | N/A (direct commit) | ✅ 2026-11-13 (ccec7b6) | Unknown | Unknown | PACKAGE-1-SUMMARY.md, DEV-VERIFICATION-CHECKLIST.md (incomplete) |
| Package 2A: Global Header (Hub) | ✅ Merged | main | #8 | ✅ 2026-11-19 | ✅ 2026-11-20 | Unknown | PR #8 body confirms DEV verification |
| Package 2B: Global Header (Intake/Status Tracker) | ✅ Merged (Intake repo) | N/A | Intake #11 | ✅ 2026-11-20 | ✅ 2026-11-20 | Unknown | Intake PR #11 merged, DEV browser acceptance Nov 20 |
| Hub Beta Feedback (PR #13) | ✅ Merged | main | #13 | ✅ 2026-11-30 | Unknown | Unknown | Content Type Toggle, Filter Discoverability |
| Package 3A: Filter UI & Browse | ✅ Merged | main | #11 | ✅ 2026-11-24 | Unknown | Unknown | VERIFICATION_REPORT.md, DEPLOY_TO_DEV.md (incomplete) |
| Package 3B: Compact Cards & Drawer | ✅ Merged | main | #12 | ✅ 2026-11-30 | ⚠️ Blocked | Unknown | PR #12 body warns "Do NOT deploy until manual verification complete" |
| Package 4: Performance Caching | ✅ Merged | main | #14 | ✅ 2026-12-01 | ✅ Complete | Unknown | PR #14 body documents complete DEV verification |
| Package 5A: Discover View, Catalog UX, Loading | ✅ Merged | main | #15 | ✅ 2026-12-08 | ✅ Complete | Unknown | 257 automated tests passing, DEV verified |
| Package 5B: Appears in - Placement Registry | 🔄 PR Review | feature/package-5b-appears-in-clean | #16 | ❌ No | ✅ Complete | No | 270 automated tests passing, DEV verified |

---

## Package Dependencies

```
Package 1 (Content Type Foundation)
  │
  ├─→ Package 2A (Global Header - Hub)
  │    │
  │    ├─→ Package 3A (Filter UI & Browse)
  │    │    │
  │    │    └─→ Package 3B (Compact Cards & Drawer)
  │    │
  │    └─→ Hub Beta Feedback PR #13 (parallel to 3A/3B)
  │         │
  │         └─→ Package 4 (Performance Caching)
  │              │
  │              └─→ Package 5A (Discover View)
  │
  └─→ Package 2B (Global Header - Intake/Status Tracker)
       Status unknown - requires Intake repository evidence
```

**Key Dependencies**:
- Package 2A must precede all UI packages (provides Global Header foundation)
- Package 3A must precede 3B (filter state management required for Drawer actions)
- Package 4 must precede 5A (cache schema version 3 required for 5A's increment to 4)
- Package 5A depends on 3A filter integration (publishStates filter builds on existing filter architecture)

---

## Original Requirements Baseline

**Source**: `Interact_Hub_Q4_Visual_Handoff.pdf` (recovered in ChatGPT, not in repository)  
**Total Requirements**: 33 tracked requirements  
**Requirement IDs**: HDR-01–03, SRC-01–03, NAV-01–03, DISC-01–03, CARD-01–04, DRW-01–06, SAVE-01–02, TYPE-01–05, DATA-01–02, QA-01–02

**Status**: ⚠️ Preliminary traceability - Original designs may be superseded by later approved decisions. Full reconciliation of all 33 requirements against implementation evidence and approved product decisions is pending.

### Requirement Traceability Table

**Status**: ⚠️ Preliminary - Reconciliation in progress

| Req ID | Historical Requirement (Q4 Visual Handoff) | Latest Approved Decision | Implementation Evidence | Verification Status |
|--------|---------------------------------------------|-------------------------|------------------------|---------------------|
| HDR-01 | Brand and page identity | Package 2A: Global Header | PR #8 | Pending Reconciliation |
| HDR-02 | Header utility actions | Package 2A: Create & Submit, Resources | PR #8 | Pending Reconciliation |
| HDR-03 | Username and account area | Unknown | Unknown | Pending Reconciliation |
| SRC-01 | Live autocomplete search | Manual Apply workflow (Nov 23, 2026) | Package 3A | Superseded - Pending Reconciliation |
| SRC-02 | Product and topic filters | Package 3A: Product, TDP, Sales Tactic, Creator, Format, etc. | PR #11 | Pending Reconciliation |
| SRC-03 | Results, reset and empty states | Package 3A: Apply, Reset, pending indication | PR #11 | Pending Reconciliation |
| NAV-01 | Distinct content-type tabs | Package 3A: Browse by Experience cards | PR #11 | Superseded - Pending Reconciliation |
| NAV-02 | Default and future pathways | Unknown | Unknown | Pending Reconciliation |
| NAV-03 | Contextual description and action | Unknown | Unknown | Pending Reconciliation |
| DISC-01 | Featured and Recently Added | Package 5A: Section-based Discover | Commits 480314a, 15dceee, e85908e | Pending Reconciliation |
| DISC-02 | View All and card navigation | Package 5A: View all functionality | Commits 480314a, 15dceee, e85908e | Pending Reconciliation |
| DISC-03 | Mixed-content discovery | Package 5A: Multi-tag section membership | Commits 480314a, 15dceee, e85908e | Pending Reconciliation |
| CARD-01 | Title-first visual hero | Package 3B: Compact card layout | PR #12 | Pending Reconciliation |
| CARD-02 | Small corner identity markers | Package 3B: Experience Type icons | PR #12 | Pending Reconciliation |
| CARD-03 | Real-thumbnail alternate state | Unknown | Unknown | Pending Reconciliation |
| CARD-04 | Clean supporting metadata | Package 3B: Metadata normalization | PR #12 | Pending Reconciliation |
| DRW-01 | Compact hero and hierarchy | Package 3B: Summary-first drawer | PR #12 | Pending Reconciliation |
| DRW-02 | Primary and secondary actions | Package 3B: CTA + Save/Copy/Selection | PR #12 | Pending Reconciliation |
| DRW-03 | About this experience | Package 3B: About section | PR #12 | Pending Reconciliation |
| DRW-04 | What was demo used in / Appears in | Package 5B: Placement_Registry integration | PR #16 | V1 Implemented - explicit Request_IDs only |
| DRW-05 | Condensed technical metadata | Package 3B: Collapsible metadata | PR #12 | Pending Reconciliation |
| DRW-06 | Related content / More like this | Deferred | None | Out of scope |
| SAVE-01 | Saved Demos experience | Baseline | Pre-package baseline | Pending Reconciliation |
| SAVE-02 | Add to selection | Package 3B: Selection Mode | PR #12 | Pending Reconciliation |
| TYPE-01 | Interactive Demos | Package 1: Interactive Demo classification | ccec7b6 | Pending Reconciliation |
| TYPE-02 | Video Demos | Package 1: Video Demo classification | ccec7b6 | Pending Reconciliation |
| TYPE-03 | YouTube collection | Package 1: YouTube classification | ccec7b6 | Pending Reconciliation |
| TYPE-04 | Livestreams | Unknown | Unknown | Pending Reconciliation |
| TYPE-05 | Other types / unindexed | Unknown | Unknown | Pending Reconciliation |
| DATA-01 | Shared versus specific fields | Unknown | Unknown | Pending Reconciliation |
| DATA-02 | Repository ownership split | Baseline: Request_Master vs YouTube_Responses | Architecture | Pending Reconciliation |
| QA-01 | Core UX acceptance tests | Package verification checklists | Various | Partial - Packages 2A, 4 only |
| QA-02 | Tracking / future iteration | Unknown | Unknown | Pending Reconciliation |

**Note**: This is a preliminary mapping. Full reconciliation requires comparing each original Q4 Visual Handoff design to approved product decisions and implementation evidence. Many original designs have been superseded or modified.

---

## Deferred Features

### From Package 1
- Video Demo repository/intake workflow
- Publishing workflow for Video Demo content
- Metadata ingestion pipeline for Video Demo
- UI/UX redesign beyond scoped packages

### From Package 5A/5B
- Repository schema changes
- "More like this" related content feature
- Event and Topic filters in Discover view
- Content type reclassification
- Stable ID migration
- KIOSK_ALL placement expansion (Package 5C)
- URL_MATCH auto-association (Package 5D)
- Historical event participation tracking

---

## Cross-Repository Dependencies

### Interactive Experience Intake
**Repository**: rubyyyyyang/interactive-experience-intake  
**Dependencies**:
- Creator submissions flow to Hub's Creator_Form_Raw and YouTube_Responses sheets
- Status Tracker navigation link in Hub Global Header (Package 2A)
- Environment-aware navigation between Hub and Intake (Package 2A)

**Integration Points**:
- `DiscoveryWebApp.js`: Detects DEV vs Production to route to correct Intake environment
- Global Header: "Explore Demos" and "Status Tracker" navigation items

### Databricks
**Dependencies**:
- YTD metrics pull (RM_Metrics.js)
- All-time metrics SQL output (manual paste to All Time Metrics sheet)
- Performance recommendations engine data source

**Integration Points**:
- Arcade_team_cluster warehouse
- dev.arcade_demo schema (read-only)

---

## Unknown Status Items

**Production Deployment**:
- All packages merged to main have unknown Production deployment status
- No deployment log maintained historically
- Cannot confirm which code version is live in Production Apps Script

**DEV Verification**:
- Package 1: Checklist exists but completion unknown
- Package 2B: No verification evidence
- Package 3A: Checklist exists but completion unknown
- Package 3B: Explicitly blocked pending manual verification per PR #12

**Missing Artifacts**:
- Q4 Visual Handoff PDF not in repository (recovered externally)
- Frozen requirements documents for Packages 2A, 2B, 3A, 3B, 4 (only Package 1 has summary)
- Original package planning documents or briefs

---

## Parallel Workstreams

### Hub Beta Feedback (PR #13)
**Purpose**: Address user feedback between Package 3B and Package 4  
**Merged**: 2026-11-30 (PR #13)  
**Scope**: Hub Discovery interface improvements only - **Separate from Package 2B**  
**Changes**:
- Content Type toggle to deselect (fix)
- Filter discoverability enhancement (More Filters button icon, chevron, helper text)
- Performance investigation diagnostic tools

**Integration**: Runs parallel to Package 3A/3B but merged before Package 4  
**Note**: PR #13 built on Package 3B branch, contains both beta feedback AND Package 3B changes per PR body investigation

### Package 2B: Global Header for Intake and Status Tracker
**Approved**: November 17, 2026  
**Scope**: 
- Phase 1: Shared Global Header component for Intake and Status Tracker applications
- Theme integration deferred
- Preserve: Gemini, Submission, Lifecycle, and Permissions features
- No backend workflow changes

**Status**: ⚠️ Implementation and deployment status unknown - requires Intake repository evidence  
**Repository**: rubyyyyyang/interactive-experience-intake  
**Note**: Track separately from Hub PR #13 - different scope and repository

### Performance Investigation
**Purpose**: Measure and optimize Discovery performance  
**Deliverables**:
- PERFORMANCE_INVESTIGATION.md (analysis)
- PERFORMANCE_FINDINGS.md (measured results)
- PERFORMANCE_RECOMMENDATION.md (implementation status)
- DiscoveryPerformanceDiagnostics.js (executable diagnostics)

**Outcome**: Led to Package 4 Strategy B implementation

---

## Current Development Status

**Active Work**: Package 5A (Discover View)  
**Branch**: feature/package-5a-discover  
**Worktree**: .claude/worktrees/package-5a-discover  
**Status**: Ready for DEV validation, 57 automated tests passing (commit 1402ad6)  
**Next Step**: Deploy to DEV and execute 11 browser acceptance scenarios

**Concurrent Sessions**: User indicated concurrent development sessions may be active - coordination required before merge

---

## Package Details

For detailed package requirements, implementation notes, and acceptance criteria, see:
- Package 1: `PACKAGE-1-SUMMARY.md` (exists)
- Package 2A: `DEPLOYMENT.md` (deployment guide only)
- Package 3A: `VERIFICATION_REPORT.md`, `DEPLOY_TO_DEV.md`
- Package 5A: `docs/packages/package-5a-discover-view.md` (to be created)

Additional package documentation to be created in `docs/packages/` directory.

---

## Next Steps

1. **Package 5A**: Complete DEV verification checklist and execute browser validation
2. **Documentation**: Create frozen requirements documents for Packages 2A, 2B, 3A, 3B, 4
3. **Deployment Tracking**: Establish deployment log and verify Production status for merged packages
4. **Missing Verification**: Complete DEV validation for Packages 1, 2B, 3A, 3B
5. **Requirements Reconciliation**: Detailed comparison of Q4 Visual Handoff vs implemented solutions
