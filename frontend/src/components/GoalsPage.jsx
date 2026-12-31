import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Flag,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  Trophy,
  TrendingUp,
  X,
} from "lucide-react";

import { goalApi } from "../lib/api";
import "./GoalsPage.css";

const CATEGORIES = [
  { value: "career", label: "Career" },
  { value: "learning", label: "Learning" },
  { value: "personal", label: "Personal" },
  { value: "health", label: "Health" },
  { value: "financial", label: "Financial" },
  { value: "other", label: "Other" },
];

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

function formatDate(dateString) {
  if (!dateString) return "No target date";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateString}T00:00:00`));
}

function isOverdue(goal) {
  if (!goal.target_date || goal.status === "completed") {
    return false;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const targetDate = new Date(`${goal.target_date}T00:00:00`);

  return targetDate < today;
}

function getStatusLabel(goal) {
  if (isOverdue(goal)) return "Overdue";

  const labels = {
    not_started: "Not started",
    in_progress: "In progress",
    completed: "Completed",
  };

  return labels[goal.status] || goal.status;
}

/* =========================================
   CREATE / EDIT GOAL MODAL
========================================= */

function GoalModal({ goal, onClose, onSave, saving, error }) {
  const [title, setTitle] = useState(goal?.title || "");
  const [description, setDescription] = useState(
    goal?.description || "",
  );
  const [category, setCategory] = useState(
    goal?.category || "personal",
  );
  const [targetValue, setTargetValue] = useState(
    goal?.target_value ?? "1",
  );
  const [currentValue, setCurrentValue] = useState(
    goal?.current_value ?? "0",
  );
  const [unit, setUnit] = useState(goal?.unit || "count");
  const [targetDate, setTargetDate] = useState(
    goal?.target_date || "",
  );

  async function submit(event) {
    event.preventDefault();

    if (saving) return;

    const target = Number(targetValue);
    const current = Number(currentValue);

    if (!title.trim()) return;

    if (
      !Number.isFinite(target) ||
      target <= 0 ||
      !Number.isFinite(current) ||
      current < 0
    ) {
      return;
    }

    await onSave({
      title: title.trim(),
      description: description.trim(),
      category,
      target_value: target,
      current_value: current,
      unit: unit.trim(),
      target_date: targetDate || null,
    });
  }

  return (
    <div
      className="goal-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <section
        className="goal-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-modal-title"
      >
        <div className="goal-modal-heading">
          <div>
            <span className="eyebrow">GOAL MANAGEMENT</span>
            <h2 id="goal-modal-title">
              {goal ? "Edit goal" : "Create a new goal"}
            </h2>
          </div>

          <button
            className="goal-icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dialog"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit}>
          <label className="goal-field">
            <span>Goal title</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Become a Full Stack Developer"
              maxLength={200}
              required
              disabled={saving}
            />
          </label>

          <label className="goal-field">
            <span>Description (optional)</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What do you want to achieve?"
              rows={3}
              disabled={saving}
            />
          </label>

          <div className="goal-form-grid">
            <label className="goal-field">
              <span>Category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                disabled={saving}
              >
                {CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="goal-field">
              <span>Unit</span>
              <input
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                placeholder="e.g. Projects, Books, Hours"
                maxLength={30}
                required
                disabled={saving}
              />
            </label>
          </div>

          <div className="goal-form-grid">
            <label className="goal-field">
              <span>Target value</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={targetValue}
                onChange={(event) =>
                  setTargetValue(event.target.value)
                }
                required
                disabled={saving}
              />
            </label>

            <label className="goal-field">
              <span>Current progress</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={currentValue}
                onChange={(event) =>
                  setCurrentValue(event.target.value)
                }
                required
                disabled={saving}
              />
            </label>
          </div>

          <label className="goal-field">
            <span>Target date (optional)</span>
            <input
              type="date"
              value={targetDate}
              onChange={(event) =>
                setTargetDate(event.target.value)
              }
              disabled={saving}
            />
          </label>

          {error && (
            <p className="goal-form-error" role="alert">
              {error}
            </p>
          )}

          <div className="goal-modal-actions">
            <button
              type="button"
              className="goal-secondary-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="goal-primary-button"
              disabled={saving}
            >
              <Plus size={16} />
              {saving
                ? "Saving..."
                : goal
                  ? "Save changes"
                  : "Create goal"}
            </button>
          </div>
        </form>

        <p className="goal-modal-footnote">
          Your progress is tracked independently from project tasks.
        </p>
      </section>
    </div>
  );
}

/* =========================================
   GOAL CARD
========================================= */

function GoalCard({
  goal,
  onEdit,
  onDelete,
  onUpdateProgress,
  onCreateMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}) {
  const [progressValue, setProgressValue] = useState(
    String(goal.current_value ?? 0),
  );

  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDescription, setMilestoneDescription] = useState("");

  const [progressSaving, setProgressSaving] = useState(false);
  const [milestoneSaving, setMilestoneSaving] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    setProgressValue(String(goal.current_value ?? 0));
  }, [goal.current_value]);

  const progress = Math.min(
    100,
    Math.max(0, Number(goal.progress_percentage || 0)),
  );

  const categoryLabel =
    CATEGORIES.find((item) => item.value === goal.category)?.label ||
    "Other";

  const overdue = isOverdue(goal);

  async function saveProgress(event) {
    event.preventDefault();

    if (progressSaving) return;

    const value = Number(progressValue);

    if (!Number.isFinite(value) || value < 0) {
      setError("Enter a valid progress value.");
      return;
    }

    try {
      setProgressSaving(true);
      setError("");
      await onUpdateProgress(goal.id, value);
    } catch (err) {
      setError(err.message);
    } finally {
      setProgressSaving(false);
    }
  }

  async function addMilestone(event) {
    event.preventDefault();

    if (!milestoneTitle.trim() || milestoneSaving) return;

    try {
      setMilestoneSaving(true);
      setError("");

      await onCreateMilestone(goal, {
        title: milestoneTitle.trim(),
        description: milestoneDescription.trim(),
        order: (goal.milestones?.length || 0) + 1,
      });

      setMilestoneTitle("");
      setMilestoneDescription("");
    } catch (err) {
      setError(err.message);
    } finally {
      setMilestoneSaving(false);
    }
  }

  const completedMilestones = (goal.milestones || []).filter(
    (item) => item.is_completed,
  ).length;

  return (
    <article className="goal-card">
      <div className="goal-card-top">
        <span className={`goal-category-pill ${goal.category}`}>
          {categoryLabel}
        </span>

        <span
          className={`goal-status-pill ${
            overdue ? "overdue" : goal.status
          }`}
        >
          {getStatusLabel(goal)}
        </span>
      </div>

      <div className="goal-card-heading">
        <div>
          <h3>{goal.title}</h3>
          <p>
            {goal.description || "No description added yet."}
          </p>
        </div>

        <div className="goal-card-actions">
          <button
            className="goal-icon-button"
            onClick={() => onEdit(goal)}
            title="Edit goal"
            aria-label={`Edit ${goal.title}`}
          >
            <Pencil size={15} />
          </button>

          <button
            className="goal-icon-button goal-delete-button"
            onClick={() => onDelete(goal)}
            title="Delete goal"
            aria-label={`Delete ${goal.title}`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="goal-progress-section">
        <div className="goal-progress-heading">
          <span>Overall progress</span>
          <strong>{progress.toFixed(1)}%</strong>
        </div>

        <div className="goal-progress-track">
          <span
            style={{ width: `${progress}%` }}
            className={goal.status === "completed" ? "completed" : ""}
          />
        </div>

        <div className="goal-value-summary">
          <strong>
            {formatNumber(goal.current_value)}
            {" / "}
            {formatNumber(goal.target_value)}
          </strong>
          <span>{goal.unit}</span>
        </div>
      </div>

      <form className="goal-quick-progress" onSubmit={saveProgress}>
        <label>
          Update current progress
          <div className="goal-quick-progress-control">
            <input
              type="number"
              min="0"
              step="0.01"
              value={progressValue}
              onChange={(event) =>
                setProgressValue(event.target.value)
              }
              aria-label={`Current progress for ${goal.title}`}
            />

            <button
              type="submit"
              className="goal-small-button"
              disabled={progressSaving}
            >
              {progressSaving ? "Saving..." : "Update"}
            </button>
          </div>
        </label>
      </form>

      <div className="goal-card-meta">
        <span>
          <CalendarDays size={14} />
          {formatDate(goal.target_date)}
        </span>

        <span>
          <ListChecks size={14} />
          {completedMilestones}/{(goal.milestones || []).length} milestones
        </span>
      </div>

      <div className="goal-milestones">
        <div className="goal-milestone-heading">
          <h4>Milestones</h4>
          <span>{completedMilestones} completed</span>
        </div>

        {goal.milestones?.length > 0 ? (
          <div className="goal-milestone-list">
            {goal.milestones.map((milestone) => (
              <div
                className="goal-milestone-row"
                key={milestone.id}
              >
                <button
                  className={`goal-milestone-check ${
                    milestone.is_completed ? "checked" : ""
                  }`}
                  onClick={() =>
                    onToggleMilestone(goal, milestone)
                  }
                  title={
                    milestone.is_completed
                      ? "Mark incomplete"
                      : "Mark complete"
                  }
                  aria-label={
                    milestone.is_completed
                      ? `Mark ${milestone.title} incomplete`
                      : `Complete ${milestone.title}`
                  }
                >
                  {milestone.is_completed ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <Circle size={17} />
                  )}
                </button>

                <div className="goal-milestone-copy">
                  <strong
                    className={
                      milestone.is_completed ? "completed" : ""
                    }
                  >
                    {milestone.title}
                  </strong>

                  {milestone.description && (
                    <span>{milestone.description}</span>
                  )}
                </div>

                <button
                  className="goal-milestone-delete"
                  onClick={() =>
                    onDeleteMilestone(goal, milestone)
                  }
                  aria-label={`Delete ${milestone.title}`}
                  title="Delete milestone"
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="goal-no-milestones">
            No milestones added yet.
          </p>
        )}

        <form className="goal-add-milestone" onSubmit={addMilestone}>
          <input
            value={milestoneTitle}
            onChange={(event) =>
              setMilestoneTitle(event.target.value)
            }
            placeholder="Add a milestone..."
            maxLength={200}
            aria-label="New milestone title"
          />

          <button
            type="submit"
            disabled={!milestoneTitle.trim() || milestoneSaving}
            aria-label="Add milestone"
            title="Add milestone"
          >
            <Plus size={17} />
          </button>
        </form>

        <textarea
          className="goal-milestone-description-input"
          value={milestoneDescription}
          onChange={(event) =>
            setMilestoneDescription(event.target.value)
          }
          placeholder="Milestone description (optional)"
          rows={2}
        />
      </div>

      {error && (
        <p className="goal-card-error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

/* =========================================
   GOALS PAGE
========================================= */

function GoalsPage() {
  const [goals, setGoals] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [pageError, setPageError] = useState("");
  const [modalError, setModalError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  async function loadGoals() {
    try {
      setLoading(true);
      setPageError("");

      const data = await goalApi.getGoals();

      setGoals(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      setPageError(err.message || "Unable to load goals.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGoals();
  }, []);

  function openCreateGoal() {
    setEditingGoal(null);
    setModalError("");
    setModalOpen(true);
  }

  function openEditGoal(goal) {
    setEditingGoal(goal);
    setModalError("");
    setModalOpen(true);
  }

  function updateGoalInState(updatedGoal) {
    setGoals((previous) =>
      previous.map((goal) =>
        goal.id === updatedGoal.id ? updatedGoal : goal,
      ),
    );
  }

  async function saveGoal(goalData) {
    try {
      setSaving(true);
      setModalError("");

      if (editingGoal) {
        const updated = await goalApi.updateGoal(
          editingGoal.id,
          goalData,
        );

        updateGoalInState(updated);
      } else {
        const created = await goalApi.createGoal(goalData);

        setGoals((previous) => [created, ...previous]);
      }

      setModalOpen(false);
      setEditingGoal(null);
    } catch (err) {
      setModalError(err.message || "Unable to save goal.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteGoal(goal) {
    const confirmed = window.confirm(
      `Delete "${goal.title}" and all its milestones?`,
    );

    if (!confirmed) return;

    try {
      setPageError("");

      await goalApi.deleteGoal(goal.id);

      setGoals((previous) =>
        previous.filter((item) => item.id !== goal.id),
      );
    } catch (err) {
      setPageError(err.message || "Unable to delete goal.");
    }
  }

  async function updateProgress(goalId, value) {
    const updated = await goalApi.updateGoal(goalId, {
      current_value: value,
    });

    updateGoalInState(updated);
  }

  async function createMilestone(goal, milestoneData) {
    const milestone = await goalApi.createMilestone(
      goal.id,
      milestoneData,
    );

    setGoals((previous) =>
      previous.map((item) =>
        item.id === goal.id
          ? {
              ...item,
              milestones: [
                ...(item.milestones || []),
                milestone,
              ],
            }
          : item,
      ),
    );
  }

  async function toggleMilestone(goal, milestone) {
    try {
      setPageError("");

      const updated = await goalApi.updateMilestone(
        goal.id,
        milestone.id,
        {
          is_completed: !milestone.is_completed,
        },
      );

      setGoals((previous) =>
        previous.map((item) =>
          item.id === goal.id
            ? {
                ...item,
                milestones: item.milestones.map((entry) =>
                  entry.id === milestone.id ? updated : entry,
                ),
              }
            : item,
        ),
      );
    } catch (err) {
      setPageError(err.message || "Unable to update milestone.");
    }
  }

  async function deleteMilestone(goal, milestone) {
    try {
      setPageError("");

      await goalApi.deleteMilestone(goal.id, milestone.id);

      setGoals((previous) =>
        previous.map((item) =>
          item.id === goal.id
            ? {
                ...item,
                milestones: item.milestones.filter(
                  (entry) => entry.id !== milestone.id,
                ),
              }
            : item,
        ),
      );
    } catch (err) {
      setPageError(err.message || "Unable to delete milestone.");
    }
  }

  const stats = useMemo(() => {
    const total = goals.length;

    const completed = goals.filter(
      (goal) => goal.status === "completed",
    ).length;

    const active = goals.filter(
      (goal) =>
        goal.status === "in_progress" ||
        goal.status === "not_started",
    ).length;

    const overdue = goals.filter(isOverdue).length;

    return { total, active, completed, overdue };
  }, [goals]);

  const filteredGoals = useMemo(() => {
    return goals.filter((goal) => {
      const matchesSearch = (
        `${goal.title} ${goal.description} ${goal.unit}`
      )
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === "all" ||
        goal.category === categoryFilter;

      const matchesStatus =
        activeFilter === "all" ||
        (activeFilter === "active" &&
          goal.status !== "completed") ||
        (activeFilter === "completed" &&
          goal.status === "completed") ||
        (activeFilter === "overdue" && isOverdue(goal));

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus
      );
    });
  }, [goals, search, categoryFilter, activeFilter]);

  return (
    <div className="goals-workspace">

      <div className="goals-page-heading">
        <div>
          <span className="eyebrow">PERSONAL GROWTH</span>
          <h1>Goals</h1>
          <p>
            Turn your ambitions into measurable achievements.
          </p>
        </div>

        <button
          className="goal-primary-button"
          onClick={openCreateGoal}
        >
          <Plus size={17} />
          Create goal
        </button>
      </div>

      {pageError && (
        <div className="goals-page-error" role="alert">
          <AlertCircle size={17} />
          <span>{pageError}</span>
          <button
            onClick={() => setPageError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="goals-stats-grid">

        <div className="goals-stat-card">
          <div className="goals-stat-icon violet">
            <Target size={19} />
          </div>
          <div>
            <span>Total goals</span>
            <strong>{stats.total}</strong>
          </div>
        </div>

        <div className="goals-stat-card">
          <div className="goals-stat-icon blue">
            <TrendingUp size={19} />
          </div>
          <div>
            <span>Active goals</span>
            <strong>{stats.active}</strong>
          </div>
        </div>

        <div className="goals-stat-card">
          <div className="goals-stat-icon green">
            <Trophy size={19} />
          </div>
          <div>
            <span>Completed goals</span>
            <strong>{stats.completed}</strong>
          </div>
        </div>

        <div className="goals-stat-card">
          <div className="goals-stat-icon rose">
            <Clock3 size={19} />
          </div>
          <div>
            <span>Overdue goals</span>
            <strong>{stats.overdue}</strong>
          </div>
        </div>

      </div>

      <section className="goals-list-section">

        <div className="goals-list-heading">
          <div>
            <span className="eyebrow">YOUR PERSONAL TARGETS</span>
            <h2>Goal overview</h2>
          </div>

          <span className="goals-count">
            {filteredGoals.length} goals
          </span>
        </div>

        <div className="goals-toolbar">

          <label className="goals-search">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search your goals..."
              aria-label="Search goals"
            />
          </label>

          <select
            className="goals-category-filter"
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(event.target.value)
            }
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>

            {CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="goals-status-filters">
          {[
            ["all", "All goals"],
            ["active", "Active"],
            ["completed", "Completed"],
            ["overdue", "Overdue"],
          ].map(([key, label]) => (
            <button
              key={key}
              className={activeFilter === key ? "active" : ""}
              onClick={() => setActiveFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="goals-loading">
            <Target size={27} />
            <p>Loading your goals...</p>
          </div>
        ) : filteredGoals.length === 0 ? (
          <div className="goals-empty">
            <div className="goals-empty-icon">
              <Flag size={25} />
            </div>

            <h3>
              {goals.length === 0
                ? "No goals created yet"
                : "No matching goals"}
            </h3>

            <p>
              {goals.length === 0
                ? "Create your first measurable goal and start tracking your progress."
                : "Try changing your search or filters."}
            </p>

            {goals.length === 0 && (
              <button
                className="goal-primary-button"
                onClick={openCreateGoal}
              >
                <Plus size={16} />
                Create your first goal
              </button>
            )}
          </div>
        ) : (
          <div className="goals-grid">
            {filteredGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onEdit={openEditGoal}
                onDelete={deleteGoal}
                onUpdateProgress={updateProgress}
                onCreateMilestone={createMilestone}
                onToggleMilestone={toggleMilestone}
                onDeleteMilestone={deleteMilestone}
              />
            ))}
          </div>
        )}

      </section>

      {modalOpen && (
        <GoalModal
          key={editingGoal?.id || "new-goal"}
          goal={editingGoal}
          onClose={() => {
            setModalOpen(false);
            setEditingGoal(null);
          }}
          onSave={saveGoal}
          saving={saving}
          error={modalError}
        />
      )}

    </div>
  );
}

export default GoalsPage;