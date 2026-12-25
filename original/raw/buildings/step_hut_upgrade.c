#include "../original.h"

// 004050c0
/* Hut growth: make the next hut, then remove the old one, or send someone for wood */

void step_hut_upgrade(T_building *building)

{
  sbyte *search;
  uint *puVar1;
  byte bVar2;
  sbyte sVar3;
  T_building_plan *plan;
  T_person *ppVar4;
  T_object *poVar5;
  bool bVar6;
  char cVar7;
  ushort uVar8;
  ushort order_index;
  ushort order_index_00;
  int iVar9;
  T_building *building_00;
  T_object *poVar10;
  ushort *puVar11;
  undefined1 uStack_20;
  undefined1 uStack_1f;
  undefined2 uStack_1e;
  uint local_1c;
  T_position local_18;
  T_object *local_10;
  undefined4 local_c;
  undefined4 local_8;
  undefined4 local_4;

  bVar6 = false;
  if (((building->counter & 0xf) == 0) &&
     (bVar2 = building->model, unit_type_array_building[bVar2].next_hut != 0)) {
    if (building->inside == 0) {
      building->flags3 = building->flags3 & 0xffffefff;
    }
    else {
      iVar9 = building->inside * 0x800;
      uVar8 = (short)(iVar9 + (iVar9 >> 0x1f & 0xffU) >> 8) + building->growth;
      building->growth = uVar8;
      if ((short)unit_type_array_building[bVar2].growth_needed <= (short)uVar8) {
        building->growth = unit_type_array_building[bVar2].growth_needed;
        iVar9 = missing_wood(building,(uint *)0x0,(int *)0x0,(int *)0x0,(byte *)0x0);
        if (iVar9 == 0) {
          bVar6 = true;
        }
      }
      if (bVar6) {
        local_8 = *(undefined4 *)(building->occupants + 2);
        local_c = *(undefined4 *)building->occupants;
        local_4 = *(undefined4 *)(building->occupants + 4);
        local_18.x = building->anchor_x;
        local_18.y = building->anchor_y;
        local_18.height = 0;
        *(int *)creation_args_top =
             (int)(short)((int)((int)(short)building->angle +
                               ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
        *(undefined4 *)&creation_args_top->field_0x4 = 0;
        creation_args_top->unit_ptr = (T_object *)0x2;
        *(int *)&creation_args_top->field_0xc = building->finished_model + 1;
        *(uint *)&creation_args_top->field_0x10 = (uint)building->annex;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        building_00 = (T_building *)
                      create_object(2,unit_type_array_building[bVar2].next_hut,building->tribe,
                                    &local_18);
        if (building_00 != (T_building *)0x0) {
          building->annex = 0;
          if ((building->flags3 & 0x40) == 0) {
            release_building(building);
            if (building->attacker != 0xff) {
              add_tribe_statistic(building->attacker,4,1);
            }
          }
          remove_object((T_object *)building);
          ensure_repair_plan(building_00);
          plan = (T_building_plan *)object_by_id[(short)building_00->plan];
          plan->timber = 0;
          change_plan_timber(plan,100);
          uVar8 = allocate_person_order();
          if (uVar8 != 0) {
            local_1c = CONCAT22(CONCAT11((char)(plan->y >> 8),(char)(plan->x >> 8)),plan->id) &
                       0xfefeffff;
            fill_order(uVar8,6,&local_1c,0x20);
            puVar11 = (ushort *)&local_c;
            do {
              if (*puVar11 != 0) {
                ppVar4 = (T_person *)object_by_id[*puVar11];
                ppVar4->flags2 = ppVar4->flags2 | 0x10;
                clear_person_orders(ppVar4);
                cVar7 = accepts_person_order(ppVar4,6);
                if (cVar7 != '\0') {
                  attach_person_order(ppVar4,uVar8,ppVar4->order_cursor);
                }
              }
              puVar11 = puVar11 + 1;
            } while (puVar11 < &stack0x00000000);
            return;
          }
        }
      }
      else if (((building->counter & 0x7f) == 0) &&
              (building->flags3 = building->flags3 & 0xffffefff,
              iVar9 = (short)unit_type_array_building[bVar2].growth_needed * 0xc,
              (int)(iVar9 + (iVar9 >> 0x1f & 0xfU)) >> 4 <= (int)(short)building->growth)) {
        iVar9 = missing_wood(building,(uint *)0x0,(int *)0x0,(int *)0x0,(byte *)0x0);
        if (iVar9 != 0) {
          iVar9 = 0;
          puVar11 = building->occupants;
          uStack_20 = 0;
          uStack_1f = 0;
          uStack_1e = 0;
          do {
            if (CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)) != 0) goto LAB_004053c8;
            poVar10 = (T_object *)0x0;
            if (((*puVar11 != 0) && (poVar5 = object_by_id[*puVar11], (poVar5->flags2 & 1) == 0)) &&
               (poVar5->class != 0)) {
              poVar10 = poVar5;
            }
            if (poVar10 != (T_object *)0x0) {
              cVar7 = accepts_person_order(poVar10,7);
              if (cVar7 != '\0') {
                uStack_20 = SUB41(poVar10,0);
                uStack_1f = (undefined1)((uint)poVar10 >> 8);
                uStack_1e = (undefined2)((uint)poVar10 >> 0x10);
              }
            }
            puVar11 = puVar11 + 1;
            iVar9 = iVar9 + 1;
          } while (iVar9 < 6);
          if (CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)) != 0) {
LAB_004053c8:
            uVar8 = building->angle;
            sVar3 = objs0_mem[(short)building->sprite].shapes
                    [(short)((int)((int)(short)uVar8 + ((int)(short)uVar8 >> 0x1f & 0x1ffU)) >> 9)];
            search = &building->wood_search;
            refresh_timber_search
                      (search,CONCAT11((char)((ushort)(((short)shapes[sVar3].outside_y +
                                                       (ushort)shapes[sVar3].origin_y * -4) * 0x40 +
                                                      building->anchor_y) >> 8),
                                       (char)((ushort)(((short)shapes[sVar3].outside_x +
                                                       (ushort)shapes[sVar3].origin_x * -4) * 0x40 +
                                                      building->anchor_x) >> 8)) & 0xfefe,uVar8,
                       (T_person *)CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)));
            if (*search != -1) {
              cVar7 = timber_available(*search,1);
              if (cVar7 == '\0') {
                building->flags3 = building->flags3 | 0x1000;
                return;
              }
              keep_timber_search(*search);
              cVar7 = timber_routes_checked(*search);
              if (cVar7 != '\0') {
                cVar7 = query_timber_search((int)*search,&local_10,
                                            (T_person *)
                                            CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)),1,1);
                if (cVar7 == '\0') {
                  uVar8 = allocate_person_order();
                  if (uVar8 != 0) {
                    order_index = allocate_person_order();
                    if (order_index != 0) {
                      order_index_00 = allocate_person_order();
                      if (order_index_00 != 0) {
                        PART(local_1c,0,2) = local_10->x;
                        PART(local_1c,2,2) = local_10->y;
                        fill_order(uVar8,7,&local_1c,0x20);
                        local_1c = CONCAT22(PART(local_1c,2,2),building->id);
                        fill_order(order_index,8,&local_1c,0x20);
                        local_1c = CONCAT22(CONCAT11((char)(building->y >> 8),
                                                     (char)(building->x >> 8)),building->id) &
                                   0xfefeffff;
                        fill_order(order_index_00,6,&local_1c,0x20);
                        ppVar4 = (T_person *)CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20));
                        puVar1 = &ppVar4->flags2;
                        *puVar1 = *puVar1 | 0x10;
                        clear_person_orders(ppVar4);
                        attach_person_order((T_person *)
                                            CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)),uVar8,
                                            '\0');
                        attach_person_order((T_person *)
                                            CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)),
                                            order_index,'\x01');
                        attach_person_order((T_person *)
                                            CONCAT22(uStack_1e,CONCAT11(uStack_1f,uStack_20)),
                                            order_index_00,'\x02');
                        return;
                      }
                    }
                  }
                }
                else if (cVar7 == '\x03') {
                  building->flags3 = building->flags3 | 0x1000;
                  return;
                }
              }
            }
          }
        }
      }
    }
  }
  return;
}
