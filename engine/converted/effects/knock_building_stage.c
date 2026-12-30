#include "../original.h"

// 0050fe60
/* Take one stage off the building in the cell */

void knock_building_stage(T_object *param_1)

{
  byte bVar1;
  T_object *poVar2;
  uint uVar3;
  ushort uVar4;
  T_object *poVar5;
  undefined2 local_2;

  local_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  uVar3 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  uVar4 = (&game_state.cells[0].building)[uVar3 * 2] & 0x3ff;
  if ((uVar4 != 0) && ((*(byte *)((int)&game_state.cells[0].flags + uVar3 * 4 + 1) & 2) != 0)) {
    poVar5 = (T_object *)0x0;
    if ((uVar4 != 0) &&
       ((poVar2 = object_by_id[uVar4], (poVar2->flags2 & 1) == 0 && (poVar2->class != 0)))) {
      poVar5 = poVar2;
    }
    if (poVar5 != (T_object *)0x0) {
      bVar1 = poVar5->draw_stage;
      knock_out_logs(poVar5,1);
      if ((poVar5->class == 0) || ((int)(char)poVar5->draw_stage != (int)(char)bVar1)) {
        collapse_building_faces(poVar5,0,1,(int)(char)bVar1,0,0,0xffffffff,0xffffffff,0);
        play_sound(poVar5,0x12,0);
      }
    }
  }
  remove_object(param_1);
  return;
}
