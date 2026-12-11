const maxArchive = 20 * 1024 * 1024;

export async function unpack(file, add, skip, include) {
  if (file.size > maxArchive) throw Error('ZIP больше 20 МБ');
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const u16 = at => view.getUint16(at, true);
  const u32 = at => view.getUint32(at, true);
  let end = buffer.byteLength - 22;
  const floor = Math.max(0, end - 65535);
  while (end >= floor && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== buffer.byteLength)) end--;
  if (end < floor || u16(end + 4) || u16(end + 6) || u16(end + 10) === 65535) {
    throw Error('нужен обычный ZIP-архив без разделения на части');
  }
  const count = u16(end + 10);
  const directory = u32(end + 16);
  const limit = directory + u32(end + 12);
  if (limit > end) throw Error('повреждён каталог ZIP');
  let offset = directory;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > limit || u32(offset) !== 0x02014b50) throw Error('повреждён каталог ZIP');
    const flags = u16(offset + 8);
    const method = u16(offset + 10);
    const packed = u32(offset + 20);
    const size = u32(offset + 24);
    const nameLength = u16(offset + 28);
    const local = u32(offset + 42);
    const entry = offset;
    offset += 46 + nameLength + u16(entry + 30) + u16(entry + 32);
    if (offset > limit) throw Error('повреждён каталог ZIP');
    const name = new TextDecoder().decode(new Uint8Array(buffer, entry + 46, nameLength)).replaceAll('\\', '/');
    if (!include(name)) continue;
    if ((flags & 1) || ![0, 8].includes(method)) {
      skip(name, 'шифрование или неподдерживаемое сжатие');
      continue;
    }
    await add(name, size, async () => {
      if (local + 30 > directory || u32(local) !== 0x04034b50) throw Error('повреждён заголовок файла');
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      if (start + packed > directory) throw Error('повреждён файл в ZIP');
      const bytes = new Uint8Array(buffer, start, packed);
      if (method === 0) {
        if (packed !== size) throw Error('неверный размер файла');
        return bytes;
      }
      if (!('DecompressionStream' in window)) throw Error('браузер не распаковывает ZIP, выберите отдельные файлы');
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const result = new Uint8Array(size);
      let cursor = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (cursor + value.length > size) throw Error('неверный размер файла');
          result.set(value, cursor);
          cursor += value.length;
        }
        if (cursor !== size) throw Error('неверный размер файла');
        return result;
      } finally {
        await reader.cancel();
      }
    });
  }
}

