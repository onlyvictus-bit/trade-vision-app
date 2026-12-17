from __future__ import annotations

import struct

import pytest

from app.dhan_depth import DepthBookAssembler, HEADER, ROW, decode_depth_frames


def depth_frame(*, code: int, security_id: int = 2885, rows: int = 2) -> bytes:
    body = b"".join(ROW.pack(100.0 + index, 10 + index, 1 + index) for index in range(rows))
    return HEADER.pack(HEADER.size + len(body), code, 1, security_id, rows) + body


def test_decodes_and_pairs_dhan_twenty_depth_frames():
    frames = decode_depth_frames(depth_frame(code=41) + depth_frame(code=51), level=20)
    assert [frame["side"] for frame in frames] == ["bids", "asks"]
    assert frames[0]["security_id"] == "2885"
    assembler = DepthBookAssembler()
    assert assembler.ingest(frames[0], observed_at=1700000000) is None
    book = assembler.ingest(frames[1], observed_at=1700000001)
    assert book == {
        "security_id": "2885", "exchange_segment": 1, "level": 20,
        "observed_at": 1700000001,
        "bids": [{"price": 101.0, "quantity": 11, "orders": 2}, {"price": 100.0, "quantity": 10, "orders": 1}],
        "asks": [{"price": 100.0, "quantity": 10, "orders": 1}, {"price": 101.0, "quantity": 11, "orders": 2}],
    }


def test_200_depth_is_bounded_to_requested_rows_and_rejects_truncation():
    frames = decode_depth_frames(depth_frame(code=41, rows=3), level=200)
    assert len(frames[0]["depth"]) == 3
    truncated = HEADER.pack(HEADER.size + ROW.size, 41, 1, 2885, 2) + ROW.pack(100.0, 10, 1)
    with pytest.raises(ValueError, match="truncated"):
        decode_depth_frames(truncated, level=200)


def test_rejects_invalid_level_and_bad_length():
    with pytest.raises(ValueError, match="20 or 200"):
        decode_depth_frames(b"", level=5)
    with pytest.raises(ValueError, match="invalid length"):
        decode_depth_frames(HEADER.pack(1, 41, 1, 2885, 0), level=20)


def test_older_opposite_side_is_not_paired_into_a_current_book():
    bid, ask = decode_depth_frames(depth_frame(code=41) + depth_frame(code=51), level=20)
    assembler = DepthBookAssembler(max_pair_age_seconds=5)
    assert assembler.ingest(bid, observed_at=100) is None
    assert assembler.ingest(ask, observed_at=106) is None
    assert assembler.ingest(bid, observed_at=107) is not None
