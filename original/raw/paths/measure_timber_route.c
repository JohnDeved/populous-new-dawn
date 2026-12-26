#include "../original.h"

// 00494d10
/* Get the route length to wood in a block; returns 1 without a route, 2 if it crosses foreign
   territory */

uint measure_timber_route(ushort from,ushort block,T_person *person,short *length,sbyte tribe)

{
  T_object *object;
  T_object *wood;
  ushort cells [4][2]; /* distance, cell */
  T_position point;
  ushort cell;
  ushort start [2]; /* cell, in a vehicle */
  ushort goal [2];
  uint index;
  bool visible;
  int route_length;
  bool found;
  bool foreign;
  int i;

  route_length = 0;
  foreign = false;
  ordered_timber_cells((short *)cells,from,block);
  found = false;
  i = 0;
  do {
    cell = cells[i][1];
    point.x = ((cell & 0xfe) + 1) * 0x100;
    point.y = ((cell >> 8 & 0xfe) + 1) * 0x100;
    point.height = (short)calc_point_height(point.x,point.y);
    if (person_step_collision(person,&point) == '\0') {
      index = (cell & 0xfe) * 2 | cell & 0xfe00;
      visible = true;
      if ((((((byte)session_flags & 8) == 0) && (player_tribe == tribe)) && ((level_flags & 4) != 0)
          ) && (((&game_state.cells[0].flags)[index] & 8) == 0)) {
        visible = false;
      }
      wood = (T_object *)0x0;
      if (visible) {
        object = object_by_id[(short)(&game_state.cells[0].first_object)[index * 2]];
        while ((wood = (T_object *)0x0, object != (T_object *)0x0 &&
               ((object->class != 5 ||
                (wood = object, (unit_type_array_scenery[object->model].flags & 4) == 0))))) {
          object = object_by_id[object->cell_next];
        }
      }
      if (wood != (T_object *)0x0) {
        start[0] = from;
        goal[0] = cell;
        PART(game_state,755258,2) = SUB42(steep_walk_limit,0);
        PART(game_state,755280,4) = person;
        game_state.measure_route = 1;
        game_state.probed_route_length = 0;
        game_state.route_territories = 0;
        PART(game_state,755278,1) = 0;
        index = search_person_path(0,person,start,goal,0,0);
        game_state.measure_route = 0;
        if (index != 1) {
          found = true;
          route_length = game_state.probed_route_length;
          if (((uint)game_state.route_territories & ~(1 << (person->tribe & 0x1fU))) != 0) {
            foreign = true;
          }
          break;
        }
      }
    }
    i = i + 1;
  } while (i < 4);
  if (found) {
    *length = (short)route_length;
    return foreign ? 2 : 0;
  }
  return 1;
}
