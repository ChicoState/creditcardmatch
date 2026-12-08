import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  AVATAR_MAX_BYTES,
  validateAccountField,
} from '../../lib/account/validation';
import { prepareAvatar } from '../../lib/account/avatar';

function solidImage(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 3, background: '#155c45' },
  });
}

async function pngOfByteLength(byteLength: number) {
  const png = await solidImage(16, 16).png().toBuffer();
  // Add a private ancillary chunk before IEND, with its length and CRC.
  const chunk = Buffer.alloc(byteLength - png.length);
  chunk.writeUInt32BE(chunk.length - 12, 0);
  chunk.write('npAd', 4, 'ascii');
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return Buffer.concat([png.subarray(0, -12), chunk, png.subarray(-12)]);
}

describe('account details validation', () => {
  it('trims names and rejects blank or overlong names', () => {
    expect(validateAccountField('name', '  Alex  ')).toEqual({ value: 'Alex' });
    expect(validateAccountField('name', '  ')).toHaveProperty('error');
    expect(validateAccountField('name', 'a'.repeat(81))).toHaveProperty(
      'error',
    );
  });
  it('accepts contact email or clearing it, and rejects malformed input', () => {
    expect(validateAccountField('email', ' me@example.com ')).toEqual({
      value: 'me@example.com',
    });
    expect(validateAccountField('email', '')).toEqual({ value: '' });
    expect(validateAccountField('email', 'not an email')).toHaveProperty(
      'error',
    );
  });
  it('decodes real images and normalizes them to WebP', async () => {
    const input = await sharp({
      create: { width: 600, height: 200, channels: 3, background: '#155c45' },
    })
      .png()
      .toBuffer();
    const output = await prepareAvatar(input, 'image/png');
    const metadata = await sharp(output).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(512);
    expect(metadata.height).toBeLessThanOrEqual(512);
  });

  it.each([
    { format: 'jpeg', width: 900, height: 700 },
    { format: 'webp', width: 700, height: 900 },
  ] as const)(
    're-encodes a real $format within both dimension limits',
    async ({ format, width, height }) => {
      const input = await solidImage(width, height).toFormat(format).toBuffer();
      const output = await prepareAvatar(input, `image/${format}`);
      const metadata = await sharp(output).metadata();

      expect(metadata.format).toBe('webp');
      expect(metadata.width).toBeLessThanOrEqual(512);
      expect(metadata.height).toBeLessThanOrEqual(512);
    },
  );

  it('rejects a valid PNG declared as JPEG', async () => {
    const png = await solidImage(16, 16).png().toBuffer();

    await expect(prepareAvatar(png, 'image/jpeg')).rejects.toThrow(
      'Choose a still JPEG, PNG, or WebP photo.',
    );
  });

  it('rejects a JPEG truncated before its end marker', async () => {
    const jpeg = await solidImage(32, 32).jpeg().toBuffer();
    expect(jpeg.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));

    await expect(
      prepareAvatar(jpeg.subarray(0, -2), 'image/jpeg'),
    ).rejects.toThrow();
  });

  it('rejects a compressed PNG above the 16 million pixel limit', async () => {
    const width = 4000;
    const height = 4001;
    const png = await solidImage(width, height).png().toBuffer();
    expect(png.length).toBeLessThan(AVATAR_MAX_BYTES);
    expect(await sharp(png).metadata()).toMatchObject({ width, height });

    await expect(prepareAvatar(png, 'image/png')).rejects.toThrow(
      /pixel limit/i,
    );
  });

  it('accepts a valid PNG exactly at the byte limit', async () => {
    const png = await pngOfByteLength(AVATAR_MAX_BYTES);
    expect(png.length).toBe(AVATAR_MAX_BYTES);

    const output = await prepareAvatar(png, 'image/png');
    expect(await sharp(output).metadata()).toMatchObject({ format: 'webp' });
  });

  it('rejects a valid PNG one byte over the limit', async () => {
    const png = await pngOfByteLength(AVATAR_MAX_BYTES + 1);
    expect(png.length).toBe(AVATAR_MAX_BYTES + 1);

    await expect(prepareAvatar(png, 'image/png')).rejects.toThrow(
      'Choose a JPEG, PNG, or WebP photo up to 2 MB.',
    );
  });

  it('rejects an animated WebP with two decoded pages', async () => {
    const frames = Buffer.concat([
      Buffer.alloc(4 * 4 * 3),
      Buffer.alloc(4 * 4 * 3, 255),
    ]);
    const animated = await sharp(frames, {
      raw: { width: 4, height: 8, channels: 3, pageHeight: 4 },
    })
      .webp({ delay: [100, 100] })
      .toBuffer();
    expect(await sharp(animated).metadata()).toMatchObject({
      format: 'webp',
      pages: 2,
    });

    await expect(prepareAvatar(animated, 'image/webp')).rejects.toThrow(
      'Choose a still JPEG, PNG, or WebP photo.',
    );
  });

  it('rejects forged bytes and disallowed media types', async () => {
    await expect(
      prepareAvatar(Buffer.from('fake png'), 'image/png'),
    ).rejects.toThrow();
    await expect(
      prepareAvatar(Buffer.from('<svg/>'), 'image/svg+xml'),
    ).rejects.toThrow();
  });
});
