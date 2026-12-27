#include "../original.h"

// 0049a2f0
/* Take one of 15 slots for a search over the rings of data/mwsearch.dat (type 2); type 1, square
   rings, is never used */

byte start_cell_search(char type,ushort param_2,byte param_3,byte param_4)

{
  int iVar1;
  bool bVar2;
  int iVar3;
  byte bVar4;
  T_cell_search *pcVar5;

  bVar4 = 1;
  bVar2 = false;
  pcVar5 = cell_searches + 1;
  do {
    if (pcVar5->enabled == 0) {
      bVar2 = true;
      break;
    }
    bVar4 = bVar4 + 1;
    pcVar5 = pcVar5 + 1;
  } while (bVar4 < 0x10);
  if (bVar2) {
    pcVar5->enabled = 1;
    pcVar5->type = type;
    if (0x1f < param_3) {
      param_3 = 0x1f;
    }
    if (param_4 < param_3) {
      param_4 = param_3;
    }
    if (0x1f < param_4) {
      param_4 = 0x1f;
    }
    if (type == '\x01') {
      pcVar5->field_0x4 = param_3;
      pcVar5->field_0x2 = param_3;
      pcVar5->field_0x3 = param_4;
      *(undefined2 *)&pcVar5->field_0x6 = 0;
      pcVar5->field_0x5 = 3;
    }
    else if (type == '\x02') {
      pcVar5->field_0x2 = param_3;
      pcVar5->field_0x3 = param_4;
      *(ushort *)&pcVar5->field_0x4 = param_2 & 0x7ff;
      *(undefined2 *)&pcVar5->field_0x6 = 0;
      iVar1 = (uint)(byte)pcVar5->field_0x2 * 4;
      *(short *)&pcVar5->field_0x8 =
           *(short *)(ring_search_table + iVar1 + 2) * 2 + *(short *)(ring_search_table + iVar1);
      iVar3 = (int)*(short *)(ring_search_table + iVar1 + 2) * (int)*(short *)&pcVar5->field_0x4;
      *(short *)&pcVar5->field_0xa =
           (short)((int)(iVar3 + (iVar3 >> 0x1f & 0x7ffU)) >> 0xb) * 2 +
           *(short *)(ring_search_table + iVar1);
    }
  }
  return !bVar2 - 1U & bVar4;
}
