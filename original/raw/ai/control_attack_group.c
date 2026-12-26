#include "../original.h"

// 004ce2c0
/* Each visit: new orders for every attacker. Returns how many are left */

int __cdecl
control_attack_group(T_tribe *tribe,int task,uint task_number,int *building_targets,int *person_targets,T_object *sabotage_target)

{
  T_person *person;
  T_vehicle *pvVar1;
  char cVar3;
  int iVar7;
  T_object *poVar8;
  uint uVar9;
  int *piVar10;
  T_vehicle *vehicle;
  ushort cell;
  ushort target_cell;
  ushort sermon_cell;
  ushort point [2];
  int left;
  int must_aim;
  int sermon_cells [10];
  int vehicle_cells [9];

  for (iVar7 = 0; iVar7 < 10; iVar7 = iVar7 + 1) {
    sermon_cells[iVar7] = -1;
  }
  left = 0;
  must_aim = 1;
  person = tribe->people;
  do {
    if (person == (T_person *)0x0) {
      return left;
    }
    if ((is_person_in_task((T_building *)person,task_number) != 0) && ((person->flags2 & 1) == 0)) {
      iVar7 = is_reserved_driver(person);
      if (iVar7 == 0) {
        if ((must_aim != 0) && ((*(byte *)(task + 8) & 3) == 0)) {
          aim_attack_at_building(task,building_targets);
          must_aim = 0;
        }
        switch(person->model) {
        case 4:
          left = left + 1;
          if ((person->flags4 & 0x40) == 0) {
            sermon_cell = *(ushort *)(task + 0x10);
            iVar7 = pick_sermon_cell(tribe,&sermon_cell,(uint *)sermon_cells);
            if (iVar7 != 0) {
              order_sermon(person,sermon_cell);
            }
            person->flags4 = person->flags4 | 0x40;
          }
          else {
            cVar3 = has_sermon_order(person);
            if ((cVar3 == '\0') && ((person_state_types[person->state].flags & 8) != 0)) {
              person->flags3 = person->flags3 & 0xfffffffd;
              sermon_cell = *(ushort *)(task + 0x10);
              iVar7 = pick_sermon_cell(tribe,&sermon_cell,(uint *)sermon_cells);
              if (iVar7 != 0) {
                order_sermon(person,sermon_cell);
              }
            }
          }
          cVar3 = has_sermon_order(person);
          if (cVar3 == '\0') {
            iVar7 = has_active_order(person,0x13);
            if (((iVar7 != 0) && ((person->flags3 & 2) == 0)) && (*person_targets != 0)) {
              sermon_cell = CONCAT11(object_by_id[*person_targets]->y >> 8,object_by_id[*person_targets]->x >> 8) &
                            0xfefe;
              iVar7 = pick_sermon_cell(tribe,&sermon_cell,(uint *)sermon_cells);
              if (iVar7 != 0) {
                order_sermon(person,sermon_cell);
              }
            }
          }
          else if (((person->assignment & 0x40) == 0) &&
                  (((uint)person->id + *(int *)(task + 8) & 0x3f) == 0)) {
            poVar8 = (T_object *)0x0;
            iVar7 = *person_targets;
            if ((iVar7 != 0) || (iVar7 = *building_targets, iVar7 != 0)) {
              poVar8 = object_by_id[iVar7];
            }
            if (poVar8 != (T_object *)0x0) {
              sermon_cell = CONCAT11(poVar8->y >> 8,poVar8->x >> 8) & 0xfefe;
              iVar7 = pick_sermon_cell(tribe,&sermon_cell,(uint *)sermon_cells);
              if (iVar7 != 0) {
                order_sermon(person,sermon_cell);
              }
            }
          }
          break;
        case 5:
          uVar9 = (uint)game_state.computer_attributes[tribe->index][0x1b];
          if (((uVar9 != 0) && ((*(uint *)(task + 8) & uVar9 * 4 - 1) == 0)) &&
             ((person->state != 0x19 && (person->state != 0x1d)))) {
            uVar9 = copied_tribe(person);
            if (uVar9 != *(byte *)(task + 0x1e)) {
              start_spy_disguise(person,*(byte *)(task + 0x1e));
            }
          }
          left = left + 1;
          if ((person->flags4 & 0x40) == 0) {
            if ((sabotage_target == (T_object *)0x0) || (sabotage_target->class != 2)) {
              if ((*building_targets == 0) || ((person_state_types[person->state].flags & 8) == 0)) {
LAB_004ce73f:
                person->flags4 = person->flags4 | 0x40;
              }
              else {
                iVar7 = 0;
                piVar10 = building_targets;
                do {
                  if ((*piVar10 != 0) && (object_by_id[*piVar10]->state != 4)) {
                    order_sabotage(person,object_by_id[building_targets[iVar7]]);
                    goto LAB_004ce73f;
                  }
                  piVar10 = piVar10 + 1;
                  iVar7 = iVar7 + 1;
                } while (iVar7 < 10);
                person->flags4 = person->flags4 | 0x40;
              }
            }
            else if (sabotage_target->state == 4) {
              iVar7 = 0;
              piVar10 = building_targets;
              do {
                if ((*piVar10 != 0) && (object_by_id[*piVar10]->state != 4)) {
                  order_sabotage(person,object_by_id[building_targets[iVar7]]);
                  person->flags4 = person->flags4 | 0x40;
                  goto LAB_004cebdc;
                }
                piVar10 = piVar10 + 1;
                iVar7 = iVar7 + 1;
              } while (iVar7 < 10);
              person->flags4 = person->flags4 | 0x40;
            }
            else {
              order_sabotage(person,sabotage_target);
              person->flags4 = person->flags4 | 0x40;
            }
          }
          else if ((person_state_types[person->state].flags & 8) != 0) {
            if (*building_targets == 0) {
              cell = computer_base_cell(tribe);
              point[0] = (cell & 0xfe) << 8;
              point[1] = cell & 0xfe00;
              order_walk_to(person,(uint *)point);
              assign_person_to_task(person,0);
            }
            else {
              iVar7 = 0;
              piVar10 = building_targets;
              do {
                if ((*piVar10 != 0) && (object_by_id[*piVar10]->state != 4)) {
                  order_sabotage(person,object_by_id[building_targets[iVar7]]);
                  break;
                }
                piVar10 = piVar10 + 1;
                iVar7 = iVar7 + 1;
              } while (iVar7 < 10);
            }
          }
          break;
        case 6:
          left = left + 1;
          if ((person_state_types[person->state].flags & 8) != 0) {
            if (*person_targets == 0) {
              if (*building_targets != 0) {
                building_inside_point((T_building *)object_by_id[*building_targets],(short *)point);
                order_attack_area(person,CONCAT11(point[1] >> 8,point[0] >> 8) & 0xfefe);
              }
            }
            else {
              poVar8 = (T_object *)find_target_of_model(person_targets,4);
              if (poVar8 == (T_object *)0x0) {
                poVar8 = object_by_id[*person_targets];
              }
              order_attack_area(person,CONCAT11((char)(poVar8->y >> 8),(char)(poVar8->x >> 8)) &
                                       0xfefe);
            }
          }
          break;
        case 7:
          left = left + 1;
          if (((person_state_types[person->state].flags & 8) != 0) &&
             (iVar7 = cells_near(*(undefined2 *)(task + 0x10),
                                 CONCAT11(person->y >> 8,person->x >> 8) & 0xfefe,5), iVar7 == 0)) {
            cell = *(ushort *)(task + 0x10);
            point[0] = (cell & 0xfe) << 8;
            point[1] = cell & 0xfe00;
            order_walk_to(person,(uint *)point);
          }
          uVar9 = next_attack_spell(task + 0x1f,(T_object *)person);
          if (uVar9 == 0) {
            cell = computer_base_cell(tribe);
            point[0] = (cell & 0xfe) << 8;
            point[1] = cell & 0xfe00;
            order_walk_to(person,(uint *)point);
            assign_person_to_task(person,0);
          }
          else {
            if ((spell_payment_type(uVar9,(int)tribe->index) == 3) ||
               (spell_table[uVar9].cost <= tribe->mana)) {
              iVar7 = can_shaman_cast((T_object *)person);
              if ((iVar7 != 0) && ((*(byte *)(task + 8) & 3) == 0)) {
                if ((person->state == 0x19) || (person->state == 0x1d)) {
                  cell = CONCAT11(person->y >> 8,person->x >> 8) & 0xfefe;
                }
                else {
                  cell = *(ushort *)(task + 0x10);
                }
                iVar7 = computer_spell_in_range((T_object *)person,cell,uVar9);
                if (((iVar7 != 0) &&
                    (iVar7 = computer_spell_allowed((T_object *)person,uVar9), iVar7 != 0)) &&
                   (iVar7 = choose_spell_target(tribe,uVar9,cell,&target_cell,0),
                   iVar7 != 0)) {
                  iVar7 = computer_spell_in_range
                                    ((T_object *)person,
                                     target_cell,uVar9);
                  if (iVar7 == 0) {
                    *(ushort *)(task + 0x10) = target_cell;
                  }
                  else {
                    cast_computer_spell(tribe,uVar9,target_cell);
                    remove_attack_spell(task + 0x1f,uVar9);
                  }
                }
              }
            }
            else {
              remove_attack_spell(task + 0x1f,uVar9);
            }
          }
          break;
        default:
          left = left + 1;
          if ((person_state_types[person->state].flags & 8) != 0) {
            if (*person_targets == 0) {
              if (*building_targets != 0) {
                building_inside_point((T_building *)object_by_id[*building_targets],(short *)point);
                order_attack_area(person,CONCAT11(point[1] >> 8,point[0] >> 8) & 0xfefe);
              }
            }
            else {
              order_attack_area(person,CONCAT11((char)(object_by_id[*person_targets]->y >> 8),
                                                (char)(object_by_id[*person_targets]->x >> 8)) & 0xfefe);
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
                              ((uint *)vehicle_cells,*(ushort *)(task + 0x16),
                               *(byte *)(task + 0x29)), iVar7 != 0)) {
          uVar9 = (uint)*(byte *)(task + 0x28);
          for (iVar7 = 0; (uVar9 != 0 && (iVar7 < 9)); iVar7 = iVar7 + 1) {
            if (vehicle_cells[iVar7] != -1) {
              uVar9 = uVar9 - 1;
            }
          }
          if (iVar7 == 9) {
            iVar7 = 0;
          }
          if (iVar7 < 9) {
            piVar10 = vehicle_cells + iVar7;
            do {
              if (*piVar10 != -1) break;
              piVar10 = piVar10 + 1;
              iVar7 = iVar7 + 1;
            } while (piVar10 < vehicle_cells + 9);
          }
          if (iVar7 == 9) {
            iVar7 = 0;
          }
          cell = (ushort)vehicle_cells[iVar7] & 0xfefe;
          point[0] = ((cell & 0xfe) + 1) * 0x100;
          point[1] = ((cell >> 8) + 1) * 0x100;
          order_walk_to(person,(uint *)point);
          *(char *)(task + 0x28) = *(char *)(task + 0x28) + '\x01';
          assign_person_to_task(person,0);
          assign_vehicle_to_task(vehicle,0);
        }
      }
    }
LAB_004cebdc:
    person = (T_person *)person->next_in_list;
  } while( true );
}
