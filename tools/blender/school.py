"""Everything behind the blue door, for tools/models/schoolThings.ts, corridor.ts and school.ts. Run: python tools/blender/school.py"""
import math, os
from kit import *
from rooms import casing, leaf
import school_walls, school_things, school_rooms  # after the house: a chair of the same name is another one there
from stuffs import STUFFS

T = Thing.all
# the blue door is made as the others of the house are, and so is what it stands in, and where the hall stops being one
Thing('gate').put(leaf('gate_leaf', .892, 2.05, 'gate_blue'), (.446, 0, 0), math.pi)
t = Thing('gate_casing'); casing(t, .45, 2.05, .155); t.add(box(-.49, .49, 0, .012, -.17, .17), 'wood', .004, 2, fine=.3)
casing(Thing('hall_casing'), .63, 2.28, .07)

NAMES = """class_door leaf_room_l leaf_room_r leaf_yard_l leaf_yard_r lining_room lining_class lining_yard lining_way lining_foyer lining_last last_a last_b last_frame
window_corridor window_room window_yard window_class window_canteen window_hall blind tube_lamp globe pendant_green stage_lamp frame_wood_0 frame_wood_1 frame_wood_2 frame_pale_0 frame_pale_1 frame_pale_2 frame_wide frame_tall frame_big
board drawings_board hooks school_clock speaker extinguisher lockers lockers_2 lockers_3 lockers_5 radiator fountain chair desk paper bench satchel_red satchel_blue satchel_olive shoes_red shoes_blue shoes_grey bin blackboard teacher_desk register
shelves_1 shelves_2 shelves_4 shelves_5 telephone side_table plant fringe main_doors mat cabinet table place soup counter piano bars little_house goal flower gate gate_casing hall_casing""".split()
if __name__ == '__main__': save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'school.bin.gz'), STUFFS, [T[n] for n in NAMES])
