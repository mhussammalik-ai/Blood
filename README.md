# ONEBAG

ONEBAG is a responsive emergency blood donor discovery application for Karachi.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

Start the backend in one terminal:

```powershell
cd server
npm install
npm start
```

The API runs at `http://localhost:4000`.

Start the frontend in a second terminal:

```powershell
cd client
npm install
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`.

## Demo donor accounts

The local database seeds several demonstration profiles. Demo accounts are only created outside production. Password:

`demo1234`

Example login: `03111234567`

## Main workflows

- Find an available donor by blood group and Karachi area
- Filter donor results by availability, name, or phone
- Create a donor account with explicit public-listing consent
- Edit a profile, confirm availability, or hide a listing
- Submit an emergency blood request
- Generate a shareable request message
- Report incorrect donor information

All availability is self-reported. ONEBAG does not verify medical eligibility. Hospitals or blood banks must confirm blood-group compatibility, eligibility and crossmatching.

## Optional blood-bag image detection

Set up the Python inference service:

```powershell
cd inference-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `ROBOFLOW_API_KEYS` in `inference-service/.env` to comma-separated API keys, and `ROBOFLOW_MODEL_ID` to `rfdetr-base`. Keep the `.env` file private. Requests rotate across configured keys and retry another key only when Roboflow rejects one for authentication.

Run the inference service in a terminal:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Keep the existing Node API running in a separate terminal; it proxies image inference to this Python service. Use a model trained to detect blood bags/labels. A general object-detection model may not recognize blood-group labels. Results are assistive only and must never replace hospital or blood-bank verification.

