export type CameraStatus = "active" | "offline" | "maintenance";

export interface Camera {
  id: string;
  name: string;
  location: string;
  status: CameraStatus;
  lat: number;
  lng: number;
  road: string;
  detectionCount: number;
  lastSeen: string;
}

export interface TrajectoryHop {
  cameraId: string;
  plate: string;
  timestamp: string;
  confidence: number;
  plateScore: number;
  timeScore: number;
  visualScore: number;
  direction: "NB" | "SB" | "EB" | "WB";
  speed?: number;
}

export interface Vehicle {
  plate: string;
  make: string;
  color: string;
  type: "Car" | "SUV" | "Truck" | "Motorcycle" | "Auto";
  blacklisted: boolean;
  trajectory: TrajectoryHop[];
  firstSeen: string;
  lastSeen: string;
  totalSightings: number;
  totalDistance?: string;
  avgSpeed?: number;
}

export interface BlacklistEntry {
  id: string;
  plate: string;
  reason: string;
  addedBy: string;
  addedAt: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  lastAlert: string | null;
  alertCount: number;
}

export interface AlertItem {
  id: string;
  type: "BLACKLIST" | "SPEED" | "LOITER" | "ZONE" | "ANOMALY";
  plate: string;
  cameraId: string;
  cameraName: string;
  timestamp: string;
  resolved: boolean;
  details: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
}

export interface TrafficStat {
  hour: string;
  vehicles: number;
  avgSpeed: number;
  congestionIndex: number;
}

export interface OdFlow {
  from: string;
  to: string;
  count: number;
}

// ─────────────────────────────────────────────
// CAMERAS — Real Ahmedabad intersections
// ─────────────────────────────────────────────

export const CAMERAS: Camera[] = [
  // Western Ahmedabad / SG Highway corridor
  { id: "CAM-001", name: "ISKCON Circle", location: "SG Highway, Ahmedabad", status: "active", lat: 23.0302, lng: 72.5072, road: "SG Highway", detectionCount: 8241, lastSeen: "just now" },
  { id: "CAM-002", name: "Vastrapur Lake Circle", location: "Vastrapur, Ahmedabad", status: "active", lat: 23.0355, lng: 72.5290, road: "Vastrapur Lake Road", detectionCount: 6830, lastSeen: "just now" },
  { id: "CAM-003", name: "Bodakdev Cross Road", location: "Bodakdev, Ahmedabad", status: "active", lat: 23.0362, lng: 72.5082, road: "Judges Bungalow Road", detectionCount: 5417, lastSeen: "just now" },
  { id: "CAM-004", name: "Thaltej Circle", location: "Thaltej, Ahmedabad", status: "active", lat: 23.0564, lng: 72.5062, road: "SG Highway / Thaltej", detectionCount: 4902, lastSeen: "just now" },
  { id: "CAM-005", name: "Sola Bhagwat Cross Road", location: "Sola, Ahmedabad", status: "active", lat: 23.0660, lng: 72.5329, road: "Sola Road", detectionCount: 3841, lastSeen: "2 min ago" },
  { id: "CAM-006", name: "Helmet Cross Roads", location: "Memnagar, Ahmedabad", status: "active", lat: 23.0482, lng: 72.5387, road: "Drive-In Road / 132ft Ring Road", detectionCount: 11023, lastSeen: "just now" },
  { id: "CAM-007", name: "Gurukul Road Signal", location: "Gurukul, Ahmedabad", status: "active", lat: 23.0465, lng: 72.5325, road: "Gurukul Road", detectionCount: 4290, lastSeen: "just now" },
  { id: "CAM-008", name: "Science City Road Junction", location: "Science City, Ahmedabad", status: "offline", lat: 23.0750, lng: 72.5120, road: "Science City Road", detectionCount: 0, lastSeen: "52 min ago" },

  // Central Ahmedabad (West of River & Ashram Road Corridor)
  { id: "CAM-009", name: "CG Road / Law Garden", location: "Ellisbridge, Ahmedabad", status: "active", lat: 23.0255, lng: 72.5585, road: "CG Road", detectionCount: 9182, lastSeen: "just now" },
  { id: "CAM-010", name: "Navrangpura Cross Road", location: "Navrangpura, Ahmedabad", status: "active", lat: 23.0360, lng: 72.5520, road: "Stadium Road / Navrangpura", detectionCount: 7621, lastSeen: "just now" },
  { id: "CAM-011", name: "Swastik Cross Roads", location: "Navrangpura, Ahmedabad", status: "active", lat: 23.0335, lng: 72.5585, road: "CG Road", detectionCount: 8830, lastSeen: "just now" },
  { id: "CAM-012", name: "Ellis Bridge Junction", location: "Town Hall, Ahmedabad", status: "active", lat: 23.0225, lng: 72.5695, road: "Ashram Road (Town Hall West Bank)", detectionCount: 6501, lastSeen: "just now" },
  { id: "CAM-013", name: "Ashram Road / Income Tax", location: "Income Tax, Ahmedabad", status: "maintenance", lat: 23.0425, lng: 72.5695, road: "Ashram Road", detectionCount: 2100, lastSeen: "8 min ago" },
  { id: "CAM-014", name: "Gheekanta Road", location: "Gheekanta, Ahmedabad", status: "active", lat: 23.0292, lng: 72.5893, road: "Gheekanta Road", detectionCount: 5340, lastSeen: "just now" },
  { id: "CAM-015", name: "Kalupur Railway Station", location: "Kalupur, Ahmedabad", status: "active", lat: 23.0273, lng: 72.6015, road: "Kalupur Station Road", detectionCount: 7812, lastSeen: "just now" },

  // North Ahmedabad
  { id: "CAM-016", name: "Chandkheda Circle", location: "Chandkheda, Ahmedabad", status: "active", lat: 23.1177, lng: 72.5678, road: "SH-41", detectionCount: 5590, lastSeen: "just now" },
  { id: "CAM-017", name: "New CG Road Junction", location: "Chandkheda, Ahmedabad", status: "active", lat: 23.0929, lng: 72.5867, road: "New CG Road", detectionCount: 4120, lastSeen: "just now" },
  { id: "CAM-018", name: "Naroda Patiya Circle", location: "Naroda, Ahmedabad", status: "active", lat: 23.0600, lng: 72.6296, road: "Naroda Road", detectionCount: 6230, lastSeen: "just now" },
  { id: "CAM-019", name: "Nikol Junction", location: "Nikol, Ahmedabad", status: "offline", lat: 23.0541, lng: 72.6423, road: "Nikol Road", detectionCount: 0, lastSeen: "1h 23m ago" },

  // East & South Ahmedabad
  { id: "CAM-020", name: "Gomtipur Main Road", location: "Gomtipur, Ahmedabad", status: "active", lat: 23.0228, lng: 72.6234, road: "Gomtipur Road", detectionCount: 4870, lastSeen: "just now" },
  { id: "CAM-021", name: "Maninagar Char Rasta", location: "Maninagar, Ahmedabad", status: "active", lat: 22.9991, lng: 72.6038, road: "Maninagar Cross Road", detectionCount: 8034, lastSeen: "just now" },
  { id: "CAM-022", name: "Narol Circle", location: "Narol, Ahmedabad", status: "active", lat: 22.9693, lng: 72.5920, road: "Narol-Sarkhej Road", detectionCount: 6701, lastSeen: "just now" },
  { id: "CAM-023", name: "Satellite Road Junction", location: "Satellite, Ahmedabad", status: "active", lat: 23.0222, lng: 72.5182, road: "132ft Ring Road / Shivranjani", detectionCount: 5512, lastSeen: "just now" },
  { id: "CAM-024", name: "Paldi Circle", location: "Paldi, Ahmedabad", status: "active", lat: 23.0128, lng: 72.5620, road: "Paldi Cross Road / Ashram Road", detectionCount: 5120, lastSeen: "just now" },
];

// ─────────────────────────────────────────────
// VEHICLE TRAJECTORIES (using real camera IDs)
// ─────────────────────────────────────────────

export const VEHICLES: Vehicle[] = [
  {
    plate: "GJ01MF4821",
    make: "Maruti Swift", color: "White", type: "Car",
    blacklisted: false,
    firstSeen: "07:14:32", lastSeen: "08:22:55", totalSightings: 7,
    totalDistance: "14.2 km", avgSpeed: 34,
    trajectory: [
      { cameraId: "CAM-001", plate: "GJ01MF4821", timestamp: "07:14:32", confidence: 0.97, plateScore: 0.99, timeScore: 0.95, visualScore: 0.91, direction: "EB", speed: 42 },
      { cameraId: "CAM-002", plate: "GJ01MF4821", timestamp: "07:21:08", confidence: 0.95, plateScore: 0.97, timeScore: 0.94, visualScore: 0.89, direction: "EB", speed: 38 },
      { cameraId: "CAM-009", plate: "GJ01MF4821", timestamp: "07:28:45", confidence: 0.94, plateScore: 0.96, timeScore: 0.92, visualScore: 0.88, direction: "SB", speed: 31 },
      { cameraId: "CAM-010", plate: "GJ01MF4821", timestamp: "07:37:19", confidence: 0.93, plateScore: 0.95, timeScore: 0.91, visualScore: 0.86, direction: "SB", speed: 28 },
      { cameraId: "CAM-011", plate: "GJ01MF4821", timestamp: "07:51:02", confidence: 0.92, plateScore: 0.94, timeScore: 0.90, visualScore: 0.85, direction: "EB", speed: 22 },
      { cameraId: "CAM-012", plate: "GJ01MF4821", timestamp: "08:04:37", confidence: 0.96, plateScore: 0.98, timeScore: 0.93, visualScore: 0.90, direction: "SB", speed: 36 },
      { cameraId: "CAM-024", plate: "GJ01MF4821", timestamp: "08:22:55", confidence: 0.94, plateScore: 0.97, timeScore: 0.91, visualScore: 0.87, direction: "SB", speed: 41 },
    ]
  },
  {
    plate: "GJ02CD7743",
    make: "Honda City", color: "Silver", type: "Car",
    blacklisted: false,
    firstSeen: "08:02:17", lastSeen: "08:44:51", totalSightings: 5,
    totalDistance: "9.8 km", avgSpeed: 27,
    trajectory: [
      { cameraId: "CAM-016", plate: "GJ02CD7743", timestamp: "08:02:17", confidence: 0.91, plateScore: 0.93, timeScore: 0.89, visualScore: 0.85, direction: "SB", speed: 45 },
      { cameraId: "CAM-017", plate: "GJ02CD7743", timestamp: "08:11:44", confidence: 0.93, plateScore: 0.95, timeScore: 0.91, visualScore: 0.87, direction: "SB", speed: 38 },
      { cameraId: "CAM-006", plate: "GJ02CD7743", timestamp: "08:19:08", confidence: 0.90, plateScore: 0.92, timeScore: 0.88, visualScore: 0.84, direction: "SB", speed: 29 },
      { cameraId: "CAM-009", plate: "GJ02CD7743", timestamp: "08:29:33", confidence: 0.94, plateScore: 0.96, timeScore: 0.92, visualScore: 0.88, direction: "SB", speed: 21 },
      { cameraId: "CAM-012", plate: "GJ02CD7743", timestamp: "08:44:51", confidence: 0.92, plateScore: 0.94, timeScore: 0.90, visualScore: 0.86, direction: "SB", speed: 18 },
    ]
  },
  {
    plate: "DL8CAF0012",
    make: "Toyota Innova", color: "Grey", type: "SUV",
    blacklisted: true,
    firstSeen: "06:58:44", lastSeen: "09:12:03", totalSightings: 9,
    totalDistance: "22.1 km", avgSpeed: 29,
    trajectory: [
      { cameraId: "CAM-004", plate: "DL8CAF0012", timestamp: "06:58:44", confidence: 0.88, plateScore: 0.90, timeScore: 0.86, visualScore: 0.82, direction: "SB", speed: 52 },
      { cameraId: "CAM-005", plate: "DL8CAF0012", timestamp: "07:09:22", confidence: 0.91, plateScore: 0.93, timeScore: 0.89, visualScore: 0.85, direction: "SB", speed: 47 },
      { cameraId: "CAM-007", plate: "DL8CAF0012", timestamp: "07:18:57", confidence: 0.93, plateScore: 0.95, timeScore: 0.91, visualScore: 0.87, direction: "SB", speed: 34 },
      { cameraId: "CAM-009", plate: "DL8CAF0012", timestamp: "07:32:41", confidence: 0.90, plateScore: 0.92, timeScore: 0.88, visualScore: 0.84, direction: "SB", speed: 19 },
      { cameraId: "CAM-010", plate: "DL8CAF0012", timestamp: "07:47:12", confidence: 0.94, plateScore: 0.96, timeScore: 0.92, visualScore: 0.88, direction: "EB", speed: 26 },
      { cameraId: "CAM-011", plate: "DL8CAF0012", timestamp: "08:03:29", confidence: 0.89, plateScore: 0.91, timeScore: 0.87, visualScore: 0.83, direction: "EB", speed: 22 },
      { cameraId: "CAM-014", plate: "DL8CAF0012", timestamp: "08:21:44", confidence: 0.92, plateScore: 0.94, timeScore: 0.90, visualScore: 0.86, direction: "EB", speed: 31 },
      { cameraId: "CAM-015", plate: "DL8CAF0012", timestamp: "08:39:17", confidence: 0.95, plateScore: 0.97, timeScore: 0.93, visualScore: 0.89, direction: "NB", speed: 28 },
      { cameraId: "CAM-020", plate: "DL8CAF0012", timestamp: "09:12:03", confidence: 0.91, plateScore: 0.93, timeScore: 0.89, visualScore: 0.85, direction: "NB", speed: 35 },
    ]
  },
  {
    plate: "GJ01HB2290",
    make: "Bajaj Auto", color: "Yellow", type: "Auto",
    blacklisted: false,
    firstSeen: "09:31:04", lastSeen: "10:02:18", totalSightings: 4,
    totalDistance: "5.6 km", avgSpeed: 19,
    trajectory: [
      { cameraId: "CAM-006", plate: "GJ01HB2290", timestamp: "09:31:04", confidence: 0.89, plateScore: 0.91, timeScore: 0.87, visualScore: 0.83, direction: "SB", speed: 22 },
      { cameraId: "CAM-007", plate: "GJ01HB2290", timestamp: "09:41:29", confidence: 0.91, plateScore: 0.93, timeScore: 0.89, visualScore: 0.85, direction: "SB", speed: 18 },
      { cameraId: "CAM-009", plate: "GJ01HB2290", timestamp: "09:52:47", confidence: 0.90, plateScore: 0.92, timeScore: 0.88, visualScore: 0.84, direction: "SB", speed: 15 },
      { cameraId: "CAM-010", plate: "GJ01HB2290", timestamp: "10:02:18", confidence: 0.93, plateScore: 0.95, timeScore: 0.91, visualScore: 0.87, direction: "WB", speed: 17 },
    ]
  },
  {
    plate: "22BH1234AB",
    make: "Tata Nexon", color: "Navy Blue", type: "SUV",
    blacklisted: false,
    firstSeen: "11:04:22", lastSeen: "11:58:09", totalSightings: 6,
    totalDistance: "11.7 km", avgSpeed: 31,
    trajectory: [
      { cameraId: "CAM-022", plate: "22BH1234AB", timestamp: "11:04:22", confidence: 0.96, plateScore: 0.98, timeScore: 0.94, visualScore: 0.90, direction: "NB", speed: 38 },
      { cameraId: "CAM-024", plate: "22BH1234AB", timestamp: "11:12:41", confidence: 0.94, plateScore: 0.96, timeScore: 0.92, visualScore: 0.88, direction: "NB", speed: 29 },
      { cameraId: "CAM-012", plate: "22BH1234AB", timestamp: "11:21:08", confidence: 0.97, plateScore: 0.99, timeScore: 0.95, visualScore: 0.91, direction: "NB", speed: 24 },
      { cameraId: "CAM-011", plate: "22BH1234AB", timestamp: "11:33:54", confidence: 0.95, plateScore: 0.97, timeScore: 0.93, visualScore: 0.89, direction: "WB", speed: 33 },
      { cameraId: "CAM-010", plate: "22BH1234AB", timestamp: "11:47:22", confidence: 0.93, plateScore: 0.95, timeScore: 0.91, visualScore: 0.87, direction: "WB", speed: 27 },
      { cameraId: "CAM-009", plate: "22BH1234AB", timestamp: "11:58:09", confidence: 0.96, plateScore: 0.98, timeScore: 0.94, visualScore: 0.90, direction: "WB", speed: 31 },
    ]
  },
  {
    plate: "TN10AZ5521",
    make: "Hyundai Creta", color: "Red", type: "SUV",
    blacklisted: true,
    firstSeen: "13:22:09", lastSeen: "14:31:47", totalSightings: 5,
    totalDistance: "8.9 km", avgSpeed: 23,
    trajectory: [
      { cameraId: "CAM-021", plate: "TN10AZ5521", timestamp: "13:22:09", confidence: 0.90, plateScore: 0.92, timeScore: 0.88, visualScore: 0.84, direction: "NB", speed: 31 },
      { cameraId: "CAM-015", plate: "TN10AZ5521", timestamp: "13:35:28", confidence: 0.93, plateScore: 0.95, timeScore: 0.91, visualScore: 0.87, direction: "WB", speed: 25 },
      { cameraId: "CAM-014", plate: "TN10AZ5521", timestamp: "13:48:03", confidence: 0.91, plateScore: 0.93, timeScore: 0.89, visualScore: 0.85, direction: "WB", speed: 18 },
      { cameraId: "CAM-011", plate: "TN10AZ5521", timestamp: "14:04:19", confidence: 0.94, plateScore: 0.96, timeScore: 0.92, visualScore: 0.88, direction: "WB", speed: 21 },
      { cameraId: "CAM-010", plate: "TN10AZ5521", timestamp: "14:31:47", confidence: 0.92, plateScore: 0.94, timeScore: 0.90, visualScore: 0.86, direction: "SB", speed: 28 },
    ]
  },
  {
    plate: "TN87C5106",
    make: "Hyundai i20 N Line", color: "Blue", type: "Car",
    blacklisted: false,
    firstSeen: "12:15:30", lastSeen: "13:42:15", totalSightings: 6,
    totalDistance: "12.4 km", avgSpeed: 33,
    trajectory: [
      { cameraId: "CAM-001", plate: "TN87C5106", timestamp: "12:15:30", confidence: 0.98, plateScore: 0.99, timeScore: 0.95, visualScore: 0.94, direction: "EB", speed: 40 },
      { cameraId: "CAM-002", plate: "TN87C5106", timestamp: "12:28:10", confidence: 0.96, plateScore: 0.98, timeScore: 0.93, visualScore: 0.91, direction: "EB", speed: 36 },
      { cameraId: "CAM-009", plate: "TN87C5106", timestamp: "12:44:22", confidence: 0.97, plateScore: 0.99, timeScore: 0.94, visualScore: 0.92, direction: "SB", speed: 32 },
      { cameraId: "CAM-010", plate: "TN87C5106", timestamp: "13:02:45", confidence: 0.95, plateScore: 0.97, timeScore: 0.92, visualScore: 0.90, direction: "SB", speed: 28 },
      { cameraId: "CAM-012", plate: "TN87C5106", timestamp: "13:21:08", confidence: 0.96, plateScore: 0.98, timeScore: 0.93, visualScore: 0.91, direction: "SB", speed: 35 },
      { cameraId: "CAM-024", plate: "TN87C5106", timestamp: "13:42:15", confidence: 0.94, plateScore: 0.97, timeScore: 0.91, visualScore: 0.89, direction: "SB", speed: 38 },
    ]
  },
];

export const SEARCH_SUGGESTIONS = [
  "TN87C5106", "GJ01MF4821", "GJ02CD7743", "DL8CAF0012", "GJ01HB2290", "22BH1234AB", "TN10AZ5521",
  "GJ01AB1234", "GJ02PQ8821", "GJ27EF3301", "GJ01GH7612",
];

// ─────────────────────────────────────────────
// BLACKLIST
// ─────────────────────────────────────────────

export const BLACKLIST: BlacklistEntry[] = [
  { id: "BL-001", plate: "DL8CAF0012", reason: "Suspected stolen vehicle — reported by Delhi Traffic Police, FIR No. 2024/10/8821", addedBy: "Insp. R. Sharma", addedAt: "2025-11-14 09:31:00", priority: "HIGH", lastAlert: "09:12:03 today", alertCount: 3 },
  { id: "BL-002", plate: "TN10AZ5521", reason: "Vehicle used in robbery — MO Ref. CB/CHN/2025/441", addedBy: "Insp. K. Venkatesh", addedAt: "2026-01-08 14:22:00", priority: "HIGH", lastAlert: "14:31:47 today", alertCount: 1 },
  { id: "BL-003", plate: "GJ01ZZ9981", reason: "Outstanding warrant — Lokayukta Case No. LK/2025/1129", addedBy: "Asst. Comm. P. Patel", addedAt: "2026-03-22 11:05:00", priority: "MEDIUM", lastAlert: "Yesterday 16:42", alertCount: 7 },
  { id: "BL-004", plate: "GJ02XY0099", reason: "Overloaded commercial vehicle — repeated violations", addedBy: "Traffic SI Gohil", addedAt: "2026-07-11 08:44:00", priority: "LOW", lastAlert: "3 days ago", alertCount: 12 },
  { id: "BL-005", plate: "GJ27HH3344", reason: "Insurance lapsed — court notice pending", addedBy: "Traffic SI Mehta", addedAt: "2026-08-05 15:17:00", priority: "LOW", lastAlert: null, alertCount: 0 },
  { id: "BL-006", plate: "GJ01AB5577", reason: "Tampered VIN — forensic verification required", addedBy: "Inspector Desai", addedAt: "2026-09-01 07:30:00", priority: "HIGH", lastAlert: "2 days ago", alertCount: 2 },
];

// ─────────────────────────────────────────────
// ALERTS
// ─────────────────────────────────────────────

export const INITIAL_ALERTS: AlertItem[] = [
  { id: "ALT-001", type: "BLACKLIST", plate: "DL8CAF0012", cameraId: "CAM-020", cameraName: "Gomtipur Main Road", timestamp: "09:12:03", resolved: false, details: "Blacklisted vehicle spotted. Priority: HIGH. FIR No. 2024/10/8821.", severity: "HIGH" },
  { id: "ALT-002", type: "BLACKLIST", plate: "TN10AZ5521", cameraId: "CAM-010", cameraName: "Navrangpura Cross Road", timestamp: "14:31:47", resolved: false, details: "Blacklisted vehicle spotted. Priority: HIGH. MO Ref. CB/CHN/2025/441.", severity: "HIGH" },
  { id: "ALT-003", type: "SPEED", plate: "GJ01MF4821", cameraId: "CAM-011", cameraName: "Swastik Cross Roads", timestamp: "07:51:02", resolved: false, details: "Avg speed 84 km/h between CAM-009 and CAM-011 — exceeds 60 km/h zone limit by 40%.", severity: "MEDIUM" },
  { id: "ALT-004", type: "ANOMALY", plate: "GJ02XB7712", cameraId: "CAM-006", cameraName: "Helmet Cross Roads", timestamp: "11:28:34", resolved: false, details: "Impossible speed detected — 2.1 km in 47 seconds (161 km/h). Possible plate clone.", severity: "HIGH" },
  { id: "ALT-005", type: "LOITER", plate: "GJ01HB2290", cameraId: "CAM-006", cameraName: "Helmet Cross Roads", timestamp: "09:31:04", resolved: true, details: "Vehicle re-appeared at same camera 4 times within 90 minutes. Loitering pattern.", severity: "MEDIUM" },
  { id: "ALT-006", type: "ZONE", plate: "GJ01ZZ9981", cameraId: "CAM-009", cameraName: "CG Road / Law Garden", timestamp: "10:14:22", resolved: true, details: "Entry into restricted zone (VVIP Movement Corridor). Zone policy: NO HEAVY VEHICLES.", severity: "HIGH" },
  { id: "ALT-007", type: "BLACKLIST", plate: "GJ01ZZ9981", cameraId: "CAM-010", cameraName: "Navrangpura Cross Road", timestamp: "Yesterday 16:42", resolved: true, details: "Blacklisted vehicle spotted. Priority: MEDIUM. Lokayukta Case No. LK/2025/1129.", severity: "MEDIUM" },
  { id: "ALT-008", type: "SPEED", plate: "GJ02PQ1190", cameraId: "CAM-022", cameraName: "Narol Circle", timestamp: "06:44:11", resolved: true, details: "Avg speed 112 km/h on Narol-Sarkhej Road. Exceeds highway limit of 80 km/h.", severity: "MEDIUM" },
  { id: "ALT-009", type: "ANOMALY", plate: "GJ27ZA4401", cameraId: "CAM-013", cameraName: "Ashram Road / Income Tax", timestamp: "08:55:19", resolved: true, details: "Plate confidence < 70% across 3 consecutive reads. OCR degradation — check camera lens.", severity: "LOW" },
];

// ─────────────────────────────────────────────
// TRAFFIC ANALYTICS
// ─────────────────────────────────────────────

export const HOURLY_TRAFFIC: TrafficStat[] = [
  { hour: "00:00", vehicles: 312, avgSpeed: 58, congestionIndex: 12 },
  { hour: "01:00", vehicles: 198, avgSpeed: 64, congestionIndex: 8 },
  { hour: "02:00", vehicles: 143, avgSpeed: 67, congestionIndex: 5 },
  { hour: "03:00", vehicles: 121, avgSpeed: 69, congestionIndex: 4 },
  { hour: "04:00", vehicles: 187, avgSpeed: 66, congestionIndex: 6 },
  { hour: "05:00", vehicles: 402, avgSpeed: 61, congestionIndex: 14 },
  { hour: "06:00", vehicles: 1243, avgSpeed: 44, congestionIndex: 38 },
  { hour: "07:00", vehicles: 2891, avgSpeed: 28, congestionIndex: 71 },
  { hour: "08:00", vehicles: 3412, avgSpeed: 19, congestionIndex: 88 },
  { hour: "09:00", vehicles: 2934, avgSpeed: 24, congestionIndex: 79 },
  { hour: "10:00", vehicles: 1872, avgSpeed: 36, congestionIndex: 52 },
  { hour: "11:00", vehicles: 1641, avgSpeed: 39, congestionIndex: 44 },
  { hour: "12:00", vehicles: 2108, avgSpeed: 31, congestionIndex: 61 },
  { hour: "13:00", vehicles: 2542, avgSpeed: 26, congestionIndex: 74 },
  { hour: "14:00", vehicles: 1988, avgSpeed: 33, congestionIndex: 57 },
  { hour: "15:00", vehicles: 1743, avgSpeed: 37, congestionIndex: 48 },
  { hour: "16:00", vehicles: 2301, avgSpeed: 29, congestionIndex: 67 },
  { hour: "17:00", vehicles: 3721, avgSpeed: 17, congestionIndex: 91 },
  { hour: "18:00", vehicles: 3892, avgSpeed: 14, congestionIndex: 96 },
  { hour: "19:00", vehicles: 3201, avgSpeed: 21, congestionIndex: 83 },
  { hour: "20:00", vehicles: 2412, avgSpeed: 32, congestionIndex: 68 },
  { hour: "21:00", vehicles: 1821, avgSpeed: 42, congestionIndex: 49 },
  { hour: "22:00", vehicles: 1102, avgSpeed: 51, congestionIndex: 31 },
  { hour: "23:00", vehicles: 614, avgSpeed: 56, congestionIndex: 18 },
];

export const OD_FLOWS: OdFlow[] = [
  { from: "CAM-001", to: "CAM-011", count: 1832 },
  { from: "CAM-022", to: "CAM-006", count: 1641 },
  { from: "CAM-006", to: "CAM-024", count: 1499 },
  { from: "CAM-009", to: "CAM-020", count: 1388 },
  { from: "CAM-016", to: "CAM-012", count: 1201 },
  { from: "CAM-015", to: "CAM-009", count: 1102 },
  { from: "CAM-011", to: "CAM-022", count: 988 },
  { from: "CAM-004", to: "CAM-021", count: 921 },
];

export const CAMERA_DENSITY: Record<string, number> = {
  "CAM-001": 42, "CAM-002": 68, "CAM-003": 51, "CAM-004": 49, "CAM-005": 38,
  "CAM-006": 94, "CAM-007": 61, "CAM-008": 0,  "CAM-009": 89, "CAM-010": 76,
  "CAM-011": 88, "CAM-012": 65, "CAM-013": 22, "CAM-014": 53, "CAM-015": 79,
  "CAM-016": 55, "CAM-017": 41, "CAM-018": 62, "CAM-019": 0,  "CAM-020": 48,
  "CAM-021": 73, "CAM-022": 67, "CAM-023": 58, "CAM-024": 51,
};

export const WEEKLY_TREND = [
  { day: "Mon", vehicles: 47821, alerts: 12 },
  { day: "Tue", vehicles: 51203, alerts: 9 },
  { day: "Wed", vehicles: 49812, alerts: 14 },
  { day: "Thu", vehicles: 52341, alerts: 11 },
  { day: "Fri", vehicles: 58902, alerts: 18 },
  { day: "Sat", vehicles: 43211, alerts: 7 },
  { day: "Sun", vehicles: 38441, alerts: 5 },
];

export const LIVE_STATS = {
  totalDetectionsToday: 124832,
  activeVehicles: 3241,
  activeCameras: 21,
  totalCameras: 24,
  offlineCameras: 2,
  maintenanceCameras: 1,
  activeAlerts: 4,
  resolvedAlerts: 5,
  blacklistHits: 3,
  avgCitySpeed: 24,
  peakHour: "18:00",
  congestionIndex: 78,
};

// Recent detections for live feed
export const RECENT_DETECTIONS = [
  { plate: "GJ01AB3441", camera: "CAM-006", time: "just now", conf: 97 },
  { plate: "GJ02CD8812", camera: "CAM-009", time: "12s ago", conf: 94 },
  { plate: "GJ01PQ0091", camera: "CAM-011", time: "28s ago", conf: 91 },
  { plate: "GJ27EF5512", camera: "CAM-015", time: "41s ago", conf: 98 },
  { plate: "22BH5678CD", camera: "CAM-022", time: "55s ago", conf: 89 },
  { plate: "GJ01HJ2201", camera: "CAM-004", time: "1m ago", conf: 96 },
  { plate: "GJ02RS4490", camera: "CAM-001", time: "1m ago", conf: 93 },
  { plate: "GJ01KL7731", camera: "CAM-016", time: "2m ago", conf: 88 },
  { plate: "MH12CD7743", camera: "CAM-010", time: "2m ago", conf: 95 },
  { plate: "GJ01UV9922", camera: "CAM-021", time: "2m ago", conf: 97 },
];

export function getCameraById(id: string): Camera | undefined {
  return CAMERAS.find(c => c.id === id);
}

export function getVehicleByPlate(plate: string): Vehicle | undefined {
  return VEHICLES.find(v => v.plate === plate);
}

// ─────────────────────────────────────────────
// PREDEFINED AHMEDABAD MUNICIPAL AREAS
// Geocoded spatial boundaries, centers, cameras, & congestion intelligence
// ─────────────────────────────────────────────

export interface AhmedabadArea {
  id: string;
  name: string;
  category: string;
  center: [number, number];
  zoom: number;
  bounds: [[number, number], [number, number]];
  polygonCoords: [number, number][];
  cameraIds: string[];
  congestionIndex: number;
  congestionLevel: "CRITICAL" | "HEAVY" | "MODERATE" | "FLUID";
  avgSpeed: number;
  speedDeficit: string;
  bottleneck: string;
  dailyVolume: string;
  hourlyVolume: string;
  activeAlerts: number;
}

export const AHMEDABAD_AREAS: AhmedabadArea[] = [
  {
    id: "navrangpura",
    name: "Navrangpura & CG Road",
    category: "Commercial Core",
    center: [23.0315, 72.5560],
    zoom: 15,
    bounds: [[23.020, 72.545], [23.043, 72.568]],
    polygonCoords: [
      [23.042, 72.546], [23.041, 72.566], [23.021, 72.564], [23.022, 72.545], [23.042, 72.546]
    ],
    cameraIds: ["CAM-009", "CAM-010", "CAM-011"],
    congestionIndex: 84,
    congestionLevel: "CRITICAL",
    avgSpeed: 19.4,
    speedDeficit: "-61.2%",
    bottleneck: "Swastik Cross Roads & Law Garden Junction",
    dailyVolume: "25,633",
    hourlyVolume: "2,410",
    activeAlerts: 3,
  },
  {
    id: "ashram_road",
    name: "Ashram Road & Ellis Bridge",
    category: "Arterial River Corridor",
    center: [23.0325, 72.5710],
    zoom: 15,
    bounds: [[23.018, 72.562], [23.048, 72.580]],
    polygonCoords: [
      [23.048, 72.566], [23.047, 72.578], [23.018, 72.574], [23.019, 72.562], [23.048, 72.566]
    ],
    cameraIds: ["CAM-012", "CAM-013", "CAM-022"],
    congestionIndex: 81,
    congestionLevel: "CRITICAL",
    avgSpeed: 21.2,
    speedDeficit: "-57.6%",
    bottleneck: "Income Tax Circle & Town Hall Junction",
    dailyVolume: "24,800",
    hourlyVolume: "2,290",
    activeAlerts: 2,
  },
  {
    id: "ring_road_132",
    name: "132-Ft Ring Road & Memnagar (Helmet)",
    category: "Arterial Ring Expressway",
    center: [23.0473, 72.5356],
    zoom: 15,
    bounds: [[23.038, 72.525], [23.058, 72.548]],
    polygonCoords: [
      [23.058, 72.528], [23.057, 72.546], [23.038, 72.543], [23.039, 72.526], [23.058, 72.528]
    ],
    cameraIds: ["CAM-006", "CAM-007"],
    congestionIndex: 76,
    congestionLevel: "HEAVY",
    avgSpeed: 23.5,
    speedDeficit: "-53.0%",
    bottleneck: "Helmet Cross Roads & Gurukul Road Signal",
    dailyVolume: "15,313",
    hourlyVolume: "1,850",
    activeAlerts: 2,
  },
  {
    id: "sg_highway_central",
    name: "SG Highway Central (Thaltej & Bodakdev)",
    category: "Expressway Flyover",
    center: [23.0410, 72.5070],
    zoom: 15,
    bounds: [[23.025, 72.498], [23.062, 72.518]],
    polygonCoords: [
      [23.062, 72.500], [23.061, 72.516], [23.025, 72.514], [23.026, 72.498], [23.062, 72.500]
    ],
    cameraIds: ["CAM-001", "CAM-003", "CAM-004"],
    congestionIndex: 78,
    congestionLevel: "HEAVY",
    avgSpeed: 24.8,
    speedDeficit: "-50.4%",
    bottleneck: "Thaltej Circle Flyover Merge & ISKCON",
    dailyVolume: "18,560",
    hourlyVolume: "1,980",
    activeAlerts: 1,
  },
  {
    id: "satellite_prahladnagar",
    name: "Satellite, Shivranjani & Prahlad Nagar",
    category: "High-Density Commercial",
    center: [23.0188, 72.5122],
    zoom: 15,
    bounds: [[23.008, 72.500], [23.030, 72.528]],
    polygonCoords: [
      [23.030, 72.502], [23.029, 72.526], [23.008, 72.522], [23.009, 72.501], [23.030, 72.502]
    ],
    cameraIds: ["CAM-019", "CAM-020"],
    congestionIndex: 74,
    congestionLevel: "HEAVY",
    avgSpeed: 26.1,
    speedDeficit: "-47.8%",
    bottleneck: "Shivranjani Cross Roads & Prahlad Nagar Corner",
    dailyVolume: "14,890",
    hourlyVolume: "1,620",
    activeAlerts: 1,
  },
  {
    id: "vastrapur_lake",
    name: "Vastrapur Lake & Drive-In Corridor",
    category: "Commercial & Retail",
    center: [23.0355, 72.5290],
    zoom: 15,
    bounds: [[23.028, 72.520], [23.045, 72.538]],
    polygonCoords: [
      [23.045, 72.522], [23.044, 72.536], [23.028, 72.534], [23.029, 72.521], [23.045, 72.522]
    ],
    cameraIds: ["CAM-002", "CAM-007"],
    congestionIndex: 65,
    congestionLevel: "MODERATE",
    avgSpeed: 29.3,
    speedDeficit: "-41.4%",
    bottleneck: "Vastrapur Lake Circle Ingress",
    dailyVolume: "11,120",
    hourlyVolume: "1,240",
    activeAlerts: 0,
  },
  {
    id: "maninagar_kankaria",
    name: "Maninagar Char Rasta & Kankaria",
    category: "East Central Transit Hub",
    center: [22.9991, 72.6038],
    zoom: 15,
    bounds: [[22.988, 72.590], [23.012, 72.618]],
    polygonCoords: [
      [23.012, 72.592], [23.011, 72.616], [22.988, 72.614], [22.989, 72.591], [23.012, 72.592]
    ],
    cameraIds: ["CAM-017", "CAM-024"],
    congestionIndex: 72,
    congestionLevel: "HEAVY",
    avgSpeed: 23.8,
    speedDeficit: "-52.4%",
    bottleneck: "Maninagar Railway Crossing & Char Rasta",
    dailyVolume: "15,200",
    hourlyVolume: "1,550",
    activeAlerts: 2,
  },
  {
    id: "kalupur_old_city",
    name: "Kalupur Station & Walled Old City",
    category: "High-Transit Old City",
    center: [23.0282, 72.5954],
    zoom: 15,
    bounds: [[23.018, 72.582], [23.038, 72.608]],
    polygonCoords: [
      [23.038, 72.584], [23.037, 72.606], [23.018, 72.604], [23.019, 72.583], [23.038, 72.584]
    ],
    cameraIds: ["CAM-014", "CAM-015"],
    congestionIndex: 79,
    congestionLevel: "HEAVY",
    avgSpeed: 18.2,
    speedDeficit: "-63.6%",
    bottleneck: "Kalupur Railway Station Approach & Gheekanta",
    dailyVolume: "13,152",
    hourlyVolume: "1,480",
    activeAlerts: 3,
  },
  {
    id: "science_city_sola",
    name: "Science City & Sola Bhagwat",
    category: "North-West Emerging Arterial",
    center: [23.0705, 72.5225],
    zoom: 15,
    bounds: [[23.058, 72.505], [23.085, 72.540]],
    polygonCoords: [
      [23.085, 72.508], [23.084, 72.538], [23.058, 72.536], [23.059, 72.506], [23.085, 72.508]
    ],
    cameraIds: ["CAM-005", "CAM-008"],
    congestionIndex: 48,
    congestionLevel: "MODERATE",
    avgSpeed: 38.5,
    speedDeficit: "-23.0%",
    bottleneck: "Sola Bhagwat Cross Road Signal",
    dailyVolume: "3,841",
    hourlyVolume: "420",
    activeAlerts: 0,
  },
  {
    id: "naroda_east",
    name: "Naroda Patiya & Industrial East",
    category: "Industrial Arterial Corridor",
    center: [23.0600, 72.6296],
    zoom: 15,
    bounds: [[23.048, 72.615], [23.075, 72.645]],
    polygonCoords: [
      [23.075, 72.618], [23.074, 72.642], [23.048, 72.640], [23.049, 72.616], [23.075, 72.618]
    ],
    cameraIds: ["CAM-016"],
    congestionIndex: 68,
    congestionLevel: "MODERATE",
    avgSpeed: 31.0,
    speedDeficit: "-38.0%",
    bottleneck: "Naroda Patiya Circle Freight Merge",
    dailyVolume: "6,210",
    hourlyVolume: "780",
    activeAlerts: 1,
  },
  {
    id: "chandkheda_north",
    name: "Chandkheda & New CG Road",
    category: "Northern Ring Sector",
    center: [23.0929, 72.5867],
    zoom: 15,
    bounds: [[23.080, 72.570], [23.108, 72.600]],
    polygonCoords: [
      [23.108, 72.574], [23.107, 72.598], [23.080, 72.596], [23.081, 72.572], [23.108, 72.574]
    ],
    cameraIds: ["CAM-018"],
    congestionIndex: 52,
    congestionLevel: "MODERATE",
    avgSpeed: 36.4,
    speedDeficit: "-27.2%",
    bottleneck: "Chandkheda Circle Ingress",
    dailyVolume: "5,640",
    hourlyVolume: "630",
    activeAlerts: 0,
  },
  {
    id: "narol_highway",
    name: "Narol Circle & South Expressway",
    category: "Heavy Freight Junction",
    center: [22.9693, 72.5920],
    zoom: 15,
    bounds: [[22.955, 72.578], [22.985, 72.605]],
    polygonCoords: [
      [22.985, 72.580], [22.984, 72.603], [22.955, 72.601], [22.956, 72.579], [22.985, 72.580]
    ],
    cameraIds: ["CAM-021"],
    congestionIndex: 61,
    congestionLevel: "MODERATE",
    avgSpeed: 32.5,
    speedDeficit: "-35.0%",
    bottleneck: "Narol Circle NH-48 Heavy Goods Intercept",
    dailyVolume: "6,710",
    hourlyVolume: "810",
    activeAlerts: 1,
  },
  {
    id: "riverfront_shahibaug",
    name: "Sabarmati Riverfront & Shahibaug",
    category: "Scenic Free-Flow Arterial",
    center: [23.0515, 72.5850],
    zoom: 15,
    bounds: [[23.038, 72.572], [23.068, 72.598]],
    polygonCoords: [
      [23.068, 72.575], [23.067, 72.595], [23.038, 72.593], [23.039, 72.573], [23.068, 72.575]
    ],
    cameraIds: ["CAM-022", "CAM-023"],
    congestionIndex: 38,
    congestionLevel: "FLUID",
    avgSpeed: 47.8,
    speedDeficit: "-4.4%",
    bottleneck: "Shahibaug Underpass Drainage Sump",
    dailyVolume: "4,980",
    hourlyVolume: "510",
    activeAlerts: 0,
  },
];

export function getAreaById(id: string): AhmedabadArea | undefined {
  return AHMEDABAD_AREAS.find(a => a.id === id);
}

