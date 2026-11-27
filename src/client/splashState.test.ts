import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getSplashInitFailure, shouldRenderSplashCase, splashFailureCopy } from './splashState.ts';

void describe('splash initialization states', () => {
  void test('does not use Case 001 when initialization fails', () => {
    const failure = getSplashInitFailure(500);
    assert.equal(failure, 'unavailable');
    assert.doesNotMatch(splashFailureCopy[failure].detail, /case #?001/i);
  });

  void test('shows a no-scheduled-case state', () => {
    const failure = getSplashInitFailure(409, 'No case is scheduled for this date.');
    assert.equal(failure, 'no-case-scheduled');
    assert.match(splashFailureCopy[failure].title, /No Mystery Scheduled/i);
  });

  void test('shows a safe missing-mapping state', () => {
    const failure = getSplashInitFailure(404, 'This post is not mapped to a mystery case.');
    assert.equal(failure, 'missing-mapping');
    assert.doesNotMatch(splashFailureCopy[failure].detail, /redis|mapping key/i);
  });

  void test('renders only the case returned by successful initialization', () => {
    assert.equal(shouldRenderSplashCase(false, true, null), true);
    assert.equal(shouldRenderSplashCase(false, false, 'missing-mapping'), false);
  });
});
