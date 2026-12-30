#include "../original.h"

// 0042d380
/* Clear the drag flag of the globe; its last speed goes on */

void __attribute__((fastcall)) release_globe_drag(int param_1)

{
  *(undefined4 *)(param_1 + 0x4c) = 0;
  return;
}
