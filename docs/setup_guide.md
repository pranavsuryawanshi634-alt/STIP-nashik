# STIP Nashik Setup Guide
## Step-by-Step Installation for Windows and Linux

### Prerequisites
- **Node.js**: v18+ or v20+ (tested on Node v20/v26)
- **Python**: v3.11 or v3.12 (with `pip` and `venv`)
- **Git** (optional)

---

### 1. Backend Setup

1. Open PowerShell or Command Prompt and navigate to the backend folder:
   ```powershell
   cd stip-nashik/backend
   ```

2. Create a virtual environment using Python 3.12:
   ```powershell
   py -3.12 -m venv venv
   ```

3. Activate the virtual environment:
   ```powershell
   .\venv\Scripts\Activate.ps1
   ```

4. Install backend dependencies:
   ```powershell
   pip install -r requirements.txt
   ```

5. Seed database with verified Nashik destinations and demo accounts:
   ```powershell
   python -m app.database.seed
   ```

6. Run the FastAPI development server:
   ```powershell
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
   API will be live at `http://127.0.0.1:8000`. Swagger documentation is available at `http://127.0.0.1:8000/docs`.

---

### 2. Frontend Setup

1. Open a second PowerShell terminal and navigate to the frontend directory:
   ```powershell
   cd stip-nashik/frontend
   ```

2. Install dependencies:
   ```powershell
   npm install
   ```

3. Start Vite development server:
   ```powershell
   npm run dev
   ```
   Frontend will launch at `http://localhost:5173`.

---

### 3. Running Automated Tests

To verify backend endpoints, run pytest from the `stip-nashik/backend` directory:
```powershell
.\venv\Scripts\python.exe -m pytest -v
```

All 12 automated unit tests will execute and pass.

---

### 4. Demo Credentials

- **Tourist Account:**
  - Email: `tourist@nashik.com`
  - Password: `Tourist@Nashik2026`
- **Administrator Account:**
  - Email: `admin@stip-nashik.gov.in`
  - Password: `Admin@Nashik2026`
