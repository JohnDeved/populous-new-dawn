#include "../original.h"

// 00449b30
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the camera zoom by one flyby frame, within limits, and report when it ends */

bool step_flyby_zoom(void)

{
  short *zoom;
  int frame;

  frame = (int)(short)PART(game_state,838518,2);
  if (((PART(game_state,838638,4) & 0x7fffffff) != 0) || ((PART(game_state,838626,4) & 0x7fffffff) != 0)) {
    if (PARTF(game_state,838638) > (float)frame) {
      PARTF(game_state,838630) = (float10)PARTF(game_state,838618) * (float)frame + PARTF(game_state,838634);
    }
    else if (PARTF(game_state,838642) > (float)frame) {
      PART(game_state,838630,4) = PART(game_state,838626,4);
    }
    else {
      PARTF(game_state,838630) =
           (float10)((short)PART(game_state,838520,2) - frame) * PARTF(game_state,838622);
    }
    PARTF(game_state,838630) = (float10)PARTF(game_state,838630) + _DAT_0058f2f0;
  }
  zoom = (short *)&game_state.tribes[player_tribe].field_0x34;
  *zoom = (longlong)((float10)(int)*zoom + PARTF(game_state,838630));
  if (*zoom < -0x4000) {
    *zoom = -0x4000;
  }
  if (0x4000 < *zoom) {
    *zoom = 0x4000;
  }
  camera_config((int)*zoom,0x4000);
  return (short)PART(game_state,838520,2) <= (short)PART(game_state,838518,2);
}
