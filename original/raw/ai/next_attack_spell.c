#include "../original.h"

// 004f4f60
/* First of an attack's 3 spells that is not Invisibility or Shield and is under its use limit */

undefined1 next_attack_spell(int param_1,T_object *object)

{
  sbyte sVar1;
  bool bVar2;
  int iVar3;
  uint uVar4;
  int iVar5;

  iVar5 = 0;
  do {
    uVar4 = (uint)*(byte *)(param_1 + iVar5);
    if (((uVar4 != 0) && (uVar4 != 6)) && (uVar4 != 0x13)) {
      sVar1 = object->tribe;
      if ((game_state.tribes[sVar1].computer_flags & 0x40000) == 0) {
        bVar2 = true;
      }
      else {
        iVar3 = spell_stock_cap(uVar4);
        bVar2 = true;
        if (iVar3 <= (int)(uint)*(byte *)(sVar1 * 0xc65 + 0x89d706 + uVar4 * 4)) {
          bVar2 = false;
        }
      }
      if (bVar2) {
        return *(undefined1 *)(param_1 + iVar5);
      }
    }
    iVar5 = iVar5 + 1;
    if (2 < iVar5) {
      return 0;
    }
  } while( true );
}
