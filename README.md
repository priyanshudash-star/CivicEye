CivicEye – Intelligent Road Damage Detection and Severity Analysis System

AI-Powered Road Intelligence & Infrastructure Monitoring Platform

CivicEye is a full-stack AI-powered road intelligence application designed to detect, analyze, and monitor road damage using computer vision. It uses a custom-trained YOLOv8 model to identify potholes, cracks, and surface erosion from road images.

The platform combines AI-based object detection with severity estimation, GPS location capture, interactive maps, analytics, inspection history, and complaint tracking to support more organized road maintenance and infrastructure monitoring.

---

Problem Statement

Road damage such as potholes, cracks, and surface erosion can affect road safety and transportation. Traditional road inspection methods often require manual observation and documentation.

CivicEye aims to simplify this process by using computer vision to detect road damage and providing a centralized platform to visualize inspection results and track maintenance complaints.

Key Features

1. AI-Based Road Damage Detection

- Uses YOLOv8 for object detection.
- Identifies potholes, cracks, and surface erosion.
- Displays detected objects with bounding boxes and confidence scores.

2. Damage Severity Estimation

- Estimates damage severity using image-based detection information.
- Provides preliminary severity indicators.
- Generates repair priority information to support maintenance decisions.

3. GPS-Based Location Tracking

- Captures geographical coordinates associated with road inspections.
- Displays inspection locations on an interactive map.

4. Interactive Analytics Dashboard

- Visualizes road damage inspection information.
- Provides an overview of detected damage and inspection records.

5. Inspection History

- Stores previous inspection results.
- Maintains historical records for reviewing road damage.

6. Complaint Tracking System

- Provides a simulated complaint management workflow.
- Tracks complaints through:
  - Pending
  - Verified
  - Assigned
  - In Progress
  - Resolved

7. Maintenance Team Assignment

- Supports assignment to Alpha, Beta, and Gamma teams.
- Provides a structured workflow for tracking complaint progress.

---

Technology Stack

Component| Technology
Programming Language| Python, JavaScript
Frontend| React 19, Vite
Backend| FastAPI, Uvicorn
Deep Learning| YOLOv8, PyTorch
Computer Vision| Ultralytics YOLO
Database| SQLite
Mapping| Leaflet, React-Leaflet
Model Training| Google Colab
Development Tools| VS Code, Git, GitHub

---

AI Model & Dataset

CivicEye uses a custom-trained YOLOv8 object detection model.

Dataset: A Curated RGB Dataset for Real-Time Road Damage Detection

Detection Classes:

- Crack
- Pothole
- Surface Erosion

Dataset Distribution:

- Training images: 914
- Validation images: 161
- Training duration: 50 epochs

The trained model weights are saved as "best.pt" and used for road damage inference.

---

System Architecture

The application follows a full-stack architecture:

1. User uploads a road image through the React frontend.
2. The frontend sends the image to the FastAPI backend.
3. The backend processes the image using the trained YOLOv8 model.
4. The model returns detected road damage, bounding boxes, and confidence scores.
5. The application estimates damage severity and generates analysis results.
6. Inspection information is stored in the SQLite database.
7. Results are displayed through the dashboard, map, and inspection history.

---

Project Structure

CivicEye/
│
├── backend/
│   ├── main.py
│   ├── best.pt
│   ├── civiceye.db
│   └── uploads/
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   └── ...
│   ├── package.json
│   └── ...
│
├── README.md
└── CivicEye_Launcher.bat

The structure above is representative; update it to match the actual files in your repository.

---

Running the Project Locally

Prerequisites

- Python
- Node.js and npm
- Git

1. Clone the Repository

git clone YOUR_GITHUB_REPOSITORY_URL
cd CivicEye

2. Start the Backend

cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000

Backend API documentation:

http://localhost:8000/docs

3. Start the Frontend

Open another terminal:

cd frontend
npm install
npm run dev

Open the local frontend address displayed by Vite, normally:

http://localhost:5173

---

Important Notes

- CivicEye is an academic project and a functional local prototype.
- Damage severity estimates are preliminary image-based estimates, not verified engineering assessments.
- Complaint tracking and team assignment represent a simulated maintenance workflow.
- GPS accuracy depends on location permissions and device availability.
- The current application is designed to run locally and is not a publicly hosted production service.

Future Scope

- Integration with real municipal infrastructure systems.
- Larger and more diverse road damage datasets.
- Improved severity estimation and model evaluation.
- Cloud deployment and remote access.
- Advanced geographical analytics and road damage hotspot identification.

---

Author

Priyanshu Dash

B.Tech – Computer Science and Engineering
KIIT Deemed to be University

GitHub: https://github.com/priyanshudash-star

LinkedIn: https://linkedin.com/in/priyanshu-dash-1598aa431

---

CivicEye – Making Road Infrastructure Monitoring Smarter Through AI.
