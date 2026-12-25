#include "../original.h"

// 00420840
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Search a route for a person, shorten it and write it to the result */

undefined4 __cdecl
search_person_path(uint param_1,T_person *person,ushort *start,ushort *goal,int param_5,
                  byte allow_boats)

{
  ushort *puVar1;
  bool bVar2;
  bool bVar3;
  bool bVar4;
  byte bVar5;
  bool bVar6;
  undefined1 uVar7;
  uint uVar8;
  int iVar9;
  undefined3 extraout_var;
  undefined3 uVar11;
  T_path_node *ppVar10;
  T_path_node *ppVar12;
  int iVar13;
  T_path_node *ppVar14;
  bool bVar15;
  undefined4 local_10;
  uint local_8;
  uint local_4;

  local_4 = 2;
  bVar15 = true;
  bVar3 = false;
  bVar6 = false;
  local_8 = 0;
  person->flags4 = person->flags4 & 0xfbffffff;
  bVar2 = true;
  uVar8 = (*start & 0xfe) * 2 | *start & 0xfe00;
  if (((terrain_categories[(&game_state.cells[0].category)[uVar8 * 4] & 0xf].kind & 1) == 0) &&
     (iVar9 = boat_in_cell(uVar8 * 4 + 0x8a03e4), iVar9 != 0)) {
    *(undefined1 *)(start + 1) = 1;
    (*(uint32_t *)&DAT_0064f4a4) = iVar9;
  }
  else {
    *(undefined1 *)(start + 1) = 0;
  }
  puVar1 = goal + 1;
  if ((terrain_categories
       [(&game_state.cells[0].category)[((*goal & 0xfe) * 2 | *goal & 0xfe00) * 4] & 0xf].kind & 1)
      == 0) {
    *(char *)puVar1 = '\x01';
  }
  else {
    *(char *)puVar1 = '\0';
  }
  PART(game_state,756320,1) = 0;
  PART(game_state,755288,2) = start[0];
  PART(game_state,755290,2) = start[1];
  PART(game_state,755292,2) = goal[0];
  PART(game_state,755294,2) = goal[1];
  if (((char)*start == (char)*goal) && (*(char *)((int)goal + 1) == *(char *)((int)start + 1))) {
    local_10 = 0;
  }
  else {
    if ((person->vehicle == 0) || (bVar4 = true, (person->flags4 & 0x2000000) != 0)) {
      bVar4 = false;
    }
    if (((!bVar4) && (bVar15 = allow_boats != 0, (char)*puVar1 != '\0')) &&
       ((terrain_categories
         [(&game_state.cells[0].category)[((*goal & 0xfe) * 2 | *goal & 0xfe00) * 4] & 0xf].kind & 2
        ) != 0)) {
      bVar2 = false;
    }
    if (bVar2) {
      if (((boat_count == 0) || (!bVar15)) ||
         ((terrain_categories
           [(&game_state.cells[0].category)[((*goal & 0xfe) * 2 | *goal & 0xfe00) * 4] & 0xf].kind &
          1) != 0)) {
        local_8 = 1;
      }
      if (((param_5 != 0) && (boat_count != 0)) && (bVar15)) {
        local_8 = 4;
        local_4 = 5;
      }
      DAT_0064f480 = DAT_0064f480 + 1;
      PART(game_state,755258,2) = SUB42(steep_walk_limit,0);
      PART(game_state,755280,4) = person;
      bVar5 = player_path_nodes;
      if (game_state.tribes[person->tribe].player_type == 1) {
        bVar5 = computer_path_nodes;
      }
      PART(game_state,755270,2) = ZEXT12(bVar5);
      PART(game_state,755277,1) = bVar15;
      list_path_wraps(0x9557d0);
      DAT_006513d6 = '\0';
      uVar11 = extraout_var;
      if ('\0' < DAT_006513d5) {
        do {
          iVar9 = set_path_wrap(0x9557d0,CONCAT31(uVar11,DAT_006513d6));
          bVar2 = local_8 < local_4;
          uVar8 = local_8;
          while (bVar2) {
            if (uVar8 == 0) {
              PART(game_state,755278,1) = 0xff;
            }
            else if (uVar8 == 1) {
              PART(game_state,755278,1) = 0;
            }
            else if (uVar8 == 4) {
              PART(game_state,755278,1) = (undefined1)param_5;
            }
            iVar13 = 0;
            do {
              if (iVar13 == 0) {
                game_state.walk_map_pointer = 0x96caba;
              }
              else if (iVar13 == 1) {
                game_state.walk_map_pointer = 0x96aaba;
              }
              iVar9 = solve_person_path();
              if (iVar9 == 0) {
                bVar3 = true;
              }
              else if (iVar9 == 2) {
                bVar6 = true;
              }
              if (bVar3) goto LAB_00420ba3;
              iVar13 = iVar13 + 1;
            } while (iVar13 < 2);
            if (bVar6) break;
            uVar8 = uVar8 + 1;
            bVar2 = (int)uVar8 < (int)local_4;
          }
LAB_00420ba3:
          if (bVar3) goto LAB_00420bca;
          DAT_006513d6 = DAT_006513d6 + '\x01';
          uVar11 = (undefined3)((uint)iVar9 >> 8);
        } while (DAT_006513d6 < DAT_006513d5);
      }
      if ((bVar3) || (bVar6)) {
LAB_00420bca:
        bVar6 = false;
        if (bVar3) {
          if (1 < path_node_count) {
            ppVar14 = path_nodes + 2;
            iVar9 = path_node_count - 1;
            ppVar12 = path_nodes + 3;
            ppVar10 = path_nodes + 2;
            if (0 < iVar9) {
              do {
                if ((ppVar12->x == ppVar14->x) && (ppVar14->y == ppVar12->y)) {
                  bVar6 = true;
                }
                else {
                  if (bVar6) {
                    ppVar10->x = ppVar14->x;
                    ppVar10->y = ppVar14->y;
                    uVar7 = ppVar14->field_0x9;
                    ppVar10->in_vehicle = ppVar14->in_vehicle;
                    ppVar10->field_0x9 = uVar7;
                  }
                  ppVar10 = ppVar10 + 1;
                }
                ppVar14 = ppVar14 + 1;
                ppVar12 = ppVar12 + 1;
                iVar9 = iVar9 + -1;
              } while (iVar9 != 0);
            }
            ppVar10->x = ppVar14->x;
            ppVar10->y = ppVar14->y;
            uVar7 = ppVar14->field_0x9;
            ppVar10->in_vehicle = ppVar14->in_vehicle;
            ppVar10->field_0x9 = uVar7;
            path_node_count = (int)((int)&ppVar10[-0xa1a86].x + 2) / 10;
          }
          smooth_search_path(path_nodes,0);
          measure_search_path(0x9557a4);
          collect_search_path(0x9557d0);
          if (DAT_006513db == '\0') {
            game_state.walk_map_pointer = 0x96aaba;
            return 0;
          }
          person->flags4 = person->flags4 | 0x4000000;
          game_state.walk_map_pointer = 0x96aaba;
          return 0;
        }
        bVar3 = true;
        if (PART(game_state,755277,1) == '\0') {
          game_state.walk_map_pointer = 0x96aaba;
          return 1;
        }
        if ((person->vehicle == 0) || ((person->flags4 & 0x2000000) != 0)) {
          bVar3 = false;
        }
        bVar6 = false;
        if (bVar3) {
          game_state.walk_map_pointer = 0x96aaba;
          return 1;
        }
        if ((*(uint32_t *)&DAT_0064f4a4) == 0) {
          game_state.walk_map_pointer = 0x96aaba;
          return 1;
        }
        PART(game_state,755277,1) = 0;
        set_path_wrap(0x9557d0,DAT_006513d6);
        iVar9 = solve_person_path();
        if (iVar9 != 0) {
          game_state.walk_map_pointer = 0x96aaba;
          return 1;
        }
        if (1 < path_node_count) {
          ppVar10 = path_nodes + 2;
          iVar9 = path_node_count - 1;
          ppVar12 = path_nodes + 2;
          ppVar14 = path_nodes + 3;
          if (0 < iVar9) {
            do {
              if ((ppVar14->x == ppVar12->x) && (ppVar14->y == ppVar12->y)) {
                bVar6 = true;
              }
              else {
                if (bVar6) {
                  ppVar10->x = ppVar12->x;
                  ppVar10->y = ppVar12->y;
                  uVar7 = ppVar12->field_0x9;
                  ppVar10->in_vehicle = ppVar12->in_vehicle;
                  ppVar10->field_0x9 = uVar7;
                }
                ppVar10 = ppVar10 + 1;
              }
              ppVar12 = ppVar12 + 1;
              ppVar14 = ppVar14 + 1;
              iVar9 = iVar9 + -1;
            } while (iVar9 != 0);
          }
          ppVar10->x = ppVar12->x;
          ppVar10->y = ppVar12->y;
          uVar7 = ppVar12->field_0x9;
          ppVar10->in_vehicle = ppVar12->in_vehicle;
          ppVar10->field_0x9 = uVar7;
          path_node_count = (int)((int)&ppVar10[-0xa1a86].x + 2) / 10;
        }
        smooth_search_path(path_nodes,0);
        measure_search_path(0x9557a4);
        collect_search_path(0x9557d0);
        game_state.walk_map_pointer = 0x96aaba;
        return 0;
      }
    }
    local_10 = 1;
  }
  game_state.walk_map_pointer = 0x96aaba;
  return local_10;
}
