import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Target,
  Timer,
  XCircle,
} from "lucide-react";

import { focusApi, taskApi } from "../lib/api";
import "./FocusPage.css";

const SESSION_TYPES = {
  focus: {
    label: "Focus",
    duration: 25,
    icon: Target,
  },
  short_break: {
    label: "Short break",
    duration: 5,
    icon: Coffee,
  },
  long_break: {
    label: "Long break",
    duration: 15,
    icon: Coffee,
  },
};

function getElapsedSeconds(session, currentTime) {
  let elapsed = Number(session.elapsed_seconds || 0);

  if (session.status === "running" && session.last_resumed_at) {
    const resumedAt = new Date(session.last_resumed_at).getTime();

    if (!Number.isNaN(resumedAt)) {
      elapsed += Math.max(
        0,
        Math.floor((currentTime - resumedAt) / 1000),
      );
    }
  }

  return elapsed;
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, totalSeconds);

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return [
      String(hours).padStart(2, "0"),
      String(minutes).padStart(2, "0"),
      String(remainingSeconds).padStart(2, "0"),
    ].join(":");
  }

  return [
    String(minutes).padStart(2, "0"),
    String(remainingSeconds).padStart(2, "0"),
  ].join(":");
}

function formatDate(dateString) {
  if (!dateString) return "Unknown date";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dateString));
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  if (minutes === 0) {
    return `${remaining}s`;
  }

  return remaining > 0
    ? `${minutes}m ${remaining}s`
    : `${minutes}m`;
}

function playAlertTone(context) {
  if (!context || context.state !== "running") return false;

  const notes = [660, 880, 990, 880];
  const startTime = context.currentTime + 0.03;

  notes.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const noteStart = startTime + index * 0.24;
    const noteEnd = noteStart + 0.34;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, noteStart);

    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.32, noteStart + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteEnd + 0.02);
  });

  return true;
}

function isToday(dateString) {
  const date = new Date(dateString);
  const today = new Date();

  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function FocusPage() {
  const [tasks, setTasks] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);

  const [sessionType, setSessionType] = useState("focus");
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [selectedTaskId, setSelectedTaskId] = useState("");

  const [historyFilter, setHistoryFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [notificationPermission, setNotificationPermission] = useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }

    return window.Notification.permission;
  });
  const [soundReady, setSoundReady] = useState(false);
  const [completionAlert, setCompletionAlert] = useState(null);

  const completionInProgress = useRef(false);
  const audioContextRef = useRef(null);
  const notifiedSessionIdsRef = useRef(new Set());

  const playCompletionSound = useCallback(() => {
    const context = audioContextRef.current;
    if (!soundReady || !context || context.state === "closed") return;

    if (context.state === "suspended") {
      context.resume()
        .then(() => playAlertTone(context))
        .catch((err) => {
          console.warn("Unable to resume focus alert sound:", err);
        });
      return;
    }

    playAlertTone(context);
  }, [soundReady]);

  async function enableAlerts() {
    setError("");

    let audioEnabled = false;
    let permission = notificationPermission;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (AudioContextClass) {
      try {
        let context = audioContextRef.current;

        if (!context || context.state === "closed") {
          context = new AudioContextClass();
          audioContextRef.current = context;
        }

        if (context.state === "suspended") {
          await context.resume();
        }

        audioEnabled = context.state === "running";
        setSoundReady(audioEnabled);

        // Play a short test chime while this action still has user activation.
        if (audioEnabled) {
          playAlertTone(context);
        }
      } catch (err) {
        console.warn("Unable to enable focus alert sound:", err);
        setSoundReady(false);
      }
    } else {
      setSoundReady(false);
    }

    if ("Notification" in window) {
      try {
        permission = window.Notification.permission;

        if (permission === "default") {
          permission = await window.Notification.requestPermission();
        }

        setNotificationPermission(permission);

        if (permission === "granted") {
          const welcomeNotification = new window.Notification(
            "FlowSpace alerts enabled",
            {
              body: "You will be notified when a focus or break session finishes.",
              icon: "/icon.svg",
              tag: "flowspace-alerts-enabled",
            },
          );

          welcomeNotification.onclick = () => {
            window.focus();
            welcomeNotification.close();
          };
        }
      } catch (err) {
        console.warn("Unable to enable browser notifications:", err);
        permission = "denied";
        setNotificationPermission(permission);
      }
    } else {
      permission = "unsupported";
      setNotificationPermission(permission);
    }

    if (!audioEnabled && permission !== "granted") {
      setError(
        "Alerts could not be enabled. Check browser notification permissions and audio support.",
      );
    } else if (permission === "denied") {
      setError(
        "Browser notifications are blocked. Sound alerts may still work; allow notifications in your browser settings.",
      );
    } else if (!audioEnabled) {
      setError(
        "Browser notifications are enabled, but sound alerts are unavailable in this browser.",
      );
    }
  }

  async function testSound() {
    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        setError("Sound alerts are not supported in this browser.");
        return;
      }

      let context = audioContextRef.current;
      if (!context || context.state === "closed") {
        context = new AudioContextClass();
        audioContextRef.current = context;
      }

      if (context.state === "suspended") {
        await context.resume();
      }

      if (context.state !== "running") {
        setSoundReady(false);
        setError("Audio is blocked by the browser. Check the site sound settings and try Enable alerts again.");
        return;
      }

      setSoundReady(true);
      playAlertTone(context);
      setError("");
    } catch (err) {
      setSoundReady(false);
      setError(err.message || "Unable to play the test sound.");
    }
  }

  const notifySessionFinished = useCallback(
    (session) => {
      if (!session?.id || notifiedSessionIdsRef.current.has(session.id)) {
        return;
      }

      notifiedSessionIdsRef.current.add(session.id);

      const sessionLabel =
        SESSION_TYPES[session.session_type]?.label || "Session";
      const isFocus = session.session_type === "focus";
      const title = isFocus
        ? "Focus session completed!"
        : `${sessionLabel} is over!`;
      const body = isFocus
        ? "Great work! Time to take a break."
        : "Your break is over. Ready to focus again?";

      // Always show an in-app alert, even when browser notifications are blocked.
      setCompletionAlert({ id: session.id, title, body });
      playCompletionSound();

      if (
        notificationPermission !== "granted" ||
        !("Notification" in window)
      ) {
        return;
      }

      try {
        const notification = new window.Notification(title, {
          body,
          icon: "/icon.svg",
          tag: `flowspace-session-${session.id}`,
          renotify: true,
        });

        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      } catch (err) {
        console.warn("Unable to show focus completion notification:", err);
      }
    },
    [notificationPermission, playCompletionSound],
  );

  // Load tasks and previous focus sessions.
  useEffect(() => {
    let mounted = true;

    async function loadData() {
      try {
        setLoading(true);
        setError("");

        const [sessionData, taskData] = await Promise.all([
          focusApi.getSessions(),
          taskApi.getTasks(),
        ]);

        if (!mounted) return;

        const sessionList = Array.isArray(sessionData)
          ? sessionData
          : sessionData.results || [];

        setSessions(sessionList);
        setTasks(Array.isArray(taskData) ? taskData : []);

        // Restore an unfinished session after a page reload.
        const active = sessionList.find((session) =>
          ["running", "paused"].includes(session.status),
        );

        if (active) {
          setActiveSession(active);
          setSessionType(active.session_type);

          setDurationMinutes(
            Math.max(
              1,
              Math.round(active.planned_duration_seconds / 60),
            ),
          );

          setSelectedTaskId(active.task ? String(active.task) : "");
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || "Unable to load focus sessions.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      mounted = false;
    };
  }, []);

  // Keep the display synchronized while running, including after
  // the browser tab becomes visible again or the computer wakes from sleep.
  useEffect(() => {
    if (activeSession?.status !== "running") {
      return;
    }

    const updateClock = () => setCurrentTime(Date.now());
    const interval = window.setInterval(updateClock, 1000);

    window.addEventListener("focus", updateClock);
    document.addEventListener("visibilitychange", updateClock);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", updateClock);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [activeSession?.id, activeSession?.status]);

  const elapsedSeconds = activeSession
    ? getElapsedSeconds(activeSession, currentTime)
    : 0;

  const remainingSeconds = activeSession
    ? Math.max(
        0,
        activeSession.planned_duration_seconds - elapsedSeconds,
      )
    : durationMinutes * 60;

  const progress = activeSession
    ? Math.min(
        100,
        (elapsedSeconds / activeSession.planned_duration_seconds) * 100,
      )
    : 0;

  // Schedule a wake-up close to the session deadline. The visibility and
  // focus listeners above also re-check the deadline after tab/app switching.
  useEffect(() => {
    if (activeSession?.status !== "running" || !activeSession.last_resumed_at) {
      return;
    }

    const resumedAt = new Date(activeSession.last_resumed_at).getTime();
    if (Number.isNaN(resumedAt)) return;

    const remainingAtResume = Math.max(
      0,
      activeSession.planned_duration_seconds -
        Number(activeSession.elapsed_seconds || 0),
    );
    const deadline = resumedAt + remainingAtResume * 1000;
    const timeout = window.setTimeout(
      () => setCurrentTime(Date.now()),
      Math.max(0, deadline - Date.now()) + 50,
    );

    return () => window.clearTimeout(timeout);
  }, [
    activeSession?.id,
    activeSession?.status,
    activeSession?.last_resumed_at,
    activeSession?.planned_duration_seconds,
    activeSession?.elapsed_seconds,
  ]);

  // Update an existing session in the history list.
  function syncSession(updatedSession) {
    setSessions((previous) => {
      const updated = [
        updatedSession,
        ...previous.filter(
          (session) => session.id !== updatedSession.id,
        ),
      ];

      return updated.sort(
        (a, b) =>
          new Date(b.started_at) - new Date(a.started_at),
      );
    });

    if (
      ["running", "paused"].includes(updatedSession.status)
    ) {
      setActiveSession(updatedSession);
    } else {
      setActiveSession(null);
    }
  }

  // Automatically complete the session when the timer reaches zero.
  useEffect(() => {
    if (
      !activeSession ||
      activeSession.status !== "running" ||
      remainingSeconds > 0 ||
      completionInProgress.current
    ) {
      return;
    }

    completionInProgress.current = true;

    async function finishSession() {
      try {
        const updated = await focusApi.completeSession(
          activeSession.id,
        );

        notifySessionFinished(updated);
        syncSession(updated);
      } catch (err) {
        completionInProgress.current = false;
        setError(
          err.message || "Unable to complete the focus session.",
        );
      }
    }

    finishSession();
  }, [activeSession, remainingSeconds, notifySessionFinished]);

  async function startSession() {
    if (activeSession || saving) return;

    try {
      setSaving(true);
      setError("");
      completionInProgress.current = false;

      const sessionData = await focusApi.startSession({
        session_type: sessionType,
        planned_duration_seconds: Number(durationMinutes) * 60,
        task: selectedTaskId ? Number(selectedTaskId) : null,
      });

      syncSession(sessionData);
      setCurrentTime(Date.now());
    } catch (err) {
      setError(err.message || "Unable to start the session.");
    } finally {
      setSaving(false);
    }
  }

  async function performAction(action) {
    if (!activeSession || saving) return;

    try {
      setSaving(true);
      setError("");

      let updated;

      if (action === "pause") {
        updated = await focusApi.pauseSession(activeSession.id);
      } else if (action === "resume") {
        updated = await focusApi.resumeSession(activeSession.id);
      } else if (action === "complete") {
        completionInProgress.current = true;
        updated = await focusApi.completeSession(activeSession.id);
        notifySessionFinished(updated);
      } else if (action === "cancel") {
        completionInProgress.current = true;
        updated = await focusApi.cancelSession(activeSession.id);
      }

      syncSession(updated);
      setCurrentTime(Date.now());
    } catch (err) {
      setError(err.message || "Unable to update the session.");
      completionInProgress.current = false;
    } finally {
      setSaving(false);
    }
  }

  function selectSessionType(type) {
    if (activeSession) return;

    setSessionType(type);
    setDurationMinutes(SESSION_TYPES[type].duration);
  }

  const todaySessions = useMemo(
    () =>
      sessions.filter(
        (session) =>
          session.session_type === "focus" &&
          session.status === "completed" &&
          isToday(session.started_at),
      ),
    [sessions],
  );

  const todayFocusSeconds = todaySessions.reduce(
    (total, session) => total + session.elapsed_seconds,
    0,
  );

  const filteredSessions = useMemo(() => {
    if (historyFilter === "focus") {
      return sessions.filter(
        (session) => session.session_type === "focus",
      );
    }

    if (historyFilter === "breaks") {
      return sessions.filter(
        (session) => session.session_type !== "focus",
      );
    }

    return sessions;
  }, [sessions, historyFilter]);

  const currentTask = activeSession
    ? tasks.find((task) => task.id === activeSession.task)
    : null;

  if (loading) {
    return (
      <div className="focus-loading">
        <Timer size={26} />
        <p>Loading your focus workspace...</p>
      </div>
    );
  }

  const ActiveIcon = activeSession
    ? SESSION_TYPES[activeSession.session_type]?.icon || Timer
    : SESSION_TYPES[sessionType].icon;

  return (
    <div className="focus-workspace">

      <div className="focus-page-heading">
        <div>
          <span className="eyebrow">PERSONAL GROWTH</span>
          <h1>Focus sessions</h1>
          <p>
            Create space for deep work, one session at a time.
          </p>
        </div>

        <div className="focus-heading-actions">
          <div className="focus-heading-badge">
            <Activity size={16} />
            Build your focus habit
          </div>

          <button
            type="button"
            className="focus-test-sound"
            onClick={testSound}
            title="Play a test sound"
          >
            Test sound
          </button>

          <button
            type="button"
            className={`focus-enable-alerts ${
              notificationPermission === "granted" && soundReady
                ? "enabled"
                : ""
            }`}
            onClick={enableAlerts}
            title="Enable browser notifications and sound alerts"
          >
            <BellRing size={15} />
            {notificationPermission === "granted" && soundReady
              ? "Alerts enabled"
              : "Enable alerts"}
          </button>
        </div>
      </div>

      {error && (
        <div className="focus-error" role="alert">
          <XCircle size={17} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      {completionAlert && (
        <div className="focus-completion-alert" role="status" aria-live="polite">
          <BellRing size={19} />
          <div>
            <strong>{completionAlert.title}</strong>
            <p>{completionAlert.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setCompletionAlert(null)}
            aria-label="Dismiss completion alert"
          >
            ×
          </button>
        </div>
      )}

      <div className="focus-stats-grid">

        <div className="focus-stat-card">
          <div className="focus-stat-icon focus-stat-violet">
            <Clock3 size={18} />
          </div>
          <div>
            <span>Today's focus time</span>
            <strong>{formatDuration(todayFocusSeconds)}</strong>
          </div>
        </div>

        <div className="focus-stat-card">
          <div className="focus-stat-icon focus-stat-green">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span>Sessions completed today</span>
            <strong>{todaySessions.length}</strong>
          </div>
        </div>

        <div className="focus-stat-card">
          <div className="focus-stat-icon focus-stat-blue">
            <CalendarDays size={18} />
          </div>
          <div>
            <span>Total sessions</span>
            <strong>{sessions.length}</strong>
          </div>
        </div>

      </div>

      <div className="focus-main-grid">

        <section className="focus-timer-card">

          <div className="focus-card-heading">
            <div>
              <span className="eyebrow">YOUR TIMER</span>
              <h2>
                {activeSession
                  ? SESSION_TYPES[activeSession.session_type]?.label
                  : "Ready to focus?"}
              </h2>
            </div>

            {activeSession && (
              <span className={`focus-status-pill ${activeSession.status}`}>
                <span />
                {activeSession.status === "running"
                  ? "Running"
                  : "Paused"}
              </span>
            )}
          </div>

          <div className="focus-type-tabs">
            {Object.entries(SESSION_TYPES).map(([key, item]) => {
              const Icon = item.icon;

              return (
                <button
                  key={key}
                  className={sessionType === key ? "active" : ""}
                  onClick={() => selectSessionType(key)}
                  disabled={Boolean(activeSession) || saving}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div
            className={`focus-timer-ring ${sessionType}`}
            style={{
              "--focus-progress": `${progress}%`,
            }}
          >
            <div className="focus-timer-ring-inner">
              <ActiveIcon size={23} />

              <strong>
                {formatTime(remainingSeconds)}
              </strong>

              <span>
                {activeSession
                  ? activeSession.status === "paused"
                    ? "PAUSED"
                    : "TIME REMAINING"
                  : "READY"}
              </span>
            </div>
          </div>

          <div className="focus-timer-caption">
            {activeSession
              ? currentTask?.title ||
                (activeSession.task
                  ? "Linked task"
                  : "Personal focus session")
              : "Stay present. Do one thing at a time."}
          </div>

          <div className="focus-timer-controls">

            {!activeSession ? (
              <button
                className="focus-primary-button"
                onClick={startSession}
                disabled={saving}
              >
                <Play size={17} fill="currentColor" />
                {saving ? "Starting..." : "Start focus"}
              </button>
            ) : (
              <>
                {activeSession.status === "running" ? (
                  <button
                    className="focus-primary-button"
                    onClick={() => performAction("pause")}
                    disabled={saving}
                  >
                    <Pause size={17} fill="currentColor" />
                    Pause
                  </button>
                ) : (
                  <button
                    className="focus-primary-button"
                    onClick={() => performAction("resume")}
                    disabled={saving}
                  >
                    <Play size={17} fill="currentColor" />
                    Resume
                  </button>
                )}

                <button
                  className="focus-secondary-button"
                  onClick={() => performAction("complete")}
                  disabled={saving}
                >
                  <CheckCircle2 size={16} />
                  Complete
                </button>

                <button
                  className="focus-icon-button"
                  onClick={() => performAction("cancel")}
                  disabled={saving}
                  title="Cancel session"
                  aria-label="Cancel session"
                >
                  <RotateCcw size={17} />
                </button>
              </>
            )}

          </div>

          <p className="focus-timer-footnote">
            {activeSession
              ? "Your session progress is saved automatically."
              : "Your completed sessions will appear in your history."}
          </p>

        </section>

        <aside className="focus-side-column">

          <section className="focus-setup-card">
            <div className="focus-card-heading">
              <div>
                <span className="eyebrow">SESSION SETUP</span>
                <h2>Customize your session</h2>
              </div>
              <Timer size={19} />
            </div>

            <label className="focus-field">
              <span>Duration (minutes)</span>
              <input
                type="number"
                min="1"
                max="1440"
                value={durationMinutes}
                onChange={(event) =>
                  setDurationMinutes(event.target.value)
                }
                disabled={Boolean(activeSession) || saving}
              />
            </label>

            <label className="focus-field">
              <span>Link to a task (optional)</span>
              <select
                value={selectedTaskId}
                onChange={(event) =>
                  setSelectedTaskId(event.target.value)
                }
                disabled={Boolean(activeSession) || saving}
              >
                <option value="">Personal focus session</option>

                {tasks
                  .filter((task) => task.status !== "completed")
                  .map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
              </select>
            </label>

            {activeSession && (
              <div className="focus-linked-task">
                <Target size={16} />
                <span>
                  {currentTask?.title || "No linked task"}
                </span>
              </div>
            )}

            <div className="focus-setup-note">
              <Clock3 size={16} />
              <p>
                Take short breaks between focus sessions to stay
                refreshed and productive.
              </p>
            </div>
          </section>

          <section className="focus-tip-card">
            <div className="focus-tip-icon">
              <Coffee size={19} />
            </div>
            <div>
              <strong>A little focus goes a long way</strong>
              <p>
                Put distractions aside and give your current task
                your full attention.
              </p>
            </div>
          </section>

        </aside>

      </div>

      <section className="focus-history-card">

        <div className="focus-history-heading">
          <div>
            <span className="eyebrow">YOUR ACTIVITY</span>
            <h2>Session history</h2>
          </div>

          <div className="focus-history-filters">
            {[
              ["all", "All"],
              ["focus", "Focus"],
              ["breaks", "Breaks"],
            ].map(([key, label]) => (
              <button
                key={key}
                className={historyFilter === key ? "active" : ""}
                onClick={() => setHistoryFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="focus-empty-history">
            <Timer size={27} />
            <strong>No sessions yet</strong>
            <p>
              Start your first focus session and your activity
              will appear here.
            </p>
          </div>
        ) : (
          <div className="focus-history-list">

            {filteredSessions.map((session) => {
              const sessionInfo = SESSION_TYPES[session.session_type];

              const Icon = sessionInfo?.icon || Timer;

              return (
                <div className="focus-history-row" key={session.id}>

                  <div className={`focus-history-icon ${session.session_type}`}>
                    <Icon size={18} />
                  </div>

                  <div className="focus-history-main">
                    <strong>
                      {sessionInfo?.label || "Focus session"}
                    </strong>
                    <span>
                      {session.task_title || "Personal session"}
                      {" · "}
                      {formatDate(session.started_at)}
                    </span>
                  </div>

                  <span className="focus-history-duration">
                    {formatDuration(session.elapsed_seconds)}
                  </span>

                  <span className={`focus-history-status ${session.status}`}>
                    {session.status}
                  </span>

                </div>
              );
            })}

          </div>
        )}

      </section>

    </div>
  );
}

export default FocusPage;