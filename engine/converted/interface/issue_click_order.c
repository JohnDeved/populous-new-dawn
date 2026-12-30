#include "../original.h"

// 004aa8b0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Send or plan the clicked order for the selected people and mark its target */

void issue_click_order(char param_1,char param_2,char param_3)

{
  sbyte sVar1;
  ushort uVar2;
  T_object *poVar3;
  char cVar4;
  ushort local_a;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if (click_allowed != 0) {
    sVar1 = game_state.tribes[player_tribe].staged_count;
    cVar4 = '\0';
    if (sVar1 < 7) {
      cVar4 = param_1;
    }
    uVar2 = (ushort)click_choices[click_choice];
    frame_8.local_8.x = uVar2;
    if (uVar2 == 1) {
      uVar2 = 0x27;
    }
    else {
      if (uVar2 != 2) {
        frame_8.local_8.y = (short)click_argument;
        if (param_2 != '\0') {
          (*(uint32_t *)&target_cell_x) = (*(uint32_t *)&target_cell_x) | 0x20000;
        }
        if (param_3 != '\0') {
          (*(uint32_t *)&target_cell_x) = (*(uint32_t *)&target_cell_x) | 0x40000;
        }
        set_tribe_command(player_tribe,(-(ushort)(cVar4 == '\0') & 0x20) + 0x37 + (short)sVar1,
                          PART(frame_8.local_8,0,4),(*(uint32_t *)&target_cell_x));
        DAT_0089bc26 = (undefined2)(*(uint32_t *)&target_cell_x);
        (*(uint32_t *)&target_cell_x) = (*(uint32_t *)&target_cell_x) & 0xfff9ffff;
        _DAT_0089bc22 = game_state.order_turn;
        if (cVar4 != '\0') {
          keep_command_for_next_stage();
          advance_staged_orders();
          update_click_context(1);
        }
        if (hovered_person == 0) {
          if (hovered_model == 0) {
            pointer_mark_object = 0;
            local_a = (*(uint32_t *)&target_cell_x) & 0xfefe;
            frame_8.local_8.y = ((local_a >> 8) + 1) * 0x100;
            frame_8.local_8.x = (((*(uint32_t *)&target_cell_x) & 0xfe) + 1) * 0x100;
            frame_8.local_8.height = 0;
            poVar3 = create_secondary_object(7,0x3d,player_tribe,&frame_8.local_8);
            if (poVar3 != (T_object *)0x0) {
              poVar3->height = poVar3->height + -0xa0;
              *(undefined2 *)&poVar3->field_0x6c = 4;
            }
            pointer_mark_timer = 5;
            play_sound(0,0x6a,1);
          }
          else if (hovered_model != 0) {
            pointer_mark_object = hovered_model;
            pointer_mark_timer = 5;
            play_sound(0,0x6a,1);
          }
        }
        else if (hovered_person != 0) {
          pointer_mark_object = hovered_person;
          pointer_mark_timer = 5;
          play_sound(0,0x6a,1);
        }
        goto LAB_004aaad6;
      }
      uVar2 = 0x1e;
    }
    set_tribe_command(player_tribe,uVar2,0,0);
  }
LAB_004aaad6:
  set_pointer_tool(0,game_state.tribes + player_tribe);
  return;
}
