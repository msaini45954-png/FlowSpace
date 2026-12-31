const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

let accessToken = null;
let csrfToken = null;
let sessionRestorePromise = null;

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


async function request(path, options = {}, hasRetried = false) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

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

  if (options.authenticated && accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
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

  if (response.status === 401 && options.authenticated && !hasRetried) {
    try {
      await authApi.refresh();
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


async function ensureCsrfToken() {
  if (csrfToken) return;

  const data = await request("/auth/csrf/");
  csrfToken = data.csrfToken;

  if (!csrfToken) {
    throw new Error("Unable to initialize CSRF protection.");
  }
}

async function authenticate(endpoint, credentials) {
  await ensureCsrfToken();

  const data = await request(`/auth/${endpoint}/`, {
    method: "POST",
    body: credentials,
  });

  accessToken = data.access;

  return {
    access: data.access,
    user: data.user,
  };
}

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
    await ensureCsrfToken();

    const data = await request("/auth/refresh/", {
      method: "POST",
      body: {},
    });

    accessToken = data.access;
    return data.access;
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

export const taskApi = {
  getTasks() {
    return request("/tasks/", { authenticated: true });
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


export const projectApi = {
  getProjects() {
    return request("/projects/", { authenticated: true });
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

// Restore a previous login after the browser reloads.
// The refresh token remains inside the backend's HttpOnly cookie.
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
