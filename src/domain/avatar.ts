export const ANIMALS = ['chick', 'bear', 'bunny', 'fox', 'cat', 'frog'] as const;
export type Animal = (typeof ANIMALS)[number];

export type Avatar = { animal: Animal } | { photo: string };

const ANIMAL = 'animal:';
/** Photos are small JPEGs inside the record itself. Web addresses are never loaded. */
export const PHOTO = 'data:image/jpeg;base64,';
/** Same limit as the database. */
export const MAX_AVATAR_LENGTH = 60_000;

export const animalAvatar = (animal: Animal) => `${ANIMAL}${animal}`;

export function parseAvatar(text: string): Avatar {
  if (text.startsWith(PHOTO)) return { photo: text };
  const animal = ANIMALS.find((name) => text === animalAvatar(name));
  return { animal: animal ?? 'chick' };
}
