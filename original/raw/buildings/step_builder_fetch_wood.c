#include "../original.h"

// 00496750
/* WARNING: Removing unreachable block (ram,0x00496f27) */
/* WARNING: Removing unreachable block (ram,0x00496e17) */
/* WARNING: Removing unreachable block (ram,0x00496e21) */
/* WARNING: Removing unreachable block (ram,0x004968e3) */
/* WARNING: Removing unreachable block (ram,0x00496f31) */
/* WARNING: Removing unreachable block (ram,0x004968ed) */
/* Builder task 7: find wood, fetch it and hand it over at the site. */

undefined1 step_builder_fetch_wood(T_person *person)

{
  byte *site_class;
  short *left;
  T_object *found;
  bool is_tree;
  char answer;
  ushort bearing;
  int distance;
  uint dy;
  byte next_mode;
  T_building *building;
  T_object *source;
  uint dx;
  bool is_building;
  short point [2];
  uint random;
  ushort cell;
  T_object *nearest;
  T_object *timber;

  next_mode = 0;
  building = (T_building *)object_by_id[person->work_target];
  site_class = &building->class;
  is_building = *site_class == 2;
  if (((person->flags2 & 0x40000000) != 0) || ((person->assignment & 0x10) != 0)) {
    if (*site_class == 9) {
      building_plan_outside_point(building,point);
    }
    else {
      building_outside_point(building,point);
    }
    refresh_timber_search
              (&building->wood_search,
               CONCAT11((char)((ushort)point[1] >> 8),(char)((ushort)point[0] >> 8)) & 0xfefe,
               building->angle,person);
  }
  if ((person->flags2 & 0x40000000) != 0) {
    person->animation_mode = 2;
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->flags2 = person->flags2 & 0xbfffffff;
  }
  switch(person->animation_mode) {
  case 1:
    if (is_building) {
      answer = approach_building_door(person,0x38);
      if (answer == '\0') {
        return 0;
      }
      person->animation_mode = 3;
    }
    else {
      answer = approach_building_site(person,0x38);
      if (answer == '\0') {
        return 0;
      }
      person->animation_mode = 3;
    }
    break;
  case 2:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      if (*site_class == 9) {
        building_plan_outside_point(building,point);
      }
      else {
        building_outside_point(building,point);
      }
      if ((is_building) || (building->smoke != 0)) {
        start_walking(person);
        set_planned_person_destination(person,point);
        dx = (uint)(ushort)(point[0] - person->x);
        dy = (uint)(ushort)(point[1] - person->y);
        if (0x7fff < dx) {
          dx = dx - 0x10000;
        }
        if (0x7fff < dy) {
          dy = dy - 0x10000;
        }
        bearing = calc_angle(dx,-dy);
        bearing = bearing & 0x7ff;
        if ((person->flags2 & 0x80) != 0) {
          person->turn_x = bearing;
        }
        person->heading = bearing;
        if ((person->flags2 & 0x8000) != 0) {
          bearing = bearing + 0x400 & 0x7ff;
        }
        person->angle = bearing;
      }
      else {
        next_mode = 0x11;
      }
    }
    if ((person->counter & 1) == 0) {
      if (next_mode == 0) {
        answer = points_within_box(&person->x,0x38,&person->goal_x,0x38);
        if (answer != '\0') {
          next_mode = 0x16;
        }
        goto LAB_00496962;
      }
    }
    else {
LAB_00496962:
      if (next_mode == 0) {
        return 0;
      }
    }
    person->animation_mode = next_mode;
    break;
  case 3:
    if (is_building) {
      answer = approach_building_inside(person);
      if (answer == '\0') {
        return 0;
      }
      person->animation_mode = 5;
    }
    else {
      answer = approach_plan_inside(person);
      if (answer == '\0') {
        return 0;
      }
      person->animation_mode = 5;
    }
    break;
  case 4:
    source = (T_object *)0x0;
    if (((person->target != 0) && (found = object_by_id[person->target], (found->flags2 & 1) == 0)
        ) && (found->class != 0)) {
      source = found;
    }
    if (source == (T_object *)0x0) {
      next_mode = 2;
    }
    else {
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        if ((source->class != 5) ||
           (is_tree = true, (unit_type_array_scenery[source->model].flags & 0x10) == 0)) {
          is_tree = false;
        }
        if (is_tree) {
          start_work_pose(person);
          play_sound(person,1,0x10);
          person->timer = (ushort)(byte)person_types[person->model].field_0x1d;
        }
        else {
          person->timer = 3;
          stop_person_movement(person);
        }
      }
      answer = step_person_wait(person);
      if (answer != '\0') {
        timber_transfer((int)source,(T_object *)person,(int)(short)person_types[person->model].wood);
        next_mode = 1;
        refresh_person_animation(person);
        if (!is_building) {
          building = (T_building *)object_by_id[person->work_target];
          next_mode = (-(building->smoke == 0) & 2U) + 1;
        }
        if (next_mode == 1) {
          if (building->class == 9) {
            building_plan_outside_point(building,point);
          }
          else {
            building_outside_point(building,point);
          }
          dx = (int)point[0] - (int)(short)person->x;
          dy = (int)dx >> 0x1f;
          if (((int)((dx ^ dy) - dy) < 0xf8) &&
             (dx = (int)point[1] - (int)(short)person->y, dy = (int)dx >> 0x1f,
             (int)((dx ^ dy) - dy) < 0xf8)) {
            next_mode = 3;
          }
        }
      }
    }
    if (next_mode == 0) {
      return 0;
    }
    person->animation_mode = next_mode;
    break;
  case 5:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 8;
    }
    answer = step_person_wait(person);
    if (answer == '\0') {
      return 0;
    }
    timber_transfer((int)person,object_by_id[person->work_target],(int)person->cargo);
    return 2;
  default:
    goto sw_0049681f_caseD_6;
  case 0x11:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      stop_person_movement(person);
      person->timer = 8;
    }
    if (person->cargo == 0) {
      if ((person->counter & 7) == 0) {
        if (*site_class == 9) {
          building_plan_outside_point(building,point);
        }
        else {
          building_outside_point(building,point);
        }
        refresh_timber_search
                  (&building->wood_search,CONCAT11(PART(point[1],1,1),PART(point[0],1,1)) & 0xfefe,
                   building->angle,person);
        answer = query_timber_search((int)building->wood_search,&nearest,person,1,0);
        if (answer == '\0') {
          next_mode = 0x18;
          person->target = nearest->id;
          building->flags3 = building->flags3 & 0xffffefff;
        }
        else {
          if ((person->counter & 7) == 0) {
            random = game_state.random * 0x24a1 + 0x24df;
            random = random >> 0xd | random * 0x80000;
            game_state.random = random;
            release_route((T_object *)person);
            person->flags2 = person->flags2 | 0x1080;
            person->turn_x = (ushort)random & 0x7ff;
          }
          answer = step_person_wait(person);
          if (answer != '\0') {
            next_mode = 0x1b;
          }
          building->flags3 = building->flags3 | 0x1000;
        }
      }
    }
    else {
      next_mode = 5;
    }
    if (next_mode == 0) {
      return 0;
    }
    person->animation_mode = next_mode;
    break;
  case 0x16:
    if ((person->assignment & 0x10) != 0) {
      if (*site_class == 9) {
        building_plan_outside_point(building,point);
      }
      else {
        building_outside_point(building,point);
      }
      cell = CONCAT11(PART(point[1],1,1),PART(point[0],1,1));
      timber = first_timber_in_cell
                        ((byte *)(game_state.cells + ((cell & 0xfe) >> 1 | (cell & 0xfe00) >> 2)),person->tribe);
      if (timber != (T_object *)0x0) {
        bearing = timber->id;
        next_mode = 0x18;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->target = bearing;
        person->animation_mode = 0x18;
      }
    }
    if (next_mode != 0) {
      return 0;
    }
    answer = leave_door(person);
    goto joined_r0x00496eb9;
  case 0x18:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0x400;
      approach_timber(person);
      if ((person->flags4 & 0x10000000) == 0) {
        reserve_timber(object_by_id[(short)person->target]);
      }
      else {
        person->animation_mode = 0x1b;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->flags4 = person->flags4 & 0xefffffff;
      }
    }
    left = &person->timer;
    *left = *left + -1;
    if (*left == 0) {
LAB_00496da3:
      next_mode = 0x32;
    }
    else {
      answer = approach_timber(person);
      if (answer == '\x01') {
        next_mode = 4;
      }
      else if (answer == '\x02') goto LAB_00496da3;
    }
    if (next_mode == 0) {
      return 0;
    }
    person->animation_mode = next_mode;
    break;
  case 0x1b:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0x10;
      if (*site_class == 9) {
        building_plan_outside_point(building,point);
      }
      else {
        building_outside_point(building,point);
      }
      distance = calc_distance_toroidal((short *)&person->x,point);
      if (distance < 0x401) {
        random = game_state.random * 0x24a1 + 0x24df;
        random = random >> 0xd | random * 0x80000;
        game_state.random = random;
        bearing = (ushort)random;
      }
      else {
        dx = (uint)(ushort)(point[0] - person->x);
        dy = (uint)(ushort)(point[1] - person->y);
        if (0x7fff < dx) {
          dx = dx - 0x10000;
        }
        if (0x7fff < dy) {
          dy = dy - 0x10000;
        }
        bearing = calc_angle(dx,-dy);
      }
      release_route((T_object *)person);
      person->turn_x = bearing & 0x7ff;
      person->flags2 = person->flags2 | 0x1080;
    }
    answer = walk_to_goal_timed(person);
joined_r0x00496eb9:
    if (answer == '\0') {
      return 0;
    }
LAB_00496fb4:
    person->animation_mode = 0x11;
    break;
  case 0x32:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      if (*site_class == 9) {
        building_plan_outside_point(building,point);
      }
      else {
        building_outside_point(building,point);
      }
      start_walking(person);
      set_planned_person_destination(person,point);
      dx = (uint)(ushort)(point[0] - person->x);
      dy = (uint)(ushort)(point[1] - person->y);
      if (0x7fff < dx) {
        dx = dx - 0x10000;
      }
      if (0x7fff < dy) {
        dy = dy - 0x10000;
      }
      bearing = calc_angle(dx,-dy);
      bearing = bearing & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = bearing;
      }
      person->heading = bearing;
      if ((person->flags2 & 0x8000) != 0) {
        bearing = bearing + 0x400 & 0x7ff;
      }
      person->angle = bearing;
    }
    if ((person->counter & 3) != 0) {
      return 0;
    }
    dx = (int)(short)person->goal_x - (int)(short)person->x;
    dy = (int)dx >> 0x1f;
    if (0x437 < (int)((dx ^ dy) - dy)) {
      return 0;
    }
    dx = (int)(short)person->goal_y - (int)(short)person->y;
    dy = (int)dx >> 0x1f;
    if (0x437 < (int)((dx ^ dy) - dy)) {
      return 0;
    }
    goto LAB_00496fb4;
  }
  *(byte *)&person->assignment = (byte)person->assignment | 0x10;
sw_0049681f_caseD_6:
  return 0;
}
