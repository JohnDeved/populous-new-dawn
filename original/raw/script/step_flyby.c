#include "../original.h"

// 00449320
/* Advance the flyby by one drawn frame */

void step_flyby(void)

{
  undefined1 *puVar1;
  char cVar2;
  int iVar3;
  uint uVar4;
  byte *pbVar5;
  char *pcVar6;
  char *pcVar7;
  undefined4 local_4;

  if (((PART(game_state,838239,1) & 1) != 0) && (((byte)session_flags & 2) == 0)) {
    if (PART(game_state,838236,1) == '\0') {
      for (pbVar5 = (byte *)((int)(game_state.scripts + 3) +
                            (uint)(byte)PART(game_state,838234,1) * 8 + 0x10);
          (((PART(game_state,838239,1) & 8) == 0 &&
           ((int)(uint)(byte)PART(game_state,838234,1) < (int)(char)PART(game_state,838235,1))) &&
          ((*pbVar5 != 0 && (*(short *)(pbVar5 + 4) <= (short)PART(game_state,838248,2)))));
          pbVar5 = pbVar5 + 8) {
        PART(game_state,838238,1) = PART(game_state,838238,1) | '\x01' << (*pbVar5 & 0x1f);
        *(undefined2 *)(&game_state.field_0xccb6c + (uint)*pbVar5 * 4) = *(undefined2 *)(pbVar5 + 6)
        ;
        *(undefined2 *)(&game_state.field_0xccb6a + (uint)*pbVar5 * 4) = 0;
        if (flyby_track_functions[(uint)*pbVar5 * 2] != (code *)0x0) {
          (*flyby_track_functions[(uint)*pbVar5 * 2])(pbVar5);
        }
        PART(game_state,838234,1) = PART(game_state,838234,1) + '\x01';
      }
      if (*(char *)((int)(game_state.scripts + 3) + (uint)(byte)PART(game_state,838234,1) * 8 + 0x10) ==
          '\0') {
        PART(game_state,838239,1) = PART(game_state,838239,1) | 0x48;
      }
      uVar4 = 1;
      do {
        if ((1 << ((byte)uVar4 & 0x1f) & (uint)(byte)PART(game_state,838238,1)) != 0) {
          local_4 = uVar4 & 0xff;
          if (flyby_track_functions[local_4 * 2 + 1] == (code *)0x0) {
            cVar2 = '\x01';
          }
          else {
            cVar2 = (*flyby_track_functions[local_4 * 2 + 1])();
          }
          *(short *)(&game_state.field_0xccb6a + local_4 * 4) =
               *(short *)(&game_state.field_0xccb6a + local_4 * 4) + 1;
          if (cVar2 != '\0') {
            PART(game_state,838238,1) = PART(game_state,838238,1) & ~('\x01' << ((byte)uVar4 & 0x1f));
          }
        }
        uVar4 = uVar4 + 1;
      } while ((int)uVar4 < 7);
      PART(game_state,838248,2) = PART(game_state,838248,2) + 1;
      if (((PART(game_state,838239,1) & 8) != 0) && (PART(game_state,838238,1) == '\0')) {
        PART(game_state,838239,1) = PART(game_state,838239,1) & 0xfe;
        release_frame_limit(1);
        puVar1 = &game_state.tribes[player_tribe].field_0x34;
        if (*(short *)puVar1 != 0) {
          *(undefined2 *)puVar1 = 0;
          change_display_setting(0xc,0,0);
        }
        unlock_input(0x40);
      }
      if (((PART(game_state,838239,1) & 0x40) != 0) && ((PART(game_state,838239,1) & 0x80) == 0)) {
        local_4 = CONCAT31(((B3 *)((uint8_t *)&(local_4) + 1))->v,(char)(game_state.tribes[player_tribe].camera_x >> 8)) &
                  0xfffffffe;
        local_4 = CONCAT22(PART(local_4,2,2),
                           CONCAT11((char)(game_state.tribes[player_tribe].camera_y >> 8),
                                    (undefined1)local_4)) & 0xfffffeff;
        iVar3 = half_cell_distance_squared(local_4,PART(game_state,842014,4));
        if (iVar3 < 0x91) {
          unlock_input(0x40);
          PART(game_state,838239,1) = PART(game_state,838239,1) | 0x80;
          return;
        }
      }
    }
    else {
      DAT_0059cd3c = DAT_0059cd3c + frames_last_second;
      DAT_0059cd3c = DAT_0059cd3c / 2;
      PART(game_state,838236,1) = PART(game_state,838236,1) + -1;
      if (PART(game_state,838236,1) == '\0') {
        PART(game_state,838237,1) = SUB41(DAT_0059cd3c,0);
        PART(game_state,838248,2) = 0;
        if ((char)PART(game_state,838237,1) < '\b') {
          PART(game_state,838237,1) = 8;
        }
        if ('\x18' < (char)PART(game_state,838237,1)) {
          PART(game_state,838237,1) = 0x18;
        }
        pcVar6 = &game_state.field_0xcca6a;
        do {
          if (*pcVar6 == '\0') break;
          pcVar7 = pcVar6 + 8;
          *(short *)(pcVar6 + 4) =
               (short)(((int)(char)PART(game_state,838237,1) * (int)*(short *)(pcVar6 + 4)) / 10);
          *(short *)(pcVar6 + 6) =
               (short)(((int)(char)PART(game_state,838237,1) * (int)*(short *)(pcVar6 + 6)) / 10);
          pcVar6 = pcVar7;
        } while (pcVar7 < &game_state.field_0xccb6a);
        if (((draw_mode == 2) || (world_view_step != 0)) && (opening_camera_kind != 1)) {
          world_view_step = 0;
          DAT_0089ce35 = 0;
          DAT_005fe420 = 0;
          DAT_0089ce34 = 0;
          FUN_0041cdc0((int)(short)game_state.tribes[player_tribe].camera_angle);
          DAT_0089c6eb = 0;
          set_world_view_at_once(0);
        }
        puVar1 = &game_state.tribes[player_tribe].field_0x34;
        *(short *)puVar1 = *(short *)puVar1 << 6;
      }
    }
  }
  return;
}
