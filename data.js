// ===== MOCK REPORT DATABASE =====
const REPORTS = [
  {
    id: "RPT-001", citizen: "aarav", issue_type: "pothole", severity_score: 9,
    department: "Roads Department", notify_police: true, low_confidence: false,
    status: "In Progress", location: "28.6139, 77.2090", landmark: "MG Road, Near Bus Stop 12",
    citizen_summary: "A large, deep pothole has been identified on MG Road near Bus Stop 12, posing a significant risk to vehicles and pedestrians.",
    date: "2026-06-10", icon: "🕳"
  },
  {
    id: "RPT-002", citizen: "aarav", issue_type: "streetlight", severity_score: 5,
    department: "Electrical Department", notify_police: false, low_confidence: false,
    status: "Open", location: "28.6200, 77.2100", landmark: "Sector 14, Main Avenue",
    citizen_summary: "A streetlight is non-functional on Main Avenue in Sector 14, reducing visibility in the area at night.",
    date: "2026-06-11", icon: "💡"
  },
  {
    id: "RPT-003", citizen: "aarav", issue_type: "garbage_overflow", severity_score: 7,
    department: "Sanitation Department", notify_police: false, low_confidence: false,
    status: "Open", location: "28.6100, 77.2050", landmark: "Park Avenue, Gate 3",
    citizen_summary: "Garbage bins near Park Avenue Gate 3 are overflowing, creating unsanitary conditions and a foul odour.",
    date: "2026-06-12", icon: "🗑"
  },
  {
    id: "RPT-004", citizen: "aarav", issue_type: "water_leak", severity_score: 4,
    department: "Water Department", notify_police: false, low_confidence: false,
    status: "Resolved", location: "28.6080, 77.2030", landmark: "Main Street Junction",
    citizen_summary: "A minor water pipe leak was reported at Main Street Junction. The issue has since been resolved.",
    date: "2026-06-08", icon: "💧"
  },
  // Extra for admin
  {
    id: "RPT-005", citizen: "priya", issue_type: "road_sign", severity_score: 8,
    department: "Roads Department", notify_police: true, low_confidence: false,
    status: "Open", location: "28.6300, 77.2200", landmark: "Highway NH-48",
    citizen_summary: "A critical road sign is damaged on NH-48, creating confusion and safety risk for highway users.",
    date: "2026-06-13", icon: "🚧"
  },
  {
    id: "RPT-006", citizen: "raj", issue_type: "other", severity_score: 3,
    department: "General Grievance Cell", notify_police: false, low_confidence: true,
    status: "Open", location: "28.6250, 77.2150", landmark: "City Park",
    citizen_summary: "An unidentified civic issue was reported near City Park and has been forwarded to the General Grievance Cell.",
    date: "2026-06-12", icon: "❓"
  },
  {
    id: "RPT-007", citizen: "meera", issue_type: "water_leak", severity_score: 8,
    department: "Water Department", notify_police: true, low_confidence: false,
    status: "In Progress", location: "28.6190, 77.2080", landmark: "Rajiv Chowk",
    citizen_summary: "A major water main burst near Rajiv Chowk is causing road waterlogging and traffic disruption.",
    date: "2026-06-13", icon: "💧"
  },
  {
    id: "RPT-008", citizen: "priya", issue_type: "streetlight", severity_score: 6,
    department: "Electrical Department", notify_police: false, low_confidence: false,
    status: "Resolved", location: "28.6120, 77.2060", landmark: "Green Park Colony",
    citizen_summary: "A faulty streetlight in Green Park Colony has been repaired and is now functional.",
    date: "2026-06-09", icon: "💡"
  }
];

// Issue type icons and labels
const ISSUE_META = {
  pothole:          { icon: "🕳", label: "Pothole" },
  garbage_overflow: { icon: "🗑", label: "Garbage Overflow" },
  streetlight:      { icon: "💡", label: "Streetlight Issue" },
  water_leak:       { icon: "💧", label: "Water Leak" },
  road_sign:        { icon: "🚧", label: "Road Sign Damage" },
  other:            { icon: "❓", label: "Other / Unclear" }
};

// Citizen-specific report history (for chat context)
const CITIZEN_DATA = {
  name: "Aarav Sharma",
  reports: REPORTS.filter(r => r.citizen === "aarav")
};
