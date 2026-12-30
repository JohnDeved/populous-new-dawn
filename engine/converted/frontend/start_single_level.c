#include "../original.h"

// 00410d00
/* Start one level from the menu: outside the campaign (game_flags bit 0), no unlocking */

void start_single_level(void)

{
  uint uVar1;
  int iVar2;
  T_level_header *plVar3;
  T_tribe_profile *ptVar4;

  reset_tribe_names();
  game_state.game_flags = game_state.game_flags | 1;
  load_level_flags = load_level_flags & 0xfbffffff | 0x10000000;
  set_interface_state_2_3('\x02');
  load_level_header((int)level_number);
  game_state.tribe_count = level_header.tribe_count;
  game_state.tribes_in_level = level_header.tribe_count;
  clear_order_queues();
  init_tribes();
  queue_order_packet();
  clear_staged_packets();
  if ((load_level_flags & 0x10000000) == 0) {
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
  player_tribe = 0;
  start_level((uint)level_header.landscape_bank,(uint)level_header.object_bank,level_header.flags);
  start_view(0,0);
  PART(campaign_record,5008,4) = PART(campaign_record,5008,4) | 0x100;
  if (sound_on != 0) {
    turn_sound_on();
  }
  start_level_music();
  return;
}
