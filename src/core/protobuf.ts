// 零依赖只读 Protobuf Wire 解码器（仅用于解析本机对话数据库 gen_metadata 与 steps）

export type ProtoValue = number | Uint8Array;
export type ProtoFieldMap = Map<number, ProtoValue[]>;

function readVarint(bytes: Uint8Array, start: number): { value: number; next: number } {
  let value = 0;
  let shift = 0;
  let offset = start;
  // 前四字节可安全位运算；随后用乘法保留 32～53 位精度，常见字段不分配 BigInt。
  while (offset < bytes.length && shift <= 49) {
    const byte = bytes[offset];
    const payload = byte & 0x7f;
    if (shift === 49 && payload > 15) break;
    offset++;
    value += shift < 28 ? payload << shift : payload * 2 ** shift;
    if ((byte & 0x80) === 0) return { value, next: offset };
    shift += 7;
  }
  if (offset === bytes.length) return { value, next: offset };

  // 超出安全整数时继续消费原来的最多十字节，再饱和到 MAX_SAFE_INTEGER；截断语义不变。
  let result = BigInt(value);
  while (offset < bytes.length && shift <= 63) {
    const byte = bytes[offset++];
    result |= BigInt(byte & 0x7f) << BigInt(shift);
    if ((byte & 0x80) === 0) break;
    shift += 7;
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
