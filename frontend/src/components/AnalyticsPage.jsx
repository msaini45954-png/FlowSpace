import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FolderKanban,
  RefreshCw,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";

import { analyticsApi } from "../lib/api";
import "./AnalyticsPage.css";

const PERIODS = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
];

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

function formatFocusTime(minutes) {
  const total = Number(minutes || 0);
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  if (hours === 0) {
    return `${remainingMinutes}m`;
  }

  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function formatDate(dateString) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(new Date(`${dateString}T00:00:00`));
}

function StatCard({ icon: Icon, label, value, description, accent }) {
  return (
    <article className="analytics-stat-card">
      <div className={`analytics-stat-icon ${accent}`}>
        <Icon size={19} />
      </div>

      <div className="analytics-stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{description}</small>
      </div>
    </article>
  );
}

function AnalyticsPage() {
  const [period, setPeriod] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const result = await analyticsApi.getOverview(period);
        setData(result);
      } catch (err) {
        setError(err.message || "Unable to load analytics data.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period],
  );

  useEffect(() => {
    let mounted = true;

    async function fetchAnalytics() {
      setLoading(true);
      setError("");

      try {
        const result = await analyticsApi.getOverview(period);

        if (mounted) {
          setData(result);
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || "Unable to load analytics data.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchAnalytics();

    return () => {
      mounted = false;
    };
  }, [period]);

  const dailyActivity = data?.daily_activity || [];

  const maxFocusMinutes = useMemo(
    () => Math.max(1, ...dailyActivity.map((item) => item.focus_minutes || 0)),
    [dailyActivity],
  );

  if (loading && !data) {
    return (
      <div className="analytics-loading">
        <BarChart3 size={28} />
        <p>Preparing your productivity insights...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="analytics-workspace">
        <div className="analytics-error-state" role="alert">
          <Activity size={30} />

          <h2>Analytics unavailable</h2>

          <p>{error}</p>

          <button
            className="analytics-primary-button"
            onClick={() => loadAnalytics()}
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { tasks, projects, focus, goals } = data;

  const projectItems = [...(projects.items || [])].sort(
    (a, b) => b.progress - a.progress,
  );

  return (
    <div className="analytics-workspace">
      {/* PAGE HEADER */}

      <header className="analytics-page-heading">
        <div>
          <span className="eyebrow">YOUR PERFORMANCE</span>

          <h1>Analytics</h1>

          <p>
            Understand your productivity and track your progress across
            FlowSpace.
          </p>
        </div>

        <div className="analytics-heading-actions">
          <label className="analytics-period-select">
            <CalendarDays size={16} />

            <select
              value={period}
              onChange={(event) => setPeriod(Number(event.target.value))}
              disabled={loading}
              aria-label="Select analytics date range"
            >
              {PERIODS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <button
            className="analytics-refresh-button"
            onClick={() => loadAnalytics(true)}
            disabled={refreshing || loading}
            aria-label="Refresh analytics"
            title="Refresh analytics"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "analytics-spinning" : ""}
            />

            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="analytics-inline-error" role="alert">
          {error}
        </div>
      )}

      {/* TASK STATISTICS */}

      <section className="analytics-section">
        <div className="analytics-section-heading">
          <div>
            <span className="eyebrow">OVERVIEW</span>
            <h2>Your productivity at a glance</h2>
          </div>
        </div>

        <div className="analytics-stats-grid">
          <StatCard
            icon={CheckCircle2}
            label="Task completion"
            value={`${formatNumber(tasks.completion_rate)}%`}
            description={`${tasks.completed} of ${tasks.total} tasks completed`}
            accent="analytics-purple"
          />

          <StatCard
            icon={FolderKanban}
            label="Projects"
            value={formatNumber(projects.total)}
            description={`${formatNumber(projects.average_progress)}% average progress`}
            accent="analytics-blue"
          />

          <StatCard
            icon={Clock3}
            label="Total focus time"
            value={formatFocusTime(focus.total_focus_minutes)}
            description={`${focus.completed_sessions} completed focus sessions`}
            accent="analytics-green"
          />

          <StatCard
            icon={Target}
            label="Goal progress"
            value={`${formatNumber(goals.average_progress)}%`}
            description={`${goals.completed} of ${goals.total} goals completed`}
            accent="analytics-orange"
          />
        </div>
      </section>

      {/* TASK ANALYTICS */}

      <section className="analytics-content-grid">
        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <span className="eyebrow">TASK MANAGEMENT</span>
              <h2>Task breakdown</h2>
            </div>

            <div className="analytics-heading-icon">
              <CheckCircle2 size={19} />
            </div>
          </div>

          <div className="analytics-task-progress">
            <div className="analytics-task-progress-track">
              <span
                style={{
                  width: `${Math.min(100, tasks.completion_rate)}%`,
                }}
              />
            </div>

            <div className="analytics-task-progress-label">
              <strong>{formatNumber(tasks.completion_rate)}%</strong>
              <span>Completion rate</span>
            </div>
          </div>

          <div className="analytics-breakdown-list">
            <div className="analytics-breakdown-item">
              <span className="analytics-dot completed-dot" />
              <span>Completed</span>
              <strong>{tasks.completed}</strong>
            </div>

            <div className="analytics-breakdown-item">
              <span className="analytics-dot progress-dot" />
              <span>In progress</span>
              <strong>{tasks.in_progress}</strong>
            </div>

            <div className="analytics-breakdown-item">
              <span className="analytics-dot pending-dot" />
              <span>Pending</span>
              <strong>{tasks.pending}</strong>
            </div>

            <div className="analytics-breakdown-total">
              <span>Total tasks</span>
              <strong>{tasks.total}</strong>
            </div>
          </div>
        </article>

        {/* FOCUS ANALYTICS */}

        <article className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <span className="eyebrow">DEEP WORK</span>
              <h2>Focus activity</h2>
            </div>

            <div className="analytics-heading-icon">
              <Zap size={19} />
            </div>
          </div>

          <div className="analytics-focus-highlight">
            <span>Today's focus time</span>
            <strong>{formatFocusTime(focus.today_focus_minutes)}</strong>
            <small>
              {focus.today_completed_sessions} sessions completed today
            </small>
          </div>

          <div className="analytics-focus-secondary">
            <div>
              <span>All-time focus time</span>
              <strong>{formatFocusTime(focus.total_focus_minutes)}</strong>
            </div>

            <div>
              <span>Completed sessions</span>
              <strong>{focus.completed_sessions}</strong>
            </div>
          </div>
        </article>
      </section>

      {/* DAILY FOCUS CHART */}

      <section className="analytics-panel analytics-chart-panel">
        <div className="analytics-panel-heading">
          <div>
            <span className="eyebrow">DAILY PERFORMANCE</span>
            <h2>Focus time trend</h2>
            <p>Completed focus minutes across the selected period.</p>
          </div>

          <div className="analytics-heading-icon">
            <TrendingUp size={19} />
          </div>
        </div>

        {dailyActivity.length === 0 ? (
          <div className="analytics-empty-chart">
            No daily activity available.
          </div>
        ) : (
          <div className="analytics-chart-scroll">
            <div className="analytics-bar-chart">
              {dailyActivity.map((item) => {
                const height =
                  item.focus_minutes > 0
                    ? Math.max(5, (item.focus_minutes / maxFocusMinutes) * 100)
                    : 0;

                return (
                  <div
                    className="analytics-chart-column"
                    key={item.date}
                    title={`${formatDate(item.date)}: ${item.focus_minutes} focus minutes`}
                  >
                    <span className="analytics-bar-value">
                      {item.focus_minutes > 0 ? item.focus_minutes : ""}
                    </span>

                    <div className="analytics-bar-area">
                      <span
                        className="analytics-bar"
                        style={{
                          height: `${height}%`,
                        }}
                      />
                    </div>

                    <span className="analytics-bar-label">
                      {formatDate(item.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* DAILY ACTIVITY */}

      <section className="analytics-panel analytics-activity-panel">
        <div className="analytics-panel-heading">
          <div>
            <span className="eyebrow">ACTIVITY DETAILS</span>
            <h2>Daily activity</h2>
            <p>Tasks, focus sessions and goal completions.</p>
          </div>
        </div>

        <div className="analytics-activity-table-wrap">
          <table className="analytics-activity-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tasks created</th>
                <th>Focus sessions</th>
                <th>Focus time</th>
                <th>Goals completed</th>
              </tr>
            </thead>

            <tbody>
              {[...dailyActivity].reverse().map((item) => (
                <tr key={item.date}>
                  <td>{formatDate(item.date)}</td>
                  <td>{item.tasks_created}</td>
                  <td>{item.focus_sessions}</td>
                  <td>{formatFocusTime(item.focus_minutes)}</td>
                  <td>{item.goals_completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* PROJECT ANALYTICS */}

      <section className="analytics-panel analytics-project-panel">
        <div className="analytics-panel-heading">
          <div>
            <span className="eyebrow">PROJECT TRACKING</span>
            <h2>Project progress</h2>
            <p>Progress calculated from completed project tasks.</p>
          </div>

          <div className="analytics-heading-icon">
            <FolderKanban size={19} />
          </div>
        </div>

        {projectItems.length === 0 ? (
          <div className="analytics-empty-state">
            <FolderKanban size={26} />
            <strong>No projects yet</strong>
            <p>Create a project to see its progress here.</p>
          </div>
        ) : (
          <div className="analytics-project-list">
            {projectItems.map((project) => (
              <div className="analytics-project-row" key={project.id}>
                <div className="analytics-project-info">
                  <strong>{project.name}</strong>
                  <span>
                    {project.completed_task_count} of {project.task_count} tasks
                    completed
                  </span>
                </div>

                <div className="analytics-project-progress">
                  <div className="analytics-project-track">
                    <span
                      style={{
                        width: `${Math.min(100, project.progress)}%`,
                      }}
                    />
                  </div>

                  <strong>{formatNumber(project.progress)}%</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* GOAL ANALYTICS */}

      <section className="analytics-panel analytics-goal-panel">
        <div className="analytics-panel-heading">
          <div>
            <span className="eyebrow">PERSONAL GROWTH</span>
            <h2>Goal overview</h2>
          </div>

          <div className="analytics-heading-icon">
            <Target size={19} />
          </div>
        </div>

        <div className="analytics-goal-stats">
          <div>
            <span>Total goals</span>
            <strong>{goals.total}</strong>
          </div>

          <div>
            <span>Not started</span>
            <strong>{goals.not_started}</strong>
          </div>

          <div>
            <span>Active</span>
            <strong>{goals.in_progress}</strong>
          </div>

          <div>
            <span>Completed</span>
            <strong>{goals.completed}</strong>
          </div>
        </div>
      </section>

      <footer className="analytics-page-footer">
        <Activity size={15} />
        <span>Insights are calculated from your saved FlowSpace data.</span>
      </footer>
    </div>
  );
}

export default AnalyticsPage;
