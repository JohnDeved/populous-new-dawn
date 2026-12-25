#include "../original.h"

// 004ee1e0
/* Take a short-lived object off the map, free its record at once and remove its light */

void free_secondary_object(T_object *param_1)

{
  ushort *puVar1;
  T_object **ppoVar2;
  int iVar3;
  T_terrain_light *ptVar4;
  undefined2 local_2;

  if ((param_1->flags2 & 0x20000) != 0) {
    local_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
    puVar1 = &param_1->cell_next;
    if (param_1->cell_previous == 0) {
      (&game_state.cells[0].first_object)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] = *puVar1;
    }
    else {
      object_by_id[param_1->cell_previous]->cell_next = *puVar1;
    }
    if (*puVar1 != 0) {
      object_by_id[*puVar1]->cell_previous = param_1->cell_previous;
    }
    param_1->flags2 = param_1->flags2 & 0xfffdffff;
  }
  ppoVar2 = &param_1->next;
  secondary_object_count = secondary_object_count + -1;
  param_1->class = 0;
  if (param_1->previous == (T_object *)0x0) {
    secondary_objects_active = *ppoVar2;
  }
  else {
    param_1->previous->next = *ppoVar2;
  }
  if (*ppoVar2 != (T_object *)0x0) {
    (*ppoVar2)->previous = param_1->previous;
  }
  param_1->previous = (T_object *)0x0;
  *ppoVar2 = free_secondary_objects;
  free_secondary_objects = param_1;
  if (*ppoVar2 != (T_object *)0x0) {
    (*ppoVar2)->previous = param_1;
  }
  if ((param_1->flags2 & 0x4000000) != 0) {
    iVar3 = 0;
    ptVar4 = game_state.lights;
    while ((ptVar4->enabled & ptVar4->object_id == param_1->id) == 0) {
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
