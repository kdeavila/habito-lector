import { iniciales } from './avatar';
it('usa primer nombre y último apellido e ignora las partículas', () => {
  expect(iniciales(' Ana María de la Peña ')).toBe('AP');
  expect(iniciales('Óscar')).toBe('Ó');
  expect(iniciales('')).toBe('');
});
