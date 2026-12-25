#include "../original.h"

// 004f3b00
/* Person keeps his vehicle during an attack (person+0x7f bit 0) */

uint is_reserved_driver(int param_1)

{
  return *(byte *)(param_1 + 0x7f) & 1;
}
