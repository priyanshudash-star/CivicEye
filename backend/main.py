
import shutil
import uuid
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, UploadFile, File, HTTPException, Query, Form
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO


# ---------------- PATHS AND MODEL ----------------

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "best.pt"
UPLOAD_DIR = BASE_DIR / "uploads"
DATABASE_PATH = BASE_DIR / "civiceye.db"

UPLOAD_DIR.mkdir(exist_ok=True)

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model not found: {MODEL_PATH}")

model = YOLO(str(MODEL_PATH))


# ---------------- FASTAPI APP ----------------

app = FastAPI(title="CivicEye API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        f"http://localhost:{port}" for port in range(5173, 5181)
    ] + [
        f"http://127.0.0.1:{port}" for port in range(5173, 5181)
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------- DATABASE ----------------

@contextmanager
def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row

    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database():
    with get_connection() as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS inspections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inspection_id TEXT UNIQUE NOT NULL,
                timestamp TEXT NOT NULL,
                damage_count INTEGER NOT NULL,
                latitude REAL,
                longitude REAL
            )
        """)

        # Safely update an existing database without deleting old records.
        columns = {
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(inspections)"
            ).fetchall()
        }

        if "latitude" not in columns:
            connection.execute(
                "ALTER TABLE inspections ADD COLUMN latitude REAL"
            )

        if "longitude" not in columns:
            connection.execute(
                "ALTER TABLE inspections ADD COLUMN longitude REAL"
            )

        connection.execute("""
            CREATE TABLE IF NOT EXISTS detections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inspection_id TEXT NOT NULL,
                class_name TEXT NOT NULL,
                confidence REAL NOT NULL,
                area_percentage REAL NOT NULL,
                severity TEXT NOT NULL,
                repair_priority TEXT NOT NULL,
                box TEXT,
                FOREIGN KEY (inspection_id)
                    REFERENCES inspections (inspection_id)
            )
        """)


initialize_database()


# ---------------- SEVERITY ASSESSMENT ----------------

def assess_severity(class_name, area_percentage):
    damage_type = class_name.lower()

    if "pothole" in damage_type:
        if area_percentage < 1:
            severity = "Low"
        elif area_percentage < 5:
            severity = "Medium"
        else:
            severity = "High"

    elif "crack" in damage_type:
        if area_percentage < 0.5:
            severity = "Low"
        elif area_percentage < 2:
            severity = "Medium"
        else:
            severity = "High"

    else:
        if area_percentage < 1:
            severity = "Low"
        elif area_percentage < 5:
            severity = "Medium"
        else:
            severity = "High"

    return severity, severity


# ---------------- SAVE INSPECTION ----------------

def save_inspection(detections, latitude=None, longitude=None):
    inspection_id = "CE-" + uuid.uuid4().hex[:10].upper()
    timestamp = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:

        connection.execute(
            """
            INSERT INTO inspections (
                inspection_id,
                timestamp,
                damage_count,
                latitude,
                longitude
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                inspection_id,
                timestamp,
                len(detections),
                latitude,
                longitude,
            )
        )

        for item in detections:
            connection.execute(
                """
                INSERT INTO detections (
                    inspection_id,
                    class_name,
                    confidence,
                    area_percentage,
                    severity,
                    repair_priority,
                    box
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    inspection_id,
                    item["class_name"],
                    item["confidence"],
                    item["area_percentage"],
                    item["severity"],
                    item["repair_priority"],
                    str(item["box"]),
                )
            )

    return inspection_id, timestamp


# ---------------- HOME AND HEALTH ----------------

@app.get("/")
def home():
    return {
        "message": "CivicEye API is running!",
        "model_loaded": True
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": True
    }


# ---------------- AI PREDICTION ----------------

@app.post("/predict")
async def predict(
    file: UploadFile = File(...),
    latitude: float | None = Form(default=None),
    longitude: float | None = Form(default=None),
):

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid image."
        )

    extension = Path(file.filename or "").suffix.lower()

    if extension not in [".jpg", ".jpeg", ".png", ".bmp", ".webp"]:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format."
        )

    if (latitude is None) != (longitude is None):
        raise HTTPException(
            status_code=400,
            detail="Please provide both latitude and longitude."
        )

    if latitude is not None:
        if not -90 <= latitude <= 90:
            raise HTTPException(
                status_code=400,
                detail="Invalid latitude."
            )

        if not -180 <= longitude <= 180:
            raise HTTPException(
                status_code=400,
                detail="Invalid longitude."
            )

    image_path = UPLOAD_DIR / f"{uuid.uuid4()}{extension}"

    try:
        with image_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        results = model.predict(
            source=str(image_path),
            conf=0.25,
            verbose=False
        )

        result = results[0]
        image_height, image_width = result.orig_shape

        detections = []

        for box in result.boxes:

            class_id = int(box.cls[0])
            confidence = float(box.conf[0])
            coordinates = box.xyxy[0].tolist()

            x1, y1, x2, y2 = coordinates

            box_width = max(0, x2 - x1)
            box_height = max(0, y2 - y1)

            box_area = box_width * box_height
            image_area = image_width * image_height

            area_percentage = (
                (box_area / image_area) * 100
                if image_area > 0 else 0
            )

            class_name = model.names[class_id]

            severity, priority = assess_severity(
                class_name,
                area_percentage
            )

            detections.append({
                "class_name": class_name,
                "confidence": round(confidence * 100, 2),
                "box": [
                    round(value, 2)
                    for value in coordinates
                ],
                "area_percentage": round(area_percentage, 2),
                "severity": severity,
                "repair_priority": priority
            })

        inspection_id, timestamp = save_inspection(
            detections,
            latitude,
            longitude
        )

        return {
            "success": True,
            "inspection_id": inspection_id,
            "timestamp": timestamp,
            "damage_count": len(detections),
            "latitude": latitude,
            "longitude": longitude,
            "detections": detections
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(error)}"
        )

    finally:
        if image_path.exists():
            image_path.unlink()

        await file.close()


# ---------------- INSPECTION HISTORY ----------------

@app.get("/history")
def get_history(
    limit: int = Query(default=100, ge=1, le=500)
):
    try:
        with get_connection() as connection:

            inspection_rows = connection.execute(
                """
                SELECT
                    inspection_id,
                    timestamp,
                    damage_count,
                    latitude,
                    longitude
                FROM inspections
                ORDER BY id DESC
                LIMIT ?
                """,
                (limit,)
            ).fetchall()

            history = []

            for inspection in inspection_rows:

                detection_rows = connection.execute(
                    """
                    SELECT
                        class_name,
                        confidence,
                        area_percentage,
                        severity,
                        repair_priority,
                        box
                    FROM detections
                    WHERE inspection_id = ?
                    ORDER BY id ASC
                    """,
                    (inspection["inspection_id"],)
                ).fetchall()

                detections = []

                for detection in detection_rows:
                    detections.append({
                        "class_name": detection["class_name"],
                        "confidence": detection["confidence"],
                        "area_percentage": detection["area_percentage"],
                        "severity": detection["severity"],
                        "repair_priority": detection["repair_priority"],
                        "box": detection["box"]
                    })

                history.append({
                    "inspection_id": inspection["inspection_id"],
                    "timestamp": inspection["timestamp"],
                    "damage_count": inspection["damage_count"],
                    "latitude": inspection["latitude"],
                    "longitude": inspection["longitude"],
                    "detections": detections
                })

        return {
            "success": True,
            "total_inspections": len(history),
            "inspections": history
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not retrieve inspection history: {str(error)}"
        )


# ---------------- REAL DASHBOARD STATISTICS ----------------

@app.get("/dashboard")
def get_dashboard():
    try:
        with get_connection() as connection:

            total_inspections = connection.execute(
                "SELECT COUNT(*) AS total FROM inspections"
            ).fetchone()["total"]

            total_damage = connection.execute(
                "SELECT COUNT(*) AS total FROM detections"
            ).fetchone()["total"]

            severity_rows = connection.execute(
                """
                SELECT severity, COUNT(*) AS total
                FROM detections
                GROUP BY severity
                """
            ).fetchall()

            severity_counts = {
                "High": 0,
                "Medium": 0,
                "Low": 0
            }

            for row in severity_rows:
                if row["severity"] in severity_counts:
                    severity_counts[row["severity"]] = row["total"]

            category_rows = connection.execute(
                """
                SELECT class_name, COUNT(*) AS total
                FROM detections
                GROUP BY class_name
                ORDER BY total DESC
                """
            ).fetchall()

            category_counts = [
                {
                    "class_name": row["class_name"],
                    "count": row["total"]
                }
                for row in category_rows
            ]

            priority_rows = connection.execute(
                """
                SELECT repair_priority, COUNT(*) AS total
                FROM detections
                GROUP BY repair_priority
                """
            ).fetchall()

            priority_counts = {
                "High": 0,
                "Medium": 0,
                "Low": 0
            }

            for row in priority_rows:
                if row["repair_priority"] in priority_counts:
                    priority_counts[row["repair_priority"]] = row["total"]

            damage_free_inspections = connection.execute(
                """
                SELECT COUNT(*) AS total
                FROM inspections
                WHERE damage_count = 0
                """
            ).fetchone()["total"]

            recent_rows = connection.execute(
                """
                SELECT
                    inspection_id,
                    timestamp,
                    damage_count,
                    latitude,
                    longitude
                FROM inspections
                ORDER BY id DESC
                LIMIT 5
                """
            ).fetchall()

            recent_inspections = []

            for inspection in recent_rows:

                detection_rows = connection.execute(
                    """
                    SELECT class_name, severity
                    FROM detections
                    WHERE inspection_id = ?
                    """,
                    (inspection["inspection_id"],)
                ).fetchall()

                damage_types = sorted({
                    row["class_name"]
                    for row in detection_rows
                })

                severities = [
                    row["severity"]
                    for row in detection_rows
                ]

                if "High" in severities:
                    overall_severity = "High"
                elif "Medium" in severities:
                    overall_severity = "Medium"
                elif "Low" in severities:
                    overall_severity = "Low"
                else:
                    overall_severity = "No damage"

                recent_inspections.append({
                    "inspection_id": inspection["inspection_id"],
                    "timestamp": inspection["timestamp"],
                    "damage_count": inspection["damage_count"],
                    "latitude": inspection["latitude"],
                    "longitude": inspection["longitude"],
                    "damage_types": damage_types,
                    "severity": overall_severity
                })

        return {
            "success": True,
            "total_inspections": total_inspections,
            "total_damage": total_damage,
            "severity_counts": severity_counts,
            "category_counts": category_counts,
            "priority_counts": priority_counts,
            "damage_free_inspections": damage_free_inspections,
            "recent_inspections": recent_inspections
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not retrieve dashboard statistics: {str(error)}"
        )

# ---------------- SIMULATED COMPLAINT AND REPAIR TRACKING ----------------

from pydantic import BaseModel


COMPLAINT_STATUSES = [
    "Pending",
    "Verified",
    "Assigned",
    "In Progress",
    "Resolved"
]

MAINTENANCE_TEAMS = [
    "Team Alpha",
    "Team Beta",
    "Team Gamma"
]


class ComplaintUpdate(BaseModel):
    status: str | None = None
    assigned_team: str | None = None


def initialize_complaints_table():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS complaints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT UNIQUE NOT NULL,
                inspection_id TEXT UNIQUE NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending',
                assigned_team TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (inspection_id)
                    REFERENCES inspections (inspection_id)
            )
        """)


initialize_complaints_table()


@app.get("/complaints")
def get_complaints():
    try:
        with get_connection() as connection:

            # Automatically create complaints for existing inspections
            # that detected road damage.
            damaged_inspections = connection.execute("""
                SELECT inspection_id, timestamp
                FROM inspections
                WHERE damage_count > 0
                AND inspection_id NOT IN (
                    SELECT inspection_id FROM complaints
                )
            """).fetchall()

            for inspection in damaged_inspections:
                now = datetime.now(timezone.utc).isoformat()

                connection.execute("""
                    INSERT INTO complaints (
                        complaint_id,
                        inspection_id,
                        status,
                        assigned_team,
                        created_at,
                        updated_at
                    )
                    VALUES (?, ?, 'Pending', NULL, ?, ?)
                """, (
                    "CMP-" + uuid.uuid4().hex[:8].upper(),
                    inspection["inspection_id"],
                    now,
                    now
                ))

            rows = connection.execute("""
                SELECT
                    c.complaint_id,
                    c.inspection_id,
                    c.status,
                    c.assigned_team,
                    c.created_at,
                    c.updated_at,
                    i.timestamp,
                    i.damage_count,
                    i.latitude,
                    i.longitude
                FROM complaints c
                JOIN inspections i
                    ON c.inspection_id = i.inspection_id
                ORDER BY c.id DESC
            """).fetchall()

            complaints = []

            for row in rows:
                detections = connection.execute("""
                    SELECT class_name, severity
                    FROM detections
                    WHERE inspection_id = ?
                """, (row["inspection_id"],)).fetchall()

                damage_types = sorted({
                    item["class_name"] for item in detections
                })

                severities = [item["severity"] for item in detections]

                if "High" in severities:
                    overall_severity = "High"
                elif "Medium" in severities:
                    overall_severity = "Medium"
                elif "Low" in severities:
                    overall_severity = "Low"
                else:
                    overall_severity = "No damage"

                complaints.append({
                    "complaint_id": row["complaint_id"],
                    "inspection_id": row["inspection_id"],
                    "status": row["status"],
                    "assigned_team": row["assigned_team"],
                    "created_at": row["created_at"],
                    "updated_at": row["updated_at"],
                    "timestamp": row["timestamp"],
                    "damage_count": row["damage_count"],
                    "damage_types": damage_types,
                    "severity": overall_severity,
                    "latitude": row["latitude"],
                    "longitude": row["longitude"]
                })

        status_counts = {
            status: sum(
                1 for item in complaints if item["status"] == status
            )
            for status in COMPLAINT_STATUSES
        }

        return {
            "success": True,
            "total_complaints": len(complaints),
            "status_counts": status_counts,
            "complaints": complaints
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load complaints: {str(error)}"
        )


@app.patch("/complaints/{complaint_id}")
def update_complaint(
    complaint_id: str,
    payload: ComplaintUpdate
):
    try:
        if payload.status is None and payload.assigned_team is None:
            raise HTTPException(
                status_code=400,
                detail="No complaint update was provided."
            )

        if (
            payload.status is not None
            and payload.status not in COMPLAINT_STATUSES
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid complaint status."
            )

        if (
            payload.assigned_team is not None
            and payload.assigned_team not in MAINTENANCE_TEAMS
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid maintenance team."
            )

        with get_connection() as connection:
            existing = connection.execute("""
                SELECT status, assigned_team
                FROM complaints
                WHERE complaint_id = ?
            """, (complaint_id,)).fetchone()

            if existing is None:
                raise HTTPException(
                    status_code=404,
                    detail="Complaint not found."
                )

            new_status = (
                payload.status
                if payload.status is not None
                else existing["status"]
            )

            new_team = (
                payload.assigned_team
                if payload.assigned_team is not None
                else existing["assigned_team"]
            )

            if new_status == "Assigned" and not new_team:
                raise HTTPException(
                    status_code=400,
                    detail="Select a maintenance team before assigning."
                )

            connection.execute("""
                UPDATE complaints
                SET status = ?,
                    assigned_team = ?,
                    updated_at = ?
                WHERE complaint_id = ?
            """, (
                new_status,
                new_team,
                datetime.now(timezone.utc).isoformat(),
                complaint_id
            ))

        return {
            "success": True,
            "message": "Complaint updated successfully.",
            "complaint_id": complaint_id,
            "status": new_status,
            "assigned_team": new_team
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not update complaint: {str(error)}"
        )
