#include "../original.h"

// 00449920
/* Plan the camera turn to a flyby angle, in a forced direction if given */

void start_flyby_rotation(int param_1)

{
  char cVar1;
  short sVar2;
  int iVar3;
  uint uVar4;

  PART(game_state,838602,4) = PART(game_state,838662,4);
  PART(game_state,838238,1) = PART(game_state,838238,1) & 0xef;
  sVar2 = angle_distance(*(short *)(param_1 + 2),game_state.tribes[player_tribe].camera_angle);
  uVar4 = (uint)sVar2;
  sVar2 = turn_direction(*(short *)(param_1 + 2),game_state.tribes[player_tribe].camera_angle);
  iVar3 = (int)sVar2;
  cVar1 = *(char *)(param_1 + 1);
  if ((cVar1 != '\0') && ((('\0' < cVar1 && (iVar3 < 0)) || ((cVar1 < '\0' && (0 < iVar3)))))) {
    iVar3 = -iVar3;
    uVar4 = 0x800 - uVar4 & 0x7ff;
  }
  plan_flyby_axis(iVar3 * uVar4,(int)(short)PART(game_state,838516,2),0x969d36,0x969d4a);
  return;
}
