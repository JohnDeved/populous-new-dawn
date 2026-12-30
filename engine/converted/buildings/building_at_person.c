#include "../original.h"

// 0040a3f0
/* Building on an object's cell, optionally only if it has the given model. */

T_object * building_at_person(T_object *object,char model)

{
  T_object *poVar1;
  T_object *poVar2;
  uint uVar3;
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  uVar3 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  poVar2 = (T_object *)0x0;
  if ((((*(byte *)((int)&game_state.cells[0].flags + uVar3 * 4 + 1) & 2) != 0) &&
      (poVar1 = object_by_id[(&game_state.cells[0].building)[uVar3 * 2] & 0x3ff], poVar2 = poVar1,
      model != '\0')) && (poVar2 = (T_object *)0x0, poVar1->model == model)) {
    return poVar1;
  }
  return poVar2;
}
