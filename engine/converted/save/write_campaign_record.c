#include "../original.h"

// 004270b0
/* Write the campaign record of a slot */

uint write_campaign_record(byte *record,uint slot)

{
  char folder[272];
  char path[272];

  get_global_file_path(folder,&DAT_005999ec,0);
  _sprintf(path,s__s__s_02d__s_0059c1b4,folder,s_SAVGAM_0059c1d0,slot,&DAT_00599830);
  return write_to_file(path,record,0x1398) == 0;
}
