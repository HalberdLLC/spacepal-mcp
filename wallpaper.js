// Checks for set_space_wallpaper that need no Spacepal: its arguments and the kind of picture a file holds.
import { isAbsolute } from "node:path";

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

// PNG, JPEG or HEIC by the file's first bytes, whatever its name says; null for anything else.
export function imageKind(buf) {
  if (buf.length >= 8 && buf.readUInt32BE(0) === 0x89504e47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp" && /^(heic|heix|heim|heis|hevc|mif1|msf1)$/.test(buf.toString("ascii", 8, 12))) return "heic";
  return null;
}

// Exactly one of image, generate: true, remove: true; image is an absolute path or an https address.
// Returns an error message, or null when the arguments are fine.
export function wallpaperArgsError({ image, generate, remove }) {
  const picked = [image !== undefined && image !== "", generate === true, remove === true].filter(Boolean).length;
  if (picked !== 1) return "Give exactly one of image, generate: true or remove: true.";
  if (image !== undefined) {
    if (/^https:\/\//i.test(image)) return null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(image)) return "image must be an absolute file path or an https:// address.";
    if (!isAbsolute(image)) return "image must be an absolute file path (e.g. /Users/me/Pictures/photo.jpg) or an https:// address.";
  }
  return null;
}
