// IDs are passed as plain numeric strings in URL params.
// The old AES encryption with a bundled public key provided no security benefit.
export const encryptId = (id: number): string => String(id);

export const decryptId = (encryptedId: string): number | null => {
  const n = parseInt(encryptedId, 10);
  return isNaN(n) ? null : n;
};
