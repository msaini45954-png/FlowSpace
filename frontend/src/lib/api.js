
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

let accessToken = null;
let csrfToken = null;
let sessionRestorePromise = null;
let refreshPromise = null;
let csrfPromise = null;


// =========================================
// RESPONSE HANDLING
// =========================================

async function parseResponse(response) {
  const text = await response.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!response.ok) {
    const firstError = Object.values(data).flat(Infinity).find(
      (value) => typeof value === "string",
    );

    throw new Error(
      data.detail || firstError || `Request failed (${response.status})`,
    );
  }

  return data;
}


// =========================================
// API REQUEST HANDLER
// =========================================

async function request(path, options = {}, hasRetried = false) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  // Remember which access token was used for this request.
  const tokenAtRequest = accessToken;

  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  if (isFormData) {
    headers.delete("Content-Type");
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) {
    headers.set("X-CSRFToken", csrfToken);
  }

  if (options.authenticated && tokenAtRequest) {
    headers.set("Authorization", `Bearer ${tokenAtRequest}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: "include",
    body:
      options.body === undefined
        ? undefined
        : isFormData
          ? options.body
          : JSON.stringify(options.body),
  });

  // Retry an authenticated request after refreshing an expired token.
  if (
    response.status === 401 &&
    options.authenticated &&
    !hasRetried
  ) {
    try {
      // Another request may already have refreshed the token.
      // In that case, retry using the new token without refreshing again.
      if (!tokenAtRequest || tokenAtRequest === accessToken) {
        await authApi.refresh();
      }

      return request(path, options, true);
    } catch (error) {
      accessToken = null;
      throw error;
    }
  }

  if (options.responseType === "blob") {
    if (!response.ok) {
      return parseResponse(response);
    }

    return response.blob();
  }

  return parseResponse(response);
}


// =========================================
// CSRF TOKEN MANAGEMENT
// =========================================

async function ensureCsrfToken() {
  if (csrfToken) return csrfToken;

  // Prevent simultaneous CSRF bootstrap requests.
  if (!csrfPromise) {
    csrfPromise = (async () => {
      const data = await request("/auth/csrf/");

      if (!data.csrfToken) {
        throw new Error("Unable to initialize CSRF protection.");
      }

      csrfToken = data.csrfToken;

      return csrfToken;
    })();
  }

  try {
    return await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}


// =========================================
// LOGIN AND REGISTRATION
// =========================================

async function authenticate(endpoint, credentials) {
  await ensureCsrfToken();

  const data = await request(`/auth/${endpoint}/`, {
    method: "POST",
    body: credentials,
  });

  accessToken = data.access;
  sessionRestorePromise = null;

  return {
    access: data.access,
    user: data.user,
  };
}


// =========================================
// AUTHENTICATION API
// =========================================

export const authApi = {
  login(credentials) {
    return authenticate("login", credentials);
  },

  register(userData) {
    return authenticate("register", userData);
  },

  async getMe() {
    return request("/auth/me/", {
      authenticated: true,
    });
  },

  async refresh() {
    // All simultaneous refresh calls share the same promise.
    if (!refreshPromise) {
      refreshPromise = (async () => {
        await ensureCsrfToken();

        const data = await request("/auth/refresh/", {
          method: "POST",
          body: {},
        });

        if (!data.access) {
          throw new Error("Unable to refresh the access token.");
        }

        accessToken = data.access;

        return data.access;
      })();
    }

    try {
      return await refreshPromise;
    } finally {
      refreshPromise = null;
    }
  },

  async logout() {
    try {
      await ensureCsrfToken();

      await request("/auth/logout/", {
        method: "POST",
        body: {},
      });
    } finally {
      accessToken = null;
      sessionRestorePromise = null;
    }
  },
};


// =========================================
// TASK API
// =========================================

export const taskApi = {
  getTasks() {
    return request("/tasks/", {
      authenticated: true,
    });
  },

  createTask(taskData) {
    return request("/tasks/", {
      method: "POST",
      authenticated: true,
      body: taskData,
    });
  },

  updateTask(taskId, updates) {
    return request(`/tasks/${taskId}/`, {
      method: "PATCH",
      authenticated: true,
      body: updates,
    });
  },

  deleteTask(taskId) {
    return request(`/tasks/${taskId}/`, {
      method: "DELETE",
      authenticated: true,
    });
  },
};


// =========================================
// PROJECT API
// =========================================

export const projectApi = {
  getProjects() {
    return request("/projects/", {
      authenticated: true,
    });
  },

  createProject(projectData) {
    return request("/projects/", {
      method: "POST",
      authenticated: true,
      body: projectData,
    });
  },

  updateProject(projectId, updates) {
    return request(`/projects/${projectId}/`, {
      method: "PATCH",
      authenticated: true,
      body: updates,
    });
  },

  deleteProject(projectId) {
    return request(`/projects/${projectId}/`, {
      method: "DELETE",
      authenticated: true,
    });
  },
};


// =========================================
// DOCUMENT API
// =========================================

export const documentApi = {
  getDocuments() {
    return request("/documents/", {
      authenticated: true,
    });
  },

  createDocument(formData) {
    return request("/documents/", {
      method: "POST",
      authenticated: true,
      body: formData,
    });
  },

  updateDocument(documentId, formData) {
    return request(`/documents/${documentId}/`, {
      method: "PATCH",
      authenticated: true,
      body: formData,
    });
  },

  deleteDocument(documentId) {
    return request(`/documents/${documentId}/`, {
      method: "DELETE",
      authenticated: true,
    });
  },

  downloadDocument(documentId) {
    return request(`/documents/${documentId}/download/`, {
      authenticated: true,
      responseType: "blob",
    });
  },

  extractDocumentText(documentId) {
    return request(`/documents/${documentId}/ocr/`, {
      method: "POST",
      authenticated: true,
    });
  },
};


// =========================================
// FOCUS API
// =========================================

export const focusApi = {
  getSessions() {
    return request("/focus/sessions/", {
      authenticated: true,
    });
  },

  startSession(sessionData) {
    return request("/focus/sessions/", {
      method: "POST",
      authenticated: true,
      body: sessionData,
    });
  },

  pauseSession(sessionId) {
    return request(`/focus/sessions/${sessionId}/pause/`, {
      method: "POST",
      authenticated: true,
    });
  },

  resumeSession(sessionId) {
    return request(`/focus/sessions/${sessionId}/resume/`, {
      method: "POST",
      authenticated: true,
    });
  },

  completeSession(sessionId) {
    return request(`/focus/sessions/${sessionId}/complete/`, {
      method: "POST",
      authenticated: true,
    });
  },

  cancelSession(sessionId) {
    return request(`/focus/sessions/${sessionId}/cancel/`, {
      method: "POST",
      authenticated: true,
    });
  },
};


// =========================================
// GOAL API
// =========================================

export const goalApi = {
  getGoals() {
    return request("/goals/", {
      authenticated: true,
    });
  },

  createGoal(goalData) {
    return request("/goals/", {
      method: "POST",
      authenticated: true,
      body: goalData,
    });
  },

  updateGoal(goalId, updates) {
    return request(`/goals/${goalId}/`, {
      method: "PATCH",
      authenticated: true,
      body: updates,
    });
  },

  deleteGoal(goalId) {
    return request(`/goals/${goalId}/`, {
      method: "DELETE",
      authenticated: true,
    });
  },

  getMilestones(goalId) {
    return request(`/goals/${goalId}/milestones/`, {
      authenticated: true,
    });
  },

  createMilestone(goalId, milestoneData) {
    return request(`/goals/${goalId}/milestones/`, {
      method: "POST",
      authenticated: true,
      body: milestoneData,
    });
  },

  updateMilestone(goalId, milestoneId, updates) {
    return request(
      `/goals/${goalId}/milestones/${milestoneId}/`,
      {
        method: "PATCH",
        authenticated: true,
        body: updates,
      },
    );
  },

  deleteMilestone(goalId, milestoneId) {
    return request(
      `/goals/${goalId}/milestones/${milestoneId}/`,
      {
        method: "DELETE",
        authenticated: true,
      },
    );
  },
};


// =========================================
// ANALYTICS API
// =========================================

export const analyticsApi = {
  getOverview(periodDays = 7) {
    return request(`/analytics/?period_days=${periodDays}`, {
      authenticated: true,
    });
  },
};


// =========================================
// NOTIFICATION API
// =========================================

export const notificationApi = {
  getNotifications(filters = {}) {
    const params = new URLSearchParams();

    if (filters.is_read !== undefined) {
      params.set("is_read", String(filters.is_read));
    }

    const query = params.toString();

    return request(
      `/notifications/${query ? `?${query}` : ""}`,
      {
        authenticated: true,
      },
    );
  },

  getUnreadCount() {
    return request("/notifications/unread-count/", {
      authenticated: true,
    });
  },

  markAllRead() {
    return request("/notifications/mark-all-read/", {
      method: "POST",
      authenticated: true,
    });
  },

  updateNotification(notificationId, updates) {
    return request(`/notifications/${notificationId}/`, {
      method: "PATCH",
      authenticated: true,
      body: updates,
    });
  },

  deleteNotification(notificationId) {
    return request(`/notifications/${notificationId}/`, {
      method: "DELETE",
      authenticated: true,
    });
  },
};


// =========================================
// SESSION RESTORATION
// =========================================

export function restoreSession() {
  if (!sessionRestorePromise) {
    sessionRestorePromise = (async () => {
      try {
        await ensureCsrfToken();

        const access = await authApi.refresh();
        const profile = await authApi.getMe();

        return {
          access,
          user: profile.user,
        };
      } catch {
        accessToken = null;
        return null;
      }
    })();
  }

  return sessionRestorePromise;
}

// =========================================
// SETTINGS API
// =========================================

export const settingsApi = {
  updateProfile(profileData) {
    return request("/auth/me/", {
      method: "PATCH",
      authenticated: true,
      body: profileData,
    });
  },

  changePassword(passwordData) {
    return request("/auth/change-password/", {
      method: "POST",
      authenticated: true,
      body: passwordData,
    });
  },

  getPreferences() {
    return request("/auth/preferences/", {
      authenticated: true,
    });
  },

  updatePreferences(preferences) {
    return request("/auth/preferences/", {
      method: "PATCH",
      authenticated: true,
      body: preferences,
    });
  },
};