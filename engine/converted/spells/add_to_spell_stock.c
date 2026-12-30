#include "../original.h"

// 004c2cd0
/* Add one shot to a tribe's stock of a spell unless it is full */

void add_to_spell_stock(int spell,int tribe,byte add)

{
  byte *pbVar1;
  byte bVar2;
  byte bVar3;

  if (add != 0) {
    if (((byte)game_state.game_flags & 0x20) == 0) {
      bVar2 = spell_table[spell].max_stock;
    }
    else {
      bVar2 = spell_table[spell].shaping_max_stock;
    }
    pbVar1 = (byte *)(spell + 0x96071e + tribe * 0x38);
    bVar3 = *pbVar1 & 0xf;
    if (bVar3 < bVar2) {
      bVar3 = bVar3 + 1;
      if (0xf < bVar3) {
        bVar3 = 0xf;
      }
      bVar2 = *pbVar1 & 0xf0;
      *pbVar1 = bVar2;
      *pbVar1 = bVar3 | bVar2;
    }
  }
  return;
}
