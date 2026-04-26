src/
├── assets/                 # Modelos 3D (.glb), texturas y sonidos de Fontaine.
├── components/
│   ├── 3d/                 # Todo lo relacionado con el espacio Three.js.
│   │   ├── canvas/         # El contenedor principal y configuración del motor.
│   │   ├── entities/       # Objetos con "vida" (Furina, los Prismas, efectos de agua).
│   │   ├── environment/    # Iluminación, niebla, fondo y ambientación.
│   │   ├── interface/      # Paneles 3D (prismas flotantes que renderizan contenido).
│   │   └── stage/          # Suelo, estructuras y el "escenario" físico.
│   ├── ui/                 # Componentes React DOM estándar (Capa 2D).
│   │   ├── hud/            # Elementos que flotan sobre el 3D (vida, stats rápidos).
│   │   ├── menu/           # Menús laterales o de configuración.
│   │   └── shared/         # Botones, tarjetas y elementos reutilizables de Tailwind.
├── hooks/                  # Lógica reactiva extraída para no ensuciar los componentes.
│   ├── 3d/                 # Hooks específicos de Three (controles, animaciones).
│   └── useTheorycraft.ts   # Hook para manejar los cálculos de daño.
├── layouts/                # Estructura general de la página (header, footer, etc).
├── logic/                  # Código puro (TypeScript) sin nada de UI.
│   ├── formulas/           # Matemáticas de Genshin (Daño, Reacciones, Furina Buffs).
│   ├── constants/          # Datos estáticos (Stats base, multiplicadores).
│   └── ai/                 # Configuración y prompts para Ollama.
├── store/                  # Estado global (Zustand).
│   └── useAppStore.ts      # Un solo lugar para saber qué está pasando en la web.
├── styles/                 # Configuraciones globales de CSS/Tailwind.
├── types/                  # Interfaces y tipos de TypeScript para todo el proyecto.
├── utils/                  # Funciones de ayuda (Trigonometría, formateo de números).
└── pages/                  # El punto de entrada de Astro.
    └── index.astro         # Renderiza el componente principal de React.
