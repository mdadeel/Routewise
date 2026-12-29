# Contributing to Routewise

Thanks for helping. This is a small project, so the process is light.

## Set up

- Backend: Python 3.12. In `backend/`, create a virtualenv and run `pip install -r requirements-dev.txt`.
- Frontend: Node 22. In `frontend/`, run `npm ci`.

See [README.md](README.md) for running the app and [backend/README.md](backend/README.md) for the API.

## Before you open a pull request

Run the same checks as CI:

```bash
cd backend && ruff check . && mypy && pytest
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
```

- Work on a branch, not on `main`, and keep each pull request to one change.
- Add or update tests with behaviour changes. Backend tests must stay offline: use the fixtures in `backend/trips/tests/fixtures` or stub providers, never live APIs.
- Keep `trips/domain` free of Django and network code.
- Runtime Python dependencies are listed in both `backend/pyproject.toml` and `backend/requirements.txt`; change both. Pin dev tools in `backend/requirements-dev.txt`.
- Never commit `.env` files, tokens or keys. Use the `.env.example` files for new settings.
- Commit messages follow the existing style, for example `fix(api): ...`, `feat(frontend): ...`, `docs: ...`.

## Reporting problems

Use the issue templates. Please do not post security problems in public issues; contact the maintainer privately through their GitHub profile.
