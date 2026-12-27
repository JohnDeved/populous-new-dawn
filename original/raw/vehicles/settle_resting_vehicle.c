#include "../original.h"

// 00466d90
/* Every 32 turns, slide to the cell centre and turn along the coast */

void settle_resting_vehicle(T_object *object)

{
  char cVar1;
  short sVar2;
  short sVar3;
  uint uVar4;
  ushort uVar5;

  if ((object->counter & 0x1f) == 0) {
    if (object->speed == 0) {
      cVar1 = slide_to_landing((T_vehicle *)object,0xc);
      uVar5 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
      if (terrain_categories
          [(&game_state.cells[0].category)[((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4] & 0xf].
          shore_direction < 0) {
        uVar4 = object->angle & 0x7ff;
      }
      else {
        uVar4 = ((int)terrain_categories
                      [(&game_state.cells[0].category)[((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4] &
                       0xf].shore_direction + 4U & 7) << 8;
      }
      if ((int)(short)object->angle != uVar4) {
        cVar1 = '\x01';
        uVar5 = (ushort)uVar4;
        sVar2 = angle_distance(uVar5,object->angle);
        sVar3 = turn_direction(uVar5,object->angle);
        if (sVar2 < 0xc) {
          object->angle = uVar5;
        }
        else {
          object->angle = sVar3 * 0xb + object->angle & 0x7ff;
        }
      }
      if (cVar1 != '\0') {
        move_passengers((T_vehicle *)object);
        return;
      }
    }
    else {
      object->speed = 0;
    }
  }
  return;
}
