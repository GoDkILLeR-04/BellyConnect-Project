"""SQLite persistence and rich interconnected demo seed data for BellyConnect."""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from backend.matching import (
    compute_chargeable_weight,
    compute_volume_cbm,
    compute_volumetric_weight,
)

_ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_IS_SERVERLESS = bool(os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"))
DEFAULT_DB_PATH = os.path.join("/tmp" if _IS_SERVERLESS else _ROOT_DIR, "bellyconnect.db")
DB_PATH = os.environ.get("BELLYCONNECT_DB_PATH") or DEFAULT_DB_PATH

SHIPMENT_STATUSES = [
    "Booking Confirmed",
    "Pickup Scheduled",
    "Received at Origin Hub",
    "Consolidated",
    "Flight Booked",
    "Manifest Ready",
    "Loaded on Aircraft",
    "In Transit",
    "Arrived at Destination",
    "Out for Delivery",
    "Delivered",
]

CARGO_CATEGORIES = [
    "Auto parts",
    "Textiles",
    "Electronics",
    "Pharmaceuticals",
    "Engineering goods",
    "Industrial components",
    "Other",
]

HUBS_SEED = [
    {
        "code": "CJB",
        "city": "Coimbatore",
        "state": "Tamil Nadu",
        "hub_name": "Coimbatore Peelamedu Consolidation Hub",
        "tier": "Tier-2 Origin",
        "lat": 11.0168,
        "lng": 76.9558,
        "map_x": 38.5,
        "map_y": 82.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 4500,
        "address": "Plot 14, Avinashi Road Logistics Park, Peelamedu, Coimbatore 641004",
        "connected_destinations": ["DEL", "BOM", "BLR", "HYD", "MAA"],
    },
    {
        "code": "STV",
        "city": "Surat",
        "state": "Gujarat",
        "hub_name": "Surat Magdalla Air Cargo Hub",
        "tier": "Tier-2 Origin",
        "lat": 21.1702,
        "lng": 72.8311,
        "map_x": 27.0,
        "map_y": 49.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 3800,
        "address": "Gate 3, Sachin-Magdalla Industrial Corridor, Surat 395007",
        "connected_destinations": ["DEL", "BOM", "BLR", "HYD", "MAA"],
    },
    {
        "code": "LUH",
        "city": "Ludhiana",
        "state": "Punjab",
        "hub_name": "Ludhiana Sahnewal SME Cargo Hub",
        "tier": "Tier-2 Origin",
        "lat": 30.9010,
        "lng": 75.8573,
        "map_x": 34.5,
        "map_y": 19.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 3200,
        "address": "Focal Point Phase V, Chandigarh Road, Ludhiana 141010",
        "connected_destinations": ["BOM", "BLR", "HYD", "DEL", "AMD"],
    },
    {
        "code": "IDR",
        "city": "Indore",
        "state": "Madhya Pradesh",
        "hub_name": "Indore Devi Ahilya Consolidation Center",
        "tier": "Tier-2 Origin",
        "lat": 22.7196,
        "lng": 75.8577,
        "map_x": 37.5,
        "map_y": 45.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 3600,
        "address": "Pithampur Feeder Hub, Airport Road, Indore 452005",
        "connected_destinations": ["DEL", "BOM", "BLR", "HYD", "MAA"],
    },
    {
        "code": "JAI",
        "city": "Jaipur",
        "state": "Rajasthan",
        "hub_name": "Jaipur Sanganer Cargo Hub",
        "tier": "Tier-2 Origin",
        "lat": 26.9124,
        "lng": 75.7873,
        "map_x": 35.5,
        "map_y": 31.5,
        "operational_status": "Operational",
        "daily_capacity_kg": 3400,
        "address": "Sitapura Industrial Zone, Tonk Road, Jaipur 302022",
        "connected_destinations": ["BOM", "BLR", "HYD", "MAA", "AMD"],
    },
    {
        "code": "NAG",
        "city": "Nagpur",
        "state": "Maharashtra",
        "hub_name": "Nagpur MIHAN Central Relay Hub",
        "tier": "Central Relay",
        "lat": 21.1458,
        "lng": 79.0882,
        "map_x": 46.5,
        "map_y": 49.5,
        "operational_status": "Operational",
        "daily_capacity_kg": 5200,
        "address": "MIHAN SEZ Cargo Terminal, Wardha Road, Nagpur 441108",
        "connected_destinations": ["DEL", "BOM", "BLR", "HYD", "MAA", "AMD"],
    },
    {
        "code": "AMD",
        "city": "Ahmedabad",
        "state": "Gujarat",
        "hub_name": "Ahmedabad Sardar Vallabhbhai Cargo Hub",
        "tier": "Metro Gateway",
        "lat": 23.0225,
        "lng": 72.5714,
        "map_x": 26.0,
        "map_y": 43.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 6400,
        "address": "Sanand-Bavla Cargo Annex, Hansol, Ahmedabad 380003",
        "connected_destinations": ["DEL", "BOM", "BLR", "HYD", "MAA", "CJB"],
    },
    {
        "code": "HYD",
        "city": "Hyderabad",
        "state": "Telangana",
        "hub_name": "Hyderabad Shamshabad Air Cargo Hub",
        "tier": "Metro Gateway",
        "lat": 17.3850,
        "lng": 78.4867,
        "map_x": 44.5,
        "map_y": 62.5,
        "operational_status": "Operational",
        "daily_capacity_kg": 7500,
        "address": "GMR Aerospace & Cargo Park, Shamshabad, Hyderabad 500409",
        "connected_destinations": ["DEL", "BOM", "BLR", "MAA", "CJB", "IDR"],
    },
    {
        "code": "BLR",
        "city": "Bengaluru",
        "state": "Karnataka",
        "hub_name": "Bengaluru Devanahalli Cargo Hub",
        "tier": "Metro Gateway",
        "lat": 12.9716,
        "lng": 77.5946,
        "map_x": 41.0,
        "map_y": 75.5,
        "operational_status": "Operational",
        "daily_capacity_kg": 8800,
        "address": "Peenya-Devanahalli Freight Village, Bengaluru 560300",
        "connected_destinations": ["DEL", "BOM", "HYD", "MAA", "CJB", "STV", "IDR"],
    },
    {
        "code": "DEL",
        "city": "Delhi",
        "state": "Delhi NCR",
        "hub_name": "Delhi IGI Domestic Cargo Hub",
        "tier": "Metro Gateway",
        "lat": 28.7041,
        "lng": 77.1025,
        "map_x": 40.5,
        "map_y": 26.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 12000,
        "address": "Cargo Terminal 2, Samalkha-Dwarka Link, New Delhi 110037",
        "connected_destinations": ["CJB", "STV", "LUH", "IDR", "NAG", "AMD", "HYD", "BLR", "MAA", "BOM"],
    },
    {
        "code": "MAA",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "hub_name": "Chennai Meenambakkam Cargo Hub",
        "tier": "Metro Gateway",
        "lat": 13.0827,
        "lng": 80.2707,
        "map_x": 49.5,
        "map_y": 75.0,
        "operational_status": "High Volume",
        "daily_capacity_kg": 7200,
        "address": "Sriperumbudur Feeder Dock, Meenambakkam, Chennai 600027",
        "connected_destinations": ["DEL", "BOM", "BLR", "HYD", "CJB", "AMD"],
    },
    {
        "code": "BOM",
        "city": "Mumbai",
        "state": "Maharashtra",
        "hub_name": "Mumbai Andheri Air Cargo Hub",
        "tier": "Metro Gateway",
        "lat": 19.0760,
        "lng": 72.8777,
        "map_x": 27.5,
        "map_y": 57.0,
        "operational_status": "Operational",
        "daily_capacity_kg": 11500,
        "address": "Bhiwandi-Sahar Air Freight Complex, Andheri East, Mumbai 400099",
        "connected_destinations": ["DEL", "BLR", "HYD", "MAA", "CJB", "STV", "IDR", "JAI", "NAG", "AMD"],
    },
]


def get_conn(db_path: str = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: str = DB_PATH, force_reseed: bool = False) -> None:
    conn = get_conn(db_path)
    cur = conn.cursor()

    if force_reseed:
        for table in [
            "operational_feed",
            "payments",
            "tracking_events",
            "manifests",
            "consolidation_batches",
            "cargo_packages",
            "shipments",
            "flights",
            "delivery_partners",
            "hubs",
            "smes",
            "users",
            "settings",
        ]:
            cur.execute(f"DROP TABLE IF EXISTS {table}")

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            role TEXT NOT NULL,
            hub_code TEXT,
            sme_id TEXT,
            title TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS smes (
            id TEXT PRIMARY KEY,
            company_name TEXT NOT NULL,
            gstin TEXT NOT NULL,
            city TEXT NOT NULL,
            hub_code TEXT NOT NULL,
            industry TEXT NOT NULL,
            address TEXT NOT NULL,
            contact_person TEXT NOT NULL,
            phone TEXT NOT NULL,
            subscription_tier TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS hubs (
            code TEXT PRIMARY KEY,
            city TEXT NOT NULL,
            state TEXT NOT NULL,
            hub_name TEXT NOT NULL,
            tier TEXT NOT NULL,
            lat REAL NOT NULL,
            lng REAL NOT NULL,
            map_x REAL NOT NULL,
            map_y REAL NOT NULL,
            operational_status TEXT NOT NULL,
            daily_capacity_kg REAL NOT NULL,
            address TEXT NOT NULL,
            connected_destinations_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS delivery_partners (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            city TEXT NOT NULL,
            hub_code TEXT NOT NULL,
            service_type TEXT NOT NULL,
            fleet_type TEXT NOT NULL,
            on_time_rate REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS flights (
            id TEXT PRIMARY KEY,
            flight_number TEXT NOT NULL,
            airline TEXT NOT NULL,
            aircraft_type TEXT NOT NULL,
            origin_code TEXT NOT NULL,
            destination_code TEXT NOT NULL,
            departure_time TEXT NOT NULL,
            arrival_time TEXT NOT NULL,
            total_weight_kg REAL NOT NULL,
            available_weight_kg REAL NOT NULL,
            total_volume_cbm REAL NOT NULL,
            available_volume_cbm REAL NOT NULL,
            airline_cost_per_kg REAL NOT NULL,
            indicative_sell_rate_kg REAL NOT NULL,
            capacity_status TEXT NOT NULL,
            feed_source TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS shipments (
            id TEXT PRIMARY KEY,
            sme_id TEXT NOT NULL,
            sme_name TEXT NOT NULL,
            pickup_city TEXT NOT NULL,
            origin_code TEXT NOT NULL,
            destination_city TEXT NOT NULL,
            destination_code TEXT NOT NULL,
            pickup_address TEXT NOT NULL,
            delivery_address TEXT NOT NULL,
            cargo_category TEXT NOT NULL,
            packages INTEGER NOT NULL,
            actual_weight_kg REAL NOT NULL,
            length_cm REAL NOT NULL,
            width_cm REAL NOT NULL,
            height_cm REAL NOT NULL,
            volumetric_weight_kg REAL NOT NULL,
            chargeable_weight_kg REAL NOT NULL,
            volume_cbm REAL NOT NULL,
            declared_value_inr REAL NOT NULL,
            pickup_date TEXT NOT NULL,
            delivery_preference TEXT NOT NULL,
            status TEXT NOT NULL,
            current_hub_code TEXT NOT NULL,
            flight_id TEXT,
            flight_number TEXT,
            batch_id TEXT,
            manifest_id TEXT,
            indicative_rate_per_kg REAL NOT NULL,
            total_cost_inr REAL NOT NULL,
            verified_weight_kg REAL,
            verified_by TEXT,
            barcode TEXT NOT NULL,
            notes TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS cargo_packages (
            id TEXT PRIMARY KEY,
            shipment_id TEXT NOT NULL,
            barcode TEXT NOT NULL,
            package_index INTEGER NOT NULL,
            weight_kg REAL NOT NULL,
            dimensions_cm TEXT NOT NULL,
            scan_status TEXT NOT NULL,
            scanned_at TEXT
        );

        CREATE TABLE IF NOT EXISTS consolidation_batches (
            id TEXT PRIMARY KEY,
            origin_code TEXT NOT NULL,
            destination_code TEXT NOT NULL,
            flight_id TEXT,
            flight_number TEXT,
            manifest_id TEXT,
            shipment_ids_json TEXT NOT NULL,
            shipment_count INTEGER NOT NULL,
            total_weight_kg REAL NOT NULL,
            total_packages INTEGER NOT NULL,
            total_volume_cbm REAL NOT NULL,
            status TEXT NOT NULL,
            created_by TEXT NOT NULL,
            created_at TEXT NOT NULL,
            dispatched_at TEXT
        );

        CREATE TABLE IF NOT EXISTS manifests (
            id TEXT PRIMARY KEY,
            batch_id TEXT NOT NULL,
            flight_number TEXT NOT NULL,
            origin_code TEXT NOT NULL,
            destination_code TEXT NOT NULL,
            shipment_ids_json TEXT NOT NULL,
            total_weight_kg REAL NOT NULL,
            total_packages INTEGER NOT NULL,
            security_cleared INTEGER NOT NULL DEFAULT 1,
            generated_by TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tracking_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shipment_id TEXT NOT NULL,
            status TEXT NOT NULL,
            title TEXT NOT NULL,
            location TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            note TEXT NOT NULL,
            actor_role TEXT NOT NULL,
            is_simulated INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS payments (
            id TEXT PRIMARY KEY,
            shipment_id TEXT NOT NULL,
            sme_id TEXT NOT NULL,
            amount_inr REAL NOT NULL,
            method TEXT NOT NULL,
            status TEXT NOT NULL,
            paid_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS operational_feed (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message TEXT NOT NULL,
            category TEXT NOT NULL,
            shipment_id TEXT,
            hub_code TEXT,
            timestamp TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )

    cur.execute("SELECT COUNT(*) FROM hubs")
    if cur.fetchone()[0] == 0:
        _seed_data(conn)

    conn.commit()
    conn.close()


def _iso(base: datetime, hours_offset: float = 0.0) -> str:
    return (base + timedelta(hours=hours_offset)).strftime("%Y-%m-%dT%H:%M:%S")


def _seed_data(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    now = datetime(2026, 12, 2, 18, 0, 0)

    # 1. Settings (Admin Unit Economics & SME Profile)
    settings_seed = {
        "revenue_per_kg": "45",
        "airline_cost_per_kg": "30",
        "hub_handling_per_kg": "3",
        "last_mile_per_kg": "4",
        "volumetric_divisor": "5000",
        "gst_percent": "18",
        "airline_feed_mode": "Simulated IndiGo (6E) Capacity Feed",
        "sme_active_id": "SME-001",
        "sme_company_name": "Kovai Precision Auto Components Pvt Ltd",
        "sme_gstin": "33AABCK4821M1Z7",
        "sme_default_hub": "CJB",
        "sme_address": "Plot 42, SIDCO Industrial Estate, Kurichi, Coimbatore 641021",
    }
    for k, v in settings_seed.items():
        cur.execute("INSERT INTO settings (key, value) VALUES (?, ?)", (k, v))

    # 2. Users (Role Switcher Personas)
    users_seed = [
        ("USR-SME-01", "Arjun Subramanian", "arjun@kovaiprecision.in", "sme", "CJB", "SME-001", "Procurement & Dispatch Lead"),
        ("USR-HUB-01", "Karthik Venkatesh", "karthik.cjb@bellyconnect.in", "hub", "CJB", None, "Coimbatore Hub Supervisor"),
        ("USR-ADM-01", "Meera Nair", "meera.ops@bellyconnect.in", "admin", "BLR", None, "VP Network & Capacity Operations"),
    ]
    cur.executemany(
        "INSERT INTO users (id, name, email, role, hub_code, sme_id, title) VALUES (?, ?, ?, ?, ?, ?, ?)",
        users_seed,
    )

    # 3. SMEs
    smes_seed = [
        ("SME-001", "Kovai Precision Auto Components Pvt Ltd", "33AABCK4821M1Z7", "Coimbatore", "CJB", "Auto parts", "Plot 42, SIDCO Industrial Estate, Coimbatore", "Arjun Subramanian", "+91 98422 41190", "Growth SME"),
        ("SME-002", "Surat WeaveTech Fabrics LLP", "24AAFFS7192D1Z2", "Surat", "STV", "Textiles", "Ring Road Textile Market, Block C-18, Surat", "Neha Patel", "+91 98251 30412", "Scale SME"),
        ("SME-003", "Malwa Forgings & Gears", "03AABFM9031K1Z5", "Ludhiana", "LUH", "Engineering goods", "Focal Point Phase IV, Plot 19, Ludhiana", "Harpreet Singh", "+91 98140 77218", "Growth SME"),
        ("SME-004", "Narmada MedTech Formulations", "23AAACN5512B1Z9", "Indore", "IDR", "Pharmaceuticals", "Sector 3, Pithampur Industrial Area, Indore", "Rohan Deshmukh", "+91 98260 11904", "Enterprise SME"),
        ("SME-005", "PinkCity Precision Electronics", "08AAACP2180L1Z4", "Jaipur", "JAI", "Electronics", "EPIP Sitapura Zone, Plot G-9, Jaipur", "Ananya Rathore", "+91 98290 64531", "Starter SME"),
        ("SME-006", "Kongu Castings & Valves", "33AAACK8842E1Z1", "Coimbatore", "CJB", "Industrial components", "Ganapathy Industrial Corridor, Coimbatore", "Senthil Kumar", "+91 98430 89011", "Growth SME"),
        ("SME-007", "Nilgiri Hydraulics & Pumps", "33AAACN7731Q1Z8", "Coimbatore", "CJB", "Engineering goods", "Neelambur Industrial Park, Coimbatore", "Priya Balaji", "+91 98941 55209", "Scale SME"),
    ]
    cur.executemany(
        "INSERT INTO smes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        smes_seed,
    )

    # 4. Hubs
    for h in HUBS_SEED:
        cur.execute(
            "INSERT INTO hubs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                h["code"], h["city"], h["state"], h["hub_name"], h["tier"],
                h["lat"], h["lng"], h["map_x"], h["map_y"],
                h["operational_status"], h["daily_capacity_kg"], h["address"],
                json.dumps(h["connected_destinations"]),
            ),
        )

    # 5. Delivery Partners
    partners_seed = [
        ("DP-CJB-01", "Kovai Rapid Van Fleet", "Coimbatore", "CJB", "First-Mile Pickup", "Closed Tata Ace EV", 97.4),
        ("DP-DEL-01", "NCR Metro Express Logistics", "Delhi", "DEL", "Last-Mile Delivery", "Temperature-Safe E-Vans", 96.2),
        ("DP-BOM-01", "Sahar Freight Runners", "Mumbai", "BOM", "Last-Mile Delivery", "Panel Vans", 95.8),
        ("DP-BLR-01", "Namma Cargo Last-Mile", "Bengaluru", "BLR", "First & Last-Mile", "EV Cargo Vans", 98.1),
        ("DP-STV-01", "Tapi Textile Shuttle", "Surat", "STV", "First-Mile Pickup", "Covered Mini-Trucks", 96.5),
        ("DP-IDR-01", "Malwa Pharma Cold-Link", "Indore", "IDR", "First-Mile Pickup", "Insulated Vans", 97.9),
        ("DP-HYD-01", "Deccan Air-Link Couriers", "Hyderabad", "HYD", "Last-Mile Delivery", "GPS Cargo Vans", 96.9),
    ]
    cur.executemany("INSERT INTO delivery_partners VALUES (?, ?, ?, ?, ?, ?, ?)", partners_seed)

    # 6. Simulated Flights (IndiGo 6E Mock Capacity Feed)
    flights_seed = [
        # Coimbatore corridors (Key demo route CJB -> DEL has multiple options)
        ("FLT-6E-214", "6E-214", "IndiGo (Simulated)", "A321neo", "CJB", "DEL", _iso(now, 4), _iso(now, 7), 1200, 780, 5.2, 3.6, 30.0, 45.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-418", "6E-418", "IndiGo (Simulated)", "A320neo", "CJB", "DEL", _iso(now, 9), _iso(now, 12), 900, 620, 4.0, 2.8, 30.0, 45.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-632", "6E-632", "IndiGo (Simulated)", "A320neo", "CJB", "DEL", _iso(now, 16), _iso(now, 19), 900, 240, 4.0, 1.1, 31.0, 47.0, "Filling Fast", "Simulated 6E Capacity Feed"),
        ("FLT-6E-509", "6E-509", "IndiGo (Simulated)", "A320neo", "CJB", "BOM", _iso(now, 5), _iso(now, 6.8), 850, 510, 3.8, 2.3, 28.0, 42.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-711", "6E-711", "IndiGo (Simulated)", "ATR 72-600", "CJB", "BLR", _iso(now, 2.5), _iso(now, 3.5), 480, 340, 2.1, 1.5, 24.0, 38.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-388", "6E-388", "IndiGo (Simulated)", "A320neo", "CJB", "HYD", _iso(now, 6), _iso(now, 7.6), 850, 590, 3.8, 2.7, 27.0, 41.0, "Optimal", "Simulated 6E Capacity Feed"),
        # Other Tier-2/3 & Gateway corridors
        ("FLT-6E-172", "6E-172", "IndiGo (Simulated)", "A320neo", "STV", "DEL", _iso(now, 4.5), _iso(now, 6.3), 900, 540, 4.0, 2.4, 29.0, 44.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-289", "6E-289", "IndiGo (Simulated)", "A320neo", "STV", "BLR", _iso(now, 7), _iso(now, 9), 850, 430, 3.6, 1.9, 30.0, 45.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-841", "6E-841", "IndiGo (Simulated)", "A320neo", "LUH", "BOM", _iso(now, 5.5), _iso(now, 7.8), 800, 390, 3.5, 1.8, 31.0, 46.0, "Filling Fast", "Simulated 6E Capacity Feed"),
        ("FLT-6E-334", "6E-334", "IndiGo (Simulated)", "A320neo", "IDR", "DEL", _iso(now, 3.5), _iso(now, 5.1), 850, 610, 3.8, 2.9, 28.0, 43.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-455", "6E-455", "IndiGo (Simulated)", "A320neo", "IDR", "BLR", _iso(now, 8), _iso(now, 10), 850, 480, 3.8, 2.2, 29.0, 44.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-519", "6E-519", "IndiGo (Simulated)", "A320neo", "JAI", "BOM", _iso(now, 4), _iso(now, 5.8), 900, 520, 4.0, 2.5, 28.0, 43.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-602", "6E-602", "IndiGo (Simulated)", "A321neo", "NAG", "DEL", _iso(now, 6), _iso(now, 7.7), 1150, 710, 5.0, 3.4, 27.0, 42.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-745", "6E-745", "IndiGo (Simulated)", "A321neo", "AMD", "DEL", _iso(now, 3), _iso(now, 4.6), 1100, 310, 4.8, 1.4, 28.0, 43.0, "Filling Fast", "Simulated 6E Capacity Feed"),
        ("FLT-6E-901", "6E-901", "IndiGo (Simulated)", "A321neo", "BLR", "DEL", _iso(now, 5), _iso(now, 7.8), 1300, 820, 5.6, 3.8, 30.0, 46.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-118", "6E-118", "IndiGo (Simulated)", "A321neo", "HYD", "DEL", _iso(now, 5.5), _iso(now, 7.9), 1250, 680, 5.2, 3.1, 29.0, 45.0, "Optimal", "Simulated 6E Capacity Feed"),
        ("FLT-6E-205", "6E-205", "IndiGo (Simulated)", "A321neo", "MAA", "DEL", _iso(now, 6.5), _iso(now, 9.2), 1200, 140, 5.0, 0.7, 30.0, 46.0, "Near Full", "Simulated 6E Capacity Feed"),
        ("FLT-6E-312", "6E-312", "IndiGo (Simulated)", "A321neo", "BOM", "DEL", _iso(now, 4), _iso(now, 6.1), 1350, 740, 5.8, 3.5, 29.0, 44.0, "Optimal", "Simulated 6E Capacity Feed"),
    ]
    cur.executemany("INSERT INTO flights VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", flights_seed)

    # 7. Shipments (Rich multi-status dataset + CJB->DEL consolidation pool)
    # Note: Let's include BC-2026-1024 and 3 other CJB->DEL shipments already at "Received at Origin Hub" (total 320 kg)
    # so when an SME books a 100 kg CJB->DEL shipment and receives it, total CJB->DEL pool reaches 420 kg!
    raw_shipments = [
        ("BC-2026-1024", "SME-006", "Kongu Castings & Valves", "Coimbatore", "CJB", "Delhi", "DEL", "Ganapathy Industrial Corridor, Coimbatore", "Okhla Phase III, Plot 88, New Delhi", "Auto parts", 4, 110.0, 55, 45, 40, 185000, "2026-12-02", "Standard", "Received at Origin Hub", "CJB", None, None, None, None, 45.0, -14.0, "Precision CNC brake calipers; verified at CJB Dock 2."),
        ("BC-2026-1025", "SME-007", "Nilgiri Hydraulics & Pumps", "Coimbatore", "CJB", "Delhi", "DEL", "Neelambur Industrial Park, Coimbatore", "Mayapuri Industrial Area Phase II, New Delhi", "Engineering goods", 3, 95.0, 60, 45, 38, 142000, "2026-12-02", "Standard", "Received at Origin Hub", "CJB", None, None, None, None, 45.0, -12.0, "Submersible pump shafts; shrink-wrapped crates."),
        ("BC-2026-1026", "SME-001", "Kovai Precision Auto Components Pvt Ltd", "Coimbatore", "CJB", "Delhi", "DEL", "Plot 42, SIDCO Industrial Estate, Coimbatore", "IMT Manesar Sector 7, Gurugram, Delhi NCR", "Auto parts", 2, 65.0, 50, 40, 35, 98000, "2026-12-02", "Express", "Received at Origin Hub", "CJB", None, None, None, None, 45.0, -10.0, "Machined gearbox housings for Tier-1 OEM line."),
        ("BC-2026-1027", "SME-006", "Kongu Castings & Valves", "Coimbatore", "CJB", "Delhi", "DEL", "Ganapathy Industrial Corridor, Coimbatore", "Patparganj Industrial Area, Delhi", "Industrial components", 2, 50.0, 45, 40, 30, 74000, "2026-12-02", "Standard", "Received at Origin Hub", "CJB", None, None, None, None, 45.0, -9.0, "Brass pressure relief valves."),
        # Active flights / consolidated / in-transit / delivered across India
        ("BC-2026-1018", "SME-002", "Surat WeaveTech Fabrics LLP", "Surat", "STV", "Delhi", "DEL", "Ring Road Textile Market, Surat", "Gandhi Nagar Wholesale Hub, Delhi", "Textiles", 8, 220.0, 65, 50, 40, 210000, "2026-12-01", "Standard", "In Transit", "STV", "FLT-6E-172", "6E-172", "BATCH-STV-DEL-004", "MAN-STV-DEL-004", 44.0, -28.0, "High-thread jacquard fabric sample rolls."),
        ("BC-2026-1019", "SME-004", "Narmada MedTech Formulations", "Indore", "IDR", "Bengaluru", "BLR", "Sector 3, Pithampur, Indore", "Electronic City Phase 1, Bengaluru", "Pharmaceuticals", 5, 140.0, 50, 40, 35, 420000, "2026-12-01", "Express", "Loaded on Aircraft", "IDR", "FLT-6E-455", "6E-455", "BATCH-IDR-BLR-002", "MAN-IDR-BLR-002", 52.0, -24.0, "Non-cold-chain diagnostic reagent kits."),
        ("BC-2026-1020", "SME-003", "Malwa Forgings & Gears", "Ludhiana", "LUH", "Mumbai", "BOM", "Focal Point Phase IV, Ludhiana", "MIDC Andheri East, Mumbai", "Engineering goods", 6, 310.0, 60, 45, 42, 265000, "2026-12-01", "Standard", "Arrived at Destination", "BOM", "FLT-6E-841", "6E-841", "BATCH-LUH-BOM-007", "MAN-LUH-BOM-007", 46.0, -34.0, "Forged bevel gears; cleared at Mumbai terminal."),
        ("BC-2026-1021", "SME-005", "PinkCity Precision Electronics", "Jaipur", "JAI", "Mumbai", "BOM", "EPIP Sitapura Zone, Jaipur", "Lamington Tech Park, Mumbai", "Electronics", 4, 85.0, 48, 38, 32, 315000, "2026-12-01", "Express", "Out for Delivery", "BOM", "FLT-6E-519", "6E-519", "BATCH-JAI-BOM-003", "MAN-JAI-BOM-003", 49.0, -38.0, "LED driver PCBs; out with Sahar Freight Runners."),
        ("BC-2026-1022", "SME-001", "Kovai Precision Auto Components Pvt Ltd", "Coimbatore", "CJB", "Mumbai", "BOM", "Plot 42, SIDCO Industrial Estate, Coimbatore", "Chakan Auto Cluster Dispatch, Pune/Mumbai", "Auto parts", 4, 160.0, 55, 45, 36, 195000, "2026-11-30", "Standard", "Delivered", "BOM", "FLT-6E-509", "6E-509", "BATCH-CJB-BOM-011", "MAN-CJB-BOM-011", 42.0, -52.0, "Delivered ahead of 24h SLA; signed POD received."),
        ("BC-2026-1023", "SME-002", "Surat WeaveTech Fabrics LLP", "Surat", "STV", "Bengaluru", "BLR", "Ring Road Textile Market, Surat", "Bommasandra Apparel Park, Bengaluru", "Textiles", 5, 175.0, 60, 45, 38, 162000, "2026-11-30", "Standard", "Delivered", "BLR", "FLT-6E-289", "6E-289", "BATCH-STV-BLR-009", "MAN-STV-BLR-009", 45.0, -58.0, "Delivered to Bommasandra Apparel Park."),
        ("BC-2026-1028", "SME-004", "Narmada MedTech Formulations", "Indore", "IDR", "Delhi", "DEL", "Pithampur Industrial Area, Indore", "Okhla Pharma Hub, New Delhi", "Pharmaceuticals", 3, 90.0, 45, 38, 32, 380000, "2026-12-02", "Express", "Manifest Ready", "IDR", "FLT-6E-334", "6E-334", "BATCH-IDR-DEL-005", "MAN-IDR-DEL-005", 50.0, -16.0, "Sterile blister packaging components."),
        ("BC-2026-1029", "SME-007", "Nilgiri Hydraulics & Pumps", "Coimbatore", "CJB", "Hyderabad", "HYD", "Neelambur Industrial Park, Coimbatore", "Balanagar Industrial Estate, Hyderabad", "Industrial components", 5, 190.0, 58, 44, 38, 178000, "2026-12-02", "Standard", "Flight Booked", "CJB", "FLT-6E-388", "6E-388", "BATCH-CJB-HYD-002", None, 41.0, -11.0, "Hydraulic manifold blocks."),
        ("BC-2026-1030", "SME-003", "Malwa Forgings & Gears", "Ludhiana", "LUH", "Delhi", "DEL", "Focal Point Phase IV, Ludhiana", "Bawana Industrial Sector 2, Delhi", "Engineering goods", 3, 125.0, 50, 40, 35, 112000, "2026-11-29", "Standard", "Delivered", "DEL", None, "Surface-Air Relay", "BATCH-LUH-DEL-001", "MAN-LUH-DEL-001", 39.0, -75.0, "Delivered with signed e-POD."),
        ("BC-2026-1031", "SME-005", "PinkCity Precision Electronics", "Jaipur", "JAI", "Chennai", "MAA", "EPIP Sitapura Zone, Jaipur", "Guindy Industrial Estate, Chennai", "Electronics", 2, 48.0, 42, 34, 28, 154000, "2026-12-02", "Express", "Pickup Scheduled", "JAI", None, None, None, None, 48.0, -4.0, "Scheduled pickup via Jaipur local partner."),
        ("BC-2026-1032", "SME-001", "Kovai Precision Auto Components Pvt Ltd", "Coimbatore", "CJB", "Bengaluru", "BLR", "Plot 42, SIDCO Industrial Estate, Coimbatore", "Hosur-Electronic City Feeder, Bengaluru", "Auto parts", 3, 78.0, 48, 38, 32, 118000, "2026-11-28", "Standard", "Delivered", "BLR", "FLT-6E-711", "6E-711", "BATCH-CJB-BLR-006", "MAN-CJB-BLR-006", 38.0, -96.0, "Delivered on schedule."),
        ("BC-2026-1033", "SME-002", "Surat WeaveTech Fabrics LLP", "Surat", "STV", "Hyderabad", "HYD", "Ring Road Textile Market, Surat", "Jeedimetla Industrial Area, Hyderabad", "Textiles", 4, 155.0, 58, 44, 36, 138000, "2026-11-27", "Standard", "Delivered", "HYD", None, "6E-318", "BATCH-STV-HYD-001", "MAN-STV-HYD-001", 44.0, -120.0, "Delivered to Jeedimetla."),
        ("BC-2026-1034", "SME-006", "Kongu Castings & Valves", "Coimbatore", "CJB", "Chennai", "MAA", "Ganapathy Industrial Corridor, Coimbatore", "Ambattur Industrial Estate, Chennai", "Industrial components", 6, 260.0, 56, 44, 36, 240000, "2026-11-26", "Standard", "Delivered", "MAA", None, "6E-512", "BATCH-CJB-MAA-003", "MAN-CJB-MAA-003", 40.0, -145.0, "Delivered to Ambattur plant."),
        ("BC-2026-1035", "SME-004", "Narmada MedTech Formulations", "Indore", "IDR", "Ahmedabad", "AMD", "Pithampur Industrial Area, Indore", "Sanand Pharma Cluster, Ahmedabad", "Pharmaceuticals", 4, 130.0, 48, 38, 32, 290000, "2026-11-25", "Express", "Delivered", "AMD", None, "6E-401", "BATCH-IDR-AMD-002", "MAN-IDR-AMD-002", 47.0, -170.0, "Delivered within 20 hours."),
    ]

    for row in raw_shipments:
        (
            sid, sme_id, sme_name, pcity, ocode, dcity, dcode, paddr, daddr,
            cat, pkgs, aw, l_cm, w_cm, h_cm, dval, pdate, pref, status,
            chub, fid, fnum, bid, mid, rate, offset_h, notes
        ) = row
        vol_w = compute_volumetric_weight(l_cm, w_cm, h_cm, pkgs)
        chg_w = compute_chargeable_weight(aw, vol_w)
        vol_cbm = compute_volume_cbm(l_cm, w_cm, h_cm, pkgs)
        total_cost = round(chg_w * rate, 2)
        created_ts = _iso(now, offset_h)
        verified_w = aw if SHIPMENT_STATUSES.index(status) >= 2 else None
        verified_by = "Karthik Venkatesh" if verified_w is not None else None
        barcode = f"BC-{ocode}-{sid.split('-')[-1]}"

        cur.execute(
            """INSERT INTO shipments VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )""",
            (
                sid, sme_id, sme_name, pcity, ocode, dcity, dcode, paddr, daddr,
                cat, pkgs, aw, l_cm, w_cm, h_cm, vol_w, chg_w, vol_cbm,
                dval, pdate, pref, status, chub, fid, fnum, bid, mid,
                rate, total_cost, verified_w, verified_by, barcode, notes, created_ts
            ),
        )

        # Cargo packages
        per_pkg_w = round(aw / pkgs, 2)
        scan_status = "Verified" if SHIPMENT_STATUSES.index(status) >= 2 else "Pending Scan"
        scanned_at = _iso(now, offset_h + 1.5) if scan_status == "Verified" else None
        for idx in range(1, pkgs + 1):
            pkg_id = f"PKG-{sid.split('-')[-1]}-{idx:02d}"
            pkg_bc = f"{barcode}-{idx:02d}"
            cur.execute(
                "INSERT INTO cargo_packages VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (pkg_id, sid, pkg_bc, idx, per_pkg_w, f"{l_cm}x{w_cm}x{h_cm}", scan_status, scanned_at),
            )

        # Tracking events up to current status
        target_idx = SHIPMENT_STATUSES.index(status)
        for st_idx in range(target_idx + 1):
            st_name = SHIPMENT_STATUSES[st_idx]
            ev_ts = _iso(now, offset_h + (st_idx * 1.4))
            loc = _milestone_location(st_name, pcity, ocode, dcity, dcode, fnum)
            title, note, actor = _milestone_copy(st_name, sid, ocode, dcode, fnum, bid, mid)
            cur.execute(
                "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
                (sid, st_name, title, loc, ev_ts, note, actor),
            )

        # Payments
        cur.execute(
            "INSERT INTO payments VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                f"PAY-{sid.split('-')[-1]}",
                sid,
                sme_id,
                round(total_cost * 1.18, 2),
                "Corporate B2B Credit" if sme_id in ("SME-001", "SME-004") else "UPI B2B Settlement",
                "Paid (Simulated)",
                created_ts,
            ),
        )

    # 8. Pre-existing Consolidation Batches & Manifests (plus CJB-DEL demo ready pool!)
    batches_seed = [
        ("BATCH-STV-DEL-004", "STV", "DEL", "FLT-6E-172", "6E-172", "MAN-STV-DEL-004", json.dumps(["BC-2026-1018"]), 1, 220.0, 8, 1.04, "Dispatched", "Surat Hub Ops", _iso(now, -22), _iso(now, -18)),
        ("BATCH-IDR-BLR-002", "IDR", "BLR", "FLT-6E-455", "6E-455", "MAN-IDR-BLR-002", json.dumps(["BC-2026-1019"]), 1, 140.0, 5, 0.35, "Dispatched", "Indore Hub Ops", _iso(now, -20), _iso(now, -16)),
        ("BATCH-IDR-DEL-005", "IDR", "DEL", "FLT-6E-334", "6E-334", "MAN-IDR-DEL-005", json.dumps(["BC-2026-1028"]), 1, 90.0, 3, 0.16, "Manifest Ready", "Indore Hub Ops", _iso(now, -10), None),
        ("BATCH-LUH-BOM-007", "LUH", "BOM", "FLT-6E-841", "6E-841", "MAN-LUH-BOM-007", json.dumps(["BC-2026-1020"]), 1, 310.0, 6, 0.68, "Arrived", "Ludhiana Hub Ops", _iso(now, -30), _iso(now, -26)),
    ]
    cur.executemany(
        "INSERT INTO consolidation_batches VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        batches_seed,
    )

    manifests_seed = [
        ("MAN-STV-DEL-004", "BATCH-STV-DEL-004", "6E-172", "STV", "DEL", json.dumps(["BC-2026-1018"]), 220.0, 8, 1, "Surat Hub Ops", _iso(now, -20)),
        ("MAN-IDR-BLR-002", "BATCH-IDR-BLR-002", "6E-455", "IDR", "BLR", json.dumps(["BC-2026-1019"]), 140.0, 5, 1, "Indore Hub Ops", _iso(now, -18)),
        ("MAN-IDR-DEL-005", "BATCH-IDR-DEL-005", "6E-334", "IDR", "DEL", json.dumps(["BC-2026-1028"]), 90.0, 3, 1, "Indore Hub Ops", _iso(now, -9)),
        ("MAN-LUH-BOM-007", "BATCH-LUH-BOM-007", "6E-841", "LUH", "BOM", json.dumps(["BC-2026-1020"]), 310.0, 6, 1, "Ludhiana Hub Ops", _iso(now, -28)),
    ]
    cur.executemany(
        "INSERT INTO manifests VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        manifests_seed,
    )

    # 9. Operational Feed
    feed_seed = [
        ("Shipment BC-2026-1024 received at Coimbatore Hub (110 kg Auto parts verified)", "hub", "BC-2026-1024", "CJB", _iso(now, -1.2)),
        ("Manifest MAN-IDR-DEL-005 created for IDR → DEL on flight 6E-334", "manifest", "BC-2026-1028", "IDR", _iso(now, -2.5)),
        ("Cargo loaded onto flight 6E-455 (IDR → BLR, 140 kg)", "flight", "BC-2026-1019", "IDR", _iso(now, -3.8)),
        ("Shipment BC-2026-1020 arrived at Mumbai destination hub", "arrival", "BC-2026-1020", "BOM", _iso(now, -5.0)),
        ("Shipment BC-2026-1021 out for delivery in Mumbai via Sahar Freight Runners", "delivery", "BC-2026-1021", "BOM", _iso(now, -6.5)),
        ("Simulated IndiGo (6E) capacity feed refreshed: 18 passenger flights active", "capacity", None, "BLR", _iso(now, -8.0)),
    ]
    cur.executemany(
        "INSERT INTO operational_feed (message, category, shipment_id, hub_code, timestamp) VALUES (?, ?, ?, ?, ?)",
        feed_seed,
    )


def _milestone_location(
    status: str, pcity: str, ocode: str, dcity: str, dcode: str, fnum: Optional[str]
) -> str:
    if status in ("Booking Confirmed", "Pickup Scheduled"):
        return f"{pcity} SME Facility ({ocode})"
    if status in ("Received at Origin Hub", "Consolidated", "Flight Booked", "Manifest Ready"):
        return f"{pcity} Consolidation Hub ({ocode})"
    if status in ("Loaded on Aircraft", "In Transit"):
        return f"Flight {fnum or '6E-214'} ({ocode} → {dcode})"
    return f"{dcity} Destination Hub ({dcode})"


def _milestone_copy(
    status: str,
    sid: str,
    ocode: str,
    dcode: str,
    fnum: Optional[str],
    bid: Optional[str],
    mid: Optional[str],
) -> tuple[str, str, str]:
    flight_label = fnum or "6E-214"
    batch_label = bid or f"BATCH-{ocode}-{dcode}"
    man_label = mid or f"MAN-{ocode}-{dcode}"
    mapping = {
        "Booking Confirmed": ("Booking Confirmed", f"Digital airway bill generated for {sid}; payment verified (simulated).", "sme"),
        "Pickup Scheduled": ("First-Mile Pickup Scheduled", f"Local pickup partner assigned at {ocode} industrial zone.", "system"),
        "Received at Origin Hub": ("Received at Origin Hub", f"Cargo scanned, weighed, and security-screened at {ocode} hub.", "hub"),
        "Consolidated": ("Consolidated into Destination Batch", f"Aggregated into {dcode}-bound batch {batch_label}.", "hub"),
        "Flight Booked": ("Belly-Hold Capacity Matched", f"Allocated to simulated passenger flight {flight_label} ({ocode} → {dcode}).", "system"),
        "Manifest Ready": ("Air Cargo Manifest Ready", f"Manifest {man_label} finalized and cleared for airline handover.", "hub"),
        "Loaded on Aircraft": ("Loaded onto Passenger Aircraft", f"ULD/bulk cargo loaded into belly hold of {flight_label}.", "hub"),
        "In Transit": ("In Transit (Simulated Telemetry)", f"Aircraft {flight_label} en route from {ocode} to {dcode}.", "airline"),
        "Arrived at Destination": ("Arrived at Destination Hub", f"Offloaded at {dcode} airport terminal and inducted into destination hub.", "hub"),
        "Out for Delivery": ("Out for Final-Mile Delivery", f"Handed over to {dcode} last-mile partner for consignee delivery.", "delivery"),
        "Delivered": ("Delivered to Consignee", f"Proof of Delivery (e-POD) captured for {sid}.", "delivery"),
    }
    return mapping.get(status, (status, f"Status updated to {status}.", "system"))


def get_settings(db_path: str = DB_PATH) -> Dict[str, Any]:
    conn = get_conn(db_path)
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    conn.close()
    raw = {r["key"]: r["value"] for r in rows}
    for num_key in ("revenue_per_kg", "airline_cost_per_kg", "hub_handling_per_kg", "last_mile_per_kg", "volumetric_divisor", "gst_percent"):
        if num_key in raw:
            raw[num_key] = float(raw[num_key])
    return raw


def get_full_state(db_path: str = DB_PATH) -> Dict[str, Any]:
    conn = get_conn(db_path)
    settings = get_settings(db_path)

    users = [dict(r) for r in conn.execute("SELECT * FROM users").fetchall()]
    smes = [dict(r) for r in conn.execute("SELECT * FROM smes").fetchall()]
    hubs = []
    for r in conn.execute("SELECT * FROM hubs").fetchall():
        d = dict(r)
        d["connected_destinations"] = json.loads(d.pop("connected_destinations_json"))
        hubs.append(d)

    delivery_partners = [dict(r) for r in conn.execute("SELECT * FROM delivery_partners").fetchall()]
    flights = [dict(r) for r in conn.execute("SELECT * FROM flights ORDER BY origin_code, departure_time").fetchall()]
    shipments = [dict(r) for r in conn.execute("SELECT * FROM shipments ORDER BY created_at DESC").fetchall()]
    packages = [dict(r) for r in conn.execute("SELECT * FROM cargo_packages").fetchall()]

    batches = []
    for r in conn.execute("SELECT * FROM consolidation_batches ORDER BY created_at DESC").fetchall():
        d = dict(r)
        d["shipment_ids"] = json.loads(d.pop("shipment_ids_json"))
        batches.append(d)

    manifests = []
    for r in conn.execute("SELECT * FROM manifests ORDER BY created_at DESC").fetchall():
        d = dict(r)
        d["shipment_ids"] = json.loads(d.pop("shipment_ids_json"))
        manifests.append(d)

    tracking_events = [
        dict(r) for r in conn.execute("SELECT * FROM tracking_events ORDER BY shipment_id, id ASC").fetchall()
    ]
    payments = [dict(r) for r in conn.execute("SELECT * FROM payments ORDER BY paid_at DESC").fetchall()]
    operational_feed = [
        dict(r) for r in conn.execute("SELECT * FROM operational_feed ORDER BY id DESC LIMIT 30").fetchall()
    ]
    conn.close()

    return {
        "statuses": SHIPMENT_STATUSES,
        "categories": CARGO_CATEGORIES,
        "settings": settings,
        "users": users,
        "smes": smes,
        "hubs": hubs,
        "delivery_partners": delivery_partners,
        "flights": flights,
        "shipments": shipments,
        "packages": packages,
        "batches": batches,
        "manifests": manifests,
        "tracking_events": tracking_events,
        "payments": payments,
        "operational_feed": operational_feed,
    }


def _add_feed(conn: sqlite3.Connection, message: str, category: str, shipment_id: Optional[str] = None, hub_code: Optional[str] = None) -> None:
    ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    conn.execute(
        "INSERT INTO operational_feed (message, category, shipment_id, hub_code, timestamp) VALUES (?, ?, ?, ?, ?)",
        (message, category, shipment_id, hub_code, ts),
    )


def create_shipment(payload: Dict[str, Any], db_path: str = DB_PATH) -> Dict[str, Any]:
    conn = get_conn(db_path)
    settings = get_settings(db_path)

    # Validate weight 10-500 kg
    actual_w = float(payload.get("actual_weight_kg", 0))
    if actual_w < 10 or actual_w > 500:
        conn.close()
        raise ValueError("Shipment weight must be between 10 kg and 500 kg.")

    origin_code = str(payload["origin_code"]).upper().strip()
    dest_code = str(payload["destination_code"]).upper().strip()
    if origin_code == dest_code:
        conn.close()
        raise ValueError("Pickup city and destination city must be different.")

    hub_origin = conn.execute("SELECT * FROM hubs WHERE code = ?", (origin_code,)).fetchone()
    hub_dest = conn.execute("SELECT * FROM hubs WHERE code = ?", (dest_code,)).fetchone()
    if not hub_origin or not hub_dest:
        conn.close()
        raise ValueError("Invalid origin or destination hub code.")

    # Generate sequential BC-2026-XXXX ID
    rows = conn.execute("SELECT id FROM shipments WHERE id LIKE 'BC-2026-%'").fetchall()
    max_num = 1035
    for r in rows:
        try:
            num = int(r["id"].split("-")[-1])
            if num > max_num:
                max_num = num
        except ValueError:
            pass
    new_num = max_num + 1
    shipment_id = f"BC-2026-{new_num}"

    sme_id = payload.get("sme_id") or str(settings.get("sme_active_id", "SME-001"))
    sme_row = conn.execute("SELECT * FROM smes WHERE id = ?", (sme_id,)).fetchone()
    sme_name = sme_row["company_name"] if sme_row else str(settings.get("sme_company_name", "Demo SME"))

    pkgs = max(1, int(payload.get("packages", 1)))
    l_cm = max(10.0, float(payload.get("length_cm", 50)))
    w_cm = max(10.0, float(payload.get("width_cm", 40)))
    h_cm = max(10.0, float(payload.get("height_cm", 35)))
    divisor = float(settings.get("volumetric_divisor", 5000))
    vol_w = compute_volumetric_weight(l_cm, w_cm, h_cm, pkgs, divisor)
    chg_w = compute_chargeable_weight(actual_w, vol_w)
    vol_cbm = compute_volume_cbm(l_cm, w_cm, h_cm, pkgs)

    rate = float(payload.get("indicative_rate_per_kg") or settings.get("revenue_per_kg", 45))
    total_cost = round(chg_w * rate, 2)
    flight_id = payload.get("flight_id")
    flight_number = payload.get("flight_number")
    now_ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    barcode = f"BC-{origin_code}-{new_num}"

    cur = conn.cursor()
    cur.execute(
        """INSERT INTO shipments VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )""",
        (
            shipment_id,
            sme_id,
            sme_name,
            hub_origin["city"],
            origin_code,
            hub_dest["city"],
            dest_code,
            payload["pickup_address"].strip(),
            payload["delivery_address"].strip(),
            payload["cargo_category"],
            pkgs,
            actual_w,
            l_cm,
            w_cm,
            h_cm,
            vol_w,
            chg_w,
            vol_cbm,
            float(payload.get("declared_value_inr", 50000)),
            payload["pickup_date"],
            payload.get("delivery_preference", "Standard"),
            "Pickup Scheduled",
            origin_code,
            flight_id,
            flight_number,
            None,
            None,
            rate,
            total_cost,
            None,
            None,
            barcode,
            payload.get("notes", ""),
            now_ts,
        ),
    )

    per_pkg_w = round(actual_w / pkgs, 2)
    for idx in range(1, pkgs + 1):
        cur.execute(
            "INSERT INTO cargo_packages VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (f"PKG-{new_num}-{idx:02d}", shipment_id, f"{barcode}-{idx:02d}", idx, per_pkg_w, f"{l_cm}x{w_cm}x{h_cm}", "Pending Scan", None),
        )

    for st in ("Booking Confirmed", "Pickup Scheduled"):
        loc = _milestone_location(st, hub_origin["city"], origin_code, hub_dest["city"], dest_code, flight_number)
        title, note, actor = _milestone_copy(st, shipment_id, origin_code, dest_code, flight_number, None, None)
        cur.execute(
            "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
            (shipment_id, st, title, loc, now_ts, note, actor),
        )

    total_paid = round(total_cost * 1.18, 2)
    cur.execute(
        "INSERT INTO payments VALUES (?, ?, ?, ?, ?, ?, ?)",
        (f"PAY-{new_num}", shipment_id, sme_id, total_paid, payload.get("payment_method", "Corporate B2B Credit"), "Paid (Simulated)", now_ts),
    )

    _add_feed(
        conn,
        f"New booking {shipment_id}: {actual_w:.0f} kg {payload['cargo_category']} ({origin_code} → {dest_code}) added to {hub_origin['city']} Hub queue",
        "booking",
        shipment_id,
        origin_code,
    )

    conn.commit()
    created = dict(conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone())
    conn.close()
    return created


def receive_shipment_at_hub(
    shipment_id: str,
    verified_weight_kg: Optional[float] = None,
    operator_name: str = "Karthik Venkatesh",
    notes: Optional[str] = None,
    db_path: str = DB_PATH,
) -> Dict[str, Any]:
    conn = get_conn(db_path)
    row = conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Shipment {shipment_id} not found.")

    s = dict(row)
    vw = float(verified_weight_kg) if verified_weight_kg is not None else float(s["actual_weight_kg"])
    now_ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    new_chg_w = compute_chargeable_weight(vw, float(s["volumetric_weight_kg"]))

    conn.execute(
        """UPDATE shipments
           SET status = 'Received at Origin Hub',
               verified_weight_kg = ?,
               chargeable_weight_kg = ?,
               verified_by = ?,
               notes = COALESCE(?, notes)
           WHERE id = ?""",
        (vw, new_chg_w, operator_name, notes, shipment_id),
    )
    conn.execute(
        "UPDATE cargo_packages SET scan_status = 'Verified', scanned_at = ? WHERE shipment_id = ?",
        (now_ts, shipment_id),
    )

    existing_ev = conn.execute(
        "SELECT 1 FROM tracking_events WHERE shipment_id = ? AND status = 'Received at Origin Hub'",
        (shipment_id,),
    ).fetchone()
    if not existing_ev:
        loc = f"{s['pickup_city']} Consolidation Hub ({s['origin_code']})"
        conn.execute(
            "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, 'hub', 1)",
            (
                shipment_id,
                "Received at Origin Hub",
                "Received & Verified at Origin Hub",
                loc,
                now_ts,
                f"Barcode scanned & weight verified at {vw:.1f} kg by {operator_name}.",
            ),
        )

    _add_feed(
        conn,
        f"Shipment {shipment_id} received & verified ({vw:.0f} kg) at {s['pickup_city']} Hub",
        "hub",
        shipment_id,
        s["origin_code"],
    )
    conn.commit()
    updated = dict(conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone())
    conn.close()
    return updated


def create_consolidation_batch(
    origin_code: str,
    destination_code: str,
    shipment_ids: List[str],
    flight_id: str,
    created_by: str = "Karthik Venkatesh",
    db_path: str = DB_PATH,
) -> Dict[str, Any]:
    if not shipment_ids:
        raise ValueError("Select at least one shipment to consolidate.")

    conn = get_conn(db_path)
    placeholders = ",".join("?" for _ in shipment_ids)
    rows = conn.execute(f"SELECT * FROM shipments WHERE id IN ({placeholders})", shipment_ids).fetchall()
    if len(rows) != len(shipment_ids):
        conn.close()
        raise ValueError("One or more selected shipments were not found.")

    shipments = [dict(r) for r in rows]
    origin_code = origin_code.upper().strip()
    destination_code = destination_code.upper().strip()
    for s in shipments:
        if s["origin_code"] != origin_code or s["destination_code"] != destination_code:
            conn.close()
            raise ValueError(f"All shipments in a batch must share route {origin_code} → {destination_code}.")

    flight = conn.execute("SELECT * FROM flights WHERE id = ?", (flight_id,)).fetchone()
    if not flight:
        conn.close()
        raise ValueError("Selected flight was not found.")
    flight_d = dict(flight)

    total_w = round(sum(float(s.get("verified_weight_kg") or s["actual_weight_kg"]) for s in shipments), 2)
    total_pkgs = sum(int(s["packages"]) for s in shipments)
    total_vol = round(sum(float(s["volume_cbm"]) for s in shipments), 3)

    if total_w > float(flight_d["available_weight_kg"]):
        conn.close()
        raise ValueError(
            f"Batch weight ({total_w} kg) exceeds available belly capacity on {flight_d['flight_number']} ({flight_d['available_weight_kg']} kg)."
        )

    existing_batches = conn.execute(
        "SELECT COUNT(*) FROM consolidation_batches WHERE origin_code = ? AND destination_code = ?",
        (origin_code, destination_code),
    ).fetchone()[0]
    seq = existing_batches + 1
    batch_id = f"BATCH-{origin_code}-{destination_code}-{seq:03d}"
    now_ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")

    conn.execute(
        "INSERT INTO consolidation_batches VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            batch_id, origin_code, destination_code, flight_d["id"], flight_d["flight_number"],
            None, json.dumps(shipment_ids), len(shipments), total_w, total_pkgs, total_vol,
            "Batch Created", created_by, now_ts, None,
        ),
    )

    for s in shipments:
        sid = s["id"]
        conn.execute(
            "UPDATE shipments SET status = 'Flight Booked', batch_id = ?, flight_id = ?, flight_number = ? WHERE id = ?",
            (batch_id, flight_d["id"], flight_d["flight_number"], sid),
        )
        for st in ("Consolidated", "Flight Booked"):
            exists = conn.execute(
                "SELECT 1 FROM tracking_events WHERE shipment_id = ? AND status = ?", (sid, st)
            ).fetchone()
            if not exists:
                loc = _milestone_location(st, s["pickup_city"], origin_code, s["destination_city"], destination_code, flight_d["flight_number"])
                title, note, actor = _milestone_copy(st, sid, origin_code, destination_code, flight_d["flight_number"], batch_id, None)
                conn.execute(
                    "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
                    (sid, st, title, loc, now_ts, note, actor),
                )

    _add_feed(
        conn,
        f"Batch {batch_id} consolidated ({len(shipments)} shipments, {total_w:.0f} kg) & matched to {flight_d['flight_number']}",
        "consolidation",
        shipment_ids[0],
        origin_code,
    )

    conn.commit()
    created = dict(conn.execute("SELECT * FROM consolidation_batches WHERE id = ?", (batch_id,)).fetchone())
    created["shipment_ids"] = json.loads(created.pop("shipment_ids_json"))
    conn.close()
    return created


def create_manifest_for_batch(
    batch_id: str,
    generated_by: str = "Karthik Venkatesh",
    db_path: str = DB_PATH,
) -> Dict[str, Any]:
    conn = get_conn(db_path)
    row = conn.execute("SELECT * FROM consolidation_batches WHERE id = ?", (batch_id,)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Batch {batch_id} not found.")
    b = dict(row)
    if b.get("manifest_id"):
        m = dict(conn.execute("SELECT * FROM manifests WHERE id = ?", (b["manifest_id"],)).fetchone())
        m["shipment_ids"] = json.loads(m.pop("shipment_ids_json"))
        conn.close()
        return m

    existing_man = conn.execute(
        "SELECT COUNT(*) FROM manifests WHERE origin_code = ? AND destination_code = ?",
        (b["origin_code"], b["destination_code"]),
    ).fetchone()[0]
    manifest_id = f"MAN-{b['origin_code']}-{b['destination_code']}-{existing_man + 1:03d}"
    now_ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    sids = json.loads(b["shipment_ids_json"])

    conn.execute(
        "INSERT INTO manifests VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)",
        (
            manifest_id, batch_id, b["flight_number"], b["origin_code"], b["destination_code"],
            b["shipment_ids_json"], b["total_weight_kg"], b["total_packages"], generated_by, now_ts,
        ),
    )
    conn.execute(
        "UPDATE consolidation_batches SET manifest_id = ?, status = 'Manifest Ready' WHERE id = ?",
        (manifest_id, batch_id),
    )

    for sid in sids:
        s = dict(conn.execute("SELECT * FROM shipments WHERE id = ?", (sid,)).fetchone())
        conn.execute(
            "UPDATE shipments SET status = 'Manifest Ready', manifest_id = ? WHERE id = ?",
            (manifest_id, sid),
        )
        exists = conn.execute(
            "SELECT 1 FROM tracking_events WHERE shipment_id = ? AND status = 'Manifest Ready'", (sid,)
        ).fetchone()
        if not exists:
            loc = _milestone_location("Manifest Ready", s["pickup_city"], s["origin_code"], s["destination_city"], s["destination_code"], b["flight_number"])
            title, note, actor = _milestone_copy("Manifest Ready", sid, s["origin_code"], s["destination_code"], b["flight_number"], batch_id, manifest_id)
            conn.execute(
                "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
                (sid, "Manifest Ready", title, loc, now_ts, note, actor),
            )

    _add_feed(
        conn,
        f"Manifest {manifest_id} created for {b['origin_code']} → {b['destination_code']} ({b['total_weight_kg']:.0f} kg on {b['flight_number']})",
        "manifest",
        sids[0] if sids else None,
        b["origin_code"],
    )

    conn.commit()
    m = dict(conn.execute("SELECT * FROM manifests WHERE id = ?", (manifest_id,)).fetchone())
    m["shipment_ids"] = json.loads(m.pop("shipment_ids_json"))
    conn.close()
    return m


def dispatch_batch(batch_id: str, db_path: str = DB_PATH) -> Dict[str, Any]:
    conn = get_conn(db_path)
    row = conn.execute("SELECT * FROM consolidation_batches WHERE id = ?", (batch_id,)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Batch {batch_id} not found.")
    b = dict(row)
    if b["status"] == "Dispatched":
        b["shipment_ids"] = json.loads(b.pop("shipment_ids_json"))
        conn.close()
        return b

    now_ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    sids = json.loads(b["shipment_ids_json"])

    # Deduct capacity on assigned simulated flight
    if b.get("flight_id"):
        flt = conn.execute("SELECT * FROM flights WHERE id = ?", (b["flight_id"],)).fetchone()
        if flt:
            new_w = max(0.0, round(float(flt["available_weight_kg"]) - float(b["total_weight_kg"]), 2))
            new_v = max(0.0, round(float(flt["available_volume_cbm"]) - float(b["total_volume_cbm"]), 3))
            ratio = new_w / max(1.0, float(flt["total_weight_kg"]))
            cap_status = "Full" if ratio <= 0.05 else ("Near Full" if ratio <= 0.2 else ("Filling Fast" if ratio <= 0.45 else "Optimal"))
            conn.execute(
                "UPDATE flights SET available_weight_kg = ?, available_volume_cbm = ?, capacity_status = ? WHERE id = ?",
                (new_w, new_v, cap_status, b["flight_id"]),
            )

    conn.execute(
        "UPDATE consolidation_batches SET status = 'Dispatched', dispatched_at = ? WHERE id = ?",
        (now_ts, batch_id),
    )

    for sid in sids:
        s = dict(conn.execute("SELECT * FROM shipments WHERE id = ?", (sid,)).fetchone())
        conn.execute("UPDATE shipments SET status = 'Loaded on Aircraft' WHERE id = ?", (sid,))
        exists = conn.execute(
            "SELECT 1 FROM tracking_events WHERE shipment_id = ? AND status = 'Loaded on Aircraft'", (sid,)
        ).fetchone()
        if not exists:
            loc = _milestone_location("Loaded on Aircraft", s["pickup_city"], s["origin_code"], s["destination_city"], s["destination_code"], b["flight_number"])
            title, note, actor = _milestone_copy("Loaded on Aircraft", sid, s["origin_code"], s["destination_code"], b["flight_number"], batch_id, b.get("manifest_id"))
            conn.execute(
                "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
                (sid, "Loaded on Aircraft", title, loc, now_ts, note, actor),
            )

    _add_feed(
        conn,
        f"Cargo loaded onto flight {b['flight_number']} ({b['origin_code']} → {b['destination_code']}, {b['total_weight_kg']:.0f} kg dispatched)",
        "flight",
        sids[0] if sids else None,
        b["origin_code"],
    )
    conn.commit()
    updated = dict(conn.execute("SELECT * FROM consolidation_batches WHERE id = ?", (batch_id,)).fetchone())
    updated["shipment_ids"] = json.loads(updated.pop("shipment_ids_json"))
    conn.close()
    return updated


def advance_shipment_status(
    shipment_id: str,
    target_status: Optional[str] = None,
    custom_note: Optional[str] = None,
    db_path: str = DB_PATH,
) -> Dict[str, Any]:
    conn = get_conn(db_path)
    row = conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Shipment {shipment_id} not found.")
    s = dict(row)

    cur_idx = SHIPMENT_STATUSES.index(s["status"])
    if target_status:
        if target_status not in SHIPMENT_STATUSES:
            conn.close()
            raise ValueError(f"Unknown shipment status: {target_status}")
        next_idx = SHIPMENT_STATUSES.index(target_status)
    else:
        next_idx = min(len(SHIPMENT_STATUSES) - 1, cur_idx + 1)

    now_ts = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    final_status = SHIPMENT_STATUSES[next_idx]
    current_hub = s["destination_code"] if next_idx >= 8 else s["origin_code"]

    # Ensure every milestone up to next_idx is recorded
    for idx in range(cur_idx + 1, next_idx + 1):
        st = SHIPMENT_STATUSES[idx]
        exists = conn.execute(
            "SELECT 1 FROM tracking_events WHERE shipment_id = ? AND status = ?", (shipment_id, st)
        ).fetchone()
        if not exists:
            loc = _milestone_location(st, s["pickup_city"], s["origin_code"], s["destination_city"], s["destination_code"], s["flight_number"])
            title, note, actor = _milestone_copy(st, shipment_id, s["origin_code"], s["destination_code"], s["flight_number"], s["batch_id"], s["manifest_id"])
            if custom_note and idx == next_idx:
                note = custom_note
            conn.execute(
                "INSERT INTO tracking_events (shipment_id, status, title, location, timestamp, note, actor_role, is_simulated) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
                (shipment_id, st, title, loc, now_ts, note, actor),
            )

    conn.execute(
        "UPDATE shipments SET status = ?, current_hub_code = ? WHERE id = ?",
        (final_status, current_hub, shipment_id),
    )

    if final_status == "Arrived at Destination":
        _add_feed(conn, f"Shipment {shipment_id} arrived at {s['destination_city']} destination hub", "arrival", shipment_id, s["destination_code"])
    elif final_status == "Delivered":
        _add_feed(conn, f"Shipment {shipment_id} delivered to consignee in {s['destination_city']} (e-POD captured)", "delivery", shipment_id, s["destination_code"])
    else:
        _add_feed(conn, f"Shipment {shipment_id} progressed to {final_status}", "tracking", shipment_id, current_hub)

    conn.commit()
    updated = dict(conn.execute("SELECT * FROM shipments WHERE id = ?", (shipment_id,)).fetchone())
    conn.close()
    return updated


def add_simulated_flight(payload: Dict[str, Any], db_path: str = DB_PATH) -> Dict[str, Any]:
    conn = get_conn(db_path)
    fnum = str(payload["flight_number"]).upper().strip()
    fid = f"FLT-{fnum}-{datetime.now().strftime('%H%M%S')}"
    total_w = float(payload.get("total_weight_kg", 900))
    total_v = float(payload.get("total_volume_cbm", 4.0))
    airline_cost = float(payload.get("airline_cost_per_kg", 30.0))
    sell_rate = float(payload.get("indicative_sell_rate_kg", 45.0))
    now = datetime.now()
    dep = payload.get("departure_time") or _iso(now, 6)
    arr = payload.get("arrival_time") or _iso(now, 8.5)

    conn.execute(
        "INSERT INTO flights VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            fid, fnum, payload.get("airline", "IndiGo (Simulated)"), payload.get("aircraft_type", "A320neo"),
            payload["origin_code"].upper(), payload["destination_code"].upper(),
            dep, arr, total_w, total_w, total_v, total_v, airline_cost, sell_rate,
            "Optimal", "Simulated Configurable Feed",
        ),
    )
    _add_feed(
        conn,
        f"Simulated flight {fnum} ({payload['origin_code'].upper()} → {payload['destination_code'].upper()}, {total_w:.0f} kg) added to mock capacity feed",
        "capacity",
        None,
        payload["origin_code"].upper(),
    )
    conn.commit()
    row = dict(conn.execute("SELECT * FROM flights WHERE id = ?", (fid,)).fetchone())
    conn.close()
    return row


def update_settings(payload: Dict[str, Any], db_path: str = DB_PATH) -> Dict[str, Any]:
    conn = get_conn(db_path)
    for k, v in payload.items():
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (str(k), str(v)),
        )
    _add_feed(conn, "Platform unit economics & configuration updated by Admin", "settings", None, None)
    conn.commit()
    conn.close()
    return get_settings(db_path)
