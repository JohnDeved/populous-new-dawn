#include "../original.h"

// 0050ccd0
/* Throw sparks in all directions; count, life, speed and height can be passed in */

void create_spark_burst(T_object *object)

{
  T_object *poVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  T_creation_args *pcVar5;
  short sVar6;
  uint uVar7;
  int iVar8;
  short local_c;
  T_object *local_4;

  local_4 = (T_object *)0x20;
  sVar6 = 0x5a;
  uVar7 = 2;
  iVar8 = 0;
  local_c = 0x3c;
  if ((object->flags2 & 0x400) == 0) {
    pcVar5 = (T_creation_args *)0x0;
  }
  else {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar5 = creation_args_top;
  }
  if (pcVar5 != (T_creation_args *)0x0) {
    local_c = (short)*(undefined4 *)pcVar5;
    uVar7 = *(uint *)&pcVar5->field_0x4;
    sVar6 = (short)*(undefined4 *)&pcVar5->field_0xc;
    iVar8 = *(int *)&pcVar5->field_0x10;
    local_4 = pcVar5->unit_ptr;
  }
  object->height = object->height + sVar6;
  sVar6 = (short)uVar7;
  if (0 < (int)local_4) {
    do {
      poVar1 = create_object(7,3,object->tribe,(T_position *)&object->x);
      if (poVar1 != (T_object *)0x0) {
        if ((object->flags4 & 0x100) == 0) {
          poVar1->flags4 = poVar1->flags4 & 0xfffffeff;
        }
        if (iVar8 == 1) {
          *(short *)&poVar1->field_0x6c = sVar6 + 1;
        }
        else if (iVar8 == 2) {
          *(short *)&poVar1->field_0x6c = sVar6 + 1;
          set_object_model(&poVar1->sprite,0x2b,0x4ba);
        }
        else {
          uVar2 = game_state.random * 0x24a1 + 0x24df;
          game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
          *(short *)&poVar1->field_0x6c = (short)(game_state.random % uVar7) + 1;
        }
        poVar1->speed = local_c;
        uVar3 = game_state.random * 0x24a1 + 0x24df;
        uVar2 = uVar3 >> 0xd;
        uVar4 = (uVar2 | uVar3 * 0x80000) * 0x24a1 + 0x24df;
        uVar3 = uVar4 >> 0xd;
        game_state.random = uVar3 | uVar4 * 0x80000;
        poVar1->turn_to_x = (ushort)uVar3 & 0x7ff;
        poVar1->turn_to_y = (ushort)uVar2 & 0x7ff;
        uVar2 = poVar1->flags2;
        poVar1->flags2 = uVar2 | 0x1000;
        poVar1->flags2 = uVar2 | 0x1080;
      }
      local_4 = (T_object *)&local_4[-1].field_0xb2;
    } while (local_4 != (T_object *)0x0);
  }
  *(short *)&object->field_0x6c = sVar6;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 8;
  }
  return;
}
