type ModeratorRecord = {
  username?: string;
};

export type ModeratorAuthRedditClient = {
  getCurrentUsername: () => Promise<string | undefined>;
  getModerators: (options: { subredditName: string }) => {
    all: () => Promise<ModeratorRecord[]>;
  };
};

export const isCurrentUserModerator = async (
  subredditName: string | undefined,
  redditClient: ModeratorAuthRedditClient
): Promise<boolean> => {
  if (!subredditName) return false;

  try {
    const username = await redditClient.getCurrentUsername();
    if (!username) return false;
    const moderators = await redditClient
      .getModerators({ subredditName })
      .all();
    return moderators.some(
      (moderator) => moderator.username?.toLowerCase() === username.toLowerCase()
    );
  } catch (error) {
    console.warn('Could not verify the current user as a subreddit moderator:', error);
    return false;
  }
};
