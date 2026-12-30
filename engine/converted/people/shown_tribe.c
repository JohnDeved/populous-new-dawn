#include "../original.h"

// 004de720
/* Tribe a Spy appears to belong to */

uint shown_tribe(int param_1)

{
  if ((*(byte *)(param_1 + 0xb2) & 0x3f) != 0) {
    return (int)*(char *)(param_1 + 0x2f);
  }
  return (uint)(*(byte *)(param_1 + 0xb2) >> 6);
}
