#include "../original.h"

// 004340a0
/* Order 7: walk to a tree or log, harvest and carry */

char step_timber_harvest(T_person *person,T_order *order)

{
  byte search_flags;
  ushort uVar2;
  T_object *candidate;
  T_building *site_candidate;
  bool bVar5;
  bool bVar6;
  short ticks;
  uint uVar8;
  int found;
  T_object *wood;
  T_building *site;
  uint uVar12;
  ushort *puVar13;
  char done;
  ushort point [2];
  T_position place;

  done = '\0';
  if (person->substate == 0) {
    if ((person->flags2 & 0x40000000) == 0) {
      if ((person->counter & 1) != 0) goto LAB_00434122;
    }
    else {
      person->flags2 = person->flags2 & 0xbfffffff;
      start_walking(person);
    }
    uVar8 = (int)(short)order->a - (int)(short)person->x;
    uVar12 = (int)uVar8 >> 0x1f;
    if (((int)((uVar8 ^ uVar12) - uVar12) < 0x838) &&
       (uVar8 = (int)(short)order->b - (int)(short)person->y, uVar12 = (int)uVar8 >> 0x1f,
       (int)((uVar8 ^ uVar12) - uVar12) < 0x838)) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
LAB_00434122:
  if (person->substate == 1) {
    found = 0;
    search_flags = order->flags;
    if ((search_flags & 4) == 0) {
      if ((search_flags & 8) != 0) goto LAB_00434149;
    }
    else {
      if ((search_flags & 8) == 0) {
        found = 1;
      }
      else {
LAB_00434149:
        if ((search_flags & 4) != 0) goto LAB_00434160;
        found = 2;
      }
      found = search_timber_route(person,&order->a,0,8,found);
    }
LAB_00434160:
    if ((found == 0) &&
       (found = search_timber_route(person,&order->a,0,8,0), found == 0)) {
      done = '\x01';
      person->target = 0;
    }
    else {
      uVar2 = *(ushort *)(found + 0x24);
      person->flags2 = person->flags2 | 0x40000000;
      person->target = uVar2;
      person->substate = 2;
    }
  }
  switch(person->substate - 2) {
  case 0:
    wood = (T_object *)0x0;
    if (((person->target != 0) && (candidate = object_by_id[person->target], (candidate->flags2 & 1) == 0)
        ) && (candidate->class != 0)) {
      wood = candidate;
    }
    if (wood == (T_object *)0x0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    else {
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        start_walking(person);
        set_planned_person_destination(person,&wood->x);
      }
      if ((person->counter & 1) == 0) {
        uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar12 = (int)uVar8 >> 0x1f;
        if ((0x6f < (int)((uVar8 ^ uVar12) - uVar12)) ||
           (uVar8 = (int)(short)person->goal_y - (int)(short)person->y, uVar12 = (int)uVar8 >> 0x1f,
           bVar5 = true, 0x6f < (int)((uVar8 ^ uVar12) - uVar12))) {
          bVar5 = false;
        }
        if (bVar5) {
          person->substate = 3;
          person->flags2 = person->flags2 | 0x40000000;
        }
      }
    }
    break;
  case 1:
    wood = (T_object *)0x0;
    if (((person->target != 0) && (candidate = object_by_id[person->target], (candidate->flags2 & 1) == 0)
        ) && (candidate->class != 0)) {
      wood = candidate;
    }
    if (wood == (T_object *)0x0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return done;
    }
    if ((person->flags2 & 0x40000000) != 0) {
      person->assignment = person->assignment & 0xfff7;
      person->flags2 = person->flags2 & 0xbfffffff;
      start_work_pose(person);
      play_sound(person,1,0x10);
      if (wood->model == 0xb) {
        person->timer = 3;
      }
      else {
        person->timer = (ushort)(byte)person_types[person->model].field_0x1d;
      }
    }
    found = 0;
    ticks = person->timer + -1;
    person->timer = ticks;
    if (0 < ticks) {
      if (wood->model != 0xb) {
        return done;
      }
      play_sound(person,10,0);
      return done;
    }
    timber_transfer((int)wood,(T_object *)person,(int)(short)person_types[person->model].wood);
    bVar5 = false;
    uVar8 = (uint)person->order_cursor;
    puVar13 = person->orders + uVar8 + 1;
    do {
      uVar8 = uVar8 + 1;
      if (7 < (int)uVar8) break;
      if ((*puVar13 != 0) && ((game_state.orders[*puVar13].flags & 1) == 0)) {
        bVar5 = true;
        break;
      }
      found = found + 1;
      puVar13 = puVar13 + 1;
    } while (found < 8);
    if (!bVar5) {
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
      return done;
    }
    goto LAB_004345e4;
  case 2:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      if ((short)order->object == 0) {
        place.height = 0;
        place.x = order->a;
        place.y = order->b;
        wood = create_object(10,0x12,person->tribe,&place);
        if (wood != (T_object *)0x0) {
          order->object = wood->id;
        }
      }
      wood = (T_object *)0x0;
      if (((order->object != 0) &&
          (candidate = object_by_id[order->object], (candidate->flags2 & 1) == 0)) &&
         (candidate->class != 0)) {
        wood = candidate;
      }
      if ((wood == (T_object *)0x0) ||
         (site = (T_building *)next_timber_recipient((int)wood), site == (T_building *)0x0))
      {
        done = '\x01';
      }
      else {
        person->target = site->id;
        start_walking(person);
        if (site->class == 9) {
          building_plan_outside_point(site,(short *)point);
        }
        else {
          building_outside_point(site,(short *)point);
        }
        set_planned_person_destination(person,point);
      }
    }
    site = (T_building *)0x0;
    if (done == '\0') {
      bVar5 = false;
      if (((person->target != 0) &&
          (site_candidate = (T_building *)object_by_id[person->target], (site_candidate->flags2 & 1) == 0)) &&
         (site_candidate->class != 0)) {
        site = site_candidate;
      }
      if (site == (T_building *)0x0) {
        bVar5 = true;
      }
      else {
        if (((person->counter & 0xf) == 0) &&
           (found = missing_wood(site,(uint *)0x0,(int *)0x0,(int *)0x0,(byte *)0x0), found < 1))
        {
          bVar5 = true;
        }
        if ((person->counter & 1) == 0) {
          uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
          uVar12 = (int)uVar8 >> 0x1f;
          if ((0x6f < (int)((uVar8 ^ uVar12) - uVar12)) ||
             (uVar8 = (int)(short)person->goal_y - (int)(short)person->y,
             uVar12 = (int)uVar8 >> 0x1f, bVar6 = true, 0x6f < (int)((uVar8 ^ uVar12) - uVar12))) {
            bVar6 = false;
          }
          if (bVar6) {
            person->substate = 5;
            person->flags2 = person->flags2 | 0x40000000;
          }
        }
      }
      if (bVar5) {
        wood = (T_object *)0x0;
        if (((order->object != 0) &&
            (candidate = object_by_id[order->object], (candidate->flags2 & 1) == 0)) &&
           (candidate->class != 0)) {
          wood = candidate;
        }
        if (wood != (T_object *)0x0) {
          wood->motion_mode = 1;
        }
        person->substate = 4;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    break;
  case 3:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      drop_carried_timber(person,'\0');
      set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
      site = (T_building *)0x0;
      if (((person->target != 0) &&
          (site_candidate = (T_building *)object_by_id[person->target], (site_candidate->flags2 & 1) == 0)) &&
         (site_candidate->class != 0)) {
        site = site_candidate;
      }
      if (site != (T_building *)0x0) {
        point_beyond_door(site,point);
        set_planned_person_destination(person,point);
      }
    }
    if ((person->counter & 1) != 0) {
      return done;
    }
    uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar12 = (int)uVar8 >> 0x1f;
    if ((0x6f < (int)((uVar8 ^ uVar12) - uVar12)) ||
       (uVar8 = (int)(short)person->goal_y - (int)(short)person->y, uVar12 = (int)uVar8 >> 0x1f,
       bVar5 = true, 0x6f < (int)((uVar8 ^ uVar12) - uVar12))) {
      bVar5 = false;
    }
    if (!bVar5) {
      return done;
    }
LAB_004345e4:
    done = '\x01';
  }
  return done;
}
