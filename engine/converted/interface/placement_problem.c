#include "../original.h"

// 0049a070
/* Text that says why the building in hand cannot stand here, or 0 */
int placement_problem(void)
{
  uint32_t flags = game_state.tribes[player_tribe].flags;
  if (flags & 0x40000000) return 0x24e;
  if (flags & 0x1000000) return 0x245;
  if (flags & 0x400000) return level_number > 3 && level_number != 0x4f ? 0x243 : 0x4be;
  if (flags & 0x800000) return 0x244;
  if (flags & 0x2000000) return 0x246;
  if (flags & 0x4000000) return 0x247;
  if (flags & 0x8000000) return 0x248;
  if (flags & 0x10000000) return 0x249;
  return flags & 0x20000000 ? 0x24a : 0;
}
