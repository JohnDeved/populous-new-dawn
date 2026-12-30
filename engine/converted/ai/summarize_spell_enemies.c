#include "../original.h"

// 004f4030
/* Count enemies in an area and the force needed */

void summarize_spell_enemies(T_tribe *param_1,int param_2,undefined2 param_3,int param_4,int param_5)

{
  byte bVar1;
  ushort uVar2;
  T_object *poVar3;
  byte bVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  char local_c;
  char cStack_b;
  undefined2 local_a;

  *(undefined2 *)(param_2 + 0x12) = 0;
  *(undefined2 *)(param_2 + 0x14) = 0;
  *(undefined4 *)(param_2 + 4) = 0;
  *(undefined2 *)(param_2 + 0x18) = 0;
  *(undefined2 *)(param_2 + 0x16) = 0;
  *(undefined2 *)(param_2 + 0x22) = 0;
  local_c = (char)param_3;
  cStack_b = (char)((ushort)param_3 >> 8);
  cStack_b = cStack_b + (char)param_4 * -2;
  iVar6 = param_4 * 2 + 1;
  for (iVar5 = iVar6; local_a = CONCAT11(cStack_b,local_c + (char)param_4 * -2), iVar7 = iVar6,
      iVar5 != 0; iVar5 = iVar5 + -1) {
    for (; iVar7 != 0; iVar7 = iVar7 + -1) {
      for (poVar3 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
          poVar3 != (T_object *)0x0; poVar3 = object_by_id[poVar3->cell_next]) {
        if (poVar3->class == 1) {
          bVar4 = param_1->index;
          if (((bVar4 == 0xff) || (bVar1 = poVar3->tribe, bVar1 == 0xff)) || (bVar4 == bVar1)) {
            bVar4 = 1;
          }
          else {
            bVar4 = game_state.alliances[(char)bVar4] & '\x01' << (bVar1 & 0x1f);
          }
          if ((bVar4 == 0) && ((poVar3->flags4 & 0x1000) == 0)) {
            switch(poVar3->model) {
            case 2:
            case 5:
              *(short *)(param_2 + 0x12) = *(short *)(param_2 + 0x12) + 1;
              break;
            case 3:
            case 7:
              *(short *)(param_2 + 0x14) = *(short *)(param_2 + 0x14) + 1;
              break;
            case 4:
              *(short *)(param_2 + 0x18) = *(short *)(param_2 + 0x18) + 1;
              break;
            case 6:
              *(short *)(param_2 + 0x16) = *(short *)(param_2 + 0x16) + 1;
            }
            bVar4 = person_types[poVar3->model].spell_weight;
            *(short *)(param_2 + 0x22) = *(short *)(param_2 + 0x22) + 1;
            *(int *)(param_2 + 4) = *(int *)(param_2 + 4) + (uint)bVar4;
          }
        }
      }
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    cStack_b = PART(local_a,1,1) + '\x02';
  }
  if ((param_5 != 0) && (uVar2 = *(ushort *)(param_2 + 0x18), uVar2 != 0)) {
    iVar6 = (int)(short)param_1->people_by_model[4];
    if (iVar6 == 0) {
      if (param_1->people_by_model[6] == 0) {
        *(undefined2 *)(param_2 + 0x22) = 0;
      }
      else {
        *(short *)(param_2 + 0x16) = *(short *)(param_2 + 0x16) + uVar2;
      }
    }
    if ((game_state.computer_attributes[param_1->index][0x2e] == 0) && (iVar6 < (int)(uint)uVar2)) {
      iVar5 = committed_training(param_1,5,-1);
      iVar5 = ((uint)uVar2 - iVar6) - iVar5;
      if (iVar5 < 0) {
        iVar5 = 0;
      }
      iVar6 = (short)param_1->people_by_model[2] + -10;
      if (iVar6 < 0) {
        iVar6 = 0;
      }
      if (iVar5 * 2 <= iVar6) {
        iVar6 = iVar5 * 2;
      }
      if (iVar6 != 0) {
        request_training_now(param_1,iVar6,4);
      }
    }
  }
  *(undefined2 *)(param_2 + 0x1a) = 0;
  *(short *)(param_2 + 0x1c) =
       (short)((((uint)(*(ushort *)(param_2 + 0x12) >> 2) + (uint)*(ushort *)(param_2 + 0x14)) *
               0x85) / 100);
  *(short *)(param_2 + 0x1e) = (short)(((uint)*(ushort *)(param_2 + 0x16) * 0x85) / 100);
  *(short *)(param_2 + 0x20) =
       (short)((int)((uint)*(ushort *)(param_2 + 0x16) + (uint)*(ushort *)(param_2 + 0x14)) >> 2) +
       (short)(((uint)*(ushort *)(param_2 + 0x18) * 0x85) / 100);
  return;
}
