#include "../original.h"

// 00427730
/* Copy a slot to the current game and load its level. Returns 0 if there is none, 2 if it was
   saved on the star map, else 1 */

/* The view that was saved, in one of five bits of game_flags */
static inline __attribute__((always_inline)) void show_saved_view(void)

{
  int view;

  view = 0;
  if ((game_state.game_flags & 0x400) != 0) {
    view = 1;
  }
  if ((game_state.game_flags & 0x800) != 0) {
    view = 2;
  }
  if ((game_state.game_flags & 0x1000) != 0) {
    view = 3;
  }
  if ((game_state.game_flags & 0x2000) != 0) {
    toggle_world_view();
  }
  else {
    change_display_setting(0xc,view,0);
  }
}

static inline __attribute__((always_inline)) void show_special_spells(void)

{
  int spell;

  for (spell = 0; spell < 0x16; spell = spell + 1) {
    if (spell_payment_type(spell,(int)player_tribe) != 0 && spell_table[spell].kind == 2) {
      set_special_spell(spell);
      enable_spell((byte)spell,(int)player_tribe);
    }
  }
}

int load_game(int slot)

{
  int length;
  int single;
  int level;
  char folder[272];
  char from[272];
  char to[272];

  player_tribe = 0;
  close_info_panels();
  clear_resolution_related();
  keep_input_locks(0);
  get_global_file_path(folder,&DAT_005999ec,0);
  _sprintf(from,s__s__s_02d__s_0059c1b4,folder,s_SAVGAM_0059c1d0,slot,&DAT_00599830);
  length = 0;
  file_name_validation(global_string_buffer,from);
  read_file_to_mem(global_string_buffer,campaign_record,0x1398,&length);
  if (length != 0x1398) {
    return 0;
  }
  single = PART(campaign_record,5008,4) & 0x100;
  session_flags = session_flags & 0xfffffffb;
  level = campaign_record[0x1396];
  choose_star_map_level(level + 1);
  level_flags = level_flags & 0xffffffef;
  session_flags_2 = session_flags_2 & 0xfffffdff;
  session_flags = session_flags & 0xffffefff;
  if (single) {
    if (write_campaign_record(campaign_record,0) == 0) {
      return 0;
    }
    level_number = level;
    set_next_star_map_body(star_map_body_of(level_number));
    load_level_header(level_number);
    restore_level_from_campaign(level);
    load_level_flags = load_level_flags & 0xfbffffff;
    _sprintf(from,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,slot,&DAT_0059c1b0,level);
    _sprintf(to,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,0,&DAT_0059c1b0,level);
    if (get_file_attrs(from) == 0 || copy_file(from,to) != 0 || read_level_save(level) == 0) {
      return 0;
    }
    start_level_view(level,1);
    show_saved_view();
    game_state.game_flags = game_state.game_flags | 1;
  }
  else {
    game_state.game_flags = game_state.game_flags & 0xfffffffe;
    for (level = 0; level < 0x1f; level = level + 1) {
      if (level == 0x1e) {
        level = 99;
      }
      _sprintf(from,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,slot,&DAT_0059c1b0,level);
      _sprintf(to,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,0,&DAT_0059c1b0,level);
      if (get_file_attrs(from) != 0 && copy_file(from,to) != 0) {
        return 0;
      }
    }
    if (write_campaign_record(campaign_record,0) == 0) {
      return 0;
    }
    level = campaign_record[0x1396];
    level_number = get_level_number(level);
    if (level_number == 0x36) {
      select_first_unwon_level();
    }
    else {
      set_next_star_map_body(star_map_body_of(level_number));
    }
    load_level_header(level_number);
    restore_level_from_campaign(level);
    start_level_view(level,1);
    show_saved_view();
    if (read_level_save(level) == 0) {
      start_level((int)landscape_bank,(uint)current_obj_num,(byte)((level_flags & 4) >> 2));
    }
  }
  show_special_spells();
  if ((game_state.game_flags & 2) == 0) {
    level_flags_2 = level_flags_2 & 0xfdafffff;
    change_display_setting(8,0,0xffffffff);
    unlock_input(0x20);
  }
  else {
    level_flags_2 = level_flags_2 | 0x2500000;
    change_display_setting(8,0,1);
    change_display_setting(10,(short)player_tribe,0);
    lock_input(0x20);
  }
  if (single) {
    return 1;
  }
  return 2 - (uint)((PART(campaign_record,5008,4) & 0x2000000) == 0);
}
