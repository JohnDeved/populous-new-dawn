#include "../original.h"

// 00486550
/* Load one script per computer tribe; an empty one when the file is missing */

void load_level_scripts(void)

{
  int iVar1;
  int iVar2;
  int tribe_num;
  struct __attribute__((packed)) { undefined1 local_224[4]; undefined1 local_220[272]; char local_110[272]; } frame_224;

  tribe_num = 0;
  if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
    iVar2 = 0x9608ba;
    do {
      get_global_file_path(frame_224.local_220,s_LEVELS_0059cd2c,0);
      _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_CPSCR_005a1e70,
               (uint)level_header.script_ids[tribe_num],&DAT_00599850);
      reset_global_palettes_4a3200();
      no_file_message();
      file_name_validation(global_string_buffer,frame_224.local_110);
      iVar1 = read_file_to_mem(global_string_buffer,iVar2,0xfffffff,frame_224.local_224);
      if (iVar1 != 0) {
        memcpy_1(frame_224.local_220,s_LEVELS_0059cd2c,0);
        _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_CPSCR_005a1e70,
                 (uint)level_header.script_ids[tribe_num],&DAT_00599850);
        reset_global_palettes_4a3200();
        no_file_message();
        file_name_validation(global_string_buffer,frame_224.local_110);
        iVar1 = read_file_to_mem(global_string_buffer,iVar2,0xfffffff,frame_224.local_224);
        if (iVar1 != 0) {
          clear_level_script(tribe_num);
        }
      }
      tribe_num = tribe_num + 1;
      *(int *)(iVar2 + 0x3100) = iVar2 + 0x2000;
      iVar2 = iVar2 + 0x3108;
    } while (tribe_num < (int)(level_header.tribe_count - 1));
  }
  return;
}
