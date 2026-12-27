#include "../original.h"

// 004f20b0
/* Turns until one use of a limited spell returns: 64 times its interval */

short spell_use_recovery_time(int param_1,int param_2)

{
  return (uint)*(byte *)(param_1 + 0x53f + param_2 * 4) << 6;
}
