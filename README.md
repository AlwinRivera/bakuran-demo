# Bakuran demo

Clickable front-end demo of a homeowners association app for the Philippines, with board, resident and guard views.

The villages, names and figures are samples. Changes stay in your browser.

Run locally with `python3 -m http.server`, then open http://localhost:8000.

## For the team

- `API.md`: the endpoints, fields and server rules the front end expects. Start here for backend and database work.
- `api.js`: the only file that calls the backend. Set `BASE_URL` to go live.
- `mock.js`: the sample backend. Its checks show how the real server should behave.

Change `API.md` in the same commit as any change to the API.
