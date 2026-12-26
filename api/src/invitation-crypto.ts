const IV_BYTES = 12;

async function importKey(encodedKey: string | undefined): Promise<CryptoKey> {
  if (!encodedKey || !/^[A-Za-z0-9+/]{43}=$/.test(encodedKey))
    throw new Error('Invalid invitation key');
  const binary = atob(encodedKey);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (bytes.length !== 32 || btoa(binary) !== encodedKey) throw new Error('Invalid invitation key');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function additionalData(inviterId: string, invitationId: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(JSON.stringify([inviterId, invitationId]));
}

export async function encryptInvitationCode(
  code: string,
  encodedKey: string | undefined,
  inviterId: string,
  invitationId: string,
): Promise<string> {
  const key = await importKey(encodedKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: additionalData(inviterId, invitationId) },
      key,
      new TextEncoder().encode(code),
    ),
  );
  const combined = new Uint8Array(iv.length + encrypted.length);
  combined.set(iv);
  combined.set(encrypted, iv.length);
  return btoa(Array.from(combined, (byte) => String.fromCharCode(byte)).join(''));
}

export async function decryptInvitationCode(
  encoded: string,
  encodedKey: string | undefined,
  inviterId: string,
  invitationId: string,
): Promise<string> {
  const key = await importKey(encodedKey);
  const binary = atob(encoded);
  const combined = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (combined.length < IV_BYTES + 16) throw new Error('Invalid encrypted invitation');
  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: combined.slice(0, IV_BYTES),
      additionalData: additionalData(inviterId, invitationId),
    },
    key,
    combined.slice(IV_BYTES),
  );
  return new TextDecoder().decode(decrypted);
}
