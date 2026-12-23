FROM node:22-alpine AS frontend
WORKDIR /build
COPY frontend/package.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd -m chiui && mkdir -p /app/data && chown chiui:chiui /app/data
COPY backend/main.py ./main.py
COPY --from=frontend /build/dist ./frontend/dist
ENV CHIUI_DATA=/app/data CHIUI_STATIC=/app/frontend/dist
USER chiui
EXPOSE 8000
CMD ["sh","-c","exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
