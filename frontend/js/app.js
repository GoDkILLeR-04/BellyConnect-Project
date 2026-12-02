// Main Application Shell, Role Switcher, Global Search, Notifications & Router

import { brandLogoSvg, icon } from "./icons.js";
import {
  escapeHtml,
  formatDateTime,
  getActiveUser,
  loadInitialState,
  NAV_ITEMS,
  navigate,
  openModal,
  ROLES,
  setRole,
  store,
  subscribe,
} from "./store.js";
import { renderAnalytics } from "./views/analytics.js";
import { renderBooking } from "./views/booking.js";
import { renderConsolidation } from "./views/consolidation.js";
import { renderFlights } from "./views/flights.js";
import { renderHubs } from "./views/hubs.js";
import { renderOverview } from "./views/overview.js";
import { renderSettings } from "./views/settings.js";
import { renderShipments } from "./views/shipments.js";
import { renderTracking } from "./views/tracking.js";

const VIEW_MAP = {
  overview: renderOverview,
  book: renderBooking,
  shipments: renderShipments,
  hubs: renderHubs,
  flights: renderFlights,
  consolidation: renderConsolidation,
  tracking: renderTracking,
  analytics: renderAnalytics,
  settings: renderSettings,
};

function renderApp() {
  const root = document.getElementById("app");
  if (!root) return;

  if (!store.data) {
    root.innerHTML = `
      <div class="boot-loader">
        <div class="boot-spinner"></div>
        <div class="boot-text">Connecting to BellyConnect Network...</div>
      </div>
    `;
    return;
  }

  const user = getActiveUser();
  const shipments = store.data.shipments || [];
  const activeCount = shipments.filter((s) => s.status !== "Delivered").length;
  const feed = store.data.operational_feed || [];
  const sections = ["Operations", "Network & Capacity", "Visibility & Strategy"];

  root.innerHTML = `
    <aside class="sidebar ${store.sidebarOpen ? "open" : ""}" id="bc-sidebar">
      <div class="sidebar-brand">
        ${brandLogoSvg()}
        <div>
          <div class="brand-title">BellyConnect</div>
          <div class="brand-tagline">SME Air Cargo Network</div>
        </div>
      </div>

      <div class="role-box">
        <div class="role-box-label">Demo Role Switcher</div>
        <div class="role-pills">
          ${ROLES.map((r) => `
            <button class="role-pill ${store.role === r.id ? "active" : ""}" data-role="${r.id}" title="${escapeHtml(r.fullName)}">
              ${escapeHtml(r.label)}
            </button>
          `).join("")}
        </div>
      </div>

      <nav class="nav-scroll" aria-label="Primary Navigation">
        ${sections.map((sec) => `
          <div class="nav-section-label">${escapeHtml(sec)}</div>
          ${NAV_ITEMS.filter((n) => n.section === sec).map((item) => {
            const badge = item.id === "shipments" ? activeCount : null;
            return `
              <button class="nav-item ${store.route === item.id ? "active" : ""}" data-nav="${item.id}">
                <span class="nav-item-left">${icon(item.icon, 16)} <span>${escapeHtml(item.label)}</span></span>
                ${badge !== null ? `<span class="nav-badge">${badge}</span>` : ""}
              </button>
            `;
          }).join("")}
        `).join("")}
      </nav>

      <div class="sidebar-footer">
        <div class="sim-chip-dark">
          <span class="pulse-dot"></span>
          <span>Simulated 6E Demo Mode</span>
        </div>
        <div style="margin-top:8px;font-size:11px;color:#64748B;">
          Connecting Indian SMEs to the speed of air cargo.
        </div>
      </div>
    </aside>

    <div class="main-column">
      <header class="topbar">
        <div class="topbar-left">
          <button class="mobile-menu-btn" id="bc-menu-toggle" aria-label="Toggle Menu">${icon("menu", 18)}</button>
          <div class="search-wrap">
            ${icon("search", 15)}
            <input id="bc-global-search" class="search-input" placeholder="Search shipment ID (e.g. BC-2026-1024), city, or flight..." value="${escapeHtml(store.searchQuery)}" />
          </div>
        </div>

        <div class="topbar-right">
          <button class="btn btn-outline btn-sm" id="bc-demo-guide-btn">${icon("sparkles", 14)} Demo Guide</button>
          <span class="sim-pill">● Simulated Capacity & Rates</span>
          <button class="icon-btn" id="bc-notif-btn" aria-label="Operational Notifications">
            ${icon("bell", 16)}
            <span class="notif-count">${Math.min(9, feed.length)}</span>
          </button>
          <div class="profile-chip">
            <div class="avatar">${escapeHtml(user.name.split(" ").map((p) => p[0]).join("").slice(0, 2))}</div>
            <div class="profile-meta">
              <span class="profile-name">${escapeHtml(user.name)}</span>
              <span class="profile-role">${escapeHtml(ROLES.find((r) => r.id === store.role)?.fullName || user.title)}</span>
            </div>
          </div>
        </div>
      </header>

      <main class="page-container" id="page-mount"></main>
    </div>
  `;

  // Wire shell interactions
  root.querySelectorAll("button[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.nav));
  });

  root.querySelectorAll("button[data-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextRole = btn.dataset.role;
      setRole(nextRole);
      const roleCfg = ROLES.find((r) => r.id === nextRole);
      if (roleCfg) navigate(roleCfg.defaultView);
    });
  });

  root.querySelector("#bc-menu-toggle")?.addEventListener("click", () => {
    store.sidebarOpen = !store.sidebarOpen;
    renderApp();
  });

  const searchInput = root.querySelector("#bc-global-search");
  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const val = searchInput.value.trim();
      store.searchQuery = val;
      const exact = shipments.find((s) => s.id.toLowerCase() === val.toLowerCase());
      if (exact) {
        navigate("tracking", { shipmentId: exact.id });
      } else {
        store.shipmentFilters.search = val;
        navigate("shipments");
      }
    }
  });

  root.querySelector("#bc-notif-btn")?.addEventListener("click", () => {
    openModal({
      title: "Recent Operational Alerts (Simulated)",
      bodyHtml: `
        <div class="feed-list">
          ${feed.slice(0, 10).map((ev) => `
            <div class="feed-item">
              <span class="feed-dot"></span>
              <div>
                <div style="font-size:13px;font-weight:500">${escapeHtml(ev.message)}</div>
                <div class="helper-text">${formatDateTime(ev.timestamp)}</div>
              </div>
            </div>
          `).join("")}
        </div>
      `,
    });
  });

  root.querySelector("#bc-demo-guide-btn")?.addEventListener("click", () => {
    const close = openModal({
      title: "End-to-End Demo Scenario: Coimbatore → Delhi (100 kg Auto Parts)",
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:12px;font-size:13px;">
          <p style="margin:0;color:#475569">Follow this 10-step walkthrough to demonstrate BellyConnect end-to-end:</p>
          <ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;color:#0F172A">
            <li><strong>Book Shipment (SME Role):</strong> Go to <em>Book a Shipment</em>, click <em>Preset: Coimbatore 100 kg Auto Parts → Delhi</em>, compare routes (₹45/kg indicative), and confirm booking.</li>
            <li><strong>Hub Receipt (Hub Ops Role):</strong> Open <em>Consolidation</em> for Coimbatore (<code>CJB</code>), simulate barcode scan, and click <em>Mark Received</em> to verify weight.</li>
            <li><strong>Aggregate & Match:</strong> Combine the 100 kg shipment with existing Delhi-bound cargo (~420 kg total) and verify fit on simulated flight <code>6E-214</code>.</li>
            <li><strong>Manifest & Dispatch:</strong> Generate the consolidation batch, click <em>Create Manifest</em>, then click <em>Dispatch & Load</em>.</li>
            <li><strong>Track End-to-End:</strong> Open <em>Tracking</em> for your new <code>BC-2026-XXXX</code> ID and use <em>Advance to Next Milestone</em> through <em>Delivered</em>.</li>
          </ol>
        </div>
      `,
      footerHtml: `<button class="btn btn-indigo" id="guide-start-btn">Jump to Book a Shipment →</button>`,
    });
    document.getElementById("guide-start-btn")?.addEventListener("click", () => {
      close();
      setRole("sme");
      navigate("book");
    });
  });

  // Render active page
  const mount = root.querySelector("#page-mount");
  const renderer = VIEW_MAP[store.route] || renderOverview;
  renderer(mount);
}

subscribe(renderApp);
loadInitialState();
