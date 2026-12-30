#include "../original.h"

// 004f6720
/* Person flags3 bit 0: sent into a building only to keep busy, may be selected again */

uint was_sent_as_filler(int param_1)

{
  return *(uint *)(param_1 + 0x14) & 1;
}
