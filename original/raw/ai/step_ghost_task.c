#include "../original.h"

// 004ccb40
/* Task 4: send ghosts at a random building or person of tribe 0 */

void step_ghost_task(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  undefined2 uVar1;
  undefined2 uVar2;
  int iVar3;
  undefined2 uVar4;
  bool bVar5;
  byte bVar6;
  int iVar7;
  uint uVar8;
  byte bVar9;
  undefined1 uVar10;
  T_person *ppVar11;
  T_person *ppVar12;
  struct __attribute__((packed)) { byte bStack_4; byte bStack_3; undefined2 uStack_2; } frame_4;

  task = tribe->tasks + param_2;
  if ((task->flags & 2) != 0) {
    task->phase = 7;
  }
  switch(task->phase) {
  case 0:
    task->phase = 2;
    task->scratch = 0;
  case 2:
    acquire_task_selection(tribe,(int)task,3);
    break;
  case 3:
    iVar7 = 0;
    while (task->phase == 3) {
      iVar3 = task->scratch;
      if (iVar3 < task->target) {
        ppVar12 = tribe->people;
        while ((ppVar11 = (T_person *)0x0, ppVar12 != (T_person *)0x0 &&
               (((ppVar12->flags4 & 0x800) == 0 ||
                (ppVar11 = ppVar12, (person_state_types[ppVar12->state].flags & 8) == 0))))) {
          ppVar12 = (T_person *)ppVar12->next_in_list;
        }
        if (ppVar11 == (T_person *)0x0) {
          if (iVar3 < 1) {
            release_selection(tribe,(int)task);
            task->phase = 7;
          }
          else {
            task->phase = 4;
            tribe->command_delay = 0x14;
          }
        }
        else {
          task->scratch = iVar3 + 1;
          if ((ppVar11->flags2 & 0x100000) == 0) {
            ppVar11->previous_state = ppVar11->state;
            empty_unit_function(ppVar11);
            ppVar11->state = 0xe;
            init_object_state((T_object *)ppVar11);
          }
        }
      }
      else {
        task->phase = 4;
        tribe->command_delay = 0x14;
      }
      iVar7 = iVar7 + 1;
      if (2 < iVar7) {
        return;
      }
    }
    break;
  case 4:
    set_task_phase(tribe,task,5);
    return;
  case 5:
    iVar7 = random_building_of(game_state.tribes);
    if ((iVar7 != 0) || (iVar7 = random_person_of(game_state.tribes), iVar7 != 0)) {
      bVar9 = (byte)((ushort)*(undefined2 *)(iVar7 + 0x3d) >> 8);
      frame_4.bStack_4 = bVar9 & 0xfe;
      bVar6 = (byte)((ushort)*(undefined2 *)(iVar7 + 0x3f) >> 8);
      frame_4.bStack_3 = bVar6 & 0xfe;
      *(ushort *)&task->selected = CONCAT11(bVar6,bVar9) & 0xfefe;
      stage_order(tribe,3,0,CONCAT11(bVar6,bVar9) & 0xfefe);
      release_selection(tribe,(int)task);
      commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(tribe,0xe);
      task->phase = 6;
      return;
    }
    task->phase = 7;
    break;
  case 6:
    bVar5 = false;
    ppVar12 = tribe->people;
    if (ppVar12 != (T_person *)0x0) {
LAB_004ccd02:
      if (((ppVar12->flags4 & 0x800) == 0) || (ppVar12->state != 10)) goto LAB_004ccd4c;
      uVar1 = (undefined2)task->selected;
      frame_4.bStack_4 = (byte)uVar1;
      frame_4.bStack_3 = (byte)((ushort)uVar1 >> 8);
      iVar7 = cell_distance_squared
                        (CONCAT22(frame_4.uStack_2,uVar1),
                         CONCAT13(frame_4.bStack_3,CONCAT12(frame_4.bStack_4,CONCAT11((char)(ppVar12->y >> 8),
                                                                      (char)(ppVar12->x >> 8)))) &
                         0xfffffefe);
      if (0x121 < iVar7) goto LAB_004ccd4c;
      for (ppVar11 = tribe->people; ppVar11 != (T_person *)0x0;
          ppVar11 = (T_person *)ppVar11->next_in_list) {
        if (((ppVar11->flags4 & 0x800) != 0) && (ppVar11->state == 10)) {
          clear_person_orders(ppVar11);
          if ((ppVar11->flags2 & 0x100000) == 0) {
            ppVar11->previous_state = ppVar11->state;
            empty_unit_function(ppVar11);
            ppVar11->state = 0x13;
            init_object_state((T_object *)ppVar11);
          }
          uVar2 = ppVar12->x;
          uVar4 = ppVar12->y;
          frame_4.bStack_4 = (byte)uVar2;
          frame_4.bStack_3 = (byte)((ushort)uVar2 >> 8);
          uVar10 = (undefined1)((ushort)uVar4 >> 8);
          uVar8 = (CONCAT11(uVar10,frame_4.bStack_3) & 0xfe) * 2 | CONCAT11(uVar10,frame_4.bStack_3) & 0xfe00;
          frame_4.uStack_2 = uVar4;
          if ((*(byte *)((int)&game_state.cells[0].flags + uVar8 * 4 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar8 * 2] & 0x3ff],
                       (short *)&frame_4.bStack_4);
          }
          ppVar11->anchor_x = CONCAT11(frame_4.bStack_3,frame_4.bStack_4);
          ppVar11->anchor_y = frame_4.uStack_2;
          ppVar11->anchor_x = (frame_4.bStack_3 & 0xfe) * 0x100 + 0x100;
          ppVar11->anchor_y = (ppVar11->anchor_y & 0xfe00) + 0x100;
          ppVar11->resting_slot = ppVar11->resting_slot & 0xf0;
          ppVar11->resting_slot = 0;
        }
      }
      bVar5 = true;
    }
LAB_004cce50:
    if (bVar5) {
      task->phase = 7;
      return;
    }
    break;
  case 7:
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  return;
LAB_004ccd4c:
  ppVar12 = (T_person *)ppVar12->next_in_list;
  if (ppVar12 == (T_person *)0x0) goto LAB_004cce50;
  goto LAB_004ccd02;
}
