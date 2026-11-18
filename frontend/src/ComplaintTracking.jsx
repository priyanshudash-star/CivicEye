
import { useEffect, useState } from "react";

const API_URL = "http://127.0.0.1:8000";

const STATUSES = [
  "Pending",
  "Verified",
  "Assigned",
  "In Progress",
  "Resolved",
];

const TEAMS = ["Team Alpha", "Team Beta", "Team Gamma"];

export default function ComplaintTracking() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadComplaints() {
    try {
      setError("");
      const response = await fetch(`${API_URL}/complaints`);
      if (!response.ok) throw new Error("Could not load complaints.");

      const data = await response.json();
      setComplaints(data.complaints || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadComplaints();
  }, []);

  async function updateComplaint(id, changes) {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/complaints/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(changes),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not update complaint.");
      }

      await loadComplaints();
    } catch (err) {
      setError(err.message);
    }
  }

  const counts = {
    Total: complaints.length,
    Pending: complaints.filter((c) => c.status === "Pending").length,
    Assigned: complaints.filter((c) => c.status === "Assigned").length,
    "In Progress": complaints.filter((c) => c.status === "In Progress").length,
    Resolved: complaints.filter((c) => c.status === "Resolved").length,
  };

  const cardStyle = {
    background: "#fff",
    border: "1px solid #e5eaf1",
    borderRadius: "12px",
    padding: "18px",
    flex: "1 1 140px",
  };

  const selectStyle = {
    padding: "8px",
    border: "1px solid #d9e0ea",
    borderRadius: "7px",
    background: "#fff",
    color: "#182338",
    maxWidth: "150px",
  };

  return (
    <div style={{ color: "#182338" }}>
      <div style={{ marginBottom: "20px" }}>
        <h2 style={{ margin: "0 0 6px" }}>Complaint & Repair Tracking</h2>
        <p style={{ color: "#718096", margin: 0 }}>
          Track simulated road-damage complaints and repair progress.
        </p>
      </div>

      <div
        style={{
          background: "#fff7e6",
          border: "1px solid #f5d58b",
          borderRadius: "10px",
          padding: "13px 16px",
          marginBottom: "20px",
          color: "#805b13",
          fontSize: "13px",
        }}
      >
        <strong>DEMO WORKFLOW:</strong> Complaints and maintenance teams are
        simulated inside CivicEye. No real authority or repair team is contacted.
      </div>

      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "22px" }}>
        {Object.entries(counts).map(([label, value]) => (
          <div key={label} style={cardStyle}>
            <div style={{ color: "#718096", fontSize: "13px" }}>{label}</div>
            <div style={{ fontSize: "27px", fontWeight: 700, marginTop: "8px" }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <p style={{ color: "#c53030", background: "#fff5f5", padding: "12px", borderRadius: "8px" }}>
          {error}
        </p>
      )}

      {loading ? (
        <p>Loading complaints...</p>
      ) : complaints.length === 0 ? (
        <div style={{ background: "#fff", padding: "25px", borderRadius: "12px" }}>
          No complaints yet. Analyze an image containing road damage to create a
          simulated complaint.
        </div>
      ) : (
        <div style={{ background: "#fff", border: "1px solid #e5eaf1", borderRadius: "12px", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "850px" }}>
            <thead>
              <tr style={{ background: "#f5f7fb", textAlign: "left" }}>
                {["Complaint ID", "Inspection", "Damage", "Assigned Team", "Status"].map((heading) => (
                  <th key={heading} style={{ padding: "14px", fontSize: "13px", color: "#526078" }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {complaints.map((complaint) => (
                <tr key={complaint.complaint_id} style={{ borderTop: "1px solid #edf0f5" }}>
                  <td style={{ padding: "14px", fontWeight: 700 }}>
                    {complaint.complaint_id}
                    <div style={{ fontSize: "11px", color: "#8994a5", marginTop: "4px" }}>
                      {complaint.created_at}
                    </div>
                  </td>

                  <td style={{ padding: "14px", fontSize: "13px" }}>
                    {complaint.inspection_id}
                  </td>

                  <td style={{ padding: "14px", fontSize: "13px" }}>
                    {complaint.damage_count} detected
                    <div style={{ color: "#718096", marginTop: "4px" }}>
                      {complaint.damage_types || "Road damage"}
                    </div>
                  </td>

                  <td style={{ padding: "14px" }}>
                    <select
                      value={complaint.assigned_team || ""}
                      style={selectStyle}
                      onChange={(e) =>
                        updateComplaint(complaint.complaint_id, {
                          assigned_team: e.target.value || null,
                        })
                      }
                    >
                      <option value="">Not assigned</option>
                      {TEAMS.map((team) => (
                        <option key={team} value={team}>{team}</option>
                      ))}
                    </select>
                  </td>

                  <td style={{ padding: "14px" }}>
                    <select
                      value={complaint.status}
                      style={selectStyle}
                      onChange={(e) =>
                        updateComplaint(complaint.complaint_id, {
                          status: e.target.value,
                        })
                      }
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
