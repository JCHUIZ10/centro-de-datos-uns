# DD-01 — Descripción general del diseño y resolución de inconsistencias

**Proyecto:** Análisis y diseño de un Centro de Datos para la Universidad Nacional del Santa (Campus 2, greenfield)
**Documento:** DD-01 · Base de diseño para el modelo 3D y el recorrido virtual
**Versión:** 0.8 (0.2 aprobada; DEC-10 a DEC-17 propuestas) · **Fecha:** 2026-12-14
**Estado:** Aprobada como base del modelo 3D; planos pendientes de actualizar
**Responsable de infraestructura:** Chuiz (Líder de Infraestructura)

---

## 1. Propósito y alcance

Este documento hace tres cosas:

1. Describe en forma general el diseño físico propuesto para el Centro de Datos UNS.
2. Registra las inconsistencias encontradas entre el informe técnico y los planos, junto con la solución adoptada para cada una.
3. Fija los parámetros geométricos (medidas, alturas, posiciones) con los que se construirá el modelo 3D navegable.

Cada valor del modelo 3D debe poder rastrearse hasta una de estas tres fuentes:

- **[Plano]** o **[Informe]**: dato tomado de un documento del proyecto.
- **[INC-xx]**: valor que resuelve una inconsistencia (sección 4).
- **[DEC-xx]**: dato que faltaba y que se fija por decisión de diseño (sección 5).

Si un plano cambia, se actualiza este documento y luego el modelo, en ese orden.

## 2. Documentos base

| Código | Documento | Versión |
|---|---|---|
| E-01 | Informe Técnico N.º 2 (`doc/E-01_Informe/`) | Final |
| E-02 | Arquitectura integral y memoria de cálculo | U2 |
| P-01 | Plano arquitectónico: núcleo octogonal y 4 pétalos | v2.0 |
| P-02 | Distribución de racks 42U y pasillos térmicos | v2.0 |
| P-03 | Elevación de racks 42U por tipo de gabinete | v2.0 |
| P-04 | Comunicaciones físicas Spine-Leaf | — |
| P-11 | Diagrama eléctrico unifilar 2N / UPS N+1 | v2.0 |
| P-12 | Climatización CAC In-Row y corte termodinámico | v2.0 |

Estándares de referencia: ANSI/TIA-942 Rating 3, ISO/IEC 22237 y ASHRAE TC 9.9.

---

## 3. Descripción general del diseño

### 3.1 Concepto

El centro de datos usa una **planta radial con núcleo octogonal y cuatro pétalos simétricos**. El núcleo concentra la red troncal (Spine), la llegada de los proveedores de Internet (Meet-Me Room) y la convergencia de bandejas. Así, el cableado hacia cualquier pétalo es corto y tiene la misma longitud en todos los casos.

Las caras del octógono definen la función de cada espacio:

| Cara del núcleo | Espacio conectado | Función |
|---|---|---|
| Noroeste | Pétalo 1 | Producción crítica (SIIGAA, bases de datos) |
| Noreste | Pétalo 2 | Plataformas académicas (Moodle, Keycloak, correo, k3s de producción) |
| Suroeste | Pétalo 3 | Seguridad, monitoreo, respaldo y laboratorio (PoC) |
| Sureste | Pétalo 4 | Reserva modular para el 30 % de expansión |
| Oeste | Ala técnica A | Energía, ruta A |
| Este | Ala técnica B | Energía, ruta B |
| Sur | Corredor de acceso, NOC y esclusa | Ingreso controlado y operación 24/7 |
| Norte | Acometida ISP 1 | Entrada de fibra (zanja norte) |

La separación física Oeste/Este de las dos rutas eléctricas hace visible el esquema 2N: cada ruta tiene su propio local, UPS y tablero, y llega a cada rack por un lado distinto.

### 3.2 Nivel de disponibilidad

El diseño apunta a **TIA-942 Rating 3** (mantenimiento concurrente), con una disponibilidad objetivo de 99.982 % o más. Se apoya en:

- distribución eléctrica 2N hasta la PDU de cada rack;
- UPS modulares N+1 por ruta;
- climatización In-Row N+1 en cada zona confinada;
- red Spine-Leaf sin punto único de falla;
- clúster HCI Proxmox/Ceph que tolera la caída de 2 nodos, con testigo QDevice en el núcleo.

### 3.3 Cargas de diseño (fuente: P-11 y P-12)

| Zona | Carga TI año 0 | Carga TI año 5 |
|---|---|---|
| Núcleo | 1.80 kW | 1.80 kW |
| Pétalo 1 | 3.65 kW | 3.65 kW |
| Pétalo 2 | 3.65 kW | 3.65 kW |
| Pétalo 3 | 3.10 kW | 3.10 kW |
| Pétalo 4 | — | 18.30 kW |
| **Total** | **12.20 kW (13.56 kVA)** | **30.50 kW (33.89 kVA)** |

PUE objetivo: 1.42. Demanda térmica: 3.47 TR en el año 0 y 8.67 TR en el año 5.

El crecimiento a 5 años se concentra por completo en el Pétalo 4. Este dato es clave para dimensionar la climatización (ver INC-07).

---

## 4. Registro de inconsistencias y soluciones adoptadas

Severidad: **Alta** si afecta el funcionamiento o el cumplimiento normativo; **Media** si afecta el diseño físico o la seguridad; **Baja** si es solo documental.

### 4.1 Climatización

| ID | Hallazgo | Fuente | Sev. | Solución adoptada | Actualizar |
|---|---|---|---|---|---|
| INC-05 | **Cantidad de CRAC In-Row.** P-01 y P-02 indican 2 unidades por pétalo (8 en total). P-12 indica 4 unidades para todo el centro (2 activas, 1 en standby y 1 para el año 5). P-01 escribe "+ CRAC In-Row" en singular para el Pétalo 3. | P-01, P-02, P-12 | Alta | Una unidad In-Row solo enfría la zona confinada donde está instalada; no puede respaldar a otro pétalo. Por eso el N+1 debe cumplirse **en cada zona**. Se adoptan **2 unidades por pétalo activo**, una por fila, cada una capaz del 100 % de la carga del pétalo y operando en carga compartida con rotación. Unidades instaladas en el año 0: 6 en pétalos + 2 en el núcleo (INC-08) = **8**. En el Pétalo 4 solo se dejan tuberías y alimentación preparadas. | P-12 (cuadro N+1), P-01 (Pétalo 3) |
| INC-06 | **Flujo de aire incompatible con In-Row.** P-12 dibuja la unidad In-Row inyectando aire al piso técnico presurizado, con baldosas perforadas y retorno por un pleno superior. Así funciona un CRAC perimetral, no uno In-Row: este toma el aire caliente por detrás y lo descarga frío por delante, en horizontal, dentro del pasillo frío. | P-12 | Alta | Se adopta el **flujo horizontal propio del In-Row**: aspiración desde el pasillo caliente y descarga frontal al pasillo frío confinado (CAC). El piso técnico de 40 cm **no se usa como pleno de aire**; aloja cableado eléctrico A/B, tubería de refrigerante y condensado, y detección de fugas, con baldosas ciegas. Se elimina el pleno de retorno superior; se mantiene la sobrecubierta ventilada. | P-12 (redibujar el corte) |
| INC-07 | **Capacidad de las unidades.** Las unidades de 5 TR (≈17.5 kW) cubren entre 4.8 y 5.6 veces la carga de los pétalos 1 a 3 (≤3.65 kW), lo que provoca ciclos cortos y mal control de humedad. En cambio, en el Pétalo 4 la carga del año 5 (18.3 kW) **supera** la capacidad de una sola unidad, de modo que 2 unidades de 5 TR **no garantizan N+1**. | P-11, P-12 | Alta | **Aprobado (v0.2).** **Pétalos 1 a 3:** unidades de ~7 kW (≈2 TR) con compresor y ventiladores de velocidad variable, en lugar de las de 5 TR. **Pétalo 4:** N+1 para 18.3 kW, con 3 unidades de ≥10 kW o 2 de ≥20 kW. El modelo 3D reserva un ancho de 600 mm por unidad, así que la geometría no cambia con la opción que se elija. | Memoria de cálculo, P-12 |
| INC-08 | **El núcleo no tiene climatización definida**, aunque aloja 1.80 kW de carga (Spine, firewalls, ODF). | P-01, P-11 | Alta | Se agregan **2 unidades In-Row compactas (300 mm, N+1)** en la fila del núcleo, con **confinamiento de pasillo caliente (HAC)** contra el muro norte. El núcleo es también el espacio de circulación, por lo que no admite un pasillo frío cerrado; con HAC, el ambiente del núcleo queda frío. | P-01, P-12 |

### 4.2 Arquitectura, circulación y acceso

| ID | Hallazgo | Fuente | Sev. | Solución adoptada | Actualizar |
|---|---|---|---|---|---|
| INC-01 | **Solo hay áreas, no dimensiones.** Los locales están definidos en m² sin largo ni ancho. | P-01 | Media | Dimensiones fijadas en la sección 5 (DEC-01 a DEC-06), respetando las áreas de P-01 y los pasillos de P-02. | P-01 (acotar) |
| INC-02 | **No se define la altura libre.** | P-01, P-12 | Media | DEC-07: altura libre de 3.40 m sobre el piso técnico. | P-12 |
| INC-03 | **El cuadro de áreas omite la circulación.** Los conectores entre núcleo y pétalos y el corredor de acceso no están contabilizados en los 342 m². | P-01 | Baja | Conectores: 4 × (1.5 × 3.0 m) = 18 m². Corredor de acceso: ≈16 m². **Área total construida estimada: ≈376 m².** | P-01 (cuadro de áreas) |
| INC-04 | **El acceso al núcleo cruza el NOC.** P-01 dibuja la secuencia esclusa → NOC → núcleo, pero también afirma "operación 24/7 sin ingreso al white space". | P-01 | Media | Secuencia adoptada: **exterior → esclusa (doble puerta enclavada, biometría + MFA) → corredor de acceso seguro → núcleo**. El NOC tiene puerta lateral al corredor, de modo que los operadores no pisan el white space. | P-01 |
| INC-17 | **"Distribución radial"** (informe 2.7) frente a las filas rectas dibujadas en P-02. | Informe, P-02 | Baja | Las dos lecturas son compatibles: las filas son rectas dentro de cada pétalo y su eje apunta al núcleo. Al entrar a cada pétalo se llega directamente a la puerta del pasillo frío. | Informe 2.7 (aclarar redacción) |

### 4.3 Red y equipamiento de TI

| ID | Hallazgo | Fuente | Sev. | Solución adoptada | Actualizar |
|---|---|---|---|---|---|
| INC-09 | **Racks del núcleo.** P-01 dice "Racks Core Spine-1 & Spine-2", mientras que P-03 (tipo C) pone ambos Spine y ambos ODF en **un solo gabinete**, lo que lo convierte en punto único de falla físico. | P-01, P-03 | Media | **3 gabinetes en el núcleo:** C-01 (dominio A: ODF ISP-1, Spine-1, Border Leaf-1, NGFW-1), C-02 (dominio B: ODF ISP-2, Spine-2, Border Leaf-2, NGFW-2) y C-03 (servicios del núcleo: QDevice/QNetd, switch de gestión OOB, consola). | P-03 (tipo C), P-01 |
| INC-10 | **Ubicación de los firewalls (NGFW).** P-11 los ubica en el núcleo ("Spine + NGFW"); P-03 (tipo D), en el Pétalo 3. | P-03, P-11 | Media | Los **NGFW van en el núcleo** (C-01 y C-02), junto a la entrada de los ISP, porque el perímetro debe estar donde llega Internet. El Pétalo 3 (R3-04) conserva el SIEM/IDS, el monitoreo y los servidores de la DMZ. Esto concuerda con la tabla de VLAN (VLAN 90 "Pétalo 3 / Núcleo") y con la carga de 1.80 kW del núcleo. | P-03 (tipo D) |
| INC-11 | **Capacidad de puertos del Spine.** El Cisco Nexus 93180YC tiene solo 6 puertos de 100 G de subida: es un modelo típico de *leaf*. P-03 coloca 2 leaf en **cada** rack (hasta 22 leaf), lo que excede esa capacidad y contradice el informe 2.6 ("pares de leaf por pétalo"). | P-03, Informe 2.6 | Alta | **Un par de leaf por pétalo** (93180YC-FX, 1U), repartido en racks de filas distintas. Año 0: 3 pares en pétalos + 1 par border en el núcleo = 8 leaf; año 5: 10. **Spine:** switch de 32 × 100 G (por ejemplo, Nexus 9332C o equivalente, 1U). | P-03, P-04 |
| INC-12 | **Nodos por rack.** El rack tipo A de P-03 muestra 3 nodos HCI por gabinete, pero P-02 tiene 3 racks HCI por pétalo y el informe declara 3 nodos por pétalo. Con 3 racks de 3 nodos habría 9 nodos por pétalo. | P-02, P-03, Informe 2.5 | Media | **Un nodo HCI por rack**, de modo que cada rack es un dominio de falla de Ceph: perder un rack no hace perder el quórum de datos. | P-03 (tipo A) |
| INC-13 | **Modelo de servidor.** P-03 indica Dell PowerEdge R650 (Intel Xeon), pero el informe especifica AMD EPYC. | P-03, Informe 2.5 | Baja | Usar un nodo de 2U con doble EPYC (por ejemplo, PowerEdge R7625) o equivalente. | P-03 |
| INC-14 | **Respaldo y SAN en racks de producción.** El rack tipo B de P-03 ("Pétalos 1, 2 y 3") incluye un servidor de backup ZFS/PBS y una SAN NetApp. El informe centraliza el respaldo en el Pétalo 3 (3-2-1-1-0) y el almacenamiento en Ceph; un respaldo en el mismo rack que la producción no protege ante la pérdida del pétalo. | P-02, P-03 | Media | El respaldo (TrueNAS SCALE/PBS) queda **solo en R3-03**. R1-04 y R2-04 pasan a ser racks de **red y expansión de almacenamiento** (patch panels y reserva), sin SAN externa en el año 0. | P-02, P-03 (tipo B) |
| INC-15 | **Ubicación de k3s.** El informe 1.6 la sitúa en el Pétalo 2; P-01 y P-02 ("HCI PoC/k3s"), en el Pétalo 3. | Informe, P-01, P-02 | Baja | Ambos son correctos con nombres precisos: **k3s de producción** (Moodle y Keycloak) en el Pétalo 2, y **k3s de laboratorio/PoC** (VLAN 80) en el Pétalo 3. | P-01, P-02 (etiquetas) |
| INC-16 | **Velocidades.** Las leyendas de P-03 indican "Spine Core (40G)" y "Leaf 25G/40G"; el informe, 100 G y 25 G con subida de 100 G. Además, P-03 asigna 6U a cada Spine y 2U a cada leaf, cuando son equipos de 1U. | P-03 | Baja | Usar 25 G de bajada y 100 G de subida, y 1U por switch. | P-03 |

### 4.4 Energía, acometidas y protección contra incendios

| ID | Hallazgo | Fuente | Sev. | Solución adoptada | Actualizar |
|---|---|---|---|---|---|
| INC-18 | **Falta de diversidad en la acometida ISP.** P-01 rotula "Zanja Norte (ISP 1) / Zanja Sur (ISP 2)", pero dibuja ambas fibras entrando por el norte. | P-01, P-03 | Media | **ISP-2 entra por el sur** (bajo el corredor de acceso) hasta C-02. Las cámaras de registro quedan separadas unos 30 m (TIA-942 recomienda al menos 20 m). | P-01 |
| INC-19 | **Ambigüedad de la UPS.** "UPS Modular 60 kVA N+1" puede leerse como 60 kVA útiles. Según P-11 son 3 módulos de 20 kVA: **40 kVA útiles** en N+1. En el año 5 (33.89 kVA) cada ruta trabaja al 85 %. | P-01, P-11 | Baja | Redactar como "60 kVA instalados / 40 kVA útiles N+1". Antes del año 5, prever un 4.º módulo o confirmar que operar al 85 % es aceptable. | P-01, informe 2.8 |
| INC-20 | **Un solo grupo electrógeno (150 kVA) alimenta ambos ATS.** Es un punto único de falla en la generación de respaldo y no permite darle mantenimiento sin perder la protección, como exige el mantenimiento concurrente. | P-01, P-11 | Media | **Aprobado (v0.2):** se conserva el grupo de 150 kVA y se agrega un **tablero de conexión rápida para un generador portátil**, que cubre el mantenimiento. Mientras no se conecte el portátil sigue existiendo un punto único de falla, así que se registra como **riesgo aceptado** en E-03. La planta en el año 5 demanda ≈43 kW, dentro de la capacidad actual. | P-11, E-03 |
| INC-21 | **VESDA y Novec 1230 solo figuran en el núcleo.** | P-01 | Media | Detección VESDA en **todos** los locales técnicos. Extinción Novec 1230 por zonas independientes: núcleo, P1, P2, P3, P4, ala A y ala B. Puertas RF-120 con cierre automático para mantener la hermeticidad durante la descarga. El NOC y el corredor llevan detección y extintores de CO₂. | P-01 |

---

## 5. Decisiones de diseño (datos faltantes)

### 5.1 Sistema de coordenadas del modelo

- Origen en el centro del núcleo, a nivel de losa.
- **X** hacia el Este, **Y** hacia el Norte, **Z** hacia arriba. Unidades en metros.
- Las caras del octógono quedan orientadas a N, S, E y O; las diagonales, a 45°.

### 5.2 Planta

| ID | Elemento | Medidas | Área | Posición | Origen |
|---|---|---|---|---|---|
| DEC-01 | Núcleo octogonal | Lado 3.53 m; 8.52 m entre caras opuestas; apotema 4.26 m | 60.2 m² | Centrado en (0, 0) | [Plano] área, P-01 |
| DEC-02 | Conectores núcleo–pétalo (×4) | 1.50 m de ancho × 3.00 m de largo | 4.5 m² c/u | Sobre cada diagonal, de r = 4.26 a 7.26 m | [INC-03] |
| DEC-03 | Pétalos (×4) | 8.40 m radial × 5.40 m transversal | 45.4 m² c/u | Centro a r = 11.46 m sobre la diagonal: P1 (−8.10, 8.10), P2 (8.10, 8.10), P3 (−8.10, −8.10), P4 (8.10, −8.10) | [Plano] área + pasillos P-02 |
| DEC-04 | Alas técnicas A y B | 6.40 m (E-O) × 5.00 m (N-S) | 32.0 m² c/u | A: x −10.66 a −4.26; B: x 4.26 a 10.66; ambas en y ±2.50 | [Plano] área |
| DEC-05 | Corredor de acceso | 1.60 m × ≈9.7 m | ≈15.6 m² | x ±0.80, de y −4.26 a −14.00 | [INC-04] |
| DEC-05 | NOC | 4.00 m (E-O) × 7.00 m (N-S) | 28.0 m² | x 0.80 a 4.80; y −9.20 a −16.20 | [Plano] área |
| DEC-05 | Esclusa (mantrap) | 2.50 m × 4.00 m | 10.0 m² | x −1.70 a 0.80; y −14.00 a −18.00 (ingreso por el sur) | [Plano] 38 − 28 m² |
| DEC-06 | Grupo electrógeno (exterior) | Plataforma de 3.0 × 6.0 m con tanque para ≥72 h | — | Al oeste del ala A, centro en (−14, 0) | [Plano] P-01, P-11 |
| DEC-06 | Tablero de conexión para generador portátil | — | — | En la pared oeste exterior del ala A, junto al grupo | [INC-20] |
| DEC-06 | Cámaras de registro ISP | — | — | CR-1 en (0, 12) por el norte; CR-2 en (−4, −18) por el sur | [INC-18] |

Entre locales que no se comunican la holgura mínima es de 0.3 m (verificado por script: no hay solapes; el punto más ajustado es NOC–Pétalo 4, con 0.41 m). El corredor comparte muro con el NOC y la esclusa, donde van sus puertas.

### 5.3 Alturas (DEC-07)

| Elemento | Cota Z (m) | Observación |
|---|---|---|
| Losa estructural | 0.00 | Aislada térmicamente (P-12) |
| Piso técnico terminado | 0.40 | 40 cm [Plano]; pedestales arriostrados por sismo |
| Racks y unidades In-Row | 0.40 – 2.40 | 2.00 m de alto (42U) |
| Techo del confinamiento (CAC/HAC) | 2.45 | — |
| Bandeja de datos (fibra y cobre) | 2.80 | Sobre las filas; converge en el núcleo |
| Cielo (cara inferior) | 3.80 | Altura libre de 3.40 m sobre el piso técnico |
| Sobrecubierta ventilada | Encima del techo | P-12 |

### 5.4 Distribución interna de un pétalo (DEC-08)

En coordenadas locales: **s** es la distancia radial desde la pared interior (la de la puerta) y **t** la distancia transversal desde el eje del pétalo.

| Banda transversal (t) | Uso |
|---|---|
| −2.70 a −1.80 | Pasillo caliente, fila A (0.90 m) [Plano] |
| −1.80 a −0.60 | Fila A de racks (1.20 m de fondo) |
| −0.60 a +0.60 | Pasillo frío confinado (1.20 m) [Plano] |
| +0.60 a +1.80 | Fila B de racks |
| +1.80 a +2.70 | Pasillo caliente, fila B (0.90 m) |

| Banda radial (s) | Uso |
|---|---|
| 0.00 – 1.20 | Circulación de entrada (1.20 m) [Informe 2.7] |
| 1.20 – 3.00 | Posiciones 1 a 3 del año 0: rack, In-Row, rack (P-02) |
| 3.00 – 7.20 | Posiciones 4 a 10, libres para crecer (máximo 10 por fila) |
| 7.20 – 8.40 | Circulación de fondo (1.20 m) |

- La **puerta** del pétalo (1.20 × 2.40 m, RF-120, con lector) está en el centro de la pared interior, alineada con el pasillo frío.
- El **confinamiento** tiene puertas correderas en ambos extremos y techo, y se extiende por módulos a medida que se ocupan posiciones.
- Gabinetes: **600 × 1200 × 2000 mm**. Unidades In-Row de los pétalos: 600 × 1200 × 2000 mm. Unidades del núcleo: 300 × 1200 × 2000 mm.
- Racks y pedestales van **anclados** por sismo (Chimbote, zona sísmica 4 según la NTE E.030; matriz E-03, R12).

### 5.5 Núcleo (DEC-09)

- Una sola fila junto al muro norte: **In-Row C1 · C-01 · C-02 · C-03 · In-Row C2** (2.4 m de largo).
- Los frentes miran al centro del núcleo y las partes traseras dan a un **pasillo caliente confinado de 0.90 m** contra el muro.
- El resto del octógono es circulación, con puertas hacia los 4 conectores y al corredor de acceso.
- Hacia las alas técnicas **no hay puertas**: solo pasos de cable sellados RF-120 bajo el piso.
- Las alas se acceden desde el exterior por una puerta de servicio de 1.50 m, de doble hoja. Así, el personal de mantenimiento eléctrico no entra al white space.

### 5.6 Contenido de los racks en el año 0 (corrige P-02 y P-03)

| Rack | Contenido |
|---|---|
| C-01 | ODF ISP-1, Spine-1, Border Leaf-1, NGFW-1 (activo), patch troncal OM4 a pétalos |
| C-02 | ODF ISP-2, Spine-2, Border Leaf-2, NGFW-2 (pasivo, HA), patch troncal OM4 |
| C-03 | QDevice (QNetd), switch de gestión OOB, consola KVM |
| R1-01 · R1-02 · R1-03 | Nodos P1-N01 · N02 · N03; Leaf P1-A en R1-01; Leaf P1-B en R1-03; switch OOB en R1-02 |
| R1-04 | Red y expansión de almacenamiento (patch panels, reserva) |
| R2-01 · R2-02 · R2-03 | Nodos P2-N01 · N02 · N03, con el mismo reparto de leaf y OOB que el Pétalo 1 |
| R2-04 | Red y expansión de almacenamiento |
| R3-01 · R3-02 | Nodos P3-N01 (con Leaf P3-A) · P3-N02 (con OOB) |
| R3-03 | TrueNAS SCALE / Proxmox Backup Server (12 × 12 TB SAS) |
| R3-04 | Leaf P3-B, appliance SIEM/IDS (Wazuh/Suricata), nodo de monitoreo (Zabbix/Grafana/DCIM), reserva DMZ/VPN |
| R4-01 a R4-04 | Reserva: solo se modelan su posición y su volumen |

Todos los racks llevan **PDU Zero-U A** (lado izquierdo, ruta A) y **PDU Zero-U B** (lado derecho, ruta B), y paneles ciegos en las U libres.

### 5.7 Sistemas transversales

- **Energía:** red pública y grupo electrógeno → ATS A (ala oeste) y ATS B (ala este). En cada ala: UPS modular de 3 × 20 kVA, banco de baterías de ion-litio de 15 a 20 min y tablero de distribución. Cada ruta va **bajo el piso** a su PDU en todos los racks; la ruta A entra al núcleo por el oeste y la B por el este.
- **Datos:** troncales de fibra OM4 por **bandeja aérea** desde el núcleo a cada pétalo, a través de los conectores. Así quedan físicamente separados del cableado eléctrico, que va bajo el piso.
- **Clima:** In-Row N+1 por zona con flujo horizontal; CAC en los pétalos y HAC en el núcleo. Pasillo frío entre 18 y 22 °C; retorno entre 32 y 35 °C; humedad relativa entre 40 y 55 %. Envolvente con prefiltro MERV 13+ y sobrepresión positiva frente al polvo del Campus 2.
- **Seguridad física por zonas:** Z0 perímetro (envolvente cortaviento) → Z1 esclusa → Z2 corredor y NOC → Z3 núcleo → Z4 cada pétalo, con lector propio. Las alas técnicas tienen un acceso separado para el personal eléctrico. CCTV 24/7.
- **Incendio:** según INC-21.

---

### 5.8 Equipos de las alas técnicas (DEC-10, propuesta)

Las posiciones son del ala A; el ala B es su espejo respecto del eje norte-sur. Medidas en planta: E-O × N-S.

| Equipo | Medidas | Alto | Centro en el ala A |
|---|---|---|---|
| UPS modular (3 × 20 kVA) | 0.60 × 0.90 m | 2.00 m | (−9.50, 1.70) |
| Gabinetes de baterías (2) | 0.60 × 0.90 m c/u | 2.00 m | (−8.60, 1.70) y (−7.90, 1.70) |
| Tablero de distribución | 1.20 × 0.40 m | 2.00 m | (−6.00, 2.00) |
| ATS | 0.80 × 0.40 m | 1.60 m | (−9.80, −2.00) |

### 5.9 Puertas, muros y envolvente (DEC-11 y DEC-12, propuesta)

- **DEC-11, envolvente cortaviento:** rectángulo de esquinas redondeadas de x −18 a 15 y de y −20 a 15, que encierra los locales, el grupo y las cámaras de registro.
- **DEC-12, muros y puertas:** muros de 0.15 m centrados en el borde de cada local. Puertas de 2.40 m de alto: pétalos 1.20 m; núcleo–corredor 1.40 m; esclusa 1.00 m (exterior e interior, enclavadas); NOC 1.00 m; alas 1.50 m (doble hoja, en la pared sur).

---

### 5.10 Trazado de canalizaciones (DEC-13, propuesta)

| Sistema | Recorrido | Cota Z (m) |
|---|---|---|
| Energía ruta A | ATS A → UPS A → tablero A → cara oeste del núcleo → filas de racks; en los conectores, a un costado del eje | 0.12 |
| Energía ruta B | Espejo de la ruta A desde el ala B, al otro costado | 0.26 |
| Alimentación del grupo | Enterrada: grupo → ATS A y, bajo el ala A y el núcleo, → ATS B | 0.05 |
| Fibra interna | Bandeja aérea del núcleo al eje de cada conector y sobre las dos filas de cada pétalo | 2.80 |
| Acometida ISP 1 | CR-1 (norte) → C-01 | 0.05 |
| Acometida ISP 2 | CR-2 (sur) → bajo la esclusa y el corredor → C-02 | 0.05 |

En el Pétalo 4 las canalizaciones quedan previstas, sin equipos.

---

### 5.11 Recorrido virtual (DEC-14, propuesta)

- Altura de los ojos: 1.65 m sobre el piso. Visitante de 0.50 m de diámetro.
- Las puertas se abren al acercarse. Las dos de la esclusa están enclavadas: nunca abren a la vez.
- Paradas guiadas: acceso, esclusa, corredor y NOC, núcleo, pétalos 1 a 4, alas técnicas A y B y grupo electrógeno. Cada puerta de ala lleva un letrero con su ruta y la nota de acceso por fuera.

---

### 5.12 Mobiliario del NOC (DEC-15, propuesta)

Muro de video de 3.6 m en la pared este, con contenido solo ilustrativo (DCIM, Zabbix, Wazuh), y 2 puestos de operador de 1.60 × 0.80 m orientados hacia él.

### 5.13 Posición de los equipos en cada rack (DEC-16, propuesta)

| Rack | Posiciones (U) |
|---|---|
| Nodos HCI | Leaf u OOB en U42 · patch panel en U40 · nodo en U25–26 · reserva de expansión en U15–24 |
| R1-04, R2-04 | Fibra OM4 en U42 · Cat 6A en U41 · reserva en U15–24 |
| R3-03 | Patch en U40 · TrueNAS/PBS en U25–26 · reserva de discos en U15–24 |
| R3-04 | Leaf en U42 · patch en U40 · SIEM/IDS en U27–28 · monitoreo en U24–25 · reserva DMZ/VPN en U15–20 |
| C-01, C-02 | ODF en U41–42 · patch troncal en U39–40 · Spine en U36 · Border Leaf en U34 · NGFW en U29–30 |
| C-03 | OOB en U42 · patch en U40 · QDevice en U30 · KVM en U20 |

El resto lleva paneles ciegos. En el año 5 el modelo muestra el Pétalo 4 con 4 racks y 2 unidades In-Row (opción de 2 × ≥20 kW de INC-07, aún por decidir).

### 5.14 Inspección técnica del recorrido (DEC-17, propuesta)

Ocho puntos de interés que el visitante busca en el recorrido libre. Cada ficha resume lo ya fijado en este documento; no agrega datos de diseño.

| Punto | Ubicación en el modelo | Referencia |
|---|---|---|
| ATS, UPS, baterías | Ala técnica A, frente a cada equipo | DEC-10, INC-19 |
| In-Row | Pasillo frío del Pétalo 1 | INC-05, INC-06 |
| VESDA | Núcleo, pared oeste | INC-21 |
| Novec 1230 | Entrada del Pétalo 1 (marca la zona, no un cilindro) | INC-21 |
| Control biométrico | Esclusa, puerta interior | INC-04 |
| Toma para generador portátil | Exterior, pared oeste del ala A | INC-20 |

Al completar las 10 salas o los 8 puntos el recorrido felicita al visitante, y al completar ambos muestra una tarjeta final con el tiempo empleado.

---

## 6. Convenciones del modelo 3D

- **Estilo esquemático:** volúmenes y colores, no fotorrealismo. Los colores siguen la leyenda de los planos.

| Elemento | Color |
|---|---|
| Núcleo y Spine | Azul marino |
| Racks activos | Gris grafito |
| Racks de reserva | Ámbar translúcido, con contorno |
| Unidades In-Row | Celeste |
| Pasillo frío | Cian translúcido |
| Pasillo caliente | Rojo claro translúcido |
| Ruta A | Rojo |
| Ruta B | Verde |
| Fibra | Amarillo |

- **Capas activables:** arquitectura, racks, flujo de aire, ruta A, ruta B, datos, seguridad e incendio, y expansión del año 5.
- **Etiquetas:** cada rack muestra su código (R1-01…) y, al seleccionarlo, su contenido según la sección 5.6.
- **Recorrido sugerido:** exterior (sur) → esclusa → corredor (con vista al NOC) → núcleo → P1 → P2 → P3 → P4 → vista exterior de las alas y del grupo electrógeno.
- **Configuración centralizada:** todas las medidas de este documento se guardan en un único archivo de configuración del modelo. Cada valor lleva su ID de origen ([Plano], INC-xx o DEC-xx), de modo que un cambio en este documento se aplica en un solo lugar.

---

## 7. Validación y pendientes

### 7.1 Decisiones aprobadas (2026-12-14)

| Tema | Decisión | Referencia |
|---|---|---|
| Climatización | 2 In-Row por pétalo activo y 2 compactas en el núcleo (8 en el año 0), flujo horizontal; el piso técnico no es ducto de aire | INC-05, INC-06, INC-08 |
| Capacidad In-Row | ~7 kW variables en pétalos 1 a 3; en el Pétalo 4, 3 × ≥10 kW o 2 × ≥20 kW | INC-07 |
| Grupo electrógeno | Grupo único de 150 kVA más toma para generador portátil; riesgo aceptado | INC-20 |
| Medidas | Dimensiones, alturas y posiciones de la sección 5 | DEC-01 a DEC-09 |

Las demás soluciones de la sección 4 quedan como propuesta vigente hasta que el equipo indique lo contrario.

### 7.2 Pendientes

1. Confirmar las dimensiones del terreno disponible en el Campus 2. La huella total aproximada, con el grupo electrógeno y la esclusa incluidos, es de 29 m (E-O) × 31 m (N-S), sin contar la envolvente.
2. Elegir en el Pétalo 4 entre las dos configuraciones de INC-07 (antes de su puesta en servicio).
3. Actualizar la memoria de cálculo con la capacidad de las unidades In-Row.
4. Registrar en la matriz E-03 el riesgo del grupo electrógeno único.
5. Actualizar los planos P-01, P-02, P-03, P-04, P-11 y P-12 según la columna "Actualizar" de la sección 4 (lista en [LC-01](LC-01_Cambios_a_Planos.md)).

## 8. Control de cambios

| Versión | Fecha | Descripción | Autor |
|---|---|---|---|
| 0.1 | 2026-12-14 | Versión inicial: descripción general, registro de 21 inconsistencias y parámetros geométricos para el modelo 3D | Equipo de infraestructura (con apoyo de Claude) |
| 0.2 | 2026-12-14 | Aprobadas climatización (INC-05 a 08), generador (INC-20) y medidas (DEC). Correcciones: la esclusa se superponía con el NOC; holgura NOC–Pétalo 4 ampliada de 0.27 a 0.41 m; largo de la fila del núcleo (2.4 m); relación de sobrecapacidad In-Row (4.8 a 5.6) | Equipo de infraestructura (con apoyo de Claude) |
| 0.3 | 2026-12-14 | Se agregan DEC-10 (equipos de las alas), DEC-11 (envolvente) y DEC-12 (muros y puertas), como propuesta | Equipo de infraestructura (con apoyo de Claude) |
| 0.4 | 2026-12-14 | Se agrega DEC-13 (trazado de canalizaciones), como propuesta | Equipo de infraestructura (con apoyo de Claude) |
| 0.5 | 2026-12-14 | Se agrega DEC-14 (parámetros del recorrido virtual), como propuesta | Equipo de infraestructura (con apoyo de Claude) |
| 0.6 | 2026-12-14 | Se agregan DEC-15 (mobiliario del NOC) y DEC-16 (posiciones en U), como propuesta | Equipo de infraestructura (con apoyo de Claude) |
| 0.7 | 2026-12-14 | Se agrega DEC-17 (puntos de interés de la inspección técnica), como propuesta | Equipo de infraestructura |
| 0.8 | 2026-12-14 | Cierre del modelo 3D: se agregan LC-01 (cambios pendientes en planos) y las capturas en `design/capturas/`. Sin cambios de diseño | Equipo de infraestructura |
