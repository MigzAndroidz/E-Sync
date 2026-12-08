import { AVATAR_ATTEMPTS, compressAvatar, MAX_INLINE_AVATAR_BYTES } from './image-compress';

describe('compressAvatar', () => {
  const file = new File([new Uint8Array(10)], 'a.jpg', { type: 'image/jpeg' });

  it('keeps the first attempt that fits the byte budget', async () => {
    const sizes = [90_000, 70_000, 50_000];
    const calls: Array<[number, number]> = [];
    const blob = await compressAvatar(file, MAX_INLINE_AVATAR_BYTES, async (_f, dim, q) => {
      calls.push([dim, q]);
      return new Blob([new Uint8Array(sizes[calls.length - 1] ?? 10)]);
    });
    expect(blob.size).toBe(50_000);
    expect(calls).toEqual(AVATAR_ATTEMPTS.slice(0, 3));
    expect(Math.max(...AVATAR_ATTEMPTS.map(([d]) => d))).toBeLessThanOrEqual(256);
  });

  it('fails when nothing fits', async () => {
    await expect(compressAvatar(file, 10, async () => new Blob([new Uint8Array(100)]))).rejects.toThrow(/shrink/);
  });

  it('inline budget stays well under the rules cap (90,000 base64 chars)', () => {
    expect(Math.ceil(MAX_INLINE_AVATAR_BYTES / 3) * 4 + 'data:image/jpeg;base64,'.length).toBeLessThan(90_000);
  });
});
