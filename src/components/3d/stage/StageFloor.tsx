// src/components/3d/stage/StageFloor.tsx
import { MeshReflectorMaterial } from '@react-three/drei';

export const StageFloor = () => {
  return (
    // Rotamos el plano -90 grados (Math.PI / -2) para que quede plano como un suelo
    // Lo bajamos un milímetro (y: -0.01) para evitar que los zapatos corten con el plano
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
      {/* Un plano enorme para que el horizonte no se corte pronto */}
      <planeGeometry args={[50, 50]} />
      
      {/* El Material Mágico que duplica la cámara para crear reflejos reales */}
      <MeshReflectorMaterial
        blur={[300, 100]} // Efecto de desenfoque direccional (como agua movida)
        resolution={1024} // Calidad del reflejo (1024 es un buen balance para tu RTX 5050)
        mixBlur={1}  // Qué tan borroso es el reflejo (1 para un efecto de agua más realista)
        mixStrength={80} // Qué tan fuerte es el reflejo frente al color base
        roughness={1} // Rugosidad del material (1 para un reflejo más difuso, como el agua)
        depthScale={1.2} // Escala de profundidad para el efecto de reflejo basado en la geometría (1.2 para un efecto más pronunciado)
        minDepthThreshold={0.4} // Distancia mínima para que el reflejo se vea (0.4 para evitar reflejos en objetos muy cercanos)
        maxDepthThreshold={1.4} // Distancia máxima para que el reflejo se vea (1.4 para mantener reflejos en objetos a distancia)
        color="#020617" // Un negro/azul muy profundo para simular el abismo de Fontaine
        metalness={0.5} // Metalicidad del material (0.5 para un efecto de metal)
        mirror={1} // Espejo perfecto
      />
    </mesh>
  );
};