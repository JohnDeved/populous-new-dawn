#include "../original.h"

// 0046dfb0
void reset_landscape_mesh_buffers(void)

{
  landscape_mesh_2 = &landscape_mesh_buffer_2;
  landscape_mesh_1 = &landscape_mesh_buffer_1;
  _DAT_0087ca74 = 32;
  scaling_correction = 46000;
  depth_offset = 0x1964;
  polypool_mem_ptr_2 = 0;
  polypool_mem_end_2 = 0;
  scaling_perspective_param = 11;
  DAT_0087ca60 = 80;
  render_state_flags = render_state_flags | 0x80;
  round_land_bounds(32);
  init_cut_surface_uv(&facs0_struct_0087cb03);
  return;
}
