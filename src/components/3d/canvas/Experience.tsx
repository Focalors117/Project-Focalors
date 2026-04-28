// src/components/3d/canvas/Experience.tsx

import { Environment, OrbitControls, Sparkles, Stars, Html } from '@react-three/drei';
import { calculateCircularPosition } from '../../../utils/math.ts';
import { FurinaModel } from '../entities/FurinaModel.tsx';
import { Suspense } from 'react';
import { StageFloor } from '../stage/StageFloor.tsx';
import CharacterQuickSelect from '../../ui/CharacterQuickSelect';
import { DynamicHexagon } from '../interface/DynamicHexagon.tsx';



export const Experience = () => {

    const categories = ['stats', 'talents', 'constellations', 'passives'] as const;
    const totalPanels = categories.length; // Número total de paneles hexagonales que queremos mostrar.
    const radius = 4; // Radio del círculo en el que se colocarán los paneles.

  return (
    <>
        <OrbitControls // Permite mover la camara con el mouse para explorar la escena.
            makeDefault // Indica que es la camara principal
            enableDamping={true} // Habilita el amortiguamiento para un movimiento más suave de la cámara.
            dampingFactor={0.05} // Factor de amortiguamiento que controla la velocidad de desaceleración del movimiento de la cámara.
            maxPolarAngle={Math.PI / 2 + (-0.1)} // Limita el ángulo polar para evitar que la cámara gire por debajo del suelo.
            minDistance={2} // Distancia mínima a la que la cámara puede acercarse al objetivo.
            maxDistance={10} // Distancia máxima a la que la cámara puede alejarse del objetivo.
        />

        <ambientLight intensity={0.5} />            {/* Luz ambiental que ilumina toda la escena de manera uniforme. */}
        <pointLight position={[10, 10, 10]} intensity={1.5} color="#00ffff" />  {/* Luz puntual que emite luz desde un punto específico en el espacio. */}

        <Environment preset="city" environmentIntensity={0.2}/> {/* Agrega un entorno predefinido de tipo "city" para mejorar la iluminación y los reflejos en la escena. */}

        <Sparkles
            count={80} // Número total de burbujas en la escena.
            scale={6} // Escala general de las burbujas (10 para cubrir un área más amplia).
            size={8} // Tamaño base de cada burbuja.
            speed={0.5} // Velocidad de movimiento de las burbujas (0.5 para un movimiento suave).
            color="#00ffff" // Color de las burbujas (un azul brillante para simular energía).
            opacity={0.6} // Opacidad de las burbujas (0.6 para un efecto semitransparente).
        />

        <Suspense fallback={null}>
            <FurinaModel /> {/* Renderiza el modelo 3D de Furina dentro de un Suspense para manejar la carga asíncrona del modelo. */}
            <StageFloor /> {/* Agrega el suelo reflectante a la escena. */}
        </Suspense>
        {/* Overlay UI: selector rápido de personajes en la esquina superior izquierda */}
        <Html fullscreen>
            <div className="absolute top-5 left-5">
                <CharacterQuickSelect />
            </div>
        </Html>
        {/* Paneles hexagonales dispuestos en un círculo. */}
        {categories.map((category, index) => (
            <DynamicHexagon
                key={category}
                position={calculateCircularPosition(index, totalPanels, radius)}
                category={category}
            />
        ))}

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
