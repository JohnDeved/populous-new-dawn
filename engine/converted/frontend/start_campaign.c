#include "../original.h"

// 004c3340
/* Intro film, fresh record, star map. Only the film of the English version is known here */

void start_campaign(void)

{
  player_tribe = 0;
  play_video(s_FMV_p3intro1_tgq_005d46bc,1,0,0,music_volume);
  load_level_flags = load_level_flags & 0xfff7ffff;
  reset_tribe_names();
  create_campaign_record(0);
  game_state.game_flags = game_state.game_flags & 0xfffffffe;
  load_level_flags = load_level_flags & 0xfbffffff;
  star_map_flags = 1;
  set_interface_state_2_3(10);
  game_state.tribe_count = menu_tribe_count;
  game_state.tribes_in_level = menu_tribe_count;
  clear_order_queues();
  init_tribes();
  queue_order_packet();
  clear_staged_packets();
  campaign_record[0x60] = campaign_record[0x60] | 4;
  game_was_picked = 1;
  return;
}
