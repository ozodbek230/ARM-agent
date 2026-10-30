(function () {
  const STATUS_LABELS = {
    available: "Bo'sh",
    borrowed: "Band",
    reserved: "Navbatda",
    active: "Faol",
    returned: "Qaytarilgan",
    overdue: "Muddati o'tgan",
    waiting: "Navbatda",
    notified: "Xabar berilgan",
    cancelled: "Bekor qilingan",
    completed: "Yakunlangan",
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function statusLabel(status) {
    return STATUS_LABELS[status] || status || "Noma'lum";
  }

  function statusClass(status) {
    return "status status-" + String(status || "unknown").replace(/_/g, "-");
  }

  const MONTHS = [
    "yanvar",
    "fevral",
    "mart",
    "aprel",
    "may",
    "iyun",
    "iyul",
    "avgust",
    "sentabr",
    "oktabr",
    "noyabr",
    "dekabr",
  ];
  const WEEKDAYS = [
    "yakshanba",
    "dushanba",
    "seshanba",
    "chorshanba",
    "payshanba",
    "juma",
    "shanba",
  ];

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function asDate(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value, withTime = false) {
    const date = asDate(value);
    if (!date) return "—";
    const base = `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
    return withTime ? `${base} ${pad(date.getHours())}:${pad(date.getMinutes())}` : base;
  }

  function formatDateLong(value) {
    const date = asDate(value);
    if (!date) return "—";
    return `${date.getDate()}-${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
  }

  function formatKioskDate(value) {
    const date = asDate(value || new Date());
    if (!date) return "—";
    return `${date.getDate()}-${MONTHS[date.getMonth()]}, ${WEEKDAYS[date.getDay()]}`;
  }

  function debounce(fn, wait = 300) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function initials(name) {
    return String(name || "F")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("");
  }

  function toast(message, type = "info") {
    let container = document.getElementById("toastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "toastContainer";
      container.className = "toast-container";
      document.body.appendChild(container);
    }
    const item = document.createElement("div");
    item.className = "toast toast-" + type;
    item.textContent = message;
    container.appendChild(item);
    setTimeout(() => {
      item.classList.add("toast-out");
      setTimeout(() => item.remove(), 250);
    }, 3200);
  }

  window.ARM_UTILS = {
    escapeHtml,
    statusLabel,
    statusClass,
    formatDate,
    formatDateLong,
    formatKioskDate,
    debounce,
    initials,
    toast,
  };
})();
