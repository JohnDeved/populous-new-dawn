#include "../original.h"

// 00401ae0
/* Turn an object to an angle at once */

void set_heading_now(int param_1,short param_2)

{
  if ((*(uint *)(param_1 + 0xc) & 0x80) != 0) {
    *(short *)(param_1 + 0x57) = param_2;
  }
  *(short *)(param_1 + 0x5d) = param_2;
  if ((*(uint *)(param_1 + 0xc) & 0x8000) != 0) {
    *(ushort *)(param_1 + 0x26) = param_2 + 0x400U & 0x7ff;
    return;
  }
  *(short *)(param_1 + 0x26) = param_2;
  return;
}
