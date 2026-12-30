#include "../original.h"

// 0047ed40
/* Whether a level (from 1) is won */

uint32_t is_level_won(int param_1)

{
  return get_level_won(param_1 + -1);
}
