#include "../original.h"

// 0041d2e0
/* Set the frames and step by which the globe moves to a clicked cell or the level's start */

void start_globe_recentre(byte x,byte y)

{
  undefined2 local_2;

  globe_turn_frames();
  globe_recentre_left = (int)transition_pictures;
  DAT_005fe428 = (int)(globe_recentre_left * 4 + (globe_recentre_left * 4 >> 0x1f & 7U)) >> 3;
  if (DAT_005fe428 < 6) {
    DAT_005fe428 = 6;
  }
  local_2 = CONCAT11((char)(game_state.tribes[player_tribe].camera_y >> 8),
                     (char)(game_state.tribes[player_tribe].camera_x >> 8)) & 0xfefe;
  globe_coord_centre_x = (uint)(byte)local_2 - (uint)x;
  if (0x80 < (int)globe_coord_centre_x) {
    globe_coord_centre_x = globe_coord_centre_x - 0x100;
  }
  if ((int)globe_coord_centre_x < -0x80) {
    globe_coord_centre_x = globe_coord_centre_x + 0x100;
  }
  globe_coord_centre_y = (uint)PART(local_2,1,1) - (uint)y;
  if (0x80 < (int)globe_coord_centre_y) {
    globe_coord_centre_y = globe_coord_centre_y - 0x100;
  }
  if ((int)globe_coord_centre_y < -0x80) {
    globe_coord_centre_y = globe_coord_centre_y + 0x100;
  }
  globe_coord_centre_x = (int)(globe_coord_centre_x * -0x100) / globe_recentre_left;
  globe_coord_centre_y = (int)(globe_coord_centre_y * -0x100) / globe_recentre_left;
  return;
}
