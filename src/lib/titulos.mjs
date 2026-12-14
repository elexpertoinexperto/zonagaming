// Título de la ficha de producto: el nombre (que ya es largo) y la marca solo si caben en lo que Google muestra (~62 caracteres).
// Sin categoría ni «al mejor precio»: alargaban el título y se cortaban en los resultados.
const MARCA = 'Monckey Gamer';
const LIMITE = 62;

export function tituloFicha(nombre) {
  const conMarca = `${nombre} | ${MARCA}`;
  return conMarca.length <= LIMITE ? conMarca : nombre;
}
