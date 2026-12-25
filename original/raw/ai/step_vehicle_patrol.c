#include "../original.h"

// 004cf970
/* Task 27: Firewarriors in vehicles tour up to 4 markers */

void step_vehicle_patrol(T_tribe *param_1,int param_2)

{
  T_computer_task *pcVar1;
  sbyte sVar2;
  ushort uVar3;
  T_building *pbVar4;
  T_object *poVar5;
  T_vehicle *pvVar6;
  T_vehicle *vehicle;
  char cVar7;
  byte bVar8;
  undefined2 uVar9;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  undefined3 extraout_var_01;
  uint uVar10;
  undefined3 extraout_var_02;
  int iVar11;
  ushort *puVar12;
  short sVar13;
  T_building *pbVar14;
  T_object *poVar15;
  int iVar16;
  T_person *object;
  undefined2 local_1e;
  uint local_18;
  struct __attribute__((packed)) { int local_14; uint local_10; int local_c; int local_8; int local_4; } frame_14;

  pcVar1 = param_1->tasks + param_2;
  pcVar1->selected = pcVar1->selected + 1;
  switch(pcVar1->phase) {
  case 0:
    uVar3 = (ushort)pcVar1->requested;
    sVar2 = unit_type_array_vehicle[(byte)pcVar1->field_0x1d].seats;
    *(ushort *)&pcVar1->field_0x10 = uVar3;
    bVar8 = (byte)((longlong)(ulonglong)uVar3 / (longlong)(int)sVar2);
    pcVar1->field_0x19 = bVar8;
    if ((int)((uint)bVar8 * (int)sVar2) < (int)(uint)*(ushort *)&pcVar1->field_0x10) {
      pcVar1->field_0x19 = bVar8 + 1;
    }
    if ((short)(ushort)(byte)pcVar1->field_0x19 <=
        (short)param_1->vehicles_by_model[(byte)pcVar1->field_0x1d]) {
      pcVar1->phase = 2;
      pcVar1->selected = 0;
      pcVar1->field_0x1c = 0;
      return;
    }
    pcVar1->phase = 0x12;
    return;
  case 2:
    local_18 = 0;
    pvVar6 = (T_vehicle *)objects_active;
    while ((vehicle = (T_vehicle *)objects_active, pvVar6 != (T_vehicle *)0x0 &&
           ((int)local_18 < (int)(uint)(byte)pcVar1->field_0x19))) {
      if ((((pvVar6->class == 4) &&
           ((param_1->index == pvVar6->tribe && (pcVar1->field_0x1d == pvVar6->model)))) &&
          (iVar11 = vehicle_task(pvVar6), iVar11 == 0)) &&
         ((pvVar6->field_0xa3 == '\0' && (pvVar6->passenger_count != 0)))) {
        iVar11 = 0;
        frame_14.local_14 = 1;
        if (0 < unit_type_array_vehicle[pvVar6->model].seats) {
          puVar12 = pvVar6->seats;
          do {
            pbVar14 = (T_building *)0x0;
            if (((*puVar12 != 0) &&
                (pbVar4 = (T_building *)object_by_id[*puVar12], (pbVar4->flags2 & 1) == 0)) &&
               (pbVar4->class != 0)) {
              pbVar14 = pbVar4;
            }
            if ((pbVar14 != (T_building *)0x0) &&
               (((bVar8 = is_person_in_task(pbVar14,param_2 + 1), CONCAT31(extraout_var,bVar8) != 0
                 || (pbVar14->model != 6)) || ((person_state_types[pbVar14->state].flags & 8) == 0))
               )) {
              frame_14.local_14 = 0;
            }
            puVar12 = puVar12 + 1;
            iVar11 = iVar11 + 1;
          } while (iVar11 < unit_type_array_vehicle[pvVar6->model].seats);
        }
        if (frame_14.local_14 != 0) {
          iVar11 = 0;
          assign_vehicle_to_task(pvVar6,(byte)(param_2 + 1));
          local_18 = local_18 + 1;
          if (0 < unit_type_array_vehicle[pvVar6->model].seats) {
            puVar12 = pvVar6->seats;
            do {
              poVar15 = (T_object *)0x0;
              if (((*puVar12 != 0) && (poVar5 = object_by_id[*puVar12], (poVar5->flags2 & 1) == 0))
                 && (poVar5->class != 0)) {
                poVar15 = poVar5;
              }
              if (poVar15 != (T_object *)0x0) {
                assign_person_to_task(poVar15,param_2 + 1);
              }
              puVar12 = puVar12 + 1;
              iVar11 = iVar11 + 1;
            } while (iVar11 < unit_type_array_vehicle[pvVar6->model].seats);
          }
        }
      }
      pvVar6 = (T_vehicle *)pvVar6->next;
    }
    while ((vehicle != (T_vehicle *)0x0 && ((int)local_18 < (int)(uint)(byte)pcVar1->field_0x19))) {
      if ((vehicle->class == 4) &&
         (((param_1->index == vehicle->tribe && (pcVar1->field_0x1d == vehicle->model)) &&
          (vehicle->field_0xa3 == '\0')))) {
        if ((((vehicle->navigation_flags & 0x200) == 0) ||
            (cVar7 = vehicle_boardable((T_object *)vehicle), cVar7 == '\0')) &&
           (bVar8 = is_vehicle_at_home(param_1,(T_object *)vehicle),
           CONCAT31(extraout_var_00,bVar8) == 0)) {
          iVar11 = vehicle_task(vehicle);
          if ((iVar11 == 0) && (vehicle->passenger_count != 0)) {
            iVar11 = 0;
            if (0 < unit_type_array_vehicle[vehicle->model].seats) {
              puVar12 = vehicle->seats;
              iVar16 = (int)unit_type_array_vehicle[vehicle->model].seats;
              do {
                poVar15 = (T_object *)0x0;
                if (((*puVar12 != 0) && (poVar5 = object_by_id[*puVar12], (poVar5->flags2 & 1) == 0)
                    ) && (poVar5->class != 0)) {
                  poVar15 = poVar5;
                }
                if (poVar15 != (T_object *)0x0) {
                  if ((poVar15->model == 6) &&
                     ((*(uint *)&person_state_types[poVar15->state].flags & 8) != 0)) {
                    iVar11 = iVar11 + 1;
                  }
                  if ((*(uint *)&person_state_types[poVar15->state].flags & 8) == 0) {
                    iVar11 = -1000;
                  }
                }
                puVar12 = puVar12 + 1;
                iVar16 = iVar16 + -1;
              } while (iVar16 != 0);
            }
            if ((int)(uint)(*(ushort *)&pcVar1->field_0x10 >> 1) <= iVar11) {
              sVar13 = 0;
              frame_14.local_10 = param_2 + 1;
              iVar11 = 0;
              assign_vehicle_to_task(vehicle,(byte)frame_14.local_10);
              if (0 < unit_type_array_vehicle[vehicle->model].seats) {
                puVar12 = vehicle->seats;
                sVar13 = 0;
                do {
                  poVar15 = (T_object *)0x0;
                  if (((*puVar12 != 0) &&
                      (poVar5 = object_by_id[*puVar12], (poVar5->flags2 & 1) == 0)) &&
                     (poVar5->class != 0)) {
                    poVar15 = poVar5;
                  }
                  if (poVar15 != (T_object *)0x0) {
                    sVar13 = sVar13 + 1;
                    assign_person_to_task(poVar15,frame_14.local_10);
                  }
                  puVar12 = puVar12 + 1;
                  iVar11 = iVar11 + 1;
                } while (iVar11 < unit_type_array_vehicle[vehicle->model].seats);
              }
              *(short *)&pcVar1->field_0x10 = sVar13;
              local_18 = (uint)(byte)pcVar1->field_0x19;
            }
          }
        }
        else {
          iVar11 = vehicle_task(vehicle);
          if (iVar11 == 0) {
            if (vehicle->passenger_count == 0) {
              assign_vehicle_to_task(vehicle,(char)param_2 + 1);
              local_18 = local_18 + 1;
            }
            else {
              poVar15 = (T_object *)0x0;
              if (((vehicle->seats[0] != 0) &&
                  (poVar5 = object_by_id[vehicle->seats[0]], (poVar5->flags2 & 1) == 0)) &&
                 (poVar5->class != 0)) {
                poVar15 = poVar5;
              }
              if ((poVar15 != (T_object *)0x0) && (iVar11 = is_person_available(poVar15), iVar11 != 0)
                 ) {
                frame_14.local_10 = param_2 + 1;
                assign_vehicle_to_task(vehicle,(byte)frame_14.local_10);
                local_18 = local_18 + 1;
                find_vehicle_exit((T_object *)vehicle,(ushort *)&frame_14.local_c);
                frame_14.local_4 = 0;
                if (vehicle->passenger_count != 0) {
                  do {
                    iVar11 = 0;
                    frame_14.local_8 = 0;
                    if (0 < unit_type_array_vehicle[vehicle->model].seats) {
                      puVar12 = vehicle->seats;
                      do {
                        pbVar14 = (T_building *)0x0;
                        if (((*puVar12 != 0) &&
                            (pbVar4 = (T_building *)object_by_id[*puVar12], (pbVar4->flags2 & 1) == 0)
                            ) && (pbVar4->class != 0)) {
                          pbVar14 = pbVar4;
                        }
                        if ((pbVar14 != (T_building *)0x0) &&
                           (bVar8 = is_person_in_task(pbVar14,frame_14.local_10),
                           CONCAT31(extraout_var_01,bVar8) == 0)) {
                          if ((pbVar14->model == 6) &&
                             ((person_state_types[pbVar14->state].flags & 8) != 0)) {
                            assign_person_to_task(pbVar14,frame_14.local_10);
                            frame_14.local_4 = frame_14.local_4 + 1;
                          }
                          else {
                            frame_14.local_8 = 1;
                          }
                        }
                        puVar12 = puVar12 + 1;
                        iVar11 = iVar11 + 1;
                      } while (iVar11 < unit_type_array_vehicle[vehicle->model].seats);
                    }
                    if ((frame_14.local_8 != 0) &&
                       (iVar11 = launch_vehicle_person(vehicle,0,&frame_14.local_c), iVar11 != 0)) {
                      frame_14.local_14 = frame_14.local_c;
                      local_1e = CONCAT11((char)((uint)frame_14.local_c >> 0x18),(char)((uint)frame_14.local_c >> 8));
                      uVar10 = (local_1e & 0xfe) * 2 | local_1e & 0xfe00;
                      if ((*(byte *)((int)&game_state.cells[0].flags + uVar10 * 4 + 1) & 2) != 0) {
                        building_outside_point
                                  ((T_building *)
                                   object_by_id[(&game_state.cells[0].building)[uVar10 * 2] & 0x3ff]
                                   ,(short *)&frame_14.local_14);
                      }
                      *(int *)(iVar11 + 0x68) = frame_14.local_14;
                      *(ushort *)(iVar11 + 0x68) = ((ushort)frame_14.local_14 & 0xfe00) + 0x100;
                      *(ushort *)(iVar11 + 0x6a) = (*(ushort *)(iVar11 + 0x6a) & 0xfe00) + 0x100;
                      *(byte *)(iVar11 + 0x82) = *(byte *)(iVar11 + 0x82) & 0xf0;
                      *(undefined1 *)(iVar11 + 0x82) = 0;
                      *(uint *)(iVar11 + 0xc) = *(uint *)(iVar11 + 0xc) | 0x10;
                    }
                  } while ((char)vehicle->passenger_count != frame_14.local_4);
                }
              }
            }
          }
        }
      }
      vehicle = (T_vehicle *)vehicle->next;
    }
    if ((int)(uint)(byte)pcVar1->field_0x19 <= (int)local_18) {
      iVar11 = (int)unit_type_array_vehicle[(byte)pcVar1->field_0x1d].seats * local_18;
      if (iVar11 < (int)(uint)*(ushort *)&pcVar1->field_0x10) {
        *(short *)&pcVar1->field_0x10 = (short)iVar11;
      }
      pcVar1->phase = 3;
      *(undefined2 *)&pcVar1->remaining = 0;
      return;
    }
    pcVar1->phase = 10;
    return;
  case 3:
    acquire_task_selection(param_1,(int)pcVar1,4);
    return;
  case 4:
    uVar9 = computer_base_cell(param_1);
    object = param_1->people;
    if (object != (T_person *)0x0) {
      do {
        bVar8 = is_person_in_task((T_building *)object,param_2 + 1);
        if (CONCAT31(extraout_var_02,bVar8) != 0) {
          if ((object->flags2 & 0x100000) == 0) {
            object->previous_state = object->state;
            empty_unit_function(object);
            object->state = 0xe;
            init_object_state((T_object *)object);
          }
          object->flags4 = object->flags4 & 0xffffffbf;
          *(short *)&pcVar1->remaining = (short)pcVar1->remaining + 1;
        }
        object = (T_person *)object->next_in_list;
      } while (object != (T_person *)0x0);
    }
    iVar11 = (uint)*(ushort *)&pcVar1->field_0x10 - (int)(short)pcVar1->remaining;
    if (((0 < iVar11) &&
        (iVar11 = select_computer_people(param_1,6,6,0xffffffff,1,uVar9,0x47,iVar11,selected_people)
        , iVar11 != 0)) &&
       (*(short *)&pcVar1->remaining = (short)pcVar1->remaining + (short)iVar11, 0 < iVar11)) {
      puVar12 = selected_people + 1;
      do {
        poVar15 = object_by_id[*puVar12];
        poVar15->flags4 = poVar15->flags4 & 0xffffffbf;
        assign_person_to_task(poVar15,param_2 + 1);
        if ((poVar15->flags2 & 0x100000) == 0) {
          poVar15->field_0x7d = poVar15->state;
          empty_unit_function(poVar15);
          poVar15->state = 0xe;
          init_object_state(poVar15);
        }
        puVar12 = puVar12 + 2;
        iVar11 = iVar11 + -1;
      } while (iVar11 != 0);
    }
    end_selection(param_1,(int)pcVar1);
    if ((short)pcVar1->remaining == 0) {
      free_task_vehicles(param_1,param_2 + 1U);
      free_task_people(param_1,param_2 + 1U);
      pcVar1->phase = 10;
      return;
    }
    pcVar1->phase = 5;
    pcVar1->scratch = 0;
    param_1->command_delay = 0x14;
    return;
  case 5:
    iVar11 = count_active_tasks(param_1);
    pcVar1->scratch = pcVar1->scratch + iVar11;
    iVar11 = board_attack_vehicles(param_1,param_2,(uint)(byte)pcVar1->field_0x1d);
    if (iVar11 == 0) {
      pcVar1->phase = 6;
      return;
    }
    pcVar1->phase = 7;
    return;
  case 6:
    iVar11 = count_active_tasks(param_1);
    pcVar1->scratch = pcVar1->scratch + iVar11;
    iVar11 = wait_for_boarding(param_1,(int)pcVar1,param_2,pcVar1->scratch,5);
    if (iVar11 != 0) {
      pcVar1->phase = 7;
      return;
    }
    break;
  case 7:
    acquire_task_selection(param_1,(int)pcVar1,8);
    return;
  case 8:
    for (pvVar6 = (T_vehicle *)objects_active; pvVar6 != (T_vehicle *)0x0;
        pvVar6 = (T_vehicle *)pvVar6->next) {
      if (((pvVar6->class == 4) && (param_1->index == pvVar6->tribe)) &&
         (iVar11 = is_vehicle_in_task(pvVar6,param_2 + 1), iVar11 != 0)) {
        poVar15 = (T_object *)0x0;
        if (((pvVar6->seats[0] != 0) &&
            (poVar5 = object_by_id[pvVar6->seats[0]], (poVar5->flags2 & 1) == 0)) &&
           (poVar5->class != 0)) {
          poVar15 = poVar5;
        }
        if ((poVar15 != (T_object *)0x0) && ((poVar15->flags2 & 0x100000) == 0)) {
          poVar15->field_0x7d = poVar15->state;
          empty_unit_function(poVar15);
          poVar15->state = 0xe;
          init_object_state(poVar15);
        }
      }
    }
    pcVar1->phase = 9;
    return;
  case 9:
    if (pcVar1->field_0x23 != -1) {
      stage_order(param_1,3,0,level_header.markers[(char)pcVar1->field_0x23]);
    }
    if (pcVar1->field_0x24 != -1) {
      stage_order(param_1,3,0,level_header.markers[(char)pcVar1->field_0x24]);
    }
    if (pcVar1->field_0x25 != -1) {
      stage_order(param_1,3,0,level_header.markers[(char)pcVar1->field_0x25]);
    }
    if (pcVar1->travel != 0xff) {
      stage_order(param_1,3,0,level_header.markers[(char)pcVar1->travel]);
    }
    release_selection(param_1,(int)pcVar1);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    pcVar1->phase = 10;
    return;
  case 10:
    free_task_people(param_1,param_2 + 1U);
    for (pvVar6 = (T_vehicle *)objects_active; pvVar6 != (T_vehicle *)0x0;
        pvVar6 = (T_vehicle *)pvVar6->next) {
      if (((pvVar6->class == 4) && (param_1->index == pvVar6->tribe)) &&
         (iVar11 = is_vehicle_in_task(pvVar6,param_2 + 1U), iVar11 != 0)) {
        assign_vehicle_to_task(pvVar6,0);
      }
    }
    end_selection(param_1,(int)pcVar1);
    free_task(pcVar1);
  }
  return;
}
