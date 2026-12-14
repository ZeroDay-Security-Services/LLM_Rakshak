FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN useradd --create-home --uid 10001 llmguard
WORKDIR /srv
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY app ./app
USER llmguard
EXPOSE 8000
# Render sets PORT. WEB_CONCURRENCY must be 1 on the free/512 MB plan: two
# uvicorn workers each load the full app and exceed the memory limit, which is
# why a child process was killed a few seconds after boot.
ENV PORT=8000 WEB_CONCURRENCY=1
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD python -c "import os,urllib.request;urllib.request.urlopen('http://127.0.0.1:%s/api/health' % os.environ.get('PORT','8000'),timeout=4)"
# The worker command is provided by the platform (see docs/DEPLOY_RENDER.md).
# Shell form is required for ${PORT}/${WEB_CONCURRENCY} expansion.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers ${WEB_CONCURRENCY:-1} --proxy-headers --forwarded-allow-ips '*' --timeout-keep-alive 15"]
