#!/usr/bin/env python3
"""Regenerates the original icon, adaptive icon, splash and favicon in assets/ (pure Python, no dependencies)."""
import struct
import zlib
import os

NAVY = (18, 53, 91)
WHITE = (255, 255, 255)
GREEN = (27, 127, 59)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')


def in_round_rect(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def near_segment(x, y, ax, ay, bx, by, w):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= w * w


def shade(u, v, with_bg, scale):
    """u, v in 0..1. Returns an RGBA tuple. scale shrinks the artwork toward the centre."""
    x = (u - 0.5) / scale + 0.5
    y = (v - 0.5) / scale + 0.5
    if in_round_rect(x, y, 0.27, 0.17, 0.73, 0.83, 0.06):
        if near_segment(x, y, 0.37, 0.52, 0.47, 0.62, 0.028) or near_segment(x, y, 0.47, 0.62, 0.64, 0.40, 0.028):
            return GREEN + (255,)
        if in_round_rect(x, y, 0.40, 0.12, 0.60, 0.22, 0.03):
            return NAVY + (255,)
        return WHITE + (255,)
    return NAVY + (255,) if with_bg else (0, 0, 0, 0)


def write_png(name, size, with_bg, scale):
    ss = 2
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    c = shade((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size, with_bg, scale)
                    for i in range(4):
                        acc[i] += c[i] * (c[3] if i < 3 else 1)
            a = acc[3] / (ss * ss)
            for i in range(3):
                row.append(int(acc[i] / acc[3]) if acc[3] else 0)
            row.append(int(a))
        rows.append(bytes(row))
    raw = b''.join(rows)

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(png)


write_png('icon.png', 1024, True, 1.0)
write_png('adaptive-icon.png', 1024, False, 0.62)
write_png('splash-icon.png', 1024, False, 0.62)
write_png('favicon.png', 48, True, 1.0)
