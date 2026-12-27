#include "../original.h"

// 00486840
/* Whether the header file of a level exists */

undefined4 level_file_exists(undefined4 param_1)

{
  int iVar1;
  struct __attribute__((packed)) { undefined1 local_220[272]; char local_110[272]; } frame_220;

  get_global_file_path(frame_220.local_220,s_LEVELS_0059cd2c,0);
  _sprintf(frame_220.local_110,s__s__s_03d__s_00599838,frame_220.local_220,s_LEVL2_00599848,param_1,&DAT_00599830);
  iVar1 = get_file_attrs(frame_220.local_110);
  if (iVar1 != 1) {
    memcpy_1(frame_220.local_220,s_LEVELS_0059cd2c,0);
    _sprintf(frame_220.local_110,s__s__s_03d__s_00599838,frame_220.local_220,s_LEVL2_00599848,param_1,&DAT_00599830);
    iVar1 = get_file_attrs(frame_220.local_110);
    if (iVar1 != 1) {
      return 0;
    }
  }
  return 1;
}
