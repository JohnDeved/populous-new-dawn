#include "../original.h"

// 0044df40
/* Update diagonals, walkability and textures of the marked cells */

static T_cell *cell_at(byte x,byte y)
{
  return &game_state.cells[(x >> 1) + (y >> 1) * 0x80];
}

void process_terrain_updates(void)

{
  T_cell *cell;
  T_cell *neighbours [8];
  int heights [9];  /* own, then in the order that picks object_shadow */
  int outer [12];
  int i;
  int n;
  int average;
  int own;
  int below;
  int right;
  int opposite;
  int steepest;
  int highest;
  int lowest;
  int lowest_at;
  int slope;
  int limit;
  uint corners;
  bool all;
  byte x;
  byte y;

  for (n = 0; n < (int)level_land_counter_1; n = n + 1) {
    x = (byte)marked_cells[n];
    y = marked_cells[n] >> 8;
    cell = cell_at(x,y);
    neighbours[0] = cell_at(x,y - 2);
    neighbours[1] = cell_at(x + 2,y - 2);
    neighbours[2] = cell_at(x + 2,y);
    neighbours[3] = cell_at(x + 2,y + 2);
    neighbours[4] = cell_at(x,y + 2);
    neighbours[5] = cell_at(x - 2,y + 2);
    neighbours[6] = cell_at(x - 2,y);
    neighbours[7] = cell_at(x - 2,y - 2);
    heights[0] = cell->height;
    heights[1] = neighbours[4]->height;
    heights[2] = neighbours[2]->height;
    heights[3] = neighbours[0]->height;
    heights[4] = neighbours[6]->height;
    heights[5] = neighbours[3]->height;
    heights[6] = neighbours[1]->height;
    heights[7] = neighbours[7]->height;
    heights[8] = neighbours[5]->height;

    average = heights[5] + heights[1] + heights[2] + heights[0] >> 2;
    own = ABS(average - heights[0]);
    below = ABS(average - heights[1]);
    right = ABS(average - heights[2]);
    opposite = ABS(average - heights[5]);
    steepest = 0;
    if (steepest < own) {
      steepest = own;
    }
    if (steepest < below) {
      steepest = below;
    }
    if (steepest < right) {
      steepest = right;
    }
    if (steepest < opposite) {
      steepest = opposite;
    }
    if ((own == steepest) || (steepest == opposite)) {
      cell->flags = cell->flags | 0x11;
    }
    else {
      cell->flags = cell->flags & 0xfffffffe | 0x10;
    }

    highest = 0;
    lowest = 0x401;
    lowest_at = 0;
    for (i = 0; i < 9; i = i + 1) {
      if (highest < heights[i]) {
        highest = heights[i];
      }
      if (heights[i] < lowest) {
        lowest = heights[i];
        lowest_at = i;
      }
    }
    cell->object_shadow = cell->object_shadow & 0xf | (byte)(lowest_at << 4);
    if (highest == 0) {
      if ((cell->flags & 0x4000000) == 0) {
        cell->cliff = 0;
      }
    }
    else {
      if ((cell->flags & 0x4000000) == 0) {
        slope = highest - lowest >> 3;
        if (0x7f < slope) {
          slope = 0x7f;
        }
        if (slope < 1) {
          slope = 1;
        }
        cell->cliff = (byte)slope;
      }
      if ((lowest < 1) || (0x1ff < highest)) {
        cell->flags = cell->flags & 0xffffffdf;
      }
      else {
        cell->flags = cell->flags | 0x20;
      }
    }

    if ((heights[0] == 0) && (heights[1] == 0) && (heights[2] == 0) && (heights[5] == 0)) {
      cell->flags = cell->flags | 0x1000000;
      for (i = 0; i < 8; i = i + 1) {
        if ((neighbours[i]->flags & 0x200) != 0) {
          cell->flags = cell->flags & 0xfeffffff;
          break;
        }
      }
      if ((cell->flags & 0x1000000) != 0) {
        outer[0] = heights[6];
        outer[1] = heights[3];
        outer[2] = heights[7];
        outer[3] = heights[4];
        outer[4] = heights[8];
        outer[5] = cell_at(x - 2,y + 4)->height;
        outer[6] = cell_at(x,y + 4)->height;
        outer[7] = cell_at(x + 2,y + 4)->height;
        outer[8] = cell_at(x + 4,y + 4)->height;
        outer[9] = cell_at(x + 4,y + 2)->height;
        outer[10] = cell_at(x + 4,y)->height;
        outer[11] = cell_at(x + 4,y - 2)->height;
        limit = steep_walk_limit * 7 / 8;
        for (i = 0; i < 12; i = i + 1) {
          if (limit < outer[i]) {
            cell->flags = cell->flags & 0xfeffffff;
            break;
          }
        }
      }
    }
    else {
      cell->flags = cell->flags & 0xfeffffff;
    }
  }

  for (n = 0; n < (int)level_land_counter_1; n = n + 1) {
    x = (byte)marked_cells[n];
    y = marked_cells[n] >> 8;
    cell = cell_at(x,y);
    neighbours[0] = cell_at(x,y + 2);
    neighbours[1] = cell_at(x + 2,y + 2);
    neighbours[2] = cell_at(x + 2,y);
    if ((cell->cliff < 0xab) && (neighbours[0]->cliff < 0xab) && (neighbours[1]->cliff < 0xab) &&
        (neighbours[2]->cliff < 0xab)) {
      cell->flags = cell->flags & 0xfffbffff;
    }
    else {
      cell->flags = cell->flags | 0x40000;
    }
    corners = (cell->cliff != 0) + (neighbours[0]->cliff != 0) * 2 +
              (neighbours[1]->cliff != 0) * 4 + (neighbours[2]->cliff != 0) * 8;
    cell->category = cell->category & 0xf0 | category_by_corners[corners] & 0xf;
    if (((cell->flags & 0x1000000) != 0) &&
        ((terrain_categories[cell->category & 0xf].kind & 0x3c) == 0)) {
      cell->flags = cell->flags & 0xfeffffff;
    }
  }

  for (n = 0; n < (int)level_land_counter_1; n = n + 1) {
    x = (byte)marked_cells[n];
    y = marked_cells[n] >> 8;
    cell = cell_at(x,y);
    if (((session_flags & 0x80) == 0) && (cell->height == 0) &&
        ((terrain_categories[cell->category & 0xf].kind & 1) != 0)) {
      neighbours[0] = cell_at(x,y - 2);
      neighbours[1] = cell_at(x - 2,y - 2);
      neighbours[2] = cell_at(x - 2,y);
      all = true;
      for (i = 0; i < 3; i = i + 1) {
        if ((terrain_categories[neighbours[i]->category & 0xf].kind & 1) == 0) {
          all = false;
          break;
        }
      }
      if (all) {
        cell->height = 1;
      }
    }
    if (((byte *)land_conditional_array)[n] != 0) {
      set_landscape_c_4_2(marked_cells[n]);
    }
  }
  for (n = 0; n < (int)level_land_counter_1; n = n + 1) {
    if (((byte *)land_conditional_array)[n] != 0) {
      rebuild_globe_tile(marked_cells[n]);
    }
  }
  level_land_counter_1 = 0;
  session_flags = session_flags & 0xffffff7f;
  for (i = 0; i < 0x1000; i = i + 1) {
    update_landscape_block_array[i] = 0;
  }
}
