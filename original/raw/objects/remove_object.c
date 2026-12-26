#include "../original.h"

// 004edcf0
/* Take an object off the map and mark it dying; it stays in its tribe's list until the next recount
    */

void remove_object(T_object *object)

{
  ushort *puVar1;
  T_object **ppoVar2;
  int iVar3;
  T_terrain_light *ptVar4;
  undefined2 local_2;

  if ((object->flags2 & 0x20000) != 0) {
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    puVar1 = &object->cell_next;
    if (object->cell_previous == 0) {
      (&game_state.cells[0].first_object)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] = *puVar1;
    }
    else {
      object_by_id[object->cell_previous]->cell_next = *puVar1;
    }
    if (*puVar1 != 0) {
      object_by_id[*puVar1]->cell_previous = object->cell_previous;
    }
    object->flags2 = object->flags2 & 0xfffdffff;
  }
  ppoVar2 = &object->next;
  object->class = 0;
  object->flags2 = object->flags2 | 1;
  if (object->previous == (T_object *)0x0) {
    objects_active = *ppoVar2;
  }
  else {
    object->previous->next = *ppoVar2;
  }
  if (*ppoVar2 != (T_object *)0x0) {
    (*ppoVar2)->previous = object->previous;
  }
  object->previous = (T_object *)0x0;
  *ppoVar2 = objects_dying;
  objects_dying = object;
  if (*ppoVar2 != (T_object *)0x0) {
    (*ppoVar2)->previous = object;
  }
  object->counter = 3;
  if ((object->flags2 & 0x4000000) != 0) {
    iVar3 = 0;
    ptVar4 = game_state.lights;
    while ((ptVar4->enabled & ptVar4->object_id == object->id) == 0) {
      iVar3 = iVar3 + 1;
      ptVar4 = ptVar4 + 1;
      if (0x31 < iVar3) {
        return;
      }
    }
    clear_terrain_light(ptVar4);
  }
  return;
}
