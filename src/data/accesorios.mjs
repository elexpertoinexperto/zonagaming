// Accesorios baratos que NO están en el catálogo, para /accesorios-gamer-baratos/ (ES y EN). Para añadir uno, copia un bloque:
//   asin      → botón directo a la ficha de Amazon (comprueba antes que el ASIN es de ese producto)
//   busqueda  → si no hay ASIN fiable, enlaza una búsqueda en Amazon con la etiqueta de afiliado (nunca queda roto)
// Sin precio a propósito: no lo sabemos con certeza y Amazon solo deja mostrar el que da su API.
// Los productos baratos del catálogo (mouse, teclados, audífonos, disipadores…) salen solos: no hay que escribirlos aquí.
export const TOPE = 30; // USD: hasta qué precio de catálogo un producto cuenta como barato

export const GRUPOS_CATALOGO = [
  { cats: ['mouse', 'teclados', 'audifonos'], id: 'perifericos', es: 'Mouse, teclados y audífonos baratos', en: 'Cheap mice, keyboards and headsets' },
  { cats: ['refrigeracion-normal', 'gabinetes-gamer'], id: 'mejoras', es: 'Mejoras baratas para tu PC', en: 'Cheap upgrades for your PC' },
];

export const ACCESORIOS = [
  {
    grupo: 'escritorio', icono: 'pad', asin: 'B000UVRU6G', nombre: 'SteelSeries QcK Large',
    tipo: { es: 'Mousepad', en: 'Mouse pad' },
    nota: { es: 'De tela, 450 × 400 mm y base de goma. Con más superficie puedes jugar con sensibilidad baja sin salirte del mousepad.', en: 'Cloth, 450 × 400 mm, rubber base. The extra surface lets you play on low sensitivity without running off the pad.' },
  },
  {
    grupo: 'escritorio', icono: 'keyboard', asin: 'B07GP7JXQY', nombre: 'HyperX Wrist Rest',
    tipo: { es: 'Reposamuñecas', en: 'Wrist rest' },
    nota: { es: 'Espuma con gel y base antideslizante. Elige la medida de tu teclado: completo, TKL o compacto.', en: 'Memory foam with gel and a non-slip base. Pick the size that matches your keyboard: full-size, TKL or compact.' },
  },
  {
    grupo: 'escritorio', icono: 'audio', busqueda: 'headphone hanger under desk clamp', nombre: { es: 'Gancho para audífonos bajo el escritorio', en: 'Under-desk headphone hanger' },
    tipo: { es: 'Orden', en: 'Tidy desk' },
    nota: { es: 'Libera espacio en la mesa. Mide el grosor de tu escritorio antes de elegir uno de pinza.', en: 'Frees up desk space. Measure your desk thickness before choosing a clamp model.' },
  },
  {
    grupo: 'escritorio', icono: 'cable', asin: 'B001E1Y5O6', nombre: 'VELCRO ONE-WRAP (100)',
    tipo: { es: 'Amarres para cables', en: 'Cable ties' },
    nota: { es: 'Se abren y se vuelven a usar. Sirven para ordenar los cables del escritorio y los de dentro del gabinete.', en: 'Reusable. Good for the cables on your desk and the ones inside your case.' },
  },
  {
    grupo: 'pc', icono: 'bluetooth', asin: 'B09DMP6T22', nombre: 'TP-Link UB500',
    tipo: { es: 'Bluetooth USB', en: 'USB Bluetooth' },
    nota: { es: 'Para conectar control, audífonos o mouse Bluetooth a una PC de escritorio que no lo trae. Solo para Windows.', en: 'Connects a Bluetooth controller, headset or mouse to a desktop PC without it. Windows only.' },
  },
  {
    grupo: 'pc', icono: 'monitor', asin: 'B0CBQRQYNQ', nombre: { es: 'Cable Matters DisplayPort 1.4 (1,8 m)', en: 'Cable Matters DisplayPort 1.4 (6 ft)' },
    tipo: { es: 'Cable de video', en: 'Video cable' },
    nota: { es: 'Con certificación VESA. Si tu monitor no llega a sus Hz, revisa primero el cable.', en: 'VESA certified. If your monitor will not reach its refresh rate, check the cable first.' },
  },
  {
    grupo: 'pc', icono: 'aio', busqueda: 'ARCTIC MX-4 thermal paste 4g', nombre: 'ARCTIC MX-4',
    tipo: { es: 'Pasta térmica', en: 'Thermal paste' },
    nota: { es: 'La necesitas cada vez que quitas el disipador. No conduce la electricidad.', en: 'You need it every time you remove the cooler. It is not electrically conductive.' },
  },
  {
    grupo: 'pc', icono: 'fan', busqueda: 'ARCTIC P12 PWM PST 120mm fan', nombre: 'ARCTIC P12 PWM PST',
    tipo: { es: 'Ventilador de 120 mm', en: '120 mm fan' },
    nota: { es: 'Para mejorar el flujo de aire del gabinete. Se conectan en cadena, así ocupas un solo conector de la placa.', en: 'Better case airflow. They daisy-chain, so you only use one motherboard header.' },
  },
  {
    grupo: 'pc', icono: 'gpu', busqueda: 'GPU support bracket adjustable', nombre: { es: 'Soporte para tarjeta gráfica', en: 'Graphics card support bracket' },
    tipo: { es: 'Soporte', en: 'Support' },
    nota: { es: 'Evita que una gráfica pesada se doble hacia abajo. Mide la altura desde el fondo del gabinete hasta la tarjeta.', en: 'Keeps a heavy card from sagging. Measure the height from the bottom of the case to the card.' },
  },
];

export const GRUPOS_ACCESORIOS = {
  escritorio: { es: 'Accesorios para el escritorio', en: 'Desk accessories' },
  pc: { es: 'Accesorios para la PC', en: 'PC accessories' },
};
