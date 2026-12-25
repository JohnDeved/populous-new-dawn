#include "../original.h"

// 00449760
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the camera position by one flyby frame and report when the track ends */

bool step_flyby_position(void)

{
  ushort uVar1;
  undefined4 uVar2;
  int iVar3;
  int iVar4;

  iVar3 = (int)(short)PART(game_state,838510,2);
  if (((PART(game_state,838574,4) & 0x7fffffff) != 0) || ((PART(game_state,838542,4) & 0x7fffffff) != 0)) {
    if ((float)PART(game_state,838574,4) <= (float)iVar3) {
      if ((float)PART(game_state,838578,4) <= (float)iVar3) {
        PART(game_state,838546,4) =
             (float)((short)PART(game_state,838512,2) - iVar3) * (float)PART(game_state,838538,4);
      }
      else {
        PART(game_state,838546,4) = PART(game_state,838542,4);
      }
    }
    else {
      PART(game_state,838546,4) =
           (float)PART(game_state,838534,4) * (float)iVar3 + (float)PART(game_state,838550,4);
    }
    PART(game_state,838546,4) = (float)PART(game_state,838546,4) + (float)_DAT_0058f2f0;
  }
  iVar3 = (int)player_tribe;
  uVar1 = __ftol();
  game_state.tribes[iVar3].camera_x = uVar1;
  iVar4 = (int)(short)PART(game_state,838510,2);
  if (((PART(game_state,838582,4) & 0x7fffffff) != 0) || ((PART(game_state,838562,4) & 0x7fffffff) != 0)) {
    if ((float)PART(game_state,838582,4) <= (float)iVar4) {
      if ((float)PART(game_state,838586,4) <= (float)iVar4) {
        PART(game_state,838566,4) =
             (float)((short)PART(game_state,838512,2) - iVar4) * (float)PART(game_state,838558,4);
      }
      else {
        PART(game_state,838566,4) = PART(game_state,838562,4);
      }
    }
    else {
      PART(game_state,838566,4) =
           (float)PART(game_state,838554,4) * (float)iVar4 + (float)PART(game_state,838570,4);
    }
    PART(game_state,838566,4) = (float)PART(game_state,838566,4) + (float)_DAT_0058f2f0;
  }
  uVar1 = __ftol();
  game_state.tribes[iVar3].camera_y = uVar1;
  uVar2 = __ftol(0x8000);
  empty_4e9d70(uVar2);
  return (short)PART(game_state,838512,2) <= (short)PART(game_state,838510,2);
}
