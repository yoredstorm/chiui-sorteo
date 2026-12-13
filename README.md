# Chiui Sorteo

**La suerte tiene cuatro patitas.** Plataforma abierta de sorteos en vivo con ruleta Three.js y mascota chihuahua. Licencia MIT.

MVP de una sola sala, con administrador privado, espectadores sin registro, WebSocket, presencia aproximada por navegador, selección segura en backend y persistencia SQLite. El resultado se fija al inicio y el índice se publica en los últimos tres segundos de aterrizaje; no es un protocolo provably fair.

## Inicio
Copiar .env.example a .env y configurar CHIUI_ADMIN_PASSWORD con una clave aleatoria de al menos 12 caracteres (no subir .env a GitHub). Generar una clave con python -c "import secrets; print(secrets.token_urlsafe(32))".

```sh
cp .env.example .env
# Editar .env
docker compose up --build -d
```

- http://localhost:8080/admin — administrador
- http://localhost:8080/live — sala pública
- http://localhost:8080/screen — presentación
- http://localhost:8080/docs — API

El puerto está limitado a loopback; para acceso público usar proxy HTTPS/WSS. No transmitir credenciales mediante HTTP público. Un único worker; no escalar horizontalmente todavía. El contador estima navegadores conectados, no personas verificadas. Los nombres de participantes son públicos; usar nombres autorizados. Nombres duplicados son entradas separadas; un ganador puede repetir en otra ronda.

## Desarrollo local
```sh
pip install -r backend/requirements.txt
export CHIUI_ADMIN_PASSWORD='replace-with-a-strong-password'
uvicorn backend.main:app --reload
# Otra terminal:
cd frontend
npm install
npm run dev
```

## Pruebas
```sh
pip install httpx
python -m unittest discover -s tests -v
```
CI compila el frontend y ejecuta pruebas del backend. El MVP no está certificado para producción: faltan pruebas en navegador, carga, hardening de autenticación y WebSocket, lockfile y despliegue.

## Roadmap
- Mascota GLB animada, audio, temas y efectos 3D.
- PostgreSQL, Redis, salas múltiples y auditoría.
- Excel/CSV, premios, QR, ganadores únicos y OBS.
- Pruebas de navegador y carga, verificación criptográfica pública.
