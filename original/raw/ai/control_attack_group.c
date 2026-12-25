#include "../original.h"

// 004ce2c0
/* Each visit: new orders for every attacker. Returns how many are left */

int __cdecl
control_attack_group(T_tribe *tribe,int param_2,uint param_3,int *param_4,int *param_5,T_object *object)

{
  T_person *person;
  T_vehicle *pvVar1;
  byte bVar2;
  char cVar3;
  byte bVar4;
  undefined2 uVar5;
  ushort uVar6;
  undefined3 extraout_var;
  int iVar7;
  T_object *poVar8;
  undefined3 extraout_var_00;
  uint uVar9;
  int *piVar10;
  undefined2 extraout_var_01;
  undefined2 extraout_var_02;
  undefined2 extraout_var_03;
  T_vehicle *vehicle;
  byte bStack_68;
  byte bStack_67;
  ushort uStack_64;
  byte local_62;
  byte bStack_61;
  ushort local_60;
  ushort local_5e;
  ushort local_5c;
  undefined1 local_5a [4];
  ushort local_56;
  int local_54;
  int local_50;
  undefined4 local_4c;
  undefined4 local_48;
  undefined4 local_44;
  undefined4 local_40;
  undefined4 local_3c;
  undefined4 local_38;
  undefined4 local_34;
  undefined4 local_30;
  undefined4 local_2c;
  undefined4 local_28;
  int local_24 [9];

  local_4c = 0xffffffff;
  local_48 = 0xffffffff;
  local_44 = 0xffffffff;
  local_40 = 0xffffffff;
  local_3c = 0xffffffff;
  local_38 = 0xffffffff;
  local_34 = 0xffffffff;
  local_30 = 0xffffffff;
  local_2c = 0xffffffff;
  local_28 = 0xffffffff;
  local_24[0] = -1;
  local_54 = 0;
  local_50 = 1;
  person = tribe->people;
  do {
    if (person == (T_person *)0x0) {
      return local_54;
    }
    bVar2 = is_person_in_task((T_building *)person,param_3);
    if ((CONCAT31(extraout_var,bVar2) != 0) && ((person->flags2 & 1) == 0)) {
      iVar7 = is_reserved_driver(person);
      if (iVar7 == 0) {
        uVar5 = extraout_var_02;
        if ((local_50 != 0) && ((*(byte *)(param_2 + 8) & 3) == 0)) {
          aim_attack_at_building(param_2,param_4);
          local_50 = 0;
          uVar5 = extraout_var_03;
        }
        switch(person->model) {
        case 4:
          local_54 = local_54 + 1;
          if ((person->flags4 & 0x40) == 0) {
            PART(local_5a,0,2) = *(undefined2 *)(param_2 + 0x10);
            iVar7 = pick_sermon_cell(tribe,local_5a,&local_4c);
            if (iVar7 != 0) {
              order_sermon(person,PART(local_5a,0,2));
            }
            person->flags4 = person->flags4 | 0x40;
          }
          else {
            cVar3 = has_sermon_order(person);
            if ((cVar3 == '\0') && ((person_state_types[person->state].flags & 8) != 0)) {
              person->flags3 = person->flags3 & 0xfffffffd;
              PART(local_5a,0,2) = *(undefined2 *)(param_2 + 0x10);
              iVar7 = pick_sermon_cell(tribe,local_5a,&local_4c);
              if (iVar7 != 0) {
                order_sermon(person,PART(local_5a,0,2));
              }
            }
          }
          cVar3 = has_sermon_order(person);
          if (cVar3 == '\0') {
            iVar7 = has_active_order(person,0x13);
            if (((iVar7 != 0) && ((person->flags3 & 2) == 0)) && (*param_5 != 0)) {
              local_5a = (undefined1  [4])
                         (CONCAT22(PART(local_5a,2,2),
                                   CONCAT11((char)(object_by_id[*param_5]->y >> 8),
                                            (char)(object_by_id[*param_5]->x >> 8))) & 0xfffffefe);
              iVar7 = pick_sermon_cell(tribe,local_5a,&local_4c);
              if (iVar7 != 0) {
                order_sermon(person,PART(local_5a,0,2));
              }
            }
          }
          else if (((person->assignment & 0x40) == 0) &&
                  (((uint)person->id + *(int *)(param_2 + 8) & 0x3f) == 0)) {
            poVar8 = (T_object *)0x0;
            iVar7 = *param_5;
            if ((iVar7 != 0) || (iVar7 = *param_4, iVar7 != 0)) {
              poVar8 = object_by_id[iVar7];
            }
            if (poVar8 != (T_object *)0x0) {
              local_5a = (undefined1  [4])
                         (CONCAT22(PART(local_5a,2,2),
                                   CONCAT11((char)(poVar8->y >> 8),(char)(poVar8->x >> 8))) &
                         0xfffffefe);
              iVar7 = pick_sermon_cell(tribe,local_5a,&local_4c);
              if (iVar7 != 0) {
                order_sermon(person,PART(local_5a,0,2));
              }
            }
          }
          break;
        case 5:
          uVar9 = (uint)game_state.computer_attributes[tribe->index][0x1b];
          if (((uVar9 != 0) && ((*(uint *)(param_2 + 8) & uVar9 * 4 - 1) == 0)) &&
             ((person->state != 0x19 && (person->state != 0x1d)))) {
            uVar9 = copied_tribe(person);
            if (uVar9 != *(byte *)(param_2 + 0x1e)) {
              start_spy_disguise(person,*(byte *)(param_2 + 0x1e));
            }
          }
          local_54 = local_54 + 1;
          if ((person->flags4 & 0x40) == 0) {
            if ((object == (T_object *)0x0) || (object->class != 2)) {
              if ((*param_4 == 0) || ((person_state_types[person->state].flags & 8) == 0)) {
LAB_004ce73f:
                person->flags4 = person->flags4 | 0x40;
              }
              else {
                iVar7 = 0;
                piVar10 = param_4;
                do {
                  if ((*piVar10 != 0) && (object_by_id[*piVar10]->state != 4)) {
                    order_sabotage(person,object_by_id[param_4[iVar7]]);
                    goto LAB_004ce73f;
                  }
                  piVar10 = piVar10 + 1;
                  iVar7 = iVar7 + 1;
                } while (iVar7 < 10);
                person->flags4 = person->flags4 | 0x40;
              }
            }
            else if (object->state == 4) {
              iVar7 = 0;
              piVar10 = param_4;
              do {
                if ((*piVar10 != 0) && (object_by_id[*piVar10]->state != 4)) {
                  order_sabotage(person,object_by_id[param_4[iVar7]]);
                  person->flags4 = person->flags4 | 0x40;
                  goto LAB_004cebdc;
                }
                piVar10 = piVar10 + 1;
                iVar7 = iVar7 + 1;
              } while (iVar7 < 10);
              person->flags4 = person->flags4 | 0x40;
            }
            else {
              order_sabotage(person,object);
              person->flags4 = person->flags4 | 0x40;
            }
          }
          else if ((person_state_types[person->state].flags & 8) != 0) {
            if (*param_4 == 0) {
              uVar5 = computer_base_cell(tribe);
              local_62 = (byte)uVar5;
              bStack_61 = (byte)((ushort)uVar5 >> 8);
              local_62 = local_62 & 0xfe;
              bStack_61 = bStack_61 & 0xfe;
              PART(local_5a,2,2) = (ushort)local_62 << 8;
              local_56 = (ushort)bStack_61 << 8;
              order_walk_to(person,(uint *)(local_5a + 2));
              assign_person_to_task(person,0);
            }
            else {
              iVar7 = 0;
              piVar10 = param_4;
              do {
                if ((*piVar10 != 0) && (object_by_id[*piVar10]->state != 4)) {
                  order_sabotage(person,object_by_id[param_4[iVar7]]);
                  break;
                }
                piVar10 = piVar10 + 1;
                iVar7 = iVar7 + 1;
              } while (iVar7 < 10);
            }
          }
          break;
        case 6:
          local_54 = local_54 + 1;
          if ((person_state_types[person->state].flags & 8) != 0) {
            if (*param_5 == 0) {
              if (*param_4 != 0) {
                building_inside_point((T_building *)object_by_id[*param_4],(short *)(local_5a + 2));
                order_attack_area(person,CONCAT11((char)(local_56 >> 8),local_5a[3]) & 0xfefe);
              }
            }
            else {
              poVar8 = (T_object *)find_target_of_model(param_5,4);
              if (poVar8 == (T_object *)0x0) {
                poVar8 = object_by_id[*param_5];
              }
              order_attack_area(person,CONCAT11((char)(poVar8->y >> 8),(char)(poVar8->x >> 8)) &
                                       0xfefe);
            }
          }
          break;
        case 7:
          local_54 = local_54 + 1;
          if (((person_state_types[person->state].flags & 8) != 0) &&
             (iVar7 = cells_near(CONCAT22(uVar5,*(undefined2 *)(param_2 + 0x10)),
                                 CONCAT13(bStack_67,
                                          CONCAT12(bStack_68,
                                                   CONCAT11((char)(person->y >> 8),
                                                            (char)(person->x >> 8)))) & 0xfffffefe,5
                                ), iVar7 == 0)) {
            local_56 = *(ushort *)(param_2 + 0x10);
            local_60 = local_56 & 0xfefe;
            PART(local_5a,2,2) = (local_56 & 0xfe) << 8;
            local_56 = local_56 & 0xfe00;
            order_walk_to(person,(uint *)(local_5a + 2));
          }
          uVar9 = next_attack_spell(param_2 + 0x1f,(T_object *)person);
          if (uVar9 == 0) {
            local_56 = computer_base_cell(tribe);
            local_5e = local_56 & 0xfefe;
            PART(local_5a,2,2) = (local_56 & 0xfe) << 8;
            local_56 = local_56 & 0xfe00;
            order_walk_to(person,(uint *)(local_5a + 2));
            assign_person_to_task(person,0);
          }
          else {
            cVar3 = spell_payment_type(uVar9,(int)tribe->index);
            if ((CONCAT31(extraout_var_00,cVar3) == 3) || (spell_table[uVar9].cost <= tribe->mana))
            {
              iVar7 = can_shaman_cast((T_object *)person);
              if ((iVar7 != 0) && ((*(byte *)(param_2 + 8) & 3) == 0)) {
                bVar2 = (byte)(person->x >> 8);
                bStack_68 = bVar2 & 0xfe;
                bVar4 = (byte)(person->y >> 8);
                bStack_67 = bVar4 & 0xfe;
                if ((person->state == 0x19) || (person->state == 0x1d)) {
                  uVar6 = CONCAT11(bVar4,bVar2) & 0xfefe;
                }
                else {
                  uVar6 = *(ushort *)(param_2 + 0x10);
                }
                iVar7 = computer_spell_in_range((T_object *)person,CONCAT22(uStack_64,uVar6),uVar9);
                if (((iVar7 != 0) &&
                    (iVar7 = computer_spell_allowed((T_object *)person,uVar9), iVar7 != 0)) &&
                   (iVar7 = choose_spell_target(tribe,uVar9,CONCAT22(uStack_64,uVar6),&uStack_64,0),
                   iVar7 != 0)) {
                  iVar7 = computer_spell_in_range
                                    ((T_object *)person,
                                     CONCAT13(bStack_61,CONCAT12(local_62,uStack_64)),uVar9);
                  if (iVar7 == 0) {
                    *(ushort *)(param_2 + 0x10) = uStack_64;
                  }
                  else {
                    cast_computer_spell(tribe,uVar9,uStack_64);
                    remove_attack_spell(param_2 + 0x1f,uVar9);
                  }
                }
              }
            }
            else {
              remove_attack_spell(param_2 + 0x1f,uVar9);
            }
          }
          break;
        default:
          local_54 = local_54 + 1;
          if ((person_state_types[person->state].flags & 8) != 0) {
            if (*param_5 == 0) {
              if (*param_4 != 0) {
                building_inside_point((T_building *)object_by_id[*param_4],(short *)(local_5a + 2));
                order_attack_area(person,CONCAT11((char)(local_56 >> 8),local_5a[3]) & 0xfefe);
              }
            }
            else {
              order_attack_area(person,CONCAT11((char)(object_by_id[*param_5]->y >> 8),
                                                (char)(object_by_id[*param_5]->x >> 8)) & 0xfefe);
            }
          }
        }
      }
      else if (((person_state_types[person->state].flags & 8) != 0) && (person->vehicle != 0)) {
        pvVar1 = (T_vehicle *)object_by_id[person->vehicle];
        vehicle = (T_vehicle *)0x0;
        if (((pvVar1->flags2 & 1) == 0) && (pvVar1->class != 0)) {
          vehicle = pvVar1;
        }
        if (((vehicle != (T_vehicle *)0x0) && (vehicle->passenger_count == 1)) &&
           (iVar7 = vehicle_cells_around
                              (local_24,CONCAT22(extraout_var_01,*(undefined2 *)(param_2 + 0x16)),
                               *(undefined1 *)(param_2 + 0x29)), iVar7 != 0)) {
          uVar9 = (uint)*(byte *)(param_2 + 0x28);
          for (iVar7 = 0; (uVar9 != 0 && (iVar7 < 9)); iVar7 = iVar7 + 1) {
            if (local_24[iVar7] != -1) {
              uVar9 = uVar9 - 1;
            }
          }
          if (iVar7 == 9) {
            iVar7 = 0;
          }
          if (iVar7 < 9) {
            piVar10 = local_24 + iVar7;
            do {
              if (*piVar10 != -1) break;
              piVar10 = piVar10 + 1;
              iVar7 = iVar7 + 1;
            } while (piVar10 < &stack0x00000000);
          }
          if (iVar7 == 9) {
            iVar7 = 0;
          }
          local_5c = (ushort)local_24[iVar7] & 0xfefe;
          PART(local_5a,2,2) = (((ushort)local_24[iVar7] & 0xfe) + 1) * 0x100;
          local_56 = ((local_5c >> 8) + 1) * 0x100;
          order_walk_to(person,(uint *)(local_5a + 2));
          *(char *)(param_2 + 0x28) = *(char *)(param_2 + 0x28) + '\x01';
          assign_person_to_task(person,0);
          assign_vehicle_to_task(vehicle,0);
        }
      }
    }
LAB_004cebdc:
    person = (T_person *)person->next_in_list;
  } while( true );
}
