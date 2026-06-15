/**
 * CivicAI Engine — Implements all three AI modes client-side.
 * MODE 1: REPORT_ANALYSIS  |  MODE 2: CITIZEN_ASSISTANT  |  MODE 3: ADMIN_ASSISTANT
 */

// ======================================================
// MODE 1: REPORT_ANALYSIS
// ======================================================
function analyzeReportAI({ imageFile, location, landmark, citizenNote, duplicateReports }) {
  // Simulate AI analysis with rule-based + heuristic logic
  const note = (citizenNote || "").toLowerCase();
  const dupes = parseInt(duplicateReports) || 0;

  // Issue detection from filename + note keywords
  let issueType = detectIssueType(imageFile ? imageFile.name : "", note);
  let baseSeverity = BASE_SEVERITY[issueType];

  // Modifiers
  let severity = baseSeverity;
  if (dupes >= 5) severity += 2;
  else if (dupes >= 2) severity += 1;

  const dangerKeywords = ["deep", "large", "burst", "sparking", "exposed", "blocking", "flooded", "dangerous", "accident", "fire", "live wire"];
  const minorKeywords = ["small", "minor", "little", "slight"];
  if (dangerKeywords.some(k => note.includes(k))) severity += 2;
  if (minorKeywords.some(k => note.includes(k))) severity -= 1;
  severity = Math.min(10, Math.max(1, Math.round(severity)));

  const department = DEPT_MAP[issueType];
  const lowConfidence = issueType === "other";

  const safetyRisk = severity >= 7 && SAFETY_RISK_TYPES.includes(issueType);
  const notifyPolice = safetyRisk;

  const meta = ISSUE_META[issueType];
  const citizenSummary = buildSummary(issueType, severity, location, landmark);
  const reasoning = `Detected ${meta.label} via image/note analysis; severity ${severity} based on base risk (${baseSeverity}), duplicate reports (${dupes}), and note content.`;

  return {
    issue_type: issueType,
    severity_score: severity,
    department,
    notify_police: notifyPolice,
    low_confidence: lowConfidence,
    citizen_summary: citizenSummary,
    reasoning
  };
}

function detectIssueType(filename, note) {
  const fn = filename.toLowerCase();
  const checks = [
    { type: "pothole",          keys: ["pothole","hole","road damage","crack","pit"] },
    { type: "garbage_overflow", keys: ["garbage","trash","waste","bin","overflow","litter","dump"] },
    { type: "streetlight",      keys: ["light","lamp","streetlight","dark","bulb","pole light"] },
    { type: "water_leak",       keys: ["water","leak","pipe","flood","burst","drain","waterlog"] },
    { type: "road_sign",        keys: ["sign","signal","board","traffic sign","damaged sign"] },
  ];
  for (const c of checks) {
    if (c.keys.some(k => fn.includes(k) || note.includes(k))) return c.type;
  }
  return "other";
}

const BASE_SEVERITY = {
  pothole: 6, garbage_overflow: 5, streetlight: 4,
  water_leak: 6, road_sign: 6, other: 3
};

const DEPT_MAP = {
  pothole: "Roads Department", road_sign: "Roads Department",
  garbage_overflow: "Sanitation Department", streetlight: "Electrical Department",
  water_leak: "Water Department", other: "General Grievance Cell"
};

const SAFETY_RISK_TYPES = ["pothole", "road_sign", "water_leak", "streetlight"];

function buildSummary(type, sev, location, landmark) {
  const templates = {
    pothole: `A ${sev >= 7 ? "large, hazardous" : "road"} pothole has been reported${landmark ? " near " + landmark : ""}, posing a risk to vehicles and pedestrians.`,
    garbage_overflow: `Overflowing garbage bins have been reported${landmark ? " at " + landmark : ""}, creating unsanitary conditions in the area.`,
    streetlight: `A ${sev >= 7 ? "critically" : ""} non-functional streetlight has been identified${landmark ? " at " + landmark : ""}, reducing night-time visibility.`,
    water_leak: `A water ${sev >= 7 ? "main burst" : "pipe leak"} has been reported${landmark ? " near " + landmark : ""}${sev >= 7 ? ", causing waterlogging and traffic disruption" : ""}.`,
    road_sign: `A damaged or missing road sign has been reported${landmark ? " on " + landmark : ""}, creating navigational confusion and safety risk.`,
    other: `A civic issue has been reported${landmark ? " near " + landmark : ""} and forwarded to the General Grievance Cell for review.`
  };
  return templates[type] || templates.other;
}

// ======================================================
// MODE 2: CITIZEN_ASSISTANT
// ======================================================
function citizenAssistantAI(userMessage, citizenData) {
  const msg = userMessage.toLowerCase();
  const reports = citizenData.reports;
  const name = citizenData.name.split(" ")[0];

  // Emergency check
  const emergencyKeywords = ["live wire", "sparking", "fire", "explosion", "electrocute", "collapse", "immediate danger", "gas leak"];
  if (emergencyKeywords.some(k => msg.includes(k))) {
    return `⚠️ **This sounds like an emergency!** Please contact your local emergency services (Police: 100, Fire: 101, Ambulance: 108) **immediately**. You can also submit a report here for our records, but please prioritize contacting emergency services first.`;
  }

  // How many / count reports
  if (msg.includes("how many") && msg.includes("report")) {
    return `You have **${reports.length} reports** on record, ${name}. ${reports.filter(r=>r.status==="Open").length} are Open, ${reports.filter(r=>r.status==="In Progress").length} In Progress, and ${reports.filter(r=>r.status==="Resolved").length} Resolved.`;
  }

  // Status of specific type
  for (const type of Object.keys(ISSUE_META)) {
    if (msg.includes(type.replace("_", " ")) || msg.includes(ISSUE_META[type].label.toLowerCase())) {
      const match = reports.find(r => r.issue_type === type);
      if (match) {
        return `Your **${ISSUE_META[type].label}** report (${match.id}) submitted on ${match.date} is currently **${match.status}**. ${statusComment(match.status, match.date)} It has been assigned to the ${match.department}.`;
      }
      return `I don't see a ${ISSUE_META[type].label} report in your history, ${name}. Would you like to submit one using the **New Report** tab?`;
    }
  }

  // Status queries
  if (msg.includes("status") || msg.includes("update") || msg.includes("progress")) {
    const inProgress = reports.filter(r => r.status === "In Progress");
    const open = reports.filter(r => r.status === "Open");
    if (inProgress.length > 0) {
      const r = inProgress[0];
      return `Your ${ISSUE_META[r.issue_type].label} report (${r.id}) is currently **In Progress** with the ${r.department}. ${statusComment("In Progress", r.date)}`;
    }
    if (open.length > 0) {
      return `You have ${open.length} open report(s). The most recent is your **${ISSUE_META[open[0].issue_type].label}** report (${open[0].id}) submitted on ${open[0].date}, currently **Open** and awaiting department action.`;
    }
    return `All your reports are resolved, ${name}! Great news. Feel free to submit a new report if you spot another issue.`;
  }

  // How to report
  if (msg.includes("how") && (msg.includes("report") || msg.includes("submit") || msg.includes("new"))) {
    return `To report a new issue, tap **New Report** in the left sidebar. Upload a clear photo of the issue, pin your location, add an optional note, and hit **Analyze with AI**. Our AI will classify and route it instantly! 📸`;
  }

  // List all reports
  if (msg.includes("list") || msg.includes("all my") || msg.includes("show")) {
    const lines = reports.map(r => `• **${r.id}** — ${ISSUE_META[r.issue_type].label} (${r.status}) — ${r.date}`).join("\n");
    return `Here are all your reports, ${name}:\n\n${lines}`;
  }

  // Resolved
  if (msg.includes("resolved") || msg.includes("fixed") || msg.includes("completed")) {
    const resolved = reports.filter(r => r.status === "Resolved");
    if (resolved.length)
      return `You have ${resolved.length} resolved report(s). The latest is your **${ISSUE_META[resolved[0].issue_type].label}** (${resolved[0].id}) — resolved! 🎉`;
    return `None of your reports are marked resolved yet. If you feel an issue has been fixed, you can contact support to update the status.`;
  }

  // New issue described in text
  if (msg.includes("i see") || msg.includes("there is") || msg.includes("there's") || msg.includes("i noticed")) {
    return `Thanks for flagging that, ${name}! For the best results, please use the **New Report** tab to upload a photo and submit formally — our AI will analyze and route it to the right department right away. 📷`;
  }

  // Default
  return `Hi ${name}! I can help you track your reports, check statuses, or guide you on submitting new issues. Try asking things like *"What's the status of my pothole report?"* or *"How do I submit a new report?"*`;
}

function statusComment(status, date) {
  const days = Math.floor((new Date() - new Date(date)) / 86400000);
  if (status === "In Progress") {
    if (days > 5) return `It's been ${days} days since submission — I understand that can be frustrating. The department is actively working on it.`;
    return `The department has picked it up and is actively working on a resolution.`;
  }
  if (status === "Open") return `It has been ${days} day(s) since submission and is awaiting department assignment.`;
  if (status === "Resolved") return `Great news — this has been resolved! ✅`;
  return "";
}

// ======================================================
// MODE 3: ADMIN_ASSISTANT
// ======================================================
function adminAssistantAI(userMessage, role) {
  const msg = userMessage.toLowerCase();
  let data = getAdminScopedReports(role);

  // High severity
  if (msg.includes("high") && (msg.includes("severity") || msg.includes("sev") || msg.includes("urgent") || msg.includes("critical"))) {
    const high = data.filter(r => r.severity_score >= 7).sort((a,b) => b.severity_score - a.severity_score);
    if (!high.length) return "No high-severity reports found in your data scope.";
    const lines = high.map(r => `• **${r.id}** [SEV ${r.severity_score}] — ${ISSUE_META[r.issue_type].label} — ${r.landmark} — *${r.status}*${r.notify_police ? " 🚔" : ""}`).join("\n");
    return `**${high.length} high-severity report(s)** (severity ≥ 7), sorted by priority:\n\n${lines}`;
  }

  // Police notifications
  if (msg.includes("police") || msg.includes("notify")) {
    const flagged = data.filter(r => r.notify_police).sort((a,b) => b.severity_score - a.severity_score);
    if (!flagged.length) return "No police-notified reports in your current data scope.";
    const lines = flagged.map(r => `• **${r.id}** [SEV ${r.severity_score}] — ${ISSUE_META[r.issue_type].label} — ${r.landmark} — *${r.status}*`).join("\n");
    return `**${flagged.length} police-notified report(s):**\n\n${lines}`;
  }

  // Department summary
  for (const dept of ["Roads Department", "Sanitation Department", "Electrical Department", "Water Department", "General Grievance Cell"]) {
    const keyword = dept.toLowerCase().split(" ")[0];
    if (msg.includes(keyword) || msg.includes(dept.toLowerCase())) {
      if (role === "department_admin" && dept !== "Roads Department") {
        return `That information is outside your access level. As a Roads Department admin, you can only view reports assigned to your department.`;
      }
      const deptReports = data.filter(r => r.department === dept);
      if (!deptReports.length) return `No reports found for **${dept}** in your data scope.`;
      const open = deptReports.filter(r=>r.status==="Open").length;
      const inProg = deptReports.filter(r=>r.status==="In Progress").length;
      const res = deptReports.filter(r=>r.status==="Resolved").length;
      const avgSev = (deptReports.reduce((s,r)=>s+r.severity_score,0)/deptReports.length).toFixed(1);
      return `**${dept} Summary:**\n\n• Total Reports: ${deptReports.length}\n• Open: ${open} | In Progress: ${inProg} | Resolved: ${res}\n• Average Severity: ${avgSev}\n• Highest Severity: ${Math.max(...deptReports.map(r=>r.severity_score))}`;
    }
  }

  // Open reports
  if (msg.includes("open")) {
    const open = data.filter(r => r.status === "Open").sort((a,b) => b.severity_score - a.severity_score);
    if (!open.length) return "No open reports in your data scope.";
    const lines = open.map(r => `• **${r.id}** [SEV ${r.severity_score}] — ${ISSUE_META[r.issue_type].label} — ${r.department} — ${r.landmark}`).join("\n");
    return `**${open.length} open report(s)**, sorted by severity:\n\n${lines}`;
  }

  // Summarize all
  if (msg.includes("summar") || msg.includes("overview") || msg.includes("all")) {
    const open = data.filter(r=>r.status==="Open").length;
    const inProg = data.filter(r=>r.status==="In Progress").length;
    const res = data.filter(r=>r.status==="Resolved").length;
    const police = data.filter(r=>r.notify_police).length;
    const highSev = data.filter(r=>r.severity_score>=7).length;
    return `**Dashboard Summary (${scopeLabel(role)}):**\n\n• Total Reports: ${data.length}\n• Open: ${open} | In Progress: ${inProg} | Resolved: ${res}\n• High-Severity (≥7): ${highSev}\n• Police-Notified: ${police} 🚔`;
  }

  // This week
  if (msg.includes("week") || msg.includes("today") || msg.includes("recent")) {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7);
    const recent = data.filter(r => new Date(r.date) >= cutoff).sort((a,b) => b.severity_score - a.severity_score);
    if (!recent.length) return "No reports filed in the last 7 days within your scope.";
    const lines = recent.map(r => `• **${r.id}** [SEV ${r.severity_score}] — ${ISSUE_META[r.issue_type].label} — ${r.date} — *${r.status}*`).join("\n");
    return `**${recent.length} report(s) in the last 7 days:**\n\n${lines}`;
  }

  return `I can help you query reports. Try: *"show high severity reports"*, *"summarize Roads Department"*, *"open reports this week"*, or *"police-notified reports"*.`;
}

function getAdminScopedReports(role) {
  if (role === "police") return REPORTS.filter(r => r.notify_police || r.severity_score >= 7);
  if (role === "department_admin") return REPORTS.filter(r => r.department === "Roads Department");
  return REPORTS; // super_admin
}

function scopeLabel(role) {
  if (role === "police") return "Police View";
  if (role === "department_admin") return "Roads Department";
  return "All Departments";
}

// Markdown-lite renderer for chat bubbles
function renderMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br/>")
    .replace(/•/g, "•");
}
