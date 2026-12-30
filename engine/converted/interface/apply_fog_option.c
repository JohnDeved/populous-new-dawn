#include "../original.h"

// 00443910
void apply_fog_option(void)

{
  uint uVar1;

  uVar1 = level_flags;
  level_flags = level_flags & 0xfffffffb;
  if ((uVar1 & 2) != 0) {
    if ((PART(load_level_flags,1,1) & 2) == 0) {
      level_flags = level_flags | 4;
    }
    if ((level_flags & 2) != 0) {
      PART(game_state,858458,1) = PART(game_state,858458,1) | 1;
      return;
    }
  }
  PART(game_state,858458,1) = PART(game_state,858458,1) & 0xfe;
  return;
}
