import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, reddit } from '@devvit/web/server';
import { publishDailyPost, publishDevelopmentPreviewPost } from '../core/post';
import { isDevelopmentSubreddit, isProductionSubreddit } from '../core/publishingPolicy';
import { isCurrentUserModerator } from '../services/moderatorAuth.ts';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    if (!(await isCurrentUserModerator(context.subredditName, reddit))) {
      return c.json<UiResponse>(
        { showToast: 'Moderator access is required.' },
        403
      );
    }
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
  if (!(await isCurrentUserModerator(context.subredditName, reddit))) {
    return c.json<UiResponse>(
      { showToast: 'Moderator access is required.' },
      403
    );
  }
  if (!isProductionSubreddit(context.subredditName)) {
    return c.json<UiResponse>(
      { showToast: 'Daily production publishing is unavailable in development subreddits.' },
      403
    );
  }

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
