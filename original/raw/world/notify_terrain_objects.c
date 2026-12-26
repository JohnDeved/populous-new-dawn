#include "../original.h"

// 0044f2f0
/* Tell objects in a cell that the ground changed. Changes: 1 height, 2 heat of the given attacker */

static T_cell *cell_at(byte x,byte y)
{
  return &game_state.cells[(x >> 1) + (y >> 1) * 0x80];
}

void notify_terrain_objects(byte changes,undefined4 cell,undefined4 radius,sbyte attacker)

{
  T_object *object;
  T_tribe *tribe;
  T_cell *corners [4];
  uint flags;
  uint building;
  int size;
  int rows;
  int columns;
  int i;
  int reach;
  short center_x;
  short center_y;
  byte left;
  byte x;
  byte y;

  flags = 0;
  if ((changes & 1) != 0) {
    flags = 4;
    request_minimap_land_repaint();
  }
  if ((changes & 2) != 0) {
    flags = flags | 8;
  }
  left = (byte)cell - (byte)radius * 2;
  y = (byte)(cell >> 8) - (byte)radius * 2;
  size = (short)radius * 2 + 1;
  for (rows = size; rows != 0; rows = rows + -1) {
    x = left;
    for (columns = size; columns != 0; columns = columns + -1) {
      for (object = object_by_id[(short)cell_at(x,y)->first_object]; object != (T_object *)0x0;
          object = object_by_id[object->cell_next]) {
        object->flags2 = object->flags2 | flags;
        if (((changes & 2) != 0) && (object->class == 1)) {
          if ((object->model == 7) && (object->tribe == attacker)) {
            object->flags2 = object->flags2 & 0xfffffff7;
          }
          else {
            note_attacker_tribe((int)object,attacker);
          }
        }
      }
      corners[0] = cell_at(x,y);
      corners[1] = cell_at(x,y - 2);
      corners[2] = cell_at(x - 2,y - 2);
      corners[3] = cell_at(x - 2,y);
      for (i = 0; i < 4; i = i + 1) {
        building = corners[i]->building & 0x3ff;
        if (building != 0) {
          object = object_by_id[building];
          if ((corners[i]->flags & 0x200) != 0) {
            if ((changes & 1) != 0) {
              corners[i]->flags = corners[i]->flags | 0x20000;
            }
            if ((changes & 2) != 0) {
              record_building_attacker((int)object,attacker);
            }
          }
          object->flags2 = object->flags2 | flags;
        }
      }
      x = x + 2;
    }
    y = y + 2;
  }
  if ((changes & 1) != 0) {
    update_walk_masks(cell,radius);
    center_x = (((byte)cell & 0xfe) + 1) * 0x100;
    center_y = (((byte)(cell >> 8) & 0xfe) + 1) * 0x100;
    reach = ((short)radius + 6) * 0x200;
    for (i = 0; i < 4; i = i + 1) {
      tribe = &game_state.tribes[i];
      if ((tribe->active != 0) && (tribe->defeat_timer == 0) &&
          (ABS((int)center_x - (int)(short)tribe->start_x) < reach) &&
          (ABS((int)center_y - (int)(short)tribe->start_y) < reach)) {
        game_state.start_ground_changed[i] = 1;
      }
    }
    invalidate_timber_routes(cell,radius);
  }
}
