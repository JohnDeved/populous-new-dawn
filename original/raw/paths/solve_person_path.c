#include "../original.h"

// 00421130
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Search a route: walk straight and follow obstacles on both sides */

int solve_person_path(void)

{
  undefined1 uVar1;
  byte bVar2;
  char cVar3;
  int iVar4;
  uint *puVar5;
  uint uVar6;
  byte *pbVar7;
  byte *pbVar8;
  int direction;
  uint uVar9;
  byte *pbVar10;
  bool bVar11;
  T_path_node local_40;
  int local_34;
  uint local_30;
  uint local_2c;
  int local_28;
  int local_24;
  T_path_node local_20;
  short local_14;
  short local_12;
  uint local_10;
  undefined4 local_c;
  uint local_8;
  byte local_4;
  undefined1 uStack_3;

  local_20.x = path_nodes[1].x;
  local_20.y = path_nodes[1].y;
  PART(local_20,8,2) = PART(path_nodes[1],8,2);
  local_40.x = path_nodes[0].x;
  local_40.y = path_nodes[0].y;
  PART(local_40,8,2) = PART(path_nodes[0],8,2);
  local_24 = 0;
  local_34 = 0;
  local_30 = 0;
  local_10 = path_step_limit;
  DAT_006513d8 = path_nodes[0].in_vehicle;
  uVar1 = (undefined1)path_nodes[0].x;
  DAT_006513d7 = 0;
  path_node_count = 0;
  DAT_0064f484 = DAT_0064f484 + 1;
  *(short *)(&game_state.field_0xb863e + *(char *)(PART(game_state,755280,4) + 0x2f) * 2) =
       *(short *)(&game_state.field_0xb863e + *(char *)(PART(game_state,755280,4) + 0x2f) * 2) + 1;
  PART(local_c,0,2) = CONCAT11((undefined1)path_nodes[0].y,uVar1);
  (*(uint32_t *)&DAT_0064f4a4) = 0;
  uVar6 = ((ushort)local_c & 0xfe) * 2 | (ushort)local_c & 0xfe00;
  if (((terrain_categories[(&game_state.cells[0].category)[uVar6 * 4] & 0xf].kind & 1) == 0) &&
     (iVar4 = boat_in_cell(uVar6 * 4 + 0x8a03e4), iVar4 != 0)) {
    (*(uint32_t *)&DAT_0064f4a4) = iVar4;
  }
LAB_0042122f:
  DAT_0064f4a0 = 0;
  initialize_path_line(&local_40,&local_20);
  do {
    direction = DAT_006513c0;
    iVar4 = DAT_006513cc;
    if (DAT_006513c8 <= DAT_006513d0) {
      direction = DAT_006513c4;
      iVar4 = -DAT_006513c8;
    }
    DAT_006513d0 = DAT_006513d0 + iVar4;
    if ((PART(game_state,755277,1) == '\0') ||
       ((PART(game_state,755278,1) != '\0' && (local_40.in_vehicle != 0)))) {
      DAT_006513d7 = 0;
    }
    else {
      DAT_006513d7 = 1;
    }
    cVar3 = probe_path_step(&local_40,direction,&DAT_0064f4a0);
    uVar6 = path_node_count;
    bVar2 = local_40.in_vehicle;
    if (cVar3 == '\0') {
      local_24 = local_24 + 1;
      if (DAT_006513dc != '\0') {
        path_nodes[path_node_count + 2].x = local_40.x;
        path_nodes[uVar6 + 2].y = local_40.y;
        path_nodes[uVar6 + 2].in_vehicle = local_40.in_vehicle;
        uVar9 = path_node_count;
        path_nodes[uVar6 + 2].field_0x9 = PART(local_40,9,1);
        path_node_count = path_node_count + 1;
        local_40.x = local_40.x + path_directions[direction].x;
        local_40.y = local_40.y + path_directions[direction].y;
        local_40.in_vehicle = bVar2 == 0;
        path_nodes[uVar9 + 3].x = local_40.x;
        path_nodes[uVar9 + 3].y = local_40.y;
        path_nodes[uVar9 + 3].in_vehicle = bVar2 == 0;
        path_nodes[uVar9 + 3].field_0x9 = PART(local_40,9,1);
        path_node_count = path_node_count + 1;
        bVar11 = (uint)(int)(short)PART(game_state,755270,2) <= path_node_count;
        goto joined_r0x0042175b;
      }
      local_40.x = local_40.x + path_directions[direction].x;
      local_40.y = local_40.y + path_directions[direction].y;
    }
    else {
      path_nodes[path_node_count + 2].x = local_40.x;
      path_nodes[uVar6 + 2].y = local_40.y;
      path_nodes[uVar6 + 2].in_vehicle = local_40.in_vehicle;
      path_nodes[uVar6 + 2].field_0x9 = PART(local_40,9,1);
      path_node_count = path_node_count + 1;
      local_30 = (uint)((uint)(int)(short)PART(game_state,755270,2) <= path_node_count);
      if (local_30 != 0) goto LAB_004218f7;
      _DAT_0064f488 = _DAT_0064f488 + 1;
      local_2c = local_2c & 0xffffff00;
      local_c = local_40.x;
      local_8 = local_40.y;
      local_4 = local_40.in_vehicle;
      uStack_3 = PART(local_40,9,1);
      if ((bVar2 != 0) && (local_20.in_vehicle == 0)) {
        uVar6 = local_40.y & 0xfffffffe;
        uVar9 = local_40.x & 0xfffffffe;
        local_14 = (ushort)((byte)local_40.x & 0xfe) << 8;
        local_12 = (ushort)((byte)local_40.y & 0xfe) << 8;
        cVar3 = vehicle_can_land((*(uint32_t *)&DAT_0064f4a4),&local_14);
        if (cVar3 != '\0') {
          iVar4 = 0;
          puVar5 = &DAT_00651370;
          do {
            if ((*puVar5 == uVar9) && (puVar5[1] == uVar6)) {
              local_2c = CONCAT31(((B3 *)((uint8_t *)&(local_2c) + 1))->v,1);
              break;
            }
            iVar4 = iVar4 + 1;
            puVar5 = (uint *)((int)puVar5 + 10);
          } while (iVar4 < 8);
        }
      }
      uVar6 = path_node_count;
      if ((char)local_2c != '\0') {
        path_nodes[path_node_count + 2].x = local_40.x;
        local_34 = 1;
        path_nodes[uVar6 + 2].y = local_40.y;
        path_nodes[uVar6 + 2].in_vehicle = local_40.in_vehicle;
        path_nodes[uVar6 + 2].field_0x9 = PART(local_40,9,1);
        path_node_count = path_node_count + 1;
        local_40.x = local_20.x;
        local_40.y = local_20.y;
        local_40.in_vehicle = local_20.in_vehicle;
        PART(local_40,9,1) = PART(local_20,9,1);
        goto LAB_004218f7;
      }
      path_followers[0xa2c] = (undefined1)local_40.x;
      path_followers[0xa2d] = PART(local_40.x,1,1);
      path_followers[0xa2e] = PART(local_40.x,2,1);
      path_followers[0xa2f] = PART(local_40.x,3,1);
      path_followers[0xa30] = (undefined1)local_40.y;
      path_followers[0xa31] = PART(local_40.y,1,1);
      path_followers[0xa32] = PART(local_40.y,2,1);
      path_followers[0xa33] = PART(local_40.y,3,1);
      path_followers[0xa34] = local_40.in_vehicle;
      path_followers[0xa35] = PART(local_40,9,1);
      path_followers[0xa22] = (undefined1)local_40.x;
      path_followers[0xa23] = PART(local_40.x,1,1);
      path_followers[0xa24] = PART(local_40.x,2,1);
      path_followers[0xa25] = PART(local_40.x,3,1);
      path_followers[0xa26] = (undefined1)local_40.y;
      path_followers[0xa27] = PART(local_40.y,1,1);
      path_followers[0xa28] = PART(local_40.y,2,1);
      path_followers[0xa29] = PART(local_40.y,3,1);
      path_followers[0xa2a] = local_40.in_vehicle;
      path_followers[0xa2b] = PART(local_40,9,1);
      path_followers[10] = (undefined1)local_40.x;
      path_followers[0xb] = PART(local_40.x,1,1);
      path_followers[0xc] = PART(local_40.x,2,1);
      path_followers[0xd] = PART(local_40.x,3,1);
      path_followers[0xe] = (undefined1)local_40.y;
      path_followers[0xf] = PART(local_40.y,1,1);
      path_followers[0x10] = PART(local_40.y,2,1);
      path_followers[0x11] = PART(local_40.y,3,1);
      path_followers[0x12] = local_40.in_vehicle;
      path_followers[0x13] = PART(local_40,9,1);
      path_followers[0x14] = (undefined1)path_nodes[1].x;
      path_followers[0x15] = PART(path_nodes[1].x,1,1);
      path_followers[0x16] = PART(path_nodes[1].x,2,1);
      path_followers[0x17] = PART(path_nodes[1].x,3,1);
      path_followers[0x18] = (undefined1)path_nodes[1].y;
      path_followers[0x19] = PART(path_nodes[1].y,1,1);
      path_followers[0x1a] = PART(path_nodes[1].y,2,1);
      path_followers[0x1b] = PART(path_nodes[1].y,3,1);
      path_followers[0x1c] = path_nodes[1].in_vehicle;
      path_followers[0x1d] = PART(path_nodes[1],9,1);
      path_followers[0xa1e] = 0;
      path_followers[0xa1f] = 0;
      path_followers[0xa20] = 0;
      path_followers[0xa21] = 0;
      path_followers[0xa36] = 1;
      path_followers[0xa37] = 0;
      path_followers[0xa38] = 0;
      path_followers[0xa39] = 0;
      path_followers[0xa3e] = 3;
      path_followers[0xa3f] = 0;
      path_followers[0xa40] = 0;
      path_followers[0xa41] = 0;
      path_followers[0xa42] = 1;
      path_followers[0] = 0;
      path_followers[1] = 0;
      path_followers[2] = 0;
      path_followers[3] = 0;
      path_followers[4] = DAT_0064f4a4;
      path_followers[5] = DAT_0064f4a4_1;
      path_followers[6] = uRam0064f4a6;
      path_followers[7] = uRam0064f4a7;
      PART(path_followers,2618,4) = direction - 1U & 3;
      path_followers[0x146f] = (undefined1)local_40.x;
      path_followers[0x1470] = PART(local_40.x,1,1);
      path_followers[0x1471] = PART(local_40.x,2,1);
      path_followers[0x1472] = PART(local_40.x,3,1);
      path_followers[0x1473] = (undefined1)local_40.y;
      path_followers[0x1474] = PART(local_40.y,1,1);
      path_followers[0x1475] = PART(local_40.y,2,1);
      path_followers[0x1476] = PART(local_40.y,3,1);
      path_followers[0x1477] = local_40.in_vehicle;
      path_followers[0x1478] = PART(local_40,9,1);
      path_followers[0x1465] = (undefined1)local_40.x;
      path_followers[0x1466] = PART(local_40.x,1,1);
      path_followers[0x1467] = PART(local_40.x,2,1);
      path_followers[0x1468] = PART(local_40.x,3,1);
      path_followers[0x1469] = (undefined1)local_40.y;
      path_followers[0x146a] = PART(local_40.y,1,1);
      path_followers[0x146b] = PART(local_40.y,2,1);
      path_followers[0x146c] = PART(local_40.y,3,1);
      path_followers[0x146d] = local_40.in_vehicle;
      path_followers[0x146e] = PART(local_40,9,1);
      path_followers[0xa4d] = (undefined1)local_40.x;
      path_followers[0xa4e] = PART(local_40.x,1,1);
      path_followers[0xa4f] = PART(local_40.x,2,1);
      path_followers[0xa50] = PART(local_40.x,3,1);
      path_followers[0xa51] = (undefined1)local_40.y;
      path_followers[0xa52] = PART(local_40.y,1,1);
      path_followers[0xa53] = PART(local_40.y,2,1);
      path_followers[0xa54] = PART(local_40.y,3,1);
      path_followers[0xa55] = local_40.in_vehicle;
      path_followers[0xa56] = PART(local_40,9,1);
      path_followers[0xa57] = (undefined1)path_nodes[1].x;
      path_followers[0xa58] = PART(path_nodes[1].x,1,1);
      path_followers[0xa59] = PART(path_nodes[1].x,2,1);
      path_followers[0xa5a] = PART(path_nodes[1].x,3,1);
      path_followers[0xa5b] = (undefined1)path_nodes[1].y;
      path_followers[0xa5c] = PART(path_nodes[1].y,1,1);
      path_followers[0xa5d] = PART(path_nodes[1].y,2,1);
      path_followers[0xa5e] = PART(path_nodes[1].y,3,1);
      path_followers[0xa5f] = path_nodes[1].in_vehicle;
      path_followers[0xa60] = PART(path_nodes[1],9,1);
      path_followers[0x1461] = 0;
      path_followers[0x1462] = 0;
      path_followers[0x1463] = 0;
      path_followers[0x1464] = 0;
      path_followers[0x1479] = 0xff;
      path_followers[0x147a] = 0xff;
      path_followers[0x147b] = 0xff;
      path_followers[0x147c] = 0xff;
      path_followers[0x1481] = 3;
      path_followers[0x1482] = 0;
      path_followers[0x1483] = 0;
      path_followers[0x1484] = 0;
      path_followers[0x1485] = 1;
      path_followers[0xa43] = 0;
      path_followers[0xa44] = 0;
      path_followers[0xa45] = 0;
      path_followers[0xa46] = 0;
      PART(path_followers,5245,4) = direction + 1U & 3;
      path_followers[0xa47] = DAT_0064f4a4;
      path_followers[0xa48] = DAT_0064f4a4_1;
      path_followers[0xa49] = uRam0064f4a6;
      path_followers[0xa4a] = uRam0064f4a7;
      DAT_006513d9 = '\0';
      DAT_006513da = '\0';
      while( true ) {
        step_path_obstacle(0);
        step_path_obstacle(1);
        if ((DAT_006513d9 == '\0') &&
           ((PART(path_followers,2604,4) != PART(path_followers,5231,4) ||
            (PART(path_followers,5235,4) != PART(path_followers,2608,4))))) {
          DAT_006513d9 = '\x01';
        }
        local_24 = local_24 + 2;
        if ((PART(path_followers,2622,4) == 2) && (PART(path_followers,5249,4) == 2)) {
          path_followers[0xa3e] = 0;
          path_followers[0xa3f] = 0;
          path_followers[0xa40] = 0;
          path_followers[0xa41] = 0;
          path_followers[0x1481] = 0;
          path_followers[0x1482] = 0;
          path_followers[0x1483] = 0;
          path_followers[0x1484] = 0;
          if ((PART(path_followers,2590,4) + path_node_count < (uint)(int)(short)PART(game_state,755270,2))
             && (PART(path_followers,5217,4) + path_node_count < (uint)(int)(short)PART(game_state,755270,2)
                )) {
            local_30 = 0;
          }
          else {
            local_30 = 1;
          }
          goto LAB_004218f7;
        }
        if ((PART(path_followers,2622,4) == 1) || (PART(path_followers,5249,4) == 1)) break;
        if ((int)local_10 < local_24) goto LAB_004218f7;
      }
      uVar6 = (uint)(byte)(1 - (PART(path_followers,2622,4) == 1));
      local_28 = uVar6 * 0xa43;
      if (1 < *(uint *)(path_followers + local_28 + 0xa1e)) {
        iVar4 = *(uint *)(path_followers + local_28 + 0xa1e) - 1;
        pbVar7 = path_followers + local_28 + 0x1e;
        pbVar10 = path_followers + local_28 + 0x28;
        local_2c = 0;
        pbVar8 = pbVar7;
        if (0 < iVar4) {
          do {
            if ((*(int *)pbVar10 == *(int *)pbVar8) &&
               (*(int *)(pbVar10 + 4) == *(int *)(pbVar8 + 4))) {
              local_2c = 1;
            }
            else {
              if (local_2c != 0) {
                *(int *)pbVar7 = *(int *)pbVar8;
                *(int *)(pbVar7 + 4) = *(int *)(pbVar8 + 4);
                *(undefined2 *)(pbVar7 + 8) = *(undefined2 *)(pbVar8 + 8);
              }
              pbVar7 = pbVar7 + 10;
            }
            pbVar8 = pbVar8 + 10;
            pbVar10 = pbVar10 + 10;
            iVar4 = iVar4 + -1;
          } while (iVar4 != 0);
        }
        *(int *)pbVar7 = *(int *)pbVar8;
        *(int *)(pbVar7 + 4) = *(int *)(pbVar8 + 4);
        *(undefined2 *)(pbVar7 + 8) = *(undefined2 *)(pbVar8 + 8);
        *(int *)(path_followers + local_28 + 0xa1e) =
             (int)(pbVar7 + uVar6 * -0xa43 + -0x64f4be) / 10;
      }
      smooth_search_path((T_path_node *)(path_followers + local_28 + 10),0);
      path_followers[0xa3e] = 0;
      path_followers[0xa3f] = 0;
      path_followers[0xa40] = 0;
      path_followers[0xa41] = 0;
      path_followers[0x1481] = 0;
      path_followers[0x1482] = 0;
      path_followers[0x1483] = 0;
      path_followers[0x1484] = 0;
      cVar3 = append_obstacle_path(uVar6);
      if (cVar3 != '\0') break;
      bVar11 = (uint)(int)(short)PART(game_state,755270,2) <= path_node_count;
joined_r0x0042175b:
      local_30 = (uint)bVar11;
      if (local_30 != 0) goto LAB_004218f7;
    }
    if ((local_40.x == local_20.x) && (local_40.y == local_20.y)) {
      local_34 = 1;
    }
    else {
      local_34 = 0;
    }
    if ((local_34 != 0) || ((int)local_10 < local_24)) goto LAB_004218f7;
  } while( true );
  local_40.y = path_nodes[path_node_count + 1].y;
  local_40.x = path_nodes[path_node_count + 1].x;
  local_40.in_vehicle = path_nodes[path_node_count + 1].in_vehicle;
  PART(local_40,9,1) = path_nodes[path_node_count + 1].field_0x9;
  if (local_40.in_vehicle == 0) {
    if ((local_40.x == local_20.x) && (local_40.y == local_20.y)) {
LAB_00421834:
      local_34 = 1;
      goto LAB_00421846;
    }
  }
  else {
    iVar4 = local_40.x - local_20.x;
    if (iVar4 < 0) {
      iVar4 = local_20.x - local_40.x;
    }
    if (iVar4 < 2) {
      iVar4 = local_40.y - local_20.y;
      if (iVar4 < 0) {
        iVar4 = local_20.y - local_40.y;
      }
      if (iVar4 < 2) goto LAB_00421834;
    }
  }
  local_34 = 0;
LAB_00421846:
  if (local_34 != 0) {
LAB_004218f7:
    uVar6 = path_node_count;
    _DAT_0064f48c = _DAT_0064f48c + local_24;
    if (local_34 == 0) {
      if (local_30 != 0) {
        DAT_0064f490 = DAT_0064f490 + 1;
      }
      return 2 - (uint)(DAT_006513da == '\0');
    }
    path_nodes[path_node_count + 2].x = local_40.x;
    path_nodes[uVar6 + 2].y = local_40.y;
    path_nodes[uVar6 + 2].in_vehicle = local_40.in_vehicle;
    path_nodes[uVar6 + 2].field_0x9 = PART(local_40,9,1);
    path_node_count = path_node_count + 1;
    return 0;
  }
  if (PART(game_state,755278,1) != '\0') {
    PART(game_state,755278,1) = PART(game_state,755278,1) + -1;
  }
  goto LAB_0042122f;
}
