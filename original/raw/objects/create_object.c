#include "../original.h"

// 004ed8a0
/* Take a free record from the low or high bank and set it up by class and model */

T_object * create_object(byte unit_class,byte unit_type,byte tribe_index,T_position *pos)

{
  ushort uVar1;
  T_object *poVar2;
  T_object *poVar3;
  int iVar4;
  uint uVar5;
  T_object **ppoVar6;
  T_object *object;
  T_object *poVar7;
  bool bVar8;

  uVar5 = (uint)unit_class;
  bVar8 = false;
  if (((object_class_info[uVar5].bank_flags & 1) != 0) ||
     (((((object_class_info[uVar5].bank_flags & 0x40) != 0 && (uVar5 == 5)) &&
       (bVar8 = (unit_type_array_scenery[unit_type].flags & 0x1000000) != 0,
       (unit_type_array_scenery[unit_type].flags & 0x2000000) != 0)) &&
      (game_state.tree_bank_toggle = game_state.tree_bank_toggle + 1,
      (game_state.tree_bank_toggle & 1) != 0)))) {
    bVar8 = true;
  }
  if (!bVar8) {
    object = free_objects_high;
    if (object_count - object_count_low < 0x44d) goto LAB_004ed965;
    if ((object_class_info[uVar5].bank_flags & 2) == 0) {
      if ((free_objects_high != (T_object *)0x0) || ((object_class_info[uVar5].bank_flags & 4) == 0))
      goto LAB_004ed965;
    }
    else if ((0x250 < object_count_low) || (free_objects_low == (T_object *)0x0)) goto LAB_004ed965;
  }
  object = free_objects_low;
LAB_004ed965:
  if (object == (T_object *)0x0) {
    if (has_creation_args != 0) {
      creation_args_top = creation_args_top + -1;
      has_creation_args = 0;
    }
  }
  else {
    poVar2 = object->previous;
    if (object->id < 0x280) {
      if (poVar2 == (T_object *)0x0) {
        free_objects_low = object->next;
      }
      else {
        poVar2->next = object->next;
      }
    }
    else if (poVar2 == (T_object *)0x0) {
      free_objects_high = object->next;
    }
    else {
      poVar2->next = object->next;
    }
    ppoVar6 = &object->next;
    if (*ppoVar6 != (T_object *)0x0) {
      (*ppoVar6)->previous = object->previous;
    }
    object->previous = (T_object *)0x0;
    *ppoVar6 = objects_active;
    objects_active = object;
    if (*ppoVar6 != (T_object *)0x0) {
      (*ppoVar6)->previous = object;
    }
    poVar2 = *ppoVar6;
    poVar3 = object->previous;
    uVar1 = object->id;
    poVar7 = object;
    for (iVar4 = 0x2c; iVar4 != 0; iVar4 = iVar4 + -1) {
      poVar7->previous = (T_object *)0x0;
      poVar7 = (T_object *)&poVar7->next;
    }
    *(undefined2 *)&poVar7->previous = 0;
    *(undefined1 *)((int)&poVar7->previous + 2) = 0;
    object->id = uVar1;
    *ppoVar6 = poVar2;
    object->previous = poVar3;
    object_count = object_count + 1;
    if (object->id < 0x280) {
      object_count_low = object_count_low + 1;
    }
    game_state.units_allocated = game_state.units_allocated + 1;
    object->counter = game_state.class_counters[uVar5];
    if ((object_class_info[uVar5].flags & 0x10) == 0) {
      game_state.class_counters[uVar5] = game_state.class_counters[uVar5] + 1;
    }
    object->class = unit_class;
    object->model = unit_type;
    object->tribe = tribe_index;
    uVar1 = pos->y;
    object->x = pos->x;
    object->y = uVar1;
    object->height = pos->height;
    object->flags2 = 0;
    object->flags4 = 0;
    object->flags3 = 0;
    object->velocity_x = 0;
    object->velocity_y = 0;
    object->velocity_height = 0;
    object->angle_change = 0;
    object->visit_stamp = frame_counter;
    if (create_bare_object == 0) {
      if (has_creation_args != 0) {
        object->flags2 = object->flags2 | 0x400;
        has_creation_args = 0;
      }
      init_object_type(object);
    }
  }
  create_bare_object = 0;
  return object;
}
