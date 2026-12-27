#include "../original.h"

// 00485e40
/* 3 when the campaign record says the level (from 0) is won, else 0 */

undefined4 get_level_won(int param_1)

{
  undefined4 uVar1;

  uVar1 = 0;
  if ((campaign_record[param_1 * 0xa4 + 0x60] & 1) != 0) {
    uVar1 = 3;
  }
  return uVar1;
}
