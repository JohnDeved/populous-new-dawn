#include "../original.h"

// 004499e0
/* Advance the camera angle by one flyby frame and report when the track ends */

bool step_flyby_rotation(void)

{
  ushort *camera_angle;
  ushort angle;
  int frame;

  frame = (int)(short)PART(game_state,838514,2);
  if (((PART(game_state,838610,4) & 0x7fffffff) != 0) || ((PART(game_state,838598,4) & 0x7fffffff) != 0)) {
    if (PARTF(game_state,838610) <= (float)frame) {
      if (PARTF(game_state,838614) > (float)frame) {
        PART(game_state,838602,4) = PART(game_state,838598,4);
      }
      else {
        PARTF(game_state,838602) =
             (long double)((short)PART(game_state,838516,2) - frame) * PARTF(game_state,838594);
      }
    }
    else {
      PARTF(game_state,838602) =
           (long double)PARTF(game_state,838590) * (float)frame + PARTF(game_state,838606);
    }
    PARTF(game_state,838602) = (long double)PARTF(game_state,838602) + _DAT_0058f2f0;
  }
  camera_angle = &game_state.tribes[player_tribe].camera_angle;
  angle = (longlong)((long double)(int)(short)*camera_angle + PARTF(game_state,838602));
  *camera_angle = angle;
  render_state_flags = render_state_flags | 0x80;
  *camera_angle = angle & 0x7ff;
  return (short)PART(game_state,838516,2) <= (short)PART(game_state,838514,2);
}
