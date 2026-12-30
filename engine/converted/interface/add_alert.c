#include "../original.h"

// 00431ea0
/* Fight, preaching or spell alert for a place far from the view, not twice for the same place */

void add_alert(int param_1,sbyte param_2,sbyte param_3,byte param_4)

{
  T_message *pmVar1;
  bool bVar2;
  char cVar3;
  T_position *ppVar4;
  int iVar5;
  uint uVar6;
  int iVar7;
  ushort uVar8;
  ushort *puVar9;
  struct __attribute__((packed)) { T_position local_c; char gap_4[2]; ushort local_4; ushort local_2; } frame_c;

  bVar2 = false;
  if ((((byte)session_flags_2 & 8) == 0) && ((player_tribe == param_2 || (player_tribe == param_3)))
     ) {
    iVar7 = (int)player_tribe;
    frame_c.local_c.x = game_state.tribes[iVar7].camera_x;
    frame_c.local_c.y = game_state.tribes[iVar7].camera_y;
    frame_c.local_c.height = *(short *)&game_state.tribes[iVar7].field_0x28;
    move_by_angle(&frame_c.local_c,game_state.tribes[iVar7].camera_angle,0x800);
    frame_c.local_4 = frame_c.local_c.x;
    frame_c.local_2 = frame_c.local_c.y;
    ppVar4 = (T_position *)(param_1 + 0x3d);
    iVar7 = calc_squared_distance_toroidal(ppVar4,(T_position *)&frame_c.local_4);
    if (0xffffff < iVar7) {
      uVar8 = CONCAT11((char)((ushort)*(undefined2 *)(param_1 + 0x3f) >> 8),(char)(ppVar4->x >> 8))
              & 0xfefe;
      for (pmVar1 = oldest_message; pmVar1 != (T_message *)0x0; pmVar1 = pmVar1->older_first_next) {
        if ((message_kinds[(char)pmVar1->kind].alert_sort == param_4) &&
           (iVar7 = half_cell_distance_squared(uVar8,pmVar1->target_cell), iVar7 < 0x91)) {
          bVar2 = true;
          break;
        }
      }
      if (!bVar2) {
        if (DAT_006841e4 != '\0') {
          iVar7 = 0;
          puVar9 = closed_alerts;
          if ('\0' < DAT_006841e4) {
            do {
              if ((puVar9[1] & 0x3fff) != 0) {
                iVar7 = iVar7 + 1;
                iVar5 = half_cell_distance_squared(uVar8,*puVar9);
                if (iVar5 < 0x91) {
                  bVar2 = true;
                  break;
                }
              }
              puVar9 = puVar9 + 2;
            } while (iVar7 < DAT_006841e4);
          }
        }
        if (!bVar2) {
          if (param_4 == 1) {
            uVar6 = 5;
          }
          else if (param_4 == 2) {
            uVar6 = 8;
          }
          else if (param_4 == 3) {
            uVar6 = 9;
          }
          else {
            uVar6 = PART(frame_c.local_c,0,4) & 0xff;
          }
          cVar3 = add_message(uVar6);
          if ((message_kinds[(char)messages[cVar3].kind].flags & 0x40) != 0) {
            messages[cVar3].flags = messages[cVar3].flags | 0x20;
            messages[cVar3].return_cell =
                 CONCAT11((char)(game_state.tribes[player_tribe].camera_y >> 8),
                          (char)(game_state.tribes[player_tribe].camera_x >> 8)) & 0xfefe;
            messages[cVar3].return_angle = game_state.tribes[player_tribe].camera_angle;
            messages[cVar3].target_cell =
                 CONCAT11((char)((ushort)*(undefined2 *)(param_1 + 0x3f) >> 8),
                          (char)(ppVar4->x >> 8)) & 0xfefe;
            messages[cVar3].target_angle = 0xffff;
          }
          if (player_tribe == param_2) {
            param_2 = param_3;
          }
          messages[cVar3].tribe = param_2 + 1;
        }
      }
    }
  }
  return;
}
