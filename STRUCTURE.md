# Project Structure

Esta jerarquía separa datos crudos, datos normalizados, lógica de cálculo y UI para que el motor de teoría sea reutilizable y no dependa de un personaje concreto.

## Árbol propuesto

- `src/data/`
  - `characters/<element>/<character>.ts`: fichas normalizadas por personaje, una por archivo.
  - `weapons/<type>/<weapon>.ts`: fichas normalizadas por arma.
  - `mechanics/<topic>.ts`: reglas globales como daño, reacciones, frames o ICD.
  - `templates/character.template.json`: plantilla de integración para crear un personaje nuevo sin reescribir el esquema.
  - `templates/weapon.template.json`: plantilla equivalente para armas.
  - `generated/`: salida producida por scripts de extracción o normalización.
- `src/database/library.keqingmains.com/`
  - Archivo fuente del scraping KQM, mantenido como trazabilidad histórica y como input de los parsers.
  - `KQM-WIKI-INDEX.md`: índice curado de la wiki relevante para teoría, cálculo y simulación.
  - `LIBRARYKEQINGMAINS-MAP.md`: volcado bruto de URLs; se conserva como referencia técnica, pero el índice curado es la vista preferida.
  - La wiki relevante se prioriza por `characters/`, `combat-mechanics/` y `enemy-data/`.
  - Se excluyen explícitamente `tcg/`, `newsletter/`, `search` y assets rotos de la vista curada.
- `src/types/`
  - `genshin.ts`: contrato universal de combate, stats, daño, reacciones y plantillas de personaje.
  - `kqm.ts`: contrato normalizado para lo que se extrae desde KQM.
- `src/logic/formulas/`
  - `statEngine.ts`: resuelve base stats, bonos y conversiones dinámicas.
  - `damageEngine.ts`: calcula daño directo usando stats ya resueltos.
  - `reactionEngine.ts`: calcula multiplicadores y daño separado de reacciones.
  - `statCalc.ts`: puente de compatibilidad con el flujo antiguo.

## Criterios de normalización

- Las estadísticas base se guardan como valores numéricos puros por ascensión y nivel.
- Las tablas de ataques se separan por sección para que frames, MV y notas no se mezclen.
- Los ICD y la generación de partículas se guardan como datos discretos porque afectan simulación y rotación.
- Las pasivas y constelaciones se serializan como bloques narrativos con notas mecánicas.

## Flujo de datos recomendado

1. Leer los markdown de KQM desde `src/database/library.keqingmains.com/`.
2. Parsear cada documento a `KqmCharacterDocument` o `KqmWeaponDocument`.
3. Serializar el resultado en `src/data/generated/` o en `src/data/characters/` si es contenido curado manualmente.
4. Alimentar el motor de cálculo con `StatInputBundle` y `DamageProfile`.

## Plantilla de personaje

La plantilla canónica vive en `src/data/templates/character.template.json` y define el contrato mínimo para integrar cualquier personaje:

- identidad estable
- elemento y tipo de arma
- stats base por ascensión
- talentos y golpes
- frames e ICD
- pasivas y constelaciones

## Nota de ingeniería

El motor nuevo está pensado para aceptar conversiones como "gana ATK basado en un porcentaje de HP" sin que esa regla quede embebida en un personaje concreto. Eso permite que armas, artefactos, constelaciones y pasivas compartan la misma tubería de cálculo.
