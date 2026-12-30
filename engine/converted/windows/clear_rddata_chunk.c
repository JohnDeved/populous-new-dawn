#include "../original.h"

// 0047ac10
void clear_rddata_chunk(void)

{
  camera_command.type = 0;
  PART(camera_command,2,2) = 0;
  PART(camera_command,4,4) = 0;
  DAT_00897995 = 0;
  return;
}
