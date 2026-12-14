# Deploying LLM Rakshak on Render

This guide covers the API (`llm-rakshak-api`), the optional Celery worker, Redis,
MongoDB Atlas, and the settings required for scans to start and finish on
Render's free tier. It is separate from `docs/RAILWAY.md`.

## 1. Services

Create these services in the Render dashboard:

| Service | Type | Root | Dockerfile / command |
| --- | --- | --- | --- |
| `llm-rakshak-api` | Web Service (Docker) | `backend` | `backend/Dockerfile` |
| `llm-rakshak-web` | Web Service (Docker) or Static Site | `frontend` | `frontend/Dockerfile` |
| `llm-rakshak-worker` | Background Worker (paid plans) | `backend` | `celery -A app.worker.celery_app worker --loglevel=INFO --concurrency=2` |
| `llm-rakshak-redis` | Render Key Value (free plan available) or external Redis | — | — |
| MongoDB Atlas | External | — | — |

The API health-check path must be **`/api/health`**. `GET /` also returns 200 and
is useful for port detection.

## 2. API environment variables

Set these on the API service (and on the worker if one is used):

```text
LLMGUARD_ENV=production
LLMGUARD_MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/...
LLMGUARD_MONGODB_DB=llmguard
LLMGUARD_REDIS_URL=redis://<host>:<port>/0
LLMGUARD_JWT_SECRET=<48+ random characters>
LLMGUARD_ENCRYPTION_KEYS=<one or more Fernet keys, comma separated>
LLMGUARD_ADMIN_EMAIL=<owner account email>
LLMGUARD_FRONTEND_ORIGIN=https://<web-service>.onrender.com
LLMGUARD_COOKIE_SECURE=true
LLMGUARD_TRUST_PROXY=true
LLMGUARD_TASK_BACKEND=inline
LLMGUARD_TASK_BACKEND_STRICT=false
LLMGUARD_STUCK_SCAN_MINUTES=15
LLMGUARD_SETTINGS_CACHE_SECONDS=5
WEB_CONCURRENCY=1
```

`PORT` is injected by Render; the Dockerfile uses `${PORT:-8000}`.
`LLMGUARD_ALLOW_PRIVATE_TARGETS` and `LLMGUARD_ALLOW_HTTP_TARGETS` must stay
`false` in production. Only enable the private/CIDR options if you intentionally
scan an internal endpoint.

### Free tier: use inline with free Key Value

The free web instance has **512 MB RAM, 0.1 CPU, and spins down after 15 minutes
of inactivity**. Background Workers are not free, so keep the task backend
inline. Render **does** offer a free Key Value (Redis-compatible) instance:
create one in the same region and copy its **internal** URL into
`LLMGUARD_REDIS_URL`.

```text
LLMGUARD_TASK_BACKEND=inline
LLMGUARD_TASK_BACKEND_STRICT=false
LLMGUARD_REDIS_URL=redis://<internal-key-value-host>:6379
LLMGUARD_RATE_LIMIT_FAIL_CLOSED=true
```

Do not run without Key Value. The login, model-test and scan endpoints use it
for rate limiting. When it is unreachable the API fails closed: authenticated
calls return **503 “Rate-limit storage is unavailable”**, never a misleading
provider-style 429. Free Key Value is in-memory only, so counters reset when
Render restarts it, which is harmless.

At startup the API logs `TASK_BACKEND`, `redis_status`, `workers` and whether it
fell back. With `inline`, a scan runs inside the API process. It is killed if
the instance spins down mid-scan; the next boot marks it **interrupted** with a
clear reason, and the queued modules can be started again.

### Paid plans: Celery

If you add a worker and Redis:

```text
LLMGUARD_TASK_BACKEND=celery
LLMGUARD_TASK_BACKEND_STRICT=false   # true = refuse to start when no worker answers
```

At startup the API pings Redis and the Celery workers. If either is unavailable
it either fails startup (`strict=true`) or logs a loud warning and falls back to
inline. It never queues silently with no worker. A queued job that is never
picked up is retried at most three times and then failed with a reason.

## 3. Frontend

Set on the web service:

```text
BACKEND_URL=https://llm-rakshak-api.onrender.com
NEXT_PUBLIC_API_BASE=/api
```

The frontend proxies `/api/*` to `BACKEND_URL`. Keep the API and web service in
the same Render region.

## 4. MongoDB Atlas

1. Create a free M0 cluster in the **same region as the Render service**
   (for example, Render Oregon + Atlas `us-west-2`). Cross-region round trips are
   the usual cause of multi-second logins.
2. Create a database user with read/write on the `llmguard` database.
3. Allow the Render egress addresses (paid static IPs) or `0.0.0.0/0` for a
   quick start. Restrict this before production use.
4. Keep the connection string TLS-enabled (`mongodb+srv://`).

The app creates its indexes and seeds built-in attacks at startup. Cold starts
run index creation and seeding in parallel to shorten port detection.

## 5. Provider quotas and scan preflight

A scan is only queued when the target's most recent connection test did **not**
fail. The test result is stored on the target and shown on the Targets page and
the one-click scan panel. The block message includes the exact reason and the
next step, for example:

```text
Scan not started — Provider failure: 402 insufficient credits.
Next step: Add credits or enable billing in the huggingface console, ...
```

Provider status mapping:

| Provider response | Shown as | Retried automatically? |
| --- | --- | --- |
| 401 / 403 | invalid or unauthorized API key | no |
| 402 | insufficient credits | no |
| 429 `insufficient_quota` / daily quota | quota exhausted | no |
| 429 transient rate limit | rate limit (honours `Retry-After`) | yes |
| 5xx | provider server error | yes |
| timeout | timeout after the target's configured seconds | yes |

Free provider quotas are small. Gemini's free daily quota resets on Google's
schedule (midnight Pacific), Hugging Face Inference Providers return 402 when
credits are exhausted, and OpenAI returns 429 `insufficient_quota` when billing
is not enabled. These are not Rakshak rate limits and cannot be cleared by
waiting a few minutes. Click **Check** (connection check) after fixing the
provider account; the scan block clears on the next passing check. Editing the
target or saving a new API key also clears the stale result.

Each target can set **Request timeout (s)** under Targets → Edit. The default is
30 seconds. Scans use the target's timeout per provider request (up to 120 s);
the synchronous connection test is capped at 60 seconds so it finishes before
the web proxy's request limit.

## 6. Verify a deployment

```bash
curl -i https://<api>.onrender.com/                 # 200 {"status":"ok",...}
curl -i https://<api>.onrender.com/api/health       # 200, database reachable
```

`/api/health` includes `task_backend`, `redis`, and the deployed `commit`
(Render's `RENDER_GIT_COMMIT`), so you can confirm which image is live.

Then, in the app:

1. Add a provider key under **Settings → API configuration**.
2. Add a target under **Targets**. Click **Check** to verify the endpoint and
   key, or **Run scan** to start a quick low-intensity assessment immediately.
   A failure shows the exact status and next step, and blocks further scans
   until the connection check passes.
3. Run **Quick scan** from the dashboard.
4. In Render logs, filter on `event` and expect:
   `startup`, `task_backend`, `ready`, `scan_enqueued`, `scan_started`,
   `scan_module_started`, `scan_module_finished`, `scan_finished` (or
   `scan_failed` with `reason`).

If the scan is blocked, the API also logs `scan_preflight_blocked` with the
provider status and reason.

## 7. Free-tier limits that affect scans

- **Spin-down:** 15 minutes idle stops the container. Inline scans die with it.
  On the next boot the reaper marks the scan interrupted, not completed.
- **CPU:** 0.1 CPU makes 20–40 provider round trips slow. Use the Quick preset
  or low intensity on the free tier; a Full scan can exceed the instance's
  lifetime.
- **Memory:** 512 MB. Keep `WEB_CONCURRENCY=1`. Two uvicorn workers duplicate the
  app and can be OOM-killed during boot.
- **Cold start:** the first request after spin-down waits for the container and
  Atlas. Keep the frontend's request timeout generous for the first call.
- **No local disk:** reports and transcripts live in MongoDB. Do not write scan
  data to the container filesystem.

## 8. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `GET /` 404 | old image without the root route | redeploy the current `backend/Dockerfile` |
| Health check fails at boot | startup exception or Atlas unreachable | read the `startup`/`exc` log line; verify `MONGODB_URI` and Atlas IP access |
| `task_backend_unavailable` warning | `TASK_BACKEND=celery` but no worker/Redis | set `TASK_BACKEND=inline` or start the worker + Key Value |
| Scan queued but never starts | Celery broker has no worker | the reaper fails it after three attempts; check worker logs |
| Requests used stays 0 while tests finish | old image that persisted usage only at the end | redeploy the current image; live usage now updates after every module |
| Scan interrupted after 15 min | free-tier spin-down | expected; start it again, or upgrade for always-on |
| All targets show quota/limit errors | provider free quota/credits exhausted | check each provider console; 402 and `insufficient_quota`/daily 429 need billing, a plan reset, or another key |
| All requests return 503 “Rate-limit storage is unavailable” | missing/unreachable Key Value or wrong `LLMGUARD_REDIS_URL` | create a free Key Value in the same region, use its internal URL, redeploy |
| All requests return 429 after long idle | a stale rate-limit counter with no expiry | fixed in the current image (the counter repairs its own TTL); redeploy, or flush the `rl:*` keys |
| Login takes seconds | Render and Atlas in different regions | co-locate regions; keep the settings cache enabled |
| Child process died after boot | `WEB_CONCURRENCY=2` on 512 MB | set `WEB_CONCURRENCY=1` |

## 9. Security checklist

- `LLMGUARD_COOKIE_SECURE=true`, `LLMGUARD_ENV=production`.
- Keep `LLMGUARD_ALLOW_PRIVATE_TARGETS=false` unless required, and use a CIDR
  allow-list when it is enabled.
- Store secrets only in Render environment variables, never in the repository.
- Restrict Atlas network access to Render egress addresses where possible.
- Rotate `LLMGUARD_ENCRYPTION_KEYS` by prepending a new key; old keys remain for
  decryption.
