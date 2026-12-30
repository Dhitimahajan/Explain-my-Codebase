FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8000 COPILOT_ALLOW_CLOUD=0
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home studio && mkdir data && chown studio data
COPY backend/app/ backend/app/
COPY --from=web /web/dist/ frontend/dist/
USER studio
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/ready',timeout=4)"
CMD ["sh","-c","exec python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port \"$PORT\" --no-access-log"]
