#include "../original.h"

// 0042cd90
/* Turn the level's rule on or off that human tribes cast without a Shaman */

void set_level_shamanless(char param_1)

{
  if (param_1 != '\0') {
    level_flags = level_flags | 0x8000;
    FUN_004438a0(0);
    return;
  }
  level_flags = level_flags & 0xffff7fff;
  FUN_004438a0(0);
  return;
}
