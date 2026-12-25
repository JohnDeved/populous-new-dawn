#include "../original.h"

// 004c8c50
/* Computer task: send Preachers */

void step_computer_preacher(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  ushort uVar1;
  ushort uVar2;
  T_object *poVar3;
  uint uVar4;
  uint3 uVar5;
  char cVar6;
  undefined2 uVar7;
  uint uVar8;
  int iVar9;
  uint uVar10;
  uint uVar11;
  char cVar12;
  int iVar13;
  undefined4 local_1a;
  char local_16;
  char cStack_15;
  undefined2 uStack_14;
  T_object *local_c;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  task = tribe->tasks + param_2;
  uVar1 = task->phase;
  if ((uVar1 != 3) && (uVar1 != 2)) {
    uVar2 = (ushort)task->target;
    local_c = (T_object *)0x0;
    if ((uVar2 != 0) &&
       ((poVar3 = object_by_id[uVar2], (poVar3->flags2 & 1) == 0 && (poVar3->class != 0)))) {
      local_c = poVar3;
    }
    if ((local_c == (T_object *)0x0) || ((task->flags & 2) != 0)) {
      end_selection(tribe,(int)task);
      free_task(task);
      return;
    }
  }
  switch(uVar1) {
  case 0:
    task->scratch = 0;
    task->phase = 4;
  case 4:
    iVar13 = try_take_selection(tribe,(int)task);
    if (iVar13 != 0) {
      task->phase = 5;
      tribe->command_delay = 0x14;
      if ((local_c->flags2 & 0x100000) == 0) {
        local_c->field_0x7d = local_c->state;
        empty_unit_function(local_c);
        local_c->state = 0xe;
        init_object_state(local_c);
      }
    }
    break;
  case 2:
    task->target = 1;
    uVar7 = computer_base_cell(tribe);
    local_16 = (char)uVar7;
    cStack_15 = (char)((ushort)uVar7 >> 8);
    iVar13 = (uint)tribe->base_radius - (uint)game_state.computer_attributes[tribe->index][0xe];
    if (iVar13 == 0) {
      uVar10 = 0x18;
    }
    else {
      uVar10 = iVar13 * 4;
    }
    uVar8 = game_state.random * 0x24a1 + 0x24df;
    uVar8 = uVar8 >> 0xd | uVar8 * 0x80000;
    cVar12 = (char)((int)uVar10 >> 1);
    uVar11 = uVar8 * 0x24a1 + 0x24df;
    uVar4 = uVar11 >> 0xd;
    game_state.random = uVar4 | uVar11 * 0x80000;
    uStack_14 = (undefined2)uVar4;
    iVar13 = 0;
    uVar4 = game_state.random % uVar10;
    while (task->phase != 3) {
      uVar7 = spiral_cell(CONCAT22(uStack_14,
                                   CONCAT11(cStack_15 + ((char)uVar4 - cVar12),
                                            local_16 + ((char)(uVar8 % uVar10) - cVar12))),iVar13,0)
      ;
      PART(local_1a,2,1) = (byte)uVar7;
      PART(local_1a,3,1) = (byte)((ushort)uVar7 >> 8);
      uVar5 = CONCAT12(PART(local_1a,2,1),uVar7);
      local_1a = CONCAT13(PART(local_1a,3,1),uVar5) & 0xfefeffff;
      local_8 = (PART(local_1a,2,1) + 1) * 0x100;
      uStack_6 = (PART(local_1a,3,1) + 1) * 0x100;
      iVar9 = calc_point_height(local_8,uStack_6);
      local_4 = (undefined2)iVar9;
      cVar6 = standing_collision(&local_8,'\0');
      if ((cVar6 == '\0') &&
         (iVar9 = is_own_territory(tribe,((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4),
         iVar9 != 0)) {
        task->requested = uVar5 & 0xffff;
        task->phase = 3;
        return;
      }
      iVar13 = iVar13 + 1;
      if (0x16 < iVar13) {
        return;
      }
    }
    break;
  case 3:
    task->scratch = 1;
    if (task->target != 0) {
      task->scratch = 0;
    }
    iVar13 = select_computer_person
                       (tribe,4,4,0xffffffff,1,task->requested,(-(task->extra == 0) & 3U) + 0x44);
    if (iVar13 != 0) {
      task->phase = 4;
      task->target = (uint)*(ushort *)(iVar13 + 0x24);
      return;
    }
    task->phase = 7;
    return;
  case 5:
    set_task_phase(tribe,task,6);
    return;
  case 6:
    if (task->scratch == 0) {
      iVar13 = 1;
      do {
        stage_order(tribe,0x11,0,(ushort)task->requested);
        iVar13 = iVar13 + -1;
      } while (iVar13 != 0);
    }
    else {
      stage_order(tribe,0x13,0x202,(ushort)task->requested);
      stage_order(tribe,0x11,0,(ushort)task->requested);
    }
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 7;
    return;
  case 7:
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  return;
}
