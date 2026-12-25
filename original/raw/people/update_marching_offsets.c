#include "../original.h"

// 00501700
/* Recompute the places of a marching formation for its present heading. */

void update_marching_offsets(T_person *person)

{
  ushort uVar1;
  short sVar2;
  short sVar3;
  undefined4 uVar4;
  int iVar5;
  byte *pbVar6;
  int iVar7;
  short *psVar8;
  int iVar9;
  char local_1c;
  char cStack_1a;
  T_position local_14;
  int local_c;
  T_position local_8;

  if (person->morph != 1) {
    iVar7 = 0;
    uVar1 = person->heading;
    PART(uVar4,0,2) = person->x;
    PART(uVar4,2,2) = person->y;
    sVar2 = person->height;
    local_c = 4;
    pbVar6 = &person->resting_slot;
    do {
      PART(local_8,0,4) = uVar4;
      local_8.height = sVar2;
      if (iVar7 != 0) {
        move_by_angle(&local_8,uVar1 + 0x400 & 0x7ff,(short)iVar7);
      }
      iVar7 = iVar7 + 0x12;
      local_1c = (char)(ushort)uVar4;
      *pbVar6 = (char)local_8.x - local_1c;
      cStack_1a = (char)PART(uVar4,2,2);
      pbVar6[1] = (char)local_8.y - cStack_1a;
      local_14.x = local_8.x;
      local_14.y = local_8.y;
      local_14.height = local_8.height;
      move_by_angle(&local_14,person->heading - 0x200 & 0x7ff,0x12);
      pbVar6[2] = (char)local_14.x - local_1c;
      pbVar6[3] = (char)local_14.y - cStack_1a;
      local_14.x = local_8.x;
      local_14.y = local_8.y;
      local_14.height = local_8.height;
      move_by_angle(&local_14,person->heading + 0x200 & 0x7ff,0x12);
      pbVar6[4] = (char)local_14.x - local_1c;
      pbVar6[5] = (char)local_14.y - cStack_1a;
      local_c = local_c + -1;
      pbVar6 = pbVar6 + 6;
    } while (local_c != 0);
    return;
  }
  iVar9 = 0xc;
  iVar7 = *(int *)(maybe_sin + (short)person->heading * 4);
  iVar5 = *(int *)(maybe_cos + (short)person->heading * 4);
  pbVar6 = &person->resting_slot;
  psVar8 = triangle_formation_offsets;
  do {
    sVar2 = psVar8[1];
    sVar3 = *psVar8;
    iVar9 = iVar9 + -1;
    *pbVar6 = (byte)((uint)(iVar7 * sVar2 + iVar5 * sVar3) >> 0x10);
    pbVar6[1] = (char)((uint)(iVar5 * sVar2 - iVar7 * sVar3) >> 0x10);
    pbVar6 = pbVar6 + 2;
    psVar8 = psVar8 + 2;
  } while (iVar9 != 0);
  return;
}
