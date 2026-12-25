#include "../original.h"

// 00449b30
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the camera zoom by one flyby frame, within limits, and report when it ends */

bool step_flyby_zoom(void)

{
  undefined1 *puVar1;
  short sVar2;
  int iVar3;

  iVar3 = (int)(short)PART(game_state,838518,2);
  if (((PART(game_state,838638,4) & 0x7fffffff) != 0) || ((PART(game_state,838626,4) & 0x7fffffff) != 0)) {
    if ((float)PART(game_state,838638,4) <= (float)iVar3) {
      if ((float)PART(game_state,838642,4) <= (float)iVar3) {
        PART(game_state,838630,4) =
             (float)((short)PART(game_state,838520,2) - iVar3) * (float)PART(game_state,838622,4);
      }
      else {
        PART(game_state,838630,4) = PART(game_state,838626,4);
      }
    }
    else {
      PART(game_state,838630,4) =
           (float)PART(game_state,838618,4) * (float)iVar3 + (float)PART(game_state,838634,4);
    }
    PART(game_state,838630,4) = (float)PART(game_state,838630,4) + (float)_DAT_0058f2f0;
  }
  puVar1 = &game_state.tribes[player_tribe].field_0x34;
  sVar2 = __ftol();
  *(short *)puVar1 = sVar2;
  if (sVar2 < -0x4000) {
    *(undefined2 *)puVar1 = 0xc000;
  }
  if (0x4000 < *(short *)puVar1) {
    *(undefined2 *)puVar1 = 0x4000;
  }
  camera_config((int)*(short *)puVar1,0x4000);
  return (short)PART(game_state,838520,2) <= (short)PART(game_state,838518,2);
}
