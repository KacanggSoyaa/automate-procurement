import type { HistoryItem, Job, TabId } from "../types";
import Icon from "./Icon";

type StepState = "complete" | "current" | "ready" | "error" | "locked";

interface Props {
  job: Job;
  history: HistoryItem[];
  activeTab: TabId;
  onNavigate: (tab: TabId) => void;
  onSelectProject: (id: string) => void;
}

interface WorkflowStep {
  id: string;
  label: string;
  detail: string;
  destination: TabId;
  state: StepState;
}

const STATE_STYLES: Record<StepState, string> = {
  complete: "border-teal/30 bg-teal/5 text-teal",
  current: "border-amber/40 bg-amber/10 text-amber",
  ready: "border-ink-600 bg-ink-900/50 text-paper-200/75 hover:border-amber/40 hover:text-amber",
  error: "border-danger/35 bg-danger/5 text-danger",
  locked: "border-ink-800 bg-ink-950/30 text-paper-200/30",
};

function projectTitle(job: Job): string {
  return (
    job.result?.meta.project_title ||
    job.result?.meta.project_ref ||
    job.files[0] ||
    "ITB project"
  );
}

function stepIcon(state: StepState, number: number): string | number {
  return state === "complete" ? "✓" : number;
}

export default function ProjectWorkflow({
  job,
  history,
  activeTab,
  onNavigate,
  onSelectProject,
}: Props) {
  const result = job.result;
  const supplierRows = result?.suppliers ?? [];
  const supplierSearchRunning = supplierRows.some(
    (row) => row.status === "pending" || row.status === "searching",
  );
  const supplierSearchFailed = supplierRows.some((row) => row.status === "error");
  const supplierSearchDone =
    supplierRows.length > 0 && supplierRows.every((row) => row.status === "done");
  const extractionFailed = job.status === "error";
  const extractionDone = job.status === "done";
  const projectOptions = [
    { id: job.id, title: projectTitle(job) },
    ...history.filter((item) => item.id !== job.id).map((item) => ({ id: item.id, title: item.title })),
  ];

  const steps: WorkflowStep[] = [
    {
      id: "upload",
      label: "Upload",
      detail: `${job.files.length} source file${job.files.length === 1 ? "" : "s"}`,
      destination: "pipeline",
      state: "complete",
    },
    {
      id: "extract",
      label: "Extract",
      detail: extractionFailed
        ? "Needs attention"
        : extractionDone
          ? `${result?.line_items_count ?? 0} items found`
          : job.message || "Processing files",
      destination: "pipeline",
      state: extractionFailed ? "error" : extractionDone ? "complete" : "current",
    },
    {
      id: "review",
      label: "Review items",
      detail: extractionDone ? "Check extracted specs" : "Available after extraction",
      destination: "pipeline",
      state: extractionFailed || !extractionDone
        ? "locked"
        : activeTab === "pipeline"
          ? "current"
          : "ready",
    },
    {
      id: "suppliers",
      label: "Find suppliers",
      detail: supplierSearchRunning
        ? "Search in progress"
        : supplierSearchFailed
          ? "Search needs attention"
          : supplierSearchDone
            ? "Shortlist ready"
            : "Search by item",
      destination: "suppliers",
      state: extractionFailed || !extractionDone
        ? "locked"
        : supplierSearchFailed
          ? "error"
          : supplierSearchRunning
            ? "current"
            : supplierSearchDone
              ? activeTab === "suppliers"
                ? "current"
                : "complete"
              : activeTab === "suppliers"
                ? "current"
                : "ready",
    },
    {
      id: "rfq",
      label: "Prepare RFQs",
      detail: extractionDone
        ? `${result?.rfq_emails.length ?? 0} email draft${result?.rfq_emails.length === 1 ? "" : "s"}`
        : "Available after extraction",
      destination: "emails",
      state: extractionFailed || !extractionDone
        ? "locked"
        : activeTab === "emails"
          ? "current"
          : "ready",
    },
  ];

  return (
    <section className="glass-panel mb-6 overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/65">
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9px] uppercase tracking-[0.18em] text-paper-200/40">
            <span>Project workspace</span>
            {result?.meta.buyer && (
              <>
                <span className="text-ink-600">/</span>
                <span className="max-w-[200px] truncate text-paper-200/55 normal-case tracking-normal">
                  {result.meta.buyer}
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 truncate font-mono text-base font-semibold text-paper-50">
            {projectTitle(job)}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {result?.meta.project_ref && result.meta.project_ref !== projectTitle(job) && (
              <span className="truncate font-mono text-[10px] text-paper-200/40">
                {result.meta.project_ref}
              </span>
            )}
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                job.status === "done"
                  ? "border-teal/30 text-teal"
                  : job.status === "error"
                    ? "border-danger/30 text-danger"
                    : "border-amber/30 text-amber"
              }`}
            >
              {job.status}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label className="sr-only" htmlFor="project-switcher">Switch project</label>
          <select
            id="project-switcher"
            value={job.id}
            onChange={(event) => onSelectProject(event.target.value)}
            className="max-w-[220px] rounded-lg border border-ink-700 bg-ink-950 px-2.5 py-2 font-mono text-[10px] text-paper-200/70 focus:border-amber focus:outline-none"
          >
            {projectOptions.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
          <button
            onClick={() => onNavigate("dashboard")}
            className="rounded-lg border border-ink-700 px-2.5 py-2 font-mono text-[10px] text-paper-200/55 transition hover:border-amber/40 hover:text-amber"
          >
            All projects
          </button>
        </div>
      </div>

      <div className="glass-inset border-t border-ink-800 px-3 py-3 sm:px-5">
        <ol aria-label="Project workflow" className="flex gap-2 overflow-x-auto pb-1">
          {steps.map((step, index) => {
            const locked = step.state === "locked";
            return (
              <li key={step.id} className="flex min-w-[132px] flex-1 items-stretch">
                <button
                  type="button"
                  disabled={locked}
                  aria-current={step.state === "current" ? "step" : undefined}
                  onClick={() => onNavigate(step.destination)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition disabled:cursor-not-allowed ${STATE_STYLES[step.state]}`}
                  title={step.detail}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[10px]">
                    {step.state === "complete" ? <Icon name="check" size={12} /> : stepIcon(step.state, index + 1)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-[10px] font-semibold">{step.label}</span>
                    <span className="mt-0.5 block truncate font-mono text-[9px] opacity-60">{step.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
