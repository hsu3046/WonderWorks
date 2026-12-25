"""Where the windows, doors and boxes of each generated front are, traced on the pictures in shares of 700.

(left, top, right, bottom, what). `glass` sinks into the wall and mirrors the street, `door` sinks deeper and
stays dull, `out` stands out from the wall. model/pictures.py keeps lamp light only inside these frames.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.

UNIT = 700.
CUT = .984        # the last rows of a front show pavement

OPENINGS = {
    'front-brick': [(52, 83, 207, 184, 'glass'), (277, 83, 431, 184, 'glass'), (502, 83, 656, 184, 'glass'), (52, 274, 208, 372, 'glass'), (263, 273, 445, 340, 'glass'), (502, 274, 657, 374, 'glass'),
                    (29, 498, 124, 606, 'glass'), (134, 496, 265, 687, 'door'), (380, 512, 682, 687, 'door')],
    'front-tile': [(37, 66, 160, 153, 'glass'), (215, 79, 311, 139, 'glass'), (371, 66, 531, 153, 'glass'), (37, 235, 160, 327, 'glass'), (202, 235, 385, 327, 'glass'), (441, 247, 533, 325, 'glass'),
                   (36, 402, 162, 477, 'glass'), (213, 402, 311, 479, 'glass'), (355, 402, 534, 477, 'glass'), (583, 63, 677, 474, 'glass'), (38, 533, 326, 687, 'door'), (354, 528, 487, 687, 'glass')],
    'front-cement': [(74, 66, 291, 158, 'glass'), (77, 228, 290, 381, 'out'), (191, 452, 336, 563, 'glass'), (68, 449, 152, 668, 'door'), (430, 66, 612, 159, 'glass'), (427, 248, 624, 351, 'glass'),
                     (525, 452, 665, 562, 'glass'), (407, 449, 486, 668, 'door')],
    'front-dark': [(119, 54, 166, 202, 'glass'), (319, 54, 368, 202, 'glass'), (119, 263, 166, 405, 'glass'), (319, 263, 368, 405, 'glass'), (538, 263, 586, 405, 'glass'), (451, 40, 650, 217, 'out'),
                   (62, 457, 446, 657, 'glass'), (520, 456, 629, 686, 'door')],
    'front-villa': [(144, 47, 558, 157, 'glass'), (144, 229, 558, 341, 'glass'), (144, 387, 558, 487, 'glass'), (74, 538, 202, 604, 'glass'), (502, 538, 632, 603, 'glass'), (284, 538, 420, 684, 'glass')],
    'front-stone': [(x0, y0, x1, y1, 'glass') for y0, y1 in ((70, 163), (247, 341), (423, 518)) for x0, x1 in ((34, 146), (208, 320), (383, 495), (558, 670))],
    'walls-hanok': [(85, 17, 172, 62, 'glass'), (305, 17, 400, 62, 'glass'), (526, 17, 621, 62, 'glass'), (246, 262, 455, 457, 'door'), (62, 495, 168, 541, 'glass'), (238, 495, 344, 541, 'glass'),
                    (408, 495, 517, 541, 'glass'), (590, 521, 666, 684, 'door')],
    'walls-garden': [(32, 271, 101, 459, 'door'), (257, 481, 443, 688, 'door')],
}
# The wall pictures hold three walls each; these are their upper and lower edges.
BANDS = {'walls-hanok': ((1, 226), (232, 460), (468, 692)), 'walls-garden': ((1, 230), (236, 463), (469, 696))}
