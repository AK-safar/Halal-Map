class VisitorTrackerMinimal {
  constructor() {
    this.API_URL = "api/analytics.php";
    if (window.location.pathname.includes("/aplus_studios/")) {
      this.API_URL = "../api/analytics.php";
    }
    this.debugEnabled = this.isDebugEnabled();
    this._consented = false;
  }

  isDebugEnabled() {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("analyticsDebug") === "1") {
      localStorage.setItem("analytics_debug", "1");
      return true;
    }
    return localStorage.getItem("analytics_debug") === "1";
  }

  debugLog(message, payload = null) {
    if (!this.debugEnabled) return;
    if (payload !== null) {
      console.log("[Analytics Debug]", message, payload);
    } else {
      console.log("[Analytics Debug]", message);
    }
  }

  async init() {
    if (this._consented) return true;
    const consent = this.getExistingConsent();
    if (!consent || !consent.analytics) {
      this.debugLog("Tracker skipped — no analytics consent");
      return false;
    }
    this._consented = true;
    try {
      this.ensureSession();
      this.debugLog("Tracker initialized", { api: this.API_URL, page: window.location.href });
      await this.trackVisitor();
      return true;
    } catch (error) {
      console.warn("Tracker error:", error);
      return false;
    }
  }

  getExistingConsent() {
    const match = document.cookie.match(/(?:^|;\s*)aplus_cookie_consent=([^;]*)/);
    if (!match) return null;
    try {
      return JSON.parse(decodeURIComponent(match[1]));
    } catch (_) {
      return null;
    }
  }

  ensureSession() {
    if (!sessionStorage.getItem("ase_session_id")) {
      sessionStorage.setItem("ase_session_id", this.generateId());
      sessionStorage.setItem("ase_session_start", new Date().toISOString());
    }
  }

  generateId() {
    return "s_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
  }

  async getVisitorData() {
    try {
      const resp = await fetch("https://ipinfo.io/json", {
        signal: AbortSignal.timeout(3000),
      });
      if (resp.ok) {
        const d = await resp.json();
        return { ip: d.ip || "Unknown", city: d.city || "Unknown", country: d.country || "Unknown" };
      }
    } catch (_) {}
    return { ip: "Unknown", city: "Unknown", country: "Unknown" };
  }

  getGroupAndPage() {
    const url = window.location.href;
    const path = window.location.pathname;
    let group = "website";
    let page = path.split("/").pop().replace(/\.html$/, "") || "home";

    if (path.includes("/aplus_studios/")) {
      group = "aplus_studio";
    } else if (path.includes("map.html") || path.includes("/map/")) {
      group = "map";
    }

    if (path.includes("/aplus_studios/")) {
      const file = path.split("/").pop().replace(/\.html$/, "");
      const pageMap = {
        "DesignCreator": "Design Creator",
        "Ideation": "Ideation",
        "3d_generator": "3D Generator",
        "light_lab": "LightLab",
        "Recorder": "Recorder",
      };
      page = pageMap[file] || file;
    }

    return { group, page };
  }

  getOS() {
    const ua = navigator.userAgent;
    if (ua.includes("Windows")) return "Windows";
    if (ua.includes("Mac OS")) return "macOS";
    if (ua.includes("iPhone") || ua.includes("iPad")) return "iOS";
    if (ua.includes("Android")) return "Android";
    if (ua.includes("Linux")) return "Linux";
    return "Unknown";
  }

  getDeviceType() {
    const ua = navigator.userAgent;
    if (/(tablet|ipad|playbook|silk)|(android(?!.*mobile))/i.test(ua)) return "tablet";
    if (/Mobile|iPhone|iPod|Android|BlackBerry|webOS/i.test(ua)) return "mobile";
    return "desktop";
  }

  getTrafficSource() {
    const ref = document.referrer || "";
    if (!ref) return "direct";
    const search = ["google.", "bing.", "yahoo.", "duckduckgo.", "baidu.", "yandex."];
    for (const s of search) { if (ref.includes(s)) return "search"; }
    const social = ["facebook.", "twitter.", "x.com", "instagram.", "linkedin.", "pinterest.", "tiktok."];
    for (const s of social) { if (ref.includes(s)) return "social"; }
    return "referral";
  }

  getBrowserName() {
    const ua = navigator.userAgent;
    if (ua.includes("Firefox/")) return "Firefox";
    if (ua.includes("Edg/")) return "Edge";
    if (ua.includes("Chrome/")) return "Chrome";
    if (ua.includes("Safari/")) return "Safari";
    return "Unknown";
  }

  getConsentStatus() {
    const consent = this.getExistingConsent();
    return consent ? (consent.status || "Unknown") : "No Choice";
  }

  async updatePreciseLocation(lat, lng, city, country) {
    if (!this._consented) return;
    this._gpsLat = String(lat);
    this._gpsLng = String(lng);
    this._gpsCity = city;
    this._gpsCountry = country;

    const gp = this.getGroupAndPage();
    const data = {
      group: gp.group,
      page: gp.page,
      ip_address: "Unknown",
      country: country || "",
      city: city || "",
      latitude: String(lat),
      longitude: String(lng),
      device_info: navigator.userAgent,
      browser_name: this.getBrowserName(),
      os: this.getOS(),
      device_type: this.getDeviceType(),
      screen_res: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language || "",
      referrer_url: document.referrer || "",
      traffic_source: "gps_fix",
      page_url: window.location.href,
      session_id: sessionStorage.getItem("ase_session_id") || "",
      session_start: sessionStorage.getItem("ase_session_start") || "",
      timestamp: new Date().toISOString(),
      consent_status: this.getConsentStatus(),
    };

    try {
      const resp = await fetch(this.API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Analytics-Debug": this.debugEnabled ? "1" : "0",
        },
        body: JSON.stringify(data),
      });
      this.debugLog("GPS location update sent", { ok: resp.ok, status: resp.status });
    } catch (_) {}
  }

  async trackVisitor() {
    if (!this._consented) return;
    const loc = await this.getVisitorData();
    const gp = this.getGroupAndPage();

    const data = {
      group: gp.group,
      page: gp.page,
      ip_address: loc.ip || "Unknown",
      country: this._gpsCountry || loc.country || "",
      city: this._gpsCity || loc.city || "",
      latitude: this._gpsLat || "",
      longitude: this._gpsLng || "",
      device_info: navigator.userAgent,
      browser_name: this.getBrowserName(),
      os: this.getOS(),
      device_type: this.getDeviceType(),
      screen_res: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language || "",
      referrer_url: document.referrer || "",
      traffic_source: this.getTrafficSource(),
      page_url: window.location.href,
      session_id: sessionStorage.getItem("ase_session_id") || "",
      session_start: sessionStorage.getItem("ase_session_start") || "",
      timestamp: new Date().toISOString(),
      consent_status: this.getConsentStatus(),
    };

    this.debugLog("Sending analytics event", data);
    const resp = await fetch(this.API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Analytics-Debug": this.debugEnabled ? "1" : "0",
      },
      body: JSON.stringify(data),
    });

    if (!resp.ok) throw new Error("Server responded with " + resp.status);
    const body = await resp.json().catch(() => ({}));
    window.__analyticsLastTrack = {
      sentAt: new Date().toISOString(),
      request: data,
      response: body,
    };
    this.debugLog("Analytics event response", body);
  }
}

window.VisitorTrackerMinimal = VisitorTrackerMinimal;

window._tracker = null;
