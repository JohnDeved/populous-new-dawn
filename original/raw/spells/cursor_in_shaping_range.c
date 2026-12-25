#include "../original.h"

// 004c2830
/* Land-shaping mode: test whether the cursor is in range */

undefined1 cursor_in_shaping_range(void)

{
  int iVar1;
  undefined1 uVar2;
  ushort local_4;
  ushort local_2;

  uVar2 = 0;
  if ((((byte)game_state.game_flags & 0x20) != 0) && ((globe_update_flags & 1) != 0)) {
    local_4 = game_state.tribes[player_tribe].start_x;
    local_2 = game_state.tribes[player_tribe].start_y;
    iVar1 = calc_distance_toroidal((short *)&local_4,&minimap_related_2.x);
    if (iVar1 <= lsme_wrange_raise_lower) {
      uVar2 = 1;
    }
  }
  return uVar2;
}
