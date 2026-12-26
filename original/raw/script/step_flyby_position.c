#include "../original.h"

// 00449760
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the camera position by one flyby frame and report when the track ends */

bool step_flyby_position(void)

{
  T_tribe *tribe;
  int frame;

  tribe = game_state.tribes + player_tribe;
  frame = (int)(short)PART(game_state,838510,2);
  if (((PART(game_state,838574,4) & 0x7fffffff) != 0) || ((PART(game_state,838542,4) & 0x7fffffff) != 0)) {
    if (PARTF(game_state,838574) > (float)frame) {
      PARTF(game_state,838546) = (float10)PARTF(game_state,838534) * (float)frame + PARTF(game_state,838550);
    }
    else if (PARTF(game_state,838578) > (float)frame) {
      PART(game_state,838546,4) = PART(game_state,838542,4);
    }
    else {
      PARTF(game_state,838546) =
           (float10)((short)PART(game_state,838512,2) - frame) * PARTF(game_state,838538);
    }
    PARTF(game_state,838546) = (float10)PARTF(game_state,838546) + _DAT_0058f2f0;
  }
  tribe->camera_x = (longlong)((float10)(int)(short)tribe->camera_x + PARTF(game_state,838546));
  frame = (int)(short)PART(game_state,838510,2);
  if (((PART(game_state,838582,4) & 0x7fffffff) != 0) || ((PART(game_state,838562,4) & 0x7fffffff) != 0)) {
    if (PARTF(game_state,838582) > (float)frame) {
      PARTF(game_state,838566) = (float10)PARTF(game_state,838554) * (float)frame + PARTF(game_state,838570);
    }
    else if (PARTF(game_state,838586) > (float)frame) {
      PART(game_state,838566,4) = PART(game_state,838562,4);
    }
    else {
      PARTF(game_state,838566) =
           (float10)((short)PART(game_state,838512,2) - frame) * PARTF(game_state,838558);
    }
    PARTF(game_state,838566) = (float10)PARTF(game_state,838566) + _DAT_0058f2f0;
  }
  tribe->camera_y = (longlong)((float10)(int)(short)tribe->camera_y + PARTF(game_state,838566));
  return (short)PART(game_state,838512,2) <= (short)PART(game_state,838510,2);
}
