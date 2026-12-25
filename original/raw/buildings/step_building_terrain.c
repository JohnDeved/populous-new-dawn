#include "../original.h"

// 00408080
/* Average the ground under a building; settle, flood or collapse */

void step_building_terrain(T_building *building)

{
  uint *puVar1;
  byte bVar2;
  byte bVar3;
  ushort uVar4;
  bool bVar5;
  uint uVar6;
  char cVar7;
  T_shape_entry *psVar8;
  int iVar9;
  uint uVar10;
  int iVar11;
  T_object *poVar12;
  int iVar13;
  byte *pbVar14;
  byte bVar15;
  T_object *poVar16;
  ushort *puVar17;
  undefined2 local_344;
  undefined2 local_342;
  undefined4 local_340;
  uint local_334;
  int local_330;
  uint local_32c;
  int local_328;
  int local_324;
  undefined4 local_320;

  bVar15 = 0;
  local_324 = 0;
  if (building->state != 3) {
    bVar5 = false;
    bVar2 = building->model;
    if (((building->counter & 3) == 0) || ((unit_type_array_building[bVar2].flags & 0x8000) != 0)) {
      bVar5 = true;
    }
    if (bVar5) {
      if (((building->tribe == player_tribe) &&
          ((unit_type_array_building[bVar2].flags & 0x1000) != 0)) && (building->smoke != 0)) {
        poVar16 = object_by_id[building->smoke];
        poVar12 = (T_object *)0x0;
        if (((poVar16->flags2 & 1) == 0) && (poVar16->class != 0)) {
          poVar12 = poVar16;
        }
        if (poVar12 != (T_object *)0x0) {
          delete_object(poVar12);
          building->smoke = 0;
        }
      }
      psVar8 = shapes + objs0_mem[(short)building->sprite].shapes
                        [(short)((int)((int)(short)building->angle +
                                      ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      PART(local_320,0,2) =
           CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8)) & 0xfefe;
      PART(local_344,0,1) = (char)(ushort)local_320;
      PART(local_344,0,1) = (char)local_344 - psVar8->origin_x;
      PART(local_344,1,1) = (char)((ushort)local_320 >> 8);
      local_344 = CONCAT11(PART(local_344,1,1) - psVar8->origin_y,(char)local_344);
      iVar9 = 0;
      local_340 = (byte *)0x0;
      local_330 = 0;
      pbVar14 = psVar8->mask;
      local_320 = (uint)psVar8->width;
      uVar10 = (uint)psVar8->depth;
      uVar4 = local_344;
      while (uVar6 = local_320, uVar10 != 0) {
        for (; PART(local_342,1,1) = (char)(uVar4 >> 8), uVar6 != 0; uVar6 = uVar6 - 1) {
          if ((*pbVar14 & 2) != 0) {
            local_340 = (byte *)((int)local_340 + 1);
            iVar13 = (int)(&game_state.cells[0].height)[((uVar4 & 0xfe) * 2 | uVar4 & 0xfe00) * 2];
            iVar9 = iVar9 + iVar13;
            if (iVar13 < 1) {
              local_330 = local_330 + 1;
            }
          }
          PART(local_342,0,1) = (char)uVar4;
          local_342 = CONCAT11(PART(local_342,1,1),(char)local_342 + '\x02');
          pbVar14 = pbVar14 + 1;
          uVar4 = local_342;
        }
        local_342 = CONCAT11(PART(local_342,1,1) + '\x02',(char)local_344);
        uVar10 = uVar10 - 1;
        uVar4 = local_342;
        local_334 = uVar10;
      }
      if (((building->model != 0xd) && (building->model != 0xe)) && (local_340 != (byte *)0x0)) {
        iVar9 = iVar9 / (int)local_340;
        if (iVar9 < 1) {
          iVar9 = 1;
        }
        building->height = (short)iVar9;
      }
      if ((unit_type_array_building[bVar2].flags & 0x8000) == 0) {
        if (building->flooded_corners != local_330) {
          building->collapse_timer = 8;
          building->flooded_corners = (short)local_330;
        }
        if (1 < building->collapse_timer) {
          building->collapse_timer = building->collapse_timer + -1;
        }
        if ((int)((int)local_340 * 0x14 + ((int)local_340 * 0x14 >> 0x1f & 0x1fU)) >> 5 < local_330)
        {
          bVar15 = 2;
        }
      }
      else if (building->height < 1) {
        building->height = 1;
      }
      local_328 = 0;
      local_320 = (uint)building->height;
      local_342 = local_344;
      local_340 = psVar8->mask;
      local_32c = (uint)psVar8->width;
      bVar3 = psVar8->depth;
      if (bVar3 != 0) {
        do {
          if (bVar15 != 0) goto LAB_00408805;
          local_330 = 0;
          if (0 < (int)local_32c) {
            do {
              if (bVar15 != 0) break;
              if ((*local_340 & 2) != 0) {
                iVar9 = local_320;
                if ((((*local_340 & 0x80) != 0) && (0xc < building->model)) &&
                   (building->model < 0xf)) {
                  iVar9 = 0;
                }
                uVar10 = (local_342 & 0xfe) * 2 | local_342 & 0xfe00;
                iVar13 = (int)(&game_state.cells[0].height)[uVar10 * 2];
                iVar11 = iVar13 - iVar9;
                if (iVar11 != 0) {
                  local_324 = 1;
                  if (iVar13 < iVar9) {
                    iVar11 = -iVar11;
                  }
                  if (unit_type_array_building[bVar2].collapse_error < iVar11) {
                    bVar15 = 1;
                  }
                  else {
                    bVar5 = false;
                    if ((building->collapse_timer < 2) ||
                       ((&game_state.cells[0].height)[uVar10 * 2] != 0)) {
                      bVar5 = true;
                    }
                    if (bVar5) {
                      step_terrain_height(uVar10 * 4 + 0x8a03e4,iVar9,
                                          unit_type_array_building[bVar2].settle_step,1);
                    }
                  }
                }
              }
              local_330 = local_330 + 1;
              local_340 = local_340 + 1;
              local_342 = CONCAT11(PART(local_342,1,1),(char)local_342 + '\x02');
            } while (local_330 < (int)local_32c);
          }
          local_328 = local_328 + 1;
          local_342 = CONCAT11(PART(local_342,1,1) + '\x02',(char)local_344);
        } while (local_328 < (int)(uint)bVar3);
      }
      if (bVar15 == 0) {
        if (local_324 == 0) {
          local_342 = local_344;
          pbVar14 = psVar8->mask;
          local_328 = 0;
          bVar15 = psVar8->width;
          local_320 = (uint)psVar8->depth;
          if (local_320 != 0) {
            do {
              iVar9 = 0;
              if (bVar15 != 0) {
                do {
                  if ((*pbVar14 & 2) != 0) {
                    puVar1 = &game_state.cells[0].flags +
                             ((local_342 & 0xfe) * 2 | local_342 & 0xfe00);
                    *puVar1 = *puVar1 & 0xfffdffff;
                  }
                  iVar9 = iVar9 + 1;
                  pbVar14 = pbVar14 + 1;
                  local_342 = CONCAT11(PART(local_342,1,1),(char)local_342 + '\x02');
                } while (iVar9 < (int)(uint)bVar15);
              }
              local_328 = local_328 + 1;
              local_342 = CONCAT11(PART(local_342,1,1) + '\x02',(char)local_344);
            } while (local_328 < (int)local_320);
          }
          building->collapse_timer = 0;
          building->flags2 = building->flags2 & 0xfffffffb;
          if ((building->annex != 0) &&
             (poVar16 = object_by_id[building->annex], poVar16 != (T_object *)0x0)) {
            poVar16->flags2 = poVar16->flags2 & 0xfffffffb;
            iVar9 = calc_point_height(poVar16->x,poVar16->y);
            poVar16->height = (short)iVar9;
            poVar16->flags4 = poVar16->flags4 & 0xfffffbff;
          }
          if ((building->model == 0xd) || (building->model == 0xe)) {
            PART(local_320,0,2) = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
            bVar5 = false;
            for (poVar16 = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [(((ushort)local_320 & 0xfe) * 2 | (ushort)local_320 & 0xfe00) *
                                    2]]; poVar16 != (T_object *)0x0;
                poVar16 = object_by_id[poVar16->cell_next]) {
              if ((poVar16->class == 7) && (poVar16->model == 0x53)) {
                bVar5 = true;
                break;
              }
            }
            if (!bVar5) {
              iVar13 = (int)(short)((int)((int)(short)building->angle +
                                         ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
              iVar9 = (int)objs0_mem[(short)building->sprite].shapes[iVar13];
              local_340 = (byte *)(CONCAT31(((B3 *)((uint8_t *)&(local_340) + 1))->v,(char)(building->anchor_x >> 8)) &
                                  0xfffffffe);
              local_340 = (byte *)(CONCAT22(PART(local_340,2,2),
                                            CONCAT11((char)(building->anchor_y >> 8),(char)local_340
                                                    )) & 0xfffffeff);
              PART(local_340,0,2) =
                   CONCAT11(PART(local_340,1,1) - shapes[iVar9].origin_y,
                            (char)local_340 - shapes[iVar9].origin_x);
              shape_cells(iVar9,local_340,&local_320,&local_334);
              cVar7 = dock_lane_is_clear(&local_320,local_334,iVar13);
              if (cVar7 == '\0') {
                create_object(7,0x53,building->tribe,(T_position *)&building->x);
                return;
              }
            }
          }
        }
        else {
          if (((building->model == 0xd) || (building->model == 0xe)) &&
             ((building->counter & 0x1f) == 0)) {
            PART(local_320,0,2) = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
            bVar5 = false;
            for (poVar16 = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [(((ushort)local_320 & 0xfe) * 2 | (ushort)local_320 & 0xfe00) *
                                    2]]; poVar16 != (T_object *)0x0;
                poVar16 = object_by_id[poVar16->cell_next]) {
              if ((poVar16->class == 7) && (poVar16->model == 0x53)) {
                bVar5 = true;
                break;
              }
            }
            if (!bVar5) {
              iVar13 = (int)(short)((int)((int)(short)building->angle +
                                         ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
              iVar9 = (int)objs0_mem[(short)building->sprite].shapes[iVar13];
              local_340 = (byte *)(CONCAT31(((B3 *)((uint8_t *)&(local_340) + 1))->v,(char)(building->anchor_x >> 8)) &
                                  0xfffffffe);
              local_340 = (byte *)(CONCAT22(PART(local_340,2,2),
                                            CONCAT11((char)(building->anchor_y >> 8),(char)local_340
                                                    )) & 0xfffffeff);
              PART(local_340,0,2) =
                   CONCAT11(PART(local_340,1,1) - shapes[iVar9].origin_y,
                            (char)local_340 - shapes[iVar9].origin_x);
              shape_cells(iVar9,local_340,&local_320,&local_334);
              cVar7 = dock_lane_is_clear(&local_320,local_334,iVar13);
              if (cVar7 == '\0') {
                create_object(7,0x53,building->tribe,(T_position *)&building->x);
              }
            }
          }
          if (building->inside != 0) {
            puVar17 = building->occupants;
            uVar4 = building->id;
            iVar9 = 6;
            do {
              poVar16 = (T_object *)0x0;
              if (((*puVar17 != 0) && (poVar12 = object_by_id[*puVar17], (poVar12->flags2 & 1) == 0)
                  ) && (poVar12->class != 0)) {
                poVar16 = poVar12;
              }
              if ((poVar16 != (T_object *)0x0) && ((poVar16->flags2 & 0x20000) != 0)) {
                PART(local_320,0,2) = CONCAT11((char)(poVar16->y >> 8),(char)(poVar16->x >> 8));
                if (((&game_state.cells[0].building)
                     [(((ushort)local_320 & 0xfe) * 2 | (ushort)local_320 & 0xfe00) * 2] & 0x3ff) ==
                    uVar4) {
                  iVar13 = calc_point_height(poVar16->x,poVar16->y);
                  poVar16->height = (short)iVar13;
                }
              }
              puVar17 = puVar17 + 1;
              iVar9 = iVar9 + -1;
            } while (iVar9 != 0);
            return;
          }
        }
      }
      else {
LAB_00408805:
        if ((building->flags2 & 0x100000) == 0) {
          empty_unit_function(building);
          building->state = 3;
          init_object_state((T_object *)building);
        }
        building->flags2 = building->flags2 | 0x40000000;
        building->substate = bVar15;
      }
    }
  }
  return;
}
