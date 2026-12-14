import { hashPin, verifyPin } from './pin';

it('verifies the same PIN and rejects another', async () => {
  const { hash, salt } = await hashPin('1234');
  expect(await verifyPin('1234', hash, salt)).toBe(true);
  expect(await verifyPin('0000', hash, salt)).toBe(false);
});

it('uses a fresh random salt each time, and a given salt is reproducible', async () => {
  const a = await hashPin('1234');
  const b = await hashPin('1234');
  expect(a.salt).not.toBe(b.salt);
  expect(a.hash).not.toBe(b.hash);
  const fixed = new Uint8Array(16).fill(7);
  expect(await hashPin('1234', fixed)).toEqual(await hashPin('1234', fixed));
});
