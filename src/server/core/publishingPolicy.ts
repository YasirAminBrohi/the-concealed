/** Development preview publishing is deliberately unavailable in normal communities. */
export const PRODUCTION_PUBLISHING_SUBREDDIT = 'the_concealed';

export const isDevelopmentSubreddit = (subredditName: string | undefined): boolean =>
  Boolean(subredditName && subredditName.toLowerCase().endsWith('_dev'));

export const isProductionSubreddit = (subredditName: string | undefined): boolean =>
  Boolean(
    subredditName &&
      subredditName.toLowerCase() === PRODUCTION_PUBLISHING_SUBREDDIT
  );

export const installMessage = (subredditName: string | undefined): string => {
  if (!subredditName) return 'THE UNSEEN installed.';
  if (isDevelopmentSubreddit(subredditName)) {
    return `THE UNSEEN installed in r/${subredditName}. Development test publishing is scheduled daily at 12:00 PM PKT.`;
  }
  if (isProductionSubreddit(subredditName)) {
    return `THE UNSEEN installed in r/${subredditName}. Daily publishing is scheduled for 12:00 AM PKT.`;
  }
  return `THE UNSEEN installed in r/${subredditName}. Scheduled publishing is unavailable in this subreddit.`;
};
