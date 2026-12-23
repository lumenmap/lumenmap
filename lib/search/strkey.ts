// Stellar StrKeys use unpadded base32 and a little-endian CRC16-XModem.
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const versions: Record<string, number> = { G: 48, M: 96, C: 16 };

export function validSearchId(id: string): boolean {
  const prefix = id[0];
  if (!(prefix in versions) || id.length !== (prefix === "M" ? 69 : 56)) return false;
  let bits = 0;
  let buffer = 0;
  const bytes: number[] = [];
  for (const ch of id) {
    const value = alphabet.indexOf(ch);
    if (value < 0) return false;
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push(buffer >> bits);
      buffer &= (1 << bits) - 1;
    }
  }
  if (buffer !== 0 || bytes[0] !== versions[prefix]) return false;
  let crc = 0;
  for (const byte of bytes.slice(0, -2)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return bytes[bytes.length - 2] === (crc & 255) && bytes[bytes.length - 1] === crc >> 8;
}

export function searchIdError(query: string): string | null {
  const id = query.trim();
  // Short prefixes and ordinary names should still get fuzzy matches.
  if (!/^[gmc]\S{31,}$/i.test(id)) return null;
  return validSearchId(id) ? null : "Invalid Stellar ID. Check the full G, M or C address and its checksum.";
}
