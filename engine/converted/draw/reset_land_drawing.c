#include "../original.h"

// 00429c00
void reset_land_drawing(void)

{
  reset_landscape_mesh_buffers();
  apply_view_preset();
  polypool_mem_ptr_2 = big_temp_buffer;
  polypool_mem_end_2 = big_temp_buffer + 0xc8000 - 0x46;
  return;
}
