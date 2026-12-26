#include "../original.h"

// 004e9e80
/* WARNING: Type propagation algorithm not settling */
/* Set a person's goal, take a shared or new route there and its first waypoint */

void plan_person_destination(T_person *person,uint *param_2)

{
  byte *pbVar1;
  byte bVar2;
  ushort uVar3;
  bool bVar4;
  bool bVar5;
  bool bVar6;
  short sVar7;
  uint uVar8;
  ushort uVar9;
  uint uVar10;
  int iVar11;
  int iVar12;
  struct __attribute__((packed)) { undefined4 local_16; char gap_10[2]; undefined4 local_10; undefined4 local_c; int local_8; undefined2 local_4; char tail[2]; } frame_16;

  bVar4 = false;
  iVar11 = 0;
  bVar6 = false;
  frame_16.local_8 = 0;
  uVar8 = *param_2;
  person->goal_x = (short)uVar8;
  person->goal_y = (short)(uVar8 >> 0x10);
  if (PART(game_state,755272,1) == '\0') {
    if (((PART(level_flags_2,2,1) & 0x40) == 0) && ((person->flags2 & 0x2000000) != 0)) {
      if ((person->vehicle == 0) || (bVar5 = true, (person->flags4 & 0x2000000) == 0)) {
        bVar5 = false;
      }
      if (!bVar5) {
        bVar6 = true;
        bVar4 = true;
      }
    }
  }
  else {
    PART(game_state,755272,1) = 0;
  }
  person->flags4 = person->flags4 & 0xefffffff;
  if (bVar4) {
    iVar12 = (int)person->tribe;
    bVar4 = true;
    bVar2 = game_state.tribes[iVar12].player_type;
    if (bVar2 == 1) {
      if ((computer_path_searches != 0) &&
         ((short)(ushort)computer_path_searches < *(short *)(&game_state.field_0xb863e + iVar12 * 2)
         )) goto LAB_004e9f4e;
    }
    else if ((bVar2 == 2) &&
            ((player_path_searches != 0 &&
             ((short)(ushort)player_path_searches <
              *(short *)(&game_state.field_0xb863e + iVar12 * 2))))) {
LAB_004e9f4e:
      bVar4 = false;
    }
    if (bVar4) {
      uVar3 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
      uVar10 = (uVar3 & 0xfe) * 2 | uVar3 & 0xfe00;
      iVar12 = uVar10 * 4;
      uVar3 = CONCAT11((char)((ushort)*(undefined2 *)((int)param_2 + 2) >> 8),
                       (char)((ushort)(short)*param_2 >> 8));
      PART(frame_16.local_16,2,2) = uVar3 & 0xfefe;
      uVar9 = PART(frame_16.local_16,2,2);
      uVar8 = (uint)PART(frame_16.local_16,2,2);
      frame_16.local_16 = CONCAT22(uVar3,uVar3) & 0xfefefefe;
      uVar8 = (uVar8 & 0xfe) * 2 | uVar9 & 0xfe00;
      uVar3 = (&game_state.cells[0].building)[uVar10 * 2];
      uVar9 = uVar3 & 0x3ff;
      if ((uVar9 == 0) || ((((&game_state.cells[0].building)[uVar8 * 2] ^ uVar3) & 0x3ff) != 0)) {
        if ((*(byte *)((int)&game_state.cells[0].flags + iVar12 + 1) & 2) == 0) {
          PART(frame_16.local_10,0,2) = person->x;
          PART(frame_16.local_10,2,2) = person->y;
        }
        else {
          building_outside_point((T_building *)object_by_id[uVar9],(short *)&frame_16.local_10);
        }
        PART(frame_16.local_c,0,2) = person->goal_x;
        PART(frame_16.local_c,2,2) = person->goal_y;
        if ((*(byte *)((int)&game_state.cells[0].flags + uVar8 * 4 + 1) & 2) != 0) {
          PART(game_state,755280,4) = person;
          iVar11 = path_cell_blocked((ushort)frame_16.local_16);
          if (iVar11 != 0) {
            frame_16.local_8 = 1;
            building_outside_point
                      ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar8 * 2] & 0x3ff],
                       (short *)&frame_16.local_c);
          }
        }
        if (person->vehicle == 0) {
          if ((terrain_categories[(&game_state.cells[0].category)[iVar12] & 0xf].kind & 0x3c) != 0)
          {
            sVar7 = shore_direction(&frame_16.local_10);
            iVar11 = (uint)(sVar7 * 0x100 + 0x400U & 0x7ff) * 4;
            frame_16.local_10 = CONCAT22(PART(frame_16.local_10,2,2) +
                                (short)((uint)(*(int *)(maybe_cos + iVar11) << 9) >> 0x10),
                                (short)frame_16.local_10 +
                                (short)((uint)(*(int *)(maybe_sin + iVar11) << 9) >> 0x10));
          }
          if ((terrain_categories[(&game_state.cells[0].category)[uVar8 * 4] & 0xf].kind & 0x3c) !=
              0) {
            frame_16.local_8 = 1;
            sVar7 = shore_direction(&frame_16.local_c);
            iVar11 = (uint)(sVar7 * 0x100 + 0x400U & 0x7ff) * 4;
            frame_16.local_c = CONCAT22(PART(frame_16.local_c,2,2) +
                               (short)((uint)(*(int *)(maybe_cos + iVar11) << 9) >> 0x10),
                               (short)frame_16.local_c +
                               (short)((uint)(*(int *)(maybe_sin + iVar11) << 9) >> 0x10));
          }
        }
        else {
          PART(frame_16.local_10,0,2) = object_by_id[person->vehicle]->x;
          PART(frame_16.local_10,2,2) = object_by_id[person->vehicle]->y;
        }
        if (frame_16.local_8 != 0) {
          person->goal_x = (short)frame_16.local_c;
          person->goal_y = PART(frame_16.local_c,2,2);
        }
        PART(frame_16.local_4,0,1) = (undefined1)((uint)frame_16.local_10 >> 8);
        PART(frame_16.local_4,1,1) = (undefined1)((uint)frame_16.local_10 >> 0x18);
        frame_16.local_16 = CONCAT13((char)((uint)frame_16.local_c >> 0x18),
                            CONCAT12((char)((uint)frame_16.local_c >> 8),(undefined2)frame_16.local_16));
        sVar7 = reusable_person_route(person,&frame_16.local_4,(int)&frame_16.local_16 + 2);
        iVar11 = (int)sVar7;
        if (iVar11 == 0) {
          sVar7 = build_person_route(person,&frame_16.local_4,(byte *)((int)&frame_16.local_16 + 2),0);
          iVar11 = (int)sVar7;
        }
        person->recovery_counter = 0;
        if (frame_16.local_8 != 0) {
          person->flags4 = person->flags4 | 0x4000000;
        }
        if (iVar11 == 0) goto LAB_004ea291;
        person->flags2 = person->flags2 & 0x7fffffff;
        iVar12 = (int)person->route;
        if (iVar12 != 0) {
          person->route = 0;
          person->route_step = 0;
          sVar7 = game_state.routes[iVar12].references;
          if (((0 < sVar7) &&
              (sVar7 = sVar7 + -1, game_state.routes[iVar12].references = sVar7, sVar7 < 1)) &&
             (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
             (game_state.routes[iVar12].flags & 4) == 0)) {
            game_state.routes[iVar12].flags = 0;
          }
        }
        sVar7 = (short)iVar11;
        if (game_state.routes[sVar7].references < 1) {
          PART(game_state,755256,2) = PART(game_state,755256,2) + 1;
        }
        PART(game_state,755254,2) = sVar7;
        game_state.routes[sVar7].references = game_state.routes[sVar7].references + 1;
        person->route = sVar7;
        person->route_step = 0;
        pbVar1 = &game_state.routes[sVar7].flags;
        *pbVar1 = *pbVar1 & 0xfb;
        route_point_position((int)person->route,(int)(char)person->route_step,&person->waypoint_x);
        mark_orders_end_at_landing(person);
        advance_route(person);
      }
    }
  }
  else if (bVar6) {
    person->flags2 = person->flags2 | 0x80000000;
  }
  if (iVar11 != 0) {
    return;
  }
LAB_004ea291:
  if (person->route != 0) {
    iVar11 = (int)person->route;
    pbVar1 = &game_state.routes[iVar11].flags;
    if (((*pbVar1 & 4) == 0) && (iVar11 != 0)) {
      person->route = 0;
      person->route_step = 0;
      sVar7 = game_state.routes[iVar11].references;
      if ((0 < sVar7) &&
         ((sVar7 = sVar7 + -1, game_state.routes[iVar11].references = sVar7, sVar7 < 1 &&
          (PART(game_state,755256,2) = PART(game_state,755256,2) + -1, (*pbVar1 & 4) == 0)))) {
        *pbVar1 = 0;
      }
    }
  }
  uVar3 = person->goal_y;
  person->waypoint_x = person->goal_x;
  person->waypoint_y = uVar3;
  return;
}
