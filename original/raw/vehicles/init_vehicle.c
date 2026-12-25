#include "../original.h"

// 004631b0
/* Set up a new boat or balloon: place it, set its physics and first state */

void init_vehicle(T_vehicle *object)

{
  byte *pbVar1;
  byte bVar2;
  uint uVar3;
  T_creation_args *pcVar4;

  if ((object->flags2 & 0x400) == 0) {
    pcVar4 = (T_creation_args *)0x0;
  }
  else {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar4 = creation_args_top;
  }
  if ((pcVar4 != (T_creation_args *)0x0) && (*(int *)pcVar4 != 0)) {
    object->navigation_flags = object->navigation_flags | 0x200000;
  }
  object->flags4 = object->flags4 | 0x100;
  uVar3 = object->flags3;
  object->flags3 = uVar3 | 0x100000;
  object->flags3 = uVar3 | 0x100100;
  switch(object->model) {
  case 1:
    boat_count = boat_count + 1;
    place_new_vehicle(object);
    object->physics = 0xc;
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x80;
    bVar2 = unit_type_array_vehicle[object->model].rest_state;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar2;
      init_object_state((T_object *)object);
      return;
    }
    break;
  case 2:
    boat_count = boat_count + 1;
    place_new_vehicle(object);
    object->physics = 0xc;
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x80;
    bVar2 = unit_type_array_vehicle[object->model].rest_state;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar2;
      init_object_state((T_object *)object);
      return;
    }
    break;
  case 3:
    balloon_count = balloon_count + 1;
    object->navigation_flags = object->navigation_flags | 0x200000;
    place_new_vehicle(object);
    object->physics = 0xd;
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x80;
    bVar2 = unit_type_array_vehicle[object->model].rest_state;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar2;
      init_object_state((T_object *)object);
      return;
    }
    break;
  case 4:
    balloon_count = balloon_count + 1;
    object->navigation_flags = object->navigation_flags | 0x200000;
    place_new_vehicle(object);
    object->physics = 0xd;
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x80;
    bVar2 = unit_type_array_vehicle[object->model].rest_state;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar2;
      init_object_state((T_object *)object);
    }
  }
  return;
}
