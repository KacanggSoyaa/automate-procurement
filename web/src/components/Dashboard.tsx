import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { listAllHistory, listSuppliers } from "../api";
import type {
  AdminHistoryOwner,
  AuthUser,
  HistoryItem,
  Job,
  QuotaStatus,
  SavedSupplier,
} from "../types";
import Icon from "./Icon";

interface Props {
  user: AuthUser;
  history: HistoryItem[];
  historyLoading: boolean;
  refreshToken: number;
  quota: QuotaStatus | null;
  needsSetup: boolean;
  activeJob: Job | null;
  onStartNew: () => void;
  onQuickSearch: () => void;
  onOpenDirectory: () => void;
  onOpenSettings: () => void;
  onOpenProject: (id: string) => void;
  onViewEmails: (id: string) => void;
  onOpenPipeline: () => void;
  onError: (message: string) => void;
}

const STATUS_DOT: Record<string, string> = {
  done: "bg-teal",
  error: "bg-danger",
  running: "bg-amber animate-pulse-dot",
  queued: "bg-paper-200/40",
};

const STATUS_TEXT: Record<string, string> = {
  done: "text-teal",
  error: "text-danger",
  running: "text-amber",
  queued: "text-paper-200/60",
};

const PROVIDER_LABELS: Record<string, string> = {
  gemini: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function shortDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-ink-700 bg-ink-900/65 ${className}`}>
      {children}
    </section>
  );
}

function StatCard({
  label,
  value,
  detail,
  tone = "text-paper-50",
  onClick,
}: {
  label: string;
  value: string;
  detail: ReactNode;
  tone?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-paper-200/45">{label}</p>
      <p className={`mt-3 font-mono text-3xl font-semibold ${tone}`}>{value}</p>
      <div className="mt-2 font-mono text-[10px] text-paper-200/45">{detail}</div>
    </>
  );

  if (onClick) {
    return (
      <button
        onClick={onClick}
        className="rounded-2xl border border-ink-700 bg-ink-900/65 p-4 text-left transition hover:border-amber/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber/70"
      >
        {content}
      </button>
    );
  }
  return <Card className="p-4">{content}</Card>;
}

export default function Dashboard({
  user,
  history,
  historyLoading,
  refreshToken,
  quota,
  needsSetup,
  activeJob,
  onStartNew,
  onQuickSearch,
  onOpenDirectory,
  onOpenSettings,
  onOpenProject,
  onViewEmails,
  onOpenPipeline,
  onError,
}: Props) {
  const [suppliers, setSuppliers] = useState<SavedSupplier[]>([]);
  const [teamHistory, setTeamHistory] = useState<AdminHistoryOwner[]>([]);

  useEffect(() => {
    let active = true;
    listSuppliers()
      .then((items) => {
        if (active) setSuppliers(items);
      })
      .catch((error: unknown) => {
        if (active) onError(error instanceof Error ? error.message : String(error));
      });

    if (user.role === "admin") {
      listAllHistory()
        .then((owners) => {
          if (active) setTeamHistory(owners);
        })
        .catch((error: unknown) => {
          if (active) onError(error instanceof Error ? error.message : String(error));
        });
    }
    return () => {
      active = false;
    };
  }, [user.role, onError, refreshToken]);

  const totalItems = history.reduce((sum, item) => sum + item.line_items_count, 0);
  const errors = history.filter((item) => item.status === "error").length;
  const runningCount = history.filter(
    (item) => item.status === "running" || item.status === "queued",
  ).length;
  const activeCount =
    runningCount +
    (activeJob && !history.some((item) => item.id === activeJob.id) ? 1 : 0);
  const recentRuns = history.slice(0, 6);
  const recentTeamRuns = teamHistory
    .flatMap((owner) =>
      owner.jobs.map((run) => ({
        ...run,
        ownerName: owner.display_name || owner.username,
      })),
    )
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 3);
  const latestSuppliers = suppliers.slice(0, 3);
  const providerName = PROVIDER_LABELS[user.ai_provider ?? "gemini"] ?? user.ai_provider ?? "Gemini";

  const quotaLabel = needsSetup
    ? "setup needed"
    : quota?.state === "ok"
      ? "available"
      : quota?.state === "exhausted"
        ? "exhausted"
        : "not checked";

  return (
    <div className="space-y-6 pb-2">
      <section className="relative overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/75 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full bg-amber/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-teal/80">
              Procurement Command Center
            </p>
            <h1 className="mt-3 font-mono text-3xl font-semibold leading-tight text-paper-50 sm:text-4xl">
              {greeting()}, {user.display_name || user.username}.
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal/25 bg-teal/5 px-3 py-1 font-mono text-[10px] text-teal">
                <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                AI · {providerName}
              </span>
              {needsSetup && (
                <button
                  onClick={onOpenSettings}
                  className="rounded-full border border-amber/30 bg-amber/5 px-3 py-1 font-mono text-[10px] text-amber transition hover:bg-amber/10"
                >
                  API setup required · configure
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onStartNew}
              disabled={Boolean(activeJob && (activeJob.status === "queued" || activeJob.status === "running"))}
              className="inline-flex items-center gap-2 rounded-lg bg-amber px-4 py-2.5 font-mono text-xs font-semibold text-space-950 transition hover:bg-amber-light disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-amber"
            >
              <Icon name="plus" size={14} />
              Start New ITB
            </button>
            <button
              onClick={onQuickSearch}
              className="inline-flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-4 py-2.5 font-mono text-xs text-paper-50 transition hover:border-teal/50 hover:text-teal"
            >
              <Icon name="suppliers" size={14} />
              Quick Supplier Search
            </button>
            <button
              onClick={onOpenDirectory}
              className="inline-flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-4 py-2.5 font-mono text-xs text-paper-50 transition hover:border-ink-500"
            >
              <Icon name="directory" size={14} />
              Supplier Directory
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total ITB Runs"
          value={String(history.length)}
          detail={
            <span className="flex flex-wrap gap-x-3">
              <span>              {activeCount} active</span>
              {errors > 0 && <span className="text-danger">{errors} errors</span>}
            </span>
          }
        />
        <StatCard
          label="Line Items Extracted"
          value={totalItems.toLocaleString()}
          detail="across saved runs"
          tone="text-teal"
        />
        <StatCard
          label="Saved Suppliers"
          value={suppliers.length.toLocaleString()}
          detail="in your master directory"
          tone="text-amber"
          onClick={onOpenDirectory}
        />
        <StatCard
          label="AI & Search Quota"
          value={quotaLabel}
          detail={
            needsSetup ? (
              <span className="text-amber">open settings to connect a provider</span>
            ) : (
              <span>Google search · {quota?.state ?? "checking"}</span>
            )
          }
          tone={needsSetup || quota?.state === "exhausted" ? "text-amber" : "text-paper-50"}
          onClick={needsSetup ? onOpenSettings : undefined}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(250px,0.8fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-ink-800 px-5 py-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber/75">
                Activity / 01
              </p>
              <h2 className="mt-1 font-mono text-sm font-semibold text-paper-50">Recent ITB Projects</h2>
            </div>
            <span className="font-mono text-[10px] text-paper-200/35">latest {recentRuns.length}</span>
          </div>
          {historyLoading ? (
            <p className="px-5 py-8 font-mono text-xs text-paper-200/40">loading project history…</p>
          ) : recentRuns.length === 0 ? (
            <div className="px-5 py-9 text-center">
              <p className="font-mono text-xs text-paper-200/55">No ITB projects yet.</p>
              <button onClick={onStartNew} className="mt-3 font-mono text-xs text-amber hover:text-amber-light">
                Start your first run →
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-ink-800 font-mono text-[9px] uppercase tracking-wider text-paper-200/35">
                    <th className="px-5 py-3 font-normal">Project</th>
                    <th className="px-3 py-3 font-normal">Buyer / Ref</th>
                    <th className="px-3 py-3 font-normal">Files</th>
                    <th className="px-3 py-3 font-normal">Items</th>
                    <th className="px-3 py-3 font-normal">Status</th>
                    <th className="px-5 py-3 text-right font-normal">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRuns.map((run) => (
                    <tr key={run.id} className="border-b border-ink-800/70 last:border-0 hover:bg-ink-800/30">
                      <td className="max-w-[190px] px-5 py-3.5">
                        <button
                          onClick={() => onOpenProject(run.id)}
                          title={run.title}
                          className="block max-w-full truncate text-left font-mono text-xs text-paper-50 hover:text-amber"
                        >
                          {run.title}
                        </button>
                        <span className="mt-1 block font-mono text-[9px] text-paper-200/35">
                          {shortDate(run.created_at)}
                        </span>
                      </td>
                      <td className="max-w-[150px] px-3 py-3.5">
                        <span className="block truncate font-mono text-[10px] text-paper-200/65">
                          {run.buyer || "—"}
                        </span>
                        <span className="mt-1 block truncate font-mono text-[9px] text-paper-200/35">
                          {run.project_ref || run.subtitle || "No reference"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[10px] text-paper-200/60">
                        {run.files_count}
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[10px] text-paper-200/60">
                        {run.line_items_count}
                      </td>
                      <td className={`px-3 py-3.5 font-mono text-[10px] ${STATUS_TEXT[run.status] ?? STATUS_TEXT.queued}`}>
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[run.status] ?? STATUS_DOT.queued}`} />
                          {run.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => onOpenProject(run.id)}
                            className="rounded border border-ink-700 px-2 py-1 font-mono text-[9px] text-paper-200/65 transition hover:border-amber/40 hover:text-amber"
                          >
                            Open
                          </button>
                          <button
                            onClick={() => onViewEmails(run.id)}
                            disabled={run.status !== "done"}
                            className="rounded border border-ink-700 px-2 py-1 font-mono text-[9px] text-paper-200/65 transition hover:border-teal/40 hover:text-teal disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            Emails
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          {activeJob && (activeJob.status === "queued" || activeJob.status === "running") && (
            <Card className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber/75">
                    Live / 02
                  </p>
                  <h2 className="mt-1 font-mono text-sm font-semibold text-paper-50">Active Job Monitor</h2>
                </div>
                <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase text-amber">
                  <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-amber" />
                  {activeJob.status}
                </span>
              </div>
              <p className="mt-4 truncate font-mono text-xs text-paper-200/75">{activeJob.message}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-800">
                <div
                  className="h-full rounded-full bg-amber transition-all duration-500"
                  style={{
                    width: `${activeJob.total > 0 ? Math.min(100, Math.round((activeJob.current / activeJob.total) * 100)) : 8}%`,
                  }}
                />
              </div>
              <button onClick={onOpenPipeline} className="mt-4 font-mono text-[10px] text-amber hover:text-amber-light">
                View live progress →
              </button>
            </Card>
          )}

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-teal/75">
                  Directory / {activeJob ? "03" : "02"}
                </p>
                <h2 className="mt-1 font-mono text-sm font-semibold text-paper-50">Supplier Snapshot</h2>
              </div>
              <button onClick={onOpenDirectory} className="font-mono text-[10px] text-teal hover:text-paper-50">
                View all →
              </button>
            </div>
            {latestSuppliers.length === 0 ? (
              <p className="mt-4 font-mono text-[10px] leading-relaxed text-paper-200/45">
                No saved suppliers yet. Add one from a search or open your directory.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-ink-800">
                {latestSuppliers.map((supplier) => (
                  <li key={supplier.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 truncate font-mono text-[11px] text-paper-200/80">
                      {supplier.company_name || supplier.website}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] text-paper-200/35">
                      {shortDate(supplier.updated_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {user.role === "admin" && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber/75">
                    Team / {activeJob ? "04" : "03"}
                  </p>
                  <h2 className="mt-1 font-mono text-sm font-semibold text-paper-50">Admin Team Pulse</h2>
                </div>
                <span className="font-mono text-[9px] text-paper-200/35">
                  {teamHistory.reduce((sum, owner) => sum + owner.jobs.length, 0)} runs
                </span>
              </div>
              {recentTeamRuns.length === 0 ? (
                <p className="mt-4 font-mono text-[10px] text-paper-200/45">No team runs recorded.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {recentTeamRuns.map((run) => (
                    <li key={`${run.id}-${run.ownerName}`} className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[run.status] ?? STATUS_DOT.queued}`} />
                      <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-paper-200/75">
                        {run.ownerName} · {run.title}
                      </span>
                      <span className="shrink-0 font-mono text-[9px] text-paper-200/35">
                        {shortDate(run.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
