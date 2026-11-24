.PHONY: backend frontend simulate iot-build iot-upload iot-monitor test

backend:
	cd backend && uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

frontend:
	cd frontend && npm run dev

simulate:
	cd backend && uv run python scripts/simulate_device.py

test:
	cd backend && uv run pytest -q
	cd iot && pio test -e native

iot-build:
	cd iot && pio run

iot-upload:
	cd iot && pio run -t upload

iot-monitor:
	cd iot && pio device monitor
