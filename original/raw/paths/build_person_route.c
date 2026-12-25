#include "../original.h"

// 004ea970
/* Build and store a new route */

ushort build_person_route(T_person *person,ushort *param_2,byte *param_3,uint param_4)

{
  byte *pbVar1;
  bool bVar2;
  undefined1 uVar3;
  undefined1 uVar4;
  undefined1 uVar5;
  byte allow_boats;
  T_route_point *prVar6;
  T_failed_route *pfVar7;
  int iVar8;
  T_failed_route *pfVar9;
  uint uVar10;
  T_route *prVar11;
  T_route_point *prVar12;
  short local_26;
  undefined4 local_24;
  struct __attribute__((packed)) { undefined4 local_20; undefined8 local_1c; uint local_14; int local_10; int local_c; uint local_8; uint local_4; } frame_20;

  uVar10 = person->flags4 & 0xefffffff;
  frame_20.local_10 = person->tribe * 0xc65 + 0x89d1c8;
  prVar6 = (T_route_point *)0x0;
  local_26 = 0;
  PART(frame_20.local_1c,4,4) = 0;
  frame_20.local_c = 0;
  person->flags4 = uVar10;
  frame_20.local_14 = *(byte *)((int)param_2 + 1) & 0xfffffffe;
  bVar2 = false;
  frame_20.local_8 = *param_3 & 0xfffffffe;
  pfVar9 = game_state.failed_routes;
  frame_20.local_4 = param_3[1] & 0xfffffffe;
  do {
    if ((((pfVar9->turns != 0) && (pfVar9->from_x == ((byte)*param_2 & 0xfe))) &&
        (pfVar9->from_y == frame_20.local_14)) && ((pfVar9->to_x == frame_20.local_8 && (pfVar9->to_y == frame_20.local_4)))) {
      bVar2 = true;
      break;
    }
    prVar6 = (T_route_point *)&prVar6->y;
    pfVar9 = pfVar9 + 1;
  } while ((int)prVar6 < 8);
  if (bVar2) {
    person->flags4 = uVar10 | 0x10000000;
LAB_004eada0:
    local_26 = 0;
  }
  else {
    iVar8 = 0;
    prVar6 = (T_route_point *)((short)PART(game_state,755252,2) * 0x1b);
    prVar11 = game_state.routes + (short)PART(game_state,755252,2) + 1;
    do {
      if (&game_state.routes[399].point_count < prVar11) {
        prVar11 = game_state.routes + 1;
      }
      if (prVar11->references == 0) {
        iVar8 = ((int)(prVar11 + -0x15ecc) + 0x46) / 0x6d;
        PART(game_state,755252,2) = (short)iVar8 + 1;
        prVar6 = (T_route_point *)CONCAT22((short)((uint)iVar8 >> 0x10),PART(game_state,755252,2));
        local_26 = PART(game_state,755252,2);
        break;
      }
      iVar8 = iVar8 + 1;
      prVar11 = prVar11 + 1;
    } while (iVar8 < 400);
    if (local_26 == 0) goto LAB_004eada7;
    PART(game_state,756320,1) = 0;
    if ((((game_state.tribes[person->tribe].flags & 0x20) != 0) && ((person->flags4 & 8) == 0)) &&
       ((person->flags3 & 0x2000) == 0)) {
      if ((person->vehicle == 0) || (bVar2 = true, (person->flags4 & 0x2000000) != 0)) {
        bVar2 = false;
      }
      if (!bVar2) {
        frame_20.local_14 = (uint)*param_2;
        iVar8 = half_cell_distance_squared(frame_20.local_14,*(undefined2 *)param_3);
        if (100 < iVar8) {
          local_24 = *param_2 & 0xfffffefe;
          PART(frame_20.local_1c,0,2) = ((byte)local_24 + 1) * 0x100;
          PART(frame_20.local_1c,2,2) = (PART(local_24,1,1) + 1) * 0x100;
          iVar8 = nearest_free_balloon((T_object *)person,(T_position *)&frame_20.local_1c,0,0x800);
          if (iVar8 != 0) {
            PART(frame_20.local_20,0,2) =
                 CONCAT11((char)((ushort)*(undefined2 *)(iVar8 + 0x3f) >> 8),
                          (char)((ushort)*(undefined2 *)(iVar8 + 0x3d) >> 8));
            iVar8 = search_person_path(1,person,param_2,(ushort *)&frame_20.local_20,param_4,0);
            if (iVar8 != 1) {
              frame_20.local_c = 1;
              PART(frame_20.local_1c,4,4) = 1;
              *(undefined4 *)param_3 = frame_20.local_20;
            }
          }
        }
      }
    }
    if (PART(frame_20.local_1c,4,4) == 0) {
      if ((((*(byte *)(frame_20.local_10 + 0x93d) & 0x20) == 0) || ((person->flags4 & 8) != 0)) ||
         (allow_boats = 1, (person->flags3 & 0x2000) != 0)) {
        allow_boats = 0;
      }
      iVar8 = search_person_path(0,person,param_2,(ushort *)param_3,param_4,allow_boats);
      if (iVar8 == 1) {
        if ((((*(byte *)(frame_20.local_10 + 0x93d) & 0x20) != 0) && ((person->flags4 & 8) == 0)) &&
           ((person->flags3 & 0x2000) == 0)) {
          local_24 = *param_2 & 0xfffffefe;
          PART(frame_20.local_1c,0,2) = ((byte)local_24 + 1) * 0x100;
          PART(frame_20.local_1c,2,2) = (PART(local_24,1,1) + 1) * 0x100;
          iVar8 = nearest_free_balloon((T_object *)person,(T_position *)&frame_20.local_1c,0x800,0x2800);
          if (iVar8 != 0) {
            PART(frame_20.local_20,0,2) =
                 CONCAT11((char)((ushort)*(undefined2 *)(iVar8 + 0x3f) >> 8),
                          (char)((ushort)*(undefined2 *)(iVar8 + 0x3d) >> 8));
            iVar8 = search_person_path(1,person,param_2,(ushort *)&frame_20.local_20,param_4,0);
            if (iVar8 != 1) {
              frame_20.local_c = 1;
              *(undefined4 *)param_3 = frame_20.local_20;
              goto LAB_004eaccc;
            }
          }
        }
      }
      else {
LAB_004eaccc:
        PART(frame_20.local_1c,4,4) = 1;
      }
      if (PART(frame_20.local_1c,4,4) == 0) {
        pfVar7 = game_state.failed_routes;
        iVar8 = 8;
        local_24 = 0xfffffff;
        pfVar9 = (T_failed_route *)0xfffffff;
        do {
          if ((int)pfVar7->turns < (int)local_24) {
            pfVar9 = pfVar7;
            local_24 = (int)pfVar7->turns;
          }
          pfVar7 = pfVar7 + 1;
          iVar8 = iVar8 + -1;
        } while (iVar8 != 0);
        pfVar9->turns = 0x10;
        uVar10 = CONCAT31((int3)((uint)pfVar7 >> 8),(char)*param_2) & 0xfffffffe;
        pfVar9->from_x = (byte)uVar10;
        uVar10 = CONCAT31((int3)(uVar10 >> 8),*(undefined1 *)((int)param_2 + 1)) & 0xfffffffe;
        pfVar9->from_y = (byte)uVar10;
        uVar10 = CONCAT31((int3)(uVar10 >> 8),*param_3) & 0xfffffffe;
        pfVar9->to_x = (byte)uVar10;
        prVar6 = (T_route_point *)(CONCAT31((int3)(uVar10 >> 8),param_3[1]) & 0xfffffffe);
        pfVar9->to_y = (byte)prVar6;
        person->flags4 = person->flags4 | 0x10000000;
        goto LAB_004eada0;
      }
    }
    pbVar1 = &prVar11->flags;
    uVar3 = PART(game_state,755289,1);
    uVar4 = PART(game_state,755290,1);
    uVar5 = PART(game_state,755291,1);
    prVar11->from_x = PART(game_state,755288,1);
    prVar11->from_y = uVar3;
    prVar11->from_in_vehicle = uVar4;
    prVar11->field_0x7 = uVar5;
    uVar3 = PART(game_state,755293,1);
    uVar4 = PART(game_state,755294,1);
    uVar5 = PART(game_state,755295,1);
    prVar11->to_x = PART(game_state,755292,1);
    prVar11->to_y = uVar3;
    prVar11->to_in_vehicle = uVar4;
    prVar11->field_0xb = uVar5;
    if (frame_20.local_c == 0) {
      *pbVar1 = *pbVar1 & 0xfd;
    }
    else {
      *pbVar1 = *pbVar1 | 2;
    }
    *pbVar1 = *pbVar1 & 0xfe;
    uVar10 = (uint)(byte)PART(game_state,756320,1);
    if (0x17 < (byte)PART(game_state,756320,1)) {
      uVar10 = 0x17;
    }
    prVar11->point_count = (byte)uVar10;
    prVar6 = (T_route_point *)&game_state.field_0xb8660;
    prVar12 = prVar11->points;
    for (; uVar10 != 0; uVar10 = uVar10 - 1) {
      *prVar12 = *prVar6;
      if (prVar6->in_vehicle != 0) {
        *pbVar1 = *pbVar1 | 1;
      }
      prVar6 = prVar6 + 1;
      prVar12 = prVar12 + 1;
    }
  }
LAB_004eada7:
  return CONCAT22((short)((uint)prVar6 >> 0x10),local_26);
}
