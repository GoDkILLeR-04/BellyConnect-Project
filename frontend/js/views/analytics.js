// Analytics & Business Model — Unit Economics Waterfall, Filters & Corridor Profitability

import { renderBarChart, renderDonutChart, renderUnitEconomicsWaterfall } from "../charts.js";
import { icon } from "../icons.js";
import { escapeHtml, formatINR, navigate, store } from "../store.js";

export function renderAnalytics(mount) {
  const data = store.data;
  const settings = data.settings || {};
  const hubs = data.hubs || [];
  const categories = data.categories || [];
  const f = store.analyticsFilters;

  let shipments = [...(data.shipments || [])];
  if (f.origin !== "ALL") shipments = shipments.filter((s) => s.origin_code === f.origin);
  if (f.destination !== "ALL") shipments = shipments.filter((s) => s.destination_code === f.destination);
  if (f.category !== "ALL") shipments = shipments.filter((s) => s.cargo_category === f.category);

  const totalVolume = shipments.reduce((acc, s) => acc + Number(s.actual_weight_kg || 0), 0);
  const totalRevenue = shipments.reduce((acc, s) => acc + Number(s.total_cost_inr || 0), 0);
  const avgRevPerKg = totalVolume > 0 ? totalRevenue / totalVolume : Number(settings.revenue_per_kg || 45);
  const airlineCostKg = Number(settings.airline_cost_per_kg || 30);
  const grossMarginKg = avgRevPerKg - airlineCostKg;
  const grossMarginPct = avgRevPerKg > 0 ? (grossMarginKg / avgRevPerKg) * 100 : 0;

  const flights = data.flights || [];
  const totalCap = flights.reduce((acc, fl) => acc + Number(fl.total_weight_kg || 0), 0);
  const usedCap = flights.reduce((acc, fl) => acc + (Number(fl.total_weight_kg || 0) - Number(fl.available_weight_kg || 0)), 0);
  const capUtil = totalCap > 0 ? ((usedCap / totalCap) * 100).toFixed(1) : "0.0";

  // Cargo category mix
  const catColors = ["#0B1F3B", "#4F46E5", "#0284C7", "#059669", "#D97706", "#64748B", "#7C3AED"];
  const catMix = categories
    .map((c, idx) => ({
      label: c,
      value: shipments.filter((s) => s.cargo_category === c).length,
      color: catColors[idx % catColors.length],
    }))
    .filter((x) => x.value > 0);

  // Corridor profitability
  const corridors = {};
  for (const s of shipments) {
    const key = `${s.origin_code} → ${s.destination_code}`;
    if (!corridors[key]) corridors[key] = { route: key, shipments: 0, weight: 0, revenue: 0 };
    corridors[key].shipments += 1;
    corridors[key].weight += Number(s.actual_weight_kg || 0);
    corridors[key].revenue += Number(s.total_cost_inr || 0);
  }
  const corridorRows = Object.values(corridors).sort((a, b) => b.revenue - a.revenue);
  const corridorChart = corridorRows.slice(0, 6).map((c) => ({ label: c.route, value: Math.round(c.revenue / 1000), color: "#4F46E5" }));

  mount.innerHTML = `
    <div class="breadcrumbs">
      <span>Visibility & Strategy</span><span>/</span><span style="color:#0F172A;font-weight:600">Analytics & Business Model</span>
    </div>

    <div class="page-header">
      <div>
        <h1 class="page-title">Unit Economics & Network Analytics</h1>
        <p class="page-subtitle">BellyConnect monetization model: SME per-kg pricing vs wholesale passenger belly capacity cost.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-outline" id="an-edit-assumptions">${icon("settings", 15)} Edit Pricing Assumptions</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div class="card-body" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
        <select id="an-range" class="select">
          <option value="7d" ${f.range === "7d" ? "selected" : ""}>Last 7 Days (Demo)</option>
          <option value="30d" ${f.range === "30d" ? "selected" : ""}>Last 30 Days (Demo)</option>
          <option value="90d" ${f.range === "90d" ? "selected" : ""}>Quarter to Date</option>
          <option value="ALL" ${f.range === "ALL" ? "selected" : ""}>All Demo History</option>
        </select>
        <select id="an-origin" class="select">
          <option value="ALL">All Origin Hubs</option>
          ${hubs.map((h) => `<option value="${h.code}" ${f.origin === h.code ? "selected" : ""}>From: ${escapeHtml(h.city)} (${h.code})</option>`).join("")}
        </select>
        <select id="an-dest" class="select">
          <option value="ALL">All Destinations</option>
          ${hubs.map((h) => `<option value="${h.code}" ${f.destination === h.code ? "selected" : ""}>To: ${escapeHtml(h.city)} (${h.code})</option>`).join("")}
        </select>
        <select id="an-cat" class="select">
          <option value="ALL">All Cargo Categories</option>
          ${categories.map((c) => `<option value="${escapeHtml(c)}" ${f.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="kpi-grid kpi-grid-4">
      <div class="kpi-card">
        <div class="kpi-top"><span>Total Cargo Volume</span><span class="kpi-icon">${icon("shipments", 15)}</span></div>
        <div class="kpi-value">${totalVolume.toLocaleString("en-IN")} kg</div>
        <div class="kpi-foot"><span class="delta-up">+21.2%</span> shipment growth MoM</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Revenue Generated</span><span class="kpi-icon">${icon("indianRupee", 15)}</span></div>
        <div class="kpi-value">${formatINR(totalRevenue)}</div>
        <div class="kpi-foot">Avg ₹${avgRevPerKg.toFixed(1)}/kg vs ₹${airlineCostKg.toFixed(0)}/kg airline cost</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Gross Margin</span><span class="kpi-icon">${icon("analytics", 15)}</span></div>
        <div class="kpi-value">${grossMarginPct.toFixed(1)}%</div>
        <div class="kpi-foot"><span class="delta-up">₹${grossMarginKg.toFixed(1)}/kg</span> gross spread</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Belly Capacity Utilisation</span><span class="kpi-icon">${icon("flights", 15)}</span></div>
        <div class="kpi-value">${capUtil}%</div>
        <div class="kpi-foot">96.8% On-Time Delivery Rate</div>
      </div>
    </div>

    <div class="grid-asym">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Unit Economics Waterfall (Indicative per kg)</h3>
            <p class="card-subtitle">Revenue ₹${Number(settings.revenue_per_kg).toFixed(0)}/kg − Airline Cost ₹${Number(settings.airline_cost_per_kg).toFixed(0)}/kg = ₹${(Number(settings.revenue_per_kg) - Number(settings.airline_cost_per_kg)).toFixed(0)}/kg (~${(((Number(settings.revenue_per_kg) - Number(settings.airline_cost_per_kg)) / Number(settings.revenue_per_kg)) * 100).toFixed(0)}% gross margin)</p>
          </div>
          <span class="badge badge-sky">Editable in Settings</span>
        </div>
        <div class="card-body">
          ${renderUnitEconomicsWaterfall({
            revenuePerKg: settings.revenue_per_kg,
            airlineCostPerKg: settings.airline_cost_per_kg,
            hubHandlingPerKg: settings.hub_handling_per_kg,
            lastMilePerKg: settings.last_mile_per_kg,
          })}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Cargo Category Mix</h3>
            <p class="card-subtitle">SME industry breakdown</p>
          </div>
        </div>
        <div class="card-body">
          ${renderDonutChart(catMix, "Shipments")}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Top Revenue Corridors (₹ Thousands)</h3>
            <p class="card-subtitle">Aggregated corridor gross billing</p>
          </div>
        </div>
        <div class="card-body">
          ${renderBarChart(corridorChart, { unit: "k ₹" })}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Corridor Margin Breakdown</h3>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Corridor</th>
                <th>Shipments</th>
                <th>Weight</th>
                <th>Revenue</th>
                <th>Est. Gross Margin</th>
              </tr>
            </thead>
            <tbody>
              ${corridorRows.slice(0, 6).map((c) => {
                const airCost = c.weight * airlineCostKg;
                const gm = c.revenue - airCost;
                return `
                  <tr>
                    <td style="font-weight:700">${escapeHtml(c.route)}</td>
                    <td class="tabular">${c.shipments}</td>
                    <td class="tabular">${Math.round(c.weight)} kg</td>
                    <td class="tabular">${formatINR(c.revenue)}</td>
                    <td class="tabular" style="color:#059669;font-weight:650">${formatINR(gm)}</td>
                  </tr>
                `;
              }).join("") || `<tr><td colspan="5" class="empty-state">No corridor data</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  mount.querySelector("#an-edit-assumptions")?.addEventListener("click", () => navigate("settings"));
  ["#an-range", "#an-origin", "#an-dest", "#an-cat"].forEach((sel, idx) => {
    const key = ["range", "origin", "destination", "category"][idx];
    mount.querySelector(sel)?.addEventListener("change", (e) => {
      f[key] = e.target.value;
      renderAnalytics(mount);
    });
  });
}
