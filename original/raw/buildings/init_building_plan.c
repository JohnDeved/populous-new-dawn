#include "../original.h"

// 004b8070
/* Set up a building plan */

void init_building_plan(T_object *object)

{
  uint *puVar1;
  T_creation_args *pcVar2;
  undefined2 local_6;
  struct __attribute__((packed)) { undefined1 local_4; undefined1 uStack_3; undefined2 local_2; } frame_4;
  undefined1 uStack_1;

  if (object->model == 1) {
    insert_object_in_cell(object,&object->x);
    *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
    if ((object->flags2 & 0x400) == 0) {
      pcVar2 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar2 = creation_args_top;
    }
    if (pcVar2 != (T_creation_args *)0x0) {
      object->field_0x9b = *(undefined1 *)pcVar2;
      *(short *)&object->field_0x68 = (short)*(undefined4 *)&pcVar2->field_0x4;
      object->field_0x9e = *(undefined1 *)&pcVar2->unit_ptr;
      object->field_0x9f = pcVar2->field_0xc;
    }
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 1;
      init_object_state(object);
    }
    building_plan_outside_point(object,&frame_4.local_4);
    local_6 = CONCAT11(uStack_1,frame_4.uStack_3);
    puVar1 = &game_state.cells[0].flags + ((local_6 & 0xfe) * 2 | local_6 & 0xfe00);
    *puVar1 = *puVar1 | 0x4000;
    object->field_0xa0 = 0xff;
  }
  return;
}
