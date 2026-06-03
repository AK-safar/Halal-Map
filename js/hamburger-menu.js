(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var hamburgerBtn = $("hamburger-btn");
  var drawer = $("hm-drawer");
  var backdrop = $("hm-backdrop");
  var closeBtn = $("hm-close-btn");
  var logoutBtn = $("hm-logout-btn");
  var themeBtn = $("hm-theme-btn");
  var langBtn = $("hm-lang-btn");
  var themeLabel = $("hm-theme-label");
  var langLabel = $("hm-lang-label");
  var userName = $("hm-user-name");
  var userRole = $("hm-user-role");
  var userAvatar = $("hm-avatar");
  var sectionGuest = $("hm-section-guest");
  var sectionUser = $("hm-section-user");
  var currentUser = null;

  /* ---------- Open / Close ---------- */

  function openMenu() {
    drawer.classList.add("open");
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeMenu() {
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  function toggleMenu() {
    if (drawer.classList.contains("open")) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  /* ---------- Auth Check ---------- */

  function checkAuth() {
    fetch("api/users.php?action=check")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.authenticated && d.user) {
          showUserSection(d.user);
        } else {
          showGuestSection();
        }
      })
      .catch(function () {
        showGuestSection();
      });
  }

  function showUserSection(user) {
    currentUser = user;
    if (sectionGuest) sectionGuest.classList.add("is-hidden");
    if (sectionUser) sectionUser.classList.remove("is-hidden");
    if (logoutBtn) logoutBtn.classList.remove("is-hidden");

    if (userName) userName.textContent = user.name || user.email || "Benutzer";
    if (userRole) {
      if (user.role === "admin") {
        userRole.textContent = "Administrator";
        showAdminItems();
        showNormalItems();
      } else if (user.role === "business" || user.business_owner) {
        userRole.textContent = "Business";
        showBusinessItems();
        hideNormalItems();
      } else {
        userRole.textContent = "Mitglied";
        hideBusinessItems();
        showNormalItems();
      }
    }
    if (userAvatar) {
      if (user.avatar) {
        userAvatar.innerHTML = '<img src="' + user.avatar + '" alt="Avatar" class="hm-avatar-img" />';
      } else {
        userAvatar.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      }
    }
  }

  function showGuestSection() {
    if (sectionGuest) sectionGuest.classList.remove("is-hidden");
    if (sectionUser) sectionUser.classList.add("is-hidden");
    if (logoutBtn) logoutBtn.classList.add("is-hidden");
    if (userName) userName.textContent = "Gast";
    if (userRole) userRole.textContent = "";
  }

  function showBusinessItems() {
    document.querySelectorAll(".hm-item-business").forEach(function (el) {
      el.classList.remove("is-hidden");
    });
  }

  function showAdminItems() {
    showBusinessItems();
    document.querySelectorAll(".hm-item-admin").forEach(function (el) {
      el.classList.remove("is-hidden");
    });
  }

  /* ---------- User Info Click → Settings ---------- */

  function handleUserInfoClick() {
    closeMenu();
    if (currentUser && (currentUser.role === "business" || currentUser.business_owner)) {
      window.location.href = "dashboard.php";
    } else {
      window.location.href = "user.php?tab=profile";
    }
  }

  /* ---------- Logout ---------- */

  function handleLogout(e) {
    e.preventDefault();
    fetch("api/users.php?action=logout", { method: "GET" })
      .then(function () {
        closeMenu();
        window.location.href = "access.php";
      })
      .catch(function () {
        window.location.href = "access.php";
      });
  }

  /* ---------- Theme Toggle ---------- */

  function getCurrentTheme() {
    var saved = localStorage.getItem("halal_theme") || localStorage.getItem("halal_user_theme");
    if (saved === "light") return "light";
    if (saved === "dark") return "dark";
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function toggleTheme() {
    var current = getCurrentTheme();
    var next = current === "light" ? "dark" : "light";
    localStorage.setItem("halal_theme", next);
    localStorage.setItem("halal_user_theme", next);
    if (next === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    updateThemeLabel(next);
    if (typeof setMapTheme === "function") setMapTheme(next);
  }

  function updateThemeLabel(theme) {
    if (themeLabel) {
      themeLabel.textContent = theme === "light" ? "Hell" : "Dunkel";
    }
  }

  /* ---------- Language Toggle ---------- */

  function getCurrentLang() {
    return localStorage.getItem("halal_lang") || document.documentElement.lang || "de";
  }

  function toggleLang() {
    var current = getCurrentLang().slice(0, 2);
    var next = current === "de" ? "en" : "de";
    localStorage.setItem("halal_lang", next);
    window.location.reload();
  }

  function updateLangLabel() {
    if (langLabel) {
      var current = getCurrentLang().slice(0, 2);
      langLabel.textContent = current === "de" ? "EN" : "DE";
    }
  }

  /* ---------- Cookie Settings ---------- */

  function openCookieSettings(e) {
    e.preventDefault();
    closeMenu();
    if (window.showSettingsModal) {
      setTimeout(window.showSettingsModal, 400);
    } else if (typeof showSettingsModal === "function") {
      setTimeout(showSettingsModal, 400);
    }
  }

  /* ---------- Nav drawer-action clicks: close menu first ---------- */

  var nav = $("hm-nav");
  if (nav) {
    nav.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-action]");
      if (trigger) {
        closeMenu();
      }
    });
  }

  /* ---------- Keyboard & Outside Click ---------- */

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drawer.classList.contains("open")) {
      closeMenu();
    }
  });

  backdrop.addEventListener("click", closeMenu);

  /* ---------- Event Binding ---------- */

  if (hamburgerBtn) hamburgerBtn.addEventListener("click", toggleMenu);
  if (closeBtn) closeBtn.addEventListener("click", closeMenu);
  if (logoutBtn) logoutBtn.addEventListener("click", handleLogout);
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
  if (langBtn) langBtn.addEventListener("click", toggleLang);

  var userInfo = $("hm-user-info");
  if (userInfo) userInfo.addEventListener("click", handleUserInfoClick);

  var cookieLink = $("hm-cookie-settings");
  if (cookieLink) cookieLink.addEventListener("click", openCookieSettings);

  /* ---------- Touch swipe to close ---------- */

  var startX = 0;
  drawer.addEventListener("touchstart", function (e) {
    startX = e.touches[0].clientX;
  }, { passive: true });

  drawer.addEventListener("touchmove", function (e) {
    if (!drawer.classList.contains("open")) return;
    var dx = e.touches[0].clientX - startX;
    if (dx < -40) {
      closeMenu();
    }
  }, { passive: true });

  /* ---------- Init ---------- */

  function init() {
    var theme = getCurrentTheme();
    updateThemeLabel(theme);
    updateLangLabel();

    hideBusinessItems();
    hideAdminItems();
    hideNormalItems();
    checkAuth();
  }

  function hideBusinessItems() {
    document.querySelectorAll(".hm-item-business").forEach(function (el) {
      el.classList.add("is-hidden");
    });
  }

  function hideAdminItems() {
    document.querySelectorAll(".hm-item-admin").forEach(function (el) {
      el.classList.add("is-hidden");
    });
  }

  function showNormalItems() {
    document.querySelectorAll(".hm-item-normal").forEach(function (el) {
      el.classList.remove("is-hidden");
    });
  }

  function hideNormalItems() {
    document.querySelectorAll(".hm-item-normal").forEach(function (el) {
      el.classList.add("is-hidden");
    });
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
