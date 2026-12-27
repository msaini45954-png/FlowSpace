import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  FolderKanban,
  ListTodo,
  RefreshCw,
  X,
} from "lucide-react";

import { taskApi, projectApi, documentApi } from "../lib/api";
import "./CalendarPage.css";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const FILTERS = [
  { id: "all", label: "All events" },
  { id: "task", label: "Tasks" },
  { id: "project", label: "Projects" },
  { id: "document", label: "Documents" },
];

function unwrapList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.results)) return response.results;
  return [];
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Parse YYYY-MM-DD as a local calendar date to avoid UTC date shifts.
function parseDateOnly(value) {
  if (typeof value !== "string") return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, year, month, day] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));

  // Reject invalid dates such as 2027-02-31, which JS normalizes automatically.
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== Number(year) ||
    parsed.getMonth() !== Number(month) - 1 ||
    parsed.getDate() !== Number(day)
  ) {
    return null;
  }

  return parsed;
}

function buildEvents(tasks, projects, documents) {
  const taskEvents = tasks.map((task) => {
    if (!task.due_date) return null;

    const date = new Date(task.due_date);
    if (Number.isNaN(date.getTime())) return null;

    return {
      id: `task-${task.id}`,
      sourceId: task.id,
      type: "task",
      title: task.title,
      date,
      dateKey: dateKey(date),
      timeLabel: date.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      }),
      status: task.status || "pending",
      priority: task.priority || "medium",
      projectName: task.project_name || "",
      allDay: false,
      source: task,
    };
  });

  const projectEvents = projects.map((project) => {
    const date = parseDateOnly(project.due_date);
    if (!date) return null;

    return {
      id: `project-${project.id}`,
      sourceId: project.id,
      type: "project",
      title: project.name,
      date,
      dateKey: dateKey(date),
      timeLabel: "All day",
      status: "deadline",
      allDay: true,
      source: project,
    };
  });

  const documentEvents = documents.map((document) => {
    const date = parseDateOnly(document.expiry_date);
    if (!date) return null;

    return {
      id: `document-${document.id}`,
      sourceId: document.id,
      type: "document",
      title: document.title,
      date,
      dateKey: dateKey(date),
      timeLabel: "All day",
      status: "expiry",
      allDay: true,
      source: document,
    };
  });

  return [...taskEvents, ...projectEvents, ...documentEvents]
    .filter(Boolean)
    .sort((first, second) => first.date - second.date);
}

function buildCalendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth(),
    firstDay.getDate() - mondayOffset,
  );

  return Array.from({ length: 42 }, (_, index) =>
    new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    ),
  );
}

function formatMonth(date) {
  return date.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function formatSelectedDate(date) {
  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatDateOnlyValue(value) {
  if (!value) return "Not set";

  const date = parseDateOnly(value);
  if (!date) return "Not set";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatDateTimeValue(value) {
  if (!value) return "Not set";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatLabel(value) {
  if (!value) return "Not set";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function CalendarEventIcon({ type, size = 15 }) {
  if (type === "project") return <FolderKanban size={size} />;
  if (type === "document") return <FileText size={size} />;
  return <ListTodo size={size} />;
}

function CalendarEventDetails({ event, onClose }) {
  const source = event.source || {};

  useEffect(() => {
    function handleKeyDown(keyboardEvent) {
      if (keyboardEvent.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function renderDetails() {
    if (event.type === "task") {
      return (
        <>
          <div className="calendar-detail-row">
            <span>Status</span>
            <strong>{formatLabel(source.status)}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Priority</span>
            <strong>{formatLabel(source.priority)}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Project</span>
            <strong>{source.project_name || "Unassigned"}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Deadline</span>
            <strong>{formatDateTimeValue(source.due_date)}</strong>
          </div>
        </>
      );
    }

    if (event.type === "project") {
      return (
        <>
          <div className="calendar-detail-row">
            <span>Category</span>
            <strong>{formatLabel(source.category)}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Target date</span>
            <strong>{formatDateOnlyValue(source.due_date)}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Total tasks</span>
            <strong>{source.task_count ?? 0}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Completed tasks</span>
            <strong>{source.completed_task_count ?? 0}</strong>
          </div>
          <div className="calendar-detail-row">
            <span>Progress</span>
            <strong>{source.progress ?? 0}%</strong>
          </div>
        </>
      );
    }

    return (
      <>
        <div className="calendar-detail-row">
          <span>Category</span>
          <strong>{formatLabel(source.category)}</strong>
        </div>
        <div className="calendar-detail-row">
          <span>Issue date</span>
          <strong>{formatDateOnlyValue(source.issue_date)}</strong>
        </div>
        <div className="calendar-detail-row">
          <span>Expiry date</span>
          <strong>{formatDateOnlyValue(source.expiry_date)}</strong>
        </div>
        <div className="calendar-detail-row">
          <span>Original filename</span>
          <strong>{source.original_filename || "Not available"}</strong>
        </div>
      </>
    );
  }

  return (
    <div
      className="calendar-modal-backdrop"
      role="presentation"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) onClose();
      }}
    >
      <section
        className="calendar-event-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-event-modal-title"
      >
        <div className="calendar-modal-header">
          <div>
            <span className="eyebrow">
              {formatLabel(event.type)} DETAILS
            </span>
            <h2 id="calendar-event-modal-title">{event.title}</h2>
          </div>

          <button
            type="button"
            className="calendar-modal-close"
            onClick={onClose}
            aria-label="Close event details"
          >
            <X size={19} />
          </button>
        </div>

        <div className="calendar-event-details">
          {renderDetails()}

          <div className="calendar-detail-description">
            <span>Description</span>
            <p>{source.description || "No description added."}</p>
          </div>
        </div>

        <div className="calendar-modal-footer">
          <button type="button" className="button-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </section>
    </div>
  );
}

function CalendarPage() {
  const today = new Date();

  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
  );
  const [activeFilter, setActiveFilter] = useState("all");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);

  const closeEventDetails = useCallback(() => {
    setSelectedEvent(null);
  }, []);

  // Load tasks, projects and documents from their existing authenticated APIs.
  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [taskResponse, projectResponse, documentResponse] = await Promise.all([
        taskApi.getTasks(),
        projectApi.getProjects(),
        documentApi.getDocuments(),
      ]);

      setEvents(
        buildEvents(
          unwrapList(taskResponse),
          unwrapList(projectResponse),
          unwrapList(documentResponse),
        ),
      );
    } catch (loadError) {
      setError(
        loadError?.message ||
          "Unable to load calendar events. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCalendarData();
  }, [loadCalendarData]);

  const filteredEvents = useMemo(() => {
    if (activeFilter === "all") return events;
    return events.filter((event) => event.type === activeFilter);
  }, [events, activeFilter]);

  const eventMap = useMemo(() => {
    return filteredEvents.reduce((map, event) => {
      if (!map[event.dateKey]) map[event.dateKey] = [];
      map[event.dateKey].push(event);
      return map;
    }, {});
  }, [filteredEvents]);

  const calendarDays = useMemo(
    () => buildCalendarDays(visibleMonth),
    [visibleMonth],
  );

  const monthEvents = useMemo(
    () =>
      filteredEvents.filter(
        (event) =>
          event.date.getFullYear() === visibleMonth.getFullYear() &&
          event.date.getMonth() === visibleMonth.getMonth(),
      ),
    [filteredEvents, visibleMonth],
  );

  const selectedDayEvents = eventMap[dateKey(selectedDate)] || [];

  const monthCounts = useMemo(
    () => ({
      task: monthEvents.filter((event) => event.type === "task").length,
      project: monthEvents.filter((event) => event.type === "project").length,
      document: monthEvents.filter((event) => event.type === "document").length,
    }),
    [monthEvents],
  );

  function changeMonth(offset) {
    const nextMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + offset,
      1,
    );
    setVisibleMonth(nextMonth);
    setSelectedDate(nextMonth);
  }

  function goToToday() {
    const currentDate = new Date();
    const todayDate = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      currentDate.getDate(),
    );

    setVisibleMonth(
      new Date(todayDate.getFullYear(), todayDate.getMonth(), 1),
    );
    setSelectedDate(todayDate);
  }

  function selectCalendarDay(day) {
    const selected = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    setSelectedDate(selected);
    setVisibleMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
  }

  return (
    <section className="calendar-page">
      <div className="page-heading-row calendar-page-heading">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h1>Calendar</h1>
          <p>
            All your tasks, project deadlines and document expiry dates in one view.
          </p>
        </div>
        <button
          type="button"
          className="button-secondary calendar-today-button"
          onClick={goToToday}
        >
          <CalendarDays size={15} /> Today
        </button>
      </div>

      <div className="calendar-toolbar">
        <div className="calendar-month-navigation">
          <button
            type="button"
            className="calendar-nav-button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={19} />
          </button>
          <h2>{formatMonth(visibleMonth)}</h2>
          <button
            type="button"
            className="calendar-nav-button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight size={19} />
          </button>
        </div>

        <div className="calendar-filters" aria-label="Filter calendar events">
          {FILTERS.map((filter) => (
            <button
              type="button"
              key={filter.id}
              className={`calendar-filter ${
                activeFilter === filter.id ? "calendar-filter-active" : ""
              }`}
              onClick={() => setActiveFilter(filter.id)}
              aria-pressed={activeFilter === filter.id}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div className="calendar-summary" aria-label="Events this month">
        <div className="calendar-summary-item">
          <span className="calendar-summary-dot task-dot" />
          <span>Tasks</span>
          <strong>{monthCounts.task}</strong>
        </div>
        <div className="calendar-summary-item">
          <span className="calendar-summary-dot project-dot" />
          <span>Projects</span>
          <strong>{monthCounts.project}</strong>
        </div>
        <div className="calendar-summary-item">
          <span className="calendar-summary-dot document-dot" />
          <span>Documents</span>
          <strong>{monthCounts.document}</strong>
        </div>
        <div className="calendar-summary-total">
          {monthEvents.length} event{monthEvents.length === 1 ? "" : "s"} this month
        </div>
      </div>

      {error && (
        <div className="calendar-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={loadCalendarData}>
            <RefreshCw size={14} /> Try again
          </button>
        </div>
      )}

      <div className="calendar-layout">
        <section className="calendar-month-card" aria-label="Monthly calendar">
          <div className="calendar-weekdays">
            {WEEK_DAYS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarDays.map((day) => {
              const key = dateKey(day);
              const dayEvents = eventMap[key] || [];
              const isCurrentMonth =
                day.getMonth() === visibleMonth.getMonth() &&
                day.getFullYear() === visibleMonth.getFullYear();
              const isToday = key === dateKey(new Date());
              const isSelected = key === dateKey(selectedDate);

              return (
                <button
                  type="button"
                  key={key}
                  className={[
                    "calendar-day",
                    !isCurrentMonth ? "calendar-day-outside" : "",
                    isToday ? "calendar-day-today" : "",
                    isSelected ? "calendar-day-selected" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => selectCalendarDay(day)}
                  aria-label={`${formatSelectedDate(day)}, ${dayEvents.length} events`}
                  aria-pressed={isSelected}
                >
                  <span className="calendar-day-number">{day.getDate()}</span>
                  <span className="calendar-day-events">
                    {dayEvents.slice(0, 2).map((event) => (
                      <span
                        key={event.id}
                        className={`calendar-event-chip calendar-event-${event.type} ${
                          event.status === "completed"
                            ? "calendar-event-completed"
                            : ""
                        }`}
                        title={`${event.title} · ${
                          event.type === "task"
                            ? event.timeLabel
                            : event.type === "project"
                              ? "Project deadline"
                              : "Document expiry"
                        }`}
                      >
                        <span className="calendar-event-chip-dot" />
                        <span className="calendar-event-chip-title">
                          {event.title}
                        </span>
                      </span>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="calendar-more-events">
                        +{dayEvents.length - 2} more
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {loading && (
            <div className="calendar-loading" role="status">
              <RefreshCw size={15} className="calendar-spin" />
              Loading your calendar...
            </div>
          )}
        </section>

        <aside className="calendar-agenda-card">
          <div className="calendar-agenda-heading">
            <div>
              <span className="eyebrow">YOUR SCHEDULE</span>
              <h3>{formatSelectedDate(selectedDate)}</h3>
            </div>
            <span className="calendar-agenda-count">
              {selectedDayEvents.length}
            </span>
          </div>

          {selectedDayEvents.length > 0 ? (
            <div className="calendar-agenda-list">
              {selectedDayEvents.map((event) => (
                <button
                  type="button"
                  className={`calendar-agenda-event calendar-agenda-${event.type} ${
                    event.status === "completed"
                      ? "calendar-agenda-completed"
                      : ""
                  }`}
                  key={event.id}
                  onClick={() => setSelectedEvent(event)}
                  aria-label={`View details for ${event.title}`}
                >
                  <span className="calendar-agenda-icon">
                    <CalendarEventIcon type={event.type} size={16} />
                  </span>
                  <span className="calendar-agenda-copy">
                    <strong>{event.title}</strong>
                    <span>
                      {event.type === "task"
                        ? "Task deadline"
                        : event.type === "project"
                          ? "Project deadline"
                          : "Document expiry"}
                    </span>
                    {event.type === "task" && event.projectName && (
                      <small>{event.projectName}</small>
                    )}
                  </span>
                  <span className="calendar-agenda-time">
                    {event.allDay ? (
                      <span>All day</span>
                    ) : (
                      <>
                        <Clock3 size={12} />
                        <span>{event.timeLabel}</span>
                      </>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="calendar-agenda-empty">
              <CalendarDays size={25} />
              <strong>No events scheduled</strong>
              <span>This day is clear. Enjoy the extra space.</span>
            </div>
          )}

          <div className="calendar-agenda-footer">
            {loading
              ? "Refreshing events…"
              : "Synced from your FlowSpace workspace"}
          </div>
        </aside>
      </div>

      {!loading && !error && events.length === 0 && (
        <div className="calendar-empty-hint">
          No dated tasks, project deadlines or document expiry dates yet. Add dates
          to your existing items and they will appear here.
        </div>
      )}

      {selectedEvent && (
        <CalendarEventDetails
          event={selectedEvent}
          onClose={closeEventDetails}
        />
      )}
    </section>
  );
}

export default CalendarPage;
