#include "../original.h"

// 004852f0
/* Name, number of tribes and landscape of a level for menus */

undefined4
read_level_info(undefined4 param_1,undefined4 param_2,uint *param_3,undefined4 *param_4,
               uint *param_5)

{
  byte bVar1;
  int iVar2;
  struct __attribute__((packed)) { undefined1 local_48c[4]; char local_488[272]; undefined1 local_378[272]; undefined1 local_268[88]; byte local_210; byte abStack_20f[7]; byte local_208; char tail[519]; } frame_48c;

  get_global_file_path(frame_48c.local_378,s_LEVELS_0059cd2c,0);
  _sprintf(frame_48c.local_488,s__s__s_03d__s_00599838,frame_48c.local_378,s_LEVL2_00599848,param_1,&DAT_00599830);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,frame_48c.local_488);
  iVar2 = read_file_to_mem(global_string_buffer,frame_48c.local_268,0xfffffff,frame_48c.local_48c);
  if (iVar2 != 0) {
    memcpy_1(frame_48c.local_378,s_LEVELS_0059cd2c,0);
    _sprintf(frame_48c.local_488,s__s__s_03d__s_00599838,frame_48c.local_378,s_LEVL2_00599848,param_1,&DAT_00599830);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_48c.local_488);
    iVar2 = read_file_to_mem(global_string_buffer,frame_48c.local_268,0xfffffff,frame_48c.local_48c);
    if (iVar2 != 0) {
      return 0;
    }
  }
  _sprintf(frame_48c.local_488,s__s__s_03d__s_00599838,frame_48c.local_378,s_LEVL2_00599848,param_1,&DAT_00599834);
  bVar1 = read_level_version(frame_48c.local_488);
  if (bVar1 < 10) {
    return 0;
  }
  FUN_004c3c40(param_2,param_1,1);
  iVar2 = 0;
  *param_3 = (uint)frame_48c.local_210;
  *param_4 = 1;
  if (frame_48c.local_210 != 0) {
    do {
      if (0x4f < frame_48c.abStack_20f[iVar2]) {
        *param_4 = 0;
        break;
      }
      iVar2 = iVar2 + 1;
    } while (iVar2 < (int)(uint)frame_48c.local_210);
  }
  *param_5 = (uint)frame_48c.local_208;
  return 1;
}
