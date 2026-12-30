#include "../original.h"

// 0049bcf0
/* Position at a step of the spiral inside a tornado, slightly random and never lower than before */

void place_in_tornado(T_object *object,short *param_2,int param_3)

{
  short sVar1;
  uint uVar2;
  int iVar3;
  short sVar4;
  short sVar5;
  uint uVar6;
  short sVar7;

  sVar1 = param_2[2];
  uVar6 = param_3 * 0x143 & 0x7ff;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  sVar4 = (short)((ulonglong)game_state.random % 0x4bca >> 8) +
          (short)((uint)(param_3 * 0x4bca) >> 8) + -0x25;
  param_2[2] = sVar4;
  iVar3 = ((param_3 * 0x4bca >> 8) * 0xff) / 0x5a0;
  sVar7 = (short)((uint)(*(int *)(cosine_table + uVar6 * 4) * iVar3) >> 0x10);
  *param_2 = sVar7;
  sVar5 = (short)((uint)(*(int *)(sine_table + uVar6 * 4) * iVar3) >> 0x10);
  param_2[1] = sVar5;
  sVar4 = object->height + sVar4;
  param_2[2] = sVar4;
  *param_2 = object->x + sVar7;
  param_2[1] = object->y + sVar5;
  if (sVar4 < sVar1) {
    param_2[2] = sVar1;
  }
  return;
}
