#include "../original.h"

// 004c28a0
/* 0 not usable, 1 pay with mana, 3 pay from stock (or free) */

char spell_ready_state(T_tribe *tribe,int param_2)

{
  byte bVar1;
  bool bVar2;
  char cVar3;
  char cVar4;
  int iVar5;
  char cVar6;
  uint uVar7;

  cVar3 = '\0';
  cVar6 = '\0';
  iVar5 = (int)tribe->index;
  bVar1 = *(byte *)(param_2 + 0x96071e + iVar5 * 0x38) & 0xf;
  if (((byte)game_state.game_flags & 0x20) == 0) {
    uVar7 = game_state.profiles[iVar5].spells & 1 << ((byte)param_2 & 0x1f);
    if ((uVar7 == 0) && (bVar1 == 0)) goto LAB_004c293f;
    if ((bVar1 == 0) && ((game_state.tribes[iVar5].flags & 8) == 0)) {
      cVar6 = (uVar7 == 0) + '\x01';
      goto LAB_004c293f;
    }
  }
  else if ((spell_table[param_2].shaping_max_stock == 0) || (bVar1 == 0)) {
    cVar6 = '\0';
    goto LAB_004c293f;
  }
  cVar6 = '\x03';
LAB_004c293f:
  cVar4 = cVar3;
  if (((cVar6 != '\0') && (cVar4 = cVar6, (tribe->flags & 8) == 0)) &&
     (cVar4 = cVar3, (spell_table[param_2].flags & 1) != 0)) {
    if (cVar6 == '\x03') {
      bVar2 = true;
    }
    else {
      bVar2 = true;
      if (tribe->mana < spell_table[param_2].cost) {
        bVar2 = false;
      }
    }
    if (bVar2) {
      return cVar6;
    }
  }
  return cVar4;
}
