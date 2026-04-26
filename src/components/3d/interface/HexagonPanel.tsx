// src/components/3d/interface/HexagonPanel.tsx
import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Text } from '@react-three/drei';
import { useAppStore } from '../../../store/useAppStore';


// Importamos la interfaz para un panel hexagonal.
interface Props {
    position: [number, number, number];
    title: string;
}

// Componente que representa un panel hexagonal en la escena 3D.
export const HexagonPanel = ({ position, title }: Props) => {
    const groupRef = useRef<Group>(null!);

    // Estado local: El raton esta encima de este prisma? (Para efecto hover)
    const [isHovered, setIsHovered] = useState(false);

    // Estado global: Cual es el panel activo? (Para mostrar su contenido)
    const activePanel = useAppStore((state) => state.activePanel);
    const setActivePanel = useAppStore((state) => state.setActivePanel);

    // Este panel es el que el usuario selecciono? (Para mostrar su contenido)
    const isActive = activePanel === title;

    // useFrame se ejecuta en cada frame de la animación, permitiendo actualizar la posición o rotación del panel.
    useFrame((state) => {
        if (!groupRef.current) return;

        groupRef.current.lookAt(state.camera.position); // Hace que el panel siempre mire hacia la cámara.

        const floatSpeed = isActive ? 0.02 : 0.1; // Si el panel está activo, flota más lentamente para un efecto más suave.
        groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime + position[0]) * floatSpeed; // Agrega un movimiento oscilante en el eje Y para darle vida al panel.
    });

    return (
        <group ref={groupRef} position={position}>
            {/* El Prisma Hexagonal */}
            <mesh
            // Eventos de raton Directamente en el objeto 3D!
            onPointerOver={() => setIsHovered(true)} // Cuando el raton entra en el panel, activamos el estado de hover.
            onPointerOut={() => setIsHovered(false)} // Cuando el raton sale del panel, desactivamos el estado de hover.
            onClick={() => setActivePanel(isActive ? null : title)} // Al hacer click, alternamos entre activar o desactivar este panel.
            >

                {/* radiusTop, radiusBottom, height, radialSegments (6 = hexagono!) */}
                <cylinderGeometry args={[1, 1, 0.05, 6]} />

                {/* Material semitransparente estilo "holograma de agua" */}
                <meshPhysicalMaterial
                    color={isActive ? "#ffffff" : "#00ffff"} // El color del panel cambia si está activo o no.
                    transparent
                    emissive={isHovered ? "#00ffff" : "#0088ff"} // El color de emisión también cambia para dar un efecto de brillo al pasar el raton.
                    emissiveIntensity={isHovered ? 1 : 0.5}
                    opacity={isActive ? 0.5 : 0.3}
                    roughness={0.1}
                    metalness={0.8}
                    
                />
            </mesh>

            {/* El Texto flotante encima del Panel */}
            <Text
                position={[0, 1.5, 0]}
                fontSize={0.3}
                color={isActive ? "#ffffff" : "#00ffff"}
                anchorX="center"
                anchorY="middle"
            >
                {title}
            </Text>
        </group>
    );
};