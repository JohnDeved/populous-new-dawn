#include "demo.h"

// 004b26c0
/* No demo or camera file is open */
void reset_demo_files(void)
{
  uint8_t *all = (uint8_t *)&demo_order_file;
  for (int i = 0; i < 0x101; i++) all[i] = 0;
  demo_number = 1;
  demo_list_number = 1;
  PART(rddata_mem_hdr_1, 0, 4) = 0xffffffff;
  PART(rddata_mem_hdr_2, 0, 4) = 0xffffffff;
}
