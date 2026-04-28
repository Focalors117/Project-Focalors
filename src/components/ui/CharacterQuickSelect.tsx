import React from "react";
import { useGenshinStore } from "../../store/useGenshinStore";

// Lista simple de selección rápida de personajes usando Tailwind.
export const CharacterQuickSelect: React.FC = () => {
  const party = useGenshinStore((s) => s.party);
  const activeUid = useGenshinStore((s) => s.activeCharacterUid);
  const setActive = useGenshinStore((s) => s.setActiveCharacter);

  return (
    <div className="w-64 bg-slate-800/80 p-2 rounded-lg shadow-md text-white">
      <h3 className="text-sm font-semibold mb-2">Party</h3>
      <ul className="space-y-1">
        {party.length === 0 && (
          <li className="text-xs text-slate-300">No hay miembros en el party</li>
        )}

        {party.map((m) => (
          <li
            key={m.uid}
            className={`flex items-center justify-between p-2 rounded hover:bg-slate-700 cursor-pointer transition-colors ${
              m.uid === activeUid ? "bg-slate-700 ring-2 ring-yellow-400" : ""
            }`}
            onClick={() => setActive(m.uid)}
          >
            <div className="text-sm">{m.character.name}</div>
            <div className="text-xs text-slate-300">{m.character.element}</div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default CharacterQuickSelect;
