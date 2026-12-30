#include "../original.h"

// 004de700
/* True while the disguise countdown runs */

uint spy_disguise_pending(int param_1)

{
  return (*(byte *)(param_1 + 0xb2) & 0x3f) != 0;
}
