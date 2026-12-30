# Centro de Datos UNS — Modelo 3D y recorrido virtual

Modelo 3D esquemático del Centro de Datos propuesto para la Universidad Nacional del Santa (Campus 2): núcleo octogonal y cuatro pétalos.

**Recorrido en línea:** https://jchuiz10.github.io/centro-de-datos-uns/

## Estructura

| Ruta | Contenido |
|---|---|
| `modelo3d/` | Código del modelo 3D y del recorrido (es lo que se publica) |
| `modelo3d/js/config.js` | Medidas, locales, equipos y rutas de la escena |
| `modelo3d/tools/validar.mjs` | Comprobaciones de la geometría |
| `capturas/` | Vistas del modelo para el informe |
| `.github/workflows/pages.yml` | Publicación en GitHub Pages |

La documentación del curso (documento de diseño DD-01, informe, planos y hojas de cálculo) se gestiona fuera del repositorio.

## Regla de trazabilidad

Los cambios van en este orden: planos o decisión del equipo → DD-01 → `modelo3d/js/config.js` → escena. Cada valor de `config.js` indica su origen: `[Plano]`, `INC-xx` (inconsistencia resuelta) o `DEC-xx` (decisión de diseño).

## Abrir el modelo

Desde la raíz del proyecto (requiere conexión a Internet para cargar Three.js):

```
python -m http.server 8123 --bind 127.0.0.1 --directory modelo3d
```

Luego abrir <http://localhost:8123>. Abrir `index.html` con doble clic no funciona. Arrastrar gira la vista, la rueda acerca y el botón derecho desplaza. Los códigos de los equipos aparecen al acercarse; «Ver bajo el piso» muestra las rutas eléctricas.

## Modos

| Modo | Qué hace | Enlace directo |
|---|---|---|
| **Vista aérea** | Planta completa, vistas, corte de muros y capas | `index.html` |
| **Visita guiada** | La cámara recorre 11 paradas y explica cada una. **Pausa**, **Anterior**, **Siguiente** y **Explorar desde aquí** | `#guiada-0` |
| **Recorrido libre** | WASD o flechas (Shift para ir rápido); se mira arrastrando, y un clic captura el mouse (Esc lo libera). En táctil, joystick | `#libre` |

En el recorrido libre, los botones **?** (ayuda), **≡** (capas) y **✕** (salir) flotan bajo el minimapa. Cada ambiente se anuncia al entrar.

### Inspección técnica

En el recorrido libre hay que visitar las 10 salas y abrir los 8 puntos **i** (DEC-17). El botón **✔** muestra la lista y permite reiniciar; el avance se guarda en el navegador. El minimapa muestra en gris lo no visitado y se amplía con un clic o la tecla **M**. Lo que se apunta se ilumina.

Al completar las salas o los puntos aparece una felicitación con sonido; al completar ambos, una tarjeta final con el tiempo empleado. Cada una sale una sola vez y **Reiniciar** la vuelve a activar. No aparecen en la visita guiada ni con la interfaz oculta (**H**).

### Acceso a las alas y rutas A/B

Las **alas técnicas** no tienen puerta desde el núcleo: se entra **por fuera**, por la puerta de su pared sur, rodeando por el oeste (ala A) o por el este (ala B). **Ruta A** (rojo) y **ruta B** (verde) son las dos alimentaciones eléctricas independientes de cada rack (2N).

### Presentación

| Tecla o botón | Efecto |
|---|---|
| **H** | Oculta o muestra toda la interfaz (para capturas) |
| **1** a **9**, **0** y **-** | Saltan a las paradas 1 a 11 de la visita guiada |
| **M** | Amplía el minimapa |
| **🔊** | Silencia el zumbido de sala |

**Calidad baja** (en Capas) reduce la resolución; se activa sola si no se llega a 30 fps. El suavizado de bordes cambia al recargar.

## Capas y fichas

En **Capas**: flujo de aire, rutas eléctricas A y B, fibra, seguridad e incendio, rutas de evacuación, y expansión del año 5. Un clic sobre un rack o equipo abre su ficha.

## Validar la geometría

```
node modelo3d/tools/validar.mjs
```

## Publicación

Cada `push` a `main` publica la carpeta `modelo3d` en GitHub Pages (`.github/workflows/pages.yml`), si el validador no da errores.
