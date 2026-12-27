#include "../original.h"

// 004314c0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Move, age, open and delete the T_message tabs, once per frame */

void step_messages(void)

{
  uint uVar1;
  bool bVar2;
  short sVar3;
  uint uVar4;
  int *piVar5;
  int iVar6;
  int iVar7;
  uint3 uVar9;
  int iVar8;
  ushort uVar10;
  char cVar11;
  T_message *pmVar12;
  ushort *puVar13;
  ushort local_3a;
  struct __attribute__((packed)) { undefined8 local_38; uint local_30; int local_2c; int local_28; undefined8 local_24; int local_1c; int local_18; int local_14; int local_10; int local_c; int local_8; undefined4 local_4; } frame_38;

  DAT_00683b78 = 0x2800;
  DAT_00683b7c = 0xccc;
  DAT_00683b80 = 0x10000;
  uVar4 = parameterize_by_screen_width(0xccc);
  if ((uVar4 & 1) != 0) {
    DAT_00683b7c = DAT_00683b7c + 0x66;
  }
  pointed_message_tab = 0;
  DAT_006841e5 = 0;
  frame_38.local_30 = (uint)(game_state.turn != _DAT_00683b84);
  if (frame_38.local_30 != 0) {
    _DAT_00683b84 = game_state.turn;
  }
  if (message_count != 0) {
    move_messages();
    piVar5 = (int *)pointer_position();
    frame_38.local_2c = *piVar5;
    frame_38.local_28 = piVar5[1];
    iVar6 = parameterize_by_screen_width(DAT_00683b78);
    if ((frame_38.local_2c < iVar6) ||
       (iVar6 = parameterize_by_screen_width(DAT_00683b78 + DAT_00683b7c), iVar6 < frame_38.local_2c)) {
      PART(frame_38.local_24,4,4) = 0;
    }
    else {
      PART(frame_38.local_24,4,4) = 1;
    }
    pmVar12 = oldest_message;
    uVar4 = 0xffffffff;
    frame_38.local_18 = 0;
    PART(frame_38.local_38,4,4) = 0;
    iVar6 = parameterize_by_screen_width(DAT_00683b78);
    frame_38.local_1c = parameterize_by_screen_width(DAT_00683b7c);
    for (; pmVar12 != (T_message *)0x0; pmVar12 = pmVar12->older_first_next) {
      if (((byte)session_flags & 2) == 0) {
        if (frame_38.local_30 != 0) {
          pmVar12->age = pmVar12->age + 1;
        }
        if ((pmVar12->flags & 0x200000) != 0) {
          PART(frame_38.local_38,0,2) = ((pmVar12->target_cell & 0xfe) + 1) * 0x100;
          local_3a = pmVar12->target_cell & 0xfefe;
          PART(frame_38.local_38,2,2) = ((local_3a >> 8) + 1) * 0x100;
          if (((camera_glides == '\0') || (((camera_goal_x ^ (ushort)frame_38.local_38) & 0xfe00) != 0)) ||
             (((camera_goal_y ^ PART(frame_38.local_38,2,2)) & 0xfe00) != 0)) {
            PART(frame_38.local_24,0,2) = game_state.tribes[player_tribe].camera_x;
            PART(frame_38.local_24,2,2) = game_state.tribes[player_tribe].camera_y;
            iVar7 = calc_squared_distance_toroidal((T_position *)&frame_38.local_24,(T_position *)&frame_38.local_38);
            if (0xfff < iVar7) {
              pmVar12->flags = pmVar12->flags | 8;
              PART(frame_38.local_38,4,4) = 1;
            }
          }
        }
        if ((pmVar12->flags & 8) == 0) {
          if (((frame_38.local_30 != 0) && (pmVar12->life != 0)) &&
             (sVar3 = pmVar12->life + -1, pmVar12->life = sVar3, sVar3 == 0)) {
            uVar1 = pmVar12->flags;
            pmVar12->flags = uVar1 | 8;
            pmVar12->flags = uVar1 | 0x10008;
            goto LAB_004316d9;
          }
        }
        else {
LAB_004316d9:
          PART(frame_38.local_38,4,4) = 1;
        }
        if (((uVar4 == 0xffffffff) && (uVar1 = pmVar12->flags, (uVar1 & 0x20000) != 0)) &&
           ((uVar1 & 0xc0000) != 0)) {
          uVar4 = (int)((int)&pmVar12[-0x250f8].y + 2) / 0x2d;
          pmVar12->flags = uVar1 & 0xfffdffff;
          if ((uVar1 & 0x10) != 0) {
            sVar3 = parameterize_by_screen_height(pmVar12->y);
            frame_38.local_4 = parameterize_by_screen_height(pmVar12->height);
            frame_38.local_8 = 0;
            frame_38.local_c = 0;
            frame_38.local_10 = 0;
            frame_38.local_14 = 0;
            uVar1 = pmVar12->flags;
            uVar9 = (uint3)(uVar1 >> 8);
            if ((uVar1 & 0x100000) == 0) {
              if (((uVar1 & 1) == 0) || ((uVar1 & 0x200) != 0)) {
                iVar7 = (uint)uVar9 << 8;
              }
              else {
                iVar7 = CONCAT31(uVar9,2);
              }
            }
            else {
              iVar7 = CONCAT31(uVar9,1);
            }
            show_message_box(iVar7,(int)pmVar12->text);
            frame_38.local_14 = (int)(short)iVar6;
            frame_38.local_c = (short)frame_38.local_1c + frame_38.local_14;
            frame_38.local_10 = (int)sVar3;
            frame_38.local_8 = (short)frame_38.local_4 + frame_38.local_10;
            grow_message_box_from(&frame_38.local_14);
            set_message_box_tab(uVar4 & 0xff);
            messages[(char)uVar4].flags = messages[(char)uVar4].flags | 2;
          }
        }
      }
      pmVar12->flags = pmVar12->flags & 0xfffffffb;
      bVar2 = false;
      if ((((PART(frame_38.local_24,4,4) != 0) && (frame_38.local_18 == 0)) &&
          ((bVar2 = true, message_box_state == 2 || (message_box_state == 3)))) &&
         (((int)messages - (int)pmVar12) / 0x2d + (int)message_box_tab != 0)) {
        bVar2 = false;
      }
      if (bVar2) {
        iVar7 = parameterize_by_screen_height(pmVar12->y);
        iVar8 = parameterize_by_screen_height(pmVar12->height);
        if ((((iVar6 <= frame_38.local_2c) && (frame_38.local_2c < frame_38.local_1c + iVar6)) && (iVar7 <= frame_38.local_28)) &&
           (frame_38.local_28 < iVar8 + iVar7)) {
          frame_38.local_18 = 1;
          DAT_006841e5 = 1;
          pointed_message_tab = (short)((int)((int)&pmVar12[-0x250f8].y + 2) / 0x2d) + 1;
          pmVar12->flags = pmVar12->flags | 4;
        }
      }
    }
    if (PART(frame_38.local_38,4,4) != 0) {
      iVar6 = 0;
      pmVar12 = messages;
      do {
        if ((pmVar12->kind != 0) && ((pmVar12->flags & 8) != 0)) {
          cVar11 = (char)iVar6;
          (&DAT_00683b88)[(char)messages[cVar11].kind] =
               (&DAT_00683b88)[(char)messages[cVar11].kind] + -1;
          message_count = message_count + -1;
          if ((message_kinds[(char)messages[cVar11].kind].alert_sort != 0) &&
             ((messages[cVar11].flags & 0x10000) == 0)) {
            remember_closed_alert(messages + cVar11);
          }
          messages[cVar11].kind = 0;
        }
        iVar6 = iVar6 + 1;
        pmVar12 = pmVar12 + 1;
      } while (iVar6 < 0x20);
      sort_messages();
    }
  }
  if ((frame_38.local_30 != 0) && (DAT_006841e4 != '\0')) {
    iVar6 = 0;
    puVar13 = closed_alerts;
    iVar7 = (int)DAT_006841e4;
    if (0 < iVar7) {
      do {
        uVar10 = puVar13[1];
        if ((uVar10 & 0x3fff) != 0) {
          iVar6 = iVar6 + 1;
          uVar10 = (uVar10 - 1 ^ uVar10) & 0x3fff ^ uVar10;
          puVar13[1] = uVar10;
          if ((uVar10 & 0x3fff) == 0) {
            DAT_006841e4 = DAT_006841e4 + -1;
          }
        }
        puVar13 = puVar13 + 2;
      } while (iVar6 < iVar7);
    }
  }
  return;
}
