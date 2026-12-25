#include "../original.h"

// 004fc090
/* Unfinished boat or balloon: follow the ground, set the stage from the wood every 8 turns */

void step_workpiece(T_object *object)

{
  T_object *poVar1;
  bool bVar2;
  byte bVar3;
  ushort uVar4;
  int iVar5;
  uint uVar6;
  T_object *poVar7;
  undefined2 local_2;

  bVar2 = false;
  if ((object->flags2 & 4) != 0) {
    object->flags2 = object->flags2 & 0xfffffffb;
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    uVar6 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar6 * 4 + 1) & 2) != 0) {
      uVar4 = unit_type_array_building
              [object_by_id[(&game_state.cells[0].building)[uVar6 * 2] & 0x3ff]->model].
              platform_height;
      iVar5 = calc_point_height(object->x,object->y);
      object->height = uVar4 + (short)iVar5;
    }
  }
  if ((object->counter & 7) == 0) {
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    uVar6 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar6 * 4 + 1) & 2) == 0) {
      bVar2 = true;
    }
    else {
      poVar7 = (T_object *)0x0;
      uVar4 = (&game_state.cells[0].building)[uVar6 * 2] & 0x3ff;
      if (((uVar4 != 0) && (poVar1 = object_by_id[uVar4], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar7 = poVar1;
      }
      if (poVar7 != (T_object *)0x0) {
        if (*(short *)&poVar7->field_0xa4 < 1) {
          object->draw_stage = 0;
        }
        else {
          bVar3 = (byte)((*(short *)&poVar7->field_0xa4 * 4 + -1) /
                        ((short)unit_type_array_vehicle
                                [unit_type_array_building[poVar7->model].product].wood + -1));
          object->draw_stage = bVar3;
          if ((char)bVar3 < '\0') {
            object->draw_stage = 0;
          }
          if ('\x03' < (char)object->draw_stage) {
            object->draw_stage = 3;
          }
        }
      }
    }
    if (bVar2) {
      remove_object(object);
    }
  }
  return;
}
