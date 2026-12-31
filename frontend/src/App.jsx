import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileClock,
  Files,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Menu,
  Plus,
  Pencil,
  ArrowLeft,
  Search,
  Settings,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Trash2,
  X,
  LogOut,
} from "lucide-react";
import "./dashboard.css";
import "./projects.css";
import AuthPage from "./components/AuthPage";
import DocumentsPage from "./components/DocumentsPage";
import CalendarPage from "./components/CalendarPage";
import FocusPage from "./components/FocusPage";
import GoalsPage from "./components/GoalsPage";
import AnalyticsPage from "./components/AnalyticsPage";
import SettingsPage from "./components/SettingsPage";
import {
  authApi,
  taskApi,
  projectApi,
  documentApi,
  analyticsApi,
  notificationApi,
  restoreSession,
} from "./lib/api";

const navigation = [
  {
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      { id: "tasks", label: "My tasks", icon: ListTodo },
      { id: "projects", label: "Projects", icon: FolderKanban },
      { id: "documents", label: "Documents", icon: Files },
      { id: "calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  {
    label: "Personal growth",
    items: [
      { id: "focus", label: "Focus sessions", icon: Timer },
      { id: "goals", label: "Goals", icon: Target },
      { id: "analytics", label: "Analytics", icon: Activity },
    ],
  },
];

function formatTaskDueDate(dueDate) {
  if (!dueDate) return "No due date";

  const date = new Date(dueDate);
  if (Number.isNaN(date.getTime())) return "No due date";

  const today = new Date();
  const dueDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const todayDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const dayDifference = Math.round((dueDay - todayDay) / 86400000);

  if (dayDifference === 0) return "Today";
  if (dayDifference === 1) return "Tomorrow";
  if (dayDifference === -1) return "Yesterday";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(date);
}

function toApiDueDate(dueOption) {
  const daysToAdd =
    {
      Today: 0,
      Tomorrow: 1,
      "In 3 days": 3,
      "Next week": 7,
    }[dueOption] ?? 1;

  const date = new Date();
  date.setDate(date.getDate() + daysToAdd);
  date.setHours(9, 0, 0, 0);
  return date.toISOString();
}

function mapTaskFromApi(apiTask) {
  const priority = apiTask.priority || "medium";

  return {
    id: apiTask.id,
    title: apiTask.title,
    description: apiTask.description || "",
    project: apiTask.project_name || "Unassigned",
    projectId: apiTask.project || null,
    due: formatTaskDueDate(apiTask.due_date),
    dueDate: apiTask.due_date,
    priority: priority.charAt(0).toUpperCase() + priority.slice(1),
    status: apiTask.status || "pending",
    done: apiTask.status === "completed",
  };
}

function mapProjectFromApi(apiProject) {
  const category = apiProject.category || "personal";
  const colors = {
    work: "violet",
    personal: "mint",
    growth: "amber",
    other: "blue",
  };

  return {
    ...apiProject,
    categoryLabel: category.charAt(0).toUpperCase() + category.slice(1),
    color: colors[category] || "violet",
    initials: apiProject.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join(""),
    tasksLabel: `${apiProject.completed_task_count} of ${apiProject.task_count} tasks`,
  };
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatToday() {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

function Sidebar({ active, onNavigate, mobileOpen, onClose, user, onLogout }) {
  return (
    <>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark">
            <Sparkles size={19} strokeWidth={2.2} />
          </div>

          <span className="brand-name">
            flowspace<span>.</span>
          </span>

          <button
            className="icon-button sidebar-close"
            aria-label="Close navigation"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <button
          className="workspace-switcher"
          onClick={() => onNavigate("overview")}
        >
          <div className="workspace-avatar">F</div>

          <div className="workspace-copy">
            <strong>My workspace</strong>
            <span>Personal plan</span>
          </div>

          <ChevronDown size={16} className="muted-icon" />
        </button>

        <nav className="side-navigation" aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{group.label}</p>

              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    className={`nav-item ${active === item.id ? "nav-item-active" : ""}`}
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      onClose();
                    }}
                    aria-current={active === item.id ? "page" : undefined}
                  >
                    <Icon size={18} strokeWidth={1.9} />
                    <span>{item.label}</span>
                    {item.count && <small>{item.count}</small>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">

          <button
            className={`nav-item ${active === "settings" ? "nav-item-active" : ""}`}
            onClick={() => {
              onNavigate("settings");
              onClose();
            }}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>

          <button
            className="nav-item"
            onClick={() => {
              onNavigate("help");
              onClose();
            }}
          >
            <CircleHelp size={18} />
            <span>Help & support</span>
          </button>

          <div className="profile-row">
            <div className="profile-avatar">
              {(user?.full_name || user?.email || "U").charAt(0).toUpperCase()}
            </div>

            <div className="profile-copy">
              <strong>{user?.full_name || "My account"}</strong>
              <span>{user?.email || "Personal workspace"}</span>
            </div>

            <button
              className="icon-button"
              onClick={onLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function Topbar({
  search,
  setSearch,
  onMenu,
  onNotifications,
  notificationsOpen,
  activeLabel,
  user,
  notifications,
  unreadCount,
  notificationLoading,
  notificationError,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onDeleteNotification,
}) {
  return (
    <header className="topbar">
      <button
        className="icon-button mobile-menu-button"
        aria-label="Open navigation"
        onClick={onMenu}
      >
        <Menu size={20} />
      </button>

      <div className="breadcrumbs">
        <span>Workspace</span>
        <ChevronRight size={15} />
        <strong>{activeLabel}</strong>
      </div>

      <div className="topbar-actions">
        <label className="search-box">
          <Search size={17} />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search anything..."
            aria-label="Search tasks"
          />

          <kbd>⌘ K</kbd>
        </label>

        <div className="notification-wrap">
          <button
            className={`icon-button notification-button ${notificationsOpen ? "icon-button-active" : ""}`}
            aria-label="Notifications"
            onClick={onNotifications}
          >
            <Bell size={19} />

            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="notification-popover">
              <div className="popover-title">
                <strong>Notifications</strong>
                <span>{unreadCount} unread</span>

                <button
                  type="button"
                  onClick={onMarkAllNotificationsRead}
                  disabled={unreadCount === 0}
                >
                  Mark all read
                </button>
              </div>

              <div className="notification-list">
                {notificationLoading ? (
                  <div className="notification-state">
                    Loading notifications...
                  </div>
                ) : notificationError ? (
                  <div className="notification-state notification-error">
                    {notificationError}
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="notification-state">
                    <Bell size={22} />
                    <p>No notifications yet.</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div
                      className={`notification-item ${
                        notification.is_read
                          ? "notification-read"
                          : "notification-unread"
                      }`}
                      key={notification.id}
                    >
                      <span
                        className={`notification-dot ${
                          notification.is_read ? "mint-dot" : "violet-dot"
                        }`}
                      />

                      <div className="notification-content">
                        <strong>{notification.title}</strong>

                        <p>{notification.message}</p>

                        <small>
                          {new Date(notification.created_at).toLocaleString(
                            "en-IN",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </small>

                        <div className="notification-actions">
                          <button
                            type="button"
                            onClick={() =>
                              onMarkNotificationRead(
                                notification.id,
                                !notification.is_read,
                              )
                            }
                          >
                            {notification.is_read
                              ? "Mark unread"
                              : "Mark as read"}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onDeleteNotification(notification.id)
                            }
                          >
                            <Trash2 size={12} />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="topbar-avatar">
          {(user?.full_name || user?.email || "U").charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  );
}

function StatCard({ title, value, detail, trend, icon: Icon, tone }) {
  return (
    <article className="stat-card">
      <div className="stat-topline">
        <span>{title}</span>

        <span className={`stat-icon ${tone}`}>
          <Icon size={18} />
        </span>
      </div>

      <div className="stat-value-row">
        <strong>{value}</strong>

        {trend && (
          <span className="stat-trend">
            <TrendingUp size={13} />
            {trend}
          </span>
        )}
      </div>

      <p>{detail}</p>
    </article>
  );
}

function TaskRow({ task, onToggle, onDelete }) {
  return (
    <div className={`task-row ${task.done ? "task-done" : ""}`}>
      <button
        className={`task-check ${task.done ? "task-check-done" : ""}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.done ? "Mark task incomplete" : "Mark task complete"}
      >
        {task.done ? <Check size={13} /> : <span />}
      </button>

      <div className="task-main">
        <strong>{task.title}</strong>
        <span>{task.project}</span>
      </div>

      <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>
        {task.priority}
      </span>

      <span
        className={`task-due ${task.due === "Yesterday" ? "task-overdue" : ""}`}
      >
        <Clock3 size={13} />
        {task.due}
      </span>

      <button
        className="task-more"
        onClick={() => onDelete(task.id)}
        aria-label={`Delete ${task.title}`}
        title="Delete task"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

function WeeklyChart({ dailyActivity = [] }) {
  const maxMinutes = Math.max(
    1,
    ...dailyActivity.map((item) => item.focus_minutes || 0),
  );

  return (
    <div
      className="weekly-chart"
      role="img"
      aria-label="Daily focus time chart for the last seven days"
    >
      <div className="chart-grid">
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="chart-bars">
        {dailyActivity.map((item) => {
          const minutes = item.focus_minutes || 0;

          const height =
            minutes > 0 ? Math.max(5, (minutes / maxMinutes) * 100) : 0;

          const day = new Date(`${item.date}T00:00:00`).toLocaleDateString(
            "en-IN",
            {
              weekday: "short",
            },
          );

          return (
            <div className="chart-column" key={item.date}>
              <div className="chart-bar-wrap">
                <span
                  className="chart-bar"
                  style={{ height: `${height}%` }}
                  title={`${minutes} focus minutes`}
                />
              </div>

              <small>{day}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ProjectCard({
  project,
  onSelect,
  onEdit,
  onDelete,
  selected = false,
}) {
  return (
    <article
      className={`project-card project-card-live ${selected ? "project-card-selected" : ""}`}
    >
      <button
        type="button"
        className="project-card-open"
        onClick={() => onSelect?.(project.id)}
        aria-label={`Open ${project.name}`}
      >
        <div className="project-card-top">
          <div className={`project-avatar ${project.color}`}>
            {project.initials || "P"}
          </div>

          <span className="project-category">{project.categoryLabel}</span>
        </div>

        <h3>{project.name}</h3>

        <p className="project-card-description">
          {project.description || "No description added yet."}
        </p>

        <div className="project-progress-label">
          <span>{project.tasksLabel}</span>
          <strong>{project.progress}%</strong>
        </div>

        <div className="project-progress">
          <span
            className={project.color}
            style={{ width: `${project.progress}%` }}
          />
        </div>

        {project.due_date && (
          <span className="project-card-due">
            <CalendarDays size={13} /> Due{" "}
            {new Date(`${project.due_date}T00:00:00`).toLocaleDateString(
              "en-IN",
              { day: "numeric", month: "short", year: "numeric" },
            )}
          </span>
        )}
      </button>

      {(onEdit || onDelete) && (
        <div className="project-card-actions">
          {onEdit && (
            <button
              type="button"
              className="project-action-button"
              onClick={() => onEdit(project)}
            >
              <Pencil size={14} /> Edit
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              className="project-action-button project-action-danger"
              onClick={() => onDelete(project)}
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function ProjectModal({ project, onClose, onSave, saving, error }) {
  const [name, setName] = useState(project?.name || "");
  const [description, setDescription] = useState(project?.description || "");
  const [category, setCategory] = useState(project?.category || "personal");
  const [dueDate, setDueDate] = useState(project?.due_date || "");

  async function submit(event) {
    event.preventDefault();
    if (!name.trim() || saving) return;

    await onSave({
      name: name.trim(),
      description: description.trim(),
      category,
      due_date: dueDate || null,
    });
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="task-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">PROJECT WORKSPACE</span>
            <h2 id="project-modal-title">
              {project ? "Edit project" : "Create a project"}
            </h2>
          </div>

          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
            disabled={saving}
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit}>
          <label className="form-field">
            <span>Project name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Website redesign"
              maxLength={120}
              required
              disabled={saving}
            />
          </label>

          <label className="form-field">
            <span>Description (optional)</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this project about?"
              rows={3}
              disabled={saving}
            />
          </label>

          <div className="form-grid">
            <label className="form-field">
              <span>Category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                disabled={saving}
              >
                <option value="work">Work</option>
                <option value="personal">Personal</option>
                <option value="growth">Growth</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label className="form-field">
              <span>Target date (optional)</span>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={saving}
              />
            </label>
          </div>

          {error && (
            <p className="modal-footnote project-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button type="submit" className="button-primary" disabled={saving}>
              <Plus size={16} />{" "}
              {saving
                ? "Saving..."
                : project
                  ? "Save changes"
                  : "Create project"}
            </button>
          </div>
        </form>

        <p className="modal-footnote">
          Project details are saved to your FlowSpace account.
        </p>
      </section>
    </div>
  );
}

function ProjectsPage({
  projects,
  tasks,
  selectedProject,
  loading,
  error,
  onSelectProject,
  onBack,
  onCreate,
  onEdit,
  onDelete,
  onAssignTask,
  onToggleTask,
  onDeleteTask,
}) {
  const [categoryFilter, setCategoryFilter] = useState("all");

  const filteredProjects = projects.filter(
    (project) =>
      categoryFilter === "all" || project.category === categoryFilter,
  );

  const projectTasks = selectedProject
    ? tasks.filter((task) => task.projectId === selectedProject.id)
    : [];

  const availableTasks = tasks.filter(
    (task) => task.projectId !== selectedProject?.id,
  );

  return (
    <div className="projects-page">
      {selectedProject ? (
        <>
          <div className="page-heading-row projects-page-heading">
            <div>
              <button className="project-back-button" onClick={onBack}>
                <ArrowLeft size={15} /> All projects
              </button>

              <span className="project-detail-category">
                {selectedProject.categoryLabel}
              </span>

              <h1>{selectedProject.name}</h1>

              <p>
                {selectedProject.description ||
                  "No project description has been added."}
              </p>

              {error && (
                <p className="projects-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="project-detail-actions">
              <button
                className="button-secondary"
                onClick={() => onEdit(selectedProject)}
              >
                <Pencil size={15} /> Edit
              </button>

              <button
                className="button-secondary project-delete-button"
                onClick={() => onDelete(selectedProject)}
              >
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </div>

          <section className="stats-grid project-detail-stats">
            <StatCard
              title="Total tasks"
              value={String(selectedProject.task_count).padStart(2, "0")}
              detail="Assigned to this project"
              trend="Tasks"
              icon={ListTodo}
              tone="stat-violet"
            />

            <StatCard
              title="Completed"
              value={String(selectedProject.completed_task_count).padStart(
                2,
                "0",
              )}
              detail="Successfully finished"
              trend="Done"
              icon={CheckCircle2}
              tone="stat-green"
            />

            <StatCard
              title="Progress"
              value={`${selectedProject.progress}%`}
              detail="Based on completed tasks"
              trend="Live"
              icon={TrendingUp}
              tone="stat-blue"
            />

            <StatCard
              title="Target date"
              value={
                selectedProject.due_date
                  ? new Date(
                      `${selectedProject.due_date}T00:00:00`,
                    ).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })
                  : "—"
              }
              detail="Project deadline"
              trend="Date"
              icon={CalendarDays}
              tone="stat-amber"
            />
          </section>

          <article className="panel project-task-panel">
            <div className="panel-heading">
              <div>
                <h2>Project tasks</h2>
                <p>{projectTasks.length} tasks assigned to this project.</p>
              </div>

              <label className="project-assign-control">
                <span>Assign existing task</span>

                <select
                  value=""
                  onChange={(event) => {
                    const taskId = Number(event.target.value);
                    if (taskId) onAssignTask(taskId, selectedProject.id);
                  }}
                  disabled={availableTasks.length === 0}
                >
                  <option value="">
                    {availableTasks.length
                      ? "Choose a task..."
                      : "No other tasks available"}
                  </option>

                  {availableTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title} ({task.project})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="project-task-list">
              {projectTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={onToggleTask}
                  onDelete={onDeleteTask}
                />
              ))}

              {!projectTasks.length && (
                <div className="empty-search">
                  No tasks assigned yet. Choose an existing task above to add it
                  to this project.
                </div>
              )}
            </div>
          </article>
        </>
      ) : (
        <>
          <div className="page-heading-row projects-page-heading">
            <div>
              <span className="eyebrow">WORKSPACE</span>
              <h1>Projects</h1>
              <p>Organize your work and track progress across projects.</p>
            </div>

            <button className="button-primary" onClick={onCreate}>
              <Plus size={17} /> New project
            </button>
          </div>

          {error && (
            <p className="projects-error" role="alert">
              {error}
            </p>
          )}

          <div className="projects-toolbar">
            <div>
              <h2>Your projects</h2>
              <p>{projects.length} projects in your workspace</p>
            </div>

            <select
              aria-label="Filter projects by category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              <option value="work">Work</option>
              <option value="personal">Personal</option>
              <option value="growth">Growth</option>
              <option value="other">Other</option>
            </select>
          </div>

          {loading ? (
            <div className="panel projects-empty-state">
              Loading your projects...
            </div>
          ) : filteredProjects.length ? (
            <div className="project-grid projects-live-grid">
              {filteredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onSelect={onSelectProject}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          ) : (
            <div className="panel projects-empty-state">
              <div className="placeholder-icon">
                <FolderKanban size={25} />
              </div>

              <h2>
                {projects.length
                  ? "No projects in this category"
                  : "Your workspace is ready for a project"}
              </h2>

              <p>
                {projects.length
                  ? "Choose another category filter."
                  : "Create your first project to group related tasks and monitor progress."}
              </p>

              {!projects.length && (
                <button className="button-primary" onClick={onCreate}>
                  <Plus size={16} /> Create your first project
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function AddTaskModal({ onClose, onAdd, saving, error }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [due, setDue] = useState("Tomorrow");

  async function submit(event) {
    event.preventDefault();
    if (!title.trim() || saving) return;

    await onAdd({
      title: title.trim(),
      description: description.trim(),
      priority,
      due,
    });
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="task-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-task-title"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">QUICK CREATE</span>
            <h2 id="add-task-title">Add a new task</h2>
          </div>

          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
            disabled={saving}
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit}>
          <label className="form-field">
            <span>Task name</span>
            <input
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to get done?"
              required
              maxLength={200}
              disabled={saving}
            />
          </label>

          <label className="form-field">
            <span>Description (optional)</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add a few details"
              disabled={saving}
            />
          </label>

          <div className="form-grid">
            <label className="form-field">
              <span>Priority</span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                disabled={saving}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>

            <label className="form-field">
              <span>Due date</span>
              <select
                value={due}
                onChange={(event) => setDue(event.target.value)}
                disabled={saving}
              >
                <option>Today</option>
                <option>Tomorrow</option>
                <option>In 3 days</option>
                <option>Next week</option>
              </select>
            </label>
          </div>

          {error && (
            <p className="modal-footnote" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button type="submit" className="button-primary" disabled={saving}>
              <Plus size={16} />
              {saving ? "Saving..." : "Create task"}
            </button>
          </div>
        </form>

        <p className="modal-footnote">
          Tasks are saved to your FlowSpace account.
        </p>
      </section>
    </div>
  );
}

function PlaceholderPage({ active }) {
  const labels = {
    documents: [
      "Documents",
      "Keep important files and renewal dates in one secure place.",
      Files,
    ],
    calendar: [
      "Calendar",
      "See your tasks, project milestones and important dates together.",
      CalendarDays,
    ],
    focus: [
      "Focus sessions",
      "Make room for focused work with simple sessions and breaks.",
      Timer,
    ],
    goals: [
      "Goals",
      "Turn bigger ambitions into clear, achievable milestones.",
      Target,
    ],
    analytics: [
      "Analytics",
      "Understand your progress and build better work habits.",
      Activity,
    ],
    settings: [
      "Settings",
      "Manage your workspace preferences and account settings.",
      Settings,
    ],
    help: [
      "Help & support",
      "Find guidance and answers as you build your workflow.",
      CircleHelp,
    ],
  };

  const [title, description, Icon] = labels[active] || [
    "My tasks",
    "Plan your day and keep work moving.",
    ListTodo,
  ];

  return (
    <div className="placeholder-page">
      <div className="placeholder-icon">
        <Icon size={25} />
      </div>

      <span className="eyebrow">COMING UP IN FLOWSPACE</span>
      <h1>{title}</h1>
      <p>{description}</p>

      <div className="placeholder-note">
        <Sparkles size={16} />
        This section will be implemented in its development phase. Your
        dashboard is ready to use as the starting point.
      </div>
    </div>
  );
}

function Dashboard({
  tasks,
  onToggleTask,
  onAddTask,
  search,
  onNavigate,
  onShowAllTasks,
  onDeleteTask,
  taskLoading,
  taskError,
  projects,
  projectsLoading,
  dashboardAnalytics,
  dashboardDocuments,
  dashboardDataLoading,
  dashboardDataError,
  onSelectProject,
}) {
  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) =>
        `${task.title} ${task.project}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [tasks, search],
  );

  const activeCount = tasks.filter((task) => !task.done).length;
  const completedCount = tasks.filter((task) => task.done).length;

  const documents = dashboardDocuments || [];
  const dailyActivity = dashboardAnalytics?.daily_activity || [];

  // =====================================
  // DOCUMENT STATISTICS
  // =====================================

  function getDateOnly(value) {
    if (!value) return null;

    let date;

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [year, month, day] = value.split("-").map(Number);
      date = new Date(year, month - 1, day);
    } else {
      date = new Date(value);
    }

    if (Number.isNaN(date.getTime())) return null;

    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function getDaysDifference(value) {
    const date = getDateOnly(value);

    if (!date) return null;

    return Math.round((date.getTime() - today.getTime()) / 86400000);
  }

  const expiringCount = documents.filter((document) => {
    const difference = getDaysDifference(document.expiry_date);

    return difference !== null && difference >= 0 && difference <= 30;
  }).length;

  const expiredCount = documents.filter((document) => {
    const difference = getDaysDifference(document.expiry_date);

    return difference !== null && difference < 0;
  }).length;

  // =====================================
  // WEEKLY PRODUCTIVITY
  // =====================================

  const weeklyFocusMinutes = dailyActivity.reduce(
    (total, item) => total + (item.focus_minutes || 0),
    0,
  );

  function formatFocusTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours === 0) return `${remainingMinutes}m`;

    return remainingMinutes > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${hours}h`;
  }

  // =====================================
  // UPCOMING DEADLINES
  // =====================================

  const upcomingDeadlines = [
    ...tasks
      .filter((task) => !task.done && task.dueDate)
      .map((task) => ({
        title: task.title,
        date: task.dueDate,
        type: "Task deadline",
        icon: Clock3,
        color: "violet",
      })),

    ...projects
      .filter((project) => project.due_date)
      .map((project) => ({
        title: project.name,
        date: project.due_date,
        type: "Project deadline",
        icon: CalendarDays,
        color: "blue",
      })),

    ...documents
      .filter((document) => document.expiry_date)
      .map((document) => ({
        title: document.title,
        date: document.expiry_date,
        type: "Document expiry",
        icon: FileClock,
        color: "rose",
      })),
  ]
    .map((item) => ({
      ...item,
      dateObject: getDateOnly(item.date),
      daysRemaining: getDaysDifference(item.date),
    }))
    .filter(
      (item) =>
        item.dateObject !== null &&
        item.daysRemaining !== null &&
        item.daysRemaining >= 0,
    )
    .sort(
      (first, second) =>
        first.dateObject.getTime() - second.dateObject.getTime(),
    )
    .slice(0, 3);

  function formatDeadlineDate(daysRemaining) {
    if (daysRemaining === 0) return "Today";
    if (daysRemaining === 1) return "Tomorrow";

    return `In ${daysRemaining} days`;
  }

  // =====================================
  // DASHBOARD UI
  // =====================================

  return (
    <>
      <div className="page-heading-row">
        <div>
          <div className="date-label">
            <CalendarDays size={14} />
            {formatToday()}
          </div>

          <h1>
            {getGreeting()} <span className="wave">✦</span>
          </h1>

          <p>Here’s what’s happening across your workspace today.</p>
        </div>

        <button
          className="button-primary add-task-button"
          onClick={onAddTask}
        >
          <Plus size={17} />
          New task
        </button>
      </div>

      {dashboardDataError && (
        <p className="demo-footnote" role="alert">
          Some dashboard information could not be loaded:{" "}
          {dashboardDataError}
        </p>
      )}

      {taskError && (
        <p className="demo-footnote" role="alert">
          {taskError}
        </p>
      )}

      {/* WORKSPACE STATISTICS */}

      <section className="stats-grid" aria-label="Workspace summary">
        <StatCard
          title="Active tasks"
          value={String(activeCount).padStart(2, "0")}
          detail="Tasks still in progress"
          icon={ListTodo}
          tone="stat-violet"
        />

        <StatCard
          title="Completed"
          value={String(completedCount).padStart(2, "0")}
          detail="Across your workspace"
          icon={CheckCircle2}
          tone="stat-green"
        />

        <StatCard
          title="Projects"
          value={String(projects.length).padStart(2, "0")}
          detail="In your workspace"
          trend="Live"
          icon={FolderKanban}
          tone="stat-blue"
        />

        <StatCard
          title="Documents"
          value={
            dashboardDataLoading && documents.length === 0
              ? "—"
              : String(documents.length).padStart(2, "0")
          }
          detail={
            dashboardDataLoading && documents.length === 0
              ? "Loading documents..."
              : `${expiringCount} expiring soon · ${expiredCount} expired`
          }
          icon={Files}
          tone="stat-amber"
        />
      </section>

      {/* TASKS AND PRODUCTIVITY */}

      <section className="dashboard-main-grid">
        <article className="panel tasks-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row">
                <h2>My tasks</h2>

                <span className="count-badge">
                  {filteredTasks.filter((task) => !task.done).length}
                </span>
              </div>

              <p>Keep your day moving forward.</p>
            </div>

            <button className="text-button" onClick={onShowAllTasks}>
              View all <ArrowUpRight size={15} />
            </button>
          </div>

          <div className="task-filters">
            <span className="filter-active">All tasks</span>
            <span>Today</span>
            <span>Upcoming</span>
          </div>

          <div className="task-list">
            {taskLoading ? (
              <div className="empty-search">Loading your tasks...</div>
            ) : (
              filteredTasks.slice(0, 4).map((task) => (
                <TaskRow
                  task={task}
                  key={task.id}
                  onToggle={onToggleTask}
                  onDelete={onDeleteTask}
                />
              ))
            )}

            {!taskLoading && filteredTasks.length === 0 && (
              <div className="empty-search">
                {search
                  ? `No tasks match “${search}”.`
                  : "No tasks yet. Create your first task."}
              </div>
            )}
          </div>

          <button className="add-inline-button" onClick={onAddTask}>
            <Plus size={15} />
            Add a task
          </button>
        </article>

        <article className="panel productivity-panel">
          <div className="panel-heading">
            <div>
              <h2>Productivity</h2>
              <p>Your focus activity over the last seven days.</p>
            </div>

            <span className="period-select">Last 7 days</span>
          </div>

          <div className="productivity-summary">
            <strong>
              {dashboardDataLoading && !dashboardAnalytics
                ? "—"
                : formatFocusTime(weeklyFocusMinutes)}
            </strong>

            <span className="positive-change">Focus time</span>
          </div>

          <p className="chart-subtitle">Completed focus time</p>

          {dashboardDataLoading && !dashboardAnalytics ? (
            <div className="empty-search">
              Loading productivity data...
            </div>
          ) : dashboardAnalytics ? (
            dailyActivity.length > 0 ? (
              <WeeklyChart dailyActivity={dailyActivity} />
            ) : (
              <div className="empty-search">
                No productivity activity available.
              </div>
            )
          ) : (
            <div className="empty-search">
              Productivity data unavailable.
            </div>
          )}

          <div className="chart-footer">
            <span>
              <i className="legend-dot" />
              Focus minutes
            </span>

            <span>Based on completed focus sessions</span>
          </div>
        </article>
      </section>

      {/* PROJECTS AND UPCOMING DEADLINES */}

      <section className="dashboard-bottom-grid">
        <article className="panel projects-panel">
          <div className="panel-heading">
            <div>
              <h2>Recent projects</h2>
              <p>A quick look at what you're working on.</p>
            </div>

            <button
              className="text-button"
              onClick={() => onNavigate("projects")}
            >
              All projects <ArrowUpRight size={15} />
            </button>
          </div>

          <div className="project-grid">
            {projectsLoading ? (
              <div className="empty-search">Loading projects...</div>
            ) : (
              projects.slice(0, 3).map((project) => (
                <ProjectCard
                  project={project}
                  key={project.id}
                  onSelect={(projectId) => {
                    onSelectProject(projectId);
                    onNavigate("projects");
                  }}
                />
              ))
            )}

            {!projectsLoading && projects.length === 0 && (
              <div className="empty-search">
                No projects yet. Create your first project.
              </div>
            )}
          </div>
        </article>

        <article className="panel deadlines-panel">
          <div className="panel-heading">
            <div>
              <h2>Upcoming deadlines</h2>
              <p>Stay ahead of important dates.</p>
            </div>

            <CalendarDays size={18} className="muted-icon" />
          </div>

          <div className="deadline-list">
            {dashboardDataLoading && upcomingDeadlines.length === 0 ? (
              <div className="empty-search">
                Loading upcoming deadlines...
              </div>
            ) : upcomingDeadlines.length > 0 ? (
              upcomingDeadlines.map((deadline, index) => {
                const Icon = deadline.icon;

                return (
                  <div
                    className="deadline-row"
                    key={`${deadline.type}-${index}`}
                  >
                    <div className={`deadline-icon ${deadline.color}`}>
                      <Icon size={17} />
                    </div>

                    <div className="deadline-copy">
                      <strong>{deadline.title}</strong>
                      <span>{deadline.type}</span>
                    </div>

                    <time>
                      {formatDeadlineDate(deadline.daysRemaining)}
                    </time>
                  </div>
                );
              })
            ) : (
              <div className="empty-search">
                No upcoming deadlines. You're all caught up!
              </div>
            )}
          </div>

          <button
            className="deadline-footer"
            onClick={() => onNavigate("calendar")}
          >
            Open calendar <ArrowRight size={15} />
          </button>
        </article>
      </section>

      <div className="dashboard-footer">
        <span>FlowSpace workspace overview</span>
        <span>Data synced with your account</span>
      </div>
    </>
  );
}

function TasksPage({
  tasks,
  onToggleTask,
  onDeleteTask,
  onAddTask,
  search,
  taskLoading,
  taskError,
}) {
  const filteredTasks = tasks.filter((task) =>
    `${task.title} ${task.project}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <div className="tasks-page">
      <div className="page-heading-row">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h1>My tasks</h1>
          <p>All your to-dos, gathered in one place.</p>
        </div>

        <button className="button-primary" onClick={onAddTask}>
          <Plus size={17} />
          New task
        </button>
      </div>

      {taskError && (
        <p className="demo-footnote" role="alert">
          {taskError}
        </p>
      )}

      <div className="panel full-task-panel">
        <div className="panel-heading">
          <div>
            <h2>All tasks</h2>
            <p>{filteredTasks.length} tasks</p>
          </div>
        </div>

        {taskLoading ? (
          <div className="empty-search">Loading your tasks...</div>
        ) : (
          filteredTasks.map((task) => (
            <TaskRow
              task={task}
              key={task.id}
              onToggle={onToggleTask}
              onDelete={onDeleteTask}
            />
          ))
        )}

        {!taskLoading && filteredTasks.length === 0 && (
          <div className="empty-search">
            {search ? "No tasks found." : "You haven't created any tasks yet."}
          </div>
        )}
      </div>

      <p className="demo-footnote">
        Your task changes are saved to your FlowSpace account.
      </p>
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState("overview");
  const [tasks, setTasks] = useState([]);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [authStatus, setAuthStatus] = useState("loading");
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [taskLoading, setTaskLoading] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [projects, setProjects] = useState([]);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectError, setProjectError] = useState("");
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [dashboardDocuments, setDashboardDocuments] = useState([]);
  const [dashboardAnalytics, setDashboardAnalytics] = useState(null);
  const [dashboardDataLoading, setDashboardDataLoading] = useState(false);
  const [dashboardDataError, setDashboardDataError] = useState("");

  async function loadNotifications() {
    setNotificationLoading(true);
    setNotificationError("");

    try {
      const response = await notificationApi.getNotifications();

      const notificationList = Array.isArray(response)
        ? response
        : response.results || [];

      setNotifications(notificationList);
    } catch (error) {
      setNotificationError(error.message);
    } finally {
      setNotificationLoading(false);
    }
  }

  async function refreshUnreadCount() {
    try {
      const response = await notificationApi.getUnreadCount();
      setUnreadCount(response.unread_count || 0);
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  async function markNotificationRead(notificationId, isRead) {
    try {
      const updatedNotification =
        await notificationApi.updateNotification(notificationId, {
          is_read: isRead,
        });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? updatedNotification
            : notification,
        ),
      );

      await refreshUnreadCount();
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  async function markAllNotificationsRead() {
    try {
      await notificationApi.markAllRead();

      await loadNotifications();
      await refreshUnreadCount();
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  async function deleteNotification(notificationId) {
    try {
      await notificationApi.deleteNotification(notificationId);

      setNotifications((current) =>
        current.filter(
          (notification) => notification.id !== notificationId,
        ),
      );

      await refreshUnreadCount();
    } catch (error) {
      setNotificationError(error.message);
    }
  }

  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      const session = await restoreSession();

      if (!mounted) return;

      if (session) {
        setCurrentUser(session.user);
        setAuthStatus("authenticated");
      } else {
        setAuthStatus("unauthenticated");
      }
    }

    initializeAuth();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (authStatus !== "authenticated") {
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError("");
      return undefined;
    }

    let cancelled = false;

    async function loadUnreadCount() {
      try {
        const response = await notificationApi.getUnreadCount();

        if (!cancelled) {
          setUnreadCount(response.unread_count || 0);
        }
      } catch (error) {
        if (!cancelled) {
          setNotificationError(error.message);
        }
      }
    }

    loadUnreadCount();

    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  useEffect(() => {
    if (authStatus !== "authenticated") return undefined;

    let cancelled = false;

    async function loadTasks() {
      setTaskLoading(true);
      setTaskError("");

      try {
        const response = await taskApi.getTasks();

        const taskList = Array.isArray(response)
          ? response
          : response.results || [];

        if (!cancelled) {
          setTasks(taskList.map(mapTaskFromApi));
        }
      } catch (error) {
        if (!cancelled) setTaskError(error.message);
      } finally {
        if (!cancelled) setTaskLoading(false);
      }
    }

    loadTasks();

    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  useEffect(() => {
    if (authStatus !== "authenticated") return undefined;

    let cancelled = false;

    async function loadProjects() {
      setProjectLoading(true);
      setProjectError("");

      try {
        const response = await projectApi.getProjects();

        const projectList = Array.isArray(response)
          ? response
          : response.results || [];

        if (!cancelled) {
          const mappedProjects = projectList.map(mapProjectFromApi);
          setProjects(mappedProjects);

          setSelectedProjectId((current) =>
            current && mappedProjects.some((project) => project.id === current)
              ? current
              : null,
          );
        }
      } catch (error) {
        if (!cancelled) setProjectError(error.message);
      } finally {
        if (!cancelled) setProjectLoading(false);
      }
    }

    loadProjects();

    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  useEffect(() => {
    if (authStatus !== "authenticated" || active !== "overview") {
      return undefined;
    }

    let cancelled = false;

    async function loadDashboardData() {
      setDashboardDataLoading(true);
      setDashboardDataError("");

      try {
        const [analyticsResult, documentsResult] = await Promise.allSettled([
          analyticsApi.getOverview(7),
          documentApi.getDocuments(),
        ]);

        if (cancelled) return;

        const errors = [];

        if (analyticsResult.status === "fulfilled") {
          setDashboardAnalytics(analyticsResult.value);
        } else {
          errors.push(
            analyticsResult.reason?.message ||
              "Unable to load productivity data.",
          );
        }

        if (documentsResult.status === "fulfilled") {
          const response = documentsResult.value;

          const documentList = Array.isArray(response)
            ? response
            : response.results || [];

          setDashboardDocuments(documentList);
        } else {
          errors.push(
            documentsResult.reason?.message ||
              "Unable to load documents.",
          );
        }

        setDashboardDataError(errors.join(" "));
      } finally {
        if (!cancelled) {
          setDashboardDataLoading(false);
        }
      }
    }

    loadDashboardData();

    return () => {
      cancelled = true;
    };
  }, [authStatus, active]);

  async function refreshProjects() {
    const response = await projectApi.getProjects();

    const projectList = Array.isArray(response)
      ? response
      : response.results || [];

    const mappedProjects = projectList.map(mapProjectFromApi);

    setProjects(mappedProjects);

    return mappedProjects;
  }

  async function toggleTask(taskId) {
    const selectedTask = tasks.find((task) => task.id === taskId);
    if (!selectedTask) return;

    const nextStatus = selectedTask.done ? "pending" : "completed";

    try {
      setTaskError("");

      const updatedTask = await taskApi.updateTask(taskId, {
        status: nextStatus,
      });

      setTasks((current) =>
        current.map((task) =>
          task.id === taskId ? mapTaskFromApi(updatedTask) : task,
        ),
      );

      if (selectedTask.projectId) await refreshProjects();
    } catch (error) {
      setTaskError(error.message);
    }
  }

  async function addTask(taskData) {
    setTaskSaving(true);
    setTaskError("");

    try {
      const createdTask = await taskApi.createTask({
        title: taskData.title,
        description: taskData.description,
        status: "pending",
        priority: taskData.priority,
        due_date: toApiDueDate(taskData.due),
      });

      setTasks((current) => [mapTaskFromApi(createdTask), ...current]);
      setModalOpen(false);

      return true;
    } catch (error) {
      setTaskError(error.message);
      return false;
    } finally {
      setTaskSaving(false);
    }
  }

  async function deleteTask(taskId) {
    const selectedTask = tasks.find((task) => task.id === taskId);
    if (!selectedTask) return;

    if (!window.confirm(`Delete “${selectedTask.title}”?`)) return;

    try {
      setTaskError("");

      await taskApi.deleteTask(taskId);

      setTasks((current) => current.filter((task) => task.id !== taskId));

      if (selectedTask.projectId) await refreshProjects();
    } catch (error) {
      setTaskError(error.message);
    }
  }

  async function saveProject(projectData) {
    setProjectSaving(true);
    setProjectError("");

    try {
      const savedProject = editingProject
        ? await projectApi.updateProject(editingProject.id, projectData)
        : await projectApi.createProject(projectData);

      const mappedProject = mapProjectFromApi(savedProject);

      setProjects((current) => {
        const exists = current.some(
          (project) => project.id === mappedProject.id,
        );

        return exists
          ? current.map((project) =>
              project.id === mappedProject.id ? mappedProject : project,
            )
          : [mappedProject, ...current];
      });

      if (!editingProject) setSelectedProjectId(mappedProject.id);

      setProjectModalOpen(false);
      setEditingProject(null);

      return true;
    } catch (error) {
      setProjectError(error.message);
      return false;
    } finally {
      setProjectSaving(false);
    }
  }

  async function deleteProject(project) {
    if (
      !window.confirm(
        `Delete project “${project.name}”? Its tasks will remain in your account but become unassigned.`,
      )
    ) {
      return;
    }

    try {
      setProjectError("");

      await projectApi.deleteProject(project.id);

      setProjects((current) =>
        current.filter((item) => item.id !== project.id),
      );

      setSelectedProjectId(null);

      const response = await taskApi.getTasks();

      const taskList = Array.isArray(response)
        ? response
        : response.results || [];

      setTasks(taskList.map(mapTaskFromApi));
    } catch (error) {
      setProjectError(error.message);
    }
  }

  async function assignTaskToProject(taskId, projectId) {
    try {
      setProjectError("");

      const updatedTask = await taskApi.updateTask(taskId, {
        project: projectId,
      });

      setTasks((current) =>
        current.map((task) =>
          task.id === taskId ? mapTaskFromApi(updatedTask) : task,
        ),
      );

      await refreshProjects();
    } catch (error) {
      setProjectError(error.message);
    }
  }

  function openCreateProject() {
    setEditingProject(null);
    setProjectError("");
    setProjectModalOpen(true);
  }

  function openEditProject(project) {
    setEditingProject(project);
    setProjectError("");
    setProjectModalOpen(true);
  }

  function navigate(section) {
    setActive(section);
    setNotificationsOpen(false);
  }

  function toggleNotifications() {
    const willOpen = !notificationsOpen;

    setNotificationsOpen(willOpen);

    if (willOpen) {
      loadNotifications();
      refreshUnreadCount();
    }
  }

  async function handleLogin(credentials) {
    setAuthLoading(true);
    setAuthError("");

    try {
      const result = await authApi.login(credentials);

      setCurrentUser(result.user);
      setAuthStatus("authenticated");
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegister(userData) {
    setAuthLoading(true);
    setAuthError("");

    try {
      const result = await authApi.register(userData);

      setCurrentUser(result.user);
      setAuthStatus("authenticated");
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setCurrentUser(null);
      setAuthStatus("unauthenticated");
      setActive("overview");
      setSearch("");

      setTasks([]);
      setTaskError("");

      setProjects([]);
      setSelectedProjectId(null);
      setProjectError("");

      // Clear dashboard data from the previous account.
      setDashboardDocuments([]);
      setDashboardAnalytics(null);
      setDashboardDataError("");
      setDashboardDataLoading(false);
    }
  }

  const activeLabel =
    [
      ...navigation.flatMap((group) => group.items),
      { id: "settings", label: "Settings" },
      { id: "help", label: "Help & support" },
    ].find((item) => item.id === active)?.label || "Overview";

  if (authStatus === "loading") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "sans-serif",
          color: "#7358df",
        }}
      >
        Loading your FlowSpace workspace...
      </div>
    );
  }

  if (authStatus !== "authenticated") {
    return (
      <AuthPage
        onLogin={handleLogin}
        onRegister={handleRegister}
        loading={authLoading}
        error={authError}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        active={active}
        onNavigate={navigate}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={currentUser}
        onLogout={handleLogout}
      />

      <div className="app-main">
        <Topbar
          search={search}
          setSearch={setSearch}
          onMenu={() => setMobileOpen(true)}
          onNotifications={toggleNotifications}
          notificationsOpen={notificationsOpen}
          activeLabel={activeLabel}
          user={currentUser}
          notifications={notifications}
          unreadCount={unreadCount}
          notificationLoading={notificationLoading}
          notificationError={notificationError}
          onMarkNotificationRead={markNotificationRead}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onDeleteNotification={deleteNotification}
        />

        <main className="page-content">
          {active === "overview" ? (
            <Dashboard
              tasks={tasks}
              onToggleTask={toggleTask}
              onDeleteTask={deleteTask}
              onAddTask={() => setModalOpen(true)}
              search={search}
              onNavigate={navigate}
              onShowAllTasks={() => navigate("tasks")}
              taskLoading={taskLoading}
              taskError={taskError}
              projects={projects}
              projectsLoading={projectLoading}
              dashboardAnalytics={dashboardAnalytics}
              dashboardDocuments={dashboardDocuments}
              dashboardDataLoading={dashboardDataLoading}
              dashboardDataError={dashboardDataError}
              onSelectProject={setSelectedProjectId}
            />
          ) : active === "tasks" ? (
            <TasksPage
              tasks={tasks}
              onToggleTask={toggleTask}
              onDeleteTask={deleteTask}
              onAddTask={() => setModalOpen(true)}
              search={search}
              taskLoading={taskLoading}
              taskError={taskError}
            />
          ) : active === "projects" ? (
            <ProjectsPage
              projects={projects}
              tasks={tasks}
              selectedProject={
                projects.find((project) => project.id === selectedProjectId) ||
                null
              }
              loading={projectLoading}
              error={projectError}
              onSelectProject={setSelectedProjectId}
              onBack={() => setSelectedProjectId(null)}
              onCreate={openCreateProject}
              onEdit={openEditProject}
              onDelete={deleteProject}
              onAssignTask={assignTaskToProject}
              onToggleTask={toggleTask}
              onDeleteTask={deleteTask}
            />
          ) : active === "calendar" ? (
            <CalendarPage />
          ) : active === "documents" ? (
            <DocumentsPage />
          ) : active === "focus" ? (
            <FocusPage />
          ) : active === "goals" ? (
            <GoalsPage />
          ) : active === "analytics" ? (
            <AnalyticsPage />
          ) : active === "settings" ? (
            <SettingsPage
              user={currentUser}
              onProfileUpdated={setCurrentUser}
            />
          ) : (
            <PlaceholderPage active={active} />
          )}
        </main>
      </div>

      {modalOpen && (
        <AddTaskModal
          onClose={() => setModalOpen(false)}
          onAdd={addTask}
          saving={taskSaving}
          error={taskError}
        />
      )}

      {projectModalOpen && (
        <ProjectModal
          project={editingProject}
          onClose={() => {
            setProjectModalOpen(false);
            setEditingProject(null);
          }}
          onSave={saveProject}
          saving={projectSaving}
          error={projectError}
        />
      )}

      <span className="sr-only" aria-live="polite">
        Current section: {activeLabel}
      </span>
    </div>
  );
}