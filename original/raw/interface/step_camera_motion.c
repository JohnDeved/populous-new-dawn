#include "../original.h"

// 00418270
/* WARNING: Removing unreachable block (ram,0x0041830d) */
/* WARNING: Removing unreachable block (ram,0x00418317) */
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Advance the planned camera glide by one frame; at the end set the exact place and angle */

void step_camera_motion(void)

{
  ushort *puVar1;
  ushort uVar2;
  short sVar3;
  uint uVar4;
  int iVar5;
  int iVar6;
  short sVar7;
  uint uVar8;
  int iVar9;
  short *psVar10;
  uint uVar11;
  short *psVar12;
  int iVar13;
  undefined4 *puVar14;
  undefined2 *puVar15;
  bool bVar16;
  int local_24;
  int local_20;
  struct __attribute__((packed)) { ushort local_1c; ushort local_1a; int local_18; int local_14; int local_10; int local_c; int local_8; uint local_4; } frame_1c;

  frame_1c.local_14 = 0;
  frame_1c.local_8 = 0;
  frame_1c.local_c = 0;
  if (DAT_0089bc17 != '\0') {
    if (draw_mode == 2) {
      frame_1c.local_14 = 2;
    }
    else {
      frame_1c.local_1c = game_state.tribes[player_tribe].camera_x;
      frame_1c.local_1a = game_state.tribes[player_tribe].camera_y;
      local_24 = calc_distance_toroidal((short *)&frame_1c.local_1c,(short *)&DAT_0089bbff);
      if (local_24 < 4) {
        local_24 = 0;
      }
      uVar11 = (uint)(ushort)(DAT_0089bbff - frame_1c.local_1c);
      uVar4 = (uint)(ushort)(DAT_0089bc01 - frame_1c.local_1a);
      if (0x7fff < uVar11) {
        uVar11 = uVar11 - 0x10000;
      }
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      uVar2 = calc_angle(uVar11,-uVar4);
      frame_1c.local_4 = uVar2 & 0x7ff;
      sVar3 = angle_distance(cam_1_angle_related,game_state.tribes[player_tribe].camera_angle);
      frame_1c.local_18 = (int)sVar3;
      sVar3 = turn_direction(cam_1_angle_related,game_state.tribes[player_tribe].camera_angle);
      frame_1c.local_10 = (int)sVar3;
      if (DAT_0089bc1c == '\0') {
        iVar13 = (int)DAT_0089bc13 * (int)(short)(&DAT_0059bbd0)[DAT_0089bc1d];
        local_20 = (int)(iVar13 + (iVar13 >> 0x1f & 0xfffU)) >> 0xc;
        iVar13 = (int)DAT_0089bc15 * (int)(short)(&DAT_0059bbd0)[DAT_0089bc1d];
        DAT_0089bc1d = DAT_0089bc1d + '\x01';
        iVar13 = (int)(iVar13 + (iVar13 >> 0x1f & 0xfffU)) >> 0xc;
        if ('\x03' < DAT_0089bc1d) {
          DAT_0089bc1d = '\0';
          DAT_0089bc1c = '\x01';
        }
      }
      else {
        iVar13 = local_20;
        if (DAT_0089bc1c == '\x01') {
          if (DAT_0089bc1d == '\0') {
            puVar14 = (undefined4 *)&DAT_005fe250;
            for (iVar13 = 0xb; iVar13 != 0; iVar13 = iVar13 + -1) {
              *puVar14 = 0;
              puVar14 = puVar14 + 1;
            }
            puVar14 = (undefined4 *)&DAT_005fe280;
            for (iVar13 = 0xb; iVar13 != 0; iVar13 = iVar13 + -1) {
              *puVar14 = 0;
              puVar14 = puVar14 + 1;
            }
            if (DAT_0089bc13 != 0) {
              puVar15 = &DAT_005fe250;
              iVar6 = (int)DAT_0089bc13;
              iVar9 = (int)DAT_0089bc0d;
              psVar12 = &DAT_0059bbd8;
              iVar13 = local_24;
              do {
                iVar5 = (int)(*psVar12 * iVar6 + (*psVar12 * iVar6 >> 0x1f & 0xfffU)) >> 0xc;
                if (iVar5 < 4) {
                  iVar5 = 4;
                }
                sVar7 = 0;
                for (; (0 < iVar13 && (iVar5 <= iVar13 - iVar9)); iVar13 = iVar13 - iVar5) {
                  sVar7 = sVar7 + 1;
                }
                *puVar15 = (short)iVar5;
                iVar9 = iVar9 - iVar5;
                puVar15[1] = sVar7;
                puVar15 = puVar15 + 2;
                psVar12 = psVar12 + 1;
              } while (psVar12 < &DAT_0059bbee);
            }
            if (DAT_0089bc15 != 0) {
              uVar11 = (uint)DAT_0089bc15;
              uVar4 = (int)uVar11 >> 0x1f;
              psVar10 = &DAT_0059bbd8;
              uVar8 = (int)DAT_0089bc11 >> 0x1f;
              iVar6 = ((int)DAT_0089bc11 ^ uVar8) - uVar8;
              psVar12 = &DAT_005fe280;
              iVar13 = frame_1c.local_18;
              do {
                iVar9 = (int)*psVar10 * ((uVar11 ^ uVar4) - uVar4);
                iVar9 = (int)(iVar9 + (iVar9 >> 0x1f & 0xfffU)) >> 0xc;
                if (iVar9 < 2) {
                  iVar9 = 2;
                }
                sVar7 = 0;
                for (; (0 < iVar13 && (iVar9 <= iVar13 - iVar6)); iVar13 = iVar13 - iVar9) {
                  sVar7 = sVar7 + 1;
                }
                iVar6 = iVar6 - iVar9;
                *psVar12 = (short)iVar9 * sVar3;
                psVar10 = psVar10 + 1;
                psVar12[1] = sVar7;
                psVar12 = psVar12 + 2;
              } while (psVar10 < &DAT_0059bbee);
            }
            DAT_0089bc18 = '\0';
            DAT_0089bc19 = '\0';
            DAT_0089bc1a = '\0';
            DAT_0089bc1b = '\0';
          }
          DAT_0089bc1d = DAT_0089bc1d + '\x01';
          sVar3 = (&DAT_005fe252)[DAT_0089bc18 * 2];
          while ((sVar3 == 0 && (DAT_0089bc18 < '\n'))) {
            DAT_0089bc18 = DAT_0089bc18 + '\x01';
            sVar3 = (&DAT_005fe252)[DAT_0089bc18 * 2];
          }
          DAT_0089bc1a = DAT_0089bc1a + '\x01';
          local_20 = (int)(short)(&DAT_005fe250)[DAT_0089bc18 * 2];
          if (((short)(&DAT_005fe252)[DAT_0089bc18 * 2] <= (short)DAT_0089bc1a) &&
             (DAT_0089bc1a = '\0', DAT_0089bc18 < '\n')) {
            DAT_0089bc18 = DAT_0089bc18 + '\x01';
          }
          sVar3 = (&DAT_005fe282)[DAT_0089bc19 * 2];
          while ((sVar3 == 0 && (DAT_0089bc19 < '\n'))) {
            DAT_0089bc19 = DAT_0089bc19 + '\x01';
            sVar3 = (&DAT_005fe282)[DAT_0089bc19 * 2];
          }
          DAT_0089bc1b = DAT_0089bc1b + '\x01';
          iVar13 = (int)(short)(&DAT_005fe280)[DAT_0089bc19 * 2];
          if (((short)(&DAT_005fe282)[DAT_0089bc19 * 2] <= (short)DAT_0089bc1b) &&
             (DAT_0089bc1b = '\0', DAT_0089bc19 < '\n')) {
            DAT_0089bc19 = DAT_0089bc19 + '\x01';
          }
        }
      }
      if ((local_24 < local_20) && (local_20 = local_24, local_24 < 5)) {
        frame_1c.local_c = 1;
      }
      iVar6 = iVar13;
      if (iVar13 < 0) {
        iVar6 = -iVar13;
      }
      if (frame_1c.local_18 < iVar6) {
        iVar13 = frame_1c.local_10 * frame_1c.local_18;
        iVar6 = iVar13;
        if (iVar13 < 0) {
          iVar6 = -iVar13;
        }
        if (iVar6 < 3) {
          frame_1c.local_8 = 1;
        }
      }
      if (((local_20 == 0) && (iVar13 == 0)) || ((frame_1c.local_c != 0 && (frame_1c.local_8 != 0)))) {
        frame_1c.local_14 = 1;
      }
      else {
        if (local_20 != 0) {
          move_by_angle((T_position *)&game_state.tribes[player_tribe].camera_x,(ushort)frame_1c.local_4,
                        (short)local_20);
        }
        if (iVar13 != 0) {
          puVar1 = &game_state.tribes[player_tribe].camera_angle;
          (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
          uVar2 = *puVar1 + (short)iVar13;
          *puVar1 = uVar2;
          *puVar1 = uVar2 & 0x7ff;
        }
      }
    }
    uVar2 = DAT_0089bc01;
    if (frame_1c.local_14 != 0) {
      DAT_0089bc17 = '\0';
      if ((DAT_0089bc0f == 0) && (DAT_0089bc11 == 0)) {
        cam_1_angle_related = game_state.tribes[player_tribe].camera_angle;
      }
      iVar13 = (int)player_tribe;
      puVar1 = &game_state.tribes[iVar13].camera_x;
      bVar16 = -1 < cam_1_angle_related;
      *puVar1 = DAT_0089bbff;
      game_state.tribes[iVar13].camera_y = uVar2;
      if (bVar16) {
        game_state.tribes[iVar13].camera_angle = cam_1_angle_related;
      }
      set_star_camera((short *)puVar1);
      rebuild_all_near_tiles = 1;
    }
  }
  return;
}
