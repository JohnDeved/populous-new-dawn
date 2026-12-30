#include "../original.h"

// 004c2b60
/* Set the stored shots of a spell, at most 15, keeping its gift count */

void set_spell_stock(int tribe_num,int spell_type,int param_3)

{
  byte *pbVar1;
  byte bVar2;

  if (0xf < param_3) {
    param_3 = 0xf;
  }
  pbVar1 = (byte *)(spell_type + 0x96071e + tribe_num * 0x38);
  bVar2 = *pbVar1;
  *pbVar1 = bVar2 & 0xf0;
  *pbVar1 = (byte)param_3 | bVar2 & 0xf0;
  return;
}
