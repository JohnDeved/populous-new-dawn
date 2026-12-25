#include "../original.h"

// 0051df90
/* Move one person of each side to a new fight when both sides have two */

T_object * split_melee_group(int param_1)

{
  byte bVar1;
  byte bVar2;
  ushort uVar3;
  char cVar4;
  char cVar5;
  uint uVar6;
  T_object *poVar7;
  T_object *poVar8;
  char local_14;
  char local_13;
  T_object *local_10;
  byte abStack_8 [4];
  T_object *local_4;

  local_13 = -1;
  poVar7 = (T_object *)0x0;
  local_14 = -1;
  bVar1 = *(byte *)(param_1 + 0x69);
  bVar2 = *(byte *)(param_1 + 0x6a);
  uVar6 = (uint)bVar1;
  cVar5 = '\0';
  abStack_8[uVar6] = 0;
  abStack_8[bVar2] = 0;
  do {
    uVar3 = *(ushort *)(param_1 + 0x70 + cVar5 * 2);
    if (uVar3 != 0) {
      abStack_8[object_by_id[uVar3]->tribe] = abStack_8[object_by_id[uVar3]->tribe] + 1;
    }
    cVar5 = cVar5 + '\x01';
  } while (cVar5 < '\x06');
  if ((1 < abStack_8[uVar6]) && (1 < abStack_8[bVar2])) {
    cVar5 = '\0';
    do {
      uVar3 = *(ushort *)(param_1 + 0x70 + cVar5 * 2);
      poVar8 = local_4;
      cVar4 = local_13;
      if (uVar3 != 0) {
        poVar7 = object_by_id[uVar3];
        poVar8 = poVar7;
        cVar4 = cVar5;
        if (((int)poVar7->tribe != uVar6) &&
           (poVar8 = local_4, cVar4 = local_13, (int)poVar7->tribe == (uint)bVar2)) {
          local_14 = cVar5;
          local_10 = poVar7;
        }
      }
      local_13 = cVar4;
      cVar5 = cVar5 + '\x01';
      local_4 = poVar8;
    } while (cVar5 < '\x06');
    poVar7 = create_object(10,8,0xff,(T_position *)(param_1 + 0x3d));
    if (poVar7 == (T_object *)0x0) {
      leave_fight(poVar8);
      leave_fight(local_10);
    }
    else {
      poVar7->field_0x68 = 2;
      poVar7->field_0x69 = bVar1;
      poVar7->field_0x6a = bVar2;
      *(undefined2 *)&poVar7->field_0x70 = *(undefined2 *)(param_1 + 0x70 + local_13 * 2);
      *(undefined2 *)&poVar7->field_0x72 = *(undefined2 *)(param_1 + 0x70 + local_14 * 2);
      *(undefined2 *)(param_1 + 0x6c) = 0;
      *(ushort *)&poVar8->field_0x9d = poVar7->id;
      *(ushort *)&local_10->field_0x9d = poVar7->id;
      poVar8->substate = 0;
      poVar8->flags2 = poVar8->flags2 | 0x40000000;
      local_10->substate = 0;
      local_10->flags2 = local_10->flags2 | 0x40000000;
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
      poVar7->angle = (ushort)((ulonglong)game_state.random % 0x168);
    }
    *(char *)(param_1 + 0x68) = *(char *)(param_1 + 0x68) + -2;
    *(undefined2 *)(param_1 + 0x70 + local_13 * 2) = 0;
    *(undefined2 *)(param_1 + 0x70 + local_14 * 2) = 0;
  }
  return poVar7;
}
