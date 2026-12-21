# DOME

Database Operations Management Engine. For now this repo is only the portal, a
mockup with sample data. See [the system overview](_docs/DOME_System_Overview.md)
for the full design.

## Run

1. Behind the corporate proxy, put its CA certificate in `_certs/` as a `.crt` file.
2. Run `docker compose up -d --build` and open http://localhost:8080. Set
   `PORTAL_PORT` in `.env` to use another port.

## Portal development

Run `npm install` and `npm run dev` in `portal/`.
