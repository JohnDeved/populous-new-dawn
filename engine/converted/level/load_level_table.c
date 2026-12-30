#include "../original.h"

// 00486350
/* Read levlspc2.dat: objectives per level */

void load_level_table(void)

{
  int iVar1;
  struct __attribute__((packed)) { undefined1 local_224[4]; undefined1 local_220[272]; char local_110[272]; } frame_224;

  get_global_file_path(frame_224.local_220,s_LEVELS_0059cd2c,0);
  _sprintf(frame_224.local_110,s__s__s_00599b34,frame_224.local_220,s_LEVLSPC2_DAT_005a1e50);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,frame_224.local_110);
  iVar1 = read_file_to_mem(global_string_buffer,level_table,0xfffffff,frame_224.local_224);
  if (iVar1 != 0) {
    memcpy_1(frame_224.local_220,s_LEVELS_0059cd2c,0);
    _sprintf(frame_224.local_110,s__s__s_00599b34,frame_224.local_220,s_LEVLSPC2_DAT_005a1e50);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_224.local_110);
    iVar1 = read_file_to_mem(global_string_buffer,level_table,0xfffffff,frame_224.local_224);
    if (iVar1 != 0) {
      exit_program(0x1a);
    }
  }
  return;
}
