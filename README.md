# TASK // DISPATCH — frontend

A plain HTML/CSS/JS frontend for your FastAPI task manager. No build step, no
npm — just static files that talk to your API over `fetch`.

## Run it

1. Start your FastAPI backend as usual, e.g.:
   ```
   uvicorn main:app --reload
   ```
   It should be reachable at `http://127.0.0.1:8000` (or edit `js/config.js`
   if it's somewhere else).

2. Serve this `frontend` folder with any static server, for example:
   ```
   cd frontend
   python -m http.server 5500
   ```
   then open `http://127.0.0.1:5500` in your browser.

   (Opening `index.html` directly via `file://` also mostly works, but a
   local server avoids some browsers blocking `fetch` from `file://` origins.)

## Important: enable CORS on the backend

Your `main.py` doesn't currently add `CORSMiddleware`, so the browser will
block every request from the frontend's origin. Add this to `main.py`,
right after `app = FastAPI(...)`:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

Adjust the origin list to match whatever address you serve the frontend from.

## What's here

```
frontend/
├── index.html        auth screen + task dashboard (single page, JS-toggled)
├── css/style.css      split-flap "departure board" styling
├── js/config.js       API_BASE_URL — point this at your backend
├── js/api.js           one function per backend endpoint
└── js/app.js           view switching, form handling, rendering
```

## Endpoint map

Every call in `js/api.js` maps directly to a route in your backend. Note the
`upadate_task` path is intentionally kept as-is — that's the actual route
name in `router.py`.

| Frontend action        | Method | Path                          | Auth |
|-------------------------|--------|-------------------------------|------|
| Register                | POST   | `/users/register`             | no   |
| Login                   | POST   | `/users/login`                | no   |
| Fetch current user       | GET    | `/users/is_authenticated`     | yes  |
| Create task              | POST   | `/tasks/create`                | yes  |
| List my tasks            | GET    | `/tasks/get_all`               | yes  |
| Get one task             | GET    | `/tasks/get_one_task/{id}`     | yes  |
| Update task              | PUT    | `/tasks/upadate_task/{id}`     | yes  |
| Delete task              | DELETE | `/tasks/delete_task/{id}`      | yes  |

Auth is a `Bearer <token>` header, set automatically after login/register and
stored in `localStorage` under the key `dispatch_token`.

## Notes / things you may want to tighten up later

- **Register doesn't auto-login on the backend.** `/users/register` returns
  the created user but no token, so the frontend calls `/users/login` right
  after registering to get one. If you'd rather the backend return a token
  directly from `register()`, that's a one-line change in
  `src/user/controller.py`.
- **`get_one_task` and `update_task`/`delete_task` don't check ownership by
  ID before fetching** in `get_one_task` — any authenticated user can fetch
  any task by ID (update/delete correctly check `user_id`, but the single-task
  GET does not). Worth adding the same ownership check there if tasks should
  be private.
- Task IDs shown in the UI are just `#001` style padding, no backend meaning.
