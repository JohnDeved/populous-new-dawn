#include "../original.h"

// 004bab10
/* Set up a shot by model: speed, picture, start and target */

void init_shot(T_object *object)

{
  undefined4 uVar1;
  byte bVar2;
  undefined2 local_4;
  undefined2 local_2;

  switch(object->model) {
  case 1:
    object->field_0x7f = 4;
    object->speed = 0x578;
    *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object->x;
    *(short *)&object->field_0x7a = object->height;
    *(undefined2 *)&object->field_0x6a = 0x14;
    cell_to_sky_point(CONCAT22(object->tribe >> 7,game_state.tribes[object->tribe].cast_cell),
                      &local_4);
    *(undefined2 *)&object->field_0x70 = local_4;
    *(undefined2 *)&object->field_0x72 = local_2;
    bVar2 = 1;
    *(undefined2 *)&object->field_0x74 = 0xa80;
    if (object->model == 2) {
      bVar2 = 2;
    }
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar2;
      init_object_state(object);
      return;
    }
    break;
  case 2:
    object->field_0x7f = 4;
    object->speed = 0x578;
    *(undefined2 *)&object->field_0x6a = 0x14;
    *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object->x;
    *(short *)&object->field_0x7a = object->height;
    cell_to_sky_point(CONCAT22(object->tribe >> 7,game_state.tribes[object->tribe].cast_cell),
                      &local_4);
    *(undefined2 *)&object->field_0x70 = local_4;
    *(undefined2 *)&object->field_0x72 = local_2;
    bVar2 = 1;
    *(undefined2 *)&object->field_0x74 = 0xa80;
    if (object->model == 2) {
      bVar2 = 2;
    }
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar2;
      init_object_state(object);
      return;
    }
    break;
  case 3:
    insert_object_in_cell(object,&object->x);
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 3;
      init_object_state(object);
    }
    set_object_model(&object->sprite,0x29,0x599);
    object->speed = 1000;
    object->render_flags = object->render_flags & 0xbfff;
    PART(uVar1,0,2) = object->x;
    PART(uVar1,2,2) = object->y;
    *(undefined4 *)&object->field_0x76 = uVar1;
    object->flags4 = object->flags4 | 0x400000;
    *(short *)&object->field_0x7a = object->height;
    *(undefined2 *)&object->field_0x6a = 8;
    *(undefined2 *)&object->field_0x6c = 0x5c;
    tribe_sky_point(CONCAT31((int3)((uint)uVar1 >> 8),object->tribe),&object->field_0x70);
    move_object(object,(T_position *)&object->field_0x70);
    return;
  case 4:
    init_fireball_shot(object);
    return;
  case 5:
    *(undefined2 *)&object->field_0x6a = 9;
    *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object->x;
    *(short *)&object->field_0x7a = object->height;
    *(undefined2 *)&object->field_0x6c = 800;
    cell_to_sky_point(CONCAT22((short)((uint)(object->tribe * 0xb) >> 0x10),
                               game_state.tribes[object->tribe].cast_cell),&local_4);
    *(undefined2 *)&object->field_0x74 = 0xa80;
    *(undefined2 *)&object->field_0x70 = local_4;
    *(undefined2 *)&object->field_0x72 = local_2;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 5;
      init_object_state(object);
      return;
    }
    break;
  case 6:
    init_firewarrior_shot(object);
    return;
  case 7:
    launch_volcano_rock(object);
    return;
  case 8:
    launch_volcano_rock(object);
  }
  return;
}
