#include "../original.h"

// 0050d1a0
/* Ghost Army: sparkle first; on turn 5 create ghosts, removing the farthest above 60 */

void step_ghost_army(T_object *object)

{
  short *turn = (short *)&object->field_0x6c;
  T_tribe *tribe;
  T_object *person;
  T_object *ghost;
  T_object *extra;
  T_object *farthest [3];
  int distances [3];
  sbyte owner;
  char best;
  int model;
  int count;
  int too_many;
  int group;
  int distance;
  int i;
  int j;
  uint random;
  ushort cell;
  T_position place;
  T_position spark;
  struct { T_cell *cell; ushort place, unused; } around [9];

  place = *(T_position *)&object->x;
  *turn = *turn + 1;
  if (*turn == 1) {
    place.x = object->x & 0xfe00;
    place.y = object->y & 0xfe00;
    for (i = 0; i < 9; i = i + 1) {
      for (j = 0; j < 9; j = j + 1) {
        random = game_state.random * 0x24a1 + 0x24df;
        random = random >> 0xd | random << 0x13;
        spark.x = (random & 0x1ff) + place.x;
        random = random * 0x24a1 + 0x24df;
        random = random >> 0xd | random << 0x13;
        spark.y = (random & 0x1ff) + place.y;
        game_state.random = random;
        spark.height = calc_point_height(spark.x,spark.y);
        create_object(7,3,object->tribe,&spark);
      }
    }
  }
  if (*turn != 5) {
    return;
  }
  owner = object->tribe;
  tribe = game_state.tribes + owner;
  model = 2;
  if (tribe->player_type != 1) {
    best = 0;
    neighbour_cells(&object->x,(int *)around);
    for (i = 0; i < 9; i = i + 1) {
      for (person = object_by_id[(short)around[i].cell->first_object]; person != (T_object *)0x0;
          person = object_by_id[person->cell_next]) {
        if (((person->class == 1) && (person->tribe == owner)) &&
           (best < (char)person_types[person->model].field_0x21)) {
          best = person_types[person->model].field_0x21;
        }
      }
    }
    if (best != 0) {
      for (i = 1; i < 9; i = i + 1) {
        if ((char)person_types[i].field_0x21 == best) {
          model = i;
          break;
        }
      }
    }
  }
  switch(model) {
  case 2:
    count = 6;
    break;
  case 3:
  case 4:
  case 5:
  case 6:
    count = 3;
    break;
  case 7:
    count = 1;
  }
  cell = CONCAT11(object->y >> 8,object->x >> 8) & 0xfefe;
  for (too_many = count + tribe->ghost_count - 0x3c; 0 < too_many; too_many = too_many + -1) {
    for (i = 0; i < 3; i = i + 1) {
      farthest[i] = (T_object *)0x0;
      distances[i] = 0;
    }
    for (person = (T_object *)tribe->people; person != (T_object *)0x0;
        person = person->next_in_list) {
      if (((person->flags4 & 0x800) != 0) && (person->state != 3)) {
        group = person->model == 2 ? 0 : person->model == 7 ? 1 : 2;
        distance = half_cell_distance_squared
                             (cell,CONCAT11(person->y >> 8,person->x >> 8) & 0xfefe);
        if (distances[group] < distance) {
          distances[group] = distance;
          farthest[group] = person;
        }
      }
    }
    extra = farthest[0] != (T_object *)0x0 ? farthest[0] :
            farthest[1] != (T_object *)0x0 ? farthest[1] : farthest[2];
    if ((extra != (T_object *)0x0) && ((extra->flags2 & 0x100000) == 0)) {
      extra->field_0x7d = extra->state;
      empty_unit_function(extra);
      extra->state = 3;
      init_object_state(extra);
    }
  }
  for (; 0 < count; count = count + -1) {
    random = game_state.random * 0x24a1 + 0x24df;
    random = random >> 0xd | random << 0x13;
    place.x = (random & 0x1ff) + object->x - 0x100;
    random = random * 0x24a1 + 0x24df;
    random = random >> 0xd | random << 0x13;
    place.y = (random & 0x1ff) + object->y - 0x100;
    game_state.random = random;
    ghost = create_object(1,model,object->tribe,&place);
    if (ghost != (T_object *)0x0) {
      ghost->flags4 |= 0x800;
      if (ghost->tribe == player_tribe) {
        ghost->render_flags |= 0x4000;
      }
    }
  }
  remove_object(object);
}
