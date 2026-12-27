#include "../original.h"

// 00401350
/* Refresh all lights whose owner moved */

void update_terrain_lights(void)

{
  char cVar1;
  byte bVar2;
  ushort uVar3;
  undefined4 uVar4;
  undefined1 uVar5;
  int iVar6;
  uint uVar7;
  uint uVar8;
  uint uVar9;
  uint uVar10;
  int iVar11;
  T_terrain_light *ptVar12;
  int iVar13;
  int iVar14;
  struct __attribute__((packed)) { undefined1 local_22; undefined1 uStack_21; undefined2 uStack_20; ushort local_1e; uint local_1c; int local_18; int local_14; char gap_8[8]; int local_8; char tail[4]; } frame_22;

  frame_22.local_1c = game_state.random;
  if (((PART(level_flags_2,1,1) & 8) != 0) && (((byte)game_state.turn & 7) == 7)) {
    game_state.sun_angle = game_state.sun_angle + 1;
    game_state.sun_direction[0] =
         (short)(*(int *)(cosine_table + (uint)game_state.sun_angle * 0x10) +
                 (*(int *)(cosine_table + (uint)game_state.sun_angle * 0x10) >> 0x1f & 0xffU) >> 8);
    game_state.sun_direction[2] =
         (short)(*(int *)(sine_table + (uint)game_state.sun_angle * 0x10) +
                 (*(int *)(sine_table + (uint)game_state.sun_angle * 0x10) >> 0x1f & 0xffU) >> 8);
    build_sunlight_tables();
    update_cell_shading(0,0x40);
  }
  if (((((byte)session_flags & 2) == 0) && ((PART(level_flags_2,1,1) & 0x10) != 0)) &&
     (iVar6 = (int)(short)game_state.light_count, iVar6 != 0)) {
    clear_all_terrain_lights();
    frame_22.local_18 = 0;
    frame_22.local_8 = 0;
    ptVar12 = game_state.lights;
    do {
      if (iVar6 <= frame_22.local_8) {
        return;
      }
      if (ptVar12->enabled != 0) {
        ptVar12->x = game_state.objects[ptVar12->object_id].x;
        uVar3 = game_state.objects[ptVar12->object_id].y;
        ptVar12->y = uVar3;
        uVar8 = (uint)ptVar12->x - (uint)game_state.tribes[player_tribe].camera_x;
        uVar7 = uVar8;
        if ((int)uVar8 < 0) {
          uVar7 = -uVar8;
        }
        uVar9 = uVar8;
        if (((uVar7 & 0x8000) != 0) && (uVar9 = uVar7 - 0x10000, (int)uVar8 < 1)) {
          uVar9 = 0x10000 - uVar7;
        }
        uVar8 = (uint)uVar3 - (uint)game_state.tribes[player_tribe].camera_y;
        uVar7 = uVar8;
        if ((int)uVar8 < 0) {
          uVar7 = -uVar8;
        }
        uVar10 = uVar8;
        if (((uVar7 & 0x8000) != 0) && (uVar10 = uVar7 - 0x10000, (int)uVar8 < 1)) {
          uVar10 = 0x10000 - uVar7;
        }
        if ((int)(uVar9 * uVar9 + uVar10 * uVar10) < 0x6910000) {
          frame_22.local_8 = frame_22.local_8 + 1;
          iVar13 = 0;
          ptVar12->height = game_state.objects[ptVar12->object_id].height;
          frame_22.local_1e = CONCAT11((char)(ptVar12->y >> 8),(char)(ptVar12->x >> 8)) & 0xfefe;
          PART(frame_22.uStack_20,0,1) = (char)frame_22.local_1e;
          cVar1 = (char)frame_22.uStack_20 + -6;
          PART(frame_22.uStack_20,1,1) = (char)(frame_22.local_1e >> 8);
          (*(uint32_t *)&frame_22.local_22) = CONCAT13(PART(frame_22.uStack_20,1,1) + -6,(uint3)CONCAT11(PART(frame_22.uStack_20,1,1),cVar1) << 0x10);
          uVar7 = frame_22.local_1c * 0x24a1 + 0x24df;
          frame_22.local_1c = uVar7 >> 0xd | uVar7 * 0x80000;
          bVar2 = ptVar12->flicker;
          frame_22.local_14 = 7;
          (*(uint32_t *)&frame_22.local_22) = CONCAT22(frame_22.uStack_20,frame_22.uStack_20);
          do {
            iVar11 = 7;
            iVar14 = iVar13;
            do {
              uVar4 = (*(uint32_t *)&frame_22.local_22);
              iVar11 = iVar11 + -1;
              iVar13 = iVar14 + 1;
              apply_light_to_cell((ushort)(*(uint32_t *)&frame_22.local_22),ptVar12,iVar14,
                                  (short)(frame_22.local_1c % (uint)bVar2) - (ushort)(bVar2 >> 1));
              (*(uint32_t *)&frame_22.local_22) = CONCAT31((*(uint32_t *)&frame_22.uStack_21),frame_22.local_22 + '\x02');
              iVar14 = iVar13;
            } while (iVar11 != 0);
            PART(frame_22.uStack_20,0,1) = SUB41(uVar4,2);
            uVar5 = (char)frame_22.uStack_20;
            frame_22.local_14 = frame_22.local_14 + -1;
            frame_22.uStack_21 = SUB41(uVar4,1);
            frame_22.uStack_20 = SUB42(uVar4,2);
            (*(uint32_t *)&frame_22.local_22) = CONCAT31(CONCAT21(frame_22.uStack_20,frame_22.uStack_21 + '\x02'),uVar5);
          } while (frame_22.local_14 != 0);
        }
      }
      ptVar12 = ptVar12 + 1;
      frame_22.local_18 = frame_22.local_18 + 1;
    } while (frame_22.local_18 < 0x32);
  }
  return;
}
