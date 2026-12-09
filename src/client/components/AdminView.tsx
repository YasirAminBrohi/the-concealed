import React, { useState, useEffect, useCallback } from 'react';
import { Shield, Send, CheckCircle, Clock } from 'lucide-react';
import { showToast } from '@devvit/web/client';

type AdminCaseSummary = {
  id: string;
  caseNumber: string;
  title: string;
  difficulty: string;
  scheduledDate: string;
  revealDate: string;
  status: string;
  objectsCount: number;
};

type DevelopmentResetPost = {
  id: string;
  title: string;
  permalink: string;
  createdAt: string;
};

type DevelopmentResetPreview = {
  subredditName: string;
  complete: boolean;
  lockBusy: boolean;
  posts: DevelopmentResetPost[];
  protectedDailyPosts: DevelopmentResetPost[];
  redisKeys: string[];
  redisKeyPatterns: string[];
  protectedRedisKeyPatterns: string[];
  warning?: string;
};

type ProductionHistoryReport = {
  readyForMigration: boolean;
  redditListingComplete: boolean;
  redisMappingInventoryComplete: boolean;
  manualRedisInventoryRequired: boolean;
  lastVerifiedProductionCase?: { caseId: string; date: string };
  issues: Array<{ code: string; date?: string; postId?: string; message: string }>;
};

type PendingProductionRun = {
  date: string;
  caseId: string;
  status: string;
  reservationStatus: string;
  postId?: string;
  lastError?: string;
  recoveryStatus: string;
  recoveryLog: Array<{ action: string; actionId: string; actor: string; at: string }>;
};

const DEVELOPMENT_RESET_CONFIRMATION = 'RESET the_concealed_123_dev';
const PRODUCTION_MIGRATION_CONFIRMATION = 'APPLY PRODUCTION SEQUENCE MIGRATION';

export const AdminView: React.FC = () => {
  const [cases, setCases] = useState<AdminCaseSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [resetPreview, setResetPreview] = useState<DevelopmentResetPreview | null>(null);
  const [resetConfirmation, setResetConfirmation] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [historyStartDate, setHistoryStartDate] = useState('');
  const [historyEndDate, setHistoryEndDate] = useState('');
  const [historyReport, setHistoryReport] = useState<ProductionHistoryReport | null>(null);
  const [historyConfirmation, setHistoryConfirmation] = useState('');
  const [historyCompleteAttested, setHistoryCompleteAttested] = useState(false);
  const [mappingInventoryAttested, setMappingInventoryAttested] = useState(false);
  const [pendingRun, setPendingRun] = useState<PendingProductionRun | null>(null);
  const [recoveryPostId, setRecoveryPostId] = useState('');
  const [recoveryReason, setRecoveryReason] = useState('');
  const [notCreatedConfirmed, setNotCreatedConfirmed] = useState(false);
  const [productionAdminBusy, setProductionAdminBusy] = useState(false);
  const [productionAdminMessage, setProductionAdminMessage] = useState<string | null>(null);

  const fetchCases = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/cases');
      if (res.ok) {
        const data = await res.json();
        setCases(data.cases || []);
      }
    } catch (err) {
      console.error('Error fetching admin cases:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/cases')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setCases(data.cases || []);
        }
      })
      .catch((err) => console.error('Error fetching admin cases:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handlePublishCase = async (caseId: string) => {
    try {
      setPublishingId(caseId);
      const res = await fetch('/api/admin/development/publish-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Development preview created for ${caseId} (Post ID: ${data.postId || 'OK'})`);
        void fetchCases();
      } else {
        showToast(`Publish error: ${data.message || 'Failed'}`);
      }
    } catch (err) {
      showToast(`Publish error: ${err instanceof Error ? err.message : 'Unknown'}`);
    } finally {
      setPublishingId(null);
    }
  };

  const handleDevelopmentResetPreview = async () => {
    try {
      setResetBusy(true);
      setResetMessage(null);
      setResetConfirmation('');
      const res = await fetch('/api/admin/development/reset/preview', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not load development reset preview.');
      }
      setResetPreview(data.preview);
    } catch (error) {
      setResetPreview(null);
      setResetMessage(error instanceof Error ? error.message : 'Could not load reset preview.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleDevelopmentResetExecute = async () => {
    if (
      !resetPreview ||
      !resetPreview.complete ||
      resetPreview.lockBusy ||
      resetConfirmation !== DEVELOPMENT_RESET_CONFIRMATION
    ) {
      return;
    }

    try {
      setResetBusy(true);
      setResetMessage(null);
      const res = await fetch('/api/admin/development/reset/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedPostIds: resetPreview.posts.map((post) => post.id),
          expectedRedisKeys: resetPreview.redisKeys,
          confirmation: resetConfirmation,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Development reset did not complete.');
      }
      setResetMessage(data.message);
      setResetPreview(null);
      setResetConfirmation('');
    } catch (error) {
      setResetMessage(error instanceof Error ? error.message : 'Development reset did not complete.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleProductionHistoryReport = async () => {
    try {
      setProductionAdminBusy(true);
      setProductionAdminMessage(null);
      setHistoryReport(null);
      const res = await fetch('/api/admin/production/history/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate: historyStartDate, endDate: historyEndDate }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not build production history report.');
      }
      setHistoryReport(data.report);
    } catch (error) {
      setProductionAdminMessage(
        error instanceof Error ? error.message : 'Production history report failed.'
      );
    } finally {
      setProductionAdminBusy(false);
    }
  };

  const handleProductionHistoryMigration = async () => {
    if (
      !historyReport?.readyForMigration ||
      historyConfirmation !== PRODUCTION_MIGRATION_CONFIRMATION ||
      !historyCompleteAttested ||
      !mappingInventoryAttested
    ) {
      return;
    }
    try {
      setProductionAdminBusy(true);
      setProductionAdminMessage(null);
      const res = await fetch('/api/admin/production/history/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: historyStartDate,
          endDate: historyEndDate,
          confirmation: historyConfirmation,
          verifiedCompleteHistory: historyCompleteAttested,
          verifiedNoUnindexedMappings: mappingInventoryAttested,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Production cursor migration was not applied.');
      }
      setProductionAdminMessage(data.message);
    } catch (error) {
      setProductionAdminMessage(
        error instanceof Error ? error.message : 'Production cursor migration failed.'
      );
    } finally {
      setProductionAdminBusy(false);
    }
  };

  const handlePendingRunInspection = async () => {
    try {
      setProductionAdminBusy(true);
      setProductionAdminMessage(null);
      const res = await fetch('/api/admin/production/pending');
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not inspect production pending state.');
      }
      setPendingRun(data.pending || null);
      setProductionAdminMessage(data.message);
    } catch (error) {
      setProductionAdminMessage(
        error instanceof Error ? error.message : 'Pending-run inspection failed.'
      );
    } finally {
      setProductionAdminBusy(false);
    }
  };

  const handleAttachExistingPost = async () => {
    try {
      setProductionAdminBusy(true);
      setProductionAdminMessage(null);
      const res = await fetch('/api/admin/production/pending/attach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: recoveryPostId.trim(),
          actionId: `attach-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Existing post was not attached.');
      }
      setPendingRun(data.pending || null);
      setProductionAdminMessage(data.message);
    } catch (error) {
      setProductionAdminMessage(
        error instanceof Error ? error.message : 'Existing post recovery failed.'
      );
    } finally {
      setProductionAdminBusy(false);
    }
  };

  const handleReleasePendingRun = async () => {
    if (!notCreatedConfirmed || !recoveryReason.trim()) return;
    try {
      setProductionAdminBusy(true);
      setProductionAdminMessage(null);
      const res = await fetch('/api/admin/production/pending/release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionId: `release-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          confirmedNotCreated: notCreatedConfirmed,
          reason: recoveryReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Pending reservation was not released.');
      }
      setPendingRun(data.pending || null);
      setProductionAdminMessage(data.message);
    } catch (error) {
      setProductionAdminMessage(
        error instanceof Error ? error.message : 'Pending reservation release failed.'
      );
    } finally {
      setProductionAdminBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="bg-[#1A1C20] border border-[#A94E4E]/50 p-5 rounded-lg flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-[#A94E4E]/20 border border-[#A94E4E]/60 flex items-center justify-center text-[#A94E4E]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#A94E4E] font-bold">
              Subreddit Moderator Controls
            </span>
            <h1 className="text-xl font-serif font-bold text-[#F2EFE8]">
              THE UNSEEN Case Management
            </h1>
          </div>
        </div>
        <button
          onClick={fetchCases}
          className="bg-[#25272B] hover:bg-[#33363D] text-[#F2EFE8] text-xs font-mono px-3 py-1.5 rounded border border-[#33363D] cursor-pointer"
        >
          Refresh
        </button>
      </div>

      {/* Case Management Table */}
      <div className="bg-[#1A1C20] border border-[#33363D] rounded-lg overflow-hidden shadow-xl">
        <div className="p-4 border-b border-[#33363D] flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-[#9C9B98] font-bold">
            Case Library Status & Daily Publishing Schedules
          </span>
          <span className="text-xs text-[#78A88F] flex items-center gap-1 font-mono">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Devvit Scheduler Active (12:00 AM PKT / 19:00 UTC)</span>
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#9C9B98]">Loading cases...</div>
        ) : (
          <div className="divide-y divide-[#33363D]/60">
            {cases.map((c) => (
              <div
                key={c.id}
                className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-[#202227] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[#D5A45B]">
                      {c.caseNumber}
                    </span>
                    <h2 className="text-base font-serif font-bold text-[#F2EFE8]">
                      {c.title}
                    </h2>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                        c.status === 'published'
                          ? 'text-[#78A88F] border-[#78A88F]/40 bg-[#78A88F]/10'
                          : 'text-[#D5A45B] border-[#D5A45B]/40 bg-[#D5A45B]/10'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-[#9C9B98]">
                    <span>Difficulty: <strong className="text-[#F2EFE8]">{c.difficulty}</strong></span>
                    <span>•</span>
                    <span>Scheduled: <strong className="text-[#F2EFE8]">{c.scheduledDate}</strong></span>
                    <span>•</span>
                    <span>Objects: <strong className="text-[#F2EFE8]">{c.objectsCount} items</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => handlePublishCase(c.id)}
                    disabled={publishingId === c.id}
                    className="flex-1 sm:flex-none bg-[#D5A45B] hover:bg-[#B88942] disabled:opacity-50 text-[#101114] font-bold text-xs py-2 px-4 rounded transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{publishingId === c.id ? 'Creating...' : 'Create Dev Preview'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <section className="bg-[#1A1C20] border border-[#A94E4E]/50 p-5 rounded-lg space-y-4">
        <div>
          <h2 className="text-sm font-mono uppercase tracking-wider text-[#E07878] font-bold">
            Development Subreddit Reset
          </h2>
          <p className="mt-2 text-xs text-[#C2C0BA]">
            Restricted to r/the_concealed_123_dev. Preview lists app-authored game posts and exact
            Redis keys before any deletion. Official daily posts and player data are preserved;
            an active development publish blocks the reset.
          </p>
        </div>
        <button
          onClick={handleDevelopmentResetPreview}
          disabled={resetBusy}
          className="bg-[#25272B] hover:bg-[#33363D] disabled:opacity-50 text-[#F2EFE8] text-xs font-mono px-3 py-2 rounded border border-[#A94E4E]/60 cursor-pointer"
        >
          {resetBusy ? 'Loading...' : 'Preview development reset'}
        </button>

        {resetMessage && (
          <p role="status" className="text-xs text-[#F2EFE8]">{resetMessage}</p>
        )}

        {resetPreview && (
          <div className="space-y-4 text-xs text-[#C2C0BA]">
            {!resetPreview.complete && (
              <p className="text-[#E07878]">{resetPreview.warning}</p>
            )}
            {resetPreview.lockBusy && (
              <p className="text-[#E07878]">
                A development publish is in progress. Wait for it to finish, then refresh this preview.
              </p>
            )}

            <div>
              <h3 className="font-bold text-[#F2EFE8]">
                Posts to delete ({resetPreview.posts.length})
              </h3>
              {resetPreview.posts.length === 0 ? (
                <p className="mt-1">No app-authored game posts were found.</p>
              ) : (
                <ul className="mt-1 max-h-48 overflow-auto space-y-1">
                  {resetPreview.posts.map((post) => (
                    <li key={post.id}>
                      <code>{post.id}</code> — {post.title} — {post.permalink}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {resetPreview.protectedDailyPosts.length > 0 && (
              <div>
                <h3 className="font-bold text-[#78A88F]">
                  Official daily posts preserved ({resetPreview.protectedDailyPosts.length})
                </h3>
                <ul className="mt-1 max-h-32 overflow-auto space-y-1">
                  {resetPreview.protectedDailyPosts.map((post) => (
                    <li key={post.id}><code>{post.id}</code> — {post.title}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="font-bold text-[#F2EFE8]">
                Exact Redis keys to reset ({resetPreview.redisKeys.length})
              </h3>
              <ul className="mt-1 max-h-48 overflow-auto space-y-1">
                {resetPreview.redisKeys.map((key) => <li key={key}><code>{key}</code></li>)}
              </ul>
              <h3 className="mt-3 font-bold text-[#F2EFE8]">Development key patterns handled</h3>
              <ul className="mt-1 space-y-1">
                {resetPreview.redisKeyPatterns.map((pattern) => (
                  <li key={pattern}><code>{pattern}</code></li>
                ))}
              </ul>
            </div>

            <details>
              <summary className="cursor-pointer font-bold text-[#78A88F]">
                Protected data and key patterns
              </summary>
              <ul className="mt-1 space-y-1">
                {resetPreview.protectedRedisKeyPatterns.map((pattern) => (
                  <li key={pattern}><code>{pattern}</code></li>
                ))}
              </ul>
            </details>

            <div className="border-t border-[#A94E4E]/40 pt-3 space-y-2">
              <label htmlFor="development-reset-confirmation">
                Type <code>{DEVELOPMENT_RESET_CONFIRMATION}</code> to enable deletion.
              </label>
              <input
                id="development-reset-confirmation"
                value={resetConfirmation}
                onChange={(event) => setResetConfirmation(event.target.value)}
                className="block w-full max-w-md bg-[#101114] border border-[#444] rounded px-3 py-2 text-[#F2EFE8] font-mono"
                autoComplete="off"
              />
              <button
                onClick={handleDevelopmentResetExecute}
                disabled={
                  resetBusy ||
                  !resetPreview.complete ||
                  resetPreview.lockBusy ||
                  resetConfirmation !== DEVELOPMENT_RESET_CONFIRMATION
                }
                className="bg-[#8D3434] hover:bg-[#A94343] disabled:opacity-40 text-white text-xs font-mono px-3 py-2 rounded cursor-pointer"
              >
                {resetBusy ? 'Resetting...' : 'Confirm and reset development subreddit'}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="bg-[#1A1C20] border border-[#D5A45B]/50 p-5 rounded-lg space-y-5">
        <div>
          <h2 className="text-sm font-mono uppercase tracking-wider text-[#D5A45B] font-bold">
            Production History Reconciliation
          </h2>
          <p className="mt-2 text-xs text-[#C2C0BA]">
            The report is read-only. It checks daily_post entries, post_case mappings, Reddit post
            metadata, and case sequence. Devvit Redis cannot enumerate every key, so migration
            remains blocked until you independently verify the complete history and unindexed
            mappings.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[#C2C0BA]">
            History start date
            <input
              type="date"
              value={historyStartDate}
              onChange={(event) => setHistoryStartDate(event.target.value)}
              className="mt-1 block w-full bg-[#101114] border border-[#444] rounded px-3 py-2 text-[#F2EFE8]"
            />
          </label>
          <label className="text-xs text-[#C2C0BA]">
            History end date
            <input
              type="date"
              value={historyEndDate}
              onChange={(event) => setHistoryEndDate(event.target.value)}
              className="mt-1 block w-full bg-[#101114] border border-[#444] rounded px-3 py-2 text-[#F2EFE8]"
            />
          </label>
        </div>
        <button
          onClick={handleProductionHistoryReport}
          disabled={productionAdminBusy || !historyStartDate || !historyEndDate}
          className="bg-[#25272B] hover:bg-[#33363D] disabled:opacity-50 text-[#F2EFE8] text-xs font-mono px-3 py-2 rounded border border-[#D5A45B]/60 cursor-pointer"
        >
          {productionAdminBusy ? 'Working...' : 'Run read-only production history report'}
        </button>

        {historyReport && (
          <div className="space-y-3 text-xs text-[#C2C0BA]">
            <p>
              Last verified production case:{' '}
              <strong className="text-[#F2EFE8]">
                {historyReport.lastVerifiedProductionCase
                  ? `${historyReport.lastVerifiedProductionCase.caseId} on ${historyReport.lastVerifiedProductionCase.date}`
                  : 'none — verify whether production has ever published'}
              </strong>
            </p>
            <p>
              Reddit listing complete: {String(historyReport.redditListingComplete)}. Redis
              mapping inventory complete: {String(historyReport.redisMappingInventoryComplete)}.
            </p>
            {!historyReport.redisMappingInventoryComplete && (
              <p className="text-[#E07878]">
                Manual verification required: Redis has no global key scan. Do not apply migration
                unless the date range is complete and no unindexed post_case mappings were omitted.
              </p>
            )}
            {historyReport.issues.length > 0 && (
              <ul className="max-h-40 overflow-auto list-disc pl-5 space-y-1">
                {historyReport.issues.map((issue, index) => (
                  <li key={`${issue.code}-${issue.postId || issue.date || index}`}>
                    {issue.message}
                  </li>
                ))}
              </ul>
            )}
            {historyReport.readyForMigration && (
              <div className="border-t border-[#D5A45B]/40 pt-3 space-y-3">
                <p className="text-[#E07878]">
                  Applying changes only the production cursor. It does not publish a post or
                  overwrite post_case mappings.
                </p>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={historyCompleteAttested}
                    onChange={(event) => setHistoryCompleteAttested(event.target.checked)}
                  />
                  <span>I independently verified that this date range includes all production history.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={mappingInventoryAttested}
                    onChange={(event) => setMappingInventoryAttested(event.target.checked)}
                  />
                  <span>I independently verified that no unindexed post_case mappings were omitted.</span>
                </label>
                <label className="block">
                  Type <code>{PRODUCTION_MIGRATION_CONFIRMATION}</code> to apply the cursor migration.
                  <input
                    value={historyConfirmation}
                    onChange={(event) => setHistoryConfirmation(event.target.value)}
                    className="mt-1 block w-full max-w-xl bg-[#101114] border border-[#444] rounded px-3 py-2 text-[#F2EFE8] font-mono"
                    autoComplete="off"
                  />
                </label>
                <button
                  onClick={handleProductionHistoryMigration}
                  disabled={
                    productionAdminBusy ||
                    !historyCompleteAttested ||
                    !mappingInventoryAttested ||
                    historyConfirmation !== PRODUCTION_MIGRATION_CONFIRMATION
                  }
                  className="bg-[#8D3434] hover:bg-[#A94343] disabled:opacity-40 text-white text-xs font-mono px-3 py-2 rounded cursor-pointer"
                >
                  Confirm verified cursor migration
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="bg-[#1A1C20] border border-[#A94E4E]/50 p-5 rounded-lg space-y-4">
        <div>
          <h2 className="text-sm font-mono uppercase tracking-wider text-[#E07878] font-bold">
            Production Pending-Run Recovery
          </h2>
          <p className="mt-2 text-xs text-[#C2C0BA]">
            Recovery never submits a post. Attach only a verified existing app-authored post, or
            release only after independently confirming no submission was created.
          </p>
        </div>
        <button
          onClick={handlePendingRunInspection}
          disabled={productionAdminBusy}
          className="bg-[#25272B] hover:bg-[#33363D] disabled:opacity-50 text-[#F2EFE8] text-xs font-mono px-3 py-2 rounded border border-[#A94E4E]/60 cursor-pointer"
        >
          Inspect pending production run
        </button>
        {pendingRun && (
          <div className="space-y-2 text-xs text-[#C2C0BA]">
            <p>Pending date: <strong className="text-[#F2EFE8]">{pendingRun.date}</strong></p>
            <p>Intended case: <strong className="text-[#F2EFE8]">{pendingRun.caseId}</strong></p>
            <p>Reservation: {pendingRun.reservationStatus} · Recovery: {pendingRun.recoveryStatus}</p>
            <p>Known post ID: <code>{pendingRun.postId || 'none'}</code></p>
            <p>Last error: {pendingRun.lastError || 'none recorded'}</p>
            <p>Recovery actions recorded: {pendingRun.recoveryLog.length}</p>

            {pendingRun.status === 'pending' && (
              <div className="border-t border-[#A94E4E]/40 pt-3 space-y-3">
                <label className="block">
                  Existing Reddit post ID to verify and attach
                  <input
                    value={recoveryPostId}
                    onChange={(event) => setRecoveryPostId(event.target.value)}
                    className="mt-1 block w-full max-w-md bg-[#101114] border border-[#444] rounded px-3 py-2 text-[#F2EFE8] font-mono"
                    autoComplete="off"
                  />
                </label>
                <button
                  onClick={handleAttachExistingPost}
                  disabled={productionAdminBusy || !recoveryPostId.trim()}
                  className="bg-[#25272B] hover:bg-[#33363D] disabled:opacity-50 text-[#F2EFE8] text-xs font-mono px-3 py-2 rounded border border-[#78A88F]/60 cursor-pointer"
                >
                  Verify and attach existing post
                </button>
                {!pendingRun.postId && (
                  <>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={notCreatedConfirmed}
                        onChange={(event) => setNotCreatedConfirmed(event.target.checked)}
                      />
                      <span>
                        I independently confirmed the original Reddit submission was not created.
                      </span>
                    </label>
                    <label className="block">
                      Verification details
                      <textarea
                        value={recoveryReason}
                        onChange={(event) => setRecoveryReason(event.target.value)}
                        className="mt-1 block w-full max-w-xl bg-[#101114] border border-[#444] rounded px-3 py-2 text-[#F2EFE8]"
                        rows={2}
                      />
                    </label>
                    <button
                      onClick={handleReleasePendingRun}
                      disabled={
                        productionAdminBusy ||
                        !notCreatedConfirmed ||
                        !recoveryReason.trim()
                      }
                      className="bg-[#8D3434] hover:bg-[#A94343] disabled:opacity-40 text-white text-xs font-mono px-3 py-2 rounded cursor-pointer"
                    >
                      Release confirmed non-created reservation
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {productionAdminMessage && (
          <p role="status" className="text-xs text-[#F2EFE8]">
            {productionAdminMessage}
          </p>
        )}
      </section>

      {/* Diagnostic & Validation Checklist */}
      <div className="bg-[#101114] border border-[#33363D] p-4 rounded-lg space-y-2 text-xs text-[#9C9B98]">
        <h3 className="font-mono uppercase font-bold text-[#D5A45B] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          <span>Case Integrity & Automated Validation</span>
        </h3>
        <p>
          Every mystery in the library is checked for:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Minimum 6 inspectable objects per crime scene with verified coordinates.</li>
          <li>Server-enforced 3-inspection limit with no client-side leaks of uninspected clues.</li>
          <li>Independent evaluation rubric with semantic paraphrase matching.</li>
          <li>Idempotent daily scheduler publishing preventing duplicate Reddit posts.</li>
          <li>Development previews are available only in subreddits whose name ends with <code>_dev</code>; they never claim a daily schedule.</li>
        </ul>
      </div>
    </div>
  );
};
