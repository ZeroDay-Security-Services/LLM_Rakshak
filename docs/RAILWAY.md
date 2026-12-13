# Railway deployment: manual steps

These steps are manual. Run them in the Railway dashboard. Do not commit secrets.

## 1. Services

1. Create a project.
2. Add `api` from this repository, root `backend`, Dockerfile `backend/Dockerfile`.
3. Add `web` from the same repository, root `frontend`, Dockerfile `frontend/Dockerfile`.
4. Add `worker` with the same image as `api`, start command `celery -A app.worker.celery_app worker --loglevel=INFO`.
5. Add Redis (Railway plugin) and MongoDB Atlas (external). Copy both connection strings.

## 2. API variables

Set these on `api` and `worker`:

- `LLMGUARD_ENV=production`
- `LLMGUARD_MONGODB_URI=mongodb+srv://...` (Atlas, TLS on)
- `LLMGUARD_MONGODB_DB=llmguard`
- `LLMGUARD_REDIS_URL=redis://...`
- `LLMGUARD_JWT_SECRET` (48+ random characters)
- `LLMGUARD_ENCRYPTION_KEYS` (one or more Fernet keys, comma separated)
- `LLMGUARD_ADMIN_EMAIL` (the owner account)
- `LLMGUARD_FRONTEND_ORIGIN=https://<web-domain>`
- `LLMGUARD_COOKIE_SECURE=true`
- `LLMGUARD_TASK_BACKEND=celery`
- `LLMGUARD_TRUST_PROXY=true`
- `LLMGUARD_ALLOW_PRIVATE_TARGETS=false` (keep false; set a CIDR list only if you must reach a private LLM)
- `LLMGUARD_RATE_LIMIT_FAIL_CLOSED=true`

Set `BACKEND_URL=https://<api-domain>` on `web`.

## 3. Release commands

Run once after the first deploy, from the `api` service shell:

```bash
python -m app.cli create-admin --email "$LLMGUARD_ADMIN_EMAIL"
```

The admin account is created only by this command. Public registration cannot create it.

## 4. Checks

1. `GET https://<api-domain>/api/health` returns 200.
2. Sign in at `https://<web-domain>/login` and open the dashboard.
3. Start a quick scan against a test model.
4. Confirm `/api/models/<id>/authorization` returns 404. It was removed.
5. Confirm Redis is reachable: stop Redis and check that login returns 429/503, not success. This proves fail-closed rate limiting.
6. Set a health check path `/api/health` on `api`, `/` on `web`.

## 5. Rollback

Railway keeps previous deployments. Roll back `api`, `worker` and `web` together. The database schema is forward compatible; do not downgrade the database.
