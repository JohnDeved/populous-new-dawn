#include "../original.h"

// 0042cd90
/* Turn the level's rule on or off that human tribes cast without a Shaman */

void set_level_shamanless(char param_1)

{
  if (param_1 != '\0') {
    level_flags = level_flags | 0x8000;
    apply_shamanless_option();
    return;
  }
  level_flags = level_flags & 0xffff7fff;
  apply_shamanless_option();
  return;
}
