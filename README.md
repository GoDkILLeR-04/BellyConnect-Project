# BellyConnect — B2B Air Cargo Aggregation Platform

> **Connecting Indian SMEs to the speed of air cargo.**

BellyConnect is a full-stack B2B air-cargo aggregation MVP designed for Indian Tier-2 and Tier-3 manufacturers and SMEs. It aggregates small-batch commercial shipments (10 kg–500 kg) at local consolidation hubs and matches them with unused belly-hold capacity on existing domestic passenger flights—coordinating first-mile pickup, hub consolidation, air-cargo manifesting, and last-mile delivery in 24–48 hours.

---

## Business Problem

Small and medium manufacturers in industrial clusters such as Coimbatore, Surat, Ludhiana, Indore, and Jaipur face a structural logistics gap:

- **Air freight is priced for bulk shippers:** Direct airline cargo contracts favor large freight forwarders moving full pallets/ULDs, leaving 10 kg–500 kg SME shipments expensive or slow.
- **Surface trucking is too slow:** Long-haul road freight between Tier-2 manufacturing hubs and metro markets takes 3–6 days, tying up working capital and missing OEM SLA windows.
- **Passenger belly holds fly under-utilized:** Domestic passenger flights carry unused belly-hold capacity on high-frequency routes every day without a unified SME aggregation layer.

## Proposed Solution

BellyConnect operates as an asset-light **technology and logistics coordination layer** (owning no aircraft and employing no pilots) connecting five ecosystem participants:

1. **SMEs & Manufacturers** — Book 10 kg–500 kg shipments with transparent indicative per-kg rates and volumetric calculators.
2. **Local Cargo Consolidation Hubs** — Receive, scan, weigh, verify, and consolidate destination-bound SME batches.
3. **Airline Cargo Partners** — Monetize spare passenger-flight belly capacity (modeled with a swappable mock feed).
4. **First/Last-Mile Partners** — Execute urban industrial pickups and consignee deliveries.
5. **Consignees & Enterprise Buyers** — Track consignments across 11 operational milestones through e-POD.

---

## Key Features

- **Role-Based Workspace Switcher:** Explore **SME Customer**, **Hub Operator**, and **Admin / Operations Manager** workflows seamlessly from the sidebar without managing multiple accounts.
- **3-Step SME Shipment Booking Wizard:** Validates 10–500 kg payloads, computes live volumetric vs. chargeable weight (`L × W × H / 5000`), matches simulated flight routes, and generates `BC-2026-XXXX` digital AWBs.
- **Hub Operations & Consolidation Workbench:** Simulates barcode scanning, weight verification, destination grouping, flight capacity checks, batch creation (`BATCH-CJB-DEL-XXX`), air-cargo manifest generation (`MAN-CJB-DEL-XXX`), and aircraft dispatch.
- **Cargo-to-Flight Matching Engine:** Evaluates origin/destination corridors, actual & volumetric weight, volume in m³, and delivery SLA targets across direct and 1-stop relay flights.
- **Interactive India Cargo Network Map:** Stylised clickable SVG network across 12 industrial & metro hubs (`CJB`, `STV`, `LUH`, `IDR`, `JAI`, `NAG`, `AMD`, `HYD`, `BLR`, `DEL`, `MAA`, `BOM`).
- **11-Milestone End-to-End Tracking:** Visualizes `SME → Origin Hub → Airline → Destination Hub → Consignee` with timestamps, locations, route mini-map, and milestone progression controls.
- **Unit Economics & Network Analytics:** Interactive filters and a live **Unit Economics Waterfall** (`₹45/kg` revenue vs. `₹30/kg` simulated airline cost → `₹15/kg` / `~33%` gross margin) linked directly to editable Admin Settings.

---

## Technology Stack

- **Backend:** Python 3.9+ (`http.server.ThreadingHTTPServer`, `sqlite3`, `json`) — zero external dependencies
- **Database:** SQLite (`bellyconnect.db` auto-created and seeded on startup)
- **Frontend:** Modular ES6+ Single-Page Application (`HTML5`, custom CSS design system modeled after Flexport / Stripe / Linear, inline SVG charts & India network map)
- **Testing:** Python `unittest` suite covering matching logic, validation guards, SQLite persistence, and HTTP API round-trips

---

## Application Architecture

```text
BellyConnect/
├── server.py                  # HTTP server, REST API endpoints & static asset handler
├── backend/
│   ├── __init__.py
│   ├── db.py                  # SQLite schema, 12-entity seed data & operational mutations
│   └── matching.py            # Volumetric calculator, quote engine & flight matcher
├── frontend/
│   ├── index.html             # SPA entry shell
│   ├── css/
│   │   └── design-system.css  # Enterprise UI tokens, layout, tables, wizard & timeline styles
│   └── js/
│       ├── app.js             # Router, role switcher, topbar search, notifications & Demo Guide
│       ├── store.js           # Client state store, REST API client & formatters
│       ├── icons.js           # Original BellyConnect emblem + inline SVG icons
│       ├── charts.js          # SVG Area/Line, Bar, Donut & Unit Economics Waterfall charts
│       ├── india-map.js       # Interactive 12-hub India map & tracking corridor mini-map
│       └── views/
│           ├── overview.js       # Executive KPIs, charts & live operational feed
│           ├── booking.js        # 3-step SME shipment booking flow
│           ├── shipments.js      # Filterable, sortable directory & AWB modal
│           ├── hubs.js           # India cargo hub network map & directory
│           ├── flights.js        # Mock belly capacity inventory & matching simulator
│           ├── consolidation.js  # Hub operator scan, batch, manifest & dispatch workbench
│           ├── tracking.js       # 5-stage / 11-milestone shipment tracker
│           ├── analytics.js      # Unit economics waterfall & corridor profitability
│           └── settings.js       # Editable SME profile, economics & demo DB reset
├── tests/
│   ├── test_api.py            # Matching engine & end-to-end Coimbatore -> Delhi scenario tests
│   └── test_http.py           # Live HTTP REST API & static file integration tests
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

---

## Screenshots

The interface features 9 operational views designed in a clean white/slate/deep-navy palette with indigo and sky-blue accents:

| View | Purpose |
| :--- | :--- |
| **Overview Dashboard** | KPI cards, shipment volume over time, destination cargo bars, status donut, flight capacity utilization, and live operational feed |
| **Book a Shipment** | 3-step SME wizard with live volumetric weight preview and Coimbatore → Delhi 100 kg preset |
| **Cargo Hubs** | Interactive 12-city India SVG network map (`CJB`, `STV`, `LUH`, `IDR`, `JAI`, `NAG`, `AMD`, `HYD`, `BLR`, `DEL`, `MAA`, `BOM`) |
| **Consolidation** | Hub operator barcode scan simulator, weight verification, batch builder, and manifest generator |
| **Tracking & Analytics** | 11-milestone shipment timeline + Unit Economics Waterfall (`₹45/kg` revenue vs. `₹30/kg` airline cost) |

*(Run the app locally and open `http://127.0.0.1:8080` to explore every interactive view.)*

---

## Installation & Local Development

### Prerequisites
- Python **3.9+** (`python3 --version`)
- Git (optional, for version control)

### Setup & Run

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/bellyconnect.git
cd bellyconnect

# 2. (Optional) Configure environment variables
cp .env.example .env

# 3. Start the BellyConnect server (automatically creates & seeds bellyconnect.db)
python3 server.py
```

Open **`http://127.0.0.1:8080`** in your browser.

### Run Automated Tests

```bash
python3 -m unittest discover -s tests -v
```

---

## Environment Variables

BellyConnect runs out of the box with no required secrets or API keys. Optional configuration is documented in `.env.example`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `8080` | Port for the local HTTP & REST API server |

---

## Demo Roles & Personas

No login or password is required. Use the **Demo Role Switcher** in the left sidebar to switch between personas:

| Role | Persona | Primary Workflows |
| :--- | :--- | :--- |
| **SME** | Arjun Subramanian (*Kovai Precision Auto Components, Coimbatore*) | Book shipments, compare indicative routes, track consignments, manage GST profile |
| **Hub Ops** | Karthik Venkatesh (*Coimbatore Hub Supervisor*) | Scan barcodes, verify weights, consolidate destination batches, create manifests, dispatch cargo |
| **Admin** | Meera Nair (*VP Network & Capacity Operations*) | Monitor network KPIs, unit economics waterfall, corridor margins, flight capacity, and pricing settings |

---

## Main Application Workflow (Coimbatore → Delhi Demo)

1. **Book Shipment (SME):** Open **Book a Shipment**, click **Preset: Coimbatore 100 kg Auto Parts → Delhi**, review matched simulated flights (`6E-214` / `6E-418` at indicative `₹45/kg`), and confirm to generate a new `BC-2026-XXXX` shipment.
2. **Receive & Verify (Hub Ops):** Open **Consolidation** for Coimbatore (`CJB`), simulate barcode scanning, and click **Mark Received** to verify weight.
3. **Consolidate & Dispatch:** Combine the 100 kg shipment with existing Delhi-bound cargo (`420 kg` total), verify capacity fit on simulated flight `6E-214`, generate the batch, create a manifest (`MAN-CJB-DEL-XXX`), and click **Dispatch & Load**.
4. **Track Delivery:** Open **Tracking** for the shipment and step through all 11 milestones from `Booking Confirmed` to `Delivered`.

---

## Future Development Roadmap

- Authorized airline partner API / NDC / Cargo-IMP integration replacing the mock belly-capacity feed
- Real-time GPS & e-POD webhook integration with regional first-mile and last-mile fleet partners
- Automated GST e-Way Bill & digital Air Waybill PDF generation
- Dynamic yield-based pricing engine factoring seasonal load factors and route demand
- Multi-tenant authentication with SME RBAC and corporate credit/UPI payment gateway integration

---

## Simulation & Integration Disclaimer

> **Important Notice:** BellyConnect is an MVP technology demonstration. All flight schedules, IndiGo (`6E`) belly-hold capacities, per-kg shipping rates, payment authorizations, barcode scans, and tracking milestones in this repository are **simulated demo data**. BellyConnect does not claim an active commercial partnership, live airline integration, or confirmed real-world aircraft capacity. The capacity layer is architected with clean backend interfaces so an authorized airline or cargo partner API can be connected in the future.
