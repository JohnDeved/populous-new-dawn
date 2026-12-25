#include "../original.h"

// 004c8fe0
/* Task 15: one Warrior or Firewarrior guards a random cell of the own territory, while under half
   of them guard */

uint step_patrol_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  ushort uVar1;
  ushort uVar2;
  T_object *poVar3;
  uint uVar4;
  uint3 uVar5;
  undefined2 uVar6;
  uint uVar7;
  uint uVar8;
  int iVar9;
  uint extraout_EAX;
  uint uVar10;
  char cVar11;
  T_object *poVar12;
  int iVar13;
  undefined4 local_16;
  char local_12;
  char cStack_11;
  undefined2 uStack_10;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  uVar1 = param_1->tasks[param_2].phase;
  task = param_1->tasks + param_2;
  if (4 < uVar1) {
    uVar2 = (ushort)task->target;
    poVar12 = (T_object *)0x0;
    if (((uVar2 != 0) && (poVar3 = object_by_id[uVar2], (poVar3->flags2 & 1) == 0)) &&
       (poVar3->class != 0)) {
      poVar12 = poVar3;
    }
    if ((poVar12 == (T_object *)0x0) || ((task->flags & 2) != 0)) {
      end_selection(param_1,(int)task);
      uVar7 = free_task(task);
      return uVar7;
    }
  }
  uVar7 = uVar1 - 2;
  switch(uVar7) {
  case 0:
    uVar6 = computer_base_cell(param_1);
    local_12 = (char)uVar6;
    cStack_11 = (char)((ushort)uVar6 >> 8);
    iVar13 = (uint)param_1->base_radius - (uint)game_state.computer_attributes[param_1->index][0xe];
    if (iVar13 == 0) {
      uVar10 = 0xc;
    }
    else {
      uVar10 = iVar13 * 4;
    }
    uVar7 = game_state.random * 0x24a1 + 0x24df;
    uVar4 = uVar7 >> 0xd | uVar7 * 0x80000;
    cVar11 = (char)((int)uVar10 >> 1);
    uVar8 = uVar4 * 0x24a1 + 0x24df;
    uVar7 = uVar8 >> 0xd;
    game_state.random = uVar7 | uVar8 * 0x80000;
    uStack_10 = (undefined2)uVar7;
    iVar13 = 0;
    uVar7 = game_state.random / uVar10;
    uVar8 = game_state.random % uVar10;
    while (task->phase != 4) {
      uVar6 = spiral_cell(CONCAT22(uStack_10,
                                   CONCAT11(cStack_11 + ((char)uVar8 - cVar11),
                                            local_12 + ((char)(uVar4 % uVar10) - cVar11))),iVar13,0)
      ;
      PART(local_16,2,1) = (byte)uVar6;
      PART(local_16,3,1) = (byte)((ushort)uVar6 >> 8);
      uVar5 = CONCAT12(PART(local_16,2,1),uVar6);
      local_16 = CONCAT13(PART(local_16,3,1),uVar5) & 0xfefeffff;
      local_8 = (PART(local_16,2,1) + 1) * 0x100;
      uStack_6 = (PART(local_16,3,1) + 1) * 0x100;
      iVar9 = calc_point_height(local_8,uStack_6);
      local_4 = (undefined2)iVar9;
      uVar7 = standing_collision(&local_8,'\0');
      if ((char)uVar7 == '\0') {
        iVar9 = is_own_territory(param_1,((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4);
        uVar7 = 0;
        if (iVar9 != 0) {
          task->requested = uVar5 & 0xffff;
          task->phase = 4;
          return uVar5 & 0xffff;
        }
      }
      iVar13 = iVar13 + 1;
      if (0x16 < iVar13) {
        return uVar7;
      }
    }
    break;
  case 1:
    uVar7 = 0;
    uVar10 = (int)(short)param_1->people_by_model[6] + (int)(short)param_1->people_by_model[3] >> 1;
    if (uVar10 != 0) {
      uVar7 = count_guarding_fighters(param_1);
    }
    if (uVar10 == uVar7 || (int)(uVar10 - uVar7) < 0) {
      task->phase = 7;
      return uVar7;
    }
    poVar12 = (T_object *)select_computer_person(param_1,6,3,0xffffffff,1,task->requested,0x44);
    if (poVar12 == (T_object *)0x0) {
      task->phase = 7;
      return 0;
    }
    task->phase = 5;
    uVar7 = (uint)poVar12->id;
    task->target = uVar7;
    if ((poVar12->flags2 & 0x100000) == 0) {
      poVar12->field_0x7d = poVar12->state;
      empty_unit_function(poVar12);
      poVar12->state = 0xe;
      init_object_state(poVar12);
      return extraout_EAX;
    }
    break;
  case 2:
    uVar10 = try_take_selection(param_1,(int)task);
    uVar7 = 0;
    if (uVar10 != 0) {
      task->phase = 3;
      param_1->command_delay = 0x14;
      return uVar10;
    }
    break;
  case 3:
    uVar7 = set_task_phase(param_1,task,6);
    return uVar7;
  case 4:
    stage_order(param_1,0xb,0x606,(ushort)task->requested);
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    uVar7 = release_people_in_state(param_1,0xe);
    task->phase = 7;
    return uVar7;
  case 5:
    end_selection(param_1,(int)task);
    uVar7 = free_task(task);
  }
  return uVar7;
}
