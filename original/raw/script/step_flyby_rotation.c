#include "../original.h"

// 004499e0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the camera angle by one flyby frame and report when the track ends */

bool step_flyby_rotation(void)

{
  ushort *puVar1;
  ushort uVar2;
  int iVar3;

  iVar3 = (int)(short)PART(game_state,838514,2);
  if (((PART(game_state,838610,4) & 0x7fffffff) != 0) || ((PART(game_state,838598,4) & 0x7fffffff) != 0)) {
    if ((float)PART(game_state,838610,4) <= (float)iVar3) {
      if ((float)PART(game_state,838614,4) <= (float)iVar3) {
        PART(game_state,838602,4) =
             (float)((short)PART(game_state,838516,2) - iVar3) * (float)PART(game_state,838594,4);
      }
      else {
        PART(game_state,838602,4) = PART(game_state,838598,4);
      }
    }
    else {
      PART(game_state,838602,4) =
           (float)PART(game_state,838590,4) * (float)iVar3 + (float)PART(game_state,838606,4);
    }
    PART(game_state,838602,4) = (float)PART(game_state,838602,4) + (float)_DAT_0058f2f0;
  }
  puVar1 = &game_state.tribes[player_tribe].camera_angle;
  uVar2 = __ftol();
  *puVar1 = uVar2;
  _render_state_flags = _render_state_flags | 0x80;
  *puVar1 = uVar2 & 0x7ff;
  return (short)PART(game_state,838516,2) <= (short)PART(game_state,838514,2);
}
