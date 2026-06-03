/**
 * A+ Studios Professional GDPR Cookie Consent System
 * Handles consent management, UI injection, and cookie persistence.
 */

(function () {
  "use strict";

  const CONSENT_COOKIE_NAME = "aplus_cookie_consent";
  const CONSENT_EXPIRY_DAYS = 365;
  const POLICY_VERSION = "1.0";

  // External Logging Endpoint (Google Apps Script Web App URL)
  const GOOGLE_SHEET_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbz_XXXXXXXXXXXX/exec";

  function getPrivacyPolicyLink() {
    const isSubfolder = window.location.pathname.includes("/aplus_studios/");
    return isSubfolder ? "../privacy_policy.html" : "privacy_policy.html";
  }

  const translations = {
    de: {
      title: "Cookie-Einstellungen",
      text: `Wir verwenden Cookies, um Ihre Erfahrung zu verbessern, die Website-Nutzung zu analysieren und personalisierte Inhalte bereitzustellen. Weitere Informationen finden Sie in unserer <a href="${getPrivacyPolicyLink()}">Datenschutzerklärung</a>.`,
      acceptAll: "Alle akzeptieren",
      rejectAll: "Alle ablehnen",
      settings: "Einstellungen anpassen",
      saveSettings: "Einstellungen speichern",
      essential: "Notwendig",
      essentialDesc: "Erforderlich für die Grundfunktionen der Website.",
      analytics: "Analyse",
      analyticsDesc:
        "Hilft uns zu verstehen, wie Besucher mit der Website interagieren.",
      marketing: "Marketing",
      marketingDesc: "Wird verwendet, um relevante Werbung anzuzeigen.",
    },
    en: {
      title: "Cookie Settings",
      text: `We use cookies to enhance your experience, analyze site usage, and provide personalized content. For more information, please see our <a href="${getPrivacyPolicyLink()}">Privacy Policy</a>.`,
      acceptAll: "Accept All",
      rejectAll: "Reject All",
      settings: "Adjust Settings",
      saveSettings: "Save Settings",
      essential: "Essential",
      essentialDesc: "Required for basic site functionality.",
      analytics: "Analytics",
      analyticsDesc: "Helps us understand how visitors interact with the site.",
      marketing: "Marketing",
      marketingDesc: "Used to show you relevant advertisements.",
    },
    ar: {
      title: "إعدادات ملفات تعريف الارتباط",
      text: `نستخدم ملفات تعريف الارتباط لتحسين تجربتك وتحليل استخدام الموقع وتقديم محتوى مخصص. لمزيد من المعلومات، يرجى الاطلاع على <a href="${getPrivacyPolicyLink()}">سياسة الخصوصية</a>.`,
      acceptAll: "قبول الكل",
      rejectAll: "رفض الكل",
      settings: "تعديل الإعدادات",
      saveSettings: "حفظ الإعدادات",
      essential: "ضروري",
      essentialDesc: "مطلوب للوظائف الأساسية للموقع.",
      analytics: "التحليلات",
      analyticsDesc: "يساعدنا على فهم كيفية تفاعل الزوار مع الموقع.",
      marketing: "التسويق",
      marketingDesc: "يستخدم لعرض الإعلانات ذات الصلة.",
    },
  };

  function getLanguage() {
    const lang =
      localStorage.getItem("aplus-language") ||
      localStorage.getItem("language") ||
      "de";
    return translations[lang] ? lang : "de";
  }

  function setCookie(name, value, days) {
    let expires = "";
    if (days) {
      const date = new Date();
      date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
      expires = "; expires=" + date.toUTCString();
    }
    document.cookie =
      name +
      "=" +
      (encodeURIComponent(JSON.stringify(value)) || "") +
      expires +
      "; path=/; SameSite=Lax";
  }

  function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(";");
    for (let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) == " ") c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) == 0) {
        try {
          return JSON.parse(
            decodeURIComponent(c.substring(nameEQ.length, c.length)),
          );
        } catch (e) {
          return null;
        }
      }
    }
    return null;
  }

  function init() {
    const existingConsent = getCookie(CONSENT_COOKIE_NAME);
    if (existingConsent && existingConsent.policyVersion === POLICY_VERSION) {
      applyConsent(existingConsent);
      // If consent exists, don't show banner
      return;
    }

    // If no consent or old policy version, show banner
    injectBanner();
  }

  function injectBanner() {
    const lang = getLanguage();
    const t = translations[lang];

    const bannerHtml = `
            <div id="aplus-cookie-banner">
                <div class="banner-header">
                    <div class="banner-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"></path><path d="M8.5 8.5v.01"></path><path d="M16 15.5v.01"></path><path d="M12 12v.01"></path><path d="M11 17v.01"></path><path d="M7 14v.01"></path></svg>
                    </div>
                    <h3>${t.title}</h3>
                </div>
                <div class="banner-text">
                    ${t.text}
                </div>
                <div class="banner-actions">
                    <div class="primary-actions">
                        <button class="btn-accept" id="aplus-cookie-accept-all">${t.acceptAll}</button>
                        <button class="btn-reject" id="aplus-cookie-reject-all">${t.rejectAll}</button>
                    </div>
                    <button class="btn-settings" id="aplus-cookie-toggle-settings">${t.settings}</button>
                </div>

                <div id="aplus-cookie-settings">
                    <div class="setting-item">
                        <div class="setting-info">
                            <h4>${t.essential}</h4>
                            <p>${t.essentialDesc}</p>
                        </div>
                        <label class="aplus-switch">
                            <input type="checkbox" checked disabled>
                            <span class="aplus-slider"></span>
                        </label>
                    </div>
                    <div class="setting-item">
                        <div class="setting-info">
                            <h4>${t.analytics}</h4>
                            <p>${t.analyticsDesc}</p>
                        </div>
                        <label class="aplus-switch">
                            <input type="checkbox" id="aplus-cookie-analytics" checked>
                            <span class="aplus-slider"></span>
                        </label>
                    </div>
                    <div class="setting-item">
                        <div class="setting-info">
                            <h4>${t.marketing}</h4>
                            <p>${t.marketingDesc}</p>
                        </div>
                        <label class="aplus-switch">
                            <input type="checkbox" id="aplus-cookie-marketing">
                            <span class="aplus-slider"></span>
                        </label>
                    </div>
                    <button class="save-settings-btn" id="aplus-cookie-save-settings">${t.saveSettings}</button>
                </div>
            </div>
        `;

    const wrapper = document.createElement("div");
    wrapper.innerHTML = bannerHtml;
    document.body.appendChild(wrapper.firstElementChild);

    setTimeout(() => {
      const banner = document.getElementById("aplus-cookie-banner");
      if (banner) banner.classList.add("active");
    }, 500);

    setupEventListeners();
  }

  function setupEventListeners() {
    document
      .getElementById("aplus-cookie-accept-all")
      .addEventListener("click", () => {
        saveConsent(
          { essential: true, analytics: true, marketing: true },
          "accepted",
        );
      });

    document
      .getElementById("aplus-cookie-reject-all")
      .addEventListener("click", () => {
        saveConsent(
          { essential: true, analytics: false, marketing: false },
          "rejected",
        );
      });

    document
      .getElementById("aplus-cookie-toggle-settings")
      .addEventListener("click", function () {
        const settings = document.getElementById("aplus-cookie-settings");
        settings.classList.toggle("active");
        this.style.display = "none";
      });

    document
      .getElementById("aplus-cookie-save-settings")
      .addEventListener("click", () => {
        const analytics = document.getElementById(
          "aplus-cookie-analytics",
        ).checked;
        const marketing = document.getElementById(
          "aplus-cookie-marketing",
        ).checked;
        saveConsent({ essential: true, analytics, marketing }, "accepted");
      });
  }

  function saveConsent(consent, status) {
    consent.status = status;
    consent.timestamp = new Date().toISOString();
    consent.policyVersion = POLICY_VERSION;

    // Save metadata for external logging
    consent.url = window.location.href;
    consent.userAgent = navigator.userAgent;

    setCookie(CONSENT_COOKIE_NAME, consent, CONSENT_EXPIRY_DAYS);
    applyConsent(consent);
    logConsentToExternalSheet(consent); // External log
    hideBanner();
  }

  function logConsentToExternalSheet(consent) {
    if (
      !GOOGLE_SHEET_ENDPOINT ||
      GOOGLE_SHEET_ENDPOINT.includes("XXXXXXXXXXXX")
    ) {
      console.warn("External logging endpoint not configured.");
      return;
    }

    const data = {
      status: consent.status,
      timestamp: consent.timestamp,
      url: consent.url,
      userAgent: consent.userAgent,
      policyVersion: consent.policyVersion,
      analytics: consent.analytics,
      marketing: consent.marketing,
    };

    // Use fetch with 'no-cors' if the Google Apps Script doesn't support CORS preflight
    // But Google Apps Script web apps usually handle simple POSTs well
    fetch(GOOGLE_SHEET_ENDPOINT, {
      method: "POST",
      mode: "no-cors", // Essential for Google Apps Script cross-domain
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }).catch((err) => {
      console.error("Failed to log consent externally:", err);
    });
  }

  function hideBanner() {
    const banner = document.getElementById("aplus-cookie-banner");
    if (banner) {
      banner.classList.remove("active");
      setTimeout(() => {
        banner.remove();
      }, 600);
    }
  }

  function applyConsent(consent) {
    console.log("Applying cookie consent:", consent);

    window.dataLayer = window.dataLayer || [];
    function gtag() {
      dataLayer.push(arguments);
    }

    if (consent.analytics) {
      gtag("consent", "update", {
        analytics_storage: "granted",
        ad_storage: consent.marketing ? "granted" : "denied",
        functionality_storage: "granted",
        personalization_storage: "granted",
        security_storage: "granted",
      });
      loadTrackingScripts();

      // Proactively trigger visitor tracking if it exists
      triggerVisitorTracking();
    } else {
      gtag("consent", "update", {
        analytics_storage: "denied",
        ad_storage: "denied",
      });
    }
  }

  function triggerVisitorTracking() {
    let attempts = 0;
    const maxAttempts = 20;

    const checkAndTrack = () => {
      if (window.VisitorTrackerMinimal) {
        const t = window._tracker;
        if (t && typeof t.init === 'function') {
          t.init();
        } else {
          const tracker = new window.VisitorTrackerMinimal();
          window._tracker = tracker;
          tracker.init();
        }
      } else if (attempts < maxAttempts) {
        attempts++;
        setTimeout(checkAndTrack, 100);
      }
    };

    checkAndTrack();
  }

  function loadTrackingScripts() {
    // Find all scripts marked as analytics and load them
    const scripts = document.querySelectorAll(
      'script[type="text/plain"][data-category="analytics"]',
    );
    scripts.forEach((oldScript) => {
      const newScript = document.createElement("script");
      Array.from(oldScript.attributes).forEach((attr) => {
        if (attr.name !== "type") {
          newScript.setAttribute(attr.name, attr.value);
        }
      });
      newScript.type = "text/javascript";
      newScript.innerHTML = oldScript.innerHTML;
      oldScript.parentNode.replaceChild(newScript, oldScript);
    });
  }

  // Run on load
  if (
    document.readyState === "complete" ||
    document.readyState === "interactive"
  ) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();
