#include "../original.h"

// 00467130
/* Visit the cells in the picture, row by row in the original's order. Drawing them happens outside.
   A row of cells takes the bounds of the row of corners behind it, and starts 110 cells before the
   camera */
void draw_land(void)
{
  if (level_flags_2 & 4) return;
  T_tribe *camera = tribe_ptr;
  int row = 0;
  while (row < 220 && mesh_render_bounds_related_array[row + 1].start >= mesh_render_bounds_related_array[row + 1].end)
    row++;
  for (; row < 220; row++) {
    T_mesh_render_bounds bounds = mesh_render_bounds_related_array[row + 1];
    if (bounds.end <= bounds.start) break;
    for (int column = bounds.start; column < bounds.end; column++) {
      int x = (camera->camera_x >> 9) + column - 110 & 127, y = (camera->camera_y >> 9) + row - 110 & 127;
      T_cell *cell = &game_state.cells[y * 128 + x];
      if (cell->first_object && (!(level_flags & 4) || cell->flags & 8)) queue_cell_objects(cell);
    }
  }
}
