#include "../original.h"

// 0047c590
/* Store camera place 0 to 3 */

void save_camera_place(byte param_1)

{
  int iVar1;
  uint *puVar2;
  int iVar3;

  iVar3 = (int)player_tribe;
  iVar1 = (uint)param_1 * 4;
  *(ushort *)(game_state.level_objectives + iVar1 + -0x18) = game_state.tribes[iVar3].camera_x;
  *(ushort *)(game_state.level_objectives + iVar1 + -0x16) = game_state.tribes[iVar3].camera_y;
  game_state.markers[param_1 - 4] = game_state.tribes[iVar3].camera_angle;
  play_sound(0,0xdd,1);
  puVar2 = &game_state.tribes[player_tribe].flags2;
  *puVar2 = *puVar2 | 1 << (param_1 + 2 & 0x1f);
  return;
}
