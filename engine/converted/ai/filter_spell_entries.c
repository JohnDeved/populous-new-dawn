#include "../original.h"

// 004d1340
/* Disable listed spells whose territory rule or least number of enemies is not met at a cell */

void filter_spell_entries(T_tribe *tribe,ushort cell,void *enemies)

{
  int iVar1;
  byte *pbVar2;
  byte *pbVar3;

  iVar1 = is_own_territory(tribe,((cell & 0xfe) * 2 | cell & 0xfe00) * 4 + 0x8a03e4);
  if (iVar1 != 0) {
    pbVar3 = tribe->spell_entries + 9;
    iVar1 = 8;
    pbVar2 = pbVar3;
    do {
      if ((*pbVar2 != 0) && (pbVar2[2] == 0)) {
        *pbVar2 = 0;
      }
      pbVar2 = pbVar2 + 0xc;
      iVar1 = iVar1 + -1;
    } while (iVar1 != 0);
    iVar1 = 8;
    do {
      if (*pbVar3 != 0) {
        if ((uint)*(ushort *)((int)enemies + 0x14) + (uint)*(ushort *)((int)enemies + 0x16) +
            (uint)*(ushort *)((int)enemies + 0x18) < (uint)pbVar3[1]) {
          *pbVar3 = 0;
        }
      }
      pbVar3 = pbVar3 + 0xc;
      iVar1 = iVar1 + -1;
    } while (iVar1 != 0);
    return;
  }
  pbVar3 = tribe->spell_entries + 9;
  iVar1 = 8;
  pbVar2 = pbVar3;
  do {
    if ((*pbVar2 != 0) && (pbVar2[2] != 0)) {
      *pbVar2 = 0;
    }
    pbVar2 = pbVar2 + 0xc;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  iVar1 = 8;
  do {
    if (*pbVar3 != 0) {
      if (*(ushort *)((int)enemies + 0x22) < (ushort)pbVar3[1]) {
        *pbVar3 = 0;
      }
    }
    pbVar3 = pbVar3 + 0xc;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  return;
}
