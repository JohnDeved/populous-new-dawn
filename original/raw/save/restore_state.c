#include "../original.h"

// 00442b50
/* Rebuild lists, counts and level art after the state block of a demo was read */
void restore_state(void)
{
  int rules = PART(game_state, 0xd195a, 1);

  convert_state_for_file(0);
  rebuild_object_lists();
  recount_tribes();
  count_guard_posts();
  reset_info_panels();
  restore_armageddon_view();
  clear_resolution_related();
  change_landscape_bank(game_state.landscape_bank);
  load_model_bank(game_state.object_bank);
  set_fog_of_war(rules & 1);
  set_level_shamanless(rules >> 1 & 1);
  clear_order_queues();
  queue_order_packet();
  queue_computer_packets();
  render_state_flags |= 0x80;
  update_cell_shading(0, 0x40);
  restore_level_markers();
  load_messages();
  choose_spells_panel(game_state.game_flags >> 5 & 1);
}
