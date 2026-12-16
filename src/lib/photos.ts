/** Larger photos make the offline app slow to install and update. */
const MAX_BYTES = 500 * 1024;

/**
 * Why a file must not be published as a recipe photo, or undefined if it may.
 * Camera metadata (Exif, XMP, IPTC) can hold the place where a photo was taken.
 */
export function photoProblem(name: string, bytes: Uint8Array): string | undefined {
  if (!name.endsWith('.jpg') || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 'is not a .jpg photo';

  // A JPEG is a row of segments (ff, type, length); the picture starts at "ff da".
  for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xff; ) {
    const type = bytes[at + 1];
    if (type === 0xda) break;
    if (type === 0xe1 || type === 0xed) {
      return 'has camera metadata (it may include your location)';
    }
    at += 2 + bytes[at + 2] * 256 + bytes[at + 3];
  }

  if (bytes.length > MAX_BYTES) return 'is larger than 500 KB';
  return undefined;
}
