/**
 * Ask the browser to keep this site's storage (localStorage + IndexedDB) permanently, so it isn't
 * evicted when the disk is nearly full. Browsers may grant it silently or decline; it never prompts in Edge/Chrome.
 * Clearing site data by hand still removes everything; that's what the backup file is for.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export async function isStoragePersistent(): Promise<boolean | null> {
  return navigator.storage?.persisted ? navigator.storage.persisted() : null;
}
