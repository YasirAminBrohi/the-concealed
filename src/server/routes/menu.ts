import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { publishDailyPost, publishDevelopmentPreviewPost } from '../core/post';
import { isDevelopmentSubreddit } from '../core/publishingPolicy';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    if (!isDevelopmentSubreddit(context.subredditName)) {
      return c.json<UiResponse>(
        { showToast: 'Development preview publishing is unavailable outside a development subreddit.' },
        403
      );
    }

    const result = await publishDevelopmentPreviewPost('case-001');

    if (result.success && result.postId) {
      return c.json<UiResponse>(
        {
          navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${result.postId}`,
          showToast: result.message,
        },
        200
      );
    }

    return c.json<UiResponse>(
      {
        showToast: result.message || 'Failed to create development preview post',
      },
      400
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create development preview post',
      },
      400
    );
  }
});

menu.post('/publish-daily', async (c) => {
  try {
    const result = await publishDailyPost();

    if (result.success && result.postId) {
      return c.json<UiResponse>(
        {
          navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${result.postId}`,
          showToast: result.message,
        },
        200
      );
    }

    return c.json<UiResponse>(
      {
        showToast: result.message,
      },
      400
    );
  } catch (error) {
    console.error(`Error in publish-daily menu: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to publish daily mystery',
      },
      500
    );
  }
});
