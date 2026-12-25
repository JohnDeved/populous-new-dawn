#include "../original.h"

// 00432df0
/* Set flags, helper object, target and destination for the current order, by command */

void configure_person_order(T_person *person)

{
  ushort *puVar1;
  sbyte sVar2;
  T_vehicle *pvVar3;
  bool rides;
  char cVar6;
  ushort uVar7;
  uint order_flags;
  uint number;
  int cell;
  T_building *building;
  T_object *other;
  T_object *candidate;
  T_vehicle *vehicle;
  uint *flags4_ptr;
  T_order *order;
  undefined4 anchor;
  undefined4 point;
  T_position place;

  uVar7 = person->assignment;
  person->flags2 = person->flags2 | 0x200;
  person->assignment = uVar7 & 0xfdff;
  order = (T_order *)0x0;
  person->assignment = uVar7 & 0xfdbf;
  cancel_obstacle_steering((T_object *)person);
  order_flags = (uint)person->immediate_order;
  if ((order_flags != 0) || (order_flags = (uint)person->orders[person->order_cursor], order_flags != 0)) {
    order = game_state.orders + order_flags;
  }
  if ((order == (T_order *)0x0) || ((order->flags & 1) != 0)) goto LAB_00433396;
  order_flags = order_types[order->command].flags;
  if ((order_flags & 0x1000) == 0) {
    person->flags2 = person->flags2 | 0x2000000;
  }
  else {
    person->flags2 = person->flags2 & 0xfdffffff;
  }
  if (person->model == 6) {
LAB_00432e96:
    if ((order_flags & 0x100000) != 0) goto LAB_00432e9e;
LAB_00432eaa:
    person->flags4 = person->flags4 & 0xf7ffffff;
  }
  else {
    if ((order_flags & 0x4000) == 0) {
      if (person->model == 6) goto LAB_00432e96;
      goto LAB_00432eaa;
    }
LAB_00432e9e:
    person->flags4 = person->flags4 | 0x8000000;
  }
  flags4_ptr = &person->flags4;
  if ((*flags4_ptr & 0x8000000) == 0) {
    if ((person->vehicle == 0) || (rides = true, (*flags4_ptr & 0x2000000) == 0)) {
      rides = false;
    }
    if (rides) {
      order_target_position(order,&person->waypoint_x);
    }
  }
  if ((order_types[order->command].flags & 0x40000) == 0) {
    *flags4_ptr = *flags4_ptr & 0xfffffff7;
  }
  else {
    number = *flags4_ptr;
    if ((number & 8) == 0) {
      if (person->vehicle == 0) {
        *flags4_ptr = number | 8;
      }
      else {
        pvVar3 = (T_vehicle *)object_by_id[person->vehicle];
        vehicle = (T_vehicle *)0x0;
        if (((pvVar3->flags2 & 1) == 0) && (pvVar3->class != 0)) {
          vehicle = pvVar3;
        }
        if (vehicle == (T_vehicle *)0x0) {
          *flags4_ptr = number | 8;
        }
        else {
          cVar6 = vehicle_unload_ready(vehicle,'\x01','\0');
          if ((cVar6 != '\0') && (cVar6 = leave_vehicle(person,'\0'), cVar6 != '\0')) {
            *flags4_ptr = *flags4_ptr | 8;
          }
        }
      }
    }
  }
  switch(order->command) {
  case 6:
    if (((T_building_plan *)object_by_id[order->a])->building == 0) {
      building_plan_inside_point((T_building_plan *)object_by_id[order->a],(short *)&point);
    }
    else {
      building_plan_outside_point(object_by_id[order->a],(short *)&point);
    }
    // the cell of that place: x and y as even bytes
    order->b = CONCAT11((byte)(point >> 0x18),(byte)(point >> 8)) & 0xfefe;
    break;
  case 7:
    if ((person->assignment & 0x8000) == 0) {
      drop_carried_timber(person,'\0');
    }
    break;
  case 10:
    building = (T_building *)object_by_id[order->a];
    if (building->class == 9) {
      uVar7 = building->smoke;
      order->a = uVar7;
      building = (T_building *)object_by_id[uVar7];
    }
    building_outside_point(building,(short *)&point);
    // the cell of that place: x and y as even bytes
    order->b = CONCAT11((byte)(point >> 0x18),(byte)(point >> 8)) & 0xfefe;
    break;
  case 0xb:
  case 0x13:
  case 0x15:
  case 0x19:
    if ((person->tribe == player_tribe) && (((byte)session_flags & 8) == 0)) {
      PART(game_state.level_result,0,1) = (byte)game_state.level_result | 8;
    }
    if (order->command == 0xb) {
      if (((byte)game_state.game_flags & 2) == 0) {
        *(undefined1 *)&order->b = 6;
        *(undefined1 *)((int)&order->b + 1) = 6;
      }
      if (order->object == 0) {
        *(uint *)creation_args_top = (uint)order->a;
        *(uint *)&creation_args_top->field_0x4 = (uint)(byte)order->b;
        creation_args_top->unit_ptr = (T_object *)(uint)*(byte *)((int)&order->b + 1);
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        other = create_object(10,10,person->tribe,(T_position *)&person->x);
        if (other != (T_object *)0x0) {
          order->object = other->id;
        }
      }
    }
    else if ((order->command == 0x13) &&
            (number = (order->a & 0xfe) * 2 | order->a & 0xfe00,
            (*(byte *)((int)&game_state.cells[0].flags + number * 4 + 1) & 2) != 0)) {
      other = (T_object *)0x0;
      uVar7 = (&game_state.cells[0].building)[number * 2] & 0x3ff;
      if ((uVar7 != 0) &&
         ((candidate = object_by_id[uVar7], (candidate->flags2 & 1) == 0 && (candidate->class != 0)))) {
        other = candidate;
      }
      if ((other != (T_object *)0x0) && (other->model == 0x13)) {
        order->flags = order->flags | 4;
      }
    }
    break;
  case 0x12:
    *flags4_ptr = *flags4_ptr | 0x80;
    break;
  case 0x1c:
    order_target_position(order,&point);
    anchor = point;
    cell = cell_at_point(&anchor);
    if ((*(byte *)(cell + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[*(ushort *)(cell + 8) & 0x3ff],(short *)&anchor);
    }
    person->anchor_x = (ushort)anchor;
    person->anchor_y = PART(anchor,2,2);
    center_in_cell(&person->anchor_x);
    other = (T_object *)0x0;
    person->resting_slot = person->resting_slot & 0xf0;
    person->resting_slot = 0;
    if (((order->a != 0) && (candidate = object_by_id[order->a], (candidate->flags2 & 1) == 0)) &&
       (candidate->class != 0)) {
      other = candidate;
    }
    if ((other != (T_object *)0x0) && (other->model == 5)) {
      drop_spy_disguise(other);
    }
    break;
  case 0x1f:
    building = (T_building *)building_at_person((T_object *)person,'\0');
    if (building != (T_building *)0x0) {
      building_inside_point(building,(short *)&point);
      place.x = (ushort)point;
      place.y = PART(point,2,2);
      place.height = person->height;
      if ((person->flags2 & 0x20000) == 0) {
        person->x = place.x;
        person->y = place.y;
        person->height = place.height;
      }
      else {
        move_object((T_object *)person,&place);
      }
      person->velocity_x = 0;
      person->velocity_height = 0;
      person->velocity_y = 0;
    }
  case 0x1e:
    sVar2 = person->tribe;
    game_state.tribes[sVar2].shaman_guards_changed = 1;
    puVar1 = &game_state.tribes[sVar2].shaman_guard_count;
    *puVar1 = *puVar1 + 1;
  }
  if ((order_flags & 1) == 0) {
    if ((order_flags & 4) == 0) {
      if ((order_flags & 0x800) == 0) {
        if ((order_flags & 0x242) != 0) goto LAB_00433354;
      }
      else if ((order_flags & 0x200000) == 0) {
        uVar7 = order->a;
        point = CONCAT22(uVar7 & 0xfe00,(uVar7 & 0xfe) << 8);
        set_planned_person_destination(person,&point);
      }
    }
    else {
LAB_00433354:
      person->target = order->a;
    }
  }
  else if ((order_flags & 0x200000) == 0) {
    set_planned_person_destination(person,&order->a);
  }
  person->order_state = order->command;
  leave_marching_formation(person);
  delay_formation_join(person);
  if ((order_types[order->command].flags & 0x10) == 0) {
    person->assignment = person->assignment & 0xfff7;
  }
  else {
    *(byte *)&person->assignment = (byte)person->assignment | 8;
  }
LAB_00433396:
  if (((person->saved_vehicle == 0) && (person->vehicle != 0)) &&
     (game_state.tribes[person->tribe].player_type == 2)) {
    person->saved_vehicle = person->vehicle;
  }
  person->flags2 = person->flags2 | 0x40000000;
  uVar7 = person->assignment & 0x7fff;
  person->substate = 0;
  person->assignment = uVar7;
  person->animation_mode = 0;
  person->work_target = 0;
  person->assignment = uVar7 | 0x10;
  person->order_aux = 0;
  person->assignment = CONCAT11((char)(uVar7 >> 8),(char)(uVar7 | 0x10)) | 0x100;
  if (person->vehicle != 0) {
    other = object_by_id[person->vehicle];
    candidate = (T_object *)0x0;
    if (((other->flags2 & 1) == 0) && (other->class != 0)) {
      candidate = other;
    }
    if (candidate != (T_object *)0x0) {
      *(uint *)&candidate->field_0x92 = *(uint *)&candidate->field_0x92 & 0xfffffdff;
    }
  }
  return;
}
