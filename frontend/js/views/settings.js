// Settings — SME Business Details, Editable Unit Economics & Demo Reset

import { icon } from "../icons.js";
import { apiFetch, escapeHtml, showToast, store } from "../store.js";

export function renderSettings(mount) {
  const s = store.data.settings || {};
  const hubs = store.data.hubs || [];

  const rev = Number(s.revenue_per_kg || 45);
  const air = Number(s.airline_cost_per_kg || 30);
  const gm = rev - air;
  const gmPct = rev > 0 ? ((gm / rev) * 100).toFixed(1) : "0.0";

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Visibility & Strategy</span><span>/</span><span style="color:#0F172A;font-weight:600">Settings</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">Platform & SME Settings</h1>
        <p class="page-subtitle">Configure SME company details, editable admin unit economics assumptions, and mock airline integration.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" id="st-reset-btn">${icon("refresh", 15)} Reset Demo Database</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Admin Unit Economics Assumptions</h3>
            <p class="card-subtitle">Controls Analytics waterfall & indicative booking pricing across the app</p>
          </div>
          <span class="badge badge-emerald">GM: ₹${gm.toFixed(0)}/kg (${gmPct}%)</span>
        </div>
        <div class="card-body">
          <form id="st-econ-form" class="form-grid">
            <div class="form-field">
              <label class="form-label">SME Revenue per kg (₹)</label>
              <input id="st-rev" type="number" step="0.5" min="10" class="input" value="${s.revenue_per_kg}" required />
            </div>
            <div class="form-field">
              <label class="form-label">Airline Belly Cost per kg (₹)</label>
              <input id="st-air" type="number" step="0.5" min="5" class="input" value="${s.airline_cost_per_kg}" required />
            </div>
            <div class="form-field">
              <label class="form-label">Hub Handling Cost per kg (₹)</label>
              <input id="st-hub" type="number" step="0.5" min="0" class="input" value="${s.hub_handling_per_kg}" required />
            </div>
            <div class="form-field">
              <label class="form-label">Last-Mile Delivery Cost per kg (₹)</label>
              <input id="st-lm" type="number" step="0.5" min="0" class="input" value="${s.last_mile_per_kg}" required />
            </div>
            <div class="form-field">
              <label class="form-label">Volumetric Divisor (cm³ / kg)</label>
              <input id="st-div" type="number" min="3000" max="7000" class="input" value="${s.volumetric_divisor}" required />
            </div>
            <div class="form-field full">
              <label class="form-label">Airline Capacity Feed Mode</label>
              <input id="st-feed" class="input" value="${escapeHtml(s.airline_feed_mode)}" readonly />
            </div>
            <div class="form-field full" style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-indigo">Save Unit Economics</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">SME Business Profile</h3>
            <p class="card-subtitle">Active SME shipper details for bookings & digital AWBs</p>
          </div>
          <span class="badge badge-indigo">Growth SME</span>
        </div>
        <div class="card-body">
          <form id="st-sme-form" class="form-grid">
            <div class="form-field full">
              <label class="form-label">Registered Business Name</label>
              <input id="st-cname" class="input" value="${escapeHtml(s.sme_company_name)}" required />
            </div>
            <div class="form-field">
              <label class="form-label">GSTIN</label>
              <input id="st-gstin" class="input mono" value="${escapeHtml(s.sme_gstin)}" required />
            </div>
            <div class="form-field">
              <label class="form-label">Default Origin Hub</label>
              <select id="st-defhub" class="select">
                ${hubs.map((h) => `<option value="${h.code}" ${h.code === s.sme_default_hub ? "selected" : ""}>${escapeHtml(h.city)} (${h.code})</option>`).join("")}
              </select>
            </div>
            <div class="form-field full">
              <label class="form-label">Primary Dispatch Address</label>
              <input id="st-addr" class="input" value="${escapeHtml(s.sme_address)}" required />
            </div>
            <div class="form-field full" style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Update SME Profile</button>
            </div>
          </form>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Airline & Logistics Partner Integration Architecture</h3>
          <p class="card-subtitle">Adapter readiness for future authorized carrier feeds</p>
        </div>
        <span class="badge badge-sky">Mock Adapter Active</span>
      </div>
      <div class="card-body" style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;">
        <div style="border:1px solid #E2E8F0;border-radius:10px;padding:14px;">
          <div style="font-weight:700;color:#0B1F3B">IndiGo Cargo (6E) — Mock Adapter</div>
          <div class="helper-text" style="margin-top:4px">Simulated passenger belly capacity & flight schedule feed. Modular adapter ready for authorized airline API / NDC integration.</div>
        </div>
        <div style="border:1px solid #E2E8F0;border-radius:10px;padding:14px;">
          <div style="font-weight:700;color:#0B1F3B">First/Last-Mile Fleet Partners</div>
          <div class="helper-text" style="margin-top:4px">${(store.data.delivery_partners || []).length} regional EV & cargo van partners configured across Tier-2/3 & metro hubs.</div>
        </div>
        <div style="border:1px solid #E2E8F0;border-radius:10px;padding:14px;">
          <div style="font-weight:700;color:#0B1F3B">SQLite Persistence Layer</div>
          <div class="helper-text" style="margin-top:4px">All bookings, hub scans, batches, manifests, and milestone progressions persist across reloads.</div>
        </div>
      </div>
    </div>
  `;

  mount.querySelector("#st-econ-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/settings", {
        method: "POST",
        body: JSON.stringify({
          revenue_per_kg: Number(mount.querySelector("#st-rev").value),
          airline_cost_per_kg: Number(mount.querySelector("#st-air").value),
          hub_handling_per_kg: Number(mount.querySelector("#st-hub").value),
          last_mile_per_kg: Number(mount.querySelector("#st-lm").value),
          volumetric_divisor: Number(mount.querySelector("#st-div").value),
        }),
      });
      showToast("Unit economics updated across Analytics & Booking quotes", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  mount.querySelector("#st-sme-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/settings", {
        method: "POST",
        body: JSON.stringify({
          sme_company_name: mount.querySelector("#st-cname").value.trim(),
          sme_gstin: mount.querySelector("#st-gstin").value.trim(),
          sme_default_hub: mount.querySelector("#st-defhub").value,
          sme_address: mount.querySelector("#st-addr").value.trim(),
        }),
      });
      showToast("SME business profile saved", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  mount.querySelector("#st-reset-btn")?.addEventListener("click", async () => {
    try {
      await apiFetch("/api/reset", { method: "POST", body: JSON.stringify({}) });
      store.booking.step = 1;
      store.booking.confirmedShipment = null;
      store.selectedShipmentId = "BC-2026-1024";
      showToast("Demo database reset to clean initial scenario", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
