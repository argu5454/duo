# Bus Burgos

App web (se instala solo como icono) con buses en directo, planificador, paradas y favoritos.

- `web/`: la app. Archivos estáticos para cualquier alojamiento con https.
- `servidor/index.ts`: puente de solo lectura (función de Supabase, sin verificación JWT).
- Publicada en https://argu5454.github.io/duo/buses/ (repo argu5454/duo, carpeta buses).

## Fuentes (Ayuntamiento de Burgos)
- Horarios: https://www.aytoburgos.es/GTFS/Google_transit.zip (a 22-12-2026, válidos hasta 31-01-2027).
- Directo: las consultas resourceVehicles / resourceEstimations de movilidad.aytoburgos.es.
  No están documentadas: pueden cambiar sin aviso.

## Límites
- El tiempo andando es una estimación (línea recta + 30 %).
- Puente probado con datos reales el 22-12-2026.

## Instalar el icono
- Android (Chrome): menú ⋮ → «Añadir a pantalla de inicio».
- iPhone (Safari): Compartir → «Añadir a pantalla de inicio».
