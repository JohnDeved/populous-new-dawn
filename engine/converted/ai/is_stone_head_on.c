#include "../original.h"

// 004f3590
/* Whether the trigger in the Stone Head's cell is switched on */

undefined4 is_stone_head_on(undefined4 param_1,T_object *param_2)

{
  int iVar1;

  iVar1 = vault_trigger(param_2);
  if ((iVar1 != 0) && ((*(byte *)(iVar1 + 0x6d) & 1) != 0)) {
    return 1;
  }
  return 0;
}
