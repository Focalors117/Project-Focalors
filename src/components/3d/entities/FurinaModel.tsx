// src/components/3d/entities/FurinaModel.tsx
import { useRef, useEffect, useState } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRM } from '@pixiv/three-vrm';
import { VRMAnimationLoaderPlugin, VRMAnimation, createVRMAnimationClip } from '@pixiv/three-vrm-animation';
import * as THREE from 'three';


export const FurinaModel = () => {
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  
  // 1. Cargamos el modelo usando GLTFLoader pero con el Plugin de VRM y VRMAnimation para que pueda entender los archivos .vrm y sus animaciones.
  // Asegúrate de poner tu archivo .vrm en /public/models/furina.vrm
  const gltf = useLoader(GLTFLoader, '/models/furina.vrm', (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  });

  // Cargamos la animación de pose (si tienes una animación específica para la pose de Furina, ponla en /public/animations/model-pose.vrma)
  // En el futuro esto podria venir de Zustand Store para cambiar entre animaciones segun el panel activo.
const vrma = useLoader(GLTFLoader, '/animations/show-full-body.vrma', (loader) => {
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  });

  // Extraemos la instancia de VRM del resultado del loader y la animación del VRMA para usarla en el ciclo de vida del componente.
  const vrm: VRM = gltf.userData.vrm;
  const vrmAnim: VRMAnimation = vrma.userData.vrmAnimations[0]; // Asumimos que el VRMA tiene una sola animación

  // Inicializamos
  useEffect(() => {
    if (vrm && vrmAnim) {
      // Configuramos el mixer de animación para reproducir la animación de pose.
      mixerRef.current = new THREE.AnimationMixer(vrm.scene);
      // Creamos una acción de animación a partir del clip generado por el VRMAnimation y la reproducimos.
      const clip = createVRMAnimationClip(vrmAnim, vrm);
      const action = mixerRef.current.clipAction(clip);

      // Configuramos la acción para que se mantenga en la última pose (no se reinicie) y la reproducimos.
      action.play();

      vrm.scene.rotation.y = Math.PI;

    }
  }, [vrm, vrmAnim]); // Solo se ejecuta cuando el VRM y la animación están cargados.

  // 2. El ciclo de vida de la animación
  useFrame((state, delta) => {
    if (vrm) {
    
        mixerRef.current?.update(delta); // Actualizamos el mixer para que la animación avance con el tiempo.
        vrm.update(delta); // Actualizamos el VRM para que aplique los cambios de animación a los huesos y expresiones.
        vrm.lookAt?.lookAt(state.camera.position); // Hacemos que el modelo mire hacia la cámara (billboarding)
      
// 3. Respiración Orgánica (Trigonometría aplicada)
      // Usamos una función seno para mover el hueso del pecho suavemente.
      const time = state.clock.elapsedTime;
      const breathing = Math.sin(time * 1.5) * 0.015;
      vrm.humanoid?.getRawBoneNode('chest')?.rotation.set(breathing, 0, 0);

     // 4. Lógica de Parpadeo (Procedural Natural)
        const blinkInterval = 4.0; // Parpadea cada 4 segundos
        const t = time % blinkInterval; // El tiempo actual dentro de ese ciclo de 4s

        let blinkStrength = 0;

        // Tiempos biológicos (en segundos)
        const closeTime = 0.08;  // Tarda 80ms en cerrar
        const holdTime = 0.02;   // Lo mantiene cerrado 20ms
        const openTime = 0.15;   // Tarda 150ms en abrir

            if (t < closeTime) {
         // Fase 1: Cerrando (Sube de 0 a 1)
                blinkStrength = t / closeTime;
            } else if (t < closeTime + holdTime) {
            // Fase 2: Totalmente cerrado
                blinkStrength = 1.0;
            } else if (t < closeTime + holdTime + openTime) {
            // Fase 3: Abriendo (Baja de 1 a 0 más suavemente)
                const openProgress = t - (closeTime + holdTime);
                    blinkStrength = 1.0 - (openProgress / openTime);
                } else {
                // Fase 4: Ojo abierto
                     blinkStrength = 0.0;
            }

// Opcional: Aplicar "Smoothstep" para que los arranques y frenos sean aún más orgánicos
// Esto elimina el inicio/fin brusco de la interpolación lineal
blinkStrength = blinkStrength * blinkStrength * (3 - 2 * blinkStrength);

vrm.expressionManager?.setValue('blink', blinkStrength);
    }
  });

  // Renderizamos la escena del VRM dentro de un grupo para tener control total
  return <primitive object={vrm.scene} ref={groupRef} />;
};