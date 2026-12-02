// 3-Step SME Shipment Booking Wizard

import { icon } from "../icons.js";
import { apiFetch, escapeHtml, formatINR, formatTimeShort, navigate, notify, showToast, store } from "../store.js";

export function renderBooking(mount) {
  const hubs = store.data.hubs || [];
  const categories = store.data.categories || [];
  const b = store.booking;

  const volWeight = (((b.length_cm * b.width_cm * b.height_cm) / Number(store.data.settings.volumetric_divisor || 5000)) * b.packages).toFixed(1);
  const chargeableWeight = Math.max(Number(b.actual_weight_kg || 0), Number(volWeight)).toFixed(1);

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Operations</span><span>/</span><span style="color:#0F172A;font-weight:600">Book a Shipment</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">Book Air-Cargo Shipment</h1>
        <p class="page-subtitle">Small-batch SME cargo (10 kg–500 kg) matched to unused passenger flight belly capacity.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" id="bk-load-cjb-del">${icon("sparkles", 15)} Preset: Coimbatore 100 kg Auto Parts → Delhi</button>
      </div>
    </div>

    <div class="wizard-steps">
      <div class="wizard-step ${b.step === 1 ? "active" : (b.step > 1 ? "done" : "")}">
        <span class="step-num">${b.step > 1 ? "✓" : "1"}</span>
        <div>
          <div style="font-weight:650;font-size:13px">Shipment Details</div>
          <div style="font-size:11.5px;color:#64748B">Cities, cargo, weight & dims</div>
        </div>
      </div>
      <div class="wizard-step ${b.step === 2 ? "active" : (b.step > 2 ? "done" : "")}">
        <span class="step-num">${b.step > 2 ? "✓" : "2"}</span>
        <div>
          <div style="font-weight:650;font-size:13px">Route & Service Options</div>
          <div style="font-size:11.5px;color:#64748B">Indicative tariff & flight match</div>
        </div>
      </div>
      <div class="wizard-step ${b.step === 3 ? "active" : ""}">
        <span class="step-num">3</span>
        <div>
          <div style="font-weight:650;font-size:13px">Booking Confirmation</div>
          <div style="font-size:11.5px;color:#64748B">Breakdown, AWB & hub dispatch</div>
        </div>
      </div>
    </div>

    ${b.step === 1 ? renderStep1(b, hubs, categories, volWeight, chargeableWeight) : ""}
    ${b.step === 2 ? renderStep2(b, hubs) : ""}
    ${b.step === 3 ? renderStep3(b, hubs) : ""}
  `;

  mount.querySelector("#bk-load-cjb-del")?.addEventListener("click", () => {
    Object.assign(store.booking, {
      step: 1,
      origin_code: "CJB",
      destination_code: "DEL",
      pickup_address: "Plot 42, SIDCO Industrial Estate, Kurichi, Coimbatore 641021",
      delivery_address: "Okhla Industrial Estate Phase III, Plot 112, New Delhi 110020",
      cargo_category: "Auto parts",
      packages: 4,
      actual_weight_kg: 100,
      length_cm: 55,
      width_cm: 45,
      height_cm: 35,
      declared_value_inr: 165000,
      pickup_date: "2026-12-03",
      delivery_preference: "Standard",
      notes: "Precision CNC auto components for NCR OEM assembly",
      confirmedShipment: null,
    });
    showToast("Loaded Coimbatore → Delhi 100 kg Auto Parts demo preset", "success");
    renderBooking(mount);
  });

  if (b.step === 1) wireStep1(mount);
  if (b.step === 2) wireStep2(mount);
  if (b.step === 3) wireStep3(mount);
}

function renderStep1(b, hubs, categories, volWeight, chargeableWeight) {
  return `
    <div class="grid-asym">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Step 1 — Cargo & Pickup Details</h3>
            <p class="card-subtitle">Enter shipment specifications (10 kg – 500 kg eligible)</p>
          </div>
        </div>
        <div class="card-body">
          <form id="bk-step1-form" class="form-grid">
            <div class="form-field">
              <label class="form-label" for="bk-origin">Pickup City (Origin Hub)</label>
              <select id="bk-origin" class="select" required>
                ${hubs.map((h) => `<option value="${h.code}" ${h.code === b.origin_code ? "selected" : ""}>${escapeHtml(h.city)} (${h.code})</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="bk-dest">Destination City</label>
              <select id="bk-dest" class="select" required>
                ${hubs.map((h) => `<option value="${h.code}" ${h.code === b.destination_code ? "selected" : ""}>${escapeHtml(h.city)} (${h.code})</option>`).join("")}
              </select>
            </div>

            <div class="form-field full">
              <label class="form-label" for="bk-pickup-addr">Pickup Address</label>
              <input id="bk-pickup-addr" class="input" value="${escapeHtml(b.pickup_address)}" required />
            </div>

            <div class="form-field full">
              <label class="form-label" for="bk-deliv-addr">Delivery Address (Consignee)</label>
              <input id="bk-deliv-addr" class="input" value="${escapeHtml(b.delivery_address)}" required />
            </div>

            <div class="form-field">
              <label class="form-label" for="bk-cat">Cargo Category</label>
              <select id="bk-cat" class="select">
                ${categories.map((c) => `<option value="${escapeHtml(c)}" ${c === b.cargo_category ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
              </select>
            </div>

            <div class="form-field">
              <label class="form-label" for="bk-pref">Delivery Preference</label>
              <select id="bk-pref" class="select">
                <option value="Standard" ${b.delivery_preference === "Standard" ? "selected" : ""}>Standard Air (24–36 hrs)</option>
                <option value="Express" ${b.delivery_preference === "Express" ? "selected" : ""}>Priority Express (18–24 hrs)</option>
                <option value="Economy" ${b.delivery_preference === "Economy" ? "selected" : ""}>Consolidated Economy (36–48 hrs)</option>
              </select>
            </div>

            <div class="form-field">
              <label class="form-label" for="bk-pkgs">Number of Packages</label>
              <input id="bk-pkgs" type="number" min="1" max="100" class="input" value="${b.packages}" required />
            </div>

            <div class="form-field">
              <label class="form-label" for="bk-weight">Total Actual Weight (kg) — 10 to 500</label>
              <input id="bk-weight" type="number" min="10" max="500" step="0.5" class="input" value="${b.actual_weight_kg}" required />
              <span class="field-error" id="bk-weight-err"></span>
            </div>

            <div class="form-field full">
              <label class="form-label">Package Dimensions per Box (L × W × H in cm)</label>
              <div class="form-grid-3">
                <input id="bk-len" type="number" min="10" max="300" class="input" value="${b.length_cm}" placeholder="Length cm" required />
                <input id="bk-wid" type="number" min="10" max="300" class="input" value="${b.width_cm}" placeholder="Width cm" required />
                <input id="bk-hei" type="number" min="10" max="300" class="input" value="${b.height_cm}" placeholder="Height cm" required />
              </div>
            </div>

            <div class="form-field">
              <label class="form-label" for="bk-val">Declared Shipment Value (₹)</label>
              <input id="bk-val" type="number" min="1000" class="input" value="${b.declared_value_inr}" required />
            </div>

            <div class="form-field">
              <label class="form-label" for="bk-date">Pickup Date</label>
              <input id="bk-date" type="date" class="input" value="${escapeHtml(b.pickup_date)}" required />
            </div>

            <div class="form-field full">
              <label class="form-label" for="bk-notes">Handling / Operational Notes</label>
              <input id="bk-notes" class="input" value="${escapeHtml(b.notes)}" placeholder="e.g. Fragile, keep dry, call dock supervisor" />
            </div>

            <div class="form-field full" style="display:flex;flex-direction:row;justify-content:flex-end;gap:10px;margin-top:6px;">
              <button type="submit" class="btn btn-indigo" id="bk-step1-next">
                Find Available Flight Routes ${icon("arrowRight", 15)}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div class="card" style="align-self:start">
        <div class="card-header">
          <div>
            <h3 class="card-title">Live Payload Estimate</h3>
            <p class="card-subtitle">Volumetric & chargeable weight preview</p>
          </div>
          <span class="badge badge-sky">Indicative</span>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;">
            <span style="color:#64748B">Actual Weight</span>
            <strong class="tabular" id="bk-preview-actual">${b.actual_weight_kg} kg</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;">
            <span style="color:#64748B">Volumetric Weight (÷ 5000)</span>
            <strong class="tabular" id="bk-preview-vol">${volWeight} kg</strong>
          </div>
          <div style="border-top:1px solid #E2E8F0;padding-top:10px;display:flex;justify-content:space-between;font-size:14px;">
            <span style="font-weight:650;color:#0B1F3B">Chargeable Weight</span>
            <strong class="tabular" style="color:#4F46E5" id="bk-preview-chg">${chargeableWeight} kg</strong>
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px;font-size:12px;color:#475569;">
            <strong>How BellyConnect works:</strong> Your shipment is picked up locally, verified at the origin hub, consolidated with nearby SME cargo, and matched to spare belly capacity on passenger flights.
          </div>
        </div>
      </div>
    </div>
  `;
}

function wireStep1(mount) {
  const b = store.booking;
  const form = mount.querySelector("#bk-step1-form");
  const updatePreview = () => {
    const w = Number(mount.querySelector("#bk-weight").value || 0);
    const pkgs = Math.max(1, Number(mount.querySelector("#bk-pkgs").value || 1));
    const l = Number(mount.querySelector("#bk-len").value || 0);
    const wi = Number(mount.querySelector("#bk-wid").value || 0);
    const h = Number(mount.querySelector("#bk-hei").value || 0);
    const vw = ((l * wi * h) / Number(store.data.settings.volumetric_divisor || 5000)) * pkgs;
    const cw = Math.max(w, vw);
    mount.querySelector("#bk-preview-actual").textContent = `${w} kg`;
    mount.querySelector("#bk-preview-vol").textContent = `${vw.toFixed(1)} kg`;
    mount.querySelector("#bk-preview-chg").textContent = `${cw.toFixed(1)} kg`;
  };
  ["#bk-weight", "#bk-pkgs", "#bk-len", "#bk-wid", "#bk-hei"].forEach((sel) => {
    mount.querySelector(sel)?.addEventListener("input", updatePreview);
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const origin_code = mount.querySelector("#bk-origin").value;
    const destination_code = mount.querySelector("#bk-dest").value;
    const actual_weight_kg = Number(mount.querySelector("#bk-weight").value);
    const errEl = mount.querySelector("#bk-weight-err");

    if (origin_code === destination_code) {
      showToast("Pickup and destination city must be different.", "error");
      return;
    }
    if (actual_weight_kg < 10 || actual_weight_kg > 500) {
      errEl.textContent = "Please enter a weight between 10 kg and 500 kg.";
      return;
    }
    errEl.textContent = "";

    Object.assign(b, {
      origin_code,
      destination_code,
      pickup_address: mount.querySelector("#bk-pickup-addr").value.trim(),
      delivery_address: mount.querySelector("#bk-deliv-addr").value.trim(),
      cargo_category: mount.querySelector("#bk-cat").value,
      delivery_preference: mount.querySelector("#bk-pref").value,
      packages: Number(mount.querySelector("#bk-pkgs").value),
      actual_weight_kg,
      length_cm: Number(mount.querySelector("#bk-len").value),
      width_cm: Number(mount.querySelector("#bk-wid").value),
      height_cm: Number(mount.querySelector("#bk-hei").value),
      declared_value_inr: Number(mount.querySelector("#bk-val").value),
      pickup_date: mount.querySelector("#bk-date").value,
      notes: mount.querySelector("#bk-notes").value.trim(),
    });

    const btn = mount.querySelector("#bk-step1-next");
    btn.disabled = true;
    btn.textContent = "Matching Belly Capacity...";

    try {
      const res = await apiFetch("/api/quote", {
        method: "POST",
        body: JSON.stringify(b),
      });
      b.quoteResult = res;
      b.selectedRoute = res.routes[0] || null;
      b.step = 2;
      renderBooking(mount);
    } catch (err) {
      showToast(err.message, "error");
      btn.disabled = false;
      btn.innerHTML = `Find Available Flight Routes ${icon("arrowRight", 15)}`;
    }
  });
}

function renderStep2(b, hubs) {
  const originHub = hubs.find((h) => h.code === b.origin_code);
  const destHub = hubs.find((h) => h.code === b.destination_code);
  const routes = b.quoteResult?.routes || [];
  const chgW = b.quoteResult?.chargeable_weight_kg || b.actual_weight_kg;

  return `
    <div class="sim-banner">
      <div class="sim-banner-left">
        <span class="badge badge-sky">INDICATIVE DEMO VALUES</span>
        <span>All route rates, flight connections, and remaining belly-hold capacities are simulated for MVP demonstration.</span>
      </div>
      <span class="mono" style="font-weight:650">${escapeHtml(originHub?.city)} → ${escapeHtml(destHub?.city)} · ${chgW} kg chargeable</span>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Step 2 — Select Route & Flight Connection</h3>
          <p class="card-subtitle">Matched against simulated passenger flight schedules & available belly space</p>
        </div>
        <button class="btn btn-outline btn-sm" id="bk-back-1">← Edit Shipment Details</button>
      </div>
      <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
        ${routes.length === 0 ? `
          <div class="empty-state">
            <p>No direct or 1-stop simulated flight matched this corridor yet. You can still confirm booking into the hub consolidation queue.</p>
          </div>
        ` : routes.map((r, idx) => {
          const isSelected = b.selectedRoute?.match_id === r.match_id;
          return `
            <div class="route-card ${isSelected ? "selected" : ""}" data-match-id="${escapeHtml(r.match_id)}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:15px;color:#0B1F3B">${escapeHtml(originHub?.city)} → ${escapeHtml(destHub?.city)}</strong>
                    <span class="badge ${idx === 0 ? "badge-indigo" : "badge-slate"}">${escapeHtml(r.service_type)}</span>
                    ${r.fits_capacity ? `<span class="badge badge-emerald">Capacity Fits (${Math.round(r.available_weight_kg)} kg free)</span>` : `<span class="badge badge-rose">Tight Capacity</span>`}
                  </div>
                  <div style="font-size:12.5px;color:#475569;margin-top:4px;">
                    Flight <strong class="mono">${escapeHtml(r.flight_number)}</strong> · ${escapeHtml(r.airline)} (${escapeHtml(r.aircraft_type)}) ·
                    Dep <strong>${formatTimeShort(r.departure_time)}</strong> → Arr <strong>${formatTimeShort(r.arrival_time)}</strong>
                  </div>
                </div>
                <div style="text-align:right">
                  <div style="font-size:20px;font-weight:750;color:#0B1F3B" class="tabular">${formatINR(r.estimated_freight_cost)}</div>
                  <div style="font-size:12px;color:#64748B">Indicative: <strong>₹${r.indicative_rate_per_kg}/kg</strong> · ${escapeHtml(r.estimated_transit_label)}</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;color:#475569;">
                ${(r.reasons || []).map((rs) => `<span class="badge badge-slate">✓ ${escapeHtml(rs)}</span>`).join("")}
              </div>
            </div>
          `;
        }).join("")}

        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;flex-wrap:wrap;gap:10px;">
          <span style="font-size:12px;color:#64748B">Indicative pricing excludes 18% GST and optional pickup handling.</span>
          <button class="btn btn-indigo" id="bk-to-step3">Continue to Booking Summary ${icon("arrowRight", 15)}</button>
        </div>
      </div>
    </div>
  `;
}

function wireStep2(mount) {
  mount.querySelector("#bk-back-1")?.addEventListener("click", () => {
    store.booking.step = 1;
    renderBooking(mount);
  });
  mount.querySelectorAll(".route-card").forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.matchId;
      store.booking.selectedRoute = store.booking.quoteResult.routes.find((r) => r.match_id === id);
      renderBooking(mount);
    });
  });
  mount.querySelector("#bk-to-step3")?.addEventListener("click", () => {
    store.booking.step = 3;
    renderBooking(mount);
  });
}

function renderStep3(b, hubs) {
  const originHub = hubs.find((h) => h.code === b.origin_code);
  const destHub = hubs.find((h) => h.code === b.destination_code);

  if (b.confirmedShipment) {
    const s = b.confirmedShipment;
    return `
      <div class="card" style="border-color:#A7F3D0">
        <div class="card-header" style="background:#ECFDF5">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="badge badge-emerald">✓ BOOKING CONFIRMED (SIMULATED)</span>
            <h3 class="card-title">Shipment ${escapeHtml(s.id)} Created & Added to ${escapeHtml(s.pickup_city)} Hub</h3>
          </div>
          <span class="mono" style="font-weight:700;color:#059669">${escapeHtml(s.barcode)}</span>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:16px;">
          <div class="grid-3" style="margin-bottom:0">
            <div>
              <div class="helper-text">Route & Cargo</div>
              <div style="font-weight:700;font-size:15px">${escapeHtml(s.pickup_city)} (${s.origin_code}) → ${escapeHtml(s.destination_city)} (${s.destination_code})</div>
              <div>${s.packages} packages · ${s.actual_weight_kg} kg (${escapeHtml(s.cargo_category)})</div>
            </div>
            <div>
              <div class="helper-text">Current Status</div>
              <div style="margin-top:4px">${escapeHtml(s.status)}</div>
              <div class="helper-text" style="margin-top:4px">Matched Flight: ${escapeHtml(s.flight_number || "Pending Consolidation")}</div>
            </div>
            <div>
              <div class="helper-text">Estimated Total (incl. GST)</div>
              <div style="font-weight:750;font-size:18px;color:#0B1F3B">${formatINR(s.total_cost_inr * 1.18)}</div>
              <div class="helper-text">Indicative demo payment recorded</div>
            </div>
          </div>

          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px;font-size:13px;">
            <strong>Next Demo Step:</strong> Switch to <strong>Hub Operator</strong> (or open <strong>Consolidation</strong>) to receive & scan <strong>${escapeHtml(s.id)}</strong> at ${escapeHtml(s.pickup_city)} Hub, consolidate it with Delhi-bound cargo, generate a manifest, and dispatch!
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="btn btn-indigo" id="bk-track-new">${icon("tracking", 15)} Track ${escapeHtml(s.id)}</button>
            <button class="btn btn-primary" id="bk-go-hub-ops">${icon("consolidation", 15)} Receive at ${escapeHtml(s.origin_code)} Hub Ops</button>
            <button class="btn btn-outline" id="bk-another">Book Another Shipment</button>
          </div>
        </div>
      </div>
    `;
  }

  const chgW = Number(b.quoteResult?.chargeable_weight_kg || b.actual_weight_kg);
  const rate = Number(b.selectedRoute?.indicative_rate_per_kg || store.data.settings.revenue_per_kg || 45);
  const handlingRate = Number(store.data.settings.hub_handling_per_kg || 3);
  const freight = Math.round(chgW * rate);
  const handling = Math.round(chgW * handlingRate);
  const subtotal = freight + handling;
  const gst = Math.round(subtotal * 0.18);
  const total = subtotal + gst;

  return `
    <div class="grid-asym">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Step 3 — Review & Confirm Booking</h3>
            <p class="card-subtitle">Indicative price breakdown & simulated payment authorization</p>
          </div>
          <button class="btn btn-outline btn-sm" id="bk-back-2">← Change Route</button>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:16px;">
          <div class="grid-2" style="margin-bottom:0">
            <div style="background:#F8FAFC;padding:12px;border-radius:8px;border:1px solid #E2E8F0;">
              <div class="helper-text">Pickup (${escapeHtml(originHub?.city)})</div>
              <div style="font-weight:600;margin-top:2px">${escapeHtml(b.pickup_address)}</div>
              <div class="helper-text" style="margin-top:4px">Pickup Date: ${escapeHtml(b.pickup_date)}</div>
            </div>
            <div style="background:#F8FAFC;padding:12px;border-radius:8px;border:1px solid #E2E8F0;">
              <div class="helper-text">Delivery (${escapeHtml(destHub?.city)})</div>
              <div style="font-weight:600;margin-top:2px">${escapeHtml(b.delivery_address)}</div>
              <div class="helper-text" style="margin-top:4px">Service: ${escapeHtml(b.selectedRoute?.service_type || b.delivery_preference)}</div>
            </div>
          </div>

          <div style="border:1px solid #E2E8F0;border-radius:8px;padding:14px;">
            <div style="font-weight:650;margin-bottom:8px;">Cargo & Matched Flight</div>
            <div style="font-size:13px;color:#334155;display:flex;flex-wrap:wrap;gap:16px;">
              <span>Category: <strong>${escapeHtml(b.cargo_category)}</strong></span>
              <span>Packages: <strong>${b.packages}</strong></span>
              <span>Actual Weight: <strong>${b.actual_weight_kg} kg</strong></span>
              <span>Chargeable: <strong>${chgW} kg</strong></span>
              <span>Target Flight: <strong class="mono">${escapeHtml(b.selectedRoute?.flight_number || "Hub Match")}</strong></span>
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="bk-pay-method">Simulated B2B Payment Method</label>
            <select id="bk-pay-method" class="select">
              <option value="Corporate B2B Credit" ${b.paymentMethod === "Corporate B2B Credit" ? "selected" : ""}>Corporate B2B Credit Line (Net 15)</option>
              <option value="UPI B2B Settlement" ${b.paymentMethod === "UPI B2B Settlement" ? "selected" : ""}>UPI B2B Instant Settlement (Demo)</option>
              <option value="NEFT / RTGS Escrow" ${b.paymentMethod === "NEFT / RTGS Escrow" ? "selected" : ""}>NEFT / RTGS Virtual Account (Demo)</option>
            </select>
          </div>
        </div>
      </div>

      <div class="card" style="align-self:start">
        <div class="card-header">
          <div>
            <h3 class="card-title">Indicative Price Breakdown</h3>
            <p class="card-subtitle">Simulated demo tariff</p>
          </div>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:10px;font-size:13px;">
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#64748B">Air Belly Freight (${chgW} kg × ₹${rate})</span>
            <strong class="tabular">${formatINR(freight)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#64748B">Origin Hub Handling (${chgW} kg × ₹${handlingRate})</span>
            <strong class="tabular">${formatINR(handling)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#64748B">GST (18%)</span>
            <strong class="tabular">${formatINR(gst)}</strong>
          </div>
          <div style="border-top:1px solid #E2E8F0;padding-top:10px;display:flex;justify-content:space-between;font-size:16px;">
            <span style="font-weight:700;color:#0B1F3B">Total Estimated</span>
            <strong class="tabular" style="color:#4F46E5">${formatINR(total)}</strong>
          </div>
          <button class="btn btn-success" id="bk-confirm-btn" style="width:100%;margin-top:8px;">
            ${icon("check", 16)} Confirm & Generate Shipment ID
          </button>
          <span class="helper-text" style="text-align:center">No real payment is charged in this demo.</span>
        </div>
      </div>
    </div>
  `;
}

function wireStep3(mount) {
  const b = store.booking;
  if (b.confirmedShipment) {
    mount.querySelector("#bk-track-new")?.addEventListener("click", () => {
      navigate("tracking", { shipmentId: b.confirmedShipment.id });
    });
    mount.querySelector("#bk-go-hub-ops")?.addEventListener("click", () => {
      store.activeHubOpsCode = b.confirmedShipment.origin_code;
      navigate("consolidation");
    });
    mount.querySelector("#bk-another")?.addEventListener("click", () => {
      b.confirmedShipment = null;
      b.step = 1;
      renderBooking(mount);
    });
    return;
  }

  mount.querySelector("#bk-back-2")?.addEventListener("click", () => {
    b.step = 2;
    renderBooking(mount);
  });

  mount.querySelector("#bk-confirm-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "Confirming Booking...";
    try {
      const paymentMethod = mount.querySelector("#bk-pay-method")?.value || "Corporate B2B Credit";
      const res = await apiFetch("/api/shipments", {
        method: "POST",
        body: JSON.stringify({
          origin_code: b.origin_code,
          destination_code: b.destination_code,
          pickup_address: b.pickup_address,
          delivery_address: b.delivery_address,
          cargo_category: b.cargo_category,
          packages: b.packages,
          actual_weight_kg: b.actual_weight_kg,
          length_cm: b.length_cm,
          width_cm: b.width_cm,
          height_cm: b.height_cm,
          declared_value_inr: b.declared_value_inr,
          pickup_date: b.pickup_date,
          delivery_preference: b.delivery_preference,
          notes: b.notes,
          flight_id: b.selectedRoute?.flight_id || null,
          flight_number: b.selectedRoute?.flight_number || null,
          indicative_rate_per_kg: b.selectedRoute?.indicative_rate_per_kg || store.data.settings.revenue_per_kg,
          payment_method: paymentMethod,
        }),
      }, { autoNotify: false });
      b.confirmedShipment = res.shipment;
      store.selectedShipmentId = res.shipment.id;
      showToast(`Shipment ${res.shipment.id} confirmed and added to ${res.shipment.pickup_city} Hub`, "success");
      notify();
    } catch (err) {
      showToast(err.message, "error");
      btn.disabled = false;
      btn.innerHTML = `${icon("check", 16)} Confirm & Generate Shipment ID`;
    }
  });
}
