#include "../original.h"

// 004edbd0
/* Take a free record from the 160 short-lived ones and set it up by class and model */

T_object * __cdecl
create_secondary_object(byte unit_class,byte unit_type,byte tribe_index,T_position *pos)

{
  T_object **ppoVar1;
  ushort uVar2;
  T_object *poVar3;
  T_object *poVar4;
  T_object *object;
  int iVar5;
  T_object *poVar6;

  object = free_secondary_objects;
  if (free_secondary_objects == (T_object *)0x0) {
    if (has_creation_args != 0) {
      creation_args_top = creation_args_top + -1;
      has_creation_args = 0;
    }
    return (T_object *)0x0;
  }
  ppoVar1 = &free_secondary_objects->next;
  if (free_secondary_objects->previous == (T_object *)0x0) {
    free_secondary_objects = *ppoVar1;
  }
  else {
    free_secondary_objects->previous->next = *ppoVar1;
  }
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = object->previous;
  }
  object->previous = (T_object *)0x0;
  *ppoVar1 = secondary_objects_active;
  secondary_objects_active = object;
  if (*ppoVar1 != (T_object *)0x0) {
    (*ppoVar1)->previous = object;
  }
  uVar2 = object->id;
  poVar3 = *ppoVar1;
  poVar4 = object->previous;
  poVar6 = object;
  for (iVar5 = 0x2c; iVar5 != 0; iVar5 = iVar5 + -1) {
    poVar6->previous = (T_object *)0x0;
    poVar6 = (T_object *)&poVar6->next;
  }
  *(undefined2 *)&poVar6->previous = 0;
  *(undefined1 *)((int)&poVar6->previous + 2) = 0;
  object->id = uVar2;
  *ppoVar1 = poVar3;
  object->previous = poVar4;
  secondary_object_count = secondary_object_count + 1;
  object->counter = game_state.class_counters[unit_class];
  object->class = unit_class;
  object->model = unit_type;
  object->tribe = tribe_index;
  uVar2 = pos->y;
  object->x = pos->x;
  object->y = uVar2;
  object->height = pos->height;
  if (create_bare_object == 0) {
    if (has_creation_args != 0) {
      object->flags2 = object->flags2 | 0x400;
      has_creation_args = 0;
    }
    init_object_type(object);
    return object;
  }
  create_bare_object = 0;
  return object;
}
