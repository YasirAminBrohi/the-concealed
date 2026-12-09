import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  installMessage,
  isDevelopmentSubreddit,
  isProductionSubreddit,
} from '../core/publishingPolicy.ts';

void describe('publishing policy', () => {
  void test('installation acknowledges setup without publishing a mystery', () => {
    const message = installMessage('the_concealed_dev');
    assert.match(message, /installed/i);
    assert.match(message, /daily at 12:00 PM PKT/i);
    assert.doesNotMatch(message, /post created|case-001/i);
  });

  void test('explicit-case development previews are unavailable in production communities', () => {
    assert.equal(isDevelopmentSubreddit('the_concealed_dev'), true);
    assert.equal(isDevelopmentSubreddit('the_concealed'), false);
    assert.equal(isDevelopmentSubreddit(undefined), false);
    assert.equal(isProductionSubreddit('the_concealed'), true);
    assert.equal(isProductionSubreddit('THE_CONCEALED'), true);
    assert.equal(isProductionSubreddit('the_concealed_123'), false);
    assert.equal(isProductionSubreddit('the_concealed_dev'), false);
    assert.equal(isProductionSubreddit('unrelated_subreddit'), false);
    assert.equal(isProductionSubreddit(undefined), false);
  });

  void test('only advertises production scheduling in the production subreddit', () => {
    assert.match(installMessage('the_concealed'), /Daily publishing is scheduled for 12:00 AM PKT/);
    assert.match(installMessage('the_concealed_dev'), /Development test publishing/);
    assert.match(installMessage('the_concealed_123'), /Scheduled publishing is unavailable/);
  });
});
