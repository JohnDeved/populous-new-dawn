#include "../original.h"

// 004f2100
/* False when spell uses are limited and this spell's use count is at its stock cap */

undefined4 computer_spell_allowed(T_object *object,int param_2)

{
  sbyte sVar1;
  int iVar2;

  sVar1 = object->tribe;
  if (((game_state.tribes[sVar1].computer_flags & 0x40000) != 0) &&
     (iVar2 = spell_stock_cap(param_2),
     iVar2 <= (int)(uint)*(byte *)(sVar1 * 0xc65 + 0x89d706 + param_2 * 4))) {
    return 0;
  }
  return 1;
}
