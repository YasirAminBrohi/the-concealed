import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { installMessage, isDevelopmentSubreddit } from '../core/publishingPolicy.ts';

void describe('publishing policy', () => {
  void test('installation acknowledges setup without publishing a mystery', () => {
    const message = installMessage('the_concealed_dev');
    assert.match(message, /installed/i);
    assert.doesNotMatch(message, /post created|case-001/i);
  });

  void test('explicit-case development previews are unavailable in production communities', () => {
    assert.equal(isDevelopmentSubreddit('the_concealed_dev'), true);
    assert.equal(isDevelopmentSubreddit('the_concealed'), false);
    assert.equal(isDevelopmentSubreddit(undefined), false);
  });
});
