#include "../original.h"

// 004b1e10
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Start the tutorial: level 79, single player, tutorial flag 04000000. The counterpart of 00410d00
    */

void start_tutorial(void)

{
  level_flags = level_flags & 0xffffffef | 0x400000;
  reset_tribe_names();
  load_level_flags = load_level_flags & 0xfff7ffff;
  current_frame_buffer = 0;
  update_screen_2((void *)0x0,0,0);
  update_screen_4(1);
  load_level_flags = load_level_flags | 0x4000000;
  open_window(3);
  game_state.game_flags = game_state.game_flags | 1;
  level_number = 0x4f;
  DAT_0098f64c = 0;
  campaign_record[0x1396] = 0;
  _DAT_0098f648 = 0x10000;
  load_level_header(0x4f);
  game_state.tribe_count = level_header.tribe_count;
  game_state.tribes_in_level = level_header.tribe_count;
  clear_order_queues();
  init_tribes();
  queue_order_packet();
  clear_staged_packets();
  init_level_from_header();
  player_tribe = 0;
  start_level((uint)level_header.landscape_bank,(uint)level_header.object_bank,level_header.flags);
  FUN_0042c730(1,0);
  set_world_view_at_once(1);
  PART(campaign_record,5008,4) = PART(campaign_record,5008,4) | 0x100;
  return;
}
