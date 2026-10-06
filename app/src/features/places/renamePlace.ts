import { sessionRepository } from "@/features/history/sessionRepository";
import { usePlacesStore } from "./placesStore";

/**
 * Rename a saved place everywhere: the place itself and the name stored on its past sessions
 * (records keep a copy of the name so history survives deleting a place). Returns an error
 * message, or null on success.
 */
export async function renamePlace(id: string, name: string): Promise<string | null> {
  const error = usePlacesStore.getState().rename(id, name);
  if (error) return error;
  await sessionRepository.renamePlace(id, name.trim());
  return null;
}
