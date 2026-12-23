/**
 * RM_ContentClassification.js
 *
 * Centralized content-format detection and user-facing label mapping for the
 * Interactive Experience Hub. Single source of truth so Discovery rendering and
 * Arcade lifecycle notifications classify content the same way.
 *
 * Format detection is URL-based and mirrors the historical logic in
 * DiscoveryWebApp.js (normalizeDiscoveryRow_). Precedence matters:
 *   1. YouTube        (youtu.be / youtube.com)
 *   2. Video Demo     (Arcade video share URLs: /share/videos/)
 *   3. Interactive Demo (other interact.redhat.com / app.arcade.software)
 *   4. Lab            (interactive-lab / demo.redhat.com)
 *
 * Internal asset types, repository fields, statuses, and notification tracking
 * keys are intentionally NOT changed here — these helpers only derive the
 * user-facing classification/label.
 */

/** Canonical content-format values (also the user-facing labels). */
var CONTENT_FORMAT = {
  YOUTUBE: 'YouTube',
  VIDEO_DEMO: 'Video Demo',
  INTERACTIVE_DEMO: 'Interactive Demo',
  LAB: 'Lab',
  UNKNOWN: ''
};

/**
 * Detect the content format from a record's production and/or creation links.
 *
 * Recognizes Arcade video share URLs on both interact.redhat.com and
 * arcade.software (e.g. interact.redhat.com/share/videos/<id> and
 * arcade.software/share/videos/<id>, including app.arcade.software).
 *
 * @param {string} productionLink
 * @param {string} creationLink
 * @return {string} one of CONTENT_FORMAT values ('' when unrecognized/legacy)
 */
function classifyContentFormat_(productionLink, creationLink) {
  var blob = (String(productionLink || '') + ' ' + String(creationLink || '')).toLowerCase();

  if (/youtu\.be|youtube\.com/.test(blob)) {
    return CONTENT_FORMAT.YOUTUBE;
  }
  // Video Demo: Arcade video share URLs. Checked before the generic Arcade
  // pattern so arcade.software/share/videos/ is not misread as Interactive Demo.
  if (/(?:interact\.redhat\.com|arcade\.software)\/share\/videos\//.test(blob)) {
    return CONTENT_FORMAT.VIDEO_DEMO;
  }
  if (/interact\.redhat\.com|app\.arcade\.software/.test(blob)) {
    return CONTENT_FORMAT.INTERACTIVE_DEMO;
  }
  if (/interactive[\-\s]?lab|demo\.redhat\.com/.test(blob)) {
    return CONTENT_FORMAT.LAB;
  }
  return CONTENT_FORMAT.UNKNOWN;
}

/**
 * Map a detected content format to its user-facing display label.
 * Identity for recognized formats; '' for unknown/legacy records.
 *
 * @param {string} format a CONTENT_FORMAT value
 * @return {string} user-facing label
 */
function getContentDisplayLabel_(format) {
  switch (format) {
    case CONTENT_FORMAT.YOUTUBE: return 'YouTube';
    case CONTENT_FORMAT.VIDEO_DEMO: return 'Video Demo';
    case CONTENT_FORMAT.INTERACTIVE_DEMO: return 'Interactive Demo';
    case CONTENT_FORMAT.LAB: return 'Lab';
    default: return '';
  }
}

/**
 * Resolve the user-facing label for an Arcade (Request_Master) lifecycle record
 * used in creator notifications. Arcade AI Video (an Arcade video share URL)
 * maps to 'Video Demo'; everything else in Request_Master is 'Interactive Demo'.
 *
 * This deliberately defaults to 'Interactive Demo' so a record whose video link
 * is not yet populated keeps the existing wording rather than guessing.
 *
 * @param {string} productionLink
 * @param {string} creationLink
 * @return {string} 'Video Demo' | 'Interactive Demo'
 */
function classifyArcadeLifecycleLabel_(productionLink, creationLink) {
  return classifyContentFormat_(productionLink, creationLink) === CONTENT_FORMAT.VIDEO_DEMO
    ? CONTENT_FORMAT.VIDEO_DEMO
    : CONTENT_FORMAT.INTERACTIVE_DEMO;
}
