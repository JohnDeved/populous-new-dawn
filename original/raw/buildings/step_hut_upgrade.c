#include "../original.h"

// 004050c0
/* Hut growth: make the next hut, then remove the old one, or send someone for wood */

void step_hut_upgrade(T_building *building)

{
  T_unit_type_building *kind;
  T_building *next;
  T_building_plan *plan;
  T_person *person;
  T_person *carrier;
  T_shape_entry *shape;
  T_object *wood;
  sbyte *search;
  bool ready;
  char answer;
  ushort cell;
  ushort order;
  ushort order_bring;
  ushort order_build;
  int i;
  ushort target [2];
  T_position place;
  ushort occupants [6];

  ready = false;
  kind = unit_type_array_building + building->model;
  if (((building->counter & 0xf) != 0) || (kind->next_hut == 0)) {
    return;
  }
  if (building->inside == 0) {
    building->flags3 &= 0xffffefff;
    return;
  }
  building->growth = (short)(building->inside * 0x800 / 0x100) + building->growth;
  if ((short)kind->growth_needed <= (short)building->growth) {
    building->growth = kind->growth_needed;
    if (missing_wood(building,(uint *)0x0,(int *)0x0,(int *)0x0,(byte *)0x0) == 0) {
      ready = true;
    }
  }
  if (ready) {
    for (i = 0; i < 6; i = i + 1) {
      occupants[i] = building->occupants[i];
    }
    place.x = building->anchor_x;
    place.y = building->anchor_y;
    place.height = 0;
    *(int *)creation_args_top = (short)((short)building->angle / 0x200);
    *(undefined4 *)&creation_args_top->field_0x4 = 0;
    creation_args_top->unit_ptr = (T_object *)0x2;
    *(int *)&creation_args_top->field_0xc = building->finished_model + 1;
    *(uint *)&creation_args_top->field_0x10 = (uint)building->annex;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    next = (T_building *)create_object(2,kind->next_hut,building->tribe,&place);
    if (next == (T_building *)0x0) {
      return;
    }
    building->annex = 0;
    if ((building->flags3 & 0x40) == 0) {
      release_building(building);
      if (building->attacker != 0xff) {
        add_tribe_statistic(building->attacker,4,1);
      }
    }
    remove_object((T_object *)building);
    ensure_repair_plan(next);
    plan = (T_building_plan *)object_by_id[(short)next->plan];
    plan->timber = 0;
    change_plan_timber(plan,100);
    order = allocate_person_order();
    if (order == 0) {
      return;
    }
    target[0] = plan->id;
    target[1] = CONCAT11(plan->y >> 8,plan->x >> 8) & 0xfefe;
    fill_order(order,6,(uint *)target,0x20);
    for (i = 0; i < 6; i = i + 1) {
      if (occupants[i] != 0) {
        person = (T_person *)object_by_id[occupants[i]];
        person->flags2 |= 0x10;
        clear_person_orders(person);
        answer = accepts_person_order(person,6);
        if (answer != 0) {
          attach_person_order(person,order,person->order_cursor);
        }
      }
    }
    return;
  }
  if ((building->counter & 0x7f) != 0) {
    return;
  }
  building->flags3 &= 0xffffefff;
  if ((short)kind->growth_needed * 0xc / 0x10 > (short)building->growth) {
    return;
  }
  if (missing_wood(building,(uint *)0x0,(int *)0x0,(int *)0x0,(byte *)0x0) == 0) {
    return;
  }
  carrier = (T_person *)0x0;
  for (i = 0; (i < 6) && (carrier == (T_person *)0x0); i = i + 1) {
    if (building->occupants[i] != 0) {
      person = (T_person *)object_by_id[building->occupants[i]];
      if (((person->flags2 & 1) == 0) && (person->class != 0)) {
        answer = accepts_person_order(person,7);
        if (answer != 0) {
          carrier = person;
        }
      }
    }
  }
  if (carrier == (T_person *)0x0) {
    return;
  }
  shape = shapes + objs0_mem[(short)building->sprite].shapes[(short)building->angle / 0x200];
  cell = CONCAT11((ushort)((shape->outside_y - shape->origin_y * 4) * 0x40 + building->anchor_y) >> 8,
                  (ushort)((shape->outside_x - shape->origin_x * 4) * 0x40 + building->anchor_x) >> 8)
         & 0xfefe;
  search = &building->wood_search;
  refresh_timber_search(search,cell,building->angle,carrier);
  if (*search == -1) {
    return;
  }
  answer = timber_available(*search,1);
  if (answer == 0) {
    building->flags3 |= 0x1000;
    return;
  }
  keep_timber_search(*search);
  answer = timber_routes_checked(*search);
  if (answer == 0) {
    return;
  }
  answer = query_timber_search(*search,&wood,carrier,1,1);
  if (answer == 0) {
    order = allocate_person_order();
    if (order == 0) {
      return;
    }
    order_bring = allocate_person_order();
    if (order_bring == 0) {
      return;
    }
    order_build = allocate_person_order();
    if (order_build == 0) {
      return;
    }
    target[0] = wood->x;
    target[1] = wood->y;
    fill_order(order,7,(uint *)target,0x20);
    target[0] = building->id;
    fill_order(order_bring,8,(uint *)target,0x20);
    target[0] = building->id;
    target[1] = CONCAT11(building->y >> 8,building->x >> 8) & 0xfefe;
    fill_order(order_build,6,(uint *)target,0x20);
    carrier->flags2 |= 0x10;
    clear_person_orders(carrier);
    attach_person_order(carrier,order,0);
    attach_person_order(carrier,order_bring,1);
    attach_person_order(carrier,order_build,2);
  }
  else if (answer == 3) {
    building->flags3 |= 0x1000;
  }
}
