import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { isCurrentUserModerator } from '../services/moderatorAuth.ts';

void describe('server-side moderator authorization', () => {
  void test('authorizes only a signed-in user listed as a subreddit moderator', async () => {
    const redditClient = {
      getCurrentUsername: async () => 'TrustedMod',
      getModerators: () => ({
        all: async () => [
          { username: 'anotheruser' },
          { username: 'trustedmod' },
        ],
      }),
    };

    assert.equal(
      await isCurrentUserModerator('the_concealed', redditClient),
      true
    );
    assert.equal(
      await isCurrentUserModerator(undefined, redditClient),
      false
    );
    assert.equal(
      await isCurrentUserModerator('the_concealed', {
        ...redditClient,
        getCurrentUsername: async () => undefined,
      }),
      false
    );
    assert.equal(
      await isCurrentUserModerator('the_concealed', {
        ...redditClient,
        getModerators: () => ({
          all: async () => [{ username: 'not-the-user' }],
        }),
      }),
      false
    );
  });

  void test('fails closed when the Reddit moderator lookup errors', async () => {
    const isModerator = await isCurrentUserModerator('the_concealed', {
      getCurrentUsername: async () => 'mod',
      getModerators: () => ({
        all: async () => {
          throw new Error('lookup unavailable');
        },
      }),
    });

    assert.equal(isModerator, false);
  });
});
