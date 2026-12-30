#include "../original.h"

// 0050beb0
/* Switch a trail to its second picture */

void start_second_trail_phase(T_object *param_1,char param_2,byte param_3,ushort param_4)

{
  byte *pbVar1;
  ushort uVar2;

  if ((param_1->flags4 & 0x200) != 0) {
    delete_object(param_1);
    return;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 4;
    init_object_state(param_1);
  }
  uVar2 = param_1->render_flags;
  set_object_model(&param_1->sprite,param_3,param_4);
  if ((uVar2 & 0x4000) == 0) {
    param_1->render_flags = param_1->render_flags & 0xbfff;
  }
  else {
    pbVar1 = (byte *)((int)&param_1->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x40;
  }
  if ((uVar2 & 0x10) == 0) {
    param_1->render_flags = param_1->render_flags & 0xffef;
  }
  else {
    *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x10;
  }
  if ((uVar2 & 0x40) == 0) {
    param_1->render_flags = param_1->render_flags & 0xffbf;
  }
  else {
    *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x40;
  }
  param_1->frame_time = 0;
  param_1->render_flags = param_1->render_flags & 0x7fff;
  param_1->flags2 = param_1->flags2 & 0xefffffff;
  *(short *)&param_1->field_0x6c = param_2 + -1;
  return;
}
