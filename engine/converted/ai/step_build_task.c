#include "../original.h"

// 004c6da0
/* Task 0: find a site, place the plan, send and refill 2 Braves */

void step_build_task(T_tribe *tribe,int task_index)

{
  undefined1 *puVar1;
  T_computer_task *task;
  char cVar2;
  byte bVar3;
  byte bVar4;
  T_object *poVar5;
  ushort uVar6;
  uint uVar7;
  uint uVar8;
  undefined4 wanted;
  int result;
  T_object *poVar11;
  ushort *next_selected;
  ushort door [2];
  int people_left;

  task = tribe->tasks + task_index;
  switch(task->phase) {
  case 0:
    task->phase = 2;
    *(char *)((int)&task->remaining + 1) = (char)task->target;
    *(short *)&task->scratch = (short)task->requested;
    *(undefined2 *)&task->selected = 0;
    bVar3 = game_state.computer_attributes[tribe->index][0x1e];
    task->field_0x10 = bVar3;
    if (bVar3 == 0) {
      task->field_0x10 = 1;
    }
    else {
      uVar7 = game_state.random * 0x24a1 + 0x24df;
      uVar8 = uVar7 >> 0xd;
      game_state.random = uVar8 | uVar7 * 0x80000;
      task->field_0x10 = (byte)uVar8 & 3;
    }
    cVar2 = *(char *)((int)&task->remaining + 1);
    if (cVar2 == '\x04') {
      if ((task->extra == 0) && (result = has_tower_cell(tribe), result != 0)) {
        *(ushort *)&task->scratch = tribe->tower_cell;
      }
      *(undefined2 *)((int)&task->scratch + 2) = 2000;
      uVar8 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar8 >> 0xd | uVar8 * 0x80000;
    }
    else {
      if (('\f' < cVar2) && (cVar2 < '\x0f')) {
        *(undefined2 *)((int)&task->scratch + 2) = 0xdac;
        *(undefined1 *)((int)&task->elapsed + 2) = 0;
        *(undefined1 *)((int)&task->remaining + 2) = 10;
        *(undefined1 *)((int)&task->elapsed + 3) = 1;
        goto sw_004c6dca_caseD_2;
      }
      *(undefined2 *)((int)&task->scratch + 2) = 2000;
      uVar8 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar8 >> 0xd | uVar8 * 0x80000;
    }
    *(byte *)((int)&task->elapsed + 2) = (byte)game_state.random & 3;
    *(undefined1 *)((int)&task->remaining + 2) = 0x28;
    *(undefined1 *)((int)&task->elapsed + 3) = 0;
  case 2:
sw_004c6dca_caseD_2:
    result = search_building_site(tribe,(ushort *)task,(uint)*(byte *)((int)&task->elapsed + 2));
    if (result == 1) {
      if (*(char *)((int)&task->remaining + 1) != '\x04') {
        task->phase = 4;
        *(undefined1 *)&task->elapsed = 0;
        return;
      }
      task->phase = 3;
      return;
    }
    if (result != 2) {
      return;
    }
    task->phase = 9;
    *(undefined1 *)((int)&task->remaining + 3) = 0;
    break;
  case 3:
    if ((task->extra == 0) && (tribe->base_set == 0)) {
      uVar6 = (ushort)task->scratch;
      poVar11 = (T_object *)0x0;
      uVar6 = (&game_state.cells[0].building)[((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 2] & 0x3ff;
      if ((uVar6 != 0) &&
         ((poVar5 = object_by_id[uVar6], (poVar5->flags2 & 1) == 0 && (poVar5->class != 0)))) {
        poVar11 = poVar5;
      }
      if (poVar11 != (T_object *)0x0) {
        building_plan_outside_point(poVar11,door);
        tribe->base_radius = 0;
        tribe->base_set = 1;
        tribe->base_cell = CONCAT11(door[1] >> 8,door[0] >> 8) & 0xfefe;
      }
    }
    task->phase = 4;
    *(undefined1 *)&task->elapsed = 0;
    return;
  case 4:
    acquire_task_selection(tribe,(int)task,5);
    return;
  case 5:
    wanted = builders_wanted(tribe,(int)*(char *)((int)&task->remaining + 1));
    people_left = select_computer_people(tribe,2,2,0xffffffff,1,(short)task->scratch,0,wanted,
                                     selected_people);
    if (people_left == 0) {
      task->phase = 9;
      return;
    }
    *(char *)&task->elapsed = (char)task->elapsed + (char)people_left;
    if (0 < people_left) {
      next_selected = selected_people + 1;
      do {
        poVar11 = object_by_id[*next_selected];
        if ((poVar11->flags2 & 0x100000) == 0) {
          poVar11->field_0x7d = poVar11->state;
          empty_unit_function(poVar11);
          poVar11->state = 0xe;
          init_object_state(poVar11);
        }
        next_selected = next_selected + 2;
        people_left = people_left + -1;
      } while (people_left != 0);
    }
    task->phase = 6;
    tribe->command_delay = 0x14;
    return;
  case 6:
    set_task_phase(tribe,task,7);
    return;
  case 7:
    uVar6 = (ushort)task->scratch;
    poVar11 = object_by_id
              [(&game_state.cells[0].building)[((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 2] & 0x3ff];
    if (poVar11 == (T_object *)0x0) {
      release_selected_to_idle(tribe);
      task->phase = 9;
      *(undefined1 *)((int)&task->remaining + 3) = 0;
      return;
    }
    if (poVar11->class == 2) {
      puVar1 = &poVar11->field_0x82;
      poVar11 = (T_object *)0x0;
      if (((*(ushort *)puVar1 != 0) &&
          (poVar5 = object_by_id[*(ushort *)puVar1], (poVar5->flags2 & 1) == 0)) &&
         (poVar5->class != 0)) {
        poVar11 = poVar5;
      }
      if (poVar11 == (T_object *)0x0) {
        release_selected_to_idle(tribe);
        task->phase = 9;
        *(undefined1 *)((int)&task->remaining + 3) = 0;
        return;
      }
    }
    stage_order(tribe,6,CONCAT22((short)((uint)poVar11 >> 0x10),poVar11->id),uVar6);
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 8;
    *(undefined1 *)((int)&task->elapsed + 1) = 0;
    *(undefined1 *)&task->remaining = 0;
    *(undefined2 *)((int)&task->selected + 2) = 0;
    return;
  case 8:
    uVar6 = (ushort)task->scratch;
    poVar11 = object_by_id
              [(&game_state.cells[0].building)[((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 2] & 0x3ff];
    if ((poVar11 == (T_object *)0x0) || (tribe->index != poVar11->tribe)) {
      task->phase = 9;
      *(undefined1 *)((int)&task->remaining + 3) = 0;
      return;
    }
    if (poVar11->class == 2) {
      if (poVar11->state != 1) {
        task->phase = 9;
        *(undefined1 *)((int)&task->remaining + 3) = 1;
        return;
      }
      if ((byte)task->remaining == poVar11->draw_stage) {
        check_site_progress(tribe,task);
      }
      else {
        *(byte *)&task->remaining = poVar11->draw_stage;
        *(undefined2 *)((int)&task->selected + 2) = 0;
      }
      poVar11 = object_by_id[*(short *)&poVar11->field_0x82];
    }
    else {
      check_site_progress(tribe,task);
    }
    bVar3 = poVar11->field_0x9a;
    result = builders_wanted(tribe,(int)*(char *)((int)&task->remaining + 1));
    if ((int)(uint)bVar3 < result) {
      bVar4 = *(byte *)((int)&task->elapsed + 1);
      if (bVar4 < 0x10) {
        *(byte *)((int)&task->elapsed + 1) = bVar4 + 1;
        return;
      }
      task->phase = 4;
      *(byte *)&task->elapsed = bVar3;
      return;
    }
    break;
  case 9:
    uVar6 = (ushort)task->scratch;
    if (object_by_id
        [(&game_state.cells[0].building)[((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 2] & 0x3ff] !=
        (T_object *)0x0) {
      end_selection(tribe,(int)task);
      free_task(task);
      return;
    }
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  return;
}
