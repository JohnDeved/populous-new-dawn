#include "../original.h"

// 004b26c0
/* No demo or camera file is open */

void reset_demo_files(void)

{
  uint8_t *part;

  for (part = (uint8_t *)&rddata_file_handle; part < (uint8_t *)&rddata_file_handle + 0x101;
      part = part + 1) {
    *part = 0;
  }
  DAT_0098f748 = 1;
  DAT_0098f74a = 1;
  PART(rddata_mem_hdr_1,0,4) = 0xffffffff;
  PART(rddata_mem_hdr_2,0,4) = 0xffffffff;
  return;
}
