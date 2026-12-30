#include "../original.h"

// 00514330
/* Create a small ring of wild people around the point, then disappear */

void place_wild_people(T_object *object)

{
  undefined2 uVar1;
  undefined2 uVar3;
  uint uVar2;
  int iVar4;
  T_object *object_00;
  int iVar5;
  uint uVar6;
  struct __attribute__((packed)) { T_position local_c; char gap_4[2]; int local_4; } frame_c;

  if (lsme_wilds_per_shot != 0) {
    uVar6 = 0;
    frame_c.local_4 = (int)(0x800 / (longlong)lsme_wilds_per_shot);
    if (0 < lsme_wilds_per_shot) {
      iVar5 = lsme_wilds_per_shot;
      do {
        frame_c.local_c.height = object->height;
        uVar1 = object->x;
        uVar3 = object->y;
        frame_c.local_c.x = uVar1;
        frame_c.local_c.y = uVar3;
        move_by_angle(&frame_c.local_c,(ushort)uVar6,0x78);
        iVar4 = calc_point_height(frame_c.local_c.x,frame_c.local_c.y);
        frame_c.local_c.height = (short)iVar4;
        object_00 = create_object(1,1,0xff,&frame_c.local_c);
        if (object_00 != (T_object *)0x0) {
          release_route(object_00);
          uVar2 = object_00->flags2;
          object_00->flags2 = uVar2 | 0x80;
          object_00->flags2 = uVar2 | 0x1080;
          object_00->turn_to_x = (ushort)uVar6;
        }
        uVar6 = uVar6 + frame_c.local_4 & 0x7ff;
        iVar5 = iVar5 + -1;
      } while (iVar5 != 0);
    }
  }
  remove_object(object);
  return;
}
