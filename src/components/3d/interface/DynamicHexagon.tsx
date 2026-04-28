// Ruta del archivo dentro del proyecto
// src/components/3d/interface/DynamicHexagon.tsx

// Importamos los hooks básicos de React: useEffect, useMemo, useRef y useState.
import { useEffect, useMemo, useRef, useState } from 'react';
// Importamos useFrame de fiber para ejecutar código en el bucle de renderizado 3D (cada frame).
import { useFrame } from '@react-three/fiber';
// Importamos el componente Text de drei para facilitar la renderización de texto en 3D.
import { Text } from '@react-three/drei';
// Importamos el tipo Group de la librería Three.js para tipar nuestra referencia.
import type { Group } from 'three';
// Importamos funciones de nuestra lógica interna para calcular estadísticas de personajes.
import { calculateResolvedStats, createEmptyBonusBlock } from '../../../logic/formulas/statEngine.ts';
// Importamos las interfaces de TypeScript que definen cómo es la data de un personaje.
import type { CharacterData } from '../../../types/genshin.ts';
// Importamos el hook de Zustand para acceder al estado global de la aplicación.
import { useAppStore } from '../../../store/useAppStore';
// Importamos el hook de Zustand para acceder al estado específico del juego (party, personajes, etc).
import { useGenshinStore } from '../../../store/useGenshinStore';

// Definimos los tipos literales posibles para las categorías que puede mostrar el hexágono.
export type DynamicHexagonCategory = 'stats' | 'talents' | 'constellations' | 'passives';

// Este componente es el panel hexagonal dinámico que muestra información del personaje activo en la escena 3D.

// Interfaz que define las propiedades (props) que recibe el componente DynamicHexagon.
interface Props {
    // position es un arreglo de 3 números [x, y, z] que define dónde se ubica en la escena 3D.
    position: [number, number, number];
    // category indica qué tipo de información va a mostrar este panel específico.
    category: DynamicHexagonCategory;
}

// Interfaz para almacenar una "fotografía" (snapshot) del personaje activo actualmente.
interface ActiveMemberSnapshot {
    // UID único del miembro del equipo.
    uid: string;
    // Toda la información y estadísticas del personaje.
    character: CharacterData;
    // El nivel de constelación actual que tiene desbloqueado el jugador para este personaje.
    constellationLevel: number;
}

// Un diccionario (objeto) estático para mapear la categoría técnica a una etiqueta legible para el usuario.
const CATEGORY_LABELS: Record<DynamicHexagonCategory, string> = {
    // Si la categoría es stats, muestra 'STATS'
    stats: 'STATS',
    // Si la categoría es talents, muestra 'TALENTS'
    talents: 'TALENTS',
    // Si la categoría es constellations, muestra 'CONSTELLATIONS'
    constellations: 'CONSTELLATIONS',
    // Si la categoría es passives, muestra 'PASSIVES'
    passives: 'PASSIVES',
};

// Diccionario que asocia cada elemento del juego con su color representativo en formato hexadecimal.
const ELEMENT_COLORS: Record<string, string> = {
    // Verde turquesa para anemo
    anemo: '#64e6c6',
    // Azul claro para cryo
    cryo: '#7fd7ff',
    // Verde hoja para dendro
    dendro: '#8ce56f',
    // Morado para electro
    electro: '#bf8cff',
    // Amarillo/Dorado para geo
    geo: '#f4c56a',
    // Azul agua para hydro
    hydro: '#68bfff',
    // Naranja/Rojo para pyro
    pyro: '#ff8a5b',
    // Gris claro para daño físico
    physical: '#d4d4d8',
    // Cian brillante por defecto si no hay elemento
    none: '#00ffff',
};

// Constante que define el tiempo en milisegundos que duran las transiciones de aparición/desaparición.
const TRANSITION_MS = 200;

// Función de utilidad para formatear números, permitiendo definir cuántos decimales mostrar.
const formatNumber = (value: number, decimals = 0): string => {
    // Si el valor no es un número finito (ej. NaN o Infinity), retorna un string '0' por seguridad.
    if (!Number.isFinite(value)) return '0';
    // Convierte el número a string usando el formato estadounidense (comas para miles) con los decimales fijos.
    return value.toLocaleString('en-US', {
        // Mínimo de dígitos decimales a mostrar
        minimumFractionDigits: decimals,
        // Máximo de dígitos decimales a mostrar
        maximumFractionDigits: decimals,
    });
};

// Función de utilidad para convertir valores decimales (ej: 0.5) a porcentajes en string (ej: 50.0%).
const formatPercent = (value: number, decimals = 1): string => `${(value * 100).toFixed(decimals)}%`;

// Función para transformar claves de objetos en etiquetas bonitas (ej: "crit_rate" -> "Crit Rate").
const toPrettyLabel = (value: string): string =>
    // Primero toma el string (value)
    value
        // Reemplaza todos los guiones bajos y normales por espacios en blanco.
        .replace(/[_-]/g, ' ')
        // Pone en mayúscula la primera letra de cada palabra utilizando una expresión regular y un callback.
        .replace(/\b\w/g, (match) => match.toUpperCase());

// Función para obtener el color de un elemento; si falla o es nulo, devuelve el color por defecto (none).
const getElementColor = (element?: string | null): string => {
    // Si no se proporcionó elemento, devuelve el color mapeado para 'none'.
    if (!element) return ELEMENT_COLORS.none;
    // Devuelve el color mapeado convirtiendo el nombre a minúsculas, si no existe usa 'none'.
    return ELEMENT_COLORS[element.toLowerCase()] ?? ELEMENT_COLORS.none;
};

// Función que lee y extrae la bonificación de ascensión específica del personaje.
const readAscensionBonus = (character: CharacterData) => {
    // Inicializa un bloque de bonificaciones vacío, con todos los stats en 0.
    const bonus = createEmptyBonusBlock();
    // Obtiene en minúsculas qué estadística escala al ascender el personaje.
    const stat = (character.baseStats.ascensionStat || '').toLowerCase();
    // Obtiene el valor numérico de esa estadística de ascensión, por defecto 0.
    const value = character.baseStats.ascensionValue || 0;

    // Si la estadística contiene 'hp', se la suma a la bonificación de porcentaje de HP.
    if (stat.includes('hp')) bonus.hpPercent = value;
    // Si contiene 'atk', se la suma a la bonificación de porcentaje de ATK.
    else if (stat.includes('atk')) bonus.atkPercent = value;
    // Si contiene 'def', se la suma a la bonificación de porcentaje de DEF.
    else if (stat.includes('def')) bonus.defPercent = value;
    // Si contiene 'crit rate', se la suma a la Probabilidad Crítica.
    else if (stat.includes('crit rate')) bonus.critRate = value;
    // Si contiene 'crit dmg' o 'crit damage', se la suma al Daño Crítico.
    else if (stat.includes('crit dmg') || stat.includes('crit damage')) bonus.critDamage = value;
    // Si contiene 'energy recharge', se la suma a la Recarga de Energía.
    else if (stat.includes('energy recharge')) bonus.energyRecharge = value;
    // Si contiene 'elemental mastery', se la suma a la Maestría Elemental.
    else if (stat.includes('elemental mastery')) bonus.elementalMastery = value;
    // Si contiene 'healing bonus', se la suma al Bono de Curación.
    else if (stat.includes('healing bonus')) bonus.healingBonus = value;
    // Si contiene 'physical dmg', se la suma al Bono de Daño Físico.
    else if (stat.includes('physical dmg')) bonus.physicalDamageBonus = value;
    // Si contiene 'dmg bonus' o 'damage bonus' general, se la suma al Bono de Daño Elemental.
    else if (stat.includes('dmg bonus') || stat.includes('damage bonus')) bonus.damageBonus = value;

    // Devuelve el bloque de bonificación ya poblado con el stat de ascensión.
    return bonus;
};

// Función que calcula y resuelve las estadísticas finales a mostrar basándose en las bases y bonos.
const resolveCharacterStats = (character: CharacterData) => {
    // Llama al motor de stats con las bases de HP, ATK, DEF y el bono extraído de la ascensión.
    const resolved = calculateResolvedStats({
        // Extrae directamente las estadísticas base del personaje
        base: {
            // Puntos de vida base
            hp: character.baseStats.hp,
            // Ataque base
            atk: character.baseStats.atk,
            // Defensa base
            def: character.baseStats.def,
        },
        // Añade como bonificación las obtenidas por la ascensión del personaje
        bonus: readAscensionBonus(character),
    });

    // Retorna un arreglo estructurado con las stats listas para ser iteradas y renderizadas.
    return [
        // Fila 1: Total de HP, 0 decimales.
        { label: 'HP', value: resolved.totals.hp, decimals: 0 },
        // Fila 2: Total de ATK, 0 decimales.
        { label: 'ATK', value: resolved.totals.atk, decimals: 0 },
        // Fila 3: Total de DEF, 0 decimales.
        { label: 'DEF', value: resolved.totals.def, decimals: 0 },
        // Fila 4: La estadística de ascensión o 'Ascension' si no tiene, detectando si es porcentaje o plana.
        {
            // La etiqueta es el nombre original del stat de ascensión, o 'Ascension' por defecto
            label: character.baseStats.ascensionStat || 'Ascension',
            // El valor a mostrar de esa ascensión
            value: character.baseStats.ascensionValue || 0,
            // Unidades de decimales a mostrar (1 por defecto para esta línea)
            decimals: 1,
            // Booleano que evalúa si en el nombre existe alguna palabra que indique que esto es un porcentaje usando RegEx.
            isPercent: /%|rate|damage|bonus|heal/i.test(character.baseStats.ascensionStat || ''),
        },
    ];
};

// Hook personalizado para animar suavemente los números (tweening) en lugar de que salten de golpe.
const useTweenNumber = (target: number, durationMs = 220): number => {
    // Almacenamos el valor actual en un estado de React, que inicializa en el número objetivo.
    const [value, setValue] = useState(target);

    // Ejecutamos este efecto cada vez que el objetivo (target) o la duración cambian.
    useEffect(() => {
        // Identificador del RequestAnimationFrame para poder cancelarlo si se desmonta.
        let rafId = 0;
        // Almacena el tiempo exacto en el que comenzó la animación.
        let startTime: number | null = null;
        // Congela el valor actual desde el que vamos a empezar a hacer la transición.
        const startValue = value;

        // Función recursiva que actualiza el número en cada frame.
        const step = (time: number) => {
            // Si es el primer frame de esta animación, guarda el timestamp de inicio.
            if (startTime === null) {
                // Guarda el tiempo actual
                startTime = time;
            }

            // Calcula el progreso lineal (de 0 a 1) basándose en el tiempo transcurrido vs la duración total.
            const progress = Math.min(1, (time - startTime) / durationMs);
            // Aplica una fórmula de easing ease-out cúbico para que la animación frene suavemente al final.
            const eased = 1 - Math.pow(1 - progress, 3);
            // Actualiza el estado de React con el nuevo valor interpolado.
            setValue(startValue + (target - startValue) * eased);

            // Si el progreso no ha llegado a 1 (100%), programa el siguiente frame.
            if (progress < 1) {
                // Solicita el siguiente frame en la API del navegador
                rafId = window.requestAnimationFrame(step);
            }
        };

        // Inicia el bucle de animación.
        rafId = window.requestAnimationFrame(step);

        // Función de limpieza del useEffect: cancela el bucle si el componente se desmonta o cambia.
        return () => window.cancelAnimationFrame(rafId);
    }, [target, durationMs]); // Array de dependencias del useEffect.

    // El hook retorna el número interpolado para ser pintado.
    return value;
};

// Un alias semántico para useTweenNumber, usado para hacer un fade entre opacidades.
const useFadeNumber = (target: number, durationMs = TRANSITION_MS): number => useTweenNumber(target, durationMs);

// Exportación del componente funcional principal de React: DynamicHexagon
export const DynamicHexagon = ({ position, category }: Props) => {
    // Creamos una referencia inmutable a un grupo de Three.js para manipularlo (rotarlo, moverlo) en el loop del render.
    const groupRef = useRef<Group>(null!);

    // El estado visual del panel cambia en dos capas: el dato activo y el snapshot que mostramos.
    // Así evitamos flickering cuando la selección de personaje cambia desde el selector 2D.
    
    // Obtenemos la lista de personajes en el equipo usando el store de Zustand.
    const party = useGenshinStore((state) => state.party);
    // Obtenemos el ID único del personaje actualmente seleccionado desde el store.
    const activeCharacterUid = useGenshinStore((state) => state.activeCharacterUid);
    
    // Memorizamos el personaje activo actual buscando su UID dentro del array de la party.
    const activeMember = useMemo<ActiveMemberSnapshot | null>(
        // Busca el miembro. Si no lo encuentra, retorna null.
        () => party.find((member) => member.uid === activeCharacterUid) ?? null,
        // Solo vuelve a ejecutar esta búsqueda si cambia la party o el UID activo.
        [party, activeCharacterUid],
    );
    // Extrae la data base de genshin del personaje activo (si existe).
    const activeCharacterData = activeMember?.character ?? null;

    // Estado local para mantener visualmente el personaje anterior mientras ocurre la animación de desvanecimiento (Fade-out).
    const [displayedMember, setDisplayedMember] = useState<ActiveMemberSnapshot | null>(activeMember);
    // Estado que maneja la meta de opacidad (1 = visible, 0 = transparente).
    const [panelOpacityTarget, setPanelOpacityTarget] = useState(1);
    // Valor interpolado (animado) de la opacidad usando nuestro custom hook.
    const panelOpacity = useFadeNumber(panelOpacityTarget, TRANSITION_MS);

    // Obtiene qué categoría de panel está activa globalmente desde el AppStore.
    const activePanel = useAppStore((state) => state.activePanel);
    // Obtiene la función para actualizar qué panel está activo.
    const setActivePanel = useAppStore((state) => state.setActivePanel);
    // Booleano: evalúa si ESTE componente es el panel que está expandido/activo actualmente.
    const isActive = activePanel === category;
    // Estado local para saber si el puntero del mouse está flotando sobre este panel 3D.
    const [isHovered, setIsHovered] = useState(false);

    // Efecto para manejar la transición suave de datos entre el personaje anterior y el nuevo seleccionado.
    useEffect(() => {
        // Si no hay un miembro activo, oculta el panel mandando opacidad a 0.
        if (!activeMember) {
            // Target de opacidad a 0
            setPanelOpacityTarget(0);
            // Limpia el miembro en pantalla
            setDisplayedMember(null);
            // Sale del useEffect
            return;
        }

        // Si el miembro nuevo es exactamente igual al que ya estamos mostrando, asegúrate de que sea 100% visible.
        if (displayedMember?.uid === activeMember.uid) {
            // Fija el target de opacidad a 1
            setPanelOpacityTarget(1);
            // Sale del useEffect
            return;
        }

        // Si es un miembro distinto, empieza por desvanecer el panel actual mandando la opacidad a 0.
        setPanelOpacityTarget(0);

        // Programa un temporizador que espera a que termine de desvanecerse (TRANSITION_MS).
        const timer = window.setTimeout(() => {
            // Una vez oculto, cambia los datos al nuevo personaje seleccionado.
            setDisplayedMember(activeMember);
            // Inmediatamente después, manda la orden de que vuelva a aparecer (opacidad a 1).
            setPanelOpacityTarget(1);
        }, TRANSITION_MS);

        // Limpia el temporizador si el componente se desmonta o cambia la selección rápidamente, para evitar memory leaks.
        return () => window.clearTimeout(timer);
    }, [activeMember, displayedMember?.uid]); // Este efecto reacciona al nuevo miembro y al UID del que se está mostrando.

    // Deriva el personaje que se debe dibujar ahora (el snapshot de la animación, o si no hay, el activo en memoria pura).
    const visibleCharacter = displayedMember?.character ?? activeCharacterData;
    // Obtiene el código HEX de color acorde al elemento del personaje visible.
    const elementColor = getElementColor(visibleCharacter?.element);
    // El color de resalte: será blanco brillante si el panel está bajo el mouse o si es el activo, si no, usa el color del elemento.
    const accentColor = isHovered || isActive ? '#ffffff' : elementColor;

    // Calcula de forma memorizada las estadísticas listas para renderizar del personaje que se está mostrando.
    const resolvedStats = useMemo(() => {
        // Si no hay personaje visible, devuelve nulo para no procesar basura.
        if (!visibleCharacter) return null;
        // Si lo hay, corre la función resolveCharacterStats y almacena la lista de filas final.
        return resolveCharacterStats(visibleCharacter);
    }, [visibleCharacter]); // Solo recalcula si el personaje visible cambia.

    // Un objeto donde cada valor numérico pasa por el hook useFadeNumber para crear una transición de conteo tipo ruleta.
    const animatedStats = {
        // Anima los puntos de vida
        hp: useFadeNumber(resolvedStats?.[0]?.value ?? 0),
        // Anima el poder de ataque
        atk: useFadeNumber(resolvedStats?.[1]?.value ?? 0),
        // Anima la defensa
        def: useFadeNumber(resolvedStats?.[2]?.value ?? 0),
        // Anima la estadística especial de ascensión
        ascension: useFadeNumber(resolvedStats?.[3]?.value ?? 0),
    };

    // Este hook se ejecuta 60 (o más) veces por segundo para realizar lógicas de animación procedural por fotograma.
    useFrame((state) => {
        // Chequeo de seguridad: si el grupo de three.js no ha montado todavía, saltarse el frame.
        if (!groupRef.current) return;

        // Hace que todo el panel rote físicamente en el espacio 3D para mirar siempre hacia donde esté la cámara.
        groupRef.current.lookAt(state.camera.position);

        // Define una velocidad de flotación. Si el panel está activo, flota más lento. Si no, flota más rápido.
        const floatSpeed = isActive ? 0.02 : 0.1;
        // Aplica un movimiento sinusoidal en el eje Y basado en el tiempo que lleva corriendo la app, creando el efecto "flotar".
        groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime + position[0]) * floatSpeed;
    });

    // Función interna encargada de dibujar los títulos que van en la parte de arriba del panel.
    const renderHeader = () => (
        // Usamos un Fragment (<>) para envolver múltiples nodos de texto sin añadir contenedores extra.
        <>
            {/* Texto principal (Nombre del personaje o categoría si no hay datos) */}
            <Text
                // Lo posicionamos arriba en Y: 1.52
                position={[0, 1.52, 0]}
                // Tamaño de la fuente
                fontSize={0.3}
                // Color derivado (Blanco o el del elemento)
                color={accentColor}
                // Vinculamos la opacidad de las letras a la opacidad maestra para que todo se desvanezca al mismo tiempo
                fillOpacity={panelOpacity}
                // Centrado en el eje X
                anchorX="center"
                // Centrado en el eje Y
                anchorY="middle"
            >
                {/* Imprime el nombre del personaje. Si es nulo, usa el fallback del CATEGORY_LABELS */}
                {visibleCharacter?.name ?? CATEGORY_LABELS[category]}
            </Text>

            {/* Subtítulo (El elemento del personaje) */}
            <Text
                // Justo debajo del título, Y: 1.22
                position={[0, 1.22, 0]}
                // Texto más pequeño
                fontSize={0.14}
                // Este siempre lleva el color del elemento puro
                color={elementColor}
                // Vinculamos opacidad
                fillOpacity={panelOpacity}
                // Centrado X
                anchorX="center"
                // Centrado Y
                anchorY="middle"
            >
                {/* Imprime el nombre del elemento en MAYÚSCULA, o un texto de espera si no hay datos */}
                {visibleCharacter?.element?.toUpperCase() ?? 'WAITING FOR DATA'}
            </Text>
        </>
    );

    // Función interna encargada de dibujar la lista de estadísticas matemáticas si la categoría es 'stats'.
    const renderStats = () => {
        // Si no hay resolvedStats procesados, no dibuja nada.
        if (!resolvedStats) {
            // Retorna nulo impidiendo renderizar un bloque vacío.
            return null;
        }

        // Estructuramos en un array plano las 4 filas que vamos a dibujar, leyendo los números ya animados.
        const rows = [
            // Fila de HP
            { label: 'HP', value: animatedStats.hp, decimals: 0, suffix: '' },
            // Fila de Ataque
            { label: 'ATK', value: animatedStats.atk, decimals: 0, suffix: '' },
            // Fila de Defensa
            { label: 'DEF', value: animatedStats.def, decimals: 0, suffix: '' },
            // Fila Dinámica de Ascensión
            {
                // Toma la etiqueta de ascensión resuelta (Ej: "Crit Rate")
                label: resolvedStats[3].label,
                // Toma el número ya animado por el hook
                value: animatedStats.ascension,
                // Decide si usar decimales revisando el flag booleano
                decimals: resolvedStats[3].isPercent ? 1 : 0,
                // Si era porcentaje le pega un símbolo '%', de lo contrario no le añade sufijo
                suffix: resolvedStats[3].isPercent ? '%' : '',
            },
        ];

        return (
            // Agrupador base para la sección de Stats, lo subimos un poco (Y: 0.55).
            <group position={[0, 0.55, 0]}>
                {/* Iteramos sobre el arreglo rows usando map para pintar una fila por estadística */}
                {rows.map((row, index) => (
                    // Cada fila se mueve más hacia abajo basado en su índice matemático (index * 0.33)
                    <group key={row.label} position={[0, 0.46 - index * 0.33, 0]}>
                        {/* El título de la fila (Ej: "HP"), anclado a la izquierda del hexágono */}
                        <Text
                            // X es negativo para estar a la izquierda (-0.88)
                            position={[-0.88, 0, 0]}
                            // Tamaño
                            fontSize={0.13}
                            // Color azul claro constante
                            color="#b7f8ff"
                            // Opacidad enlazada
                            fillOpacity={panelOpacity}
                            // Punto de anclaje a la izquierda, por lo que el texto crecerá hacia la derecha
                            anchorX="left"
                            // Centro vertical
                            anchorY="middle"
                        >
                            {/* Pinta la palabra (Ej: "HP") */}
                            {row.label}
                        </Text>
                        {/* El número de la fila, anclado a la derecha del hexágono */}
                        <Text
                            // X positivo para la derecha (0.9)
                            position={[0.9, 0, 0]}
                            // Tamaño un poco más grande para los números
                            fontSize={0.16}
                            // Color blanco brillante constante
                            color="#ffffff"
                            // Opacidad enlazada
                            fillOpacity={panelOpacity}
                            // Punto de anclaje a la derecha, creciendo hacia la izquierda
                            anchorX="right"
                            // Centro vertical
                            anchorY="middle"
                        >
                            {/* Pinta el número formateado junto con su sufijo, si aplica */}
                            {`${formatNumber(row.value, row.decimals)}${row.suffix}`}
                        </Text>
                    </group>
                ))}
            </group>
        );
    };

    // Función interna encargada de dibujar la lista de habilidades (Talentos) si la categoría es 'talents'.
    const renderTalents = () => {
        // Verificación de seguridad: si no hay lista de talentos, no pintes nada.
        if (!visibleCharacter?.talents) return null;

        // Convierte el objeto de talentos en un arreglo iterativo de pares [llave, valor] forzando el tipado.
        const groups = Object.entries(visibleCharacter.talents) as Array<[
            // La llave es el tipo de talento
            'normal' | 'skill' | 'burst',
            // El valor es un diccionario con las diferentes fases y multiplicadores de ese ataque
            Record<string, { multiplier?: number; scalingStat?: string; flatValue?: number }>,
        ]>;

        return (
            // Grupo contenedor para los talentos.
            <group position={[0, 0.62, 0]}>
                {/* Itera sobre los grupos (Ataque Normal, Habilidad Elemental, Definitiva) */}
                {groups.map(([groupName, entries], groupIndex) => (
                    // Grupo para cada talento principal, escalonado en el eje Y.
                    <group key={groupName} position={[0, 0.06 - groupIndex * 0.68, 0]}>
                        {/* Título de la sección del Talento (Ej: Normal Attack) */}
                        <Text
                            // Posición en la parte superior izquierda del bloque
                            position={[-0.92, 0.22, 0]}
                            // Tamaño
                            fontSize={0.14}
                            // Un color amarillo muy claro
                            color="#fef3c7"
                            // Opacidad
                            fillOpacity={panelOpacity}
                            // Anclado a la izquierda
                            anchorX="left"
                            // Centrado en Y
                            anchorY="middle"
                        >
                            {/* Convertimos la llave cruda a un título legible */}
                            {toPrettyLabel(groupName)}
                        </Text>

                        {/* Dentro de ese grupo, mapeamos todos sus sub-efectos/hits/multiplicadores */}
                        {Object.entries(entries).map(([key, talent], talentIndex) => {
                            // Extrae el porcentaje de multiplicador. Por defecto 0.
                            const multiplier = talent.multiplier ?? 0;
                            // Extrae el número plano añadido (si es que existe)
                            const flatValue = talent.flatValue;

                            return (
                                // Renderiza la fila de este hit en particular, espaciada hacia abajo.
                                <group key={key} position={[0, -0.02 - talentIndex * 0.22, 0]}>
                                    {/* Título del sub-hit (Ej: "1-Hit DMG") */}
                                    <Text
                                        // Pegado a la izquierda
                                        position={[-0.88, 0, 0]}
                                        // Texto pequeño
                                        fontSize={0.09}
                                        // Azul muy pálido
                                        color="#dbeafe"
                                        // Opacidad vinculada
                                        fillOpacity={panelOpacity}
                                        // Anclaje a la izquierda
                                        anchorX="left"
                                        // Anclaje central vertical
                                        anchorY="middle"
                                    >
                                        {/* Título formateado */}
                                        {toPrettyLabel(key)}
                                    </Text>

                                    {/* Valor de daño o multiplicador en el extremo derecho */}
                                    <Text
                                        // Pegado a la derecha
                                        position={[0.9, 0, 0]}
                                        // Tamaño un poco más grande
                                        fontSize={0.1}
                                        // Blanco
                                        color="#ffffff"
                                        // Opacidad vinculada
                                        fillOpacity={panelOpacity}
                                        // Anclaje a la derecha
                                        anchorX="right"
                                        // Anclaje central vertical
                                        anchorY="middle"
                                    >
                                        {/* Renderizado condicional: Si hay un flatValue, pinta "Porcentaje + Plano", de lo contrario solo pinta el "Porcentaje" */}
                                        {flatValue !== undefined
                                            ? `${formatPercent(multiplier)} + ${formatNumber(flatValue, 0)}`
                                            : formatPercent(multiplier)}
                                    </Text>
                                </group>
                            );
                        })}
                    </group>
                ))}
            </group>
        );
    };

    // Función interna para dibujar las estrellas (Constelaciones) del personaje si la categoría es 'constellations'.
    const renderConstellations = () => {
        // Verifica que exista el arreglo de constelaciones y tenga datos.
        if (!visibleCharacter?.constellations?.length) return null;

        // Lee qué nivel de constelación tiene actualmente seleccionado este miembro, o por defecto 0.
        const selectedLevel = displayedMember?.constellationLevel ?? 0;

        return (
            // Grupo base de la lista de constelaciones
            <group position={[0, 0.58, 0]}>
                {/* Itera por cada una de las constelaciones en la información del personaje */}
                {visibleCharacter.constellations.map((constellation, index) => {
                    // Lógica booleana: si el nivel que pide esta constelación es menor o igual al que tengo seleccionado, está desbloqueada.
                    const unlocked = constellation.level <= selectedLevel;
                    // Si está desbloqueada, colorea el texto con el color del elemento. Si no, le pone un gris apagado.
                    const glowColor = unlocked ? elementColor : '#374151';

                    return (
                        // Fila para esta constelación particular
                        <group key={`${constellation.level}-${constellation.name}`} position={[0, 0.34 - index * 0.24, 0]}>
                            {/* Nombre de la constelación */}
                            <Text
                                // Pegado a la izquierda
                                position={[-0.92, 0, 0]}
                                // Tamaño
                                fontSize={0.095}
                                // Aquí se aplica el color lógico calculado antes (Brillante si lo tiene, gris si no)
                                color={glowColor}
                                // Opacidad
                                fillOpacity={panelOpacity}
                                // Ancla Izquierda
                                anchorX="left"
                                // Ancla Medio
                                anchorY="middle"
                            >
                                {/* Pinta el número seguido del nombre. Ej: "1. Ominous Rainfall" */}
                                {`${constellation.level}. ${constellation.name}`}
                            </Text>
                            {/* Etiqueta indicadora a la derecha de si está activa o bloqueada */}
                            <Text
                                // Pegado a la derecha
                                position={[0.88, 0, 0]}
                                // Más pequeña
                                fontSize={0.08}
                                // Azul clarito para activa, o gris medio para bloqueada
                                color={unlocked ? '#dbeafe' : '#6b7280'}
                                // Opacidad
                                fillOpacity={panelOpacity}
                                // Ancla Derecha
                                anchorX="right"
                                // Ancla Medio
                                anchorY="middle"
                            >
                                {/* Imprime el texto de estado */}
                                {unlocked ? 'ACTIVE' : 'LOCKED'}
                            </Text>
                        </group>
                    );
                })}
            </group>
        );
    };

    // Función interna para renderizar los pasivos de combate/exploración si la categoría es 'passives'.
    const renderPassives = () => {
        // Valida que existan pasivos para iterar
        if (!visibleCharacter?.passives?.length) return null;

        return (
            // Contenedor principal de la lista
            <group position={[0, 0.58, 0]}>
                {/* Mapea la lista de habilidades pasivas */}
                {visibleCharacter.passives.map((passive, index) => (
                    // Grupo por cada pasiva, separadas por mayor espacio porque los textos de pasivas son largos
                    <group key={`${passive.name}-${index}`} position={[0, 0.34 - index * 0.24, 0]}>
                        {/* Título de la pasiva */}
                        <Text
                            // Parte de arriba de esta celda, alineado a la izquierda
                            position={[-0.92, 0.06, 0]}
                            // Tamaño del titulo
                            fontSize={0.1}
                            // Blanco
                            color="#ffffff"
                            // Opacidad maestra
                            fillOpacity={panelOpacity}
                            // Izquierda
                            anchorX="left"
                            // Medio
                            anchorY="middle"
                        >
                            {/* Nombre del pasivo */}
                            {passive.name}
                        </Text>
                        {/* Descripción extendida del pasivo */}
                        <Text
                            // Parte de abajo de esta celda, alineado a la izquierda
                            position={[-0.92, -0.07, 0]}
                            // Letra más pequeña para que quepa todo el párrafo
                            fontSize={0.07}
                            // Color Cyan pálido
                            color="#a5f3fc"
                            // Opacidad maestra
                            fillOpacity={panelOpacity}
                            // Izquierda
                            anchorX="left"
                            // Medio
                            anchorY="middle"
                            // Fuerza a que si el texto es más largo que 1.85 unidades 3D, haga un salto de línea (word wrap)
                            maxWidth={1.85}
                        >
                            {/* Contenido descriptivo del pasivo */}
                            {passive.description}
                        </Text>
                    </group>
                ))}
            </group>
        );
    };

    // Aquí arranca el bloque que renderiza realmente los elementos 3D dentro del componente de React
    return (
        // El group principal actúa como un contenedor para el panel entero. Usa la referencia y la posición que llegan por Props.
        <group ref={groupRef} position={position}>
            {/* Este mesh es el objeto físico e interactivo 3D del hexágono */}
            <mesh
                // Evento de Three Fiber: cuando el mouse entra al hexágono, activa el hover.
                onPointerOver={() => setIsHovered(true)}
                // Evento: cuando el mouse sale, apaga el hover.
                onPointerOut={() => setIsHovered(false)}
                // Evento: al hacer clic, si ya estaba activo lo cierra (pasa null), si no, activa este panel.
                onClick={() => setActivePanel(isActive ? null : category)}
            >
                {/* Geometría 3D: Cilindro chato. Los argumentos son (radioSup, radioInf, altura, númeroDeCaras). 6 caras = Hexágono */}
                <cylinderGeometry args={[1, 1, 0.05, 6]} />
                {/* Material que reacciona a la luz y reflejos para darle un toque metálico/futurista */}
                <meshStandardMaterial
                    // Color base teñido del elemento
                    color={elementColor}
                    // Color emisivo (Luz que él mismo desprende) basado en si está activo o en hover
                    emissive={accentColor}
                    // Intensidad de la luz que desprende: más fuerte si interactúan con él
                    emissiveIntensity={isHovered || isActive ? 0.9 : 0.35}
                    // Activa el canal alfa (transparencia) en Three.js para este material
                    transparent
                    // Calcula la opacidad general mezclando un mínimo y un multiplicador según si está activo o no.
                    opacity={Math.max(0.18, panelOpacity * (isActive ? 0.62 : 0.42))}
                    // Nivel de rugosidad: 0 es espejo, 1 es arcilla. Al ser bajo, es algo brillante.
                    roughness={0.18}
                    // Nivel de metalicidad: 1 lo hace comportarse reflectivo como un metal.
                    metalness={0.9}
                />
            </mesh>

            {/* Luz local pegada a la cara frontal del hexágono para iluminar el texto 3D e iluminar los bordes */}
            <pointLight 
                // Colocada justo en el centro pero sacada hacia afuera (Z = 0.35)
                position={[0, 0, 0.35]} 
                // Misma luz que el color del elemento
                color={elementColor} 
                // Su intensidad depende de la opacidad global y de si el panel es el seleccionado
                intensity={panelOpacity * (isActive ? 1.25 : 0.7)} 
                // A qué distancia decae esta luz
                distance={6} 
            />

            {/* Llama a la función encargada de pintar Título y Subtítulo. Esta siempre se renderiza */}
            {renderHeader()}

            {/* Renderizado Condicional: Si mi categoría actual por prop es 'stats', ejecuta e incrusta la función de renderizado de stats */}
            {category === 'stats' && renderStats()}
            {/* Si es 'talents', pinta los talentos */}
            {category === 'talents' && renderTalents()}
            {/* Si es 'constellations', pinta las constelaciones */}
            {category === 'constellations' && renderConstellations()}
            {/* Si es 'passives', pinta las pasivas */}
            {category === 'passives' && renderPassives()}

            {/* Mensaje comodín si no hay absolutamente ningún personaje válido ni en activo ni en snapshot */}
            {!visibleCharacter && (
                <Text
                    // Centrado justo en la mitad
                    position={[0, -0.05, 0]}
                    // Tamaño mediano
                    fontSize={0.12}
                    // Color grisáceo/azulado
                    color="#94a3b8"
                    // Opacidad global
                    fillOpacity={panelOpacity}
                    // Anclaje centralizado en X
                    anchorX="center"
                    // Anclaje centralizado en Y
                    anchorY="middle"
                >
                    {/* Instrucción visual para el usuario */}
                    Add a character to unlock the HUD
                </Text>
            )}
        </group>
    );
};