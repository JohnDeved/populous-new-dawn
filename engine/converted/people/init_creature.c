#include "../original.h"

// 00445940
/* Set up a creature by model: count it, physics row, first state, sprite, height and traits */

void init_creature(T_object *object)

{
  int iVar1;

  object->flags3 = object->flags3 | 0x100;
  object->flags4 = object->flags4 | 0x100;
  **(int **)(unit_type_creature_ARRAY_005a7848 + object->model) =
       **(int **)(unit_type_creature_ARRAY_005a7848 + object->model) + 1;
  switch(object->model) {
  case 1:
    object->tribe = -1;
    object->physics = 3;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,6,0);
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    set_creature_animation(object);
    init_creature_traits(object);
    return;
  case 2:
    object->tribe = -1;
    object->physics = 4;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,6,0);
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    set_creature_animation(object);
    init_creature_traits(object);
    return;
  case 3:
    object->tribe = -1;
    object->physics = 5;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,6,0);
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    set_creature_animation(object);
    init_creature_traits(object);
    return;
  case 4:
    init_eagle(object);
    return;
  case 5:
    object->tribe = -1;
    object->physics = 7;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,6,0);
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    set_creature_animation(object);
    init_creature_traits(object);
    return;
  case 6:
    object->tribe = -1;
    object->physics = 8;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,6,0);
    put_object_on_ground(object);
    set_creature_animation(object);
    init_creature_traits(object);
    return;
  case 7:
    object->tribe = -1;
    object->physics = 9;
    change_object_state(object,2);
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,6,0);
    put_object_on_ground(object);
    set_creature_animation(object);
    init_creature_traits(object);
  }
  return;
}
