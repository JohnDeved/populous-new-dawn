#include "../original.h"

// 004cedd0
/* Computer task: guard or patrol script markers */

void step_marker_task(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  byte bVar1;
  byte bVar2;
  byte bVar3;
  ushort uVar4;
  T_person *object;
  T_object *object_00;
  byte bVar5;
  int iVar6;
  char cVar7;
  ushort *puVar8;
  undefined4 uVar9;
  uint command;
  uint uVar10;
  ushort uVar11;
  int local_4;

  task = tribe->tasks + param_2;
  switch(task->phase) {
  case 0:
    task->selected = 0;
    task->field_0x28 = 0;
    task->phase = 2;
    if (*(short *)(task->shares + (uint)(byte)task->field_0x29 * 2 + -0x38) == -1) {
      uVar10 = 0xffffffff;
    }
    else {
      uVar10 = (uint)level_header.markers
                     [*(short *)(task->shares + (uint)(byte)task->field_0x29 * 2 + -0x38)];
    }
    iVar6 = count_marker_guards(tribe,(uint)level_header.markers
                                            [*(short *)(task->shares +
                                                       (uint)(byte)task->field_0x29 * 2 + -0x40)],
                                uVar10);
    uVar10 = (uint)(byte)task->field_0x29;
    if ((int)((uint)task->shares[uVar10 - 0x24] + (uint)task->shares[uVar10 - 0x30] +
              (uint)task->shares[uVar10 - 0x2c] + (uint)task->shares[uVar10 - 0x28]) <= iVar6) {
      task->phase = 6;
      return;
    }
    if (iVar6 != 0) {
      do {
        bVar5 = task->shares[(byte)task->field_0x29 - 0x30];
        if (bVar5 == 0) break;
        iVar6 = iVar6 + -1;
        task->shares[(byte)task->field_0x29 - 0x30] = bVar5 - 1;
      } while (iVar6 != 0);
      if (iVar6 == 0) goto joined_r0x004ceed9;
      do {
        bVar5 = task->shares[(byte)task->field_0x29 - 0x2c];
        if (bVar5 == 0) break;
        iVar6 = iVar6 + -1;
        task->shares[(byte)task->field_0x29 - 0x2c] = bVar5 - 1;
      } while (iVar6 != 0);
    }
    if (iVar6 != 0) {
      do {
        bVar5 = task->shares[(byte)task->field_0x29 - 0x28];
        if (bVar5 == 0) break;
        iVar6 = iVar6 + -1;
        task->shares[(byte)task->field_0x29 - 0x28] = bVar5 - 1;
      } while (iVar6 != 0);
joined_r0x004ceed9:
      do {
        if (iVar6 == 0) break;
        bVar5 = task->shares[(byte)task->field_0x29 - 0x24];
        if (bVar5 == 0) break;
        iVar6 = iVar6 + -1;
        task->shares[(byte)task->field_0x29 - 0x24] = bVar5 - 1;
      } while( true );
    }
  case 2:
    acquire_task_selection(tribe,(int)task,3);
    break;
  case 3:
    uVar9 = 0xffffffff;
    bVar5 = 0;
    uVar10 = (uint)(byte)task->field_0x29;
    uVar11 = level_header.markers[*(short *)(task->shares + uVar10 * 2 + -0x40)];
    if (task->target == 1) {
      bVar5 = task->shares[uVar10 - 0x30];
      bVar1 = task->shares[uVar10 - 0x24];
      bVar2 = task->shares[uVar10 - 0x2c];
      object = tribe->people;
      bVar3 = task->shares[uVar10 - 0x28];
      while ((object != (T_person *)0x0 &&
             (task->selected < (int)((uint)bVar1 + (uint)bVar5 + (uint)bVar2 + (uint)bVar3)))) {
        if (((object->flags4 & 0x800) != 0) &&
           (((person_state_types[object->state].flags & 8) != 0 &&
            (task->selected = task->selected + 1, (object->flags2 & 0x100000) == 0)))) {
          object->previous_state = object->state;
          empty_unit_function(object);
          object->state = 0xe;
          init_object_state((T_object *)object);
        }
        object = (T_person *)object->next_in_list;
      }
      task->field_0x28 = 5;
    }
    else {
      do {
        if (4 < (byte)task->field_0x28) break;
        cVar7 = task->field_0x28 + 1;
        task->field_0x28 = cVar7;
        switch(cVar7) {
        case '\x01':
          uVar9 = 2;
          bVar5 = task->shares[(byte)task->field_0x29 - 0x30];
          break;
        case '\x02':
          uVar9 = 3;
          bVar5 = task->shares[(byte)task->field_0x29 - 0x2c];
          break;
        case '\x03':
          uVar9 = 6;
          bVar5 = task->shares[(byte)task->field_0x29 - 0x28];
          break;
        case '\x04':
          uVar9 = 4;
          bVar5 = task->shares[(byte)task->field_0x29 - 0x24];
        }
      } while (bVar5 == 0);
      if (((bVar5 != 0) &&
          (local_4 = select_computer_people
                               (tribe,uVar9,uVar9,0xffffffff,1,uVar11,0x40,bVar5,selected_people),
          local_4 != 0)) && (task->selected = task->selected + local_4, 0 < local_4)) {
        puVar8 = selected_people + 1;
        do {
          object_00 = object_by_id[*puVar8];
          if ((object_00->flags2 & 0x100000) == 0) {
            object_00->field_0x7d = object_00->state;
            empty_unit_function(object_00);
            object_00->state = 0xe;
            init_object_state(object_00);
          }
          if (task->field_0x2a != '\0') {
            assign_person_to_task(object_00,99);
          }
          puVar8 = puVar8 + 2;
          local_4 = local_4 + -1;
        } while (local_4 != 0);
      }
    }
    if (task->field_0x28 == '\x05') {
      if (task->selected == 0) {
        task->phase = 6;
        return;
      }
      task->phase = 4;
      tribe->command_delay = 0x14;
      return;
    }
    break;
  case 4:
    set_task_phase(tribe,task,5);
    return;
  case 5:
    if (task->field_0x2a != '\0') {
      uVar11 = level_header.markers
               [*(short *)(task->shares + (uint)(byte)task->field_0x29 * 2 + -0x40)];
      uVar4 = (&game_state.cells[0].building)[((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 2];
      uVar10 = uVar4 & 0xffff03ff;
      if ((uVar4 & 0x3ff) == 0) {
        uVar10 = 0;
        command = 3;
      }
      else {
        uVar11 = 0;
        command = 8;
      }
      stage_order(tribe,command,uVar10,uVar11);
      commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(tribe,0xe);
      release_selection(tribe,(int)task);
      task->phase = 6;
      return;
    }
    bVar5 = task->field_0x29;
    if (*(short *)(task->shares + (uint)bVar5 * 2 + -0x38) == -1) {
      iVar6 = task->scratch;
      if (iVar6 == -1) {
        iVar6 = CONCAT22(0xffff,level_header.markers
                                [*(short *)(task->shares + (uint)bVar5 * 2 + -0x40)]);
      }
      stage_order(tribe,3,0,(ushort)iVar6);
      commit_person_orders(tribe,4,0xffffffff,0xffffffff);
      release_selected_of_models(tribe,'\x0e',4,0xffffffff,0xffffffff);
      stage_order(tribe,0xb,0x606,(ushort)iVar6);
      commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(tribe,0xe);
      release_selection(tribe,(int)task);
      task->phase = 6;
      return;
    }
    stage_order(tribe,0xb,0x606,
                level_header.markers[*(short *)(task->shares + (uint)bVar5 * 2 + -0x40)]);
    stage_order(tribe,0xb,0x606,
                level_header.markers
                [*(short *)(task->shares + (uint)(byte)task->field_0x29 * 2 + -0x38)]);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    release_selection(tribe,(int)task);
    task->phase = 6;
    return;
  case 6:
    end_selection(tribe,(int)task);
    bVar5 = task->field_0x29 + 1;
    task->field_0x29 = bVar5;
    if (3 < bVar5) {
      free_task(task);
      return;
    }
    if (*(short *)(task->shares + (uint)bVar5 * 2 + -0x40) == -1) {
      free_task(task);
      return;
    }
    task->phase = 0;
    return;
  }
  return;
}
