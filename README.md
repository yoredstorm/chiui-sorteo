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

## Despliegue: frontend en Vercel + backend separado

El backend es un proceso único con estado (memoria + SQLite + WebSocket): no va como función serverless. El frontend estático va a Vercel y el backend Docker se publica en un host con una sola instancia, volumen persistente y HTTPS/WSS (Render, Railway, Fly.io o VPS con proxy TLS).

### Backend (contenedor)
1. Desplegar el `Dockerfile` del repo como un único servicio/instancia. No escalar horizontalmente ni usar más de un worker (`--workers 1` en la imagen).
2. Montar un volumen persistente en `/app/data` y verificar que el usuario `chiui` puede escribir ahí (`chiui.sqlite3` debe sobrevivir reinicios).
3. Variables:
   - `CHIUI_ADMIN_PASSWORD` (obligatoria, ≥12 caracteres).
   - `CHIUI_CORS_ORIGINS` = orígenes del frontend separados por coma, por ejemplo `https://chiui.vercel.app` (agregar dominio propio y previews si se usan).
   - `PORT` opcional; por defecto `8000`.
   - `CHIUI_DATA` y `CHIUI_STATIC` conservan sus valores/rutas actuales.
4. Health check: `GET /api/health`. Exponer solo HTTPS/WSS; el navegador usa `wss://` al backend. `GET /docs` sigue disponible en la URL del backend.

### Frontend (Vercel)
1. Importar el repo en Vercel con **Root Directory** = `frontend` (Framework Preset: Vite). `frontend/vercel.json` ya define el fallback SPA.
2. Configurar la variable de build `VITE_API_URL` = URL HTTPS del backend, solo origen (ej. `https://chiui-api.onrender.com`), en Production y Preview si corresponde.
3. Desplegar. `/`, `/live`, `/screen`, `/admin`, `/presentador` y assets salen de Vercel; el navegador llama por REST (CORS) y WebSocket directo al backend.
4. Si cambia la URL del backend, actualizar `VITE_API_URL` y redeployar el frontend.

Para desarrollo local con backend separado (opcional): crear `frontend/.env.local` con `VITE_API_URL=http://127.0.0.1:8000`; sin la variable, `npm run dev` usa el proxy de Vite y todo queda same-origin.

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
Los nuevos sorteos usan `weighted-v3`, inspirado en las ruedas de concurso de televisión. Cada giro arranca con un impulso de fuerza distinta y frena por roce. En cada límite entre segmentos hay una clavija que dobla la guía: le quita energía a la rueda y, al soltarla, le da un pequeño empujón hacia adelante. Al final las clavijas pasan una por una, cada vez más despacio. A veces la rueda cruza la última casi detenida; otras veces se queda justo antes de la siguiente. Nunca gira hacia atrás. La duración ronda los 12 segundos y va de 9 a 15. El backend sigue seleccionando y guardando el ganador con `secrets.randbelow` antes del espectáculo, y también sortea ahí la duración. Los sorteos guardados como `weighted-v2` se muestran con este mismo motor; los `weighted-v1` todavía pueden cruzar un instante el segmento vecino y regresar. La trayectoria es una representación determinista del resultado, no una simulación física que decida al ganador. El índice se envía al comenzar REVEALING, por lo que puede conocerse inspeccionando el tráfico antes de finalizar la animación. No es un protocolo provably fair. El sonido mecánico es opcional y sigue el paso de los segmentos. Los sorteos `weighted-v1` y las rondas anteriores conservan su trayectoria. No cambian la cuenta regresiva, las reglas de premios únicos, las tarjetas ni el historial.

## v0.3.0 — Ritual completo, pantalla y cabina de show
- **Ritual del sorteo:** puente de ronda (`Ronda N · X en juego`), cuenta atrás escénica con foco sobre la rueda y número grande, revelado en dos tiempos (pausa breve con el sector ganador iluminado antes de la placa) y salida animada de la placa al iniciar la siguiente ronda. Todo es representación visual: el backend sigue fijando ganador, tiempos y estado.
- **Premio de la ronda:** campo opcional (`PUT /api/admin/prize`, máximo 80 caracteres) que se guarda en cada ronda y aparece en la placa del ganador, el historial, la tarjeta para compartir y la columna final del CSV. Los clientes antiguos que no envían `prize` siguen funcionando.
- **Alias para la rueda:** cada línea de participantes admite `Nombre oficial | Alias` (alias de hasta 24 caracteres). El nombre oficial se conserva para resultado, historial, tarjeta y CSV; el alias solo se pinta en el sector de la rueda. La API antigua basada solo en `names` mantiene los alias guardados.
- **Participación del público:** corazones y huellitas aparecen flotando alrededor de la rueda/placa cuando aumentan los contadores; el botón conserva su límite de 2 segundos por conexión.
- **Pantalla de presentación real (`/screen`):** sin cabecera, sin controles ni roster; QR para abrir `/live` durante la espera; contador de pantallas conectadas visible en la cabina. `/screen?clean=1` deja el fondo transparente y sin partículas, escenografía estacional, confeti ni QR para superponer en OBS. `/screen?ensayo=1` (o `&tema=christmas|halloween|birthday|classic`) ejecuta un ensayo local claramente marcado como `ENSAYO · SIN REGISTRO`, sin WebSocket ni cambios en el evento real.
- **Cabina del operador:** piloto de ronda con estado, participantes en juego, pantalla conectada, sonido y botón principal contextual (`Iniciar ronda N`, `Preparar ronda N+1`). Confirmación con resumen antes de iniciar, vista de ronda en curso que reemplaza los controles, validación de borrador (contador, duplicados, cambios sin guardar), premio auto-guardado al iniciar, enlace de ensayo con la temática actual, atajos `Ctrl+Enter` (iniciar) y `F` (pantalla completa).
- **Historial y acta:** el historial muestra el premio por ronda, busca también por premio y exporta CSV con columna `Premio`. El acta del evento genera las tarjetas de todos los ganadores para descargarlas individualmente y el CSV completo.
- **Tema automático por fecha:** una instalación nueva usa Navidad en diciembre, Halloween en octubre y clásico el resto; el administrador puede desactivarlo o elegir otra temática (`PUT /api/admin/theme-auto`, `PUT /api/admin/theme`). Los eventos existentes conservan su temática guardada.
- **Sonido con identidad:** motivos breves distintos al girar, revelar y celebrar según la temática, tic de cuenta atrás más marcado y preferencia de sonido recordada en `localStorage`. La pantalla de presentación real no reproduce audio.
- **QR:** se genera localmente con `qrcode-generator` (MIT), sin enviar URLs a terceros.
- **Acabado visual:** tipografía propia auto-hospedada (Bricolage Grotesque y Manrope, licencias SIL OFL en `frontend/src/assets/fonts/`), set de iconos SVG propio, tarjetas de espera y métricas unificadas con la placa del ganador, foco teatral sobre la rueda durante el revelado, barrido de brillo en el nombre y emblema de espera en la rueda vacía. Las tarjetas para compartir usan las mismas fuentes con las fuentes del sistema como respaldo.

## v0.4.0 — Experiencia de show
- **Intensidad de gala por ronda:** `Íntimo`, `Show` o `Gran final` (`PUT /api/admin/intensity`). Ajusta luces, cámara, densidad de confeti y volumen/duracion de motivos musicales. No influye en la selección del ganador.
- **Cámara cinematográfica:** parallax suave con el puntero, dolly por fase y acercamiento al sector ganador durante el revelado; se desactiva con movimiento reducido.
- **Modo atracción en `/screen`:** tras 25 s en espera (configurable con `?atraccion=segundos`), la pantalla muestra una portada con QR grande, premio, pasos y explicación; sale automáticamente al iniciar la ronda.
- **Modo hinchada:** en `/live`, una tarjeta de invitación y un botón flotante (en fases activas) explican primero cómo funciona con una mini vista previa. Al activarlo, el móvil muestra **la media rueda real como un arco superior sutil**: los nombres viajan por la curva con la misma física (`angleAt`/`sectorAt`) que el escenario, mientras un nombre gigante al centro cambia con el sector bajo el puntero, se desenfoca a alta velocidad y frena hasta quedar en el ganador. Incluye barra `MODO HINCHADA · SINCRONIZADO`, indicaciones por fase, réplica de la tómbola en dos actos para listas grandes, aura de color contenida, vibración opcional, bloqueo de pantalla encendida y botones grandes de corazón y huellita. En movimiento reducido el arco queda estático y se anuncia “Sorteo en curso…” hasta el ganador. El nombre cambiante es visual y no satura lectores de pantalla.
- **Tómbola en dos actos:** con más de 80 participantes la rueda muestra primero bloques de 24 y, al revelarse el resultado, entra a la sub-rueda del bloque ganador. Es una representación visual: el índice ganador sigue viniendo del backend.
- **Clip animado del ganador:** desde el diálogo de compartir se puede grabar y descargar un video vertical de ~5 s (1080×1920, WebM/MP4 según el navegador) con nombre, premio, ronda, confeti y marca; el PNG sigue disponible como respaldo.
- **Mascota anfitriona 3D:** `frontend/src/assets/mascot-chihuahua.glb` es un GLB original generado por `frontend/scripts/build-mascot-glb.mjs` a partir de primitivas propias (sin modelos ni texturas de terceros), cubierto por la licencia MIT del repositorio. No es un modelo esculturado por artista. Aparece junto a la rueda, sostiene el cartel de ronda en el puente, señala durante la cuenta atrás y celebra al ganador. Se oculta en modo limpio.
- **Banda sonora generativa:** pulsos suaves sincronizados con el giro y el revelado, escala distinta por temática y remate extra en `Gran final`. Solo suena si el sonido está activado.
- **Guion del animador (`/presentador`):** página de solo lectura pensada para el móvil o tablet de quien anima el evento. La cabina abre un diálogo con QR y enlace para compartirla sin usar la contraseña de administrador; la conexión usa `mode=host` y no se cuenta como espectador ni como pantalla. Muestra barra de fases (`Espera → Cuenta atrás → Giro → Ganador`), una tarjeta `AHORA` que avanza sola con el estado real, cuenta atrás grande, nombre del ganador, premio, línea `LO QUE VIENE`, guion completo desplegable y vibración opcional. No tiene controles del sorteo.
- Pruebas: backend con intensidad por ronda; frontend y E2E actualizados para los flujos existentes.
- Pruebas: backend con premio, alias, tema automático, pantalla conectada y compatibilidad; frontend con ajuste de nombre/premio en tarjetas; E2E con ritual, QR, reacciones visibles, acta, CSV, cuatro plantillas, ensayo y modo limpio.

## v0.5.0 — REPLAY, porra de la grada y marca blanca
- **Repetición instantánea (`REPLAY · CÁMARA LENTA`):** en la cabina, al terminar una ronda, el botón `Repetición` llama a `POST /api/admin/replay` (autenticado y solo con la ronda completada; 409 en cualquier otra fase). El servidor publica un evento efímero `{id, at}` por WebSocket durante 6,5 s. Las pantallas cortan a una toma lateral en cámara lenta que reconstruye localmente los últimos 1,8 s del giro con `angleAt` y `pointerAt` (la misma trayectoria determinista del escenario), el puntero soltando la clavija y el sector ganador bajo la aguja, con rótulo de TV, rótulo inferior de ganador/ronda/premio y salida automática a la placa. En `/live` y en la cabina hay botón `Volver al ganador`; en `/screen` la repetición se reproduce sin controles. Con movimiento reducido se muestra el fotograma final estático. No se vuelve a sortear nada, no se alteran tiempos ni resultado, y el evento caduca solo (también al iniciar otra ronda, cambiar participantes o crear un evento nuevo).
- **Porra de la grada (`¿Quién crees que gana?`):** juego de entretenimiento sin cuentas, sin dinero y sin cuotas. En `/live`, el visitante abre un diálogo con buscador por nombre o alias y elige a un participante elegible; puede cambiar su voto mientras la ronda no haya empezado. El mensaje WebSocket `predict:<id>` solo se acepta en espera o al terminar una ronda, con límite de frecuencia, un voto por visitante/ronda en memoria y validación contra la misma lista elegible del backend. En `/screen`, durante la espera aparece `La grada cree que gana…` con los tres nombres más votados, total y barras suaves; al salir el ganador se muestra `¡La grada acertó!` o `¡Sorpresa total!` (solo si hubo votos). El Modo hinchada también muestra el botón y el veredicto. **Los votos nunca influyen en la selección del ganador**; se bloquean al iniciar la ronda, se limpian para la siguiente al terminar y se descartan al cambiar participantes o reglas, crear un evento nuevo o reiniciar el servidor (estado efímero en memoria).
- **Marca blanca y patrocinadores (`PUT /api/admin/branding`):** la cabina permite configurar nombre del evento, subtítulo, color de marca (`#RRGGBB`), logo y hasta 3 patrocinadores con nombre y logo. Las imágenes se leen localmente y se validan como PNG, JPEG o WebP (hasta 5 MB de archivo original; las imágenes grandes se redimensionan y comprimen automáticamente en el navegador a un data URI ligero de hasta 320 000 caracteres, por debajo del límite de 350 000 del servidor; sin SVG ni HTML); los patrocinadores sin nombre ni logo se descartan. La configuración se bloquea mientras hay un sorteo en curso, se persiste en SQLite y se conserva al crear un evento nuevo. Se aplica en vivo a la esquina de marca y la franja rotativa de patrocinadores en espera de `/screen`, la portada de atracción, la placa del ganador (incluido `/screen?clean=1`), la tarjeta PNG, el clip animado y el guion del animador. El color de marca solo tiñe los detalles de marca; la temática del escenario no cambia. Con la marca vacía se conserva exactamente la identidad CHIHUI y las tarjetas actuales; instalaciones con bases antiguas siguen funcionando sin migración.
- Pruebas: backend con validación/persistencia de marca, votos por ronda, veredicto y evento de repetición; frontend con build y E2E para marca, porra y repetición. La aceptación visual final en dispositivos y proyector reales sigue siendo manual.
