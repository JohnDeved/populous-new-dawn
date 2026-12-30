#include "../original.h"

// 0042c790
/* Load header, scripts and record of level_number, then start it */

void start_campaign_level_direct(void)

{
  byte flags;
  uint uVar1;
  int iVar2;
  T_level_header *plVar3;
  T_tribe_profile *ptVar4;
  T_order_packet_queue *poVar5;
  undefined4 *puVar6;
  byte *pbVar7;
  uint local_8;
  uint local_4;

  load_level_header((int)level_number);
  game_state.tribe_count = level_header.tribe_count;
  game_state.tribes_in_level = level_header.tribe_count;
  if ((PART(load_level_flags,3,1) & 0x10) == 0) {
    init_level_from_header();
  }
  else {
    uVar1 = level_number_to_index((int)level_number);
    init_level_from_campaign(uVar1);
    plVar3 = &level_header;
    ptVar4 = game_state.profiles;
    for (iVar2 = 0xe; iVar2 != 0; iVar2 = iVar2 + -1) {
      ptVar4->spells = (plVar3->profile).spells;
      plVar3 = (T_level_header *)&(plVar3->profile).buildings;
      ptVar4 = (T_tribe_profile *)&ptVar4->buildings;
    }
    campaign_record[0x1396] = (byte)uVar1;
  }
  flags = level_header.flags;
  local_8 = (uint)level_header.object_bank;
  local_4 = (uint)level_header.landscape_bank;
  clear_level_state();
  set_pal0_mem_2();
  sunlight_init_default();
  clear_cell_flag_4_and_light();
  poVar5 = tribe_commands;
  for (iVar2 = 0x5e2; iVar2 != 0; iVar2 = iVar2 + -1) {
    poVar5->write_index = 0;
    poVar5->read_index = 0;
    poVar5 = (T_order_packet_queue *)&poVar5->packet_waiting;
  }
  game_state.order_turn = 0;
  clear_staged_packets();
  queue_order_packet();
  init_tribes();
  DAT_00895ebb = 0;
  DAT_00895ebc = 0;
  game_state.order_cursor = 1;
  game_state.order_count = 0;
  puVar6 = &DAT_0064f4a0;
  for (iVar2 = 1999; iVar2 != 0; iVar2 = iVar2 + -1) {
    *puVar6 = 0;
    puVar6 = puVar6 + 1;
  }
  *(undefined1 *)puVar6 = 0;
  pbVar7 = game_state.steep_walk_mask;
  for (iVar2 = 0x800; iVar2 != 0; iVar2 = iVar2 + -1) {
    pbVar7[0] = 0;
    pbVar7[1] = 0;
    pbVar7[2] = 0;
    pbVar7[3] = 0;
    pbVar7 = pbVar7 + 4;
  }
  pbVar7 = game_state.gentle_walk_mask;
  for (iVar2 = 0x800; iVar2 != 0; iVar2 = iVar2 + -1) {
    pbVar7[0] = 0;
    pbVar7[1] = 0;
    pbVar7[2] = 0;
    pbVar7[3] = 0;
    pbVar7 = pbVar7 + 4;
  }
  computer_path_nodes = 200;
  player_path_nodes = 200;
  computer_path_searches = 0;
  player_path_searches = 0;
  load_level(local_4,local_8,flags);
  update_cell_shading(0,0x40);
  request_minimap_land_repaint();
  return;
}
