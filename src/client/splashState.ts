export type SplashInitFailure = 'no-case-scheduled' | 'missing-mapping' | 'unavailable';

export const getSplashInitFailure = (
  status: number,
  message?: string
): SplashInitFailure => {
  const normalized = message?.toLowerCase() ?? '';
  if (normalized.includes('no case is scheduled') || normalized.includes('no-case-scheduled')) {
    return 'no-case-scheduled';
  }
  if (status === 404 || normalized.includes('not mapped')) return 'missing-mapping';
  return 'unavailable';
};

export const splashFailureCopy: Record<SplashInitFailure, { title: string; detail: string }> = {
  'no-case-scheduled': {
    title: 'No Mystery Scheduled',
    detail: 'There is no daily mystery available for this date yet. Please check back later.',
  },
  'missing-mapping': {
    title: 'Case File Unavailable',
    detail: 'This post is not connected to an available mystery case.',
  },
  unavailable: {
    title: 'Case File Temporarily Unavailable',
    detail: 'We could not load this mystery right now. Please try again.',
  },
};

export const shouldRenderSplashCase = (
  loading: boolean,
  hasCaseData: boolean,
  failure: SplashInitFailure | null
): boolean => !loading && hasCaseData && failure === null;
