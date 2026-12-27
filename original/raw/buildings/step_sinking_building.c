#include "../original.h"

// 00503550
/* Tip over and sink a building in water */

void step_sinking_building(T_building *building)

{
  short *direction = (short *)&building->occupants[0]; /* where it tips and drifts */
  short *wanted_direction = (short *)&building->occupants[1];
  short *drift_speed = (short *)&building->occupants[2];
  short *sink_speed = (short *)&building->occupants[3];
  short *spin_speed = (short *)&building->occupants[4];
  short *spin = (short *)&building->occupants[5]; /* -1 or 1 */
  T_object *object;
  T_shape_entry *shape;
  byte *mask;
  byte row_x;
  byte x;
  byte y;
  int rows;
  int columns;
  int count;
  int i;
  int j;
  int solid;
  int wet;
  int dx;
  int dy;
  int sector;
  int strongest;
  int tilt;
  int roll;
  ushort angle;
  ushort middle [2];
  ushort point [2];
  T_position place;
  struct { T_cell *cell; ushort place, unused; } around [9];
  int wet_cells [8];
  int sums [8];

  building->phase_timer = building->phase_timer + -1;
  if (building->phase_timer < 1) {
    guard_post_count = 0;
    for (object = secondary_objects_active; object != (T_object *)0x0; object = object->next) {
      if ((object->class == 10) && (object->model == 0x10)) {
        guard_post_count = guard_post_count + 1;
      }
    }
    guard_post_smoke_interval = 0;
    if ((int)guard_post_count < 0x21) {
      guard_post_smoke_interval = 8;
    }
    if ((int)guard_post_count < 0x16) {
      guard_post_smoke_interval = 4;
    }
    if ((int)guard_post_count < 0xd) {
      guard_post_smoke_interval = 2;
    }
    remove_object((T_object *)building);
    return;
  }
  for (i = 0; i < 8; i = i + 1) {
    wet_cells[i] = 0;
  }
  building_inside_point(building,(short *)middle);
  middle[0] = (middle[0] & 0xfe00) + 0x100;
  middle[1] = (middle[1] & 0xfe00) + 0x100;
  shape = shapes + objs0_mem[(short)building->sprite].shapes[(short)building->angle / 0x200];
  row_x = (building->anchor_x >> 8 & 0xfe) - shape->origin_x;
  y = (building->anchor_y >> 8 & 0xfe) - shape->origin_y;
  mask = shape->mask;
  solid = 0;
  wet = 0;
  for (rows = shape->depth; rows != 0; rows = rows + -1) {
    x = row_x;
    for (columns = shape->width; columns != 0; columns = columns + -1) {
      if ((*mask & 5) != 0) {
        solid = solid + 1;
        if ((*mask & 4) == 0) {
          count = 1;
          around[0].place = CONCAT11(y,x);
          around[0].cell = game_state.cells + ((x & 0xfe) >> 1 | (y & 0xfe) << 6);
        }
        else {
          count = 9;
          point[0] = x << 8;
          point[1] = y << 8;
          neighbour_cells(point,(int *)around);
        }
        for (i = 0; i < count; i = i + 1) {
          if ((terrain_categories[around[i].cell->category & 0xf].kind & 2) != 0) {
            if (i == 0) {
              wet = wet + 1;
            }
            dx = (ushort)(((around[i].place & 0xfe) + 1) * 0x100 - middle[0]);
            dy = (ushort)(((around[i].place >> 8 & 0xfe) + 1) * 0x100 - middle[1]);
            if (0x7fff < dx) {
              dx = dx - 0x10000;
            }
            if (0x7fff < dy) {
              dy = dy - 0x10000;
            }
            angle = calc_angle(dx,-dy);
            sector = ((angle & 0x7ff) + 0x80 & 0x700) >> 8;
            wet_cells[sector] = wet_cells[sector] + 1;
          }
        }
      }
      x = x + 2;
      mask = mask + 1;
    }
    y = y + 2;
  }
  for (i = 0; i < 8; i = i + 1) {
    sums[i] = 0;
    for (j = -1; j < 2; j = j + 1) {
      sums[i] = sums[i] + wet_cells[i + j & 7];
    }
  }
  strongest = 0;
  sector = sums[0]; /* an oversight of the original: only used if all sums are 0 */
  for (i = 0; i < 8; i = i + 1) {
    if (strongest < sums[i]) {
      strongest = sums[i];
      sector = i;
    }
  }
  if (wet < solid) {
    if ((short)building->annex == strongest) {
      sector = (short)building->smoke;
    }
    building->smoke = (ushort)sector;
    building->annex = (ushort)strongest;
  }
  else {
    sector = (short)building->smoke;
  }
  tilt = (ushort)building->tilt;
  roll = (ushort)building->roll;
  if (0x200 < tilt) {
    tilt = 0x800 - tilt;
  }
  if (0x200 < roll) {
    roll = 0x800 - roll;
  }
  if ((0x38 < tilt) || (0x38 < roll)) {
    building->substate = 2;
  }
  if (building->substate == 0) {
    *wanted_direction = (short)(sector << 8);
    *direction = (short)(sector << 8);
    *drift_speed = 0;
    building->substate = 1;
    *sink_speed = 1;
    *spin = turn_direction(sector << 8,building->angle);
    *spin_speed = 0;
    if ((*spin == 0) || (0x3ff < (short)angle_distance(*wanted_direction,building->angle))) {
      *spin = (building->counter & 1) != 0 ? 1 : -1;
    }
  }
  else {
    if (building->substate == 2) {
      *drift_speed = *drift_speed + 2;
      if (*drift_speed < 0) {
        *drift_speed = 0;
      }
      if (0x1a < *drift_speed) {
        *drift_speed = 0x1a;
      }
      place.x = building->anchor_x;
      place.y = building->anchor_y;
      place.height = 0;
      move_by_angle(&place,*direction,*drift_speed);
      building->anchor_x = place.x;
      building->anchor_y = place.y;
      place.x = building->x;
      place.y = building->y;
      place.height = building->height;
      move_by_angle(&place,*direction,*drift_speed);
      move_object((T_object *)building,&place);
    }
    *wanted_direction = (short)(sector << 8);
    if ((building->counter & 7) == 0) {
      *sink_speed = *sink_speed + 2;
      if (*sink_speed < 0) {
        *sink_speed = 0;
      }
      if (0x14 < *sink_speed) {
        *sink_speed = 0x14;
      }
    }
    building->height = building->height - *sink_speed;
    *direction = turn_angle_toward(*direction,sector << 8,5);
    if ((short)turn_direction(*direction,building->angle) < 1 ? *spin < 0 : 0 < *spin) {
      *spin_speed = *spin_speed + 2;
    }
    else {
      *spin_speed = *spin_speed + -6;
    }
    if (*spin_speed < 1) {
      *spin = -*spin;
      if (*spin_speed < 0) {
        *spin_speed = 0;
      }
    }
    if (0x38 < *spin_speed) {
      *spin_speed = 0x38;
    }
    building->angle = *spin_speed * *spin + building->angle & 0x7ff;
  }
  tilt_toward_sector(*direction,(ushort *)&building->tilt,(ushort *)&building->roll);
}
