#include "../original.h"

// 004c9580
/* Task 14: the Shaman walks to a marker, casts one spell and returns */

void step_shaman_spell_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  bool bVar1;
  ushort uVar2;
  char cVar3;
  T_person *person;
  undefined3 extraout_var;
  int iVar4;
  undefined2 extraout_var_00;
  undefined8 uVar5;
  undefined2 local_8;
  byte local_6;
  byte bStack_5;
  short local_4;
  short local_2;

  task = param_1->tasks + param_2;
  person = (T_person *)tribe_get_shaman(param_1);
  if ((person == (T_person *)0x0) || ((task->flags & 2) != 0)) {
    free_task(task);
  }
  else {
    cVar3 = spell_payment_type(task->target,(int)param_1->index);
    if ((CONCAT31(extraout_var,cVar3) != 3) && (param_1->mana < spell_table[task->target].cost)) {
      task->phase = 7;
    }
    switch(task->phase) {
    case 0:
      iVar4 = computer_spell_in_range
                        ((T_object *)person,
                         CONCAT22(extraout_var_00,level_header.markers[task->requested]),
                         task->target);
      if ((iVar4 != 0) &&
         (iVar4 = computer_spell_allowed((T_object *)person,task->target), iVar4 != 0)) {
        cast_computer_spell(param_1,task->target,level_header.markers[task->requested]);
        task->phase = 7;
        return;
      }
      iVar4 = person_task(person);
      if (iVar4 == 0) {
        assign_person_to_task(person,param_2 + 1);
        task->phase = 2;
        return;
      }
      task->phase = 7;
      return;
    case 2:
      acquire_task_selection(param_1,(int)task,3);
      return;
    case 3:
      if ((person->flags2 & 0x100000) == 0) {
        person->previous_state = person->state;
        empty_unit_function(person);
        person->state = 0xe;
        init_object_state((T_object *)person);
      }
      task->phase = 4;
      param_1->command_delay = 0x14;
      return;
    case 4:
      set_task_phase(param_1,task,5);
      return;
    case 5:
      stage_order(param_1,3,0,level_header.markers[task->requested]);
      release_selection(param_1,(int)task);
      commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(param_1,0xe);
      task->phase = 6;
      return;
    case 6:
      uVar5 = can_shaman_cast((T_object *)person);
      iVar4 = (int)((ulonglong)uVar5 >> 0x20);
      if ((int)uVar5 != 0) {
        bVar1 = false;
        if ((person_state_types[person->state].flags & 8) != 0) {
          local_8 = level_header.markers[task->requested] & 0xfffe;
          uVar2 = local_8;
          PART(local_8,1,1) = (byte)(local_8 >> 8) & 0xfe;
          local_4 = uVar2 << 8;
          local_2 = (ushort)PART(local_8,1,1) << 8;
          iVar4 = task->requested;
          local_8 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
          local_6 = (byte)level_header.markers[iVar4];
          if ((((byte)local_8 ^ local_6) & 0xfe) != 0) {
LAB_004c97f8:
            order_walk_to(person,(uint *)&local_4);
            return;
          }
          bStack_5 = (byte)(level_header.markers[iVar4] >> 8);
          if (((PART(local_8,1,1) ^ bStack_5) & 0xfe) != 0) goto LAB_004c97f8;
        }
        iVar4 = computer_spell_in_range
                          ((T_object *)person,
                           CONCAT22((short)((uint)iVar4 >> 0x10),
                                    level_header.markers[task->requested]),task->target);
        if ((iVar4 != 0) &&
           (iVar4 = computer_spell_allowed((T_object *)person,task->target), iVar4 != 0)) {
          bVar1 = true;
          cast_computer_spell(param_1,task->target,level_header.markers[task->requested]);
        }
        if (bVar1) {
          local_8 = computer_base_cell(param_1);
          local_8 = local_8 & 0xfffe;
          uVar2 = local_8;
          PART(local_8,1,1) = (byte)(local_8 >> 8) & 0xfe;
          local_4 = uVar2 << 8;
          local_2 = (ushort)PART(local_8,1,1) << 8;
          order_walk_to(person,(uint *)&local_4);
          assign_person_to_task(person,0);
          task->phase = 7;
          return;
        }
      }
      break;
    case 7:
      end_selection(param_1,(int)task);
      free_task(task);
      assign_person_to_task(person,0);
      return;
    }
  }
  return;
}
