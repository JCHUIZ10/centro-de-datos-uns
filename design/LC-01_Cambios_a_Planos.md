# LC-01 — Cambios pendientes en planos y documentos

**Proyecto:** Centro de Datos UNS · Campus 2
**Base:** [DD-01](DD-01_Descripcion_General_Diseno.md) v0.8, secciones 4 y 7 · **Fecha:** 2026-12-14

Cada fila es un cambio por hacer. El motivo completo está en DD-01 bajo el ID indicado. Si DD-01 cambia, esta lista se actualiza.

**Estado:** *Aprobado* = decisión aprobada (DD-01 §7.1). *Propuesto* = solución vigente hasta que el equipo indique lo contrario.

## P-01 · Plano arquitectónico

| ✔ | Cambio | ID | Estado |
|---|---|---|---|
| ☐ | Acotar los locales (largo y ancho) según DEC-01 a DEC-06 | INC-01 | Aprobado |
| ☐ | Cuadro de áreas: sumar conectores (18 m²) y corredor (≈16 m²); total ≈376 m² | INC-03 | Propuesto |
| ☐ | Acceso: exterior → esclusa → corredor → núcleo, con puerta lateral del corredor al NOC | INC-04 | Propuesto |
| ☐ | Pétalo 3: 2 unidades In-Row, igual que los pétalos 1 y 2 | INC-05 | Aprobado |
| ☐ | Núcleo: 2 unidades In-Row compactas y confinamiento de pasillo caliente | INC-08 | Aprobado |
| ☐ | Núcleo: 3 gabinetes (C-01, C-02, C-03) | INC-09 | Propuesto |
| ☐ | Etiquetas: k3s de producción en P2 y k3s de laboratorio en P3 | INC-15 | Propuesto |
| ☐ | ISP-2 entrando por el sur, con su cámara de registro | INC-18 | Propuesto |
| ☐ | UPS: "60 kVA instalados / 40 kVA útiles N+1" | INC-19 | Propuesto |
| ☐ | VESDA en todos los locales técnicos; Novec 1230 por zonas | INC-21 | Propuesto |

## P-02 · Distribución de racks y pasillos térmicos

| ✔ | Cambio | ID | Estado |
|---|---|---|---|
| ☐ | R1-04 y R2-04 como racks de red y expansión; respaldo solo en R3-03 | INC-14 | Propuesto |
| ☐ | Etiquetas: k3s de producción en P2 y k3s de laboratorio en P3 | INC-15 | Propuesto |

## P-03 · Elevación de racks 42U

| ✔ | Cambio | ID | Estado |
|---|---|---|---|
| ☐ | Tipo C: repartir Spine y ODF en C-01 y C-02 (dominios A y B) y agregar C-03 | INC-09 | Propuesto |
| ☐ | Tipo D: quitar los NGFW del Pétalo 3 (van en C-01 y C-02) | INC-10 | Propuesto |
| ☐ | Un par de leaf por pétalo; Spine de 32 × 100 G | INC-11 | Propuesto |
| ☐ | Tipo A: un nodo HCI por rack | INC-12 | Propuesto |
| ☐ | Nodo de 2U con doble AMD EPYC | INC-13 | Propuesto |
| ☐ | Tipo B: sin servidor de respaldo ni SAN en los pétalos 1 y 2 | INC-14 | Propuesto |
| ☐ | Enlaces de 25 G y 100 G; 1U por switch | INC-16 | Propuesto |

## P-04 · Comunicaciones Spine-Leaf

| ✔ | Cambio | ID | Estado |
|---|---|---|---|
| ☐ | Un par de leaf por pétalo (8 en el año 0, 10 en el año 5) y Spine de 32 × 100 G | INC-11 | Propuesto |

## P-11 · Diagrama eléctrico unifilar

| ✔ | Cambio | ID | Estado |
|---|---|---|---|
| ☐ | Agregar el tablero de conexión rápida para generador portátil | INC-20 | Aprobado |

## P-12 · Climatización y corte termodinámico

| ✔ | Cambio | ID | Estado |
|---|---|---|---|
| ☐ | Acotar la altura libre: 3.40 m sobre el piso técnico | INC-02 | Aprobado (DEC-07) |
| ☐ | Cuadro N+1: 2 unidades por pétalo activo y 2 en el núcleo (8 en el año 0) | INC-05, INC-08 | Aprobado |
| ☐ | Redibujar el corte: flujo horizontal del In-Row, piso técnico sin función de ducto, sin pleno de retorno | INC-06 | Aprobado |
| ☐ | Capacidad: ~7 kW variables en P1 a P3; en P4, 3 × ≥10 kW o 2 × ≥20 kW | INC-07 | Aprobado |

## Otros documentos

| ✔ | Documento | Cambio | ID | Estado |
|---|---|---|---|---|
| ☐ | Memoria de cálculo | Capacidad de las unidades In-Row | INC-07 | Aprobado |
| ☐ | Matriz E-03 | Registrar el grupo electrógeno único como riesgo aceptado | INC-20 | Aprobado |
| ☐ | Informe, 2.7 | Aclarar la redacción de "distribución radial" | INC-17 | Propuesto |
| ☐ | Informe, 2.8 | Redacción de la capacidad de la UPS | INC-19 | Propuesto |

## Pendientes de decisión o confirmación

- Dimensiones del terreno disponible en el Campus 2.
- Pétalo 4: elegir entre 3 × ≥10 kW o 2 × ≥20 kW.
- UPS en el año 5: agregar un 4.º módulo o aceptar la operación al 85 % (INC-19).
- Aprobar o ajustar DEC-10 a DEC-17.

## Capturas del modelo para el informe

| Archivo | Muestra |
|---|---|
| [01](capturas/01_planta_general.png) | Planta general |
| [02](capturas/02_vista_isometrica.png) | Vista isométrica |
| [03](capturas/03_petalo_1.png) | Pétalo 1: racks, In-Row y contención |
| [04](capturas/04_nucleo.png) | Núcleo, vista aérea |
| [05](capturas/05_rutas_electricas_A_B.png) | Rutas eléctricas A y B bajo el piso |
| [06](capturas/06_expansion_anio_5.png) | Expansión del año 5 (Pétalo 4) |
| [07](capturas/07_pasillo_frio_flujo_de_aire.png) | Pasillo frío con flujo de aire |
| [08](capturas/08_interior_nucleo.png) | Interior del núcleo |
| [09](capturas/09_ala_tecnica_A.png) | Ala técnica A: UPS, baterías y tablero |
