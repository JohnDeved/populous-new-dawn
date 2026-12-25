#include "../original.h"

// 004c29a0
/* 0 unavailable, 1 allowed but no stock, 3 pay from stock (or free) */

char spell_payment_type(int spell_type,int tribe_num)

{
  char cVar1;
  uint uVar2;
  byte bVar3;

  cVar1 = '\0';
  bVar3 = *(byte *)(spell_type + 0x96071e + tribe_num * 0x38) & 0xf;
  if (((byte)game_state.game_flags & 0x20) != 0) {
    if ((spell_table[spell_type].shaping_max_stock != 0) && (bVar3 != 0)) {
      return '\x03';
    }
    return '\0';
  }
  uVar2 = game_state.profiles[tribe_num].spells & 1 << ((byte)spell_type & 0x1f);
  if ((uVar2 != 0) || (bVar3 != 0)) {
    if ((bVar3 == 0) && ((game_state.tribes[tribe_num].flags & 8) == 0)) {
      return (uVar2 == 0) + '\x01';
    }
    cVar1 = '\x03';
  }
  return cVar1;
}
