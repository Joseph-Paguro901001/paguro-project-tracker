# Paguro · Project Tracker (Centro del proyecto)

Centro del proyecto de **PaguroERP**: tareas y subtareas con su guía, valor y evidencias, vista Gantt, calendario, actas de reuniones, hoja de ruta y documentación del producto.

- **Versión en línea:** https://claude.ai/artifact/L8uGujzFm5LLk2AggJrHbS (se entra con la cuenta de Claude; para editar se necesita permiso *Contributor*).
- **Código del ERP:** vive en su propio repositorio. Este repo solo contiene el tracker.

## Cómo está hecho

Sitio estático de varias páginas, sin dependencias ni build:

| Carpeta / archivo | Qué es |
|---|---|
| `index.html` | Inicio: cifras, próximos vencimientos y reuniones |
| `tareas.html`, `gantt.html`, `calendario.html`, `actas.html` | Gestión (editable) |
| `hoja-de-ruta.html`, `estado.html` | Planeación |
| `casos-de-uso.html`, `customer-journey.html` | Producto |
| `arquitectura.html`, `devops.html`, `calidad.html` | Técnica |
| `branding.html`, `documentacion.html` | Marca y documentación |
| `css/app.css` | Estilos compartidos |
| `js/app.js` | Menú por categorías, datos, formularios, guía de tareas y chat con Claude |

**Los datos no están en este repo.** Tareas, actas y evidencias se guardan en la base de datos del artefacto de claude.ai (colecciones `tareas` y `actas`) y se ven en tiempo real. Las páginas usan las capacidades `db` (datos), `assets` (archivos adjuntos) y `sample` (Claude). Fuera de claude.ai las páginas cargan, pero sin datos.

## Trabajar en local

```powershell
python -m http.server 8765
```

y abrir http://localhost:8765. Sin datos reales: para probar formularios se puede simular la base desde la consola del navegador.

## Publicar cambios

Después de editar y hacer commit, pedirle a Claude (con el conector de Artifacts) que publique los archivos cambiados en el artefacto `9af80e5d-4b4a-46fc-b0da-e6ac492d3a65`. Los datos no se tocan al publicar.

## Reglas para Claude Code y el programador

Ver [CLAUDE.md](CLAUDE.md).
