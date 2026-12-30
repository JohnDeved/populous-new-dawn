#include "../original.h"

// 004b9d50
/* List the cells a building stands on (mask bit 1) */

void footprint_cells(uint param_1,ushort param_2,int param_3,int *param_4)

{
  byte bVar1;
  uint uVar2;
  uint uVar3;
  int iVar4;
  ushort *puVar5;
  ushort *puVar6;
  int iVar7;
  T_shape_entry *psVar8;
  byte *pbVar9;
  undefined1 local_c;
  undefined2 local_a;

  iVar4 = 0;
  iVar7 = 0;
  psVar8 = shapes + (param_1 & 0xffff);
  bVar1 = psVar8->width;
  pbVar9 = psVar8->mask;
  local_a = param_2;
  for (uVar2 = (uint)psVar8->depth; uVar2 != 0; uVar2 = uVar2 - 1) {
    if (bVar1 != 0) {
      uVar3 = (uint)bVar1;
      puVar5 = (ushort *)(param_3 + 4 + iVar7 * 8);
      do {
        puVar6 = puVar5;
        if ((*pbVar9 & 1) != 0) {
          *puVar5 = local_a;
          puVar6 = puVar5 + 4;
          iVar7 = iVar7 + 1;
          iVar4 = iVar4 + 1;
          *(uint *)(puVar5 + -2) = ((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4 + 0x8a03e4;
          *(byte *)(puVar5 + 1) = *pbVar9;
        }
        local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
        pbVar9 = pbVar9 + 1;
        uVar3 = uVar3 - 1;
        puVar5 = puVar6;
      } while (uVar3 != 0);
    }
    local_c = (undefined1)param_2;
    local_a = CONCAT11(PART(local_a,1,1) + '\x02',local_c);
  }
  *param_4 = iVar4;
  return;
}
