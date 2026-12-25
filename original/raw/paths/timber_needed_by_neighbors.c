#include "../original.h"

// 00494490
/* Test whether adjacent buildings with their entrance here need all free wood in this cell */

char timber_needed_by_neighbors(ushort cell,sbyte tribe)

{
  uint buildings [4];
  T_building *building;
  T_object *object;
  ushort outside [2];
  ushort neighbour;
  uint wood_cost;
  int wood_delivered;
  int needed;
  int wood;
  uint index;
  bool visible;
  int i;

  needed = 0;
  wood = 0;
  neighbour = CONCAT11(cell >> 8,cell + 2);
  buildings[0] = (&game_state.cells[0].building)
                 [((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 2] & 0x3ff;
  neighbour = CONCAT11(cell >> 8,cell - 2);
  buildings[1] = (&game_state.cells[0].building)
                 [((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 2] & 0x3ff;
  neighbour = CONCAT11((cell >> 8) + 2,cell);
  buildings[2] = (&game_state.cells[0].building)
                 [((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 2] & 0x3ff;
  neighbour = CONCAT11((cell >> 8) - 2,cell);
  buildings[3] = (&game_state.cells[0].building)
                 [((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 2] & 0x3ff;
  if (((buildings[0] == 0) && (buildings[1] == 0)) && ((buildings[2] == 0 && (buildings[3] == 0))))
  {
    return 0;
  }
  i = 0;
  do {
    if (buildings[i] != 0) {
      building = (T_building *)object_by_id[buildings[i]];
      if (((building->flags2 & 1) == 0) && (building->class != 0)) {
        if (building->class == 9) {
          building_plan_outside_point(building,outside);
        }
        else {
          building_outside_point(building,outside);
        }
        if ((CONCAT11(outside[1] >> 8,outside[0] >> 8) & 0xfefe) == cell) {
          missing_wood(building,&wood_cost,&wood_delivered,(int *)0x0,(byte *)0x0);
          needed = (needed - wood_delivered) + wood_cost;
        }
      }
    }
    i = i + 1;
  } while (i < 4);
  index = (cell & 0xfe) * 2 | cell & 0xfe00;
  visible = true;
  if (((((byte)session_flags & 8) == 0) && (player_tribe == tribe)) &&
     ((((byte)level_flags & 4) != 0 && (((&game_state.cells[0].flags)[index] & 8) == 0)))) {
    visible = false;
  }
  if (visible) {
    for (object = object_by_id[(short)(&game_state.cells[0].first_object)[index * 2]];
        object != (T_object *)0x0; object = object_by_id[object->cell_next]) {
      if (((object->class == 5) && ((unit_type_array_scenery[object->model].flags & 4) != 0)) &&
         (wood_is_free(object) != '\0')) {
        wood = wood + *(short *)&object->field_0x84;
      }
    }
  }
  return wood <= needed;
}
