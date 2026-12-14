// Armados por presupuesto de «Arma tu PC». Cada pieza es [categoría, id] del catálogo: precio, nombre, foto y enlaces salen de ahí.
// La tarjeta madre no está en el catálogo: se enlaza una búsqueda en Amazon del chipset que le corresponde.
// tools/probar-armados.mjs comprueba socket, tipo de RAM, fuente y que ningún id falte: ejecútalo si cambias una pieza.
export const ARMADOS = [
  {
    id: 'entrada',
    nombre: { es: 'Entrada', en: 'Entry' },
    para: { es: 'Para jugar a 1080p', en: 'For 1080p gaming' },
    texto: {
      es: 'El punto de partida: juegos competitivos y la mayoría de los estrenos a 1080p. La plataforma AM4 abarata procesador y memoria.',
      en: 'The starting point: competitive games and most new releases at 1080p. The AM4 platform keeps CPU and memory costs down.',
    },
    placa: { chipset: 'B550', busqueda: 'B550 motherboard' },
    piezas: [
      ['tarjetas-graficas', 24], ['procesadores', 13], ['refrigeracion-normal', 28], ['memoria-ram', 25],
      ['ssd', 2], ['fuentes-de-poder', 16], ['gabinetes-gamer', 21],
    ],
  },
  {
    id: 'equilibrada',
    nombre: { es: 'Equilibrada', en: 'Balanced' },
    para: { es: 'Para jugar a 1440p', en: 'For 1440p gaming' },
    texto: {
      es: 'La que más rinde por lo que cuesta: 1440p con buena tasa de cuadros y una plataforma AM5 que se puede ampliar.',
      en: 'The best value: 1440p at a solid frame rate on an upgradeable AM5 platform.',
    },
    placa: { chipset: 'B650', busqueda: 'B650 motherboard' },
    piezas: [
      ['tarjetas-graficas', 16], ['procesadores', 5], ['refrigeracion-normal', 5], ['memoria-ram', 1],
      ['ssd', 8], ['fuentes-de-poder', 12], ['gabinetes-gamer', 5],
    ],
  },
  {
    id: 'alta',
    nombre: { es: 'Alta gama', en: 'High end' },
    para: { es: 'Para 1440p al máximo y 4K', en: 'For maxed-out 1440p and 4K' },
    texto: {
      es: 'Para no preocuparte por los ajustes: procesador con 3D V-Cache, 32 GB de memoria y gráfica de gama alta.',
      en: 'Stop worrying about settings: a 3D V-Cache CPU, 32 GB of memory and a high-end graphics card.',
    },
    placa: { chipset: 'B850', busqueda: 'B850 motherboard' },
    piezas: [
      ['tarjetas-graficas', 17], ['procesadores', 11], ['refrigeracion-normal', 20], ['memoria-ram', 13],
      ['ssd', 13], ['fuentes-de-poder', 11], ['gabinetes-gamer', 24],
    ],
  },
];
