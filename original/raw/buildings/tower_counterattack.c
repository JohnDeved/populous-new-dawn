#include "../original.h"

// 0040bd20
/* A tower with a Warrior sends free people in range against an enemy in range */

void tower_counterattack(T_building *building)

{
  sbyte sVar1;
  byte bVar2;
  T_person *ppVar3;
  T_object *poVar4;
  T_building *pbVar5;
  bool bVar6;
  bool bVar7;
  byte bVar8;
  char cVar9;
  ushort uVar10;
  uint in_EAX;
  int iVar11;
  undefined3 extraout_var;
  uint extraout_EAX;
  undefined3 extraout_var_00;
  uint3 uVar12;
  uint uVar13;
  T_object *poVar14;
  ushort *puVar15;
  T_order *poVar16;
  T_person *ppVar17;
  undefined2 local_1a;
  char local_18;
  char cStack_17;
  undefined2 local_16;
  int local_10;
  struct __attribute__((packed)) { uint local_c; uint local_8; ushort local_4; char local_2; char local_1; } frame_c;

  if (building->model == 4) {
    sVar1 = building->inside;
    in_EAX = CONCAT31((int3)(in_EAX >> 8),sVar1);
    if (sVar1 != 0) {
      ppVar17 = (T_person *)0x0;
      puVar15 = building->occupants;
      if (((*puVar15 != 0) && (ppVar3 = (T_person *)object_by_id[*puVar15], (ppVar3->flags2 & 1) == 0)
          ) && (ppVar3->class != 0)) {
        ppVar17 = ppVar3;
      }
      if ((ppVar17 != (T_person *)0x0) && (ppVar17->model == 3)) {
        local_10 = 0;
        PART(local_10,0,1) = 0;
        if ((sVar1 != 0) && (unit_type_array_building[4].slots != 0)) {
          uVar13 = (uint)unit_type_array_building[4].slots;
          do {
            poVar14 = (T_object *)0x0;
            if (((*puVar15 != 0) && (poVar4 = object_by_id[*puVar15], (poVar4->flags2 & 1) == 0)) &&
               (poVar4->class != 0)) {
              poVar14 = poVar4;
            }
            if (poVar14 != (T_object *)0x0) {
              iVar11 = (int)building->height;
              local_10 = (uint)person_types[poVar14->model].tower_radius +
                         ((int)(((((int)(iVar11 * 0x10000 +
                                        (iVar11 / 0x8001 + (iVar11 >> 0x1f) & 0x3ffU)) >> 10) * 0x32
                                 ) / 100) * (uint)person_types[poVar14->model].tower_radius) >> 0x10
                         );
            }
            puVar15 = puVar15 + 1;
            uVar13 = uVar13 - 1;
          } while (uVar13 != 0);
        }
        bVar8 = start_cell_search('\x02',0,0,(byte)local_10);
        in_EAX = CONCAT31(extraout_var,bVar8);
        if (bVar8 != 0) {
          sVar1 = building->tribe;
          bVar7 = false;
          PART(local_1a,0,1) = (byte)(building->x >> 8) & 0xfe;
          PART(local_1a,1,1) = (byte)(building->y >> 8) & 0xfe;
          do {
            cVar9 = next_search_cell(bVar8,&frame_c.local_8,&frame_c.local_c);
            if (cVar9 == '\0') break;
            local_16 = CONCAT11((char)frame_c.local_c * '\x02' + PART(local_1a,1,1),
                                (char)frame_c.local_8 * '\x02' + (byte)local_1a);
            uVar13 = (local_16 & 0xfe) * 2 | local_16 & 0xfe00;
            if ((terrain_categories[(&game_state.cells[0].category)[uVar13 * 4] & 0xf].kind & 2) ==
                0) {
              for (ppVar3 = (T_person *)
                            object_by_id[(short)(&game_state.cells[0].first_object)[uVar13 * 2]];
                  ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
                if (((((ppVar3->class == 1) && (ppVar3->tribe != sVar1)) &&
                     ((ppVar3->flags2 & 0x800000) == 0)) &&
                    ((ppVar3->vehicle == 0 && (ppVar3->state != 0x17)))) &&
                   ((person_state_types[ppVar3->state].flags & 0x400) == 0)) {
                  bVar6 = true;
                  if (((ppVar3->life < 1) || ((ppVar3->flags2 & 0x10000) != 0)) ||
                     (cVar9 = objects_allied((T_object *)ppVar3,(T_object *)ppVar17), cVar9 != '\0')) {
LAB_0040bfec:
                    bVar6 = false;
                  }
                  else {
                    if ((((ppVar17->tribe == ppVar3->tribe) || (ppVar3->tribe == -1)) ||
                        (iVar11 = spy_shows_tribe(ppVar3,(int)ppVar17->tribe), iVar11 != 0)) ||
                       ((iVar11 = spy_shows_tribe(ppVar17,(int)ppVar3->tribe), iVar11 != 0 ||
                        ((ppVar3->flags4 & 0x1000) != 0)))) goto LAB_0040bfec;
                    bVar2 = ppVar17->model;
                    if (bVar2 == 4) {
                      if (((((byte)game_state.game_flags & 2) != 0) || (ppVar3->model == 4)) ||
                         (ppVar3->model == 7)) goto LAB_0040bff1;
                      goto LAB_0040bfec;
                    }
                    if (bVar2 == 6) {
                      if ((((byte)game_state.game_flags & 2) != 0) && (ppVar3->model == 7))
                      goto LAB_0040bfec;
                    }
                    else if ((bVar2 != 8) && (ppVar3->model == 8)) goto LAB_0040bfec;
                  }
LAB_0040bff1:
                  if (bVar6) {
                    bVar7 = true;
                    break;
                  }
                }
              }
            }
          } while (!bVar7);
          end_cell_search(bVar8);
          in_EAX = extraout_EAX;
          if (bVar7) {
            bVar8 = start_cell_search('\x02',0,0,(byte)local_10);
            in_EAX = CONCAT31(extraout_var_00,bVar8);
            if (bVar8 != 0) {
              local_1a = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8)) & 0xfefe;
              cVar9 = next_search_cell(bVar8,&frame_c.local_8,&frame_c.local_c);
              while (cVar9 != '\0') {
                local_18 = (char)local_1a;
                cStack_17 = (char)(local_1a >> 8);
                local_16 = CONCAT11((char)frame_c.local_c * '\x02' + cStack_17,
                                    (char)frame_c.local_8 * '\x02' + local_18);
                uVar13 = (local_16 & 0xfe) * 2 | local_16 & 0xfe00;
                for (ppVar3 = (T_person *)
                              object_by_id[(short)(&game_state.cells[0].first_object)[uVar13 * 2]];
                    ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
                  if (((ppVar3->class == 1) && (ppVar3->tribe == sVar1)) && (ppVar17 != ppVar3)) {
                    ppVar3->flags3 = ppVar3->flags3 | 0x10;
                  }
                }
                uVar10 = (&game_state.cells[0].building)[uVar13 * 2] & 0x3ff;
                if (((uVar10 != 0) &&
                    ((*(byte *)((int)&game_state.cells[0].flags + uVar13 * 4 + 1) & 2) != 0)) &&
                   ((poVar14 = object_by_id[uVar10], poVar14 != (T_object *)0x0 &&
                    (((unit_type_array_building[poVar14->model].flags & 0x400) != 0 &&
                     (poVar14->tribe == sVar1)))))) {
                  poVar14->flags3 = poVar14->flags3 | 0x10;
                }
                cVar9 = next_search_cell(bVar8,&frame_c.local_8,&frame_c.local_c);
              }
              end_cell_search(bVar8);
              iVar11 = (int)sVar1;
              in_EAX = iVar11 * 0xc65;
              for (pbVar5 = game_state.tribes[iVar11].buildings; pbVar5 != (T_building *)0x0;
                  pbVar5 = (T_building *)pbVar5->next_in_list) {
                if ((pbVar5->flags3 & 0x10) != 0) {
                  pbVar5->flags3 = pbVar5->flags3 & 0xffffffef;
                  uVar13 = (uint)unit_type_array_building[pbVar5->model].slots;
                  if (uVar13 != 0) {
                    puVar15 = pbVar5->occupants;
                    do {
                      poVar14 = (T_object *)0x0;
                      if (((*puVar15 != 0) &&
                          (poVar4 = object_by_id[*puVar15], (poVar4->flags2 & 1) == 0)) &&
                         (poVar4->class != 0)) {
                        poVar14 = poVar4;
                      }
                      if (poVar14 != (T_object *)0x0) {
                        poVar14->flags3 = poVar14->flags3 | 0x10;
                      }
                      puVar15 = puVar15 + 1;
                      uVar13 = uVar13 - 1;
                    } while (uVar13 != 0);
                  }
                }
              }
              uVar10 = 0;
              for (ppVar17 = game_state.tribes[iVar11].people; ppVar17 != (T_person *)0x0;
                  ppVar17 = (T_person *)ppVar17->next_in_list) {
                in_EAX = ppVar17->flags3;
                if ((in_EAX & 0x10) != 0) {
                  ppVar17->flags3 = in_EAX & 0xffffffef;
                  uVar12 = (uint3)((in_EAX & 0xffffffef) >> 8);
                  in_EAX = CONCAT31(uVar12,1);
                  if ((person_state_types[ppVar17->state].flags & 0x1000) == 0) {
LAB_0040c29b:
                    in_EAX = (uint)uVar12 << 8;
                  }
                  else if (ppVar17->state == 10) {
                    poVar16 = (T_order *)0x0;
                    uVar13 = (uint)ppVar17->immediate_order;
                    if ((uVar13 != 0) ||
                       (uVar13 = (uint)ppVar17->orders[ppVar17->order_cursor], uVar13 != 0)) {
                      poVar16 = game_state.orders + uVar13;
                    }
                    if (((poVar16 != (T_order *)0x0) && ((poVar16->flags & 1) == 0)) &&
                       ((order_types[poVar16->command].flags & 0x800000) != 0)) goto LAB_0040c29b;
                  }
                  if ((char)in_EAX != '\0') {
                    if ((uVar10 == 0) && (uVar10 = allocate_person_order(), uVar10 != 0)) {
                      sVar1 = objs0_mem[(short)building->sprite].shapes
                              [(short)((int)((int)(short)building->angle +
                                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
                      frame_c.local_4 = CONCAT11((char)((ushort)(((short)shapes[sVar1].outside_y +
                                                         (ushort)shapes[sVar1].origin_y * -4) * 0x40
                                                        + building->anchor_y) >> 8),
                                         (char)((ushort)(((short)shapes[sVar1].outside_x +
                                                         (ushort)shapes[sVar1].origin_x * -4) * 0x40
                                                        + building->anchor_x) >> 8)) & 0xfefe;
                      frame_c.local_2 = (byte)local_10 * '\x02' + -4;
                      frame_c.local_1 = frame_c.local_2;
                      fill_order(uVar10,0x13,(uint *)&frame_c.local_4,0x32);
                    }
                    ppVar17->flags2 = ppVar17->flags2 | 0x10;
                    ppVar17->flags3 = ppVar17->flags3 & 0xfdffffff;
                    in_EAX = attach_person_order(ppVar17,uVar10,-1);
                    ppVar17->flags3 = ppVar17->flags3 | 0x2000000;
                  }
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
