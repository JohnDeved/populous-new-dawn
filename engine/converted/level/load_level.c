#include "../original.h"

// 0042b230
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Start a level: clear cells, load files, count people, place the tribes */

void load_level(int level_number_arg,uint objs_number_arg,byte flags)

{
  bool bVar1;
  uint uVar2;
  undefined2 extraout_var;
  int iVar3;
  int iVar4;
  byte bVar5;
  undefined4 *puVar6;
  T_cell *pcVar7;
  ushort *puVar8;
  T_tribe *tribe;
  T_tribe_profile *ptVar9;

  bVar1 = false;
  puVar6 = &person_path_searches;
  for (iVar3 = 8; iVar3 != 0; iVar3 = iVar3 + -1) {
    *puVar6 = 0;
    puVar6 = puVar6 + 1;
  }
  end_armageddon(1);
  clear_objects_and_cells();
  session_flags = session_flags & 0xf9ffffff;
  level_flags_1 = level_flags_1 & 0xffffffdf;
  pcVar7 = game_state.cells;
  for (iVar3 = 0x10000; iVar3 != 0; iVar3 = iVar3 + -1) {
    pcVar7->flags = 0;
    pcVar7 = (T_cell *)&pcVar7->height;
  }
  clear_creature_counters();
  if ((flags & 1) == 0) {
    level_flags = level_flags & 0xfffffffd;
  }
  else {
    level_flags = level_flags | 2;
  }
  apply_fog_option();
  clear_level_interface();
  game_state.wild_people_at_start = 0;
  reset_wood_searches();
  game_state.game_flags = game_state.game_flags & 0xfffffe01;
  puVar8 = &game_state.burnt_ground_count;
  for (iVar3 = 200; iVar3 != 0; iVar3 = iVar3 + -1) {
    *(undefined4 *)puVar8 = 0;
    puVar8 = puVar8 + 2;
  }
  *puVar8 = 0;
  clear_messages();
  clear_flyby();
  change_display_setting(8,0,0xffffffff);
  change_display_setting(10,(short)player_tribe,0);
  unlock_input(1);
  bVar5 = (byte)level_number_arg;
  if (level_number != 0) {
    if (((char)landscape_bank != level_number_arg) &&
       ((landscape_bank = bVar5, game_state.landscape_bank = bVar5,
        set_landscape_file_names(level_number_arg), landscape_mode == 2 || (landscape_mode == 3))))
    {
      load_landscape_colors();
      if (landscape_bank == 0x36) {
        load_topmap_landscape();
      }
      else {
        load_tiled_landscape();
      }
      if (DAT_0089c6f3 != '\0') {
        level_flags_1 = level_flags_1 | 1;
      }
      d3d_palette_chanage();
    }
    load_model_bank(objs_number_arg);
    uVar2 = load_level_files((int)level_number);
    if (uVar2 != 0) {
      bVar1 = true;
    }
  }
  if (bVar1) {
    game_state.object_bank = (byte)objs_number_arg;
    PART(game_state,858458,1) = flags;
    game_state.landscape_bank = bVar5;
    recount_tribes();
    count_guard_posts();
    iVar3 = 0x89d1c8;
    game_state.wild_people_at_start = wild_people_count;
    iVar4 = 4;
    do {
      *(undefined4 *)(iVar3 + 0x921) = 6;
      iVar3 = iVar3 + 0xc65;
      iVar4 = iVar4 + -1;
    } while (iVar4 != 0);
    iVar3 = 0;
    tribe = game_state.tribes;
    if (game_state.tribe_count != 0) {
      do {
        reset_tribe_camera(tribe);
        if ((load_level_flags & 0x200) == 0) {
          set_shaman_start_point(tribe);
          order_shaman_start(tribe);
          tribe->flags = tribe->flags & 0xfffeffff;
        }
        iVar3 = iVar3 + 1;
        tribe = tribe + 1;
      } while (iVar3 < (int)(uint)game_state.tribe_count);
    }
    set_network_alliances();
    set_start_knowledge();
    if ((flags & 2) == 0) {
      level_flags = level_flags & 0xffff7fff;
    }
    else {
      level_flags = level_flags | 0x8000;
    }
    apply_shamanless_option();
    collect_level_rewards(0);
    set_network_spells();
    set_view_size(CONCAT22(extraout_var,_DAT_0089c6c3),1);
    window_button = 0xffff;
    init_hud();
    switch_tooltips_off();
    if ((level_flags & 0x800) != 0) {
      switch_tooltips_on();
    }
    clear_script_variables();
    if (((session_flags & 8) != 0) && ((level_header.flags & 8) != 0)) {
      begin_land_shaping();
    }
    if (5 < level_number) {
      iVar3 = 0;
      ptVar9 = game_state.profiles;
      do {
        iVar4 = 0;
        do {
          if ((ptVar9->spells & 1 << ((byte)iVar4 & 0x1f)) != 0) {
            pause_spell(iVar3,iVar4);
          }
          iVar4 = iVar4 + 1;
        } while (iVar4 < 0x20);
        if ((ptVar9->spells & 4) != 0) {
          resume_spell(iVar3,2);
        }
        if ((ptVar9->spells & 0x20000) != 0) {
          resume_spell(iVar3,0x11);
        }
        ptVar9 = ptVar9 + 1;
        iVar3 = iVar3 + 1;
      } while (ptVar9 < game_state.computer_attributes);
      return;
    }
  }
  else {
    set_flat_land();
    sunlight_init_default();
  }
  return;
}
