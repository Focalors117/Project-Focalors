import { OrbitControls, Stars} from '@react-three/drei';
import { HexagonPanel } from '../interface/HexagonPanel.tsx';
import { calculateCircularPosition } from '../../../utils/math.ts';


export const Experience = () => {

    const totalPanels = 4; // Número total de paneles hexagonales que queremos mostrar.
    const radius = 4; // Radio del círculo en el que se colocarán los paneles.

  return (
    <>
        <OrbitControls // Permite mover la camara con el mouse para explorar la escena.
            makeDefault // Indica que es la camara principal
            enableDamping={true} // Habilita el amortiguamiento para un movimiento más suave de la cámara.
            dampingFactor={0.05} // Factor de amortiguamiento que controla la velocidad de desaceleración del movimiento de la cámara.
        />

        <ambientLight intensity={0.5} />            {/* Luz ambiental que ilumina toda la escena de manera uniforme. */}
        
        <pointLight position={[10, 10, 10]} intensity={1.5} color="#00ffff" />  {/* Luz puntual que emite luz desde un punto específico en el espacio. */}

        
        {/* Paneles hexagonales dispuestos en un círculo. */}
        <HexagonPanel position={calculateCircularPosition(0, totalPanels, radius)} title="Panel 1" />
        <HexagonPanel position={calculateCircularPosition(1, totalPanels, radius)} title="Panel 2" />
        <HexagonPanel position={calculateCircularPosition(2, totalPanels, radius)} title="Panel 3" />
        <HexagonPanel position={calculateCircularPosition(3, totalPanels, radius)} title="Panel 4" />

        <Stars // Agrega un fondo de estrellas a la escena.
            radius={65} // Radio del cielo de estrellas.
            depth={50} // Profundidad del cielo de estrellas.
            count={5000} // Número total de estrellas en el cielo.
            factor={5} // Factor de tamaño para las estrellas.
            saturation={0.5} // Saturación del color de las estrellas (0 para blanco).
            fade = {true} // Habilita el desvanecimiento de las estrellas a medida que se alejan.
            speed={1.5} // Velocidad de movimiento de las estrellas (0 para estático).
        />

        </>
  );
}
