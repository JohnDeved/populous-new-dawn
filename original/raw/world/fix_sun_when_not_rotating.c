#include "../original.h"

// 00401920
/* If the rotating sun is off, put the sun at a fixed 45 degrees (not the start direction) and redo
   the ground shading */

void fix_sun_when_not_rotating(void)

{
  if ((PART(level_flags_2,1,1) & 8) == 0) {
    game_state.sun_angle = 0x40;
    game_state.sun_direction[0] =
         (short)(PART(cosine_table,1024,4) + ((int)PART(cosine_table,1024,4) >> 0x1f & 0xffU) >> 8);
    game_state.sun_direction[2] =
         (short)(PART(sine_table,1024,4) + ((int)PART(sine_table,1024,4) >> 0x1f & 0xffU) >> 8);
    build_sunlight_tables();
    update_cell_shading(0,0x40);
  }
  return;
}
