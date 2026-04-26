import { Canvas } from '@react-three/fiber';
import { Experience } from './Experience';

export const AppCanvas = () => {
    return (
        <div className="h-screen w-full bg-slate-950">
            <Canvas

                shadows // Habilita las sombras en la escena.

                dpr={[1,2]} // Configura la relación de píxeles para mejorar la calidad visual en pantallas de alta resolución. El valor [1, 2] indica que se utilizará una relación de píxeles de 1 para pantallas estándar y 2 para pantallas de alta resolución (como Retina).

                // Configura la cámara con una posición inicial y un campo de visión.
                camera={{
                    position: [2, 2, 5], // Posición inicial de la cámara en el espacio tridimensional, representada por las coordenadas [x, y, z].
                    fov: 45, // Campo de visión (field of view) de la cámara, que determina el ángulo de visión vertical en grados.
                    near: 0.1, // Distancia mínima a la que la cámara puede ver objetos en la escena. Los objetos más cercanos a esta distancia no se renderizarán.
                    far: 200, // Distancia máxima a la que la cámara puede ver objetos en la escena. Los objetos más lejanos a esta distancia no se renderizarán.
                    }} 

                gl={{
                    antialias: true, // Habilita el suavizado de bordes (antialiasing) para mejorar la calidad visual de la escena.
                    powerPreference: "high-performance" // Indica que se prefiere un rendimiento alto para la renderización, lo que puede mejorar la calidad visual en dispositivos compatibles.
                }}
            >
                <Experience />
            </Canvas>
        </div>
    );
};