#include "../original.h"

// 004d14f0
/* Wait until an attack group stands still, somebody fights, or 1800 turns passed; drops members
   with a blocked route, casts spells if a spell marker is set */

void wait_for_attack_group
               (T_tribe *param_1,int param_2,int param_3,undefined4 *param_4,undefined4 *param_5,
               undefined2 param_6,int param_7)

{
  T_person *person;
  bool bVar1;
  byte bVar2;
  byte bVar3;
  char cVar4;
  ushort uVar5;
  int iVar6;
  undefined3 extraout_var;
  uint uVar7;
  undefined3 extraout_var_00;
  undefined4 *puVar8;
  struct __attribute__((packed)) { ushort local_20; byte bStack_1e; byte bStack_1d; byte bStack_1c; byte bStack_1b; undefined4 local_1a; ushort local_16; int local_14; undefined4 local_10; int local_c; short local_8; ushort local_6; int local_4; } frame_20;

  frame_20.local_c = 1;
  frame_20.local_4 = 1;
  frame_20.local_14 = 1;
  iVar6 = count_active_tasks(param_1);
  *(int *)(param_2 + 4) = *(int *)(param_2 + 4) + iVar6;
  person = param_1->people;
  do {
    if (person == (T_person *)0x0) {
      if (frame_20.local_4 != 0) {
        set_attack_result(param_1,(uint)*(ushort *)(param_2 + 0x18),0x33);
        *(undefined2 *)(param_2 + 0x42) = param_6;
        return;
      }
      if ((frame_20.local_14 != 0) || (0x708 < *(int *)(param_2 + 4))) {
        *(undefined2 *)(param_2 + 0x42) = *(undefined2 *)(param_2 + 0x44);
      }
      return;
    }
    bVar2 = is_person_in_task((T_building *)person,param_3 + 1);
    if (CONCAT31(extraout_var,bVar2) != 0) {
      frame_20.local_4 = 0;
      if (((person->state == 0x19) || (person->state == 0x1d)) || ((person->flags2 & 0x80000) != 0))
      {
        *(undefined4 *)(param_2 + 4) = 0x709;
      }
      if ((param_7 != 0) && (*(char *)(param_2 + 0x2f) != -1)) {
        if ((frame_20.local_c != 0) && ((*(byte *)(param_2 + 8) & 3) == 0)) {
          puVar8 = param_5;
          for (iVar6 = 10; iVar6 != 0; iVar6 = iVar6 + -1) {
            *puVar8 = 0;
            puVar8 = puVar8 + 1;
          }
          puVar8 = param_4;
          for (iVar6 = 10; iVar6 != 0; iVar6 = iVar6 + -1) {
            *puVar8 = 0;
            puVar8 = puVar8 + 1;
          }
          bVar2 = (byte)(person->x >> 8);
          frame_20.bStack_1e = bVar2 & 0xfe;
          bVar3 = (byte)(person->y >> 8);
          frame_20.bStack_1d = bVar3 & 0xfe;
          collect_nearby_targets
                    (param_1,CONCAT13(frame_20.bStack_1b,CONCAT12(frame_20.bStack_1c,CONCAT11(bVar3,bVar2))) &
                             0xfffffefe,param_5,param_4,10,7);
          aim_attack_at_building(param_2,param_5);
          frame_20.local_c = 0;
        }
        if (person->model == 7) {
          uVar7 = next_attack_spell(param_2 + 0x1f,(T_object *)person);
          if (uVar7 == 0) {
            bVar1 = true;
            iVar6 = 0;
            do {
              if (*(char *)(param_2 + 0x1f + iVar6) != '\0') {
                bVar1 = false;
              }
              iVar6 = iVar6 + 1;
            } while (iVar6 < 3);
            if (bVar1) {
              frame_20.local_6 = computer_base_cell(param_1);
              frame_20.local_8 = (frame_20.local_6 & 0xfe) << 8;
              frame_20.local_16 = frame_20.local_6 & 0xfefe;
              frame_20.local_6 = frame_20.local_6 & 0xfe00;
              order_walk_to(person,(uint *)&frame_20.local_8);
              assign_person_to_task(person,0);
            }
          }
          else {
            cVar4 = spell_payment_type(uVar7,(int)param_1->index);
            if (((CONCAT31(extraout_var_00,cVar4) == 3) ||
                (spell_table[uVar7].cost <= param_1->mana)) &&
               ((iVar6 = can_shaman_cast((T_object *)person), iVar6 != 0 &&
                (((*(byte *)(param_2 + 8) & 3) == 0 &&
                 (iVar6 = computer_spell_allowed((T_object *)person,uVar7), iVar6 != 0)))))) {
              bVar2 = (byte)(person->x >> 8);
              frame_20.bStack_1c = bVar2 & 0xfe;
              bVar3 = (byte)(person->y >> 8);
              frame_20.bStack_1b = bVar3 & 0xfe;
              if ((person->state == 0x19) || (person->state == 0x1d)) {
                uVar5 = CONCAT11(bVar3,bVar2) & 0xfefe;
              }
              else {
                uVar5 = *(ushort *)(param_2 + 0x10);
              }
              frame_20.local_1a = CONCAT22(PART(frame_20.local_1a,2,2),uVar5);
              iVar6 = computer_spell_in_range((T_object *)person,frame_20.local_1a,uVar7);
              if ((iVar6 != 0) &&
                 (iVar6 = choose_spell_target(param_1,uVar7,frame_20.local_1a,&frame_20.local_20,0), iVar6 != 0)) {
                cast_computer_spell(param_1,uVar7,frame_20.local_20);
                remove_attack_spell(param_2 + 0x1f,uVar7);
              }
            }
          }
        }
      }
      iVar6 = is_route_blocked(person);
      if (iVar6 == 0) {
        bVar2 = person->state;
        if (((((person_state_types[bVar2].flags & 8) == 0) && (bVar2 != 0x19)) && (bVar2 != 0x1d))
           && (cVar4 = has_sermon_order(person), cVar4 == '\0')) goto LAB_004d18a1;
      }
      else {
        assign_person_to_task(person,0);
        clear_person_orders(person);
        cancel_obstacle_steering((T_object *)person);
        if ((person->flags2 & 0x100000) == 0) {
          person->previous_state = person->state;
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar2 = person->model;
LAB_004d17b6:
            frame_20.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_20.local_14) + 1))->v,person_types[bVar2].default_state);
          }
          else {
            bVar2 = person->model;
            if (bVar2 != 7) goto LAB_004d17b6;
            frame_20.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_20.local_14) + 1))->v,0x27);
          }
          empty_unit_function(person);
          person->state = (byte)frame_20.local_14;
          init_object_state((T_object *)person);
        }
        PART(frame_20.local_10,0,2) = person->x;
        PART(frame_20.local_10,2,2) = person->y;
        frame_20.local_1a = CONCAT13((char)((ushort)PART(frame_20.local_10,2,2) >> 8),
                            CONCAT12((char)((ushort)(undefined2)frame_20.local_10 >> 8),(undefined2)frame_20.local_1a)
                           );
        uVar7 = (PART(frame_20.local_1a,2,2) & 0xfe) * 2 | PART(frame_20.local_1a,2,2) & 0xfe00;
        if ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff],
                     (short *)&frame_20.local_10);
        }
        person->anchor_x = (undefined2)frame_20.local_10;
        person->anchor_y = PART(frame_20.local_10,2,2);
        person->anchor_x = ((ushort)frame_20.local_10 & 0xfe00) + 0x100;
        person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
        person->resting_slot = person->resting_slot & 0xf0;
        person->resting_slot = 0;
LAB_004d18a1:
        frame_20.local_14 = 0;
      }
      if (person->speed != 0) {
        frame_20.local_14 = 0;
      }
    }
    person = (T_person *)person->next_in_list;
  } while( true );
}
