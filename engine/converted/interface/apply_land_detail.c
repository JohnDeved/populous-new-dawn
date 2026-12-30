#include "../original.h"

// 00443820
void apply_land_detail(void)

{
  uint uVar1;

  if ((level_flags & 8) == 0) {
    level_flags_2 = level_flags_2 | 0x20000000;
    if (interface_state == '\x02') {
      load_tiled_landscape();
    }
    queue_whole_map_update();
  }
  else {
    level_flags_2 = level_flags_2 & 0xdfffffff;
    if (interface_state == '\x02') {
      load_topmap_landscape();
    }
  }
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
