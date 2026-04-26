// src/store/UseAppStore.ts
import { create } from 'zustand';


// Definimos la interfaz para el estado de la aplicación.
interface AppState {
    activePanel: string | null; // ID del panel actualmente activo, o null si no hay ninguno.
    setActivePanel: (panel: string | null) => void; // Función para actualizar el panel activo.
}

// Creamos el "Apuntador" de Zustand para manejar el estado global de la aplicación.
// 'create' genera un hook de React que podemos usar en cualquier parte de nuestra aplicación para acceder o modificar el estado.
export const useAppStore = create<AppState>((set) => ({
    activePanel: null,                                      // Valor inicial del panel activo, que es null (ningún panel activo).
    setActivePanel: (panel) => set({ activePanel: panel }), // Actualiza el estado de 'activePanel' con el nuevo valor proporcionado.
}));



