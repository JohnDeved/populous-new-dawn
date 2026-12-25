#include "../original.h"

// 0049a3f0
/* Next cell of a running search */

char next_search_cell(byte index,uint *x_out,uint *y_out)

{
  int iVar1;
  byte bVar2;
  byte bVar3;
  uint uVar4;
  int iVar5;
  uint uVar6;
  uint uVar7;
  short sVar8;
  char local_5;
  uint local_4;

  uVar4 = (uint)index;
  local_5 = '\x01';
  uVar7 = local_4;
  if (cell_search_ARRAY_0089290d[uVar4].type == 1) {
    switch(cell_search_ARRAY_0089290d[uVar4].field_0x5) {
    case 0:
      local_4 = (int)*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 -
                (uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4;
      uVar7 = (uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4;
      break;
    case 1:
      local_4 = (uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4;
      uVar7 = local_4 - (int)*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6;
      break;
    case 2:
      local_4 = (uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4 -
                (int)*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6;
      uVar7 = -(uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4;
      break;
    case 3:
      local_4 = -(uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4;
      uVar7 = (int)*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 -
              (uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4;
    }
    sVar8 = *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 + 1;
    *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 = sVar8;
    if ((int)((uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x4 * 2) <= (int)sVar8) {
      *(undefined2 *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 = 0;
      bVar3 = cell_search_ARRAY_0089290d[uVar4].field_0x5 + 1;
      cell_search_ARRAY_0089290d[uVar4].field_0x5 = bVar3;
      if (3 < bVar3) {
        cell_search_ARRAY_0089290d[uVar4].field_0x5 = 0;
        bVar3 = cell_search_ARRAY_0089290d[uVar4].field_0x4 + 1;
        cell_search_ARRAY_0089290d[uVar4].field_0x4 = bVar3;
        if ((byte)cell_search_ARRAY_0089290d[uVar4].field_0x3 < bVar3) {
          local_5 = '\0';
        }
      }
    }
  }
  else if (cell_search_ARRAY_0089290d[uVar4].type == 2) {
    uVar6 = (uint)(char)mwsearch_mem[*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0xa + 0x80];
    uVar7 = (uint)(char)mwsearch_mem[*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0xa + 0x81];
    bVar3 = cell_search_ARRAY_0089290d[uVar4].field_0x2;
    sVar8 = *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 + 1;
    *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 = sVar8;
    local_4 = (uint)(byte)cell_search_ARRAY_0089290d[uVar4].field_0x2;
    if (*(short *)(mwsearch_mem + local_4 * 4 + 2) < sVar8) {
      bVar3 = cell_search_ARRAY_0089290d[uVar4].field_0x2 + 1;
      cell_search_ARRAY_0089290d[uVar4].field_0x2 = bVar3;
      if ((byte)cell_search_ARRAY_0089290d[uVar4].field_0x3 < bVar3) {
        local_5 = '\0';
        local_4 = uVar6;
      }
      else {
        *(undefined2 *)&cell_search_ARRAY_0089290d[uVar4].field_0x6 = 0;
        iVar1 = (uint)bVar3 * 4;
        *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x8 =
             *(short *)(mwsearch_mem + (uint)bVar3 * 4 + 2) * 2 + *(short *)(mwsearch_mem + iVar1);
        iVar5 = (int)*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x4 *
                (int)*(short *)(mwsearch_mem + iVar1 + 2);
        *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0xa =
             (short)((int)(iVar5 + (iVar5 >> 0x1f & 0x7ffU)) >> 0xb) * 2 +
             *(short *)(mwsearch_mem + iVar1);
        local_4 = uVar6;
      }
    }
    else {
      sVar8 = *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0xa + 2;
      *(short *)&cell_search_ARRAY_0089290d[uVar4].field_0xa = sVar8;
      local_4 = uVar6;
      if (*(short *)&cell_search_ARRAY_0089290d[uVar4].field_0x8 <= sVar8) {
        bVar2 = (mwsearch_mem + (uint)bVar3 * 4)[1];
        cell_search_ARRAY_0089290d[uVar4].field_0xa = (mwsearch_mem + (uint)bVar3 * 4)[0];
        cell_search_ARRAY_0089290d[uVar4].field_0xb = bVar2;
      }
    }
  }
  if (local_5 != '\0') {
    *x_out = local_4;
    *y_out = uVar7;
  }
  return local_5;
}
