import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, validateImageFile } from './ImageUploader';

const file = (type: string, size = 1000, name = 'photo') => ({ name, type, size });

describe('validateImageFile', () => {
  it('accepts PNG and JPEG up to the size limit', () => {
    expect(validateImageFile(file('image/png'))).toBeNull();
    expect(validateImageFile(file('image/jpeg', MAX_IMAGE_BYTES))).toBeNull();
  });

  it('refuses other types and names the file and the reason', () => {
    for (const type of ['image/gif', 'image/webp', 'application/pdf', 'text/plain', '']) {
      expect(validateImageFile(file(type, 1000, 'x.bin'))).toBe('x.bin: only PNG and JPG images can be uploaded.');
    }
  });

  it('refuses files over the limit with the limit in the message', () => {
    expect(validateImageFile(file('image/png', MAX_IMAGE_BYTES + 1, 'huge.png'))).toContain('at most 4 MB');
  });
});
