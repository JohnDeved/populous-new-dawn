#include "../original.h"

// 00408080
/* Average the ground under a building; settle, flood or collapse */

void step_building_terrain(T_building *building)

{
  uint *puVar1;
  byte bVar2;
  byte rows;
  ushort uVar4;
  bool bVar5;
  uint uVar6;
  char clear;
  T_shape_entry *shape;
  int iVar9;
  uint uVar10;
  int iVar11;
  T_object *found;
  int iVar13;
  byte *mask_at;
  byte outcome;
  T_object *other;
  ushort *occupant;
  undefined2 corner;
  undefined2 at;
  int corners;
  byte *mask;
  undefined2 here;
  int cell_count;
  int local_330;
  uint columns;
  int row;
  int moving;
  int width;
  int level;
  struct { T_cell *cell; ushort at; ushort mask; } cells [100];

  outcome = 0;
  moving = 0;
  if (building->state != 3) {
    bVar5 = false;
    bVar2 = building->model;
    if (((building->counter & 3) == 0) || ((unit_type_array_building[bVar2].flags & 0x8000) != 0)) {
      bVar5 = true;
    }
    if (bVar5) {
      if (((building->tribe == player_tribe) &&
          ((unit_type_array_building[bVar2].flags & 0x1000) != 0)) && (building->smoke != 0)) {
        other = object_by_id[building->smoke];
        found = (T_object *)0x0;
        if (((other->flags2 & 1) == 0) && (other->class != 0)) {
          found = other;
        }
        if (found != (T_object *)0x0) {
          delete_object(found);
          building->smoke = 0;
        }
      }
      shape = shapes + objs0_mem[(short)building->sprite].shapes
                        [(short)((int)((int)(short)building->angle +
                                      ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      here = CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8)) & 0xfefe;
      corner = CONCAT11((char)(here >> 8) - shape->origin_y,(char)here - shape->origin_x);
      iVar9 = 0;
      corners = 0;
      local_330 = 0;
      mask_at = shape->mask;
      width = (uint)shape->width;
      uVar10 = (uint)shape->depth;
      uVar4 = corner;
      while (uVar6 = width, uVar10 != 0) {
        for (; PART(at,1,1) = (char)(uVar4 >> 8), uVar6 != 0; uVar6 = uVar6 - 1) {
          if ((*mask_at & 2) != 0) {
            corners = corners + 1;
            iVar13 = (int)(&game_state.cells[0].height)[((uVar4 & 0xfe) * 2 | uVar4 & 0xfe00) * 2];
            iVar9 = iVar9 + iVar13;
            if (iVar13 < 1) {
              local_330 = local_330 + 1;
            }
          }
          PART(at,0,1) = (char)uVar4;
          at = CONCAT11(PART(at,1,1),(char)at + '\x02');
          mask_at = mask_at + 1;
          uVar4 = at;
        }
        at = CONCAT11(PART(at,1,1) + '\x02',(char)corner);
        uVar10 = uVar10 - 1;
        uVar4 = at;
      }
      if (((building->model != 0xd) && (building->model != 0xe)) && (corners != 0)) {
        iVar9 = iVar9 / corners;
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
        if ((int)(corners * 0x14 + (corners * 0x14 >> 0x1f & 0x1fU)) >> 5 < local_330)
        {
          outcome = 2;
        }
      }
      else if (building->height < 1) {
        building->height = 1;
      }
      row = 0;
      level = (int)building->height;
      at = corner;
      mask = shape->mask;
      columns = (uint)shape->width;
      rows = shape->depth;
      if (rows != 0) {
        do {
          if (outcome != 0) goto LAB_00408805;
          local_330 = 0;
          if (0 < (int)columns) {
            do {
              if (outcome != 0) break;
              if ((*mask & 2) != 0) {
                iVar9 = level;
                if ((((*mask & 0x80) != 0) && (0xc < building->model)) &&
                   (building->model < 0xf)) {
                  iVar9 = 0;
                }
                uVar10 = (at & 0xfe) * 2 | at & 0xfe00;
                iVar13 = (int)(&game_state.cells[0].height)[uVar10 * 2];
                iVar11 = iVar13 - iVar9;
                if (iVar11 != 0) {
                  moving = 1;
                  if (iVar13 < iVar9) {
                    iVar11 = -iVar11;
                  }
                  if (unit_type_array_building[bVar2].collapse_error < iVar11) {
                    outcome = 1;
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
              mask = mask + 1;
              at = CONCAT11(PART(at,1,1),(char)at + '\x02');
            } while (local_330 < (int)columns);
          }
          row = row + 1;
          at = CONCAT11(PART(at,1,1) + '\x02',(char)corner);
        } while (row < (int)(uint)rows);
      }
      if (outcome == 0) {
        if (moving == 0) {
          at = corner;
          mask_at = shape->mask;
          row = 0;
          columns = (uint)shape->width;
          rows = shape->depth;
          if (rows != 0) {
            do {
              iVar9 = 0;
              if (columns != 0) {
                do {
                  if ((*mask_at & 2) != 0) {
                    puVar1 = &game_state.cells[0].flags +
                             ((at & 0xfe) * 2 | at & 0xfe00);
                    *puVar1 = *puVar1 & 0xfffdffff;
                  }
                  iVar9 = iVar9 + 1;
                  mask_at = mask_at + 1;
                  at = CONCAT11(PART(at,1,1),(char)at + '\x02');
                } while (iVar9 < (int)columns);
              }
              row = row + 1;
              at = CONCAT11(PART(at,1,1) + '\x02',(char)corner);
            } while (row < (int)(uint)rows);
          }
          building->collapse_timer = 0;
          building->flags2 = building->flags2 & 0xfffffffb;
          if ((building->annex != 0) &&
             (other = object_by_id[building->annex], other != (T_object *)0x0)) {
            other->flags2 = other->flags2 & 0xfffffffb;
            iVar9 = calc_point_height(other->x,other->y);
            other->height = (short)iVar9;
            other->flags4 = other->flags4 & 0xfffffbff;
          }
          if ((building->model == 0xd) || (building->model == 0xe)) {
            here = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
            bVar5 = false;
            for (other = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [((here & 0xfe) * 2 | here & 0xfe00) *
                                    2]]; other != (T_object *)0x0;
                other = object_by_id[other->cell_next]) {
              if ((other->class == 7) && (other->model == 0x53)) {
                bVar5 = true;
                break;
              }
            }
            if (!bVar5) {
              iVar13 = (int)(short)((int)((int)(short)building->angle +
                                         ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
              iVar9 = (int)objs0_mem[(short)building->sprite].shapes[iVar13];
              here = CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8)) & 0xfefe;
              here = CONCAT11((char)(here >> 8) - shapes[iVar9].origin_y,
                              (char)here - shapes[iVar9].origin_x);
              shape_cells(iVar9,here,cells,&cell_count);
              clear = dock_lane_is_clear(cells,cell_count,iVar13);
              if (clear == '\0') {
                create_object(7,0x53,building->tribe,(T_position *)&building->x);
                return;
              }
            }
          }
        }
        else {
          if (((building->model == 0xd) || (building->model == 0xe)) &&
             ((building->counter & 0x1f) == 0)) {
            here = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
            bVar5 = false;
            for (other = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [((here & 0xfe) * 2 | here & 0xfe00) *
                                    2]]; other != (T_object *)0x0;
                other = object_by_id[other->cell_next]) {
              if ((other->class == 7) && (other->model == 0x53)) {
                bVar5 = true;
                break;
              }
            }
            if (!bVar5) {
              iVar13 = (int)(short)((int)((int)(short)building->angle +
                                         ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
              iVar9 = (int)objs0_mem[(short)building->sprite].shapes[iVar13];
              here = CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8)) & 0xfefe;
              here = CONCAT11((char)(here >> 8) - shapes[iVar9].origin_y,
                              (char)here - shapes[iVar9].origin_x);
              shape_cells(iVar9,here,cells,&cell_count);
              clear = dock_lane_is_clear(cells,cell_count,iVar13);
              if (clear == '\0') {
                create_object(7,0x53,building->tribe,(T_position *)&building->x);
              }
            }
          }
          if (building->inside != 0) {
            occupant = building->occupants;
            uVar4 = building->id;
            iVar9 = 6;
            do {
              other = (T_object *)0x0;
              if (((*occupant != 0) && (found = object_by_id[*occupant], (found->flags2 & 1) == 0)
                  ) && (found->class != 0)) {
                other = found;
              }
              if ((other != (T_object *)0x0) && ((other->flags2 & 0x20000) != 0)) {
                here = CONCAT11((char)(other->y >> 8),(char)(other->x >> 8));
                if (((&game_state.cells[0].building)
                     [((here & 0xfe) * 2 | here & 0xfe00) * 2] & 0x3ff) ==
                    uVar4) {
                  iVar13 = calc_point_height(other->x,other->y);
                  other->height = (short)iVar13;
                }
              }
              occupant = occupant + 1;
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
        building->substate = outcome;
      }
    }
  }
  return;
}
