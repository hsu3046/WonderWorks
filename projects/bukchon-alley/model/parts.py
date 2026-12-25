"""Everything that stands in the lane, in build order."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import importlib
import os

NAMES = ['street', 'gate', 'hanok', 'union', 'shop', 'stone', 'tree', 'far', 'props', 'beyond']


def build():
    only = os.environ.get('PARTS', '').split()
    for name in only or NAMES:
        importlib.import_module(name).build()
