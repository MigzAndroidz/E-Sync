import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

let env: RulesTestEnvironment;
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-esync-rules',
    storage: { rules: readFileSync(resolve(__dirname, '../../../storage.rules'), 'utf8') }
  });
});
afterAll(() => env?.cleanup());

describe('storage rules (avatars)', () => {
  it('owners upload small images to their own avatar path only', async () => {
    const mine = env.authenticatedContext('stu1').storage();
    await assertSucceeds(uploadBytes(ref(mine, 'avatars/stu1/avatar.jpg'), jpeg, { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(mine, 'avatars/stu2/avatar.jpg'), jpeg, { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(mine, 'avatars/stu1/other.jpg'), jpeg, { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(mine, 'avatars/stu1/avatar.jpg'), jpeg, { contentType: 'text/html' }));
    await assertFails(
      uploadBytes(ref(mine, 'avatars/stu1/avatar.jpg'), new Uint8Array(1024 * 1024 + 1), { contentType: 'image/jpeg' })
    );
  });

  it('signed-in users can read avatars; anonymous users cannot', async () => {
    await assertSucceeds(getBytes(ref(env.authenticatedContext('stu2').storage(), 'avatars/stu1/avatar.jpg')));
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), 'avatars/stu1/avatar.jpg')));
  });

  it('denies everything outside avatars/', async () => {
    await assertFails(uploadBytes(ref(env.authenticatedContext('stu1').storage(), 'public/x.jpg'), jpeg, { contentType: 'image/jpeg' }));
  });
});
