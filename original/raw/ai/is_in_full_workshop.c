#include "../original.h"

// 004f61f0
/* Person belongs to the full crew of a vehicle workshop */

undefined4 is_in_full_workshop(T_object *object)

{
  T_object *poVar1;
  uint uVar2;
  undefined4 uVar3;
  T_object *poVar4;
  undefined2 local_2;

  if ((object->flags2 & 0x800000) == 0) {
    return 0;
  }
  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  poVar4 = (T_object *)0x0;
  uVar2 = (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff;
  if ((((short)uVar2 != 0) && (poVar1 = object_by_id[uVar2], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    poVar4 = poVar1;
  }
  if ((poVar4 == (T_object *)0x0) || (poVar4->class != 2)) {
    uVar3 = 0;
  }
  else {
    if ((unit_type_array_building[poVar4->model].flags & 0x40) == 0) {
      return 0;
    }
    uVar3 = 1;
    if ((int)(char)poVar4->field_0xa6 < (int)(uint)unit_type_array_building[poVar4->model].slots) {
      return 0;
    }
  }
  return uVar3;
}
