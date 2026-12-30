#include "../original.h"

// 00426d70
/* Write the state block to the current game's file for a level */

bool write_level_save(int level)

{
  int written;
  char folder[272];
  char path[272];

  game_state.level_result = game_state.level_result | 6;
  if ((campaign_record[level * 0xa4 + 0x60] & 1) != 0) {
    game_state.level_result = game_state.level_result | 1;
  }
  get_global_file_path(folder,&DAT_005999ec,0);
  _sprintf(path,s__s__s_02d__s_02d_0059c19c,folder,s_SAVGAM_0059c1d0,0,&DAT_0059c1b0,level);
  stop_all_sounds(1);
  convert_state_for_file(1);
  save_messages();
  game_state.save_version = 0x6b;
  written = write_to_file(path,&game_state,0xd1964) == 0;
  convert_state_for_file(0);
  if (sound_on == 1) {
    sound_on = 0;
    turn_sound_on();
  }
  return written;
}
