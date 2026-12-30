#include "../original.h"

// 00427220
/* Save the current level and copy it with the campaign record to a slot */

uint save_game(uint slot)

{
  uint level;
  char folder[272];
  char from[272];
  char to[272];

  game_state.game_flags = game_state.game_flags & 0xffffc1ff;
  game_state.game_flags = game_state.game_flags | 1 << (vconfig_index_start + 9U & 0x1f);
  keep_input_locks(1);
  if ((game_state.game_flags & 1) == 0) {
    if (interface_state == 10) {
      PART(campaign_record,5008,4) = PART(campaign_record,5008,4) | 0x2000000;
    }
    else {
      PART(campaign_record,5008,4) = PART(campaign_record,5008,4) & 0xfdffffff;
    }
    level = campaign_record[0x1396];
  }
  else {
    level = (byte)level_number;
    campaign_record[0x1396] = (byte)level;
  }
  if (!write_level_save(level)) {
    return 0;
  }
  store_level_in_campaign(level);
  if (write_campaign_record(campaign_record,slot) == 0) {
    return 0;
  }
  delete_save_levels(slot);
  if ((game_state.game_flags & 1) == 0 && 0x1e < level) {
    return 1;
  }
  get_global_file_path(folder,&DAT_005999ec,0);
  _sprintf(from,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,0,&DAT_0059c1b0,level);
  _sprintf(to,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,slot,&DAT_0059c1b0,level);
  return copy_file(from,to) == 0;
}
