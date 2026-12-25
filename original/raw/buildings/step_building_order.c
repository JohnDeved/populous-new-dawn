#include "../original.h"

// 00495520
/* Order 6: walk to a site and hand out building tasks */

char step_building_order(T_person *person,byte *order)

{
  T_building *site;
  T_object *found;
  char answer;
  ushort number;
  int cell;
  undefined4 heading;
  uint fresh;
  T_building *plan;
  T_object *work_site;
  char done;
  uint goal;
  uint kept;
  uint target;
  byte next_task;

  done = '\0';
  if (person->substate == 0) {
    answer = accepts_person_order(person,*order);
    if (answer == '\0') {
      done = '\x01';
    }
    else {
      person->order_phase = 0;
      person->work_target = 0;
      site = (T_building *)object_by_id[*(ushort *)(order + 6)];
      plan = site;
      if ((site->class == 2) && (number = site->plan, plan = (T_building *)0x0, number != 0)) {
        plan = (T_building *)object_by_id[(short)number];
        *(ushort *)(order + 6) = number;
      }
      if (((plan != (T_building *)0x0) && (kept = (uint)plan->id, person->tribe == plan->tribe)) &&
         (answer = assign_builder(person,(T_building_plan *)plan), answer != '\0')) {
        person->work_target = (ushort)kept;
        building_plan_outside_point(plan,&goal);
        set_person_anchor(person,(ushort *)&goal);
      }
      if ((person->work_target == 0) && (number = allocate_person_order(), number != 0)) {
        answer = find_free_order_slot(person);
        kept = (uint)answer;
        if (-1 < (int)kept) {
          if (site->class == 9) {
            building_plan_outside_point(site,(short *)&target);
          }
          else {
            building_outside_point(site,(short *)&target);
          }
          fill_order(number,3,&target,0);
          attach_person_order(person,number,(char)kept);
        }
      }
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  number = person->work_target;
  work_site = (T_object *)0x0;
  if (((number != 0) && (found = object_by_id[number], (found->flags2 & 1) == 0)) &&
     (found->class != 0)) {
    work_site = found;
  }
  if (work_site == (T_object *)0x0) {
    done = '\x01';
  }
  if (done != '\0') {
    return done;
  }
  fresh = person->flags2 & 0x40000000;
  if (fresh != 0) {
    person->flags4 = person->flags4 & 0xfffefff8;
  }
  switch(person->substate) {
  case 1:
    next_task = 0;
    if (fresh != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      site = (T_building *)object_by_id[number];
      point_beyond_door(site,(ushort *)&goal);
      kept = goal;
      move_point_out_of_building(person,&kept);
      set_person_anchor(person,(ushort *)&kept);
      if (person->cargo == 0) {
        if (site->smoke == 0) {
          site_waiting_point(site,&goal);
        }
        else {
          found = object_by_id[(short)site->smoke];
          if ((unit_type_array_building[found->model].flags & 0x100) == 0) {
LAB_00495779:
            building_plan_outside_point(site,&goal);
          }
          else {
            cell = cell_at_point(&person->x);
            if ((*(ushort *)(cell + 8) & 0x3ff) != found->id) goto LAB_00495779;
            building_plan_inside_point((T_building_plan *)site,(short *)&goal);
            cancel_obstacle_steering((T_object *)person);
          }
          person->flags4 = person->flags4 & 0xfffefff8 | 1;
        }
      }
      else {
        building_plan_outside_point(site,&goal);
      }
      set_planned_person_destination(person,&goal);
      heading = direction_between(&person->x,&goal);
      set_heading_now(person,heading);
      set_order_phase(person,0xf);
      answer = points_within_box(&person->x,0x70,&goal,0x600);
      if (answer == '\0') {
        *(byte *)&person->assignment = (byte)person->assignment | 8;
      }
    }
    if ((person->animation_mode == 0xf) && (answer = walk_to_goal(person), answer != '\0')) {
      drop_carried_timber(person,'\0');
      next_task = 2;
    }
    break;
  case 2:
    next_task = step_builder_hammer(person);
    break;
  case 3:
    next_task = step_builder_clear_scenery(person);
    break;
  case 4:
    next_task = step_builder_clear_people(person);
    break;
  case 5:
    next_task = 2;
    break;
  case 6:
    next_task = 2;
    break;
  case 7:
    next_task = step_builder_fetch_wood(person);
    break;
  case 8:
    next_task = step_builder_level_ground(person);
    break;
  case 9:
    next_task = step_builder_leave_site(person);
    break;
  default:
    next_task = (byte)kept;
  }
  if (next_task != 0) {
    person->assignment = person->assignment & 0xfff7;
    work_site->field_0x9c = work_site->field_0x9c | 1;
    person->substate = next_task;
    person->flags2 = person->flags2 | 0x40000000;
  }
  return '\0';
}
