# Scripts de scraping

Dos scripts de Node que leen Wikipedia en español y guardan los datos en JSON dentro de `data/`.

| Comando | Qué hace | Salida |
|---|---|---|
| `npm run scraping:ligas` | Las 7 competiciones: Primera, Ascenso, Femenina, Segunda, Copa Chile, Supercopa y Copa de la Liga | `data/ligas.json` |
| `npm run scraping:perfiles` | Perfil de cada jugador (Primera + las ligas anteriores) con su foto | `data/perfiles-jugadores.json` |

Conviene correr primero `scraping:ligas`, porque `scraping:perfiles` usa sus planteles.

## Seed del backend

Estos JSON son el seed del backend (`RNFC_Backend_Monolito`, ver su README): su `WikipediaSeeder` los carga en MySQL. Para actualizarlos, se generan directo en la carpeta `seed` del backend:

```powershell
npm run scraping:ligas -- --salida ..\RNFC_Backend_Monolito\src\main\resources\seed
npm run scraping:perfiles -- --salida ..\RNFC_Backend_Monolito\src\main\resources\seed
```

Cada club y cada jugador trae un `codigo` estable (sale del título de su artículo en Wikipedia; los equipos femeninos tienen artículo propio). El seed lo usa para actualizar las filas sin duplicarlas.

## Opciones

```bash
npm run scraping:ligas -- --temporada 2026   # otra temporada (por defecto, el año actual)
npm run scraping:ligas -- --liga 2           # solo una (1 Primera, 2 Ascenso, 3 Femenina, 4 Segunda, 5 Copa Chile, 6 Supercopa, 7 Copa de la Liga)
npm run scraping:ligas -- --sin-planteles    # sin leer los artículos de los clubes (más rápido)
npm run scraping:ligas -- --salida carpeta   # dónde escribir los JSON (por defecto data/)
npm run scraping:perfiles -- --limite 50     # solo los primeros 50 jugadores, para probar
npm run scraping:ligas -- --refrescar        # ignora la caché y vuelve a descargar todo
```

Variables de entorno opcionales:

- `SCRAPER_USER_AGENT`: identificación del script. Wikimedia pide que incluya un contacto (correo o URL).
- `SCRAPER_PAUSA_MS`: pausa entre peticiones al mismo sitio (750 ms por defecto).
- `SCRAPER_HORAS_CACHE`: horas que dura la caché (24 por defecto).

## Cómo hace el scraping

- **De dónde saca los datos:** del artículo de cada temporada (tablas de clubes, posiciones, resultados y goleadores), de la sección "Plantilla" del artículo de cada club y de la ficha (infobox) de cada jugador.
- **Fotos:** la imagen de la ficha del jugador. De la página del archivo en Wikimedia Commons se guardan el autor y la licencia.
- **Educado con los sitios:** lee `robots.txt` antes de pedir una página y no pide lo que prohíbe, hace una petición a la vez por sitio con pausa, reintenta ante errores 429/5xx respetando `Retry-After`, y guarda lo descargado en `scripts/scraping/.cache/` (ignorada en git) para no repetir peticiones.
- **Sin ESPN:** la API de ESPN rechaza (403) a los scripts que se identifican como scraper, así que los perfiles no se cruzan con ella.

## Licencias

- Los datos y textos de Wikipedia son **CC BY-SA 4.0**: al mostrarlos hay que citar a Wikipedia.
- Cada foto tiene su propio autor y licencia (`foto.autor`, `foto.licencia`, `foto.urlLicencia`), que hay que mostrar junto a la imagen.

## Forma de los JSON

`data/ligas.json`:

```jsonc
{
  "generado": "2026-11-29T18:00:00.000Z",
  "temporada": 2026,
  "ligas": [
    {
      "id": 2, "nombre": "Liga de Ascenso", "tipo": "Liga", "genero": "masculino",
      "fuente": { "titulo": "...", "url": "...", "licencia": "CC BY-SA 4.0" },
      "campeon": { "club": "Cobreloa", "clubId": "cobreloa" },
      "clubes": [{ "codigo": "club-de-deportes-cobreloa", "id": "cobreloa", "nombre": "Cobreloa", "entrenador": "...", "estadio": "...", "capacidad": 12102 }],
      "posiciones": [{ "grupo": "Clasificación", "posicion": 1, "clubId": "cobreloa", "pj": 30, "puntos": 57, "ultimosResultados": ["V", "E"] }],
      "partidos": [{ "fase": "Resultados / Primera rueda", "jornada": 1, "fecha": "2026-02-20", "local": "...", "visita": "...", "marcador": "1 - 1", "estado": "Finalizado" }],
      "goleadores": [{ "posicion": 1, "jugador": "Gustavo Gotti", "jugadorId": "gustavo-gotti", "club": "Cobreloa", "goles": 19 }],
      "jugadores": [{ "id": "gustavo-gotti", "nombre": "Gustavo Gotti", "dorsal": 11, "posicion": "Delantero", "nacionalidad": "Argentina", "edad": 33, "clubId": "cobreloa" }],
      "avisos": ["Lo que no se pudo extraer"]
    }
  ]
}
```

`data/perfiles-jugadores.json`:

```jsonc
{
  "totales": { "perfiles": 1800, "conArticulo": 900, "conFoto": 400 },
  "perfiles": [
    {
      "id": "gustavo-gotti", "nombre": "Gustavo Gotti", "fechaNacimiento": "1993-10-20",
      "lugarNacimiento": "Córdoba, Argentina", "nacionalidades": ["Argentina", "Chile"],
      "altura": 1.8, "peso": 82, "posicion": "Delantero", "dorsal": 11, "club": "Cobreloa",
      "clubCodigo": "club-de-deportes-cobreloa",
      "competiciones": [{ "id": 2, "nombre": "Liga de Ascenso" }],
      "trayectoria": [{ "club": "O'Higgins", "desde": 2017, "hasta": 2021, "actual": false, "prestamo": false }],
      "resumen": "Primer párrafo del artículo",
      "foto": { "url": "...", "miniatura": "...", "autor": "...", "licencia": "CC BY 4.0", "pagina": "..." },
      "estadisticas": [{ "competicionId": 2, "temporada": 2026, "goles": 19 }],
      "wikipedia": "https://es.wikipedia.org/wiki/Gustavo_Gotti",
      "avisos": []
    }
  ]
}
```

Los jugadores sin artículo en Wikipedia también tienen perfil, con los datos de la plantilla del club y `foto: null`.
