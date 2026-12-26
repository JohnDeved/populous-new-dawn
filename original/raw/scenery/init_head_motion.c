#include "../original.h"

// 004a8860
/* Start height and speed of a rising or sinking Head */

void init_head_motion(T_object *object)

{
  byte bVar1;
  short sVar2;
  int iVar3;

  bVar1 = object->model;
  object->substate = 0;
  if (object->field_0x97 == '\x05') {
    *(undefined2 *)&object->field_0x7c = 0x80;
  }
  else {
    object->flags3 = object->flags3 | 0x400000;
    *(undefined2 *)&object->field_0x7c = 0;
  }
  if (object->state == 0xb) {
    *(short *)&object->field_0x86 = -unit_type_array_scenery[bVar1].sink_step;
    if (bVar1 == 9) {
      switch(object->field_0x97) {
      case 1:
        sVar2 = -700;
        break;
      case 2:
        sVar2 = -600;
        break;
      case 3:
        sVar2 = -0x226;
        break;
      case 4:
        sVar2 = -0x226;
        break;
      default:
        sVar2 = -0x226;
      }
    }
    else {
      sVar2 = unit_type_array_scenery[bVar1].sink_depth;
    }
    *(short *)&object->field_0x93 = sVar2;
  }
  else {
    *(short *)&object->field_0x86 = unit_type_array_scenery[bVar1].sink_step;
    *(undefined2 *)&object->field_0x93 = 0;
  }
  iVar3 = calc_point_height(object->x,object->y);
  object->height = *(short *)&object->field_0x93 + (short)iVar3;
  return;
}
