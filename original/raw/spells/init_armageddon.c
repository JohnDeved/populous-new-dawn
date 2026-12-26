#include "../original.h"

// 00477060
/* Start Armageddon if at least two tribes live: lock the view, clear the arena, rebuild and number
   the armies */

void init_armageddon(T_object *object)

{
  byte unit_type;
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  char cVar4;
  int iVar5;
  T_creation_args *pcVar6;
  int iVar7;
  char local_5;

  local_5 = '\0';
  bVar2 = true;
  if ((((PART(session_flags,3,1) & 6) != 0) && (((byte)session_flags & 8) == 0)) ||
     (iVar5 = count_living_tribes(), iVar5 < 2)) {
    bVar2 = false;
  }
  if (bVar2) {
    game_state.armageddon = object;
    object->x = (object->x & 0xfe00) + 0x100;
    object->y = (object->y & 0xfe00) + 0x100;
    if (game_state.armageddon != (T_object *)0x0) {
      game_state.game_flags = game_state.game_flags | 2;
      level_flags_2 = level_flags_2 | 0x2500000;
      request_camera_focus(&(game_state.armageddon)->x,0xffffffff,1);
      vconfig_index_start = 0;
      DAT_0089c6eb = 0;
      if (draw_mode == 2) {
        set_world_view_at_once(0);
      }
      change_display_setting(0xc,0,1);
      change_display_setting(8,0,1);
      change_display_setting(10,(short)player_tribe,0);
      lock_input(0x20);
    }
    iVar5 = 0;
    iVar7 = 0x89d1c8;
    cVar3 = '\0';
    if (game_state.tribe_count != 0) {
      do {
        *(uint *)(iVar7 + 0x93d) = *(uint *)(iVar7 + 0x93d) & 0xfffffeff;
        cVar4 = is_tribe_out(iVar5);
        if (cVar4 == '\0') {
          (&object->field_0x80)[iVar5] = cVar3;
          cVar3 = cVar3 + '\x01';
        }
        iVar5 = iVar5 + 1;
        iVar7 = iVar7 + 0xc65;
      } while (iVar5 < (int)(uint)game_state.tribe_count);
    }
    if ((object->flags2 & 0x400) == 0) {
      pcVar6 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar6 = creation_args_top;
    }
    if (pcVar6 != (T_creation_args *)0x0) {
      local_5 = *(char *)pcVar6;
    }
    if (local_5 != '\0') {
      create_test_armies(object);
    }
    iVar5 = 1;
    clear_arena_objects(object);
    do {
      poVar1 = object_by_id[iVar5];
      if (poVar1->class == 2) {
        iVar5 = (int)(char)unit_type_array_building[poVar1->model].field_0x40;
        unit_type = unit_type_array_building[poVar1->model].field_0x41;
        iVar7 = iVar5;
        if (0 < iVar5) {
          do {
            create_object(1,unit_type,poVar1->tribe,(T_position *)&poVar1->x);
            iVar7 = iVar7 + -1;
          } while (iVar7 != 0);
        }
        delete_object(poVar1);
      }
      iVar5 = iVar5 + 1;
    } while (iVar5 < 0x280);
    rebuild_armageddon_armies(object);
    number_arena_fighters(object);
    if ((object->flags4 & 0x10) == 0) {
      play_sound(object,0xaf,2);
    }
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 0x47;
      init_object_state(object);
    }
    object->substate = 0;
    object->flags2 = object->flags2 | 0x40000000;
  }
  return;
}
