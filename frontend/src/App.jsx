
import { useState, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";
import ComplaintTracking from "./ComplaintTracking";

const API_URL = "http://127.0.0.1:8000";
const DEFAULT_CENTER = [20.2961, 85.8245];

const menuItems = [
  { icon: "▦", label: "Overview" },
  { icon: "⌕", label: "Road Inspection" },
  { icon: "⌖", label: "Damage Map" },
  { icon: "▤", label: "Reports" },
  { icon: "▣", label: "Complaint Tracking" },
];

const pageDescriptions = {
  Overview: "Monitor road conditions and infrastructure health.",
  "Road Inspection": "Upload road images for AI-powered damage analysis.",
  "Damage Map": "Explore saved road damage inspection locations.",
  Reports: "Review saved AI inspection records.",
  "Complaint Tracking": "Manage simulated complaints and repair progress.",
};

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function formatDate(timestamp) {
  if (!timestamp) return "—";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
}

function getPriority(high, medium, low) {
  if (high > 0) return "High";
  if (medium > 0) return "Medium";
  if (low > 0) return "Low";
  return "No damage";
}

function getPercentage(value, total) {
  return total > 0 ? (value / total) * 100 : 0;
}

function createMarkerIcon(color) {
  return L.divIcon({
    className: "",
    html: `<div style="
      width:18px;
      height:18px;
      background:${color};
      border:3px solid white;
      border-radius:50%;
      box-shadow:0 1px 7px rgba(0,0,0,0.5);
    "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

const selectedIcon = createMarkerIcon("#2563eb");
const savedIcon = createMarkerIcon("#e05252");

function LocationPicker({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect([event.latlng.lat, event.latlng.lng]);
    },
  });

  return null;
}

function App() {
  const [activePage, setActivePage] = useState("Overview");

  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState("");

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");

  async function loadDashboard() {
    setDashboardLoading(true);
    setDashboardError("");

    try {
      const response = await fetch(`${API_URL}/dashboard`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load dashboard.");
      }

      setDashboard(data);
    } catch (err) {
      setDashboardError(err.message || "Backend connection failed.");
    } finally {
      setDashboardLoading(false);
    }
  }

  async function loadHistory() {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(`${API_URL}/history?limit=500`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load history.");
      }

      setHistory(data.inspections || []);
    } catch (err) {
      setHistoryError(err.message || "Backend connection failed.");
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (activePage === "Overview") {
      loadDashboard();
    }

    if (
      activePage === "Reports" ||
      activePage === "Damage Map"
    ) {
      loadHistory();
    }
  }, [activePage]);

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (file) {
      setSelectedFile(file);
      setAnalysis(null);
      setError("");
    }
  }

  async function analyzeImage() {
    if (!selectedFile) {
      setError("Please select a road image first.");
      return;
    }

    setLoading(true);
    setError("");
    setAnalysis(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      if (selectedLocation) {
        formData.append("latitude", String(selectedLocation[0]));
        formData.append("longitude", String(selectedLocation[1]));
      }

      const response = await fetch(`${API_URL}/predict`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed.");
      }

      setAnalysis(data);

      await Promise.all([
        loadDashboard(),
        loadHistory(),
      ]);
    } catch (err) {
      setError(err.message || "Could not connect to backend.");
    } finally {
      setLoading(false);
    }
  }

  const highCount = analysis
    ? analysis.detections.filter((item) => item.severity === "High").length
    : 0;

  const mediumCount = analysis
    ? analysis.detections.filter((item) => item.severity === "Medium").length
    : 0;

  const lowCount = analysis
    ? analysis.detections.filter((item) => item.severity === "Low").length
    : 0;

  const overallPriority = getPriority(
    highCount,
    mediumCount,
    lowCount
  );

  const severityCounts = dashboard?.severity_counts || {
    High: 0,
    Medium: 0,
    Low: 0,
  };

  const priorityCounts = dashboard?.priority_counts || {
    High: 0,
    Medium: 0,
    Low: 0,
  };

  const totalInspections = dashboard?.total_inspections || 0;
  const totalDamage = dashboard?.total_damage || 0;

  const totalSeverity =
    severityCounts.High +
    severityCounts.Medium +
    severityCounts.Low;

  const highPercent = getPercentage(severityCounts.High, totalSeverity);
  const mediumPercent = getPercentage(severityCounts.Medium, totalSeverity);
  const lowPercent = getPercentage(severityCounts.Low, totalSeverity);

  const priorityTotal =
    priorityCounts.High +
    priorityCounts.Medium +
    priorityCounts.Low;

  const priorityHighPercent = getPercentage(priorityCounts.High, priorityTotal);
  const priorityMediumPercent = getPercentage(priorityCounts.Medium, priorityTotal);
  const priorityLowPercent = getPercentage(priorityCounts.Low, priorityTotal);

  const rawCategories = dashboard?.category_counts || [];

  const categories = rawCategories.reduce((result, item) => {
    const name = String(item.class_name || "Other").toLowerCase();

    let label = "Other";

    if (name.includes("pothole")) label = "Potholes";
    else if (name.includes("crack")) label = "Cracks";
    else if (name.includes("erosion") || name.includes("surface")) {
      label = "Surface erosion";
    }

    const existing = result.find((category) => category.label === label);

    if (existing) {
      existing.count += item.count;
    } else {
      result.push({ label, count: item.count });
    }

    return result;
  }, []);

  const categoryColors = [
    "category-blue",
    "category-purple",
    "category-orange",
  ];

  const mappedInspections = history.filter(
    (record) =>
      record.latitude !== null &&
      record.latitude !== undefined &&
      record.longitude !== null &&
      record.longitude !== undefined
  );

  return (
    <div className="app-shell">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">C</div>
          <div>
            <h1>CivicEye</h1>
            <span>ROAD INTELLIGENCE</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {menuItems.map((item) => (
            <button
              key={item.label}
              className={`nav-item ${
                activePage === item.label ? "active" : ""
              }`}
              onClick={() => setActivePage(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {activePage === item.label && (
                <span className="active-dot" />
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot" />
            <div>
              <strong>System status</strong>
              <small>Interface operational</small>
            </div>
          </div>

          <div className="profile">
            <div className="avatar">CE</div>
            <div>
              <strong>CivicEye Admin</strong>
              <small>Project workspace</small>
            </div>
            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{activePage}</strong>
          </div>

          <div className="topbar-right">
            <span className="demo-tag">LIVE DATABASE</span>
            <div className="notification">♧</div>
            <div className="top-avatar">CE</div>
          </div>
        </header>

        <div className="page-container">

          {/* PAGE HEADING */}
          <section className="welcome-section">
            <div>
              <div className="eyebrow">
                INFRASTRUCTURE INTELLIGENCE PLATFORM
              </div>

              <h2>
                {activePage === "Overview"
                  ? "Road Intelligence Overview"
                  : activePage}
              </h2>

              <p>{pageDescriptions[activePage]}</p>
            </div>

            <div className="date-display">
              <span className="date-icon">▦</span>
              <span>
                {new Date().toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          </section>

          {/* OVERVIEW */}
          {activePage === "Overview" && (
            <>
              {dashboardLoading && !dashboard && (
                <div className="notice">Loading dashboard statistics...</div>
              )}

              {dashboardError && (
                <div className="notice" role="alert">
                  {dashboardError}
                  <button className="text-button" onClick={loadDashboard}>
                    Retry
                  </button>
                </div>
              )}

              {dashboard && (
                <>
                  <section className="metrics-grid">
                    <MetricCard
                      icon="⌖"
                      label="Total Inspections"
                      value={formatNumber(totalInspections)}
                      note="All saved inspection sessions"
                      color="blue"
                    />

                    <MetricCard
                      icon="◈"
                      label="Damage Detected"
                      value={formatNumber(totalDamage)}
                      note="Total AI detections"
                      color="purple"
                    />

                    <MetricCard
                      icon="▲"
                      label="High Severity"
                      value={formatNumber(severityCounts.High)}
                      note="High-severity detections"
                      color="orange"
                    />

                    <MetricCard
                      icon="✓"
                      label="Damage-free Inspections"
                      value={formatNumber(dashboard.damage_free_inspections)}
                      note="Inspections with zero detections"
                      color="green"
                    />
                  </section>

                  <section className="analytics-grid">
                    <div className="panel severity-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Damage severity distribution</h3>
                          <p>Based on saved AI detections</p>
                        </div>
                        <span className="period-select">Live data</span>
                      </div>

                      <div className="severity-content">
                        <div className="donut-wrap">
                          <div
                            className="donut"
                            style={{
                              background: totalSeverity > 0
                                ? `conic-gradient(
                                  #ed9b4a 0% ${highPercent}%,
                                  #477fce ${highPercent}% ${highPercent + mediumPercent}%,
                                  #43b994 ${highPercent + mediumPercent}% 100%
                                )`
                                : "#edf0f5",
                            }}
                          >
                            <div className="donut-center">
                              <strong>{formatNumber(totalDamage)}</strong>
                              <span>Total damage</span>
                            </div>
                          </div>
                        </div>

                        <div className="severity-legend">
                          <Legend color="high" label="High severity" value={formatNumber(severityCounts.High)} percent={`${highPercent.toFixed(1)}%`} />
                          <Legend color="medium" label="Medium severity" value={formatNumber(severityCounts.Medium)} percent={`${mediumPercent.toFixed(1)}%`} />
                          <Legend color="low" label="Low severity" value={formatNumber(severityCounts.Low)} percent={`${lowPercent.toFixed(1)}%`} />
                        </div>
                      </div>
                    </div>

                    <div className="panel damage-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Damage categories</h3>
                          <p>Actual model detection counts</p>
                        </div>
                        <span className="more-button">···</span>
                      </div>

                      <div className="category-list">
                        {categories.length === 0 && (
                          <p className="category-footnote">
                            No damage categories recorded yet.
                          </p>
                        )}

                        {categories.map((category, index) => (
                          <Category
                            key={category.label}
                            label={category.label}
                            value={formatNumber(category.count)}
                            percent={getPercentage(category.count, totalDamage)}
                            color={categoryColors[index % categoryColors.length]}
                          />
                        ))}
                      </div>

                      <div className="category-footnote">
                        Categories are calculated from saved detections.
                      </div>
                    </div>
                  </section>

                  <section className="lower-grid">
                    <div className="panel map-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Geographical damage overview</h3>
                          <p>Locations selected during inspections</p>
                        </div>

                        <button
                          className="text-button"
                          onClick={() => setActivePage("Damage Map")}
                        >
                          View map ↗
                        </button>
                      </div>

                      <div style={{ height: "280px", width: "100%" }}>
                        <MapContainer
                          center={DEFAULT_CENTER}
                          zoom={11}
                          style={{ height: "100%", width: "100%", borderRadius: "12px" }}
                        >
                          <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          />

                          {mappedInspections.map((record) => (
                            <Marker
                              key={record.inspection_id}
                              position={[record.latitude, record.longitude]}
                              icon={savedIcon}
                            >
                              <Popup>
                                <strong>Inspection {record.inspection_id}</strong>
                                <br />
                                Damage count: {record.damage_count}
                                <br />
                                {formatDate(record.timestamp)}
                              </Popup>
                            </Marker>
                          ))}
                        </MapContainer>
                      </div>

                      <p className="category-footnote">
                        {mappedInspections.length} inspection location(s) saved.
                        Map center is for viewing only.
                      </p>
                    </div>

                    <div className="panel priority-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Repair priority</h3>
                          <p>Based on saved detection priorities</p>
                        </div>
                        <span className="more-button">···</span>
                      </div>

                      <div className="priority-summary">
                        <div className="priority-number">
                          {formatNumber(priorityCounts.High)}
                        </div>
                        <div className="priority-description">
                          High-priority detections
                          <br />
                          <span>Actual database records</span>
                        </div>
                      </div>

                      <div className="priority-bar">
                        <div className="priority-high" style={{ width: `${priorityHighPercent}%`, flex: "none" }} />
                        <div className="priority-medium" style={{ width: `${priorityMediumPercent}%`, flex: "none" }} />
                        <div className="priority-low" style={{ width: `${priorityLowPercent}%`, flex: "none" }} />
                      </div>

                      <div className="priority-key">
                        <span><i className="high-bg" />High ({priorityCounts.High})</span>
                        <span><i className="medium-bg" />Medium ({priorityCounts.Medium})</span>
                        <span><i className="low-bg" />Low ({priorityCounts.Low})</span>
                      </div>

                      <button className="outline-button" onClick={() => setActivePage("Reports")}>
                        Explore inspection reports →
                      </button>
                    </div>
                  </section>

                  <section className="panel table-panel">
                    <div className="panel-heading table-heading">
                      <div>
                        <h3>Recent road inspections</h3>
                        <p>Latest saved database records</p>
                      </div>

                      <button className="text-button" onClick={() => setActivePage("Reports")}>
                        View saved reports ↗
                      </button>
                    </div>

                    {dashboard.recent_inspections.length === 0 ? (
                      <p className="category-footnote">
                        No inspections recorded yet. Upload a road image to get started.
                      </p>
                    ) : (
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>INSPECTION ID</th>
                              <th>LOCATION</th>
                              <th>DAMAGE TYPE</th>
                              <th>SEVERITY</th>
                              <th>DATE</th>
                            </tr>
                          </thead>

                          <tbody>
                            {dashboard.recent_inspections.map((item) => (
                              <tr key={item.inspection_id}>
                                <td className="inspection-id">{item.inspection_id}</td>
                                <td>
                                  {item.latitude != null && item.longitude != null
                                    ? `${Number(item.latitude).toFixed(5)}, ${Number(item.longitude).toFixed(5)}`
                                    : "Not recorded"}
                                </td>
                                <td>
                                  {item.damage_types.length > 0
                                    ? item.damage_types.join(", ")
                                    : "No damage"}
                                </td>
                                <td>
                                  <span className={`severity-badge ${
                                    item.severity === "No damage" ? "low" : item.severity.toLowerCase()
                                  }`}>
                                    {item.severity}
                                  </span>
                                </td>
                                <td>{formatDate(item.timestamp)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}

              {dashboardLoading && dashboard && (
                <p className="category-footnote">Refreshing dashboard data...</p>
              )}

              <button className="outline-button" onClick={loadDashboard} disabled={dashboardLoading}>
                {dashboardLoading ? "Refreshing..." : "Refresh dashboard data ↻"}
              </button>
            </>
          )}

          {/* ROAD INSPECTION */}
          {activePage === "Road Inspection" && (
            <section className="panel inspection-workspace">
              <div className="panel-heading">
                <div>
                  <h3>New road inspection</h3>
                  <p>Choose a road image and select its location on the map.</p>
                </div>

                <span className="demo-tag">
                  {loading ? "ANALYSING..." : "YOLOv8 CONNECTED"}
                </span>
              </div>

              <label className="upload-area">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                />

                <span className="upload-icon">↑</span>
                <strong>{selectedFile ? selectedFile.name : "Upload a road image"}</strong>
                <span>
                  {selectedFile
                    ? "Image selected — ready for AI analysis"
                    : "Choose an image from your device (JPG, PNG, WEBP)"}
                </span>
                <span className="upload-button">Choose image</span>
              </label>

              <div style={{ marginTop: "24px" }}>
                <h3>Select inspection location</h3>
                <p style={{ color: "#64748b", marginBottom: "12px" }}>
                  Click on the map to mark where the road image was taken.
                </p>

                <div style={{ height: "350px", width: "100%" }}>
                  <MapContainer
                    center={DEFAULT_CENTER}
                    zoom={12}
                    style={{ height: "100%", width: "100%", borderRadius: "12px" }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    <LocationPicker onSelect={setSelectedLocation} />

                    {selectedLocation && (
                      <Marker position={selectedLocation} icon={selectedIcon}>
                        <Popup>Selected inspection location</Popup>
                      </Marker>
                    )}
                  </MapContainer>
                </div>

                {selectedLocation ? (
                  <div className="notice" style={{ marginTop: "12px" }}>
                    <strong>Selected coordinates:</strong>{" "}
                    {selectedLocation[0].toFixed(6)}, {selectedLocation[1].toFixed(6)}

                    <button className="text-button" onClick={() => setSelectedLocation(null)}>
                      Clear location
                    </button>
                  </div>
                ) : (
                  <p className="category-footnote" style={{ marginTop: "12px" }}>
                    No location selected yet. Selecting a location is optional.
                  </p>
                )}
              </div>

              <button
                className="outline-button"
                type="button"
                onClick={analyzeImage}
                disabled={!selectedFile || loading}
              >
                {loading ? "Analysing..." : "Analyze Road Damage"}
              </button>

              {error && <div className="notice" role="alert">{error}</div>}

              {analysis && (
                <div className="panel" style={{ marginTop: "20px", padding: "20px" }}>
                  <h3>AI Detection Results</h3>

                  <p>Inspection ID: <strong>{analysis.inspection_id}</strong></p>
                  <p>Detected damage: <strong>{analysis.damage_count}</strong></p>

                  {analysis.latitude != null && analysis.longitude != null && (
                    <p>
                      Saved location:{" "}
                      <strong>
                        {Number(analysis.latitude).toFixed(6)}, {Number(analysis.longitude).toFixed(6)}
                      </strong>
                    </p>
                  )}

                  <div style={{
                    marginTop: "20px",
                    marginBottom: "20px",
                    padding: "20px",
                    border: "1px solid #e2e8f0",
                    borderRadius: "16px",
                    background: "#f8fafc",
                  }}>
                    <h3 style={{ textAlign: "center", marginBottom: "20px" }}>
                      Overall Severity Summary
                    </h3>

                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                      gap: "12px",
                    }}>
                      <SummaryBox label="High" value={highCount} color="#fee2e2" textColor="#991b1b" />
                      <SummaryBox label="Medium" value={mediumCount} color="#fef3c7" textColor="#92400e" />
                      <SummaryBox label="Low" value={lowCount} color="#dcfce7" textColor="#166534" />
                    </div>

                    <p style={{ textAlign: "center", marginTop: "22px", fontSize: "18px" }}>
                      Overall repair priority:{" "}
                      <strong style={{
                        color:
                          overallPriority === "High" ? "#dc2626" :
                          overallPriority === "Medium" ? "#d97706" :
                          overallPriority === "Low" ? "#16a34a" : "#475569",
                      }}>
                        {overallPriority}
                      </strong>
                    </p>
                  </div>

                  {analysis.damage_count === 0 ? (
                    <p>No road damage detected by the model.</p>
                  ) : (
                    analysis.detections.map((item, index) => (
                      <div key={index} style={{
                        padding: "14px 0",
                        borderBottom: "1px solid #e5e7eb",
                      }}>
                        <div style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "8px",
                        }}>
                          <strong>{index + 1}. {item.class_name}</strong>
                          <span>Confidence: {item.confidence}%</span>
                        </div>

                        <div style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "18px",
                          marginTop: "10px",
                          fontSize: "14px",
                        }}>
                          <span>Severity: <strong>{item.severity}</strong></span>
                          <span>Repair priority: <strong>{item.repair_priority}</strong></span>
                          <span>Detected area: <strong>{item.area_percentage}%</strong></span>
                        </div>
                      </div>
                    ))
                  )}

                  <p style={{ marginTop: "14px", fontSize: "12px", color: "#64748b" }}>
                    Severity and repair priority are preliminary estimates based on
                    detected bounding-box area. They are not verified engineering assessments.
                  </p>

                  <p style={{ fontSize: "13px", color: "#16a34a" }}>
                    This inspection has been saved in the CivicEye database.
                    {analysis.damage_count > 0 &&
                      " A simulated complaint will be available in Complaint Tracking after the backend feature is added."}
                  </p>

                  <button className="outline-button" onClick={() => setActivePage("Overview")}>
                    View updated dashboard →
                  </button>
                </div>
              )}

              <div className="notice">
                AI detections are generated by the trained YOLOv8 model.
                Severity and repair priority use an initial rule-based estimate
                from bounding-box area.
              </div>
            </section>
          )}

          {/* DAMAGE MAP */}
          {activePage === "Damage Map" && (
            <section className="panel map-page-panel">
              <div className="panel-heading">
                <div>
                  <h3>Saved inspection locations</h3>
                  <p>Map markers show locations selected during road inspections.</p>
                </div>

                <button className="text-button" onClick={loadHistory} disabled={historyLoading}>
                  {historyLoading ? "Loading..." : "Refresh map ↻"}
                </button>
              </div>

              {historyError && <div className="notice" role="alert">{historyError}</div>}

              <div style={{ height: "500px", width: "100%" }}>
                <MapContainer
                  center={DEFAULT_CENTER}
                  zoom={11}
                  style={{ height: "100%", width: "100%", borderRadius: "12px" }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  {mappedInspections.map((record) => (
                    <Marker
                      key={record.inspection_id}
                      position={[record.latitude, record.longitude]}
                      icon={savedIcon}
                    >
                      <Popup>
                        <strong>Inspection {record.inspection_id}</strong>
                        <br />
                        Damage count: {record.damage_count}
                        <br />
                        Date: {formatDate(record.timestamp)}
                        <br />
                        Coordinates: {Number(record.latitude).toFixed(5)},{" "}
                        {Number(record.longitude).toFixed(5)}
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>

              <div style={{ padding: "18px 0" }}>
                <strong>Locations on map: {mappedInspections.length}</strong>

                {mappedInspections.length === 0 && (
                  <p className="category-footnote">
                    No saved inspection locations yet. Open Road Inspection,
                    select a point on the map, and analyze an image.
                  </p>
                )}

                {history.length > mappedInspections.length && (
                  <p className="category-footnote">
                    {history.length - mappedInspections.length} older inspection(s)
                    do not have saved coordinates and cannot be shown on this map.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* REPORTS */}
          {activePage === "Reports" && (
            <section className="panel table-panel full-reports">
              <div className="panel-heading">
                <div>
                  <h3>Inspection History</h3>
                  <p>Actual AI inspections saved in the CivicEye database.</p>
                </div>

                <button className="text-button" onClick={loadHistory} disabled={historyLoading}>
                  {historyLoading ? "Loading..." : "Refresh history ↻"}
                </button>
              </div>

              {historyLoading && (
                <p style={{ padding: "20px" }}>Loading inspection history...</p>
              )}

              {historyError && <div className="notice" role="alert">{historyError}</div>}

              {!historyLoading && !historyError && history.length === 0 && (
                <p style={{ padding: "20px" }}>
                  No saved inspections yet. Upload and analyze a road image first.
                </p>
              )}

              {!historyLoading && !historyError && history.length > 0 && (
                <>
                  <div style={{ padding: "16px 20px" }}>
                    <strong>Total saved inspections: {history.length}</strong>
                  </div>

                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>INSPECTION ID</th>
                          <th>DATE & TIME</th>
                          <th>DAMAGE COUNT</th>
                          <th>HIGH</th>
                          <th>MEDIUM</th>
                          <th>LOW</th>
                          <th>OVERALL PRIORITY</th>
                          <th>LOCATION</th>
                        </tr>
                      </thead>

                      <tbody>
                        {history.map((record) => {
                          const high = record.detections.filter((item) => item.severity === "High").length;
                          const medium = record.detections.filter((item) => item.severity === "Medium").length;
                          const low = record.detections.filter((item) => item.severity === "Low").length;
                          const priority = getPriority(high, medium, low);

                          return (
                            <tr key={record.inspection_id}>
                              <td className="inspection-id">{record.inspection_id}</td>
                              <td>{formatDate(record.timestamp)}</td>
                              <td>{record.damage_count}</td>
                              <td>{high}</td>
                              <td>{medium}</td>
                              <td>{low}</td>
                              <td>
                                <span className={`severity-badge ${
                                  priority === "No damage" ? "low" : priority.toLowerCase()
                                }`}>
                                  {priority}
                                </span>
                              </td>
                              <td>
                                {record.latitude != null && record.longitude != null
                                  ? `${Number(record.latitude).toFixed(5)}, ${Number(record.longitude).toFixed(5)}`
                                  : "Not recorded"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}

          {/* COMPLAINT TRACKING */}
          {activePage === "Complaint Tracking" && (
            <ComplaintTracking />
          )}

          {/* FOOTER */}
          <footer className="footer">
            <span>© 2026 CivicEye · Road Intelligence Platform</span>
            <span>Dashboard statistics use saved database records</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function MetricCard({ icon, label, value, note, color }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span className={`metric-icon ${color}`}>{icon}</span>
        <span className="metric-change">LIVE DATA</span>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-label">{label}</div>
      <div className="metric-note">{note}</div>
    </div>
  );
}

function Legend({ color, label, value, percent }) {
  return (
    <div className="legend-row">
      <span className={`legend-dot ${color}`} />
      <span className="legend-label">{label}</span>
      <strong>{value}</strong>
      <small>{percent}</small>
    </div>
  );
}

function Category({ label, value, percent, color }) {
  return (
    <div className="category-item">
      <div className="category-info">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="category-track">
        <div className={color} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function SummaryBox({ label, value, color, textColor }) {
  return (
    <div style={{
      background: color,
      padding: "18px",
      borderRadius: "12px",
      textAlign: "center",
      color: textColor,
    }}>
      <div>{label}</div>
      <strong style={{ fontSize: "30px" }}>{value}</strong>
    </div>
  );
}

export default App;
