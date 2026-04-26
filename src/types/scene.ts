// Definición de la interfaz para un panel hexagonal en una escena.
export interface HexagonalPanel {
  
  id: string; // Identificador único del panel.
  title: string; // Título que se mostrará en el panel.
  position: [number, number, number]; // Posición del panel en el espacio tridimensional, representada por las coordenadas [x, y, z].
  rotation: [number, number, number]; // Rotación del panel en el espacio tridimensional, representada por los ángulos de rotación [x, y, z].
  content: React.ReactNode;  // Contenido que se mostrará dentro del panel. Puede ser cualquier tipo de React.ReactNode.  
  isActive: boolean; // Indica si el panel está activo o no.
}

// Definición de la interfaz para el estado de la cámara en una escena.
export interface CameraState {
  position: [number, number, number]; // Posición actual de la cámara en el espacio tridimensional, representada por las coordenadas [x, y, z].
  target: [number, number, number]; // Punto de atención de la cámara, alrededor del cual se centra la vista, representado por las coordenadas [x, y, z].  
  fov: number; // Campo de visión (field of view) de la cámara.
}
