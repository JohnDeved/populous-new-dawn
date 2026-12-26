#include "../original.h"

// 004bdd40
/* Darkness of the cells around a place from slope and shadow, and new land tiles for them.
   The original has shade_cell and rebuild_globe_tile written out here */

void update_cell_shading(ushort location,short radius)

{
  byte x;
  byte y;
  int column;
  int row;
  int side;

  if (landscape_mode != 3) {
    return;
  }
  side = radius * 2 + 1;
  x = (byte)location - radius * 2;
  y = (byte)(location >> 8) - radius * 2;
  for (row = 0; row < side; row = row + 1) {
    for (column = 0; column < side; column = column + 1) {
      shade_cell(CONCAT11(y + row * 2,x + column * 2));
    }
  }
  for (row = 0; row < side; row = row + 1) {
    for (column = 0; column < side; column = column + 1) {
      rebuild_globe_tile(CONCAT11(y + row * 2,x + column * 2));
    }
  }
  request_minimap_land_repaint();
}
