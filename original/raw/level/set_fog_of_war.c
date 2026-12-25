#include "../original.h"

// 0042cd60
/* Turn the level's fog of war rule on or off */

void set_fog_of_war(char param_1)

{
  if (param_1 != '\0') {
    level_flags = level_flags | 2;
    apply_fog_option();
    return;
  }
  level_flags = level_flags & 0xfffffffd;
  apply_fog_option();
  return;
}
