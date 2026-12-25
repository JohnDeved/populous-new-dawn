#include "../original.h"

// 004ca320
/* Task 18: bring back an empty vehicle */

void step_fetch_vehicle_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  ushort uVar1;
  uint uVar2;
  T_object *poVar3;
  T_vehicle *vehicle;
  T_person *ppVar4;
  bool bVar5;
  byte bVar6;
  byte bVar7;
  char cVar8;
  undefined2 uVar9;
  int iVar10;
  int iVar11;
  undefined2 extraout_var;
  undefined2 extraout_var_00;
  undefined2 extraout_var_01;
  T_object *poVar12;
  T_person *person;
  struct __attribute__((packed)) { ushort local_1a; ushort uStack_18; byte local_16; byte bStack_15; ushort uStack_14; byte local_12; byte bStack_11; undefined4 local_10; T_object * local_c; ushort local_8; ushort uStack_6; undefined2 uStack_4; char tail[2]; } frame_1a;

  task = param_1->tasks + param_2;
  uVar2 = param_1->tasks[param_2].target;
  if (uVar2 == 0) {
    poVar12 = (T_object *)CONCAT22(frame_1a.uStack_6,frame_1a.local_8);
  }
  else {
    poVar12 = (T_object *)0x0;
    if ((((short)uVar2 != 0) && (poVar3 = object_by_id[uVar2 & 0xffff], (poVar3->flags2 & 1) == 0))
       && (poVar3->class != 0)) {
      poVar12 = poVar3;
    }
    if (poVar12 == (T_object *)0x0) {
      end_selection(param_1,(int)task);
      free_task(task);
      return;
    }
  }
  if ((task->flags & 2) != 0) {
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  switch(task->phase) {
  case 0:
    task->phase = 3;
  case 3:
    *(undefined2 *)&task->field_0x18 = 0;
    *(undefined2 *)&task->field_0x16 = 0;
    iVar11 = find_vehicle_to_fetch(param_1);
    if (iVar11 == 0) {
      task->phase = 10;
      return;
    }
    *(uint *)(iVar11 + 0x92) = *(uint *)(iVar11 + 0x92) & 0xfffffdff;
    task->target = (uint)*(ushort *)(iVar11 + 0x24);
    PART(frame_1a.local_10,0,2) = CONCAT11((char)(param_1->start_y >> 8),(char)(param_1->start_x >> 8)) & 0xfefe;
    *(ushort *)&task->scratch = (ushort)frame_1a.local_10;
    *(undefined2 *)&task->selected = 2000;
    *(undefined2 *)((int)&task->selected + 2) = 0;
    *(undefined2 *)((int)&task->remaining + 2) = 0x1e;
    *(undefined1 *)&task->elapsed = 4;
    *(sbyte *)((int)&task->elapsed + 1) = param_1->index;
    *(undefined1 *)((int)&task->elapsed + 2) = 0xff;
    task->phase = 4;
    break;
  default:
    break;
  case 2:
    frame_1a.local_c = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x18 != 0) &&
        (poVar3 = object_by_id[*(ushort *)&task->field_0x18], (poVar3->flags2 & 1) == 0)) &&
       (poVar3->class != 0)) {
      frame_1a.local_c = poVar3;
    }
    if (frame_1a.local_c == (T_object *)0x0) {
      end_selection(param_1,(int)task);
      task->phase = 3;
      return;
    }
    PART(frame_1a.local_10,0,2) = CONCAT11((char)(frame_1a.local_c->y >> 8),(char)(frame_1a.local_c->x >> 8)) & 0xfefe;
    *(ushort *)&task->field_0x10 = (ushort)frame_1a.local_10;
    bVar6 = (byte)(poVar12->x >> 8);
    frame_1a.local_16 = bVar6 & 0xfe;
    frame_1a.local_10 = 0;
    bVar7 = (byte)(poVar12->y >> 8);
    frame_1a.bStack_15 = bVar7 & 0xfe;
    frame_1a.uStack_14 = CONCAT11(bVar7,bVar6) & 0xfefe;
    iVar11 = 8;
    do {
      uVar9 = spiral_cell(CONCAT22(frame_1a.uStack_14,CONCAT11(frame_1a.bStack_15,frame_1a.local_16)),iVar11,0);
      (*(uint32_t *)&frame_1a.local_1a) = CONCAT22(uVar9,frame_1a.local_1a);
      frame_1a.local_12 = (byte)uVar9;
      frame_1a.bStack_11 = (byte)((ushort)uVar9 >> 8);
      frame_1a.local_12 = frame_1a.local_12 & 0xfe;
      frame_1a.bStack_11 = frame_1a.bStack_11 & 0xfe;
      frame_1a.local_8 = (frame_1a.local_12 + 1) * 0x100;
      frame_1a.uStack_6 = (frame_1a.bStack_11 + 1) * 0x100;
      iVar10 = calc_point_height(frame_1a.local_8,frame_1a.uStack_6);
      frame_1a.uStack_4 = (undefined2)iVar10;
      cVar8 = standing_collision(&frame_1a.local_8,'\0');
      if (cVar8 == '\0') {
        frame_1a.uStack_14 = frame_1a.uStack_18;
        break;
      }
      frame_1a.local_10 = frame_1a.local_10 + 1;
      iVar11 = iVar11 + 1;
    } while ((int)frame_1a.local_10 < 0x10);
    *(ushort *)&task->field_0x12 = frame_1a.uStack_14;
    cVar8 = test_straight_line(frame_1a.local_c,CONCAT22(extraout_var,*(undefined2 *)&task->field_0x10),
                               CONCAT13(frame_1a.bStack_11,CONCAT12(frame_1a.local_12,frame_1a.uStack_14)));
    if (cVar8 == '\0') {
      *(undefined2 *)&task->field_0x16 = 0;
      task->phase = 7;
      return;
    }
    if (*(short *)&task->field_0x16 != 0) {
      task->phase = 7;
      return;
    }
    end_selection(param_1,(int)task);
    task->phase = 3;
    *(uint *)&poVar12->field_0x92 =
         *(uint *)&poVar12->field_0x92 | 1 << (param_1->index + 10U & 0x1f);
    return;
  case 4:
    iVar11 = find_manned_vehicle(task);
    if (iVar11 == 2) {
      *(undefined2 *)&task->field_0x16 = 0;
      task->phase = 10;
      return;
    }
    if (iVar11 == 0x10) {
      vehicle = (T_vehicle *)object_by_id[(ushort)task->remaining];
      if (vehicle != (T_vehicle *)0x0) {
        assign_person_to_task(object_by_id[vehicle->seats[0]],param_2 + 1);
        assign_vehicle_to_task(vehicle,(byte)(param_2 + 1));
      }
      *(short *)&task->field_0x16 = (short)task->remaining;
      *(undefined2 *)&task->field_0x1a = *(undefined2 *)((int)&task->scratch + 2);
      task->phase = 5;
      return;
    }
    return;
  case 5:
    acquire_task_selection(param_1,(int)task,6);
    return;
  case 6:
    frame_1a.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_1a.local_10) + 1))->v,(char)(param_1->start_x >> 8)) & 0xfffffffe;
    frame_1a.local_10 = CONCAT22(PART(frame_1a.local_10,2,2),CONCAT11((char)(param_1->start_y >> 8),(byte)frame_1a.local_10)) &
               0xfffffeff;
    poVar12 = (T_object *)
              select_computer_person(param_1,0xffffffff,0xffffffff,0xffffffff,1,frame_1a.local_10,0);
    if (poVar12 == (T_object *)0x0) {
      task->phase = 10;
      return;
    }
    *(ushort *)&task->field_0x18 = poVar12->id;
    if ((poVar12->flags2 & 0x100000) == 0) {
      poVar12->field_0x7d = poVar12->state;
      empty_unit_function(poVar12);
      poVar12->state = 0xe;
      init_object_state(poVar12);
    }
    task->phase = 2;
    param_1->command_delay = 0x14;
    return;
  case 7:
    set_task_phase(param_1,task,8);
    return;
  case 8:
    if (*(ushort *)&task->field_0x16 != 0) {
      stage_order(param_1,0x16,(uint)*(ushort *)&task->field_0x16,*(ushort *)&task->field_0x1a);
    }
    frame_1a.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_1a.local_10) + 1))->v,(char)(poVar12->x >> 8)) & 0xfffffffe;
    frame_1a.local_10 = CONCAT22(PART(frame_1a.local_10,2,2),CONCAT11((char)(poVar12->y >> 8),(byte)frame_1a.local_10)) &
               0xfffffeff;
    iVar11 = find_water_near(frame_1a.local_10,&frame_1a.local_1a,2);
    uVar9 = extraout_var_00;
    if (iVar11 != 0) {
      stage_order(param_1,3,0,frame_1a.local_1a);
      uVar9 = extraout_var_01;
    }
    frame_1a.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_1a.local_10) + 1))->v,(char)(poVar12->x >> 8)) & 0xfffffffe;
    frame_1a.local_10 = CONCAT22(PART(frame_1a.local_10,2,2),CONCAT11((char)(poVar12->y >> 8),(byte)frame_1a.local_10)) &
               0xfffffeff;
    stage_order(param_1,0x16,CONCAT22(uVar9,poVar12->id),(ushort)frame_1a.local_10);
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    task->phase = 9;
    *(undefined2 *)&task->field_0x1c = 0;
    return;
  case 9:
    person = (T_person *)0x0;
    if (((*(ushort *)&task->field_0x18 != 0) &&
        (ppVar4 = (T_person *)object_by_id[*(ushort *)&task->field_0x18], (ppVar4->flags2 & 1) == 0))
       && (ppVar4->class != 0)) {
      person = ppVar4;
    }
    if (person == (T_person *)0x0) {
      free_task_vehicles(param_1,param_2 + 1);
      poVar12 = (T_object *)0x0;
      task->phase = 3;
      uVar1 = (ushort)task->target;
      if (((uVar1 != 0) && (poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar12 = poVar3;
      }
      if (poVar12 == (T_object *)0x0) {
        return;
      }
      *(uint *)&poVar12->field_0x92 =
           *(uint *)&poVar12->field_0x92 | 1 << (param_1->index + 10U & 0x1f);
      return;
    }
    iVar11 = count_active_tasks(param_1);
    *(short *)&task->field_0x1c = *(short *)&task->field_0x1c + (short)iVar11;
    if (600 < *(ushort *)&task->field_0x1c) {
      bVar5 = false;
      if (((person->vehicle != 0) && (object_by_id[person->vehicle] != (T_object *)0x0)) &&
         (person->id == *(ushort *)&object_by_id[person->vehicle]->field_0x7a)) {
        bVar5 = true;
      }
      if (!bVar5) {
        clear_person_orders(person);
        cancel_obstacle_steering((T_object *)person);
        if ((person->flags2 & 0x100000) == 0) {
          person->previous_state = person->state;
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar6 = person->model;
LAB_004ca854:
            frame_1a.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_1a.local_10) + 1))->v,person_types[bVar6].default_state);
          }
          else {
            bVar6 = person->model;
            if (bVar6 != 7) goto LAB_004ca854;
            frame_1a.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_1a.local_10) + 1))->v,0x27);
          }
          empty_unit_function(person);
          person->state = (byte)frame_1a.local_10;
          init_object_state((T_object *)person);
        }
        PART(frame_1a.local_10,0,2) = person->x;
        PART(frame_1a.local_10,2,2) = person->y;
        iVar11 = cell_at_point(&frame_1a.local_10);
        if ((*(byte *)(iVar11 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[*(ushort *)(iVar11 + 8) & 0x3ff],(short *)&frame_1a.local_10);
        }
        person->anchor_x = (ushort)frame_1a.local_10;
        person->anchor_y = PART(frame_1a.local_10,2,2);
        center_in_cell(&person->anchor_x);
        person->resting_slot = person->resting_slot & 0xf0;
        person->resting_slot = 0;
      }
      task->phase = 3;
      uVar1 = (ushort)task->target;
      poVar12 = (T_object *)0x0;
      if (((uVar1 != 0) && (poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar12 = poVar3;
      }
      if (poVar12 != (T_object *)0x0) {
        *(uint *)&poVar12->field_0x92 =
             *(uint *)&poVar12->field_0x92 | 1 << (param_1->index + 10U & 0x1f);
      }
    }
    if ((person_state_types[person->state].flags & 8) != 0) {
      free_task_vehicles(param_1,param_2 + 1);
      poVar12 = (T_object *)0x0;
      task->phase = 3;
      uVar1 = (ushort)task->target;
      if (((uVar1 != 0) && (poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar12 = poVar3;
      }
      if (poVar12 != (T_object *)0x0) {
        *(uint *)&poVar12->field_0x92 =
             *(uint *)&poVar12->field_0x92 | 1 << (param_1->index + 10U & 0x1f);
        return;
      }
    }
    break;
  case 10:
    free_task_vehicles(param_1,param_2 + 1U);
    free_task_people(param_1,param_2 + 1U);
    clear_vehicle_fetch_marks(param_1);
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  return;
}
