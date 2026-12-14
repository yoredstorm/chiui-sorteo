# CHIHUI Sorteo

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

## v0.2.0 — Chiui 3D Experience
- Tipografía adaptativa por segmento, historial con búsqueda, paginación y CSV.
- Chihuahua 3D procedural animado (sin archivo GLB), materiales PBR, entorno de iluminación, luces instanciadas y partículas/confeti.
- Calidad Auto / 3D alto / 3D ligero / 2D, preferencia de movimiento reducido y audio sintetizado opcional.
- Prueba Playwright con administrador, móvil vertical y pantalla horizontal. Ejecutar npm run test:e2e desde frontend con el servidor Docker de prueba en el puerto 8000 y la clave exclusiva de CI; no ejecutar sobre una sala real.

## Roadmap
- Mascota GLB artística, temas personalizables y audio avanzado.
- PostgreSQL, Redis, salas múltiples y auditoría.
- Excel/CSV, premios, QR, ganadores únicos y OBS.
- Pruebas de navegador y carga, verificación criptográfica pública.

## v0.2.1 — Visual polish
- Chihuahua procedural rediseñado: orejas esculpidas, hocico natural, ojos más pequeños, postura sentada y animación suave. No incluye un modelo artístico GLB.
- Bloom en calidad alta, cámara de celebración, trofeo 3D, sombras y luces más suaves.
- Cinco temas sincronizados, elegidos por el administrador y persistidos en SQLite. Los cambios se bloquean durante el sorteo.
- Corazones y huellitas en vivo, contadores de sesión con límite por conexión; se reinician al reiniciar servidor.

## v0.2.2 — CHIHUI immersive seasonal stage
- Corrected brand to CHIHUI; repository name, data path and environment variables remain unchanged for compatibility.
- Transparent WebGL canvas, reduced exposure and studio lighting, no full-screen bloom (the previous pass produced an opaque black background). Soft CSS glow preserves the stage background.
- 3D costumes and seasonal props: Christmas hat, tree, gifts and snow; Halloween witch hat, pumpkins, bats and moon; birthday party hat, balloons and gifts. Classic remains undecorated. Corporate retired; previously saved corporate theme maps to classic.
- No external 3D assets or additional runtime dependencies; procedural models remain. Visual inspection on physical devices is still recommended.

## v0.2.3 — Nuevo sorteo y guía 3D
- El administrador puede crear un nuevo sorteo desde cero mediante confirmación explícita. Elimina participantes, resultados, historial y reacciones del evento actual; conserva temática, enlace y espectadores conectados. Exporta CSV antes de reiniciar si necesitas conservar resultados. Bloqueado mientras la ruleta está activa; sincronizado por WebSocket y persistido en SQLite. No elimina copias externas, respaldos o exportaciones.
- Guía de trabajo para agentes: `.agents/skills/chihui-threejs/SKILL.md`. Incluye criterios de calidad artística, pipeline GLB, iluminación, rendimiento, licencias y verificación visual. No incorpora todavía un modelo GLB profesional.

## Tarjetas ilustradas para compartir
Cuatro plantillas vectoriales originales (clásica, Navidad, Halloween y cumpleaños) en `frontend/src/assets/share/`. Se componen localmente con el logo Amigos Chihuis y el nombre completo del ganador, con ajuste automático de fuente y hasta cuatro líneas sin recortes. El tema activo selecciona la plantilla; se puede revisar una vista previa y exportar PNG de 1080 × 1350, o compartir el archivo mediante la API nativa si el dispositivo lo admite. No se envían imágenes ni nombres a servicios externos. Las ilustraciones SVG son originales de este proyecto; el logo existente se conserva. Las pruebas incluyen ajuste de nombres largos y descarga en navegador.

### Plantillas premium aprobadas
El generador acepta las cuatro imágenes PNG aprobadas, con todo el arte y la marca incorporados. Colocar `classic.png`, `christmas.png`, `halloween.png` y `birthday.png` en `frontend/src/assets/share/` antes de compilar. Solo se superpone el nombre en la placa, con tipografía adaptable. Se conserva el PNG final de 1080 × 1350 y la vista previa. Si un PNG no está instalado, se usa la plantilla SVG de esa temática para evitar romper instalaciones existentes; la vista previa identifica el estilo activo. El paquete de imágenes se distribuye aparte hasta incorporar sus binarios al repositorio.

### Ruleta mecánica — Weighted Motion
Los nuevos sorteos usan `weighted-v1`: aceleración progresiva, frenado continuo con inercia simulada, contacto del puntero y rebote final. Algunas animaciones cruzan momentáneamente el límite del siguiente segmento y regresan; otras se quedan antes del límite. El backend sigue seleccionando y guardando el ganador con `secrets.randbelow` antes del espectáculo; la trayectoria es una representación determinista del resultado, no una simulación física que decida al ganador. El índice se envía al comenzar REVEALING como antes, por lo que puede conocerse inspeccionando el tráfico antes de finalizar la animación. No es un protocolo provably fair. El sonido mecánico es opcional y sigue el paso de los segmentos. Las rondas anteriores conservan su trayectoria original. No cambia la duración total, las reglas de premios únicos, las tarjetas ni el historial.
