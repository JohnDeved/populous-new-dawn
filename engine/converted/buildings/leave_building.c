#include "../original.h"

// 00409ed0
/* Take a person out of the building in its cell */

void leave_building(T_object *object)

{
  ushort uVar1;
  T_building *object_00;
  int iVar2;
  ushort *puVar3;
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  uVar1 = (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff;
  if (uVar1 == 0) {
    object_00 = game_state.tribes[object->tribe].buildings;
    if (object_00 != (T_building *)0x0) {
      do {
        iVar2 = 0;
        puVar3 = object_00->occupants;
        do {
          if ((int)(short)*puVar3 == (uint)object->id) goto LAB_00409f57;
          puVar3 = puVar3 + 1;
          iVar2 = iVar2 + 1;
        } while (iVar2 < 6);
        object_00 = (T_building *)object_00->next_in_list;
      } while (object_00 != (T_building *)0x0);
LAB_00409f57:
      if (object_00 != (T_building *)0x0) {
        leave_building_slot((T_object *)object_00,(int)object);
        return;
      }
    }
  }
  else if (object_by_id[uVar1]->class == 2) {
    leave_building_slot(object_by_id[uVar1],(int)object);
  }
  return;
}
