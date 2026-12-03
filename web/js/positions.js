// Reader for index/pos/<shard>.bin (see the index format contract).

const decoder = new TextDecoder();

function reader(data) {
  let offset = 0;
  return {
    varint() {
      let value = 0;
      let scale = 1;
      for (;;) {
        const byte = data[offset++];
        value += (byte & 0x7f) * scale;
        if (byte < 0x80) return value;
        scale *= 128;
      }
    },
    take(size) {
      const part = data.subarray(offset, offset + size);
      offset += size;
      return part;
    },
  };
}

// Maps each term to its undecoded block, so only asked-for terms are expanded.
export function parseShard(data) {
  const input = reader(data);
  const blocks = new Map();
  for (let left = input.varint(); left > 0; left--) {
    const name = decoder.decode(input.take(input.varint()));
    blocks.set(name, input.take(input.varint()));
  }
  return blocks;
}

// Map of section id -> ascending word positions.
export function decodeBlock(block) {
  const result = new Map();
  if (!block) return result;
  const input = reader(block);
  let id = 0;
  for (let documents = input.varint(); documents > 0; documents--) {
    id += input.varint();
    const positions = new Array(input.varint());
    let position = 0;
    for (let i = 0; i < positions.length; i++) positions[i] = position += input.varint();
    result.set(id, positions);
  }
  return result;
}
