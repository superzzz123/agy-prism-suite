// 零依赖只读 Protobuf Wire 解码器（仅用于解析本机对话数据库 gen_metadata 与 steps）

export type ProtoValue = number | Uint8Array;
export type ProtoFieldMap = Map<number, ProtoValue[]>;

function readVarint(bytes: Uint8Array, start: number): { value: number; next: number } {
  let result = 0n;
  let shift = 0n;
  let offset = start;
  while (offset < bytes.length && shift <= 63n) {
    const byte = bytes[offset++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) break;
    shift += 7n;
  }
  const num = result > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(result);
  return { value: num, next: offset };
}

export function decodeFields(bytes: Uint8Array | null | undefined): ProtoFieldMap {
  const map: ProtoFieldMap = new Map();
  if (!bytes || bytes.length === 0) return map;

  let offset = 0;
  while (offset < bytes.length) {
    const tagRes = readVarint(bytes, offset);
    offset = tagRes.next;
    const fieldNumber = tagRes.value >>> 3;
    const wireType = tagRes.value & 7;
    if (fieldNumber <= 0) break;

    let value: ProtoValue;
    if (wireType === 0) {
      const v = readVarint(bytes, offset);
      offset = v.next;
      value = v.value;
    } else if (wireType === 1) {
      if (offset + 8 > bytes.length) break;
      value = bytes.subarray(offset, offset + 8);
      offset += 8;
    } else if (wireType === 2) {
      const lenRes = readVarint(bytes, offset);
      offset = lenRes.next;
      const end = offset + lenRes.value;
      if (end > bytes.length) break;
      value = bytes.subarray(offset, end);
      offset = end;
    } else if (wireType === 5) {
      if (offset + 4 > bytes.length) break;
      value = bytes.subarray(offset, offset + 4);
      offset += 4;
    } else {
      break;
    }

    const list = map.get(fieldNumber);
    if (list) list.push(value);
    else map.set(fieldNumber, [value]);
  }
  return map;
}

export function firstNumber(map: ProtoFieldMap, field: number, fallback = 0): number {
  const list = map.get(field);
  if (!list || list.length === 0) return fallback;
  const v = list[0];
  return typeof v === 'number' ? v : fallback;
}

export function firstBytes(map: ProtoFieldMap, field: number): Uint8Array | null {
  const list = map.get(field);
  if (!list || list.length === 0) return null;
  const v = list[0];
  return v instanceof Uint8Array ? v : null;
}

export function nestedFields(map: ProtoFieldMap, field: number): ProtoFieldMap {
  return decodeFields(firstBytes(map, field));
}

const utf8Decoder = new TextDecoder('utf-8', { fatal: false });

export function firstString(map: ProtoFieldMap, field: number): string {
  const raw = firstBytes(map, field);
  return raw ? utf8Decoder.decode(raw) : '';
}

export function decodeDurationMs(bytes: Uint8Array | null): number | null {
  if (!bytes || bytes.length === 0) return null;
  const f = decodeFields(bytes);
  const seconds = firstNumber(f, 1, 0);
  const nanos = firstNumber(f, 2, 0);
  const ms = seconds * 1000 + nanos / 1_000_000;
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : null;
}
