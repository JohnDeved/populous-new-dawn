#include "../original.h"

// 0042b590
/* Reset orders, routes and random numbers, then load a level */

void start_level(int level_number_arg,uint objs_number_arg,byte level_flags)

{
  int iVar1;
  T_order_packet_queue *poVar2;
  undefined4 *puVar3;
  byte *pbVar4;

  clear_level_state();
  set_pal0_mem_2();
  sunlight_init_default();
  clear_cell_flag_4_and_light();
  poVar2 = tribe_commands;
  for (iVar1 = 0x5e2; iVar1 != 0; iVar1 = iVar1 + -1) {
    poVar2->write_index = 0;
    poVar2->read_index = 0;
    poVar2 = (T_order_packet_queue *)&poVar2->packet_waiting;
  }
  game_state.order_turn = 0;
  clear_staged_packets();
  queue_order_packet();
  init_tribes();
  game_state.order_count = 0;
  DAT_00895ebb = 0;
  game_state.order_cursor = 1;
  DAT_00895ebc = 0;
  puVar3 = &DAT_0064f4a0;
  for (iVar1 = 1999; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar3 = 0;
    puVar3 = puVar3 + 1;
  }
  *(undefined1 *)puVar3 = 0;
  pbVar4 = game_state.steep_walk_mask;
  for (iVar1 = 0x800; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar4[0] = 0;
    pbVar4[1] = 0;
    pbVar4[2] = 0;
    pbVar4[3] = 0;
    pbVar4 = pbVar4 + 4;
  }
  pbVar4 = game_state.gentle_walk_mask;
  for (iVar1 = 0x800; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar4[0] = 0;
    pbVar4[1] = 0;
    pbVar4[2] = 0;
    pbVar4[3] = 0;
    pbVar4 = pbVar4 + 4;
  }
  computer_path_nodes = 200;
  player_path_nodes = 200;
  computer_path_searches = 0;
  player_path_searches = 0;
  load_level(level_number_arg,objs_number_arg,level_flags);
  update_cell_shading(0,0x40);
  request_minimap_land_repaint();
  return;
}
