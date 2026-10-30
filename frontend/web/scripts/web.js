(function () {
  const { escapeHtml, statusLabel, statusClass, formatDate, debounce, initials, toast } =
    window.ARM_UTILS;
  const API = window.ARM_API;

  const state = {
    user: null,
    books: [],
    genres: [],
    view: "catalog",
    book: null,
    pendingAction: null,
    pendingView: null,
    query: "",
    genre: "",
    status: "",
  };

  const el = {
    userArea: document.getElementById("userArea"),
    heroCard: document.getElementById("heroCard"),
    toolbar: document.getElementById("catalogToolbar"),
    loginButton: document.getElementById("loginButton"),
    nav: document.getElementById("mainNav"),
    searchInput: document.getElementById("searchInput"),
    genreSelect: document.getElementById("genreSelect"),
    statusSelect: document.getElementById("statusSelect"),
    refreshButton: document.getElementById("refreshButton"),
    views: {
      catalog: document.getElementById("catalogView"),
      borrows: document.getElementById("borrowsView"),
      reservations: document.getElementById("reservationsView"),
    },
    catalogView: document.getElementById("catalogView"),
    catalogCount: document.getElementById("catalogCount"),
    bookGrid: document.getElementById("bookGrid"),
    catalogEmpty: document.getElementById("catalogEmpty"),
    borrowsView: document.getElementById("borrowsView"),
    borrowsList: document.getElementById("borrowsList"),
    borrowsCount: document.getElementById("borrowsCount"),
    borrowsEmpty: document.getElementById("borrowsEmpty"),
    reservationsView: document.getElementById("reservationsView"),
    reservationsList: document.getElementById("reservationsList"),
    reservationsCount: document.getElementById("reservationsCount"),
    reservationsEmpty: document.getElementById("reservationsEmpty"),
    bookModal: document.getElementById("bookModal"),
    detailCover: document.getElementById("detailCover"),
    detailGenre: document.getElementById("detailGenre"),
    detailTitle: document.getElementById("detailTitle"),
    detailAuthor: document.getElementById("detailAuthor"),
    detailStatus: document.getElementById("detailStatus"),
    detailYear: document.getElementById("detailYear"),
    detailShelf: document.getElementById("detailShelf"),
    detailDescription: document.getElementById("detailDescription"),
    detailActions: document.getElementById("detailActions"),
    authModal: document.getElementById("authModal"),
    authForm: document.getElementById("authForm"),
    authLogin: document.getElementById("authLogin"),
    authPassword: document.getElementById("authPassword"),
    authFullName: document.getElementById("authFullName"),
    authSubmit: document.getElementById("authSubmit"),
  };

  function statusBadge(status, id) {
    return `<span ${id ? `id="${id}" ` : ""}class="${statusClass(status)}">${escapeHtml(
      statusLabel(status)
    )}</span>`;
  }

  function roleLabel(role) {
    const labels = { user: "Talaba", admin: "Administrator", librarian: "Kutubxonachi" };
    return labels[role] || role || "Foydalanuvchi";
  }

  function renderUser() {
    if (!state.user) {
      el.userArea.innerHTML =
        '<button class="btn btn-primary" id="loginButton" type="button">HEMIS bilan kirish</button>';
      document.getElementById("loginButton").addEventListener("click", () => {
        state.pendingAction = null;
        state.pendingView = null;
        openAuth();
      });
      return;
    }

    const name = state.user.full_name || state.user.username;
    el.userArea.innerHTML = `
      <div class="user-chip">
        <span class="avatar">${escapeHtml(initials(name))}</span>
        <div>
          <strong>${escapeHtml(name)}</strong>
          <small>${escapeHtml(roleLabel(state.user.role))}</small>
        </div>
      </div>
      <button class="btn btn-ghost btn-small" id="logoutButton" type="button">Chiqish</button>
    `;
    document.getElementById("logoutButton").addEventListener("click", logout);
  }

  function openAuth() {
    closeModal("bookModal");
    el.authModal.hidden = false;
    el.authLogin.focus();
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  async function refreshUser() {
    if (!API.getToken()) {
      state.user = null;
      renderUser();
      return null;
    }
    try {
      state.user = await API.getMe();
      renderUser();
      return state.user;
    } catch (error) {
      state.user = null;
      API.clearTokens();
      renderUser();
      return null;
    }
  }

  function logout() {
    API.clearTokens();
    state.user = null;
    state.pendingAction = null;
    state.pendingView = null;
    renderUser();
    switchView("catalog");
    toast("Tizimdan chiqdingiz", "info");
  }

  function handleUnauthorized() {
    state.user = null;
    API.clearTokens();
    renderUser();
    openAuth();
  }

  function switchView(view) {
    if (view !== "catalog" && !state.user) {
      state.pendingView = view;
      openAuth();
      return;
    }
    state.view = view;
    Object.entries(el.views).forEach(([key, node]) => {
      node.hidden = key !== view;
    });
    el.heroCard.hidden = view !== "catalog";
    el.toolbar.hidden = view !== "catalog";
    el.nav.querySelectorAll(".nav-link").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === view);
    });
    if (view === "catalog") loadCatalog();
    if (view === "borrows") loadBorrows();
    if (view === "reservations") loadReservations();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function loadGenres() {
    try {
      state.genres = await API.getGenres();
      el.genreSelect.innerHTML =
        '<option value="">Barcha janrlar</option>' +
        state.genres
          .map((genre) => `<option value="${escapeHtml(genre)}">${escapeHtml(genre)}</option>`)
          .join("");
    } catch (error) {
      toast("Janrlar ro'yxati yuklanmadi", "error");
    }
  }

  function renderBooks() {
    if (!state.books.length) {
      el.bookGrid.innerHTML = "";
      el.catalogEmpty.hidden = false;
      el.catalogCount.textContent = "0 ta kitob";
      return;
    }

    el.catalogEmpty.hidden = true;
    el.catalogCount.textContent = state.books.length + " ta kitob";
    el.bookGrid.innerHTML = state.books
      .map((book) => {
        const isAvailable = book.status === "available";
        return `
          <article class="book-card">
            <div class="book-cover">${escapeHtml(book.title.slice(0, 2).toUpperCase())}</div>
            <h3>${escapeHtml(book.title)}</h3>
            <p class="book-author">${escapeHtml(book.author)}</p>
            <div class="book-meta">
              <span class="pill">${escapeHtml(book.genre)}</span>
              <span class="pill">${book.year}</span>
              ${statusBadge(book.status)}
            </div>
            <div class="card-actions">
              <button class="btn btn-ghost btn-small" type="button" data-details="${book.id}">
                Batafsil
              </button>
              <button class="btn btn-primary btn-small" type="button"
                data-action="${isAvailable ? "borrow" : "reserve"}" data-book-id="${book.id}">
                ${isAvailable ? "Olish" : "Navbat"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function loadCatalog() {
    el.catalogCount.textContent = "Yuklanmoqda...";
    try {
      const data = await API.searchBooks({
        query: state.query,
        genre: state.genre,
        status: state.status,
        sort_by: "title",
        order: "asc",
        limit: 100,
      });
      state.books = data.items;
      renderBooks();
    } catch (error) {
      el.catalogCount.textContent = "Yuklanmadi";
      toast(error.message, "error");
    }
  }

  async function loadBook(bookId) {
    const existing = state.books.find((book) => book.id === Number(bookId));
    if (existing) return existing;
    return API.getBook(bookId);
  }

  async function openBook(bookId) {
    try {
      const book = await loadBook(bookId);
      state.book = book;
      el.detailCover.textContent = book.title.slice(0, 2).toUpperCase();
      el.detailGenre.textContent = book.genre;
      el.detailTitle.textContent = book.title;
      el.detailAuthor.textContent = book.author;
      el.detailStatus.outerHTML = statusBadge(book.status, "detailStatus");
      el.detailStatus = document.getElementById("detailStatus");
      el.detailYear.textContent = book.year;
      el.detailShelf.textContent = book.shelf_location;
      el.detailDescription.textContent =
        book.description || "Bu kitob haqida qo'shimcha tavsif kiritilmagan.";

      if (!state.user) {
        el.detailActions.innerHTML = `
          <button class="btn btn-primary" type="button" data-auth-action="login">
            Olish uchun HEMIS bilan kiring
          </button>`;
      } else if (book.status === "available") {
        el.detailActions.innerHTML = `
          <button class="btn btn-primary" type="button" data-action="borrow" data-book-id="${book.id}">
            Olish (14 kun)
          </button>`;
      } else {
        el.detailActions.innerHTML = `
          <button class="btn btn-primary" type="button" data-action="reserve" data-book-id="${book.id}">
            Navbatga yozilish
          </button>`;
      }
      el.bookModal.hidden = false;
    } catch (error) {
      toast(error.message, "error");
    }
  }

  async function executeAction(action, bookId) {
    try {
      if (action === "borrow") {
        await API.borrow({ book_id: Number(bookId) });
        toast("Kitob muvaffaqiyatli ijaraga olindi. 14 kun ichida qaytaring.", "success");
      } else if (action === "reserve") {
        const result = await API.reserve({ book_id: Number(bookId) });
        toast(
          `Navbatga yozildingiz. Sizning o'rningiz: ${result.queue_position}`,
          "success"
        );
      }
      closeModal("bookModal");
      await loadCatalog();
      if (state.user) {
        if (state.view === "borrows") await loadBorrows();
        if (state.view === "reservations") await loadReservations();
      }
    } catch (error) {
      if (error.status === 401) {
        handleUnauthorized();
        return;
      }
      toast(error.message, "error");
    }
  }

  async function handleAction(action, bookId) {
    if (!state.user) {
      state.pendingAction = { action, bookId: Number(bookId) };
      openAuth();
      return;
    }
    await executeAction(action, bookId);
  }

  function renderBorrows(items) {
    if (!items.length) {
      el.borrowsList.innerHTML = "";
      el.borrowsEmpty.hidden = false;
      el.borrowsCount.textContent = "";
      return;
    }

    el.borrowsEmpty.hidden = true;
    el.borrowsCount.textContent = items.length + " ta yozuv";
    el.borrowsList.innerHTML = items
      .map((loan) => {
        const book = loan.book || {};
        const title = book.title || "Kitob #" + loan.book_id;
        const author = book.author || "";
        const canReturn = loan.status === "active" || loan.status === "overdue";
        return `
          <article class="loan-card">
            <div class="loan-cover">${escapeHtml(title.slice(0, 2).toUpperCase())}</div>
            <div class="loan-info">
              <h3>${escapeHtml(title)}</h3>
              <p>${escapeHtml(author)}</p>
              <div class="loan-meta">
                ${statusBadge(loan.status)}
                <span>Olingan: <strong>${formatDate(loan.borrow_date)}</strong></span>
                <span>Qaytarish: <strong>${formatDate(loan.due_date)}</strong></span>
                ${loan.returned_date ? `<span>Qaytarilgan: <strong>${formatDate(loan.returned_date)}</strong></span>` : ""}
              </div>
            </div>
            <div class="loan-actions">
              ${canReturn ? `<button class="btn btn-primary btn-small" type="button" data-return="${loan.id}">Qaytarish</button>` : ""}
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function loadBorrows() {
    if (!state.user) return;
    try {
      const data = await API.getMyBorrows();
      renderBorrows(data.items);
    } catch (error) {
      if (error.status === 401) {
        handleUnauthorized();
        return;
      }
      toast(error.message, "error");
    }
  }

  function renderReservations(items) {
    if (!items.length) {
      el.reservationsList.innerHTML = "";
      el.reservationsEmpty.hidden = false;
      el.reservationsCount.textContent = "";
      return;
    }

    el.reservationsEmpty.hidden = true;
    el.reservationsCount.textContent = items.length + " ta yozuv";
    el.reservationsList.innerHTML = items
      .map((reservation) => {
        const book = reservation.book || {};
        const title = book.title || "Kitob #" + reservation.book_id;
        const author = book.author || "";
        const isNotified = reservation.status === "notified";
        const isWaiting = reservation.status === "waiting";
        const canCancel = isNotified || isWaiting;
        return `
          <article class="loan-card">
            <div class="loan-cover">${escapeHtml(title.slice(0, 2).toUpperCase())}</div>
            <div class="loan-info">
              <h3>${escapeHtml(title)}</h3>
              <p>${escapeHtml(author)}</p>
              <div class="loan-meta">
                ${statusBadge(reservation.status)}
                <span>Navbat: <strong>${reservation.queue_position}-o'rin</strong></span>
                <span>Yozilgan: <strong>${formatDate(reservation.reserved_at)}</strong></span>
              </div>
              ${isNotified ? '<p style="margin-top:8px;color:#2563eb">Kitob siz uchun ajratildi. Iltimos, kutubxonadan olib keting.</p>' : ""}
            </div>
            <div class="loan-actions">
              ${isNotified ? `<button class="btn btn-primary btn-small" type="button" data-pickup="${reservation.book_id}">Olib ketish</button>` : ""}
              ${canCancel ? `<button class="btn btn-danger btn-small" type="button" data-cancel-reservation="${reservation.id}">Bekor qilish</button>` : ""}
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function loadReservations() {
    if (!state.user) return;
    try {
      const data = await API.getMyReservations();
      renderReservations(data.items);
    } catch (error) {
      if (error.status === 401) {
        handleUnauthorized();
        return;
      }
      toast(error.message, "error");
    }
  }

  async function returnBook(borrowId) {
    try {
      await API.returnBook({ borrow_id: Number(borrowId) });
      toast("Kitob qaytarildi. Rahmat!", "success");
      await Promise.all([loadBorrows(), loadCatalog()]);
    } catch (error) {
      if (error.status === 401) {
        handleUnauthorized();
        return;
      }
      toast(error.message, "error");
    }
  }

  async function cancelReservation(reservationId) {
    if (!window.confirm("Navbatdan bekor qilishni tasdiqlaysizmi?")) return;
    try {
      await API.cancelReservation(Number(reservationId));
      toast("Navbat bekor qilindi", "success");
      await Promise.all([loadReservations(), loadCatalog()]);
    } catch (error) {
      if (error.status === 401) {
        handleUnauthorized();
        return;
      }
      toast(error.message, "error");
    }
  }

  el.nav.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (button) switchView(button.dataset.view);
  });

  el.searchInput.addEventListener(
    "input",
    debounce((event) => {
      state.query = event.target.value.trim();
      loadCatalog();
    }, 300)
  );

  el.genreSelect.addEventListener("change", (event) => {
    state.genre = event.target.value;
    loadCatalog();
  });

  el.statusSelect.addEventListener("change", (event) => {
    state.status = event.target.value;
    loadCatalog();
  });

  el.refreshButton.addEventListener("click", () => loadCatalog());

  el.bookGrid.addEventListener("click", (event) => {
    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      handleAction(actionButton.dataset.action, actionButton.dataset.bookId);
      return;
    }
    const detailsButton = event.target.closest("[data-details]");
    if (detailsButton) openBook(detailsButton.dataset.details);
  });

  el.detailActions.addEventListener("click", (event) => {
    const authButton = event.target.closest("[data-auth-action]");
    if (authButton) {
      if (state.book) {
        state.pendingAction = {
          action: state.book.status === "available" ? "borrow" : "reserve",
          bookId: state.book.id,
        };
      }
      openAuth();
      return;
    }
    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      handleAction(actionButton.dataset.action, actionButton.dataset.bookId);
    }
  });

  el.borrowsList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-return]");
    if (button) returnBook(button.dataset.return);
  });

  el.reservationsList.addEventListener("click", (event) => {
    const pickup = event.target.closest("[data-pickup]");
    if (pickup) {
      executeAction("borrow", pickup.dataset.pickup);
      return;
    }
    const cancel = event.target.closest("[data-cancel-reservation]");
    if (cancel) cancelReservation(cancel.dataset.cancelReservation);
  });

  el.authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    el.authSubmit.disabled = true;
    el.authSubmit.textContent = "Kirilmoqda...";
    try {
      const tokens = await API.hemisLogin({
        login: el.authLogin.value.trim(),
        password: el.authPassword.value,
        full_name: el.authFullName.value.trim() || null,
      });
      API.setTokens(tokens);
      const user = await refreshUser();
      if (!user) throw new Error("Foydalanuvchi ma'lumotlarini olib bo'lmadi");
      closeModal("authModal");
      el.authForm.reset();
      toast("Xush kelibsiz, " + (user.full_name || user.username) + "!", "success");
      await loadCatalog();

      const pendingAction = state.pendingAction;
      const pendingView = state.pendingView;
      state.pendingAction = null;
      state.pendingView = null;
      if (pendingView) {
        switchView(pendingView);
      } else if (pendingAction) {
        await executeAction(pendingAction.action, pendingAction.bookId);
      }
    } catch (error) {
      toast(error.message, "error");
    } finally {
      el.authSubmit.disabled = false;
      el.authSubmit.textContent = "Kirish";
    }
  });

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.dataset.close));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeModal("bookModal");
      closeModal("authModal");
    }
  });

  async function init() {
    renderUser();
    loadGenres();
    if (API.getToken()) {
      await refreshUser();
    }
    switchView("catalog");
  }

  init();
})();
