#include "../original.h"

// 0049a8f0
/* Byte 0 of the .ver file, 0 on failure */

undefined1 read_level_version(undefined4 param_1)

{
  struct __attribute__((packed)) { int local_48; undefined1 local_44[68]; } frame_48;

  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,param_1);
  read_file_to_mem(global_string_buffer,frame_48.local_44,0x44,&frame_48.local_48);
  if (frame_48.local_48 == 0x44) {
    return frame_48.local_44[0];
  }
  return 0;
}
