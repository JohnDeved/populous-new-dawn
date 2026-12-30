#include "../original.h"

// 00428210
/* Read the state block of a demo after checking its version file. One from before version 107 gets
   the new form */
byte read_state_file(char *name, char *version_name, uint version)
{
  int length = 0, version_length = 0, header[17];

  file_name_validation(global_string_buffer, version_name);
  read_file_to_mem(global_string_buffer, header, sizeof header, &version_length);
  if (version_length != sizeof header || header[0] > (int)version) return 0;
  file_name_validation(global_string_buffer, name);
  read_file_to_mem(global_string_buffer, &game_state, 0xfffffff, &length);
  if (header[0] < (int)version) update_old_state(game_state.save_version, version);
  return length != 0;
}
