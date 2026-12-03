from indexer import varint


def test_round_trip_integers():
    for value in (0, 1, 127, 128, 300, 16384, 2**31):
        out = bytearray()
        varint.encode(value, out)
        assert varint.decode(bytes(out), 0) == (value, len(out))


def test_small_gaps_take_one_byte():
    out = bytearray()
    varint.encode(14, out)
    assert len(out) == 1


def test_positions_round_trip():
    terms = {"of": {0: [3], 7: [0, 14, 388, 902]}, "kunti": {2: [5]}}
    assert varint.unpack(varint.pack(terms)) == terms
