# Interactive Experience Architecture

## System Overview

The Interactive Experience program has two primary systems:

**Interactive Experience Intake**
- Creator-facing submission experience for Interactive Demo and YouTube content
- AI-assisted metadata drafting
- Review and status tracking interface (Status Tracker)
- Writes Interactive Demo submissions to Creator_Form_Raw
- Writes YouTube submissions to YouTube_Responses
- Notifies Hub for downstream processing

**Interactive Experience Hub**
- Google Apps Script solution for downstream lifecycle management
- Spreadsheet operations, web experience, and background automation
- Content lifecycle management, performance review, search & discovery, notifications, and data synchronization

```mermaid
flowchart LR
    CREATOR[Creators] --> INTAKE[Interactive Experience Intake]

    INTAKE -->|Interactive Demo via Creator_Form_Raw| HUB[Interactive Experience Hub]
    INTAKE -->|YouTube via YouTube_Responses| HUB
```

## Inside the Interactive Experience Hub

The Hub operates through three main areas:

```mermaid
flowchart TB
    HUB[Interactive Experience Hub]

    HUB --> SHEET[Spreadsheet Operations]
    HUB --> WEB[Web Experience]
    HUB --> AUTO[Background Automation & Integrations]

    SHEET --> LIFE[Content Lifecycle Management]
    SHEET --> PERF[Performance Review & Metrics]

    WEB --> SEARCH[Search & Discovery]

    AUTO --> PROCESS[Submission & Workflow Processing]
    AUTO --> EMAIL[Creator Lifecycle Notifications]
    AUTO --> SLACK[Slack Notifications]
    AUTO --> TRIG[Form / Edit / Status Triggers]
    AUTO --> DATA[Data Sync & Databricks]
```

The spreadsheet is the Hub's operational workspace and data layer. The Apps Script project is the execution layer.

## Data flow

**Interactive Demo:**
```text
Interactive Experience Intake
        ↓
Creator_Form_Raw
        ↓
Interactive Experience Hub
        ↓
Request_Master
        ↓
Hub capabilities:
Lifecycle workflows / Creator notifications / Search & Discovery
```

**YouTube:**
```text
Interactive Experience Intake
        ↓
YouTube_Responses
        ↓
Interactive Experience Hub
        ↓
Hub capabilities:
Lifecycle workflows / Creator notifications / Search & Discovery
```

## Creator Lifecycle Notification Flow

The Hub centralizes creator lifecycle email notifications for both Interactive Demo and YouTube content.

```mermaid
graph TB
    INTAKE[Interactive Experience Intake]
    
    CFR[Creator_Form_Raw]
    YT[YouTube_Responses]
    
    HUB_DEMO[Hub: Submission Processing]
    RM[Request_Master]
    
    NORM[Lifecycle Event Normalization]
    
    DISPATCH[Creator Lifecycle Notification Dispatcher]
    GMAIL[Gmail]
    
    SENT_DEMO[Sent-State Tracking<br/>Request_Master]
    SENT_YT[Sent-State Tracking<br/>YouTube_Responses]
    
    INTAKE -->|Interactive Demo<br/>submission| CFR
    INTAKE -->|YouTube<br/>submission| YT
    
    CFR --> HUB_DEMO
    HUB_DEMO --> RM
    
    HUB_DEMO -->|SUBMISSION_RECEIVED| NORM
    RM -->|CONTENT_PUBLISHED| NORM
    RM -->|CONTENT_RETIRED| NORM
    
    YT -->|SUBMISSION_RECEIVED| NORM
    YT -->|CONTENT_RETIRED| NORM
    
    NORM --> DISPATCH
    DISPATCH --> GMAIL
    
    GMAIL -->|Interactive Demo<br/>email sent| SENT_DEMO
    GMAIL -->|YouTube<br/>email sent| SENT_YT
    
    SENT_DEMO --> RM
    SENT_YT --> YT
```

**Key principles:**
- Hub normalizes content-type-specific statuses into shared lifecycle events
- Interactive Demo produces three lifecycle events (submission, published, retired)
- YouTube produces two lifecycle events (submission, retired) — no separate published email
- Email sent-state tracking is independent from Slack notifications
- Intake does not send creator lifecycle emails independently

## Performance Review Workflow

The Hub supports periodic performance review by combining metrics data, generating recommendations, and facilitating creator update-plan responses.

See [Performance Recommendations](performance-recommendations.md) for detailed explanation of how recommendations are generated and what they mean.

```mermaid
graph TB
    DB[Databricks]
    ATM[All Time Metrics Sheet<br/>Manual SQL Paste]
    
    METRICS[RM_Metrics.js<br/>YTD Metrics Pull]
    ALLTIME[RH_AllTimeMetricsMap.js<br/>All-Time & L90 Sync]
    
    RM[Request_Master<br/>Metrics Storage]
    
    PERF[RM_Performance.js<br/>Performance Analysis]
    SIGNALS[Performance Signals & Flags<br/>Recommended Action & Priority<br/>Score / Tier / Trend]
    
    EMAILGEN[email_gen.js<br/>Email Draft Generator]
    DRAFT[Gmail Draft]
    
    FORM[Creator Update Form]
    RAW[lifecycle_raw_updates Sheet]
    ROUTE[onFormSubmit Routing]
    SYNC[onUpdatePlanFormSubmit<br/>syncFormResponsesToQueue]
    QUEUE[Response_Queue]
    
    DB --> METRICS
    METRICS --> RM
    
    ATM --> ALLTIME
    ALLTIME --> RM
    
    RM --> PERF
    PERF --> SIGNALS
    SIGNALS --> RM
    
    RM --> EMAILGEN
    EMAILGEN --> DRAFT
    
    DRAFT -.->|Creator responds| FORM
    FORM --> RAW
    RAW --> ROUTE
    ROUTE --> SYNC
    SYNC --> QUEUE
```

**Key components:**
- **RM_Metrics.js** — Pulls YTD engagement and sales metrics from Databricks API
- **RH_AllTimeMetricsMap.js** — Syncs all-time and L90 metrics from manual SQL paste
- **RM_Performance.js** — Analyzes metrics and generates performance signals, flags, and recommendations
- **email_gen.js** — Generates Gmail drafts for creator performance review (manual, not automatic lifecycle emails)
- **Performance review responses** — Routed through central onFormSubmit to Response_Queue for admin follow-up

**Important distinctions:**
- Performance review emails are **Gmail drafts** generated manually, not automatic lifecycle notifications
- YTD metrics (Databricks API) and all-time/L90 metrics (manual SQL) are separate workflows
- Creator update-plan responses flow through lifecycle_raw_updates → Response_Queue for admin review

## Content types

**Interactive Experience** is the overall program.

### Content classification and naming (frozen)

Content format is classified from the asset URL and mapped to a single display label used consistently across Discovery, lifecycle emails, Slack, and the Status Tracker. The classification logic is centralized in the Hub's `RM_ContentClassification.js` (`classifyContentFormat_()` / `getContentDisplayLabel_()` / `classifyArcadeLifecycleLabel_()`) and mirrored in Intake's `classifyStatusTrackerLabel_()`.

| Asset | Source repository | URL signal | Display label |
|-------|-------------------|------------|---------------|
| Arcade Interactive Demo | `Request_Master` (from `Creator_Form_Raw`) | Arcade share URL (not `/share/videos/`) | **Interactive Demo** |
| Arcade AI Video | `Request_Master` (from `Creator_Form_Raw`) | Arcade `/share/videos/` URL on `interact.redhat.com` or `arcade.software` | **Video Demo** |
| YouTube video / Short / Livestream | `YouTube_Responses` | `youtube.com` / `youtu.be` URL | **YouTube** |

Classification precedence: **YouTube > Video Demo (`/share/videos/`) > Interactive Demo > Lab**.

Arcade AI Video ("Video Demo") reuses the Interactive Demo submission and lifecycle pipeline (`Creator_Form_Raw` → `Request_Master`); it is distinguished only by its `/share/videos/` URL. "YouTube" is a distinct repository and lifecycle.

Each content type may maintain its own status model and workflow within its source repository.

### Field and concept distinctions

Several concepts are easy to conflate. They are independent and serve different purposes:

- **Asset Type** (content format / "Experience") — the frozen classification above: **Interactive Demo**, **Video Demo**, **YouTube** (plus Lab/Architecture). Derived from the asset URL by `classifyContentFormat_()`. Drives the display label and the Discover **Browse by Experience** filter.
- **Content Type** — a separate record metadata field describing format/style (an intake classification field). It is independent of Asset Type and is not used for the frozen label or Browse by Experience.
- **Video Format** — a **YouTube-only** sub-format detected by Intake's `detectYouTubeFormat_()`: **Video**, **Short**, or **Livestream**. It applies only to `YouTube_Responses` records, is creator-correctable, and does not change the Asset Type (which stays "YouTube").
- **Status** — the per-repository lifecycle status in the source repository (raw), e.g. Interactive Demo "Demo Received" … "Retired"; YouTube "Received"/"Published"/"Retired". The Hub normalizes raw statuses into the lifecycle events below (SUBMISSION_RECEIVED / CONTENT_PUBLISHED / CONTENT_RETIRED).
- **Publish states** — a curated, editorial **tag** column used only to build Discovery's **Discover tag** sections. It is *not* a lifecycle status. The cell is comma-separated and a record may carry several tags at once — for example, a `Publish states` value of `Featured, Latest, Summit 2026` places that record in the **Featured**, **Recently Added** (`Latest`), and **Summit 2026** sections. Matching is case-insensitive; `Latest` displays as "Recently Added".

## Repositories and identity

The Hub processes content from multiple repositories:

- **Creator_Form_Raw** — Initial Interactive Demo creator submissions from Intake
- **Request_Master** — Downstream Interactive Demo lifecycle and workflow records
- **YouTube_Responses** — YouTube intake and lifecycle records

Downstream lifecycle records are resolved using:

```text
sourceRepository + Number
```

where `sourceRepository` is the downstream lifecycle repository (Request_Master or YouTube_Responses) and `Number` refers to the value in that repository's `Number` column, not the physical spreadsheet row number.

## Lifecycle normalization

For creator lifecycle notifications, the Hub normalizes content-type-specific statuses into shared lifecycle events:

- **SUBMISSION_RECEIVED** — Initial creator submission
- **CONTENT_PUBLISHED** — Content has reached the published lifecycle stage
- **CONTENT_RETIRED** — Content is no longer active

Raw statuses can differ by content type, but lifecycle notifications use these normalized events.

**Example**: A newly submitted YouTube record may have raw `Status = Published` in YouTube_Responses, but still maps to `SUBMISSION_RECEIVED` for creator lifecycle notification purposes. This is because YouTube videos are already published to YouTube before entering the Interactive Experience workflow.

## Notification architecture

The Hub is the centralized lifecycle notification layer.

**Key principles**:
- Slack notifications and creator email notifications are independent channels
- Each channel maintains its own sent-state tracking
- One notification channel failing should not block the other
- Idempotency is enforced via per-event sent-state columns

**Sent-state columns** (example):
- `Creator Submission Email Sent?`
- `Creator Published Email Sent?`
- `Creator Retired Email Sent?`

These are independent from Slack notification sent flags.

**Terminology in notifications** (follows the frozen classification above):
- **Email** — Arcade lifecycle emails label the asset per `classifyArcadeLifecycleLabel_()` ("Interactive Demo" or "Video Demo"); YouTube lifecycle emails use "YouTube" ("YouTube submitted:", "YouTube retired:"). See [creator-lifecycle-emails.md](creator-lifecycle-emails.md).
- **Slack** — YouTube submission posts resolve the persisted record status via `resolveYouTubePersistedStatus_()` and render "📺 YouTube Video Published" when Status is Published, otherwise "📺 YouTube Video Submitted (<status>)" rather than assuming "Published".
- **Channel isolation** — a Slack failure is caught and logged so it cannot block the email channel (and vice versa).

## Discovery web app

The Hub provides a search and discovery web app for Interactive Experience content.

**Two views** (segmented control):
- **Discover** — the default landing view (no search/filter toolbar). Shows a **Browse by Experience** row and curated **Discover tag** sections (see below).
- **Browse Catalog** — the full, filterable catalog with search, Quick Filters, More Filters, Apply, and Reset.

### Browse by Experience vs. Discover tags

Within the Discover view there are two distinct ways to navigate, and they should not be conflated:

- **Browse by Experience** — filters the catalog by **content format / experience type** (All Experiences, Interactive Demos, Video Demos, YouTube, Livestreams, Architectures, Interactive Labs, Labs). Each card calls `browseByExperience(type)` and switches to Browse Catalog with that format filter applied. This is driven by the frozen content classification above.
- **Discover tags** — curated, editorially-assigned sections built from each record's `Publish states` column (e.g., **Featured**, **Recently Added** [stored as `Latest`], and custom tags). Sections are produced by `getDiscoverSections()` / `parsePublishStateTags_()` (case-insensitive, canonical display forms), ordered Featured → Recently Added → alphabetical, and each section is sorted newest-first (`compareByPublishTsDesc_`). "View all" switches to Browse Catalog filtered by that tag.

Browse by Experience answers "what *kind* of thing is this?"; Discover tags answer "what has been *curated/surfaced*?".

**Card display**:
- Type (Interactive Demo / Video Demo / YouTube)
- Title
- Primary Product
- Primary Topic
- Status

**Detail view Overview section**:
- Primary Product
- Product (other related products)
- Primary Topic
- Topic (other related topics)

Topic fields apply to Arcade submissions (Interactive Demo and Video Demo). YouTube records do not use Topic fields.

## Design principles

- **Content types may keep their own status models** — YouTube records use "Published" as their initial status (they are already live on YouTube before intake), while Interactive Demos use "Demo Received"
- **Shared lifecycle behavior is normalized in the Hub** — Downstream workflows operate on normalized lifecycle events, not raw statuses
- **Intake owns submission experience** — Creator-facing forms, AI-assisted drafting, and Status Tracker live in the Intake application
- **Hub owns downstream lifecycle orchestration** — Notifications, Discovery, performance analysis, and data synchronization are Hub responsibilities
