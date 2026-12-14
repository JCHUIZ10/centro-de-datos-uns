# Centro de Datos UNS — Modelo 3D y recorrido virtual

Modelo 3D esquemático del Centro de Datos propuesto para la Universidad Nacional del Santa (Campus 2): núcleo octogonal y cuatro pétalos.

## Estructura

| Ruta | Contenido |
|---|---|
| `design/DD-01_Descripcion_General_Diseno.md` | **Fuente de verdad**: descripción del diseño, inconsistencias resueltas y medidas |
| `modelo3d/` | Código del modelo 3D (en construcción) |
| `doc/` | Informe, planos y hojas de cálculo del curso. No se versiona |

## Regla de trazabilidad

Los cambios van en este orden: planos o decisión del equipo → DD-01 → `modelo3d/js/config.js` → escena. Cada valor de `config.js` indica su origen: `[Plano]`, `INC-xx` o `DEC-xx`.

## Validar la geometría

```
node modelo3d/tools/validar.mjs
```
