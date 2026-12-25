#include "../original.h"

// 0047f510
/* Shift and turn the player's camera at random and rebuild its matrix while the ground shakes */

void apply_camera_shake(void)

{
  ushort *puVar1;
  T_matrix3x3 *pmVar2;
  short sVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  short sVar7;
  char cVar8;

  if ((load_level_flags & 0x20) != 0) {
    if (draw_mode == 2) {
      load_level_flags = load_level_flags & 0xffffffdf;
      return;
    }
    uVar5 = (uint)camera_shake;
    if (uVar5 != 0) {
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar4 = uVar4 >> 0xd | uVar4 * 0x80000;
      cVar8 = (char)((int)uVar5 >> 1);
      camera_shake_x = (char)(uVar4 % uVar5) - cVar8;
      uVar4 = uVar4 * 0x24a1 + 0x24df;
      uVar4 = uVar4 >> 0xd | uVar4 * 0x80000;
      camera_shake_y = (char)(uVar4 % uVar5) - cVar8;
      if ((int)uVar5 >> 4 != 0) {
        uVar4 = uVar4 * 0x24a1 + 0x24df;
        camera_shake_heading =
             (char)((uVar4 >> 0xd | uVar4 * 0x80000) % (uint)((int)uVar5 >> 4)) -
             (char)((int)uVar5 >> 5);
      }
      iVar6 = (int)player_tribe;
      sVar7 = (short)camera_shake_y;
      puVar1 = &game_state.tribes[iVar6].camera_x;
      *puVar1 = *puVar1 + (short)camera_shake_x;
      pmVar2 = (T_matrix3x3 *)(game_state.tribes + iVar6);
      sVar3 = (short)camera_shake_heading;
      puVar1 = &game_state.tribes[iVar6].camera_y;
      *puVar1 = *puVar1 + sVar7;
      game_state.tribes[iVar6].camera_angle = sVar3 + game_state.tribes[iVar6].camera_angle & 0x7ff;
      if (((((byte)game_state.game_flags & 2) != 0) && (game_state.armageddon != (T_object *)0x0)) &&
         ((game_state.armageddon)->field_0x88 != 0)) {
        turn_camera((uint)(byte)(game_state.armageddon)->field_0x88,0);
      }
      *(short *)&game_state.tribes[iVar6].field_0x2e = vconfig_struct_0088f004.pitch;
      game_state.tribes[iVar6].camera_scale = vconfig_struct_0088f004.scale;
      set_identity_matrix(pmVar2);
      rotate_basis(pmVar2,game_state.tribes[iVar6].camera_angle,'\x02');
      rotate_basis(pmVar2,-*(short *)&game_state.tribes[iVar6].field_0x2e,'\x01');
    }
    camera_shake = 0;
  }
  return;
}
