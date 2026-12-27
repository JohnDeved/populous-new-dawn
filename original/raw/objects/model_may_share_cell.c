#include "../original.h"

// 004f0d20
/* WARNING: Removing unreachable block (ram,0x004f0d3f) */
/* False for models 2 and 6, which a trigger creates only once per cell */

undefined1 model_may_share_cell(short model,short class)

{
  undefined1 uVar1;

  uVar1 = 1;
  if (model == 2) {
    return 0;
  }
  if (model != 5) {
    if (model != 6) {
      return uVar1;
    }
    uVar1 = 0;
  }
  return uVar1;
}
