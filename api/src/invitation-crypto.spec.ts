import { expect, it } from 'bun:test';
import { decryptInvitationCode, encryptInvitationCode } from './invitation-crypto';

it('cifra y descifra con IV distinto y vincula el cifrado al lector y la invitación', async () => {
  const key = btoa(String.fromCharCode(...new Uint8Array(32)));
  const otherKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(1)));
  const code = 'ABCD-EFGH-JKMP-QRST';
  const first = await encryptInvitationCode(code, key, 'reader', 'invitation');
  const second = await encryptInvitationCode(code, key, 'reader', 'invitation');
  expect(first === second).toBe(false);
  expect(first.includes(code)).toBe(false);
  expect((await decryptInvitationCode(first, key, 'reader', 'invitation')) === code).toBe(true);
  await expect(decryptInvitationCode(first, otherKey, 'reader', 'invitation')).rejects.toThrow();
  await expect(decryptInvitationCode(first, key, 'other', 'invitation')).rejects.toThrow();
  await expect(encryptInvitationCode(code, undefined, 'reader', 'invitation')).rejects.toThrow();
});
