#include "../original.h"

// 004c7370
/* Computer task: convert wild people */

void step_computer_convert(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  undefined2 uVar1;
  bool bVar2;
  undefined4 uVar3;
  ushort uVar4;
  T_person *person;
  int iVar5;
  int iVar6;
  uint uVar7;
  undefined2 extraout_var;
  byte bVar8;
  struct __attribute__((packed)) { undefined2 local_8; undefined2 local_6; undefined4 local_4; } frame_8;

  task = param_1->tasks + param_2;
  person = (T_person *)tribe_get_shaman(param_1);
  if ((person == (T_person *)0x0) || (iVar5 = person_task(person), iVar5 != 0)) {
    task->phase = 3;
  }
  switch(task->phase) {
  case 0:
    if (param_1->base_set == 0) {
      uVar4 = param_1->shaman_start_cell;
    }
    else {
      uVar4 = param_1->base_cell;
    }
    *(ushort *)&task->scratch = uVar4;
    if ((param_1->computer_flags & 0x40) == 0) {
      iVar5 = find_convert_area(param_1,task,0,game_state.computer_attributes[param_1->index][0]);
    }
    else {
      *(ushort *)&task->scratch = param_1->convert_cell;
      iVar5 = 1;
      param_1->computer_flags = param_1->computer_flags & 0xffffffbf;
    }
    if (iVar5 != 0) {
      task->phase = 2;
      *(undefined2 *)((int)&task->scratch + 2) = 0;
      *(undefined2 *)&task->selected = 0x168;
      *(undefined1 *)((int)&task->remaining + 2) = 0x14;
      return;
    }
    task->phase = 3;
    return;
  default:
    return;
  case 2:
    frame_8.local_8 = (undefined2)task->scratch;
    iVar5 = find_standable_cell(&frame_8.local_8);
    if (iVar5 == 0) {
      task->phase = 3;
      return;
    }
    *(undefined2 *)&task->scratch = frame_8.local_8;
    iVar5 = count_vehicles(param_1,3);
    iVar6 = count_vehicles(param_1,1);
    if (iVar5 + iVar6 != 0) {
      task->phase = 4;
      return;
    }
    iVar5 = find_route_to_cell((T_object *)person,(ushort)task->scratch);
    if (iVar5 != 0) {
      task->phase = 4;
      return;
    }
    task->phase = 3;
    return;
  case 3:
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  case 4:
    acquire_task_selection(param_1,(int)task,5);
    return;
  case 5:
    iVar5 = is_person_available(person);
    if (iVar5 != 0) {
      task->phase = 6;
      if ((person->flags2 & 0x100000) == 0) {
        person->previous_state = person->state;
        empty_unit_function(person);
        person->state = 0xe;
        init_object_state((T_object *)person);
      }
      param_1->command_delay = 0x14;
      return;
    }
    task->phase = 3;
    return;
  case 6:
    set_task_phase(param_1,task,7);
    return;
  case 7:
    stage_order(param_1,3,0,(ushort)task->scratch);
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    *(undefined2 *)&task->remaining = 0;
    task->phase = 8;
    return;
  case 8:
    break;
  }
  iVar5 = count_wild_people_near((short)task->scratch,3);
  iVar6 = count_active_tasks(param_1);
  *(short *)&task->remaining = (short)task->remaining + (short)iVar6;
  if ((ushort)task->remaining < 0x259) {
    uVar1 = (undefined2)task->scratch;
    frame_8.local_4 = CONCAT22(PART(frame_8.local_4,2,2),uVar1);
    uVar3 = frame_8.local_4;
    PART(frame_8.local_4,0,1) = (char)uVar1;
    ((B3 *)((uint8_t *)&(frame_8.local_4) + 1))->v = SUB43(uVar3,1);
    frame_8.local_4 = CONCAT31(((B3 *)((uint8_t *)&(frame_8.local_4) + 1))->v,(char)frame_8.local_4 + '\x06');
    iVar6 = count_wild_people_near(frame_8.local_4,3);
    if (iVar5 < iVar6) {
      *(short *)&task->scratch = (short)frame_8.local_4;
      iVar5 = iVar6;
    }
    frame_8.local_4 = CONCAT31(((B3 *)((uint8_t *)&(frame_8.local_4) + 1))->v,(char)frame_8.local_4 + -0xc);
    iVar6 = count_wild_people_near(frame_8.local_4,3);
    if (iVar5 < iVar6) {
      *(short *)&task->scratch = (short)frame_8.local_4;
      iVar5 = iVar6;
    }
    PART(frame_8.local_4,0,2) = CONCAT11(PART(frame_8.local_4,1,1) + '\x06',(char)frame_8.local_4 + '\x06');
    iVar6 = count_wild_people_near(frame_8.local_4,3);
    if (iVar5 < iVar6) {
      *(short *)&task->scratch = (short)frame_8.local_4;
      iVar5 = iVar6;
    }
    PART(frame_8.local_4,0,2) = CONCAT11(PART(frame_8.local_4,1,1) + -0xc,(char)frame_8.local_4);
    iVar6 = count_wild_people_near(frame_8.local_4,3);
    if (iVar5 < iVar6) {
      *(short *)&task->scratch = (short)frame_8.local_4;
      iVar5 = iVar6;
    }
    if (((person_state_types[person->state].flags & 8) == 0) && (iVar5 < 4)) {
      frame_8.local_4 = CONCAT31(((B3 *)((uint8_t *)&(frame_8.local_4) + 1))->v,(char)(person->x >> 8)) & 0xfffffffe;
      frame_8.local_4 = CONCAT22(PART(frame_8.local_4,2,2),CONCAT11((char)(person->y >> 8),(char)frame_8.local_4)) & 0xfffffeff;
      iVar5 = count_wild_people_near(frame_8.local_4,3);
      if (iVar5 < 5) {
        return;
      }
      iVar5 = can_shaman_cast((T_object *)person);
      if (iVar5 == 0) {
        return;
      }
      if (param_1->mana < spell_table[0x11].cost) {
        return;
      }
      iVar5 = computer_spell_allowed((T_object *)person,0x11);
      if (iVar5 == 0) {
        return;
      }
      cast_computer_spell(param_1,0x11,(ushort)task->scratch);
      order_walk_to(person,(uint *)&person->x);
      task->phase = 3;
      return;
    }
    if (iVar5 != 0) {
      frame_8.local_4 = CONCAT31(((B3 *)((uint8_t *)&(frame_8.local_4) + 1))->v,(char)(person->x >> 8)) & 0xfffffffe;
      frame_8.local_4 = CONCAT22(PART(frame_8.local_4,2,2),CONCAT11((char)(person->y >> 8),(char)frame_8.local_4)) & 0xfffffeff;
      frame_8.local_4 = cell_distance_squared(CONCAT22(extraout_var,(short)task->scratch),frame_8.local_4);
      iVar5 = spell_range_cells((T_object *)person,0x11);
      iVar6 = can_shaman_cast((T_object *)person);
      if (iVar6 == 0) {
        return;
      }
      if (param_1->mana < spell_table[0x11].cost) {
        return;
      }
      if (iVar5 * iVar5 < (int)frame_8.local_4) {
        return;
      }
      iVar5 = computer_spell_allowed((T_object *)person,0x11);
      if (iVar5 != 0) {
        cast_computer_spell(param_1,0x11,(ushort)task->scratch);
        order_walk_to(person,(uint *)&person->x);
        task->phase = 3;
        return;
      }
      return;
    }
    bVar2 = false;
    if (((person->vehicle != 0) && (object_by_id[person->vehicle] != (T_object *)0x0)) &&
       (person->id == *(ushort *)&object_by_id[person->vehicle]->field_0x7a)) {
      bVar2 = true;
    }
    if (bVar2) goto LAB_004c7993;
    clear_person_orders(person);
    cancel_obstacle_steering((T_object *)person);
    if ((person->flags2 & 0x100000) == 0) {
      person->previous_state = person->state;
      if (((byte)game_state.game_flags & 2) == 0) {
        bVar8 = person->model;
LAB_004c78e0:
        bVar8 = person_types[bVar8].default_state;
      }
      else {
        bVar8 = person->model;
        if (bVar8 != 7) goto LAB_004c78e0;
        bVar8 = 0x27;
      }
      empty_unit_function(person);
      person->state = bVar8;
      init_object_state((T_object *)person);
    }
    PART(frame_8.local_4,0,2) = person->x;
    PART(frame_8.local_4,2,2) = person->y;
    frame_8.local_6 = CONCAT11((char)((ushort)PART(frame_8.local_4,2,2) >> 8),(char)((ushort)(short)frame_8.local_4 >> 8));
    uVar7 = (frame_8.local_6 & 0xfe) * 2 | frame_8.local_6 & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff],
                 (short *)&frame_8.local_4);
    }
    person->anchor_x = (short)frame_8.local_4;
    person->anchor_y = PART(frame_8.local_4,2,2);
    person->anchor_x = ((ushort)frame_8.local_4 & 0xfe00) + 0x100;
    person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
    person->resting_slot = person->resting_slot & 0xf0;
    person->resting_slot = 0;
LAB_004c7993:
    task->phase = 3;
    return;
  }
  bVar2 = false;
  if (((person->vehicle != 0) && (object_by_id[person->vehicle] != (T_object *)0x0)) &&
     (person->id == *(ushort *)&object_by_id[person->vehicle]->field_0x7a)) {
    bVar2 = true;
  }
  if (bVar2) goto LAB_004c770d;
  clear_person_orders(person);
  cancel_obstacle_steering((T_object *)person);
  if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    if (((byte)game_state.game_flags & 2) == 0) {
      bVar8 = person->model;
LAB_004c7656:
      bVar8 = person_types[bVar8].default_state;
    }
    else {
      bVar8 = person->model;
      if (bVar8 != 7) goto LAB_004c7656;
      bVar8 = 0x27;
    }
    empty_unit_function(person);
    person->state = bVar8;
    init_object_state((T_object *)person);
  }
  PART(frame_8.local_4,0,2) = person->x;
  PART(frame_8.local_4,2,2) = person->y;
  frame_8.local_6 = CONCAT11((char)((ushort)PART(frame_8.local_4,2,2) >> 8),(char)((ushort)(short)frame_8.local_4 >> 8));
  uVar7 = (frame_8.local_6 & 0xfe) * 2 | frame_8.local_6 & 0xfe00;
  if ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) != 0) {
    building_outside_point
              ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff],
               (short *)&frame_8.local_4);
  }
  person->anchor_x = (short)frame_8.local_4;
  person->anchor_y = PART(frame_8.local_4,2,2);
  person->anchor_x = ((ushort)frame_8.local_4 & 0xfe00) + 0x100;
  person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
  person->resting_slot = person->resting_slot & 0xf0;
  person->resting_slot = 0;
LAB_004c770d:
  task->phase = 3;
  return;
}
