import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  CASE_LIBRARY,
  REQUIRED_PRODUCTION_CASE_IDS,
  getPublicCaseData,
  getTodayPakistanDate,
  getCaseForDate,
  validateProductionCaseLibrary,
} from '../services/caseLibrary.ts';

void describe('Case Library & Mystery Fairness', () => {
  void test('all required cases exist and are fully populated', () => {
    assert.deepEqual(
      Object.keys(CASE_LIBRARY).sort(),
      [...REQUIRED_PRODUCTION_CASE_IDS].sort(),
      'Production requires the exact case-001 through case-010 IDs'
    );
    assert.equal(validateProductionCaseLibrary().valid, true);
    for (const id of REQUIRED_PRODUCTION_CASE_IDS) {
      const c = CASE_LIBRARY[id];
      assert.ok(c, `Case ${id} must exist in library`);
      assert.ok(c.title && c.title.length > 0, `Case ${id} must have a title`);
      assert.ok(c.caseNumber.startsWith('CASE #'), `Case ${id} number format`);
      assert.ok(c.introduction.length > 50, `Case ${id} introduction must be substantive`);
      assert.ok(c.objective.length > 10, `Case ${id} objective must be clear`);
      assert.equal(c.maxInspections, 3, `Max inspections must be 3`);
      assert.equal(c.objects.length, 6, `Case ${id} must have exactly 6 inspectable objects`);

      // Verify each object has matching evidence
      const objectIds = new Set<string>();
      for (const obj of c.objects) {
        assert.ok(!objectIds.has(obj.id), `Object ID ${obj.id} must be unique`);
        objectIds.add(obj.id);
        assert.ok(obj.sceneX >= 0 && obj.sceneX <= 100, `sceneX within bounds`);
        assert.ok(obj.sceneY >= 0 && obj.sceneY <= 100, `sceneY within bounds`);

        const evidence = c.evidenceMap[obj.id];
        assert.ok(evidence, `Object ${obj.id} must have corresponding evidence in evidenceMap`);
        assert.ok(evidence.evidenceText.length > 20, `Evidence text must be substantive`);
        assert.ok(evidence.detailedObservation.length > 10, `Observation must be substantive`);
      }

      // Verify answer rubric
      assert.ok(c.rubric.correctConclusion.length > 20, `Rubric conclusion`);
      assert.ok(c.rubric.requiredFacts.length >= 2, `Rubric must have required facts`);
      assert.ok(c.rubric.supportingEvidence.length >= 3, `Rubric must have supporting evidence`);
      assert.ok(c.officialSolution.length > 30, `Official solution`);
      assert.ok(c.officialExplanation.length > 30, `Official explanation`);
    }
  });

  void test('rejects a missing required case even when an unrelated case keeps the count at ten', () => {
    const removedCase = CASE_LIBRARY['case-004']!;
    const unrelatedCase = CASE_LIBRARY['case-010']!;
    delete CASE_LIBRARY['case-004'];
    CASE_LIBRARY['case-011'] = unrelatedCase;

    try {
      const validation = validateProductionCaseLibrary();
      assert.equal(validation.valid, false);
      assert.deepEqual(validation.missingCaseIds, ['case-004']);
      assert.deepEqual(validation.unexpectedCaseIds, ['case-011']);
    } finally {
      delete CASE_LIBRARY['case-011'];
      CASE_LIBRARY['case-004'] = removedCase;
    }
  });

  void test('getPublicCaseData masks confidential solution before reveal time', () => {
    const case1 = CASE_LIBRARY['case-001']!;
    const publicUnrevealed = getPublicCaseData(case1, false);

    assert.equal(publicUnrevealed.isRevealed, false);
    assert.equal(publicUnrevealed.officialSolution, undefined);
    assert.equal(publicUnrevealed.officialExplanation, undefined);
    assert.equal(publicUnrevealed.title, case1.title);
    assert.equal(publicUnrevealed.objects.length, 6);
  });

  void test('getPublicCaseData exposes official solution after reveal time', () => {
    const case1 = CASE_LIBRARY['case-001']!;
    const publicRevealed = getPublicCaseData(case1, true);

    assert.equal(publicRevealed.isRevealed, true);
    assert.equal(publicRevealed.officialSolution, case1.officialSolution);
    assert.equal(publicRevealed.officialExplanation, case1.officialExplanation);
  });

  void test('all case solutions reveal at midnight Pakistan time', () => {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });

    for (const caseData of Object.values(CASE_LIBRARY)) {
      assert.equal(
        formatter.format(new Date(caseData.revealDate)),
        '00:00',
        `${caseData.caseNumber} reveal time`
      );
    }
  });

  void test('getTodayPakistanDate returns valid YYYY-MM-DD format', () => {
    const dateStr = getTodayPakistanDate();
    assert.match(dateStr, /^\d{4}-\d{2}-\d{2}$/);
  });

  void test('getCaseForDate rejects invalid and pre-launch dates', () => {
    assert.equal(getCaseForDate('2026-11-16'), undefined);
    assert.equal(getCaseForDate('not-a-date'), undefined);
  });

  void test('getCaseForDate resolves scheduled dates deterministically', () => {
    const c1a = getCaseForDate('2026-11-17');
    const c1b = getCaseForDate('2026-11-17');
    const c2 = getCaseForDate('2026-11-18');
    const c3 = getCaseForDate('2026-11-19');
    const c4 = getCaseForDate('2026-11-20');
    const c10 = getCaseForDate('2026-11-26');

    assert.equal(c1a?.id, 'case-001');
    assert.equal(c1b?.id, 'case-001');
    assert.equal(c2?.id, 'case-002');
    assert.equal(c3?.id, 'case-003');
    assert.equal(c4?.id, 'case-004');
    assert.equal(c10?.id, 'case-010');
  });

  void test('getScheduledCaseIdForDate returns stable mapping', async () => {
    const { getScheduledCaseIdForDate } = await import('../services/caseLibrary.ts');
    assert.equal(getScheduledCaseIdForDate('2026-11-17'), 'case-001');
    assert.equal(getScheduledCaseIdForDate('2026-11-18'), 'case-002');
    assert.equal(getScheduledCaseIdForDate('2026-11-19'), 'case-003');
    assert.equal(getScheduledCaseIdForDate('2026-11-20'), 'case-004');
    assert.equal(getScheduledCaseIdForDate('2026-11-21'), 'case-005');
    assert.equal(getScheduledCaseIdForDate('2026-11-22'), 'case-006');
    assert.equal(getScheduledCaseIdForDate('2026-11-23'), 'case-007');
    assert.equal(getScheduledCaseIdForDate('2026-11-24'), 'case-008');
    assert.equal(getScheduledCaseIdForDate('2026-11-25'), 'case-009');
    assert.equal(getScheduledCaseIdForDate('2026-11-26'), 'case-010');
    // After the initial dated sequence, publishing must continue by cycling
    // through the full validated library rather than stopping at Case #010.
    assert.equal(getScheduledCaseIdForDate('2026-11-27'), 'case-001');
    assert.equal(getScheduledCaseIdForDate('2026-12-04'), 'case-008');
    assert.equal(getScheduledCaseIdForDate('2099-01-01'), 'case-004');
  });
});
