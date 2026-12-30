#include "../original.h"

// 00449c40
/* WARNING: Removing unreachable block (ram,0x00449cbe) */
/* WARNING: Removing unreachable block (ram,0x00449cc8) */
/* Start a look-at track */

void start_flyby_look_at(int param_1)

{
  ushort uVar1;
  short sVar2;
  short sVar3;
  uint uVar4;
  uint uVar5;
  undefined2 uStack_2;

  PART(game_state,838662,4) = PART(game_state,838602,4);
  PART(game_state,838238,1) = PART(game_state,838238,1) & 0xfb;
  PART(game_state,838646,2) = *(undefined2 *)(param_1 + 2);
  uStack_2 = *(ushort *)(param_1 + 2) & 0xfffe;
  uVar1 = uStack_2;
  PART(uStack_2,1,1) = (byte)(uStack_2 >> 8) & 0xfe;
  uVar5 = (uint)(ushort)(uVar1 * 0x100 - game_state.tribes[player_tribe].camera_x);
  uVar4 = (uint)(ushort)((ushort)PART(uStack_2,1,1) * 0x100 - game_state.tribes[player_tribe].camera_y);
  if (0x7fff < uVar5) {
    uVar5 = uVar5 - 0x10000;
  }
  if (0x7fff < uVar4) {
    uVar4 = uVar4 - 0x10000;
  }
  uVar1 = calc_angle(uVar5,-uVar4);
  sVar2 = angle_distance(uVar1 & 0x7ff,game_state.tribes[player_tribe].camera_angle);
  sVar3 = turn_direction(uVar1 & 0x7ff,game_state.tribes[player_tribe].camera_angle);
  plan_flyby_axis((int)sVar3 * (int)sVar2,(int)((short)PART(game_state,838524,2) / 2),0x969d72,0x969d86)
  ;
  return;
}
