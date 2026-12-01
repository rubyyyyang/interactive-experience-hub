# Interactive Experience Hub: Development Roadmap

**Last Updated**: 2026-12-01  
**Status**: Package 5A in development, Packages 1-4 and 2B merged to main

---

## Package Overview

| Package | Status | Branch | PR | Merged | DEV Verified | Production | Evidence |
|---------|--------|--------|-----|--------|--------------|------------|----------|
| Package 1: Content Type Foundation | ✅ Merged | main | N/A (direct commit) | ✅ 2026-11-13 (ccec7b6) | Unknown | Unknown | PACKAGE-1-SUMMARY.md, DEV-VERIFICATION-CHECKLIST.md (incomplete) |
| Package 2A: Global Header | ✅ Merged | main | #8 | ✅ 2026-11-19 | ✅ 2026-11-20 | Unknown | PR #8 body confirms DEV verification |
| Beta Feedback (PR #13) | ✅ Merged | main | #13 | ✅ 2026-11-30 | Unknown | Unknown | Content Type Toggle, Filter Discoverability - **Package 2B mapping unresolved** |
| Package 3A: Filter UI & Browse | ✅ Merged | main | #11 | ✅ 2026-11-24 | Unknown | Unknown | VERIFICATION_REPORT.md, DEPLOY_TO_DEV.md (incomplete) |
| Package 3B: Compact Cards & Drawer | ✅ Merged | main | #12 | ✅ 2026-11-30 | ⚠️ Blocked | Unknown | PR #12 body warns "Do NOT deploy until manual verification complete" |
| Package 4: Performance Caching | ✅ Merged | main | #14 | ✅ 2026-12-01 | ✅ Complete | Unknown | PR #14 body documents complete DEV verification |
| Package 5A: Discover View | 🔄 In Development | feature/package-5a-discover | Pending | ❌ No | ⏸️ Pending | No | 47 automated tests passing, targeted corrections complete |

---

## Package Dependencies

```
Package 1 (Content Type Foundation)
  │
  └─→ Package 2A (Global Header)
       │
       ├─→ Package 3A (Filter UI & Browse)
       │    │
       │    └─→ Package 3B (Compact Cards & Drawer)
       │
       └─→ Beta Feedback PR #13 (parallel to 3A/3B - Package 2B label unresolved)
            │
            └─→ Package 4 (Performance Caching)
                 │
                 └─→ Package 5A (Discover View)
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

| Req ID | Requirement | Assigned Package | Implementation Status | Notes |
|--------|-------------|------------------|----------------------|-------|
| HDR-01 | Global Header component | Package 2A | ✅ Implemented | PR #8 |
| HDR-02 | Environment-aware navigation | Package 2A | ✅ Implemented | PR #8 |
| HDR-03 | Resources dropdown | Package 2A | ✅ Implemented | PR #8 |
| SRC-01 | Search input visibility | Multiple packages | ✅ Implemented | Baseline + Package 3A |
| SRC-02 | Manual Apply workflow | Package 3A | ✅ Implemented | Supersedes original live autocomplete |
| SRC-03 | Pending filter indication | Package 3A | ✅ Implemented | Simplified from original design |
| NAV-01 | Browse by Experience | Package 3A | ✅ Implemented | PR #11 |
| NAV-02 | Quick Filters | Package 3A | ✅ Implemented | PR #11 |
| NAV-03 | More Filters panel | Package 3A | ✅ Implemented | PR #11 |
| DISC-01 | Section-based Discover view | Package 5A | ✅ Implemented | Commits 480314a, 15dceee, e85908e |
| DISC-02 | View switching (Discover/Catalog) | Package 5A | ✅ Implemented | Commits 480314a, 15dceee, e85908e |
| DISC-03 | Filter state preservation | Package 5A | ✅ Implemented | Commits 480314a, 15dceee, e85908e |
| CARD-01 | Compact card layout | Package 3B | ✅ Implemented | PR #12 |
| CARD-02 | Experience Type icons | Package 3B | ✅ Implemented | PR #12 |
| CARD-03 | Title-first with 3-line clamp | Package 3B | ✅ Implemented | PR #12 |
| CARD-04 | Purple gradient header | Package 3B | ✅ Implemented | PR #12 |
| DRW-01 | Summary-first drawer layout | Package 3B | ✅ Implemented | PR #12 |
| DRW-02 | Full-width primary CTA | Package 3B | ✅ Implemented | PR #12 |
| DRW-03 | Add to selection button | Package 3B | ✅ Implemented | PR #12 |
| DRW-04 | Edit in Arcade action | Package 3B | ✅ Implemented | PR #12 |
| DRW-05 | Metadata section collapsible | Package 3B | ✅ Implemented | PR #12 |
| DRW-06 | Empty section hiding | Package 3B | ✅ Implemented | PR #12 |
| SAVE-01 | Save/bookmark functionality | Baseline | ✅ Implemented | Pre-package baseline |
| SAVE-02 | Saved demos modal | Baseline | ✅ Implemented | Pre-package baseline |
| TYPE-01 | Interactive Demo classification | Package 1 | ✅ Implemented | ccec7b6 |
| TYPE-02 | Video Demo classification | Package 1 | ✅ Implemented | ccec7b6 |
| TYPE-03 | YouTube classification | Package 1 | ✅ Implemented | ccec7b6 |
| TYPE-04 | Content-specific button labels | Package 1 + Package 3B | ✅ Implemented | ccec7b6 + PR #12 |
| TYPE-05 | Edit link generation rules | Package 1 + Package 3B | ✅ Implemented | ccec7b6 + PR #12 |
| DATA-01 | Cache schema versioning | Package 4 + Package 5A | ✅ Implemented | PR #14 (v3), Package 5A (v4) |
| DATA-02 | Cache expiration tracking | Package 4 | ✅ Implemented | PR #14 |
| QA-01 | Automated test coverage | All packages | ✅ Implemented | 192+ tests across all packages |
| QA-02 | DEV verification checklists | All packages | ⚠️ Partial | Only Packages 2A and 4 confirmed complete |

**Detailed reconciliation**: Pending separate analysis comparing original handoff designs to implemented solutions.

---

## Deferred Features

### From Package 1
- Video Demo repository/intake workflow
- Publishing workflow for Video Demo content
- Metadata ingestion pipeline for Video Demo
- UI/UX redesign beyond scoped packages

### From Package 5A
- Repository schema changes
- "Appears in" and "More like this" features
- Event and Topic filters in Discover view
- Content type reclassification
- Stable ID migration
- Additional performance optimization beyond cache improvements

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

### Beta Feedback (PR #13)
**Purpose**: Address user feedback between Package 3B and Package 4  
**Merged**: 2026-11-30 (PR #13)  
**Package Label**: ⚠️ "Package 2B" label used in earlier documentation but not confirmed in PR #13 body - exact package mapping unresolved  
**Changes**:
- Content Type toggle to deselect (fix)
- Filter discoverability enhancement (More Filters button icon, chevron, helper text)
- Performance investigation diagnostic tools

**Integration**: Runs parallel to Package 3A/3B but merged before Package 4  
**Note**: PR #13 built on Package 3B branch, contains both beta feedback AND Package 3B changes per PR body investigation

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
**Status**: Targeted corrections complete, 47 automated tests passing  
**Next Step**: Create DEV verification checklist and execute browser validation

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
