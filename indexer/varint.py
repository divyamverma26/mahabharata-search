"""Binary format of index/pos/<shard>.bin (see contracts/index-format.md)."""


def encode(value, out):
    """Append an unsigned LEB128 integer to a bytearray."""
    if value < 0:
        raise ValueError("varint values must not be negative")
    while value >= 0x80:
        out.append((value & 0x7F) | 0x80)
        value >>= 7
    out.append(value)


def decode(data, offset):
    """Return (value, next offset)."""
    value, shift = 0, 0
    while True:
        byte = data[offset]
        offset += 1
        value |= (byte & 0x7F) << shift
        if byte < 0x80:
            return value, offset
        shift += 7


def _encode_gaps(values, out):
    previous = 0
    for value in values:
        encode(value - previous, out)
        previous = value


def pack(terms):
    """terms: {term: {sectionId: [position, ...]}} -> bytes."""
    out = bytearray()
    encode(len(terms), out)
    for name in sorted(terms):
        blob = bytearray()
        documents = terms[name]
        encode(len(documents), blob)
        previous = 0
        for section_id in sorted(documents):
            encode(section_id - previous, blob)
            previous = section_id
            encode(len(documents[section_id]), blob)
            _encode_gaps(documents[section_id], blob)
        raw = name.encode("utf-8")
        encode(len(raw), out)
        out += raw
        encode(len(blob), out)
        out += blob
    return bytes(out)


def unpack(data):
    count, offset = decode(data, 0)
    terms = {}
    for _ in range(count):
        size, offset = decode(data, offset)
        name = data[offset : offset + size].decode("utf-8")
        offset += size
        _, offset = decode(data, offset)
        documents, offset = decode(data, offset)
        entry, section_id = {}, 0
        for _ in range(documents):
            gap, offset = decode(data, offset)
            section_id += gap
            total, offset = decode(data, offset)
            position, positions = 0, []
            for _ in range(total):
                step, offset = decode(data, offset)
                position += step
                positions.append(position)
            entry[section_id] = positions
        terms[name] = entry
    return terms
