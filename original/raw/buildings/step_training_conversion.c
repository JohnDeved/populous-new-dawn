#include "../original.h"

// 00405b80
/* Replace the person in a school by a new one of the right kind once the mana is there */

void step_training_conversion(T_building *building)

{
  T_unit_type_building *kind;
  T_shape_entry *shape;
  T_object *first;
  T_object *waiting;
  T_object *made;
  T_object *made_people [16];
  T_person *person;
  int product_value;
  int trainee_value;
  int waiting_value;
  int cost;
  int count;
  int rest;
  int made_count;
  int ghosts;
  int i;
  int place;
  int cursor;
  uint exit_order;
  bool cost_is_fresh;
  bool other_kind;
  bool complete;
  bool needs_exit_order;
  byte product;
  ushort door [2];
  ushort target [2];
  T_position start;
  T_position step;

  kind = unit_type_array_building + building->model;
  product = kind->product;
  cost_is_fresh = false;
  if ((building->building_flags & 0x80) == 0) {
    if (((building->counter & 0xf) != 0) || (building->inside == 0)) {
      return;
    }
    first = live_object(building->occupants[0]);
    if (first == (T_object *)0x0) {
      return;
    }
    if (((first->model != product) && (first->model != 7)) || (building->queue_head == 0)) {
      return;
    }
    waiting = live_object(building->queue_head);
    if (((waiting != (T_object *)0x0) && (waiting->model != product)) && (waiting->model != 7)) {
      leave_building_slot((T_object *)building,(int)first);
    }
    other_kind = false;
    waiting = live_object(building->queue_head);
    while ((waiting != (T_object *)0x0) && (!other_kind)) {
      other_kind = waiting->model != product;
      waiting = live_object(*(ushort *)&waiting->field_0x85);
    }
    if (other_kind) {
      waiting = live_object(building->queue_head);
      while ((waiting != (T_object *)0x0) && (waiting->model == product)) {
        waiting->substate = 0;
        waiting->flags2 |= 0x40000000;
        waiting = live_object(*(ushort *)&waiting->field_0x85);
      }
      building->building_flags |= 0x2000;
      leave_building_slot((T_object *)building,(int)first);
    }
    return;
  }
  open_activity_panel(building);
  product_value = (short)person_types[product].population_value;
  if ((building->training_cost == 0) || ((building->counter & 0xf) == 0)) {
    cost_is_fresh = true;
    trainee_value = 0;
    if (building->inside != 0) {
      waiting_value = 0;
      for (i = 0; i < kind->slots; i = i + 1) {
        person = (T_person *)live_object(building->occupants[i]);
        if ((person != (T_person *)0x0) && (person->model != product)) {
          waiting_value = waiting_value + (short)person_types[person->model].population_value;
        }
      }
      if (product_value <= waiting_value) {
        trainee_value = waiting_value;
      }
    }
    cost = 0;
    training_cost(building,&cost,product,trainee_value / product_value);
    if (0xffff < cost) {
      cost = 0xffff;
    }
    building->training_cost = (ushort)cost;
  }
  if (building->stored_mana < building->training_cost) {
    return;
  }
  building->stored_mana = building->training_cost;
  trainee_value = 0;
  if (building->inside != 0) {
    waiting_value = 0;
    for (i = 0; i < kind->slots; i = i + 1) {
      person = (T_person *)live_object(building->occupants[i]);
      if ((person != (T_person *)0x0) && (person->model != product)) {
        waiting_value = waiting_value + (short)person_types[person->model].population_value;
      }
    }
    if (product_value <= waiting_value) {
      trainee_value = waiting_value;
    }
  }
  if (trainee_value == 0) {
    return;
  }
  for (i = 0; i < 16; i = i + 1) {
    made_people[i] = (T_object *)0x0;
  }
  shape = shapes + objs0_mem[(short)building->sprite].shapes[(short)building->angle / 0x200];
  start.x = building->anchor_x - shape->origin_x * 0x100 + shape->inside_x * 0x40;
  start.y = building->anchor_y - shape->origin_y * 0x100 + shape->inside_y * 0x40;
  start.height = 0;
  door[0] = start.x;
  door[1] = start.y;
  exit_order = allocate_person_order() & 0xffff;
  if (exit_order != 0) {
    if (building->class == 9) {
      building_plan_outside_point(building,(short *)door);
    }
    else {
      building_outside_point(building,(short *)door);
    }
    step.x = door[0];
    step.y = door[1];
    step.height = 0;
    move_by_angle(&step,building->angle + 0x200 & 0x7ff,0x200);
    target[0] = step.x;
    target[1] = step.y;
    fill_order(exit_order,3,(uint *)target,0x20);
  }
  ghosts = 0;
  if (building->inside != 0) {
    for (i = 0; i < kind->slots; i = i + 1) {
      person = (T_person *)live_object(building->occupants[i]);
      if ((person != (T_person *)0x0) && ((person->flags4 & 0x800) != 0)) {
        ghosts = ghosts + 1;
      }
    }
  }
  count = trainee_value / product_value;
  rest = trainee_value - count * product_value;
  if (!cost_is_fresh) {
    trainee_value = 0;
    if (building->inside != 0) {
      waiting_value = 0;
      for (i = 0; i < kind->slots; i = i + 1) {
        person = (T_person *)live_object(building->occupants[i]);
        if ((person != (T_person *)0x0) && (person->model != product)) {
          waiting_value = waiting_value + (short)person_types[person->model].population_value;
        }
      }
      if (product_value <= waiting_value) {
        trainee_value = waiting_value;
      }
    }
    cost = 0;
    training_cost(building,&cost,product,trainee_value / product_value);
    if (0xffff < cost) {
      cost = 0xffff;
    }
    building->training_cost = (ushort)cost;
  }
  if ((ghosts == 0) && (building->stored_mana < building->training_cost)) {
    return;
  }
  made_count = 0;
  for (i = 0; i < count + rest; i = i + 1) {
    *(int *)creation_args_top = (short)start.x;
    *(int *)&creation_args_top->field_0x4 = (short)start.y;
    creation_args_top->unit_ptr = (T_object *)(int)(short)building->angle;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    has_creation_args = 1;
    creation_args_top = creation_args_top + 1;
    made = create_object(1,i < count ? product : 2,building->tribe,&start);
    made_people[i] = made;
    if (made == (T_object *)0x0) {
      break;
    }
    made_count = made_count + 1;
    if (ghosts != 0) {
      made->flags4 |= 0x800;
      if (made->tribe == player_tribe) {
        made->render_flags |= 0x4000;
      }
    }
  }
  if (made_count < count + rest) {
    for (i = 0; i < made_count; i = i + 1) {
      delete_object((T_person *)made_people[i]);
    }
    return;
  }
  if (ghosts == 0) {
    if (game_state.tribes[building->tribe].player_type == 1) {
      add_mana(game_state.tribes + building->tribe,(uint)building->stored_mana);
    }
    building->stored_mana = 0;
  }
  complete = made_count == count + rest;
  place = 0;
  for (i = 0; i < made_count; i = i + 1) {
    needs_exit_order = true;
    if (complete) {
      while ((place < kind->slots) && (building->occupants[place] == 0)) {
        place = place + 1;
      }
      if (place < kind->slots) {
        person = (T_person *)live_object(building->occupants[place]);
        if ((person != (T_person *)0x0) && (has_following_person_order(person) != 0)) {
          needs_exit_order = false;
          cursor = person->order_cursor;
          for (int slot = 0; slot < 7; slot = slot + 1) {
            cursor = cursor + 1;
            if (7 < cursor) {
              cursor = 0;
            }
            if (person->orders[cursor] != 0) {
              attach_person_order((T_person *)made_people[i],person->orders[cursor],slot);
            }
          }
        }
      }
    }
    if ((needs_exit_order) && (exit_order != 0)) {
      attach_person_order((T_person *)made_people[i],exit_order,0);
    }
    made_people[i]->flags2 |= 0x10;
  }
  for (i = 0; i < kind->slots; i = i + 1) {
    person = (T_person *)live_object(building->occupants[i]);
    if ((person != (T_person *)0x0) && (person->model != product)) {
      leave_building_slot((T_object *)building,(int)person);
      clear_person_orders(person);
      delete_object(person);
    }
  }
  building->training_cost = 0;
  building->building_flags |= 0x400;
  building->last_activity = game_state.turn;
}
