/** Development preview publishing is deliberately unavailable in normal communities. */
export const isDevelopmentSubreddit = (subredditName: string | undefined): boolean =>
  Boolean(subredditName && subredditName.toLowerCase().endsWith('_dev'));

export const installMessage = (subredditName: string | undefined): string =>
  subredditName
    ? `THE UNSEEN installed in r/${subredditName}. Daily publishing is scheduled for 05:05 AM PKT.`
    : 'THE UNSEEN installed. Daily publishing is scheduled for 05:05 AM PKT.';
