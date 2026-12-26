#include "../original.h"

// 004a8950
/* Raise or sink a Head by 3 per turn */

void step_head_motion(T_object *param_1)

{
  byte bVar1;
  bool bVar2;
  short sVar3;
  int iVar4;
  short sVar5;

  bVar2 = false;
  bVar1 = param_1->state;
  if (param_1->substate == 0) {
    init_head_motion(param_1);
    param_1->substate = param_1->substate + 1;
    param_1->flags2 = param_1->flags2 | 0x100000;
  }
  if (*(short *)&param_1->field_0x7c != 0) {
    sVar3 = *(short *)&param_1->field_0x7c + -1;
    *(short *)&param_1->field_0x7c = sVar3;
    if (sVar3 < 1) {
      param_1->flags3 = param_1->flags3 | 0x400000;
      *(undefined2 *)&param_1->field_0x7c = 0;
    }
    return;
  }
  if (((param_1->counter & 0x1f) == 0) &&
     (play_sound(param_1,0x9f,0), (param_1->counter & 0x1f) == 0)) {
    hit_around_head(param_1,'\x01');
  }
  sVar3 = *(short *)&param_1->field_0x86 + *(short *)&param_1->field_0x93;
  *(short *)&param_1->field_0x93 = sVar3;
  if (bVar1 == 0xb) {
    if (-1 < sVar3) {
      param_1->flags3 = param_1->flags3 & 0xffbfffff;
      *(undefined2 *)&param_1->field_0x93 = 0;
      param_1->flags2 = param_1->flags2 & 0xffefffff;
      hit_around_head(param_1,'\0');
      bVar1 = unit_type_array_scenery[param_1->model].first_state;
      if ((param_1->flags2 & 0x100000) == 0) {
        empty_unit_function(param_1);
        param_1->state = bVar1;
        init_object_state(param_1);
      }
    }
  }
  else {
    if (param_1->model == 9) {
      switch(param_1->field_0x97) {
      case 1:
        sVar5 = -700;
        break;
      case 2:
        sVar5 = -600;
        break;
      case 3:
        sVar5 = -0x226;
        break;
      case 4:
        sVar5 = -0x226;
        break;
      default:
        sVar5 = -0x226;
      }
    }
    else {
      sVar5 = unit_type_array_scenery[param_1->model].sink_depth;
    }
    if (sVar3 <= sVar5) {
      param_1->flags3 = param_1->flags3 & 0xffbfffff;
      param_1->flags2 = param_1->flags2 & 0xffefffff;
      bVar2 = true;
    }
  }
  if (bVar2) {
    remove_scenery(param_1);
    return;
  }
  iVar4 = calc_point_height(param_1->x,param_1->y);
  param_1->height = *(short *)&param_1->field_0x93 + (short)iVar4;
  return;
}
