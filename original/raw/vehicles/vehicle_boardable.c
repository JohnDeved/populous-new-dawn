#include "../original.h"

// 00465650
/* Test whether a vehicle is intact, slow and at a place where people can board */

undefined1 vehicle_boardable(T_object *object)

{
  uint *puVar1;
  byte bVar2;
  undefined1 uVar3;
  uint uVar4;
  undefined2 local_2;

  uVar3 = 0;
  if ((object->field_0x94 & 1) == 0) {
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    uVar4 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
    puVar1 = &game_state.cells[0].flags + uVar4;
    bVar2 = (&game_state.cells[0].category)[uVar4 * 4];
    if ((unit_type_array_vehicle[object->model].flags & 1) == 0) {
      if ((((terrain_categories[bVar2 & 0xf].kind & 0x3c) != 0) && ((*puVar1 & 0x100004) == 0)) &&
         (uVar3 = 1, movement_types[object->physics].speed <= object->speed)) {
        return 0;
      }
    }
    else if ((((terrain_categories[bVar2 & 0xf].kind & 0x3d) != 0) && ((*puVar1 & 0x100204) == 0))
            && (uVar3 = 1, movement_types[object->physics].speed <= object->speed)) {
      uVar3 = 0;
    }
  }
  return uVar3;
}
