#include "../original.h"

// 00422df0
/* Count the grid steps of a route and note whose territory it crosses */

void measure_search_path(int *param_1)

{
  int iVar1;
  char cVar2;
  int iVar3;
  T_path_node *ppVar4;
  undefined1 uVar5;
  uint uVar6;
  T_path_node *ppVar7;
  undefined2 local_22;
  uint local_20;
  T_path_node local_1c;
  int local_10;
  T_path_node local_c;

  uVar6 = 0;
  if (*(char *)((int)param_1 + 6) != '\0') {
    local_20 = 0;
    local_10 = 0;
    if (path_node_count != 0) {
      ppVar7 = path_nodes;
      do {
        ppVar7 = ppVar7 + 1;
        if (ppVar7 == path_nodes + 1) {
          local_1c.x = path_nodes[0].x;
          local_1c.y = path_nodes[0].y;
          local_1c.in_vehicle = path_nodes[0].in_vehicle;
          PART(local_1c,9,1) = PART(path_nodes[0],9,1);
          ppVar4 = path_nodes + 2;
        }
        else {
          local_1c.x = ppVar7->x;
          local_1c.y = ppVar7->y;
          local_1c.in_vehicle = ppVar7->in_vehicle;
          PART(local_1c,9,1) = ppVar7->field_0x9;
          ppVar4 = ppVar7 + 1;
        }
        local_c.x = ppVar4->x;
        local_c.y = ppVar4->y;
        local_c.in_vehicle = ppVar4->in_vehicle;
        PART(local_c,9,1) = ppVar4->field_0x9;
        initialize_path_line(&local_1c,&local_c);
        for (; (local_c.x != local_1c.x || (local_c.y != local_1c.y));
            local_1c.y = local_1c.y + path_directions[iVar3].y) {
          local_10 = local_10 + 1;
          local_22 = CONCAT11((undefined1)local_1c.y,(undefined1)local_1c.x);
          uVar6 = (uint)(byte)((byte)uVar6 |
                              (&game_state.cells[0].territory)
                              [((local_22 & 0xfe) * 2 | local_22 & 0xfe00) * 4]);
          iVar3 = DAT_006513c0;
          iVar1 = DAT_006513cc;
          if (DAT_006513c8 <= DAT_006513d0) {
            iVar3 = DAT_006513c4;
            iVar1 = -DAT_006513c8;
          }
          DAT_006513d0 = DAT_006513d0 + iVar1;
          local_1c.x = local_1c.x + path_directions[iVar3].x;
        }
        local_20 = local_20 + 1;
      } while (local_20 < path_node_count);
    }
    uVar6 = uVar6 >> 4;
    uVar5 = (undefined1)uVar6;
    *(undefined1 *)((int)param_1 + 6) = 0;
    local_20 = 0;
    *param_1 = local_10;
    if (game_state.tribes_in_level != 0) {
      do {
        cVar2 = is_tribe_out(local_20);
        if (cVar2 != '\0') {
          uVar6 = (uint)(byte)((byte)uVar6 & ~('\x01' << ((byte)local_20 & 0x1f)));
        }
        uVar5 = (undefined1)uVar6;
        local_20 = local_20 + 1;
      } while ((int)local_20 < (int)(uint)game_state.tribes_in_level);
    }
    *(undefined1 *)((int)param_1 + 7) = uVar5;
  }
  return;
}
