#include "../original.h"

// 004c9bf0
/* Task 17: a vehicle fetches a person whose route is blocked */

void step_fetch_person_task(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  T_person *ppVar1;
  T_vehicle *pvVar2;
  ushort uVar3;
  byte bVar4;
  char cVar5;
  short sVar6;
  ushort uVar7;
  int iVar8;
  undefined4 in_ECX;
  uint uVar9;
  T_object *poVar10;
  char *pcVar11;
  T_vehicle *vehicle;
  T_object *poVar12;
  T_person *person;
  T_object *object;
  uint uVar13;
  struct __attribute__((packed)) { undefined4 local_e; undefined2 local_a; char local_8; char local_7; } frame_e;
  struct __attribute__((packed)) { char local_4; char local_3; } frame_4;

  object = (T_object *)0x0;
  task = tribe->tasks + param_2;
  uVar7 = (ushort)task->target;
  if (((uVar7 != 0) && (poVar10 = object_by_id[uVar7], (poVar10->flags2 & 1) == 0)) &&
     (poVar10->class != 0)) {
    object = poVar10;
  }
  if ((object == (T_object *)0x0) || ((task->flags & 2) != 0)) {
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  switch(task->phase) {
  case 0:
    break;
  default:
    return;
  case 2:
    goto sw_004c9c50_caseD_2;
  case 3:
    *(undefined1 *)((int)&task->elapsed + 2) = 3;
    *(undefined1 *)((int)&task->elapsed + 3) = 4;
    task->phase = 5;
    return;
  case 4:
    *(undefined1 *)((int)&task->elapsed + 2) = 1;
    *(undefined1 *)((int)&task->elapsed + 3) = 2;
    task->phase = 5;
    return;
  case 5:
    iVar8 = find_manned_vehicle(task);
    if (iVar8 == 2) {
      if (((*(char *)((int)&task->elapsed + 2) == '\x03') && (task->field_0x22 == '\x01')) &&
         (iVar8 = count_vehicles(tribe,1), iVar8 != 0)) {
        task->phase = 4;
        PART(frame_e.local_e,0,2) = CONCAT11((char)(tribe->start_y >> 8),(char)(tribe->start_x >> 8)) & 0xfefe;
        *(ushort *)&task->scratch = (ushort)frame_e.local_e;
        *(undefined2 *)&task->selected = 2000;
        *(undefined2 *)((int)&task->selected + 2) = 0;
        *(undefined2 *)((int)&task->remaining + 2) = 0x1e;
        *(undefined1 *)&task->elapsed = 4;
        *(sbyte *)((int)&task->elapsed + 1) = tribe->index;
        return;
      }
      object->flags4 = object->flags4 & 0xefffffff;
      task->phase = 0xb;
      return;
    }
    if (iVar8 != 0x10) {
      return;
    }
    if ((T_vehicle *)object_by_id[(ushort)task->remaining] == (T_vehicle *)0x0) {
      return;
    }
    assign_vehicle_to_task((T_vehicle *)object_by_id[(ushort)task->remaining],(char)param_2 + 1);
    *(short *)&task->field_0x16 = (short)task->remaining;
    *(undefined2 *)&task->field_0x1a = *(undefined2 *)((int)&task->scratch + 2);
    task->phase = 6;
    return;
  case 6:
    acquire_task_selection(tribe,(int)task,7);
    return;
  case 7:
    poVar10 = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar12 = object_by_id[*(ushort *)&task->field_0x16], (poVar12->flags2 & 1) == 0)) &&
       (poVar12->class != 0)) {
      poVar10 = poVar12;
    }
    if (poVar10 == (T_object *)0x0) {
      frame_e.local_e = CONCAT31(((B3 *)((uint8_t *)&(frame_e.local_e) + 1))->v,(char)(tribe->start_x >> 8)) & 0xfffffffe;
      frame_e.local_e = CONCAT22(PART(frame_e.local_e,2,2),CONCAT11((char)(tribe->start_y >> 8),(undefined1)frame_e.local_e)) &
                0xfffffeff;
      poVar10 = (T_object *)select_computer_person(tribe,0xffffffff,0xffffffff,0xffffffff,1,frame_e.local_e,0)
      ;
    }
    else {
      poVar12 = (T_object *)0x0;
      if (((*(ushort *)&poVar10->field_0x7a == 0) ||
          (poVar10 = object_by_id[*(ushort *)&poVar10->field_0x7a], (poVar10->flags2 & 1) != 0)) ||
         (poVar10->class == 0)) goto LAB_004c9e83;
    }
    poVar12 = poVar10;
LAB_004c9e83:
    if (poVar12 == (T_object *)0x0) {
      object->flags4 = object->flags4 & 0xefffffff;
      task->phase = 0xb;
      return;
    }
    *(ushort *)&task->field_0x18 = poVar12->id;
    if ((poVar12->flags2 & 0x100000) == 0) {
      poVar12->field_0x7d = poVar12->state;
      empty_unit_function(poVar12);
      poVar12->state = 0xe;
      init_object_state(poVar12);
    }
    task->phase = 8;
    tribe->command_delay = 0x14;
    return;
  case 8:
    set_task_phase(tribe,task,9);
    return;
  case 9:
    person = (T_person *)0x0;
    if (((*(ushort *)&task->field_0x18 != 0) &&
        (ppVar1 = (T_person *)object_by_id[*(ushort *)&task->field_0x18], (ppVar1->flags2 & 1) == 0))
       && (ppVar1->class != 0)) {
      person = ppVar1;
    }
    if (person == (T_person *)0x0) {
      object->flags4 = object->flags4 & 0xefffffff;
      task->phase = 0xb;
    }
    else {
      if ((person->vehicle == 0) || (*(ushort *)&task->field_0x16 != person->vehicle)) {
        stage_order(tribe,0x16,
                    CONCAT22((short)((uint)in_ECX >> 0x10),*(undefined2 *)&task->field_0x16),
                    *(ushort *)&task->field_0x1a);
      }
      uVar7 = *(ushort *)&task->field_0x10;
      if (*(char *)((int)&task->elapsed + 2) == '\x01') {
        frame_e.local_a = uVar7 & 0xfefe;
        PART(frame_e.local_e,2,1) = (char)*(undefined2 *)&task->field_0x1a;
        PART(frame_e.local_e,3,1) = (char)((ushort)*(undefined2 *)&task->field_0x1a >> 8);
        frame_e.local_e = CONCAT13(PART(frame_e.local_e,3,1),CONCAT12(PART(frame_e.local_e,2,1),(ushort)frame_e.local_e)) & 0xfefeffff;
        frame_4.local_4 = PART(frame_e.local_e,2,1) + '\x01';
        frame_4.local_3 = PART(frame_e.local_e,3,1) + '\x01';
        frame_e.local_8 = (char)frame_e.local_a + '\x01';
        frame_e.local_7 = PART(frame_e.local_a,1,1) + '\x01';
        sVar6 = build_corrected_route(person,(uint *)&frame_4.local_4,(uint *)&frame_e.local_8,0);
        iVar8 = (int)sVar6;
        if (iVar8 == 0) {
          release_selected_to_idle(tribe);
          release_selection(tribe,(int)task);
          task->phase = 0xb;
          return;
        }
        if ((game_state.routes[iVar8].flags & 1) == 0) {
          release_selected_to_idle(tribe);
          release_selection(tribe,(int)task);
          task->phase = 0xb;
          return;
        }
        uVar9 = (uint)game_state.routes[iVar8].point_count;
        uVar13 = uVar9 - 1;
        if (-1 < (int)uVar13) {
          pcVar11 = (char *)(iVar8 * 0x6d + 0x955c37 + uVar13 * 4);
          do {
            if (*pcVar11 != '\0') {
              if (uVar9 - uVar13 == 1) {
                task->field_0x10 = game_state.routes[iVar8].points[uVar13].x;
                bVar4 = game_state.routes[iVar8].points[uVar13].y;
              }
              else {
                task->field_0x10 = game_state.routes[iVar8].points[uVar13 + 1].x;
                bVar4 = game_state.routes[iVar8].points[uVar13 + 1].y;
              }
              uVar9 = uVar9 - uVar13 & 0xffffff00;
              task->field_0x11 = bVar4;
              break;
            }
            pcVar11 = pcVar11 + -4;
            uVar13 = uVar13 - 1;
          } while (uVar13 < 0x80000000);
        }
        iVar8 = find_water_near(CONCAT22((short)(uVar9 >> 0x10),*(undefined2 *)&task->field_0x10),
                                &frame_e.local_e,2);
        if (iVar8 != 0) {
          stage_order(tribe,3,0,(ushort)frame_e.local_e);
        }
        uVar7 = *(ushort *)&task->field_0x10;
      }
      stage_order(tribe,3,0,uVar7);
    }
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 10;
    return;
  case 10:
    poVar10 = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x18 != 0) &&
        (poVar12 = object_by_id[*(ushort *)&task->field_0x18], (poVar12->flags2 & 1) == 0)) &&
       (poVar12->class != 0)) {
      poVar10 = poVar12;
    }
    if (poVar10 == (T_object *)0x0) {
      task->phase = 0xb;
      return;
    }
    vehicle = (T_vehicle *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (pvVar2 = (T_vehicle *)object_by_id[*(ushort *)&task->field_0x16], (pvVar2->flags2 & 1) == 0))
       && (pvVar2->class != 0)) {
      vehicle = pvVar2;
    }
    if (vehicle == (T_vehicle *)0x0) {
      task->phase = 0xb;
      return;
    }
    vehicle->field_0xa3 = 0xff;
    if ((person_state_types[poVar10->state].flags & 8) == 0) {
      return;
    }
    cVar5 = vehicle_boardable((T_object *)vehicle);
    if (cVar5 == '\0') {
      return;
    }
    task->phase = 0xb;
    assign_vehicle_to_task(vehicle,0);
    cancel_obstacle_steering(object);
    if ((object->flags2 & 0x100000) != 0) {
      return;
    }
    object->field_0x7d = object->state;
    if (((byte)game_state.game_flags & 2) == 0) {
      bVar4 = object->model;
    }
    else {
      bVar4 = object->model;
      if (bVar4 == 7) {
        bVar4 = 0x27;
        goto LAB_004ca1d1;
      }
    }
    bVar4 = person_types[bVar4].default_state;
LAB_004ca1d1:
    empty_unit_function(object);
    object->state = bVar4;
    init_object_state(object);
    return;
  case 0xb:
    free_task_vehicles(tribe,param_2 + 1);
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  task->phase = 2;
sw_004c9c50_caseD_2:
  PART(frame_e.local_e,0,2) = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  *(ushort *)&task->field_0x10 = (ushort)frame_e.local_e;
  uVar7 = CONCAT11((char)(object->goal_y >> 8),(char)(object->goal_x >> 8));
  PART(frame_e.local_e,0,2) = uVar7 & 0xfefe;
  uVar3 = (ushort)frame_e.local_e;
  frame_e.local_e = CONCAT22(PART(frame_e.local_e,2,2),uVar7) & 0xfffffefe;
  *(ushort *)&task->field_0x12 = uVar3;
  cVar5 = test_straight_line(object,*(undefined2 *)&task->field_0x10,frame_e.local_e);
  if (cVar5 == '\0') {
    task->field_0x22 = 0;
  }
  else if (cVar5 == '\x04') {
    task->field_0x22 = 1;
  }
  else {
    task->field_0x22 = 2;
  }
  bVar4 = task->field_0x22;
  if (bVar4 != 0) {
    if ((bVar4 == 0) || (2 < bVar4)) goto LAB_004ca27a;
    iVar8 = count_vehicles(tribe,3);
    if (iVar8 != 0) {
      task->phase = 3;
      goto LAB_004ca27a;
    }
    iVar8 = count_vehicles(tribe,1);
    if (iVar8 != 0) {
      task->phase = 4;
      goto LAB_004ca27a;
    }
  }
  object->flags4 = object->flags4 & 0xefffffff;
  task->phase = 0xb;
LAB_004ca27a:
  PART(frame_e.local_e,0,2) = CONCAT11((char)(tribe->start_y >> 8),(char)(tribe->start_x >> 8)) & 0xfefe;
  *(ushort *)&task->scratch = (ushort)frame_e.local_e;
  *(undefined2 *)&task->selected = 2000;
  *(undefined2 *)((int)&task->selected + 2) = 0;
  *(undefined2 *)((int)&task->remaining + 2) = 0x3c;
  *(undefined1 *)&task->elapsed = 4;
  *(sbyte *)((int)&task->elapsed + 1) = tribe->index;
  return;
}
