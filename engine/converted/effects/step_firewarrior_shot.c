#include "../original.h"

// 004bbf30
/* Fly a Firewarrior shot after its target; on arrival the damaging one hits */

void step_firewarrior_shot(T_object *object)

{
  T_position *goal = (T_position *)&object->field_0x76;
  T_object *target;
  T_object *person;
  int *sound;
  sbyte tribe;
  bool arrived;
  short ground;
  int step;
  int distance;
  int dx;
  int dy;
  int rise;
  int longest;
  int i;
  ushort heading;
  ushort pitch;
  ushort door [2];
  T_position place;
  T_position wanted;
  struct { T_cell *cell; ushort place, unused; } around [9];

  place = *(T_position *)&object->x;
  arrived = false;
  tribe = object->tribe;
  step = object->speed;
  if (live_object(*(ushort *)&object->field_0x88) == (T_object *)0x0) {
    *(undefined2 *)&object->field_0x88 = 0;
  }
  target = live_object(*(ushort *)&object->field_0x8a);
  if (target == (T_object *)0x0) {
    *(undefined2 *)&object->field_0x8a = 0;
    ground = calc_point_height(goal->x,goal->y);
    if (goal->height < ground) {
      goal->height = ground;
    }
  }
  else {
    if (target->class == 2) {
      building_inside_point((T_building *)target,(short *)door);
      goal->x = door[0];
      goal->y = door[1];
      goal->height = 0;
      goal->height = calc_point_height(door[0],door[1]);
    }
    else {
      *goal = *(T_position *)&target->x;
    }
    goal->height = goal->height + target->support_height + 0x10;
  }
  wanted = *goal;
  if ((ABS((short)wanted.x - (short)place.x) < 0x408) && (ABS(wanted.height - place.height) < 0x408)
      && (ABS((short)wanted.y - (short)place.y) < 0x408)) {
    distance = calc_distance_3d(&wanted,&place);
    if (distance < step) {
      arrived = true;
      step = distance * 0xf / 0x10;
    }
  }
  create_object(7,3,object->tribe,(T_position *)&object->x);
  dx = (ushort)(wanted.x - place.x);
  dy = (ushort)(wanted.y - place.y);
  rise = (wanted.height - place.height) * 2;
  if (0x7fff < dx) {
    dx = dx - 0x10000;
  }
  if (0x7fff < dy) {
    dy = dy - 0x10000;
  }
  longest = ABS(dx);
  if (longest <= ABS(dy)) {
    longest = ABS(dy);
  }
  heading = calc_angle(dx,-dy);
  pitch = calc_angle(longest,-rise);
  move_by_heading_and_pitch(&place,heading & 0x7ff,pitch & 0x7ff,step);
  ground = calc_point_height(place.x,place.y);
  if (place.height < ground) {
    place.height = ground;
  }
  move_object(object,&place);
  neighbour_cells(&object->x,(int *)around);
  for (i = 0; i < 9; i = i + 1) {
    for (person = object_by_id[(short)around[i].cell->first_object]; person != (T_object *)0x0;
        person = object_by_id[person->cell_next]) {
      if ((((person->class == 1) && (person->tribe == tribe)) && (person->state != 0x29)) &&
          (((person_types[person->model].flags & 0x80) != 0 && ((person->flags4 & 0x400) == 0))) &&
          (((person->flags2 & 0x80000) == 0 && (person->speed == 0)))) {
        person->flags4 |= 0x400000;
      }
    }
  }
  if (arrived) {
    sound = (int *)0x0;
    if (object->field_0x7c == 1) {
      if (target != (T_object *)0x0) {
        place = *(T_position *)&target->x;
        place.height = place.height + target->support_height + 0x10;
        move_object(object,&place);
      }
      sound = (int *)play_sound(object,0xb2,0);
      apply_firewarrior_hit(object);
    }
    else if (object->field_0x7c == 2) {
      sound = (int *)play_sound(object,0xb2,0);
    }
    if (sound != (int *)0x0) {
      *(undefined2 *)(sound + 3) = 0;
    }
    remove_object(object);
  }
}
