(function () {
  const { escapeHtml, statusLabel, statusClass, formatKioskDate, debounce, toast } =
    window.ARM_UTILS;
  const API = window.ARM_API;

  const state = {
    allBooks: [],
    books: [],
    genres: [],
    genre: "",
    query: "",
    detailBook: null,
    sessionId: sessionStorage.getItem("arm_kiosk_session") || "",
    idleTimer: null,
  };

  const el = {
    clock: document.getElementById("clock"),
    statTotal: document.getElementById("statTotal"),
    statAvailable: document.getElementById("statAvailable"),
    statGenres: document.getElementById("statGenres"),
    searchInput: document.getElementById("searchInput"),
    genreChips: document.getElementById("genreChips"),
    bookGrid: document.getElementById("bookGrid"),
    resultCount: document.getElementById("resultCount"),
    emptyState: document.getElementById("emptyState"),
    emptyChat: document.getElementById("emptyChat"),
    openChat: document.getElementById("openChat"),
    chatModal: document.getElementById("chatModal"),
    chatMessages: document.getElementById("chatMessages"),
    chatForm: document.getElementById("chatForm"),
    chatInput: document.getElementById("chatInput"),
    chatQuick: document.getElementById("chatQuick"),
    bookModal: document.getElementById("bookModal"),
    detailCover: document.getElementById("detailCover"),
    detailGenre: document.getElementById("detailGenre"),
    detailTitle: document.getElementById("detailTitle"),
    detailAuthor: document.getElementById("detailAuthor"),
    detailStatus: document.getElementById("detailStatus"),
    detailYear: document.getElementById("detailYear"),
    detailShelf: document.getElementById("detailShelf"),
    detailDescription: document.getElementById("detailDescription"),
    askAboutBook: document.getElementById("askAboutBook"),
    webUrl: document.getElementById("webUrl"),
  };

  function statusBadge(status) {
    return `<span class="${statusClass(status)}">${escapeHtml(statusLabel(status))}</span>`;
  }

  function updateClock() {
    const now = new Date();
    const time = new Intl.DateTimeFormat("uz-UZ", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(now);
    const date = formatKioskDate(now);
    el.clock.innerHTML = `<strong>${time}</strong><span>${escapeHtml(date)}</span>`;
  }

  function webPortalUrl() {
    if (window.location.protocol === "file:") {
      return "http://127.0.0.1:8000/web/";
    }
    return window.location.origin + "/web/";
  }

  function renderStats() {
    const available = state.allBooks.filter((book) => book.status === "available").length;
    el.statTotal.textContent = state.allBooks.length;
    el.statAvailable.textContent = available;
    el.statGenres.textContent = state.genres.length;
  }

  function renderGenres() {
    const buttons = [
      `<button class="chip ${state.genre === "" ? "active" : ""}" data-genre="">Barchasi</button>`,
      ...state.genres.map(
        (genre) =>
          `<button class="chip ${state.genre === genre ? "active" : ""}" data-genre="${escapeHtml(
            genre
          )}">${escapeHtml(genre)}</button>`
      ),
    ];
    el.genreChips.innerHTML = buttons.join("");
  }

  function renderBooks() {
    if (!state.books.length) {
      el.bookGrid.innerHTML = "";
      el.emptyState.hidden = false;
      el.resultCount.textContent = "0 ta kitob";
      return;
    }

    el.emptyState.hidden = true;
    el.resultCount.textContent = state.books.length + " ta kitob";
    el.bookGrid.innerHTML = state.books
      .map((book) => {
        const initials = book.title.slice(0, 2).toUpperCase();
        return `
          <article class="book-card">
            <div class="book-cover">${escapeHtml(initials)}</div>
            <h4>${escapeHtml(book.title)}</h4>
            <p class="book-author">${escapeHtml(book.author)}</p>
            <div class="book-meta">
              <span class="pill">${escapeHtml(book.genre)}</span>
              <span class="pill">${book.year}</span>
              ${statusBadge(book.status)}
            </div>
            <button class="ghost-button" type="button" data-open-book="${book.id}">
              Batafsil
            </button>
          </article>
        `;
      })
      .join("");
  }

  async function loadInitial() {
    try {
      const [books, genres] = await Promise.all([
        API.getBooks({ limit: 100 }),
        API.getGenres(),
      ]);
      state.allBooks = books.items;
      state.genres = genres;
      state.books = books.items;
      renderStats();
      renderGenres();
      renderBooks();
    } catch (error) {
      el.resultCount.textContent = "Katalog yuklanmadi";
      toast("Katalog yuklanmadi. Server ishlayotganini tekshiring.", "error");
    }
  }

  async function loadBooks() {
    try {
      const params = { limit: 50, sort_by: "title", order: "asc" };
      if (state.query) params.query = state.query;
      if (state.genre) params.genre = state.genre;
      const data = await API.searchBooks(params);
      state.books = data.items;
      renderBooks();
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function openModal(id) {
    document.getElementById(id).hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  function openBook(book) {
    state.detailBook = book;
    el.detailCover.textContent = book.title.slice(0, 2).toUpperCase();
    el.detailGenre.textContent = book.genre;
    el.detailTitle.textContent = book.title;
    el.detailAuthor.textContent = book.author;
    el.detailStatus.outerHTML = statusBadge(book.status).replace(
      'class="',
      'id="detailStatus" class="'
    );
    el.detailStatus = document.getElementById("detailStatus");
    el.detailYear.textContent = book.year;
    el.detailShelf.textContent = book.shelf_location;
    el.detailDescription.textContent =
      book.description || "Bu kitob haqida qo'shimcha tavsif kiritilmagan.";
    openModal("bookModal");
  }

  async function findBook(bookId) {
    const existing = state.allBooks.find((book) => book.id === Number(bookId));
    if (existing) return existing;
    return API.getBook(bookId);
  }

  function addChatBubble(text, role, extraHtml = "") {
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble " + role;
    bubble.innerHTML = escapeHtml(text).replace(/\n/g, "<br>") + extraHtml;
    el.chatMessages.appendChild(bubble);
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
    return bubble;
  }

  function addTyping() {
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble bot typing";
    bubble.id = "chatTyping";
    bubble.textContent = "ARM Ziyo yozmoqda...";
    el.chatMessages.appendChild(bubble);
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
  }

  async function sendChat(message) {
    const text = String(message || "").trim();
    if (!text) return;
    addChatBubble(text, "user");
    addTyping();
    try {
      const data = await API.chat({
        message: text,
        session_id: state.sessionId || null,
      });
      state.sessionId = data.session_id;
      sessionStorage.setItem("arm_kiosk_session", state.sessionId);
      document.getElementById("chatTyping")?.remove();

      const booksHtml = (data.recommended_books || [])
        .map(
          (book) => `
            <button class="chat-book" type="button" data-chat-book="${book.id}">
              <span>${escapeHtml(book.title)}<br><small>${escapeHtml(book.author)}</small></span>
              <span>${escapeHtml(statusLabel(book.status))}</span>
            </button>`
        )
        .join("");
      addChatBubble(data.response_text, "bot", booksHtml ? `<div class="chat-books">${booksHtml}</div>` : "");
    } catch (error) {
      document.getElementById("chatTyping")?.remove();
      addChatBubble("Kechirasiz, hozir javob bera olmayapman. Birozdan so'ng qayta urinib ko'ring.", "bot");
    } finally {
      el.chatInput.value = "";
    }
  }

  function openChat(prefill) {
    openModal("chatModal");
    if (prefill) {
      sendChat(prefill);
    } else {
      el.chatInput.focus();
    }
  }

  function resetIdleTimer() {
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(resetKiosk, 60000);
  }

  async function resetKiosk() {
    closeModal("bookModal");
    closeModal("chatModal");
    state.query = "";
    state.genre = "";
    el.searchInput.value = "";
    renderGenres();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (state.sessionId) {
      API.clearSession(state.sessionId).catch(() => {});
      state.sessionId = "";
      sessionStorage.removeItem("arm_kiosk_session");
    }
    await loadBooks();
    resetIdleTimer();
  }

  el.webUrl.textContent = webPortalUrl();
  updateClock();
  setInterval(updateClock, 1000);
  loadInitial();

  el.searchInput.addEventListener(
    "input",
    debounce((event) => {
      state.query = event.target.value.trim();
      loadBooks();
    }, 300)
  );

  el.genreChips.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-genre]");
    if (!chip) return;
    state.genre = chip.dataset.genre;
    renderGenres();
    loadBooks();
  });

  el.bookGrid.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-open-book]");
    if (!button) return;
    try {
      const book = await findBook(button.dataset.openBook);
      openBook(book);
    } catch (error) {
      toast(error.message, "error");
    }
  });

  el.emptyChat.addEventListener("click", () => openChat("Menga kitob tavsiya qil"));
  el.openChat.addEventListener("click", () => openChat());

  el.askAboutBook.addEventListener("click", () => {
    if (!state.detailBook) return;
    const book = state.detailBook;
    closeModal("bookModal");
    openChat(`${book.title} qayerda?`);
  });

  el.chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendChat(el.chatInput.value);
  });

  el.chatQuick.addEventListener("click", (event) => {
    const button = event.target.closest("[data-question]");
    if (button) sendChat(button.dataset.question);
  });

  el.chatMessages.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-chat-book]");
    if (!button) return;
    try {
      const book = await findBook(button.dataset.chatBook);
      closeModal("chatModal");
      openBook(book);
    } catch (error) {
      toast(error.message, "error");
    }
  });

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.dataset.close));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeModal("bookModal");
      closeModal("chatModal");
    }
    resetIdleTimer();
  });

  ["pointerdown", "wheel", "touchstart"].forEach((eventName) => {
    document.addEventListener(eventName, resetIdleTimer, { passive: true });
  });

  resetIdleTimer();
})();
