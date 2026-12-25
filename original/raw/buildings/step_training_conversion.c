#include "../original.h"

// 00405b80
/* Replace the person in a school by a new one of the right kind once the mana is there */

void step_training_conversion(T_building *building)

{
  byte *pbVar1;
  undefined1 *puVar2;
  sbyte sVar3;
  ushort uVar4;
  T_person *ppVar5;
  uint uVar6;
  ushort *puVar7;
  byte bVar8;
  T_object *poVar9;
  int iVar10;
  T_object *poVar11;
  T_object *poVar12;
  int iVar13;
  T_person *ppVar14;
  int *piVar15;
  bool bVar16;
  int local_78;
  int *local_74;
  undefined4 local_70;
  int local_6c;
  uint local_68;
  T_position local_64;
  T_unit_type_building *local_5c;
  uint local_58;
  T_position local_54;
  int local_4c;
  uint local_48;
  uint local_44;
  int local_40 [16];

  local_68 = 0;
  if ((building->building_flags & 0x80) == 0) {
    if (((building->counter & 0xf) == 0) && (building->inside != 0)) {
      poVar9 = (T_object *)0x0;
      if ((building->occupants[0] != 0) &&
         ((poVar11 = object_by_id[building->occupants[0]], (poVar11->flags2 & 1) == 0 &&
          (poVar11->class != 0)))) {
        poVar9 = poVar11;
      }
      if (poVar9 != (T_object *)0x0) {
        bVar8 = unit_type_array_building[building->model].product;
        if (((poVar9->model == bVar8) || (poVar9->model == 7)) && (building->queue_head != 0)) {
          poVar11 = object_by_id[building->queue_head];
          poVar12 = (T_object *)0x0;
          if (((poVar11->flags2 & 1) == 0) && (poVar11->class != 0)) {
            poVar12 = poVar11;
          }
          if (((poVar12 != (T_object *)0x0) && (poVar12->model != bVar8)) && (poVar12->model != 7)) {
            leave_building_slot((T_object *)building,(int)poVar9);
          }
          poVar11 = (T_object *)0x0;
          uVar4 = building->queue_head;
          if (((uVar4 != 0) && (poVar12 = object_by_id[uVar4], (poVar12->flags2 & 1) == 0)) &&
             (poVar12->class != 0)) {
            poVar11 = poVar12;
          }
          bVar16 = false;
          while (poVar11 != (T_object *)0x0) {
            if (bVar16) goto LAB_00406575;
            bVar16 = poVar11->model != bVar8;
            puVar2 = &poVar11->field_0x85;
            poVar11 = (T_object *)0x0;
            if (((*(ushort *)puVar2 != 0) &&
                (poVar12 = object_by_id[*(ushort *)puVar2], (poVar12->flags2 & 1) == 0)) &&
               (poVar12->class != 0)) {
              poVar11 = poVar12;
            }
          }
          if (bVar16) {
LAB_00406575:
            poVar11 = (T_object *)0x0;
            if (((uVar4 != 0) && (poVar12 = object_by_id[uVar4], (poVar12->flags2 & 1) == 0)) &&
               (poVar12->class != 0)) {
              poVar11 = poVar12;
            }
            while ((poVar11 != (T_object *)0x0 && (poVar11->model == bVar8))) {
              poVar12 = (T_object *)0x0;
              poVar11->substate = 0;
              poVar11->flags2 = poVar11->flags2 | 0x40000000;
              puVar2 = &poVar11->field_0x85;
              poVar11 = poVar12;
              if ((*(ushort *)puVar2 != 0) &&
                 ((poVar12 = object_by_id[*(ushort *)puVar2], (poVar12->flags2 & 1) == 0 &&
                  (poVar12->class != 0)))) {
                poVar11 = poVar12;
              }
            }
            pbVar1 = (byte *)((int)&building->building_flags + 1);
            *pbVar1 = *pbVar1 | 0x20;
            leave_building_slot((T_object *)building,(int)poVar9);
          }
        }
      }
    }
  }
  else {
    local_5c = unit_type_array_building + building->model;
    open_activity_panel(building);
    if ((building->training_cost == 0) || ((building->counter & 0xf) == 0)) {
      bVar8 = building->model;
      local_74 = (int *)0x0;
      local_68 = 1;
      iVar13 = 0;
      PART(local_64,0,4) =
           SEXT24((short)person_types[unit_type_array_building[bVar8].product].population_value);
      iVar10 = 0;
      if (building->inside != 0) {
        if (unit_type_array_building[bVar8].slots != 0) {
          puVar7 = building->occupants;
          uVar6 = (uint)unit_type_array_building[bVar8].slots;
          do {
            poVar9 = (T_object *)0x0;
            if (((*puVar7 != 0) && (poVar11 = object_by_id[*puVar7], (poVar11->flags2 & 1) == 0)) &&
               (poVar11->class != 0)) {
              poVar9 = poVar11;
            }
            if ((poVar9 != (T_object *)0x0) &&
               (poVar9->model != unit_type_array_building[bVar8].product)) {
              iVar13 = iVar13 + (short)person_types[poVar9->model].population_value;
            }
            puVar7 = puVar7 + 1;
            uVar6 = uVar6 - 1;
          } while (uVar6 != 0);
        }
        if ((int)PART(local_64,0,4) <= iVar13) {
          iVar10 = iVar13;
        }
      }
      training_cost(building,&local_74,(uint)unit_type_array_building[bVar8].product,
                    iVar10 / (int)PART(local_64,0,4));
      if (0xffff < (int)local_74) {
        local_74 = (int *)0xffff;
      }
      building->training_cost = (ushort)local_74;
    }
    if (building->training_cost <= building->stored_mana) {
      building->stored_mana = building->training_cost;
      iVar10 = 0;
      local_6c = 0;
      if (building->inside != 0) {
        bVar8 = building->model;
        if (unit_type_array_building[bVar8].slots != 0) {
          puVar7 = building->occupants;
          uVar6 = (uint)unit_type_array_building[bVar8].slots;
          do {
            poVar9 = (T_object *)0x0;
            if (((*puVar7 != 0) && (poVar11 = object_by_id[*puVar7], (poVar11->flags2 & 1) == 0)) &&
               (poVar11->class != 0)) {
              poVar9 = poVar11;
            }
            if ((poVar9 != (T_object *)0x0) &&
               (unit_type_array_building[bVar8].product != poVar9->model)) {
              iVar10 = iVar10 + (short)person_types[poVar9->model].population_value;
            }
            puVar7 = puVar7 + 1;
            uVar6 = uVar6 - 1;
          } while (uVar6 != 0);
        }
        if ((short)person_types[unit_type_array_building[bVar8].product].population_value <= iVar10)
        {
          local_6c = iVar10;
        }
      }
      if (local_6c != 0) {
        piVar15 = local_40;
        for (iVar10 = 0x10; iVar10 != 0; iVar10 = iVar10 + -1) {
          *piVar15 = 0;
          piVar15 = piVar15 + 1;
        }
        sVar3 = objs0_mem[(short)building->sprite].shapes
                [(short)((int)((int)(short)building->angle +
                              ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
        local_54.x = building->anchor_x + (ushort)shapes[sVar3].origin_x * -0x100 +
                     shapes[sVar3].inside_x * 0x40;
        local_54.height = 0;
        local_54.y = building->anchor_y + (ushort)shapes[sVar3].origin_y * -0x100 +
                     shapes[sVar3].inside_y * 0x40;
        local_70 = CONCAT22(local_54.y,local_54.x);
        uVar4 = person_types[local_5c->product].population_value;
        local_58 = allocate_person_order();
        local_58 = local_58 & 0xffff;
        if (local_58 != 0) {
          if (building->class == 9) {
            building_plan_outside_point(building);
          }
          else {
            building_outside_point(building,(short *)&local_70);
          }
          local_64.x = (ushort)local_70;
          local_64.y = PART(local_70,2,2);
          local_64.height = 0;
          move_by_angle(&local_64,building->angle + 0x200 & 0x7ff,0x200);
          local_70 = CONCAT22(local_64.y,local_64.x);
          local_44 = local_70;
          fill_order((short)local_58,3,&local_44,0x20);
        }
        bVar8 = 0;
        sVar3 = building->inside;
        local_74 = (int *)CONCAT31(((B3 *)((uint8_t *)&(local_74) + 1))->v,sVar3);
        if ((sVar3 != 0) && (unit_type_array_building[building->model].slots != 0)) {
          puVar7 = building->occupants;
          uVar6 = (uint)unit_type_array_building[building->model].slots;
          do {
            poVar9 = (T_object *)0x0;
            if (((*puVar7 != 0) && (poVar11 = object_by_id[*puVar7], (poVar11->flags2 & 1) == 0)) &&
               (poVar11->class != 0)) {
              poVar9 = poVar11;
            }
            if ((poVar9 != (T_object *)0x0) && ((poVar9->flags4 & 0x800) != 0)) {
              bVar8 = bVar8 + 1;
            }
            puVar7 = puVar7 + 1;
            uVar6 = uVar6 - 1;
          } while (uVar6 != 0);
        }
        local_48 = (uint)bVar8;
        local_4c = local_6c / (int)(short)uVar4;
        PART(local_64,0,4) = local_6c - local_4c * (short)uVar4;
        if (local_68 == 0) {
          local_6c = 0;
          bVar8 = building->model;
          local_68 = (uint)unit_type_array_building[bVar8].product;
          iVar13 = 0;
          iVar10 = 0;
          if (sVar3 != 0) {
            if (unit_type_array_building[bVar8].slots != 0) {
              puVar7 = building->occupants;
              uVar6 = (uint)unit_type_array_building[bVar8].slots;
              do {
                poVar9 = (T_object *)0x0;
                if (((*puVar7 != 0) && (poVar11 = object_by_id[*puVar7], (poVar11->flags2 & 1) == 0)
                    ) && (poVar11->class != 0)) {
                  poVar9 = poVar11;
                }
                if ((poVar9 != (T_object *)0x0) &&
                   (poVar9->model != unit_type_array_building[bVar8].product)) {
                  iVar13 = iVar13 + (short)person_types[poVar9->model].population_value;
                }
                puVar7 = puVar7 + 1;
                uVar6 = uVar6 - 1;
              } while (uVar6 != 0);
            }
            if ((short)person_types[local_68].population_value <= iVar13) {
              iVar10 = iVar13;
            }
          }
          training_cost(building,&local_6c,local_68,
                        iVar10 / (int)(short)person_types[local_68].population_value);
          if (0xffff < local_6c) {
            local_6c = 0xffff;
          }
          building->training_cost = (ushort)local_6c;
        }
        if ((local_48 != 0) || (building->training_cost <= building->stored_mana)) {
          iVar13 = 0;
          local_78 = 0;
          iVar10 = local_4c + PART(local_64,0,4);
          if (0 < iVar10) {
            do {
              bVar8 = 2;
              if (iVar13 < local_4c) {
                bVar8 = local_5c->product;
              }
              *(int *)creation_args_top = (int)(short)local_54.x;
              *(int *)&creation_args_top->field_0x4 = (int)(short)local_54.y;
              creation_args_top->unit_ptr = (T_object *)(int)(short)building->angle;
              *(undefined4 *)&creation_args_top->field_0xc = 0;
              *(undefined4 *)&creation_args_top->field_0x10 = 0;
              has_creation_args = 1;
              creation_args_top = creation_args_top + 1;
              poVar9 = create_object(1,bVar8,building->tribe,&local_54);
              local_40[iVar13] = (int)poVar9;
              if (poVar9 == (T_object *)0x0) break;
              local_78 = local_78 + 1;
              if ((local_48 != 0) &&
                 (poVar9->flags4 = poVar9->flags4 | 0x800, poVar9->tribe == player_tribe)) {
                pbVar1 = (byte *)((int)&poVar9->render_flags + 1);
                *pbVar1 = *pbVar1 | 0x40;
              }
              iVar13 = iVar13 + 1;
            } while (iVar13 < iVar10);
          }
          if (iVar10 <= local_78) {
            if (local_48 == 0) {
              if (game_state.tribes[building->tribe].player_type == 1) {
                add_mana(game_state.tribes + building->tribe,(uint)building->stored_mana);
              }
              building->stored_mana = 0;
            }
            PART(local_64,0,4) = ZEXT14(local_78 == iVar10);
            iVar10 = 0;
            if (0 < local_78) {
              local_74 = local_40;
              do {
                local_68 = 1;
                if ((PART(local_64,0,4) != 0) && (uVar6 = (uint)local_5c->slots, iVar10 < (int)uVar6)) {
                  puVar7 = building->occupants + iVar10;
                  do {
                    if (*puVar7 != 0) break;
                    puVar7 = puVar7 + 1;
                    iVar10 = iVar10 + 1;
                  } while (iVar10 < (int)uVar6);
                  if (iVar10 < (int)uVar6) {
                    ppVar14 = (T_person *)0x0;
                    if (((building->occupants[iVar10] != 0) &&
                        (ppVar5 = (T_person *)object_by_id[building->occupants[iVar10]],
                        (ppVar5->flags2 & 1) == 0)) && (ppVar5->class != 0)) {
                      ppVar14 = ppVar5;
                    }
                    if ((ppVar14 != (T_person *)0x0) &&
                       (iVar13 = has_following_person_order(ppVar14), iVar13 != 0)) {
                      iVar13 = 0;
                      local_68 = 0;
                      uVar6 = (uint)ppVar14->order_cursor;
                      do {
                        uVar6 = uVar6 + 1;
                        if (7 < (int)uVar6) {
                          uVar6 = 0;
                        }
                        if (ppVar14->orders[uVar6] != 0) {
                          attach_person_order((T_person *)*local_74,ppVar14->orders[uVar6],
                                              (char)iVar13);
                        }
                        iVar13 = iVar13 + 1;
                      } while (iVar13 < 7);
                    }
                  }
                }
                if ((local_68 != 0) && (local_58 != 0)) {
                  attach_person_order((T_person *)*local_74,(ushort)local_58,'\0');
                }
                iVar13 = *local_74;
                local_74 = local_74 + 1;
                *(uint *)(iVar13 + 0xc) = *(uint *)(iVar13 + 0xc) | 0x10;
                local_78 = local_78 + -1;
              } while (local_78 != 0);
            }
            iVar10 = 0;
            if (local_5c->slots != 0) {
              puVar7 = building->occupants;
              do {
                ppVar14 = (T_person *)0x0;
                if (((*puVar7 != 0) &&
                    (ppVar5 = (T_person *)object_by_id[*puVar7], (ppVar5->flags2 & 1) == 0)) &&
                   (ppVar5->class != 0)) {
                  ppVar14 = ppVar5;
                }
                if ((ppVar14 != (T_person *)0x0) && (ppVar14->model != local_5c->product)) {
                  leave_building_slot((T_object *)building,(int)ppVar14);
                  clear_person_orders(ppVar14);
                  delete_object(ppVar14);
                }
                puVar7 = puVar7 + 1;
                iVar10 = iVar10 + 1;
              } while (iVar10 < (int)(uint)local_5c->slots);
            }
            building->training_cost = 0;
            pbVar1 = (byte *)((int)&building->building_flags + 1);
            *pbVar1 = *pbVar1 | 4;
            building->last_activity = game_state.turn;
            return;
          }
          if (0 < local_78) {
            piVar15 = local_40;
            do {
              iVar10 = *piVar15;
              piVar15 = piVar15 + 1;
              delete_object(iVar10);
              local_78 = local_78 + -1;
            } while (local_78 != 0);
            return;
          }
        }
      }
    }
  }
  return;
}
