#include "../original.h"

// 004fa530
/* Set up a class 6 object by model: light, reward, trigger, workpiece, hut annex, reward picture */

void init_general_object(T_object *object)

{
  short sVar1;
  T_creation_args *pcVar2;
  int iVar3;
  uint local_4;

  switch(object->model) {
  case 1:
    object->tribe = -1;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 1;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,0,0xe);
    *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
    object->flags2 = object->flags2 | 0x10000000;
    add_terrain_light(object,10,5,0);
    return;
  case 2:
    init_reward(object);
    return;
  case 3:
    object->tribe = -1;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,2,0xd);
    return;
  case 4:
    object->tribe = -1;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 2;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,2,0xd);
    return;
  case 5:
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 3;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,0,0);
    return;
  case 6:
    init_trigger(object);
    return;
  case 7:
    iVar3 = 1;
    object->tribe = -1;
    if ((object->flags2 & 0x400) == 0) {
      pcVar2 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar2 = creation_args_top;
    }
    if (pcVar2 != (T_creation_args *)0x0) {
      iVar3 = *(int *)pcVar2;
    }
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 6;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    set_object_model(&object->sprite,10,unit_type_array_vehicle[iVar3].mesh);
    object->render_flags = object->render_flags & 0xff7f;
    init_workpiece(object);
    return;
  case 8:
    insert_object_in_cell(object,&object->x);
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 9;
      init_object_state(object);
      return;
    }
    break;
  case 9:
    init_hut_annex(object);
    return;
  case 10:
    object->tribe = -1;
    object->substate = 0;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 8;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    iVar3 = calc_point_height(object->x,object->y);
    object->height = (short)iVar3;
    object->flags4 = object->flags4 & 0xfffffbff;
    sVar1 = reward_display_point(object,&local_4);
    object->height = object->height + sVar1;
  }
  return;
}
