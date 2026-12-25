#include "../original.h"

// 004858f0
/* WARNING: Removing unreachable block (ram,0x00485a3e) */
/* WARNING: Removing unreachable block (ram,0x00485a5e) */
/* WARNING: Removing unreachable block (ram,0x00485a63) */
/* Start a level from the star map; adds Angel or Volcano earned in missions 20 and 21 */

void start_campaign_level(uint param_1)

{
  byte level_flags;
  uint uVar1;
  int iVar2;
  uint objs_number_arg;
  byte *pbVar3;

  load_level_flags = load_level_flags & 0xf7ffffff;
  if (((byte)game_state.game_flags & 1) != 0) {
    set_interface_state_2_3('\a');
    return;
  }
  blank_screen();
  clear_resolution_related();
  if (param_1 == level_table[0x308]) {
    uVar1 = 99;
  }
  else {
    uVar1 = 0;
    pbVar3 = level_table + 0x4c;
    do {
      if (*pbVar3 == param_1) goto LAB_0048596b;
      pbVar3 = pbVar3 + 0x18;
      uVar1 = uVar1 + 1;
    } while (pbVar3 < level_table + 0x31c);
    if (((int)param_1 < 0x1c) || ((uVar1 = param_1, 0x1e < (int)param_1 && (param_1 != 0x4f)))) {
      uVar1 = 0;
    }
  }
LAB_0048596b:
  level_number = (short)param_1;
  campaign_record[0x1396] = (byte)uVar1;
  if ((int)level_number == (uint)level_table[0x308]) {
    load_level_flags = load_level_flags | 0x200;
  }
  else {
    load_level_flags = load_level_flags & 0xfffffdff;
    clear_outcome();
  }
  write_campaign_record(campaign_record,0);
  load_level_header(param_1);
  level_flags = level_header.flags;
  game_state.tribe_count = level_header.tribe_count;
  game_state.tribes_in_level = level_header.tribe_count;
  if ((load_level_flags & 0x200) == 0) {
    uVar1 = (uint)level_header.landscape_bank;
    objs_number_arg = (uint)level_header.object_bank;
    init_level_from_campaign(campaign_record[0x1396]);
    switch(campaign_record[0x1396]) {
    case 0xf:
    case 0x10:
    case 0x13:
      iVar2 = 0;
      if ((campaign_record[0xd30] & 1) != 0) {
        iVar2 = 3;
      }
      if (iVar2 != 0) {
        level_header.profile.spells = level_header.profile.spells | 0x10000;
      }
      break;
    case 0x11:
    case 0x12:
    case 0x14:
      iVar2 = 0;
      if ((campaign_record[0xc8c] & 1) != 0) {
        iVar2 = 3;
      }
      if (iVar2 != 0) {
        level_header.profile.spells = level_header.profile.spells | 0x2000;
      }
    }
    start_level(uVar1,objs_number_arg,level_flags);
  }
  else {
    unlock_next_levels(0);
  }
  start_level_view(campaign_record[0x1396],(load_level_flags & 0x200) != 0);
  DAT_0089cf12 = 0;
  init_level_hud();
  change_display_setting(8,0,0xffffffff);
  change_display_setting(10,(short)player_tribe,0);
  return;
}
