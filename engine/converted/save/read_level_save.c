#include "../original.h"

// 00426e60
/* Read the state block, then rebuild lists, counts, messages and level art. Level 99 is the star map
   after a mission. For it the original loads land 0 and models 1, which nothing shows. Left out: that,
   and states of older versions */

uint read_level_save(int level)

{
  int length;
  T_person *shaman;
  byte state;
  char folder[272];
  char path[272];

  get_global_file_path(folder,&DAT_005999ec,0);
  _sprintf(path,s__s__s00__s_02d_0059c1dc,folder,s_SAVGAM_0059c1d0,&DAT_0059c1b0,level);
  length = 0;
  file_name_validation(global_string_buffer,path);
  read_file_to_mem(global_string_buffer,&game_state,0xfffffff,&length);
  if (length == 0) {
    return 0;
  }
  if (level == 99) {
    load_level_flags = load_level_flags | 0x200;
    set_fog_of_war(0);
    set_level_shamanless(0);
  }
  else {
    load_level_flags = load_level_flags & 0xfffffdff;
    change_landscape_bank(level_header.landscape_bank);
    load_model_bank(level_header.object_bank);
    set_fog_of_war(level_header.flags & 1);
    set_level_shamanless((level_header.flags & 2) >> 1);
  }
  convert_state_for_file(0);
  load_messages();
  choose_spells_panel((game_state.game_flags & 0x20) >> 5);
  rebuild_object_lists();
  recount_tribes();
  count_guard_posts();
  reset_info_panels();
  clear_order_queues();
  render_state_flags = render_state_flags | 0x80;
  if (level != 99) {
    return 1;
  }
  shaman = game_state.tribes[player_tribe].shaman;
  if (shaman == 0) {
    return 1;
  }
  clear_person_orders(shaman);
  cancel_obstacle_steering((T_object *)shaman);
  if ((shaman->flags2 & 0x100000) == 0) {
    shaman->previous_state = shaman->state;
    state = person_types[shaman->model].default_state;
    if ((game_state.game_flags & 2) != 0 && shaman->model == 7) {
      state = 0x27;
    }
    empty_unit_function(shaman);
    shaman->state = state;
    init_object_state((T_object *)shaman);
  }
  shaman->anchor_x = (shaman->x & 0xfe00) + 0x100;
  shaman->anchor_y = (shaman->y & 0xfe00) + 0x100;
  shaman->resting_slot = 0;
  return 1;
}
