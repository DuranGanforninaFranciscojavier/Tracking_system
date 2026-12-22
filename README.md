# P-016 · Registro Personal (PWA)

Interfaz móvil-primero desacoplada para captura diaria de baja fricción (Pliego Técnico v1 — Bitutoría P-016).

## Estructura del repositorio
- `index.html`: estructura de la ficha única diaria.
- `styles.css`: interfaz oscura (`#121212`) adaptada al pulgar.
- `app.js`: lógica de día lógico (corte 05:00), sliders float `null` vs `0.00`, check-ins en vivo, tramos partidos, sueño 24h con zoom, catálogo laboral, emociones Russell/GEW y sincronización offline-first.
- `manifest.json`, `sw.js`, `icon.svg`: capa PWA instalable en Android/iOS.
- `apps-script/Code.gs`: conector Vía A para pegar en Google Apps Script (no se ejecuta en GitHub Pages).

## Seguridad
- Este repositorio no contiene datos personales ni credenciales.
- La URL del conector y el `API_TOKEN` se guardan únicamente en el `localStorage` del navegador.

## Despliegue en GitHub Pages
1. Sube estos archivos a un repositorio de GitHub (rama `main`).
2. En GitHub: `Settings` -> `Pages` -> `Source: Deploy from a branch` -> `main` / `/ (root)` -> `Save`.
3. Abre la URL generada en el móvil y selecciona **Añadir a pantalla de inicio**.
4. Configura el conector siguiendo los comentarios de `apps-script/Code.gs` y pega la URL + token en el botón **Drive** de la app.

P-016 — Pliego Técnico: Sistema de Registro Personal
Actualizado: 2026-12-23
Estado: Pliego v1 cerrado + arquitectura PWA en GitHub desacoplada de Drive (avance oportunista sin agendar; no desplaza bloques prioritarios de P-001 ni CutPlanner).
1. Propósito y principios rectores
Doble retorno: (1) historial objetivo anti-distorsión ("estadísticas de partida") para demostrar empíricamente rachas, disciplina y micro-victorias; (2) base de eventos limpios explotable por IA para descubrir correlaciones ocultas y patrones conductuales.
Principio MVP: priorizar uso sostenido y retorno real sobre perfección técnica. Fase 1 captura directa de alta señal y mínima fricción; Fase 2 telemetría pasiva; Fase 3 gamificación, micro-feedback sensorial y cuadro visual con insights.
Arquitectura de datos evolutiva: modelo de eventos atómicos (id_evento, timestamp_real, dia_logico, bloque, origen, variable, valor, notas) con proyección diaria consolidada hacia Google Sheets/Drive. Permite añadir variables futuras (ejercicio, estudio, cambios laborales) y sensores pasivos sin rediseñar la estructura.
Despliegue y desacoplamiento código/datos: interfaz web app (PWA) alojada en GitHub (GitHub Pages instalable en móvil, cola offline en navegador, cero datos personales o secretos en el repositorio) y almacenamiento desacoplado en Google Drive (Sheets/JSON) mediante puente ligero (Google Apps Script con token local en navegador u OAuth directo). Esta separación mantiene acceso directo para ambos agentes de la bitutoría y permite que los colectores pasivos de Fase 2 (Android/PC) escriban en la misma base sin rehacer la interfaz.
2. Regla de registro único vivo y arquitectura temporal
Registro único por día lógico: toda la jornada convive en una sola ficha viva. Al reabrir el formulario dentro del mismo día lógico, se recuperan los datos ya guardados y se permite completar o modificar cualquier campo sin crear duplicados (idempotencia por dia_logico).
Corte de día lógico: 05:00. Cualquier registro entre 00:00 y 04:59 se imputa automáticamente a la jornada anterior. Al cruzar las 05:00, el formulario reinicia en estado vacío (null).
Bloques horarios base (jornada laboral 08:00-16:00, llegada aproximada 16:15):
Mañana: 05:00 - 08:00 (sin captura manual en Fase 1).
Trabajo: 08:00 - 16:00 (tránsito 16:00 - 16:15).
Sobremesa: 16:15 - 17:45 (frontera elástica si se pulsan check-ins de llegada o comida).
Tarde: 17:45 - 21:30.
Noche: 21:30 - 05:00.
Tipo de día: detección automática laborable vs. finde/festivo (editable manualmente para festivos locales o días libres).
3. Escalas y controles de entrada
Sliders continuos en coma flotante (float) con precisión fija de 2 decimales (step 0.01) para evitar bloqueo por truncamiento discreto.
Escala unipolar: 0.00 a 10.00 (magnitudes puras como desgaste físico/mental).
Escala bipolar: -10.00 a +10.00 (valencia emocional o clima de recepción del hogar, con 0.00 como neutro real).
Regla null vs. cero: todo slider inicia en estado inactivo (null). Solo registra 0.00 tras interacción explícita para no contaminar medias ni correlaciones.
Check-ins en vivo (un toque): botones opcionales (He llegado, Comer, Ducha, Sofá, Escritorio, Social, Recados) que abren un intervalo con marca horaria y, al cambiar o terminar actividad, pre-rellenan el slider de doble punto (siempre corregible manualmente).
Slider de doble punto para tramos de tarde: selecciona hora de inicio y hora de fin en lugar de estimar duraciones mentales. Permite pulsar "+ Añadir tramo" para actividades partidas en varios bloques durante la misma tarde.
Selector de hora de sueño (24 horas con zoom contextual): permite seleccionar cualquier hora de las 24 h, pero abre ampliado sobre la franja probable (21:30 - 01:00 en laborables; rango nocturno ampliado en fines de semana/festivos) con acceso inmediato a las 24 h completas.
Escenario intermitente (Trabajo móvil): al ocurrir en micro-ráfagas solapadas con otras actividades (distinto de ocio pasivo en Sofá y de esfuerzo concentrado en Escritorio), en Fase 1 usa un slider unipolar continuo abstracto de 0.00 a 10.00 (float 2 decimales, estado inicial null distinto de 0.00) que recoge la sensación subjetiva de cuánto del día se ha dedicado a esta actividad, sin horas inicio-fin, hasta su automatización en Fase 2.
4. Bloques de la ficha diaria (Fase 1 — Captura Directa)
Cierre Laboral (solo días laborables; función de corte emocional y descompresión):
Balance de jornada: slider bipolar -10.00 a +10.00.
Desgaste físico/mental: slider unipolar 0.00 a 10.00.
Selectbox vivo de factores objetivos (máximo 4 etiquetas): catálogo inicial en 4 familias:
Ejecución técnica: imprevisto-tecnico, fallo-medida, falta-material, fallo-herramienta, error-propio, remate-pesado, ejecucion-limpia, problema-resuelto, aprendizaje.
Coordinación y personas: mala-coordinacion, espera-terceros, cambio-planes, cliente-dificil, tension-entorno, presion-plazos, buen-ambiente, cliente-satisfecho, autonomia-alta.
Cuerpo y entorno: desgaste-fisico, clima-adverso, jornada-larga, desplazamiento-largo, molestia-fisica, ritmo-fluido, jornada-ligera.
Operación mental: bloqueo, dispersion, tedio, sobrecarga, foco-alto, flujo.
Reglas de alta de nuevas etiquetas: formato atómico de 1 a 2 palabras (máximo 3) en minúsculas y guiones; describir causa observable y no reacción emocional; filtro de recurrencia (al menos 3 veces al año); búsqueda obligatoria previa para evitar duplicados.
Aspecto positivo verificable: texto breve opcional de una línea para cortar el arrastre emocional al salir del trabajo.
Sobremesa y Tarde (Cierre/Revisión del día):
Recepción del hogar: slider bipolar -10.00 a +10.00 (sobrecargada -> neutra/ausente -> cálida), sin obligación de explicar motivos.
Ducha: antes_comer / tarde_noche / sin_ducha (micro-victoria implícita cuando es antes_comer).
Tramos de tarde (Sofá, Escritorio, Social, Recados/Ayuda): lista de tramos con slider de doble punto (inicio-fin), pre-rellenados por check-ins o añadidos manualmente con "+ Añadir tramo" (micro-victoria implícita cuando hay Escritorio).
Trabajo móvil (trabajo ligero/intermitente con agentes IA): slider unipolar continuo 0.00 a 10.00 (float 2 decimales, null vs. 0.00) de intensidad/presencia percibida en el día, sin tramos horarios; categoría separada de Sofá y Escritorio para medir avance de baja fricción y contrastar progreso real frente a deriva de meta-trabajo (H3) hasta automatizarlo en Fase 2.
Hora de acostarse: selector 24 h con zoom contextual.
Bandera opcional de control de ruido: Día atípico.
Expresión Libre (lista acumulable dentro del mismo día lógico, editable o borrable durante la jornada):
Bloque asignado automáticamente por la hora actual.
Texto o dictado en crudo.
Valencia opcional (-10.00 a +10.00).
Captura rápida de emociones (máximo 3 etiquetas) basada en evidencia empírica (Modelo Circumplejo del Afecto de Russell: valencia x activación, apoyado en la Rueda de Emociones de Ginebra / GEW de Scherer y gradientes de Cowen y Keltner), ajustable posteriormente al rango emocional personal:
Positiva + Alta activación: entusiasmo, alegria, interes-foco.
Positiva + Baja activación: calma, alivio, satisfaccion.
Negativa + Alta activación: ansiedad, frustracion, enfado.
Negativa + Baja activación: apatia, agotamiento, tristeza.
5. Hoja de ruta posterior (Fases 2 y 3)
Fase 2 — Telemetría Pasiva (solo tras validar adherencia de Fase 1): uso de móvil en Android (UsageStatsManager), sueño y biometría desde reloj vía Health Connect, actividad real en PC (ActivityWatch o demonio ligero) y geofencing/Wi-Fi/Bluetooth para sugerir o automatizar check-ins sin interfaz. En particular, para Trabajo móvil: aproximación parcial mediante agrupación de marcas horarias entre mensajes en agentes persistentes (Muse en WhatsApp; Gemini no registra cierre pasivo de lectura ni tiempo inactivo) y medición exacta en primer plano vía UsageStatsManager en Android sobre apps de agentes IA.
Fase 3 — Gamificación, Feedback Sensorial y Cuadro Visual:
Respuesta háptica, efectos de sonido opcionales y variaciones cromáticas ligadas a sliders y micro-victorias.
Mecánicas tipo juego sin castigo punitivo: contadores de micro-victorias, rachas limpias y estadísticas acumulativas de partida.
El Cuadro: dashboard visual de alto atractivo estético (mapas de calor por bloques, flujos de actividad, evolución temporal) junto a tarjetas de insights generados por IA con correlaciones y alertas tempranas.

6. Estructura del repositorio y guía de despliegue (GitHub Pages + Conector Vía A)
Ubicación en Drive: carpeta "P-016 - Registro Personal" (contiene este pliego, el paquete ZIP listo para GitHub "p016-registro-personal-pwa.zip" y la subcarpeta "codigo-repo" con los archivos fuente sueltos).
Árbol del repositorio GitHub (cero datos personales ni credenciales):
index.html: ficha única diaria móvil-primero.
styles.css: tema oscuro (#121212) adaptado al pulgar.
app.js: lógica de día lógico (corte 05:00), sliders float (null vs 0.00), check-ins en vivo, tramos partidos, sueño 24h con zoom, selectbox laboral, emociones Russell/GEW y cola offline.
manifest.json, sw.js e icon.svg: capa PWA instalable en Android y caché estática offline.
apps-script/Code.gs (en Drive también como conector-apps-script.js): conector Vía A solo API JSON (sin HTML).
README.md y .gitignore (incluidos en el ZIP).
Contrato del conector Google Apps Script (Vía A):
Seguridad: guardar el secreto en Propiedades del Script bajo la clave API_TOKEN (nunca en GitHub). En la PWA se guarda únicamente en localStorage junto a la URL /exec del Web App.
Hojas autogeneradas en el Google Sheet destino: Fichas_Diarias (upsert idempotente por dia_logico incluyendo raw_state_json para hidratación fiel) y Eventos_Atomicos (reemplazo limpio por dia_logico al actualizar).
Endpoints: GET ?action=ping&token=... (prueba), GET ?action=getDay&dia_logico=YYYY-MM-DD&token=... (recuperar ficha) y POST con Content-Type text/plain;charset=utf-8 (evita preflight CORS) y body JSON { token, action: "upsertDay", dia_logico, daily_row, atomic_events, raw_state }.
Pasos de despliegue rápido:
1. Subir el contenido de p016-registro-personal-pwa.zip a un repositorio nuevo en GitHub (rama main).
2. Activar GitHub Pages en Settings -> Pages -> Deploy from a branch -> main / (root) -> Save.
3. Abrir la URL HTTPS generada en el móvil y pulsar "Añadir a pantalla de inicio" para instalar la PWA.
4. Crear un Google Sheet vacío en esta carpeta Drive, abrir Extensiones -> Apps Script, pegar Code.gs, añadir API_TOKEN en Propiedades del Script e implementar como Aplicación web (Ejecutar como: Yo; Acceso: Cualquier persona).
5. En la PWA pulsar el botón Drive, pegar la URL /exec y el API_TOKEN, guardar y pulsar Probar conexión.
