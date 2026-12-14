// Elevación de cada rack en el año 0 (DEC-16; contenido según DD-01 §5.6). [U inicial, U final, equipo, tipo]
const red = (u, nombre) => [u, u, nombre, 'red'];
const patch = (u, nombre = 'Patch panel') => [u, u, nombre, 'patch'];

const nodo = (id, superior) => [
  superior, patch(40),
  [25, 26, `Nodo HCI ${id} (2U, AMD EPYC)`, 'computo'],
  [15, 24, 'Reserva para expansión HCI', 'reserva'],
];
const almacenamiento = [
  patch(42, 'Patch panel de fibra OM4'), patch(41, 'Patch panel Cat 6A'),
  [15, 24, 'Reserva de almacenamiento', 'reserva'],
];
const nucleo = (n) => [
  [41, 42, `ODF de fibra ISP-${n}`, 'patch'],
  [39, 40, 'Patch troncal OM4 a pétalos', 'patch'],
  red(36, `Spine-${n} (32 × 100 G)`),
  red(34, `Border Leaf-${n}`),
  [29, 30, `NGFW-${n} (${n === 1 ? 'activo' : 'pasivo, HA'})`, 'seguridad'],
];

export const ELEVACIONES = {
  'C-01': nucleo(1),
  'C-02': nucleo(2),
  'C-03': [
    red(42, 'Switch de gestión OOB'), patch(40),
    [30, 30, 'QDevice (QNetd)', 'computo'],
    [20, 20, 'Consola KVM', 'computo'],
  ],
  'R1-01': nodo('P1-N01', red(42, 'Leaf P1-A')),
  'R1-02': nodo('P1-N02', red(42, 'Switch de gestión OOB')),
  'R1-03': nodo('P1-N03', red(42, 'Leaf P1-B')),
  'R1-04': almacenamiento,
  'R2-01': nodo('P2-N01', red(42, 'Leaf P2-A')),
  'R2-02': nodo('P2-N02', red(42, 'Switch de gestión OOB')),
  'R2-03': nodo('P2-N03', red(42, 'Leaf P2-B')),
  'R2-04': almacenamiento,
  'R3-01': nodo('P3-N01', red(42, 'Leaf P3-A')),
  'R3-02': nodo('P3-N02', red(42, 'Switch de gestión OOB')),
  'R3-03': [
    patch(40),
    [25, 26, 'TrueNAS SCALE / PBS (12 × 12 TB SAS)', 'respaldo'],
    [15, 24, 'Reserva para bandejas de discos', 'reserva'],
  ],
  'R3-04': [
    red(42, 'Leaf P3-B'), patch(40),
    [27, 28, 'SIEM/IDS (Wazuh, Suricata)', 'seguridad'],
    [24, 25, 'Monitoreo (Zabbix, Grafana, DCIM)', 'computo'],
    [15, 20, 'Reserva DMZ/VPN', 'reserva'],
  ],
};
