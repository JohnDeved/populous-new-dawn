#include "../original.h"

// 00434610
/* WARNING: Removing unreachable block (ram,0x00434c22) */
/* WARNING: Removing unreachable block (ram,0x00434f00) */
/* WARNING: Removing unreachable block (ram,0x00434f0a) */
/* WARNING: Removing unreachable block (ram,0x00434c2c) */
/* Order 8: go to a building and enter it */

undefined1 step_enter_building_order(T_person *person)

{
  byte *pbVar1;
  ushort *puVar2;
  T_object *poVar3;
  bool bVar4;
  bool bVar5;
  bool bVar6;
  byte bVar7;
  byte bVar8;
  ushort uVar9;
  short sVar10;
  int iVar11;
  T_building *pbVar12;
  T_object *poVar13;
  T_person *ppVar14;
  uint uVar15;
  uint uVar16;
  T_person *ppVar17;
  T_building *building;
  bool bVar18;
  undefined1 local_5;
  undefined4 local_4;

  poVar13 = (T_object *)0x0;
  local_5 = 0;
  bVar4 = false;
  bVar6 = false;
  person->assignment = person->assignment & 0xfff7;
  if (person->substate == 0) {
    uVar9 = person->target;
    uVar16 = (uint)(short)uVar9;
    if ((person->flags4 & 0x800) != 0) {
      if (((uVar9 != 0) && (poVar3 = object_by_id[uVar9], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar13 = poVar3;
      }
      if ((poVar13 != (T_object *)0x0) && ((unit_type_array_building[poVar13->model].flags & 1) == 0))
      {
        uVar16 = 0;
      }
    }
    if ((((person->flags2 & 0x800000) != 0) &&
        (poVar13 = building_at_person((T_object *)person,'\0'), poVar13 != (T_object *)0x0)) &&
       ((uint)poVar13->id == (int)(short)person->target)) {
      uVar16 = 0;
    }
    if (uVar16 != 0) {
      poVar13 = (T_object *)0x0;
      if ((((short)uVar16 != 0) &&
          (poVar3 = object_by_id[uVar16 & 0xffff], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar13 = poVar3;
      }
      if (((poVar13 != (T_object *)0x0) &&
          ((unit_type_array_building[poVar13->model].flags & 0x40) != 0)) &&
         ((order_types[6].people & 1 << (person->model & 0x1f)) == 0)) {
        uVar16 = 0;
      }
    }
  }
  else {
    uVar16 = (uint)person->work_target;
  }
  building = (T_building *)0x0;
  if ((((short)uVar16 != 0) &&
      (pbVar12 = (T_building *)object_by_id[uVar16 & 0xffff], (pbVar12->flags2 & 1) == 0)) &&
     (pbVar12->class != 0)) {
    building = pbVar12;
  }
  if ((building == (T_building *)0x0) || (uVar9 = building->building_flags, (uVar9 & 8) == 0)) {
LAB_0043511f:
    local_5 = 1;
  }
  else {
    bVar8 = building->model;
    bVar18 = (unit_type_array_building[bVar8].flags & 0x800) == 0;
    if ((uVar9 & 0x2000) != 0) {
      bVar4 = true;
      building->building_flags = uVar9 & 0xdfff;
      iVar11 = building_queue_person(building,(uint)building->queue_from);
      if (iVar11 != 0) {
        *(undefined1 *)(iVar11 + 0xa9) = 2;
      }
    }
    if (person->substate == 0) {
      person->work_target = person->target;
      bVar5 = false;
      person->timer = 0x100;
      person->substate = 1;
      if ((unit_type_array_building[bVar8].flags & 1) != 0) {
        pbVar1 = (byte *)((int)&person->assignment + 1);
        *pbVar1 = *pbVar1 | 8;
      }
      if ((person->flags3 & 0x20) == 0) {
        if (!bVar18) {
          bVar4 = true;
        }
        pbVar12 = (T_building *)building_at_person((T_object *)person,'\0');
        if ((pbVar12 == building) &&
           ((bVar18 ||
            (((building->queue_head == 0 &&
              ((int)building->inside < (int)(uint)unit_type_array_building[building->model].slots))
             && ((int)building->entering <
                 (int)(uint)unit_type_array_building[building->model].slots)))))) {
          bVar5 = true;
        }
        if (bVar5) {
          person->substate = 4;
        }
        else {
          building_outside_point(building,(short *)&local_4);
          set_planned_person_destination(person,&local_4);
          start_walking(person);
        }
      }
      else {
        bVar7 = 0;
        bVar5 = false;
        ppVar14 = (T_person *)0x0;
        person->order_phase = 0;
        person->substate = 3;
        if (((building->queue_head != 0) &&
            (ppVar17 = (T_person *)object_by_id[building->queue_head], (ppVar17->flags2 & 1) == 0)) &&
           (ppVar17->class != 0)) {
          ppVar14 = ppVar17;
        }
        while (ppVar14 != (T_person *)0x0) {
          if (ppVar14 == person) {
            bVar5 = true;
            break;
          }
          puVar2 = &ppVar14->reservation_next;
          bVar7 = bVar7 + 1;
          ppVar14 = (T_person *)0x0;
          if (((*puVar2 != 0) &&
              (ppVar17 = (T_person *)object_by_id[*puVar2], (ppVar17->flags2 & 1) == 0)) &&
             (ppVar17->class != 0)) {
            ppVar14 = ppVar17;
          }
        }
        if (bVar5) {
          person->order_phase = bVar7;
          uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
          uVar15 = (int)uVar16 >> 0x1f;
          if ((0xb < (int)((uVar16 ^ uVar15) - uVar15)) ||
             (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
             uVar15 = (int)uVar16 >> 0x1f, bVar5 = true, 0xb < (int)((uVar16 ^ uVar15) - uVar15))) {
            bVar5 = false;
          }
          if (bVar5) {
            stop_person_movement(person);
          }
        }
        else {
          person->order_aux = 1;
        }
        building_queue_point(building,(int)(char)person->order_phase,&local_4);
        set_planned_person_destination(person,&local_4);
      }
    }
    bVar7 = person->substate;
    switch(bVar7) {
    case 1:
      *(byte *)&person->assignment = (byte)person->assignment | 8;
      if ((bVar4) && (iVar11 = building_queue_person(building,-1), iVar11 != 0)) {
        building_queue_point(building,(int)*(char *)(iVar11 + 0xaa),&local_4);
        set_planned_person_destination(person,&local_4);
      }
      if ((person->counter & 1) == 0) {
        bVar4 = true;
        if ((((!bVar18) &&
             (uVar16 = (int)(short)person->goal_x - (int)(short)person->x,
             uVar15 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar15) - uVar15) < 0x538)) &&
            (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
            uVar15 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar15) - uVar15) < 0x538)) &&
           (((building->queue_head != 0 ||
             ((int)(uint)unit_type_array_building[building->model].slots <= (int)building->inside))
            || ((int)(uint)unit_type_array_building[building->model].slots <=
                (int)building->entering)))) {
          person->substate = 2;
          bVar4 = false;
        }
        if (bVar4) {
          uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
          uVar15 = (int)uVar16 >> 0x1f;
          if ((0x6f < (int)((uVar16 ^ uVar15) - uVar15)) ||
             (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
             uVar15 = (int)uVar16 >> 0x1f, bVar4 = true, 0x6f < (int)((uVar16 ^ uVar15) - uVar15)))
          {
            bVar4 = false;
          }
          if (bVar4) {
            person->substate = 4;
            drop_carried_timber(person,'\0');
          }
        }
      }
      break;
    case 2:
      person->substate = bVar7 + 1;
      person->order_aux = 0;
      person->order_phase = 0;
      iVar11 = building_queue_person(building,-1);
      if (iVar11 != 0) {
        person->order_phase = *(char *)(iVar11 + 0xaa) + 1;
      }
      append_building_queue(person,building);
      building_queue_point(building,(int)(char)person->order_phase,&local_4);
      set_planned_person_destination(person,&local_4);
      start_walking(person);
    case 3:
      bVar4 = false;
      person->flags2 = person->flags2 | 0x200000;
      if (((((int)building->inside < (int)(uint)unit_type_array_building[bVar8].slots) &&
           (building->entry_delay == 0)) && ((uint)person->id == (int)(short)building->queue_head))
         && (person->speed == 0)) {
        bVar4 = true;
      }
      if (bVar4) {
        person->substate = 6;
        building->entry_delay = 0x10;
      }
      else {
        if ((person->order_aux != 0) &&
           (bVar8 = person->order_aux - 1, person->order_aux = bVar8, bVar8 == 0)) {
          poVar13 = (T_object *)0x0;
          if ((person->reservation_next != 0) &&
             ((poVar3 = object_by_id[person->reservation_next], (poVar3->flags2 & 1) == 0 &&
              (poVar3->class != 0)))) {
            poVar13 = poVar3;
          }
          if (poVar13 != (T_object *)0x0) {
            poVar13->field_0xa9 = 2;
          }
          person->order_phase = 0;
          iVar11 = building_queue_predecessor(person,building);
          if (iVar11 != 0) {
            person->order_phase = *(char *)(iVar11 + 0xaa) + 1;
          }
          building_queue_point(building,(int)(char)person->order_phase,&local_4);
          set_planned_person_destination(person,&local_4);
          start_walking(person);
        }
        uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar15 = (int)uVar16 >> 0x1f;
        if (((int)((uVar16 ^ uVar15) - uVar15) < 0xc) &&
           (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar15 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar15) - uVar15) < 0xc)) {
          bVar4 = true;
        }
        else {
          bVar4 = false;
        }
        if (bVar4) {
          if (person->speed != 0) {
            stop_person_movement(person);
            if (person->order_phase == 0) {
              building_inside_point(building,(short *)&local_4);
            }
            else {
              building_queue_point(building,(char)person->order_phase + -1);
            }
            uVar16 = (uint)(ushort)((short)local_4 - person->x);
            uVar15 = (uint)(ushort)(PART(local_4,2,2) - person->y);
            if (0x7fff < uVar16) {
              uVar16 = uVar16 - 0x10000;
            }
            if (0x7fff < uVar15) {
              uVar15 = uVar15 - 0x10000;
            }
            uVar9 = calc_angle(uVar16,-uVar15);
            uVar9 = uVar9 & 0x7ff;
            if ((person->flags2 & 0x80) != 0) {
              person->turn_x = uVar9;
            }
            person->heading = uVar9;
            if ((person->flags2 & 0x8000) == 0) {
              person->angle = uVar9;
            }
            else {
              person->angle = uVar9 + 0x400 & 0x7ff;
            }
            release_route((T_object *)person);
            person->turn_x = uVar9;
            uVar16 = person->flags2;
            person->flags2 = uVar16 | 0x80;
            person->flags2 = uVar16 | 0x1080;
          }
          if (((((person->counter & 0xf) == 0) && (person->order_aux == 0)) &&
              (person->model == unit_type_array_building[building->model].product)) &&
             (person->reservation_next != 0)) {
            ppVar14 = (T_person *)object_by_id[person->reservation_next];
            ppVar17 = (T_person *)0x0;
            if (((ppVar14->flags2 & 1) == 0) && (ppVar14->class != 0)) {
              ppVar17 = ppVar14;
            }
            if ((ppVar17 != (T_person *)0x0) &&
               (ppVar17->model != unit_type_array_building[building->model].product)) {
              iVar11 = building_queue_predecessor(person,building);
              if (iVar11 == 0) {
                building->queue_head = person->reservation_next;
              }
              else {
                *(ushort *)(iVar11 + 0x85) = person->reservation_next;
              }
              person->reservation_next = ppVar17->reservation_next;
              ppVar17->reservation_next = person->id;
              building_queue_point(building,(int)(char)ppVar17->order_phase,&local_4);
              set_planned_person_destination(person,&local_4);
              start_walking(person);
              building_queue_point(building,(int)(char)person->order_phase,&local_4);
              set_planned_person_destination(ppVar17,&local_4);
              start_walking(ppVar17);
              person->order_aux = 1;
              ppVar17->order_aux = 1;
            }
          }
        }
        else if (person->speed == 0) {
          start_walking(person);
          person->timer = 0x100;
        }
        else {
          sVar10 = person->timer + -1;
          person->timer = sVar10;
          if (sVar10 < 1) {
            person->substate = 0;
          }
        }
        if ((person->flags2 & 0x2004) != 0) {
          person->substate = 2;
        }
      }
      if (person->substate != 3) {
        prune_building_queue(building);
      }
      break;
    case 4:
    case 5:
      if ((int)building->inside < (int)(uint)unit_type_array_building[bVar8].slots) {
        if (bVar7 == 4) {
          person->substate = 5;
          start_walking(person);
          building_inside_point(building,(short *)&local_4);
          uVar16 = (uint)(ushort)((short)local_4 - person->x);
          uVar15 = (uint)(ushort)(PART(local_4,2,2) - person->y);
          if (0x7fff < uVar16) {
            uVar16 = uVar16 - 0x10000;
          }
          if (0x7fff < uVar15) {
            uVar15 = uVar15 - 0x10000;
          }
          uVar9 = calc_angle(uVar16,-uVar15);
          uVar9 = uVar9 & 0x7ff;
          if ((person->flags2 & 0x80) != 0) {
            person->turn_x = uVar9;
          }
          person->heading = uVar9;
          if ((person->flags2 & 0x8000) != 0) {
            uVar9 = uVar9 + 0x400 & 0x7ff;
          }
          person->angle = uVar9;
          uVar16 = person->flags4 & 0xfffefff8;
          person->flags4 = uVar16;
          person->flags4 = uVar16 | 2;
          set_direct_person_destination(person,&local_4);
          if ((int)building->entering < (int)(uint)unit_type_array_building[bVar8].slots) {
            if ((building->flags3 & 0x40) == 0) {
              building->entry_timer = 0x10;
              if (building->entering < 0x78) {
                building->entering = building->entering + 1;
              }
              if ((int)(uint)unit_type_array_building[building->model].slots <
                  (int)building->entering) {
                building->flags3 = building->flags3 | 0x40;
              }
            }
          }
          else {
            bVar6 = true;
          }
        }
        if (!bVar6) {
          if ((person->counter & 1) == 0) {
            uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
            uVar15 = (int)uVar16 >> 0x1f;
            if ((0x6f < (int)((uVar16 ^ uVar15) - uVar15)) ||
               (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
               uVar15 = (int)uVar16 >> 0x1f, bVar4 = true, 0x6f < (int)((uVar16 ^ uVar15) - uVar15))
               ) {
              bVar4 = false;
            }
            if (bVar4) {
              enter_building(person,building);
              uVar16 = unit_type_array_building[bVar8].flags & 0x40;
              if ((uVar16 == 0) && ((unit_type_array_building[bVar8].flags & 1) == 0)) {
                local_5 = 1;
                person->selection_flags = person->selection_flags & 0xfe;
              }
              else if (uVar16 == 0) {
                person->substate = 0xc;
              }
              else {
                person->substate = 10;
              }
            }
          }
          goto LAB_00434d6b;
        }
      }
      else {
        bVar6 = true;
LAB_00434d6b:
        if (!bVar6) {
          return local_5;
        }
      }
      if (!bVar18) {
        person->substate = 8;
        return local_5;
      }
      goto LAB_0043511f;
    case 6:
      person->substate = bVar7 + 1;
      start_walking(person);
      building_outside_point(building,(short *)&local_4);
      set_planned_person_destination(person,&local_4);
    case 7:
      if ((person->counter & 1) == 0) {
        uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar15 = (int)uVar16 >> 0x1f;
        if (((int)((uVar16 ^ uVar15) - uVar15) < 0x70) &&
           (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar15 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar15) - uVar15) < 0x70)) {
          bVar4 = true;
        }
        else {
          bVar4 = false;
        }
        if (bVar4) {
          person->substate = 4;
          drop_carried_timber(person,'\0');
        }
      }
      break;
    case 8:
      person->flags4 = person->flags4 & 0xfffefff8;
      person->substate = bVar7 + 1;
      start_walking(person);
      building_outside_point(building,(short *)&local_4);
      set_planned_person_destination(person,&local_4);
    case 9:
      if ((person->counter & 1) == 0) {
        uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar15 = (int)uVar16 >> 0x1f;
        if (((int)((uVar16 ^ uVar15) - uVar15) < 0x70) &&
           (uVar16 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar15 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar15) - uVar15) < 0x70)) {
          bVar4 = true;
        }
        else {
          bVar4 = false;
        }
        if (bVar4) {
          person->substate = 0;
        }
      }
      break;
    case 10:
      person->order_aux = 0;
      pbVar1 = (byte *)((int)&person->assignment + 1);
      *pbVar1 = *pbVar1 | 1;
      person->substate = bVar7 + 1;
    case 0xb:
      local_5 = step_workshop_worker(person);
      break;
    case 0xc:
      person->substate = bVar7 + 1;
      stop_person_movement(person);
    }
  }
  return local_5;
}
