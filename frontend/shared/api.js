(function () {
  const API_BASE =
    window.location.protocol === "file:"
      ? "http://127.0.0.1:8000/api/v1"
      : "/api/v1";

  const TOKEN_KEY = "arm_access_token";
  const REFRESH_KEY = "arm_refresh_token";

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setTokens(data) {
    if (data.access_token) localStorage.setItem(TOKEN_KEY, data.access_token);
    if (data.refresh_token) localStorage.setItem(REFRESH_KEY, data.refresh_token);
  }

  function clearTokens() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }

  function buildUrl(path, params) {
    let url = API_BASE + path;
    if (params) {
      const search = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          search.append(key, value);
        }
      });
      const query = search.toString();
      if (query) url += "?" + query;
    }
    return url;
  }

  async function request(path, options = {}) {
    const { method = "GET", body, auth = false, params } = options;
    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth) {
      const token = getToken();
      if (token) headers.Authorization = "Bearer " + token;
    }

    const response = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    let data = null;
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = { detail: text };
      }
    }

    if (!response.ok) {
      if (response.status === 401) clearTokens();
      const message =
        (data && (data.detail || data.message)) ||
        "So'rov bajarilmadi. Qayta urinib ko'ring.";
      const error = new Error(
        typeof message === "string" ? message : JSON.stringify(message)
      );
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  const API = {
    getToken,
    setTokens,
    clearTokens,

    login: (payload) =>
      request("/auth/login", { method: "POST", body: payload }),
    hemisLogin: (payload) =>
      request("/auth/hemis-login", { method: "POST", body: payload }),
    register: (payload) =>
      request("/auth/register", { method: "POST", body: payload }),
    getMe: () => request("/auth/me", { auth: true }),

    getBooks: (params) => request("/books", { params }),
    searchBooks: (params) => request("/books/search", { params }),
    getGenres: () => request("/books/genres"),
    getBook: (bookId) => request("/books/" + bookId),

    chat: (payload) =>
      request("/agent/chat", { method: "POST", body: payload }),
    getFaq: () => request("/agent/faq"),
    clearSession: (sessionId) =>
      request("/agent/session/" + encodeURIComponent(sessionId), {
        method: "DELETE",
      }),

    borrow: (payload) =>
      request("/borrows", { method: "POST", body: payload, auth: true }),
    returnBook: (payload) =>
      request("/borrows/return", { method: "POST", body: payload, auth: true }),
    getMyBorrows: () => request("/borrows/my", { auth: true }),
    getOverdue: () => request("/borrows/overdue", { auth: true }),
    reserve: (payload) =>
      request("/borrows/reservations", {
        method: "POST",
        body: payload,
        auth: true,
      }),
    getMyReservations: () =>
      request("/borrows/reservations/my", { auth: true }),
    cancelReservation: (reservationId) =>
      request("/borrows/reservations/" + reservationId, {
        method: "DELETE",
        auth: true,
      }),
  };

  window.ARM_API = API;
})();
