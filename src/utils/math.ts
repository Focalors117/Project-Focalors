// src/utils/math.ts

/**
 * Calcula las coordenadas 3D para posicionar un elemento en un círculo.
 * @param index El índice del panel actual (ej. 0, 1, 2)
 * @param totalElements Cuántos paneles hay en total
 * @param radius El radio del círculo (qué tan lejos del centro están)
 * @param yOffset La altura del panel en el eje Y
 * @returns Un arreglo [x, y, z] con la posición exacta
 */
export const calculateCircularPosition = (
  index: number, 
  totalElements: number, 
  radius: number,
  yOffset: number = 0
): [number, number, number] => {
  // Dividimos el círculo completo (2 * PI) entre el total de elementos
  // y lo multiplicamos por el índice para saber su ángulo específico.
  const angle = (index / totalElements) * Math.PI * 2;

  // Calculamos X y Z usando Seno y Coseno.
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  return [x, yOffset, z];
};