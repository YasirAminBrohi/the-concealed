import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import { publishDailyPost } from '../core/post';
import { publishDevelopmentTestPost } from '../core/developmentTestPublishing';
import { isDevelopmentSubreddit, isProductionSubreddit } from '../core/publishingPolicy';
import { getTodayPakistanDate } from '../services/caseLibrary';

export const scheduler = new Hono();

scheduler.post('/daily-publish', async (c) => {
  if (!isProductionSubreddit(context.subredditName)) {
    console.warn(
      `[THE UNSEEN SCHEDULER] Skipped production publishing outside a production subreddit: ${context.subredditName ?? 'unknown'}`
    );
    return c.json(
      {
        success: false,
        code: 'not-production-subreddit',
        message: 'Daily production publishing is unavailable in development subreddits.',
      },
      403
    );
  }

  const pktDate = getTodayPakistanDate();
  console.log(`[THE UNSEEN SCHEDULER] Triggered 12:00 AM PKT daily publish job for date ${pktDate}`);

  try {
    const result = await publishDailyPost();
    if (result.success) {
      return c.json({
        success: true,
        date: result.date ?? pktDate,
        postId: result.postId,
        caseId: result.caseId,
        code: result.code,
        message: result.message,
      });
    } else {
      console.warn(`[THE UNSEEN SCHEDULER] Daily publishing warning: ${result.message}`);
      return c.json(
        {
          success: false,
          date: result.date ?? pktDate,
          caseId: result.caseId,
          code: result.code,
          error: result.message,
        },
        500
      );
    }
  } catch (err) {
    console.error('[THE UNSEEN SCHEDULER] Exception during daily publishing:', err);
    return c.json({ success: false, error: String(err), date: pktDate }, 500);
  }
});

scheduler.post('/development-test-publish', async (c) => {
  const subredditName = context.subredditName;
  if (!isDevelopmentSubreddit(subredditName)) {
    console.warn(
      `[THE UNSEEN DEV TEST] Skipped scheduled publication outside a _dev subreddit: ${subredditName ?? 'unknown'}`
    );
    return c.json(
      {
        success: false,
        code: 'not-development-subreddit',
        message: 'Development test publishing is only available in subreddits ending in _dev.',
      },
      403
    );
  }

  try {
    const result = await publishDevelopmentTestPost(subredditName);
    if (result.code === 'no-eligible-case') {
      console.warn(`[THE UNSEEN DEV TEST] ${result.identifier}: ${result.message}`);
    } else if (result.success && result.code === 'published') {
      console.log(
        `[THE UNSEEN DEV TEST] Published ${result.identifier} in r/${subredditName}: case ${result.caseId}, post ${result.postId}`
      );
    } else if (result.code !== 'already-published') {
      console.warn(`[THE UNSEEN DEV TEST] ${result.identifier}: ${result.message}`);
    }
    return c.json(result, result.success || result.code === 'already-published' ? 200 : 409);
  } catch (err) {
    console.error('[THE UNSEEN DEV TEST] Exception during development test publishing:', err);
    return c.json({ success: false, code: 'error', error: String(err) }, 500);
  }
});
