#include "../original.h"

// 00486910
/* Read a level's header file into a buffer; 1 when it could be read */

undefined4 read_level_header_file(T_level_header *header,int level)

{
  int iVar1;
  undefined1 local_224 [4];
  undefined1 local_220 [272];
  char local_110 [272];

  get_global_file_path(local_220,s_LEVELS_0059cd2c,0);
  _sprintf(local_110,s__s__s_03d__s_00599838,local_220,s_LEVL2_00599848,level,&DAT_00599830);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,local_110);
  iVar1 = read_file_to_mem(global_string_buffer,header,0xfffffff,local_224);
  if (iVar1 != 0) {
    memcpy_1(local_220,s_LEVELS_0059cd2c,0);
    _sprintf(local_110,s__s__s_03d__s_00599838,local_220,s_LEVL2_00599848,level,&DAT_00599830);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,local_110);
    iVar1 = read_file_to_mem(global_string_buffer,header,0xfffffff,local_224);
    if (iVar1 != 0) {
      return 0;
    }
  }
  return 1;
}
