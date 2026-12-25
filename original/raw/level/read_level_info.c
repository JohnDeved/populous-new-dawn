#include "../original.h"

// 004852f0
/* Name, number of tribes and landscape of a level for menus */

undefined4
read_level_info(undefined4 param_1,undefined4 param_2,uint *param_3,undefined4 *param_4,
               uint *param_5)

{
  byte bVar1;
  int iVar2;
  undefined1 local_48c [4];
  char local_488 [272];
  undefined1 local_378 [272];
  undefined1 local_268 [88];
  byte local_210;
  byte abStack_20f [7];
  byte local_208;

  get_global_file_path(local_378,s_LEVELS_0059cd2c,0);
  _sprintf(local_488,s__s__s_03d__s_00599838,local_378,s_LEVL2_00599848,param_1,&DAT_00599830);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,local_488);
  iVar2 = read_file_to_mem(global_string_buffer,local_268,0xfffffff,local_48c);
  if (iVar2 != 0) {
    memcpy_1(local_378,s_LEVELS_0059cd2c,0);
    _sprintf(local_488,s__s__s_03d__s_00599838,local_378,s_LEVL2_00599848,param_1,&DAT_00599830);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,local_488);
    iVar2 = read_file_to_mem(global_string_buffer,local_268,0xfffffff,local_48c);
    if (iVar2 != 0) {
      return 0;
    }
  }
  _sprintf(local_488,s__s__s_03d__s_00599838,local_378,s_LEVL2_00599848,param_1,&DAT_00599834);
  bVar1 = read_level_version(local_488);
  if (bVar1 < 10) {
    return 0;
  }
  FUN_004c3c40(param_2,param_1,1);
  iVar2 = 0;
  *param_3 = (uint)local_210;
  *param_4 = 1;
  if (local_210 != 0) {
    do {
      if (0x4f < abStack_20f[iVar2]) {
        *param_4 = 0;
        break;
      }
      iVar2 = iVar2 + 1;
    } while (iVar2 < (int)(uint)local_210);
  }
  *param_5 = (uint)local_208;
  return 1;
}
