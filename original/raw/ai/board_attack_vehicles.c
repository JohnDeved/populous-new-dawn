#include "../original.h"

// 004d1d90
/* Send the group into its vehicles; true when all are full */

undefined4 board_attack_vehicles(T_tribe *tribe,int param_2,int param_3)

{
  T_building *pbVar1;
  T_vehicle *pvVar2;
  T_person *ppVar3;
  T_vehicle *vehicle;
  bool bVar4;
  char cVar5;
  byte bVar6;
  ushort uVar7;
  int iVar8;
  undefined3 extraout_var;
  uint uVar9;
  undefined3 extraout_var_00;
  undefined3 extraout_var_01;
  T_vehicle *vehicle_00;
  char *pcVar10;
  byte bVar11;
  uint uVar12;
  T_person *ppVar13;
  T_building *object;
  T_person *person;
  undefined2 local_20;
  undefined2 local_1e;
  struct __attribute__((packed)) { undefined4 local_18; int local_14; uint local_10; ushort * local_c; int local_8; int local_4; } frame_18;

  frame_18.local_8 = 0;
  frame_18.local_4 = 0;
  ppVar13 = tribe->people;
  vehicle = (T_vehicle *)objects_active;
  do {
    if (vehicle == (T_vehicle *)0x0) {
      if (frame_18.local_8 == frame_18.local_4) {
        ppVar13 = tribe->people;
        if (ppVar13 != (T_person *)0x0) {
          do {
            bVar6 = is_person_in_task((T_building *)ppVar13,param_2 + 1);
            if ((CONCAT31(extraout_var_01,bVar6) != 0) && (ppVar13->vehicle == 0)) {
              assign_person_to_task(ppVar13,0);
            }
            ppVar13 = (T_person *)ppVar13->next_in_list;
          } while (ppVar13 != (T_person *)0x0);
        }
        return 1;
      }
      return 0;
    }
    if ((vehicle->class == 4) && (tribe->index == vehicle->tribe)) {
      uVar12 = param_2 + 1;
      iVar8 = is_vehicle_in_task(vehicle,uVar12);
      if (iVar8 != 0) {
        frame_18.local_4 = frame_18.local_4 + 1;
        cVar5 = vehicle_boardable((T_object *)vehicle);
        if (cVar5 == '\0') {
          person = (T_person *)0x0;
          if (((vehicle->seats[0] != 0) &&
              (ppVar3 = (T_person *)object_by_id[vehicle->seats[0]], (ppVar3->flags2 & 1) == 0)) &&
             (ppVar3->class != 0)) {
            person = ppVar3;
          }
          if (person == (T_person *)0x0) {
            assign_vehicle_to_task(vehicle,0);
          }
          else {
            if (param_3 == 1) {
              frame_18.local_14 = 0;
              uVar7 = computer_base_cell(tribe);
              iVar8 = find_route_to_cell((T_object *)person,uVar7);
              if ((iVar8 != 0) && ((game_state.routes[iVar8].flags & 1) != 0)) {
                uVar9 = (uint)game_state.routes[iVar8].point_count;
                uVar12 = uVar9 - 1;
                if (-1 < (int)uVar12) {
                  pcVar10 = (char *)(iVar8 * 0x6d + 0x955c37 + uVar12 * 4);
                  do {
                    if (*pcVar10 != '\0') {
                      if (uVar9 - uVar12 == 1) {
                        bVar6 = game_state.routes[iVar8].points[uVar12].x;
                        bVar11 = game_state.routes[iVar8].points[uVar12].y;
                      }
                      else {
                        bVar6 = game_state.routes[iVar8].points[uVar12 + 1].x;
                        bVar11 = game_state.routes[iVar8].points[uVar12 + 1].y;
                      }
                      frame_18.local_14 = 1;
                      local_1e = CONCAT11(bVar11,bVar6);
                      break;
                    }
                    pcVar10 = pcVar10 + -4;
                    uVar12 = uVar12 - 1;
                  } while (uVar12 < 0x80000000);
                }
              }
              if (frame_18.local_14 == 0) {
                assign_vehicle_to_task(vehicle,0);
                goto LAB_004d214b;
              }
              bVar6 = (byte)(local_1e >> 8);
              uVar7 = local_1e;
            }
            else {
              uVar7 = computer_base_cell(tribe);
              bVar6 = (byte)(uVar7 >> 8);
            }
            frame_18.local_18 = CONCAT22((ushort)(bVar6 & 0xfe) << 8,(uVar7 & 0xfe) << 8);
            order_walk_to(person,&frame_18.local_18);
          }
        }
        else {
          find_vehicle_exit((T_object *)vehicle,(ushort *)&frame_18.local_18);
          frame_18.local_14 = 0xc;
          frame_18.local_c = vehicle->seats;
          do {
            object = (T_building *)0x0;
            if (((*frame_18.local_c != 0) &&
                (pbVar1 = (T_building *)object_by_id[*frame_18.local_c], (pbVar1->flags2 & 1) == 0)) &&
               (pbVar1->class != 0)) {
              object = pbVar1;
            }
            if (((object != (T_building *)0x0) &&
                (bVar6 = is_person_in_task(object,uVar12), CONCAT31(extraout_var,bVar6) == 0)) &&
               (iVar8 = launch_vehicle_person(vehicle,object,&frame_18.local_18), iVar8 != 0)) {
              frame_18.local_10 = frame_18.local_18;
              local_20 = CONCAT11((char)(frame_18.local_18 >> 0x18),(char)(frame_18.local_18 >> 8));
              uVar9 = (local_20 & 0xfe) * 2 | local_20 & 0xfe00;
              if ((*(byte *)((int)&game_state.cells[0].flags + uVar9 * 4 + 1) & 2) != 0) {
                building_outside_point
                          ((T_building *)
                           object_by_id[(&game_state.cells[0].building)[uVar9 * 2] & 0x3ff],
                           (short *)&frame_18.local_10);
              }
              *(uint *)(iVar8 + 0x68) = frame_18.local_10;
              *(ushort *)(iVar8 + 0x68) = ((ushort)frame_18.local_10 & 0xfe00) + 0x100;
              *(ushort *)(iVar8 + 0x6a) = (*(ushort *)(iVar8 + 0x6a) & 0xfe00) + 0x100;
              *(byte *)(iVar8 + 0x82) = *(byte *)(iVar8 + 0x82) & 0xf0;
              *(undefined1 *)(iVar8 + 0x82) = 0;
              *(uint *)(iVar8 + 0xc) = *(uint *)(iVar8 + 0xc) | 0x10;
            }
            frame_18.local_c = frame_18.local_c + 1;
            frame_18.local_14 = frame_18.local_14 + -1;
          } while (frame_18.local_14 != 0);
          frame_18.local_14 = (int)unit_type_array_vehicle[param_3].seats -
                     (int)(char)vehicle->passenger_count;
          if (frame_18.local_14 != 0) {
            do {
              bVar4 = false;
              while ((ppVar13 != (T_person *)0x0 && (!bVar4))) {
                bVar6 = is_person_in_task((T_building *)ppVar13,uVar12);
                bVar4 = false;
                if ((CONCAT31(extraout_var_00,bVar6) != 0) &&
                   (iVar8 = has_active_order(ppVar13,0x16), iVar8 == 0)) {
                  uVar7 = ppVar13->vehicle;
                  if (uVar7 == 0) {
                    iVar8 = is_not_being_converted((T_object *)ppVar13);
                    if (iVar8 != 0) {
LAB_004d1fcb:
                      bVar4 = true;
                      order_board_vehicle(ppVar13,(T_object *)vehicle);
                    }
                  }
                  else {
                    vehicle_00 = (T_vehicle *)0x0;
                    if (((uVar7 != 0) &&
                        (pvVar2 = (T_vehicle *)object_by_id[uVar7], (pvVar2->flags2 & 1) == 0)) &&
                       (pvVar2->class != 0)) {
                      vehicle_00 = pvVar2;
                    }
                    if ((vehicle_00 != (T_vehicle *)0x0) &&
                       (iVar8 = is_vehicle_in_task(vehicle_00,uVar12), iVar8 == 0))
                    goto LAB_004d1fcb;
                  }
                }
                ppVar13 = (T_person *)ppVar13->next_in_list;
              }
              frame_18.local_14 = frame_18.local_14 + -1;
            } while (frame_18.local_14 != 0);
            frame_18.local_14 = 0;
          }
        }
LAB_004d214b:
        if (unit_type_array_vehicle[param_3].seats == vehicle->passenger_count) {
          frame_18.local_8 = frame_18.local_8 + 1;
        }
      }
    }
    vehicle = (T_vehicle *)vehicle->next;
  } while( true );
}
