/** The water creatures you can raise. All original designs, drawn in Mascot.tsx. */
export const PETS = [
  { id: 'mizu', name: 'Mizu', kind: 'sea-dragon', blurb: 'Glowing antenna, frilly fins' },
  { id: 'axo', name: 'Momo', kind: 'axolotl', blurb: 'Fluffy gills, always smiling' },
  { id: 'puff', name: 'Fugu', kind: 'pufferfish', blurb: 'Puffs up when full' },
  { id: 'whale', name: 'Kumo', kind: 'baby whale', blurb: 'Spouts little clouds' },
] as const;

export type PetId = (typeof PETS)[number]['id'];

export const DEFAULT_PET: PetId = 'mizu';
export const PET_NAME_MAX = 14;

export function isPetId(v: unknown): v is PetId {
  return typeof v === 'string' && PETS.some((p) => p.id === v);
}

export function petInfo(id: PetId) {
  return PETS.find((p) => p.id === id) ?? PETS[0];
}

/** Trim and cap a typed name. Empty means "use the creature's default name". */
export function cleanPetName(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, PET_NAME_MAX) : '';
}

/** The name to show: the user's own, or the creature's default. */
export function petName(s: { pet: PetId; petName: string }): string {
  return cleanPetName(s.petName) || petInfo(s.pet).name;
}
