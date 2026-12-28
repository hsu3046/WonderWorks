# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Build public/satellites.bin from JPL SPK ranges. Only Python 3 and curl required."""
import argparse
import datetime as dt
import math
import json
import struct
import subprocess
from pathlib import Path

EPOCH = dt.datetime(2000, 1, 1, 12)
START = (dt.datetime(2017, 1, 1) - EPOCH).total_seconds()
END = (dt.datetime(2051, 1, 1) - EPOCH).total_seconds() + 100
SOURCES = {
    'mar099': [401, 402, 499], 'jup365': [501, 502, 503, 504, 599],
    'sat441': [*range(601, 610), 699], 'ura182': [*range(701, 706), 799],
    'nep098_part-1': [801, 802, 899], 'nep098_part-3': [808]
}
OUT = Path(__file__).resolve().parents[1] / 'public' / 'satellites.bin'


def download(cache, name, a, b):
    local = cache / (name + '.bsp')
    if local.is_file():
        with local.open('rb') as f:
            f.seek(a)
            return f.read(b - a)
    part = cache / f'{name}-{a}-{b}.bin'
    if part.exists() and part.stat().st_size == b - a:
        return part.read_bytes()
    root = ('https://ssd.jpl.nasa.gov/ftp/eph/satellites/bsp/' if name.startswith('ura')
            else 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/satellites/')
    data = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-filesize', str(b - a + 32),
                                    '--range', f'{a}-{b-1}', root + name + '.bsp'])
    if len(data) != b - a:
        raise ValueError(f'{name}: expected {b-a} bytes from {a}, received {len(data)}')
    part.write_bytes(data)
    return data


def records(cache, name, ids):
    def read(a, b):
        return download(cache, name, a, b)
    head = read(0, 1024)
    assert head[:8] == b'DAF/SPK ' and head[88:96] == b'LTL-IEEE'
    page = struct.unpack_from('<i', head, 76)[0]
    while page:
        data = read((page-1)*1024, page*1024)
        page, _, count = map(int, struct.unpack_from('<3d', data))
        for i in range(count):
            s, e, obj, parent, frame, kind, first, last = struct.unpack_from('<dd6i', data, 24+40*i)
            if obj not in ids or s > START or e < END:
                continue
            assert kind == 2 and frame == 1 and obj//100 == parent
            t, step, size, n = map(int, struct.unpack('<4d', read(last*8-32, last*8)))
            lo, hi = math.floor((START-t)/step), math.floor((END-t)/step)+1
            assert 0 <= lo < hi <= n
            a, b = (first-1+lo*size)*8, (first-1+hi*size)*8
            f = b''.join(read(x, min(x+(6 << 20), b)) for x in range(a, b, 6 << 20))
            assert len(f) == b-a and struct.unpack_from('<d', f)[0] == t+step*(lo+.5)
            yield obj, t+lo*step, step, size, hi-lo, f


def reference(t, step, size, data):
    """Independent forward Chebyshev evaluation before packing, in km."""
    vectors = []
    for seconds in (START + 70, (dt.datetime(2026, 12, 27, 16, 46, 52) - EPOCH).total_seconds(), END - 31):
        offset = int((seconds - t) // step) * size * 8
        row = struct.unpack_from(f'<{size}d', data, offset)
        x = (seconds - row[0]) / row[1]
        order = (size - 2) // 3
        terms = [1., x]
        for _ in range(2, order):
            terms.append(2 * x * terms[-1] - terms[-2])
        xyz = [sum(row[2 + axis * order + k] * v for k, v in enumerate(terms)) for axis in range(3)]
        vectors.append([int(seconds), *(round(v, 7) for v in xyz)])
    return vectors


def packed(obj, t, step, size, n, data):
    # The source is a series of SPK type 2 Chebyshev triples. Keep the
    # original time base and degree. Quantise once, before lossless coding.
    unit = .0001 if obj < 500 else .001
    order = (size-2)//3
    columns, sample, codes, bits = [], [], [], 0
    stride = max(1, n//400)
    for j in range(order):
        for axis in range(3):
            y = [round(v[0]/unit) for v in struct.iter_unpack('<d',
                 memoryview(data).cast('d')[2+axis*order+j::size].tobytes())]
            # Fit a small linear predictor within each record. No dependency
            # on previous times, so seeking to an arbitrary date is O(1).
            resid = y[::stride]
            sample.append(resid)
            terms = []
            for _ in range(3):
                best = sum(q*q for q in resid)*.9
                take = None
                for k, x in enumerate(sample[:-1]):
                    var = sum(q*q for q in x)
                    if not var:
                        continue
                    w = sum(a*b for a,b in zip(resid,x))/var
                    if abs(w) > 4 or not w:
                        continue
                    # A binary fraction keeps rounding identical in JS.
                    scale = 2**max(0, 49-max(abs(z) for z in x).bit_length())
                    w = round(w*scale)/scale
                    candidate = [a-math.floor(.5+w*b) for a,b in zip(resid,x)]
                    diff = sum(q*q for q in candidate)
                    if diff < best:
                        take = k, w, candidate
                        best = diff
                if not take:
                    break
                k, w, resid = take
                terms.append((k, w))
            residual = y
            for k, w in terms:
                residual = [a-math.floor(.5+w*b) for a,b in zip(residual,columns[k])]
            columns.append(y)
            minimum = min(residual)
            width = (max(residual)-minimum).bit_length()
            codes.append((width, minimum, terms, residual, bits))
            bits += width
    length = (bits+7)//8
    buffer = bytearray(struct.pack('<HHIdddI', obj, order, n, t, step, unit, length))
    masks = [0]*n
    for width, minimum, terms, residual, shift in codes:
        buffer.extend(struct.pack('<BBd', width, len(terms), minimum))
        for k, w in terms:
            buffer.extend(struct.pack('<Bd', k, w))
        if width:
            masks = [q | ((v-minimum) << shift) for q,v in zip(masks,residual)]
    buffer.extend(b''.join(m.to_bytes(length,'little') for m in masks))
    return buffer


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='SPK files or a directory for cached NASA/JPL byte ranges')
    parser.add_argument('--vectors', type=Path, help='also export three uncompressed SPK samples per body')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    blobs, vectors = {}, {}
    for kernel, ids in SOURCES.items():
        for record in records(args.cache, kernel, ids):
            idx = record[0]
            if args.vectors:
                vectors[idx] = reference(*record[1:4], record[5])
            blobs[idx] = packed(*record)
            print(kernel, idx, len(blobs[idx]), flush=True)
    assert set(blobs) == {i for ids in SOURCES.values() for i in ids}
    OUT.write_bytes(b'MOON1' + b''.join(blobs[k] for k in sorted(blobs)))
    if args.vectors:
        args.vectors.write_text(json.dumps(vectors, sort_keys=True) + '\n')
    print(OUT, OUT.stat().st_size)
