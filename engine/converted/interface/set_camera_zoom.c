#include "../original.h"

// 00417980
void set_camera_zoom(int param_1)

{
  undefined1 *puVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  int iVar5;

  iVar2 = (int)vconfig_index;
  iVar4 = vconfig_dat_mem[iVar2 * 5].scale;
  if (param_1 == iVar4) {
    *(undefined2 *)&game_state.tribes[player_tribe].field_0x34 = 0;
  }
  else {
    iVar5 = param_1 - iVar4;
    if (iVar5 < 0) {
      iVar5 = -iVar5;
    }
    if (iVar4 < param_1) {
      iVar3 = -0x100;
      *(undefined2 *)&game_state.tribes[player_tribe].field_0x34 = 0xff00;
      iVar4 = vconfig_dat_mem[iVar2 * 5 + 3].scale - iVar4;
    }
    else {
      iVar3 = 0x100;
      *(undefined2 *)&game_state.tribes[player_tribe].field_0x34 = 0x100;
      iVar4 = vconfig_dat_mem[iVar2 * 5 + 2].scale - iVar4;
    }
    if (iVar4 < 0) {
      iVar4 = -iVar4;
    }
    if (iVar4 != 0) {
      *(short *)&game_state.tribes[player_tribe].field_0x34 = (short)((iVar3 * iVar5) / iVar4);
    }
    puVar1 = &game_state.tribes[player_tribe].field_0x34;
    if (*(short *)puVar1 < -0x100) {
      *(undefined2 *)puVar1 = 0xff00;
    }
    if (0x100 < *(short *)puVar1) {
      *(undefined2 *)puVar1 = 0x100;
      return;
    }
  }
  return;
}
